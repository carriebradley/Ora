#!/usr/bin/env python3
"""Fetch the official USCCB daily-readings RSS feed and merge it into readings.json.

See docs/DAILY-IMPORT-PUBLISHING.md for archive and offline behavior.
The feed's copyright notice must be shown with
the text (the app does this). Run daily (see .github/workflows/readings.yml) — the feed only holds
~10 days, so readings.json accumulates history.

usage: python3 tools/fetch_readings.py [--file sample.xml] [--out readings.json]
"""
import json, re, sys, os, datetime, urllib.request, urllib.error
import tempfile
import hashlib, copy
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from html import unescape
from http.client import HTTPException
from urllib.parse import unquote
from zoneinfo import ZoneInfo

FEED = 'https://bible.usccb.org/readings.rss'
KEEP_DAYS = 800
AUDIO_PREVIEW_DAYS = 2


class Sections(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.sections, self.mode, self.stop = [], None, False
        self.label, self.cite, self.buf, self.in_a = [], [], [], False

    def flush(self):
        if self.mode and (self.label or self.cite):
            text = ''.join(self.buf).replace('\xa0', ' ')
            lines = [re.sub(r'[ \t]+', ' ', l).strip() for l in text.split('\n')]
            text = re.sub(r'\n{3,}', '\n\n', '\n'.join(lines)).strip()
            self.sections.append({'label': ' '.join(''.join(self.label).split()),
                                  'cite': ' '.join(''.join(self.cite).replace('\xa0', ' ').split()), 'text': text})
        self.label, self.cite, self.buf = [], [], []

    def handle_starttag(self, tag, attrs):
        if self.stop: return
        if tag == 'h4': self.flush(); self.mode = 'h'
        elif tag == 'a' and self.mode == 'h': self.in_a = True
        elif tag == 'br' and self.mode == 'b': self.buf.append('\n')

    def handle_endtag(self, tag):
        if self.stop: return
        if tag == 'a': self.in_a = False
        elif tag == 'h4': self.mode = 'b'
        elif tag == 'p' and self.mode == 'b': self.buf.append('\n\n')

    def handle_data(self, data):
        if self.stop: return
        if data.strip().startswith('- - -') or 'Lectionary for Mass' in data:
            self.flush(); self.mode, self.stop = None, True; return
        if self.mode == 'h': (self.cite if self.in_a else self.label).append(data)
        elif self.mode == 'b': self.buf.append(data)

    def close(self):
        super().close(); self.flush()


def is_christmas_day_readings(sections):
    if not sections or not re.match(r'Isaiah 52:7\s*[-–—]\s*10\b', sections[0]['cite'], re.I):
        return False
    gospels = [s['cite'] for s in sections if s['label'].lower() == 'gospel']
    return bool(gospels) and all(re.match(r'John 1:1\s*[-–—]\s*(?:18|5)\b', cite, re.I) for cite in gospels)


def separate_christmas_gospel_options(sections):
    """Separate the explicitly printed Christmas Day short Gospel.

    The RSS feed puts the OR paragraph and alternate citation inside the
    long Gospel's body. Do not split the internal 'Or again:' in Hebrews.
    If an explicit separator is present but its structure is not the
    verified long/short appointment, reject this item instead of guessing.
    """
    for section in sections:
        if section['label'].casefold() != 'gospel':
            continue
        text = section['text']
        markers = list(re.finditer(r'(?mi)^OR:[ \t]*$', text))
        if not markers:
            continue
        citation = lambda value: re.sub(r'\s+', '', value.replace('–', '-').replace('—', '-').casefold())
        if len(markers) != 1 or citation(section['cite']) != 'john1:1-18':
            return False
        marker = markers[0]
        default = text[:marker.start()].strip()
        match = re.fullmatch(r'\s*(John 1:1[-–—]5,\s*9[-–—]14)\s*\n\s*(.+)', text[marker.end():], re.I | re.S)
        if not default or not match or not match.group(2).strip():
            return False
        section['text'] = default
        section['alternatives'] = [{'cite': match.group(1), 'text': match.group(2).strip()}]
    return True


PENTECOST_DAY_2027 = '2027-05-16'


def is_pentecost_day_2027(sections):
    def citation(section):
        cite = re.sub(r'\s+', '', section['cite'].lower().replace('–', '-').replace('—', '-').rstrip('.'))
        return re.sub(r'^jn(?=\d)', 'john', cite)

    if not sections or citation(sections[0]) != 'acts2:1-11':
        return False
    gospels = [citation(s) for s in sections if s['label'].lower() == 'gospel']
    day = {'john20:19-23', 'john15:26-27;16:12-15'}
    return (bool(gospels) and all(cite in day for cite in gospels)
            and not any('john7:37-39' in citation(s) for s in sections))


# Citations independently witnessed in the dated-page fixtures. The
# December RSS layout has a separate Or heading; the January layout
# has not yet arrived. Do not apply a pair to a different date or slot.
PINNED_RSS_FIRST_READING_OPTIONS = {
    '2026-12-21': ('Song of Songs 2:8-14', 'Zephaniah 3:14-18a'),
    '2027-01-26': ('2 Timothy 1:1-8', 'Titus 1:1-5'),
}


def separate_pinned_reading_option(date, sections):
    pins = PINNED_RSS_FIRST_READING_OPTIONS.get(date)
    if not pins:
        return True
    option_indices = [i for i, section in enumerate(sections)
                      if section['label'].casefold().rstrip(':') == 'or']
    if not option_indices:
        return True
    if option_indices != [1]:
        return False
    primary, option = sections[:2]
    if (reading_role(primary['label']) != 'Reading 1'
            or (typography(primary['cite']), typography(option['cite'])) != pins
            or not primary['text'].strip() or not option['text'].strip()):
        return False
    primary['alternatives'] = [{'cite': option['cite'], 'text': option['text']}]
    del sections[1]
    return True


def separate_joseph_gospel_option(date, sections):
    """Only the independently witnessed Saint Joseph Gospel pair, if RSS
    uses the same explicit Or heading as the dated source. Other layouts
    remain subject to the strict verified appointment check."""
    if date != '2027-03-19':
        return True
    markers = [i for i, part in enumerate(sections)
               if part['label'].casefold().rstrip(':') == 'or']
    if not markers:
        return True
    if len(sections) != 6 or markers != [5]:
        return False
    primary, option = sections[-2:]
    if (reading_role(primary['label']) != 'Gospel' or
            (typography(primary['cite']), typography(option['cite'])) !=
            ('Matthew 1:16, 18-21, 24a', 'Luke 2:41-51a') or
            not primary['text'].strip() or not option['text'].strip()):
        return False
    primary['alternatives'] = [{'cite': option['cite'], 'text': option['text']}]
    sections.pop()
    return True


def without_memorial_footer(description, date):
    """Remove the site's exact, same-date optional memorial navigation list.

    Only the observed closing-body, nested-list shape with a single
    explicit memorial-page link and navigation prefix is removed. USCCB also
    prints the observed -MMDD-memorial- URL shape. An
    arbitrary paragraph, scripture list or differently dated link stays.
    """
    mmdd = date[5:7] + date[8:10]
    pattern = (r'(</p>\s*</div>\s*)<ul\s+class="nested"\s*>\s*<li>\s*Readings for the\s+'
               r'<a\s+href="https://bible\.usccb\.org/bible/readings/'
               + r'-?' + mmdd + r'-memorial-[a-z0-9-]+\.cfm"[^>]*>[^<]+</a>\s*</li>\s*</ul>')
    return re.sub(pattern, r'\1', description, flags=re.I)


def parse(xml_bytes):
    root = ET.fromstring(xml_bytes)
    ch = root.find('channel')
    if ch is None:
        raise ET.ParseError('Missing RSS channel')
    copyright_ = (ch.findtext('copyright') or '').strip()
    out = {}
    for it in ch.findall('item'):
        link = (it.findtext('link') or '').strip()
        m = re.search(r'/(\d{2})(\d{2})(\d{2})(-Day)?\.cfm', link, re.I)
        if not m: continue
        christmas_day = (m.group(1), m.group(2)) == ('12', '25')
        date = f'20{m.group(3)}-{m.group(1)}-{m.group(2)}'
        if m.group(4) and not christmas_day and date != PENTECOST_DAY_2027:
            continue
        try:
            datetime.date.fromisoformat(date)
        except ValueError:
            print(f'::warning::Skipping readings feed item with invalid date: {date}')
            continue
        p = Sections(); p.feed(without_memorial_footer(it.findtext('description') or '', date)); p.close()
        if not any(section['text'] or section['cite'] for section in p.sections):
            continue
        # The dated Christmas page also points to Vigil, Night and Dawn Masses.
        if christmas_day:
            if not is_christmas_day_readings(p.sections) or not separate_christmas_gospel_options(p.sections):
                continue
            if not m.group(4) and '-day.cfm' in out.get(date, {}).get('link', '').lower():
                continue
        if not separate_pinned_reading_option(date, p.sections):
            continue
        if not separate_joseph_gospel_option(date, p.sections):
            continue
        if date == PENTECOST_DAY_2027:
            if not is_pentecost_day_2027(p.sections):
                continue
            # Prefer the verified dedicated Day record even if the feed lists
            # a second, bare dated entry later.
            if not m.group(4) and '-day.cfm' in out.get(date, {}).get('link', '').lower():
                continue
        out[date] = {'title': (it.findtext('title') or '').strip(), 'link': link, 'sections': p.sections}
    return out, copyright_


MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december']
PODCAST = 'https://bible.usccb.org/podcasts/audio'


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'ora-personal-prayer-app/1.0 (personal use)'})
    return urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'replace')


def track_id(html):
    """The USCCB podcast page embeds a SoundCloud player; pull out the track id."""
    # Decode URL/HTML escaping, including double-encoded iframe URLs.
    decoded = unquote(unquote(unescape(html)))
    m = re.search(r'api\.soundcloud\.com/tracks/(\d+)\b', decoded, re.IGNORECASE)
    return m.group(1) if m else None


def podcast_slugs(index_html):
    """Map 'YYYY-MM-DD' -> page slug, from links on the podcast index page (handles feast-day suffixes)."""
    out = {}
    for slug in re.findall(r'/podcasts/audio/(daily-mass-reading-podcast-[a-z0-9-]+)', index_html):
        m = re.match(r'daily-mass-reading-podcast-([a-z]+)-(\d{1,2})-(\d{4})', slug)
        if m and m.group(1) in MONTHS:
            out.setdefault(f'{m.group(3)}-{MONTHS.index(m.group(1)) + 1:02d}-{int(m.group(2)):02d}', slug)
    return out


def add_audio(days, fetch=get, *, preview_from=None):
    """Attach official SoundCloud IDs, including near-term dates without readings."""
    try: slugs = podcast_slugs(fetch(PODCAST))
    except Exception as e:
        print('audio: podcast index unavailable:', e)
        slugs = {}
    today = preview_from or datetime.date.today()
    dates = set(days)
    if preview_from is not None:
        dates.update((today + datetime.timedelta(days=offset)).isoformat()
                     for offset in range(AUDIO_PREVIEW_DAYS + 1))
    ordered = sorted(dates, key=lambda date: (date < today.isoformat(), abs((datetime.date.fromisoformat(date) - today).days)))
    missing = []
    for date in ordered:
        y, mo, d = date.split('-')
        has_readings_record = date in days
        rec = days[date] if has_readings_record else {
            'link': f'https://bible.usccb.org/bible/readings/{mo}{d}{y[2:]}.cfm',
            'sections': [],
        }
        christmas = (mo, d) == ('12', '25')
        if re.fullmatch(r'\d+', str(rec.get('audio', ''))) and (not christmas or rec.get('audio_suffix') == 'day'):
            continue
        guess = f'daily-mass-reading-podcast-{MONTHS[int(mo) - 1]}-{int(d)}-{y}'
        # The USCCB lists Christmas Night first. Ora's dated view defaults to
        # Mass during the Day, so only import that recording for December 25.
        alternate = slugs.get(date)
        # The Thanksgiving Mass has its own readings. It cannot replace the
        # weekday recording when the ordinary podcast is briefly unavailable.
        if alternate == f'{guess}-thanksgiving':
            alternate = None
        candidates = [f'{guess}-day'] if christmas else [guess, alternate]
        for slug in dict.fromkeys(candidates):
            if not slug: continue
            try:
                t = track_id(fetch(f'{PODCAST}/{slug}'))
                if t:
                    rec['audio'] = t
                    if slug.startswith(guess + '-'):
                        rec['audio_suffix'] = slug[len(guess) + 1:]
                    else:
                        rec.pop('audio_suffix', None)
                    days[date] = rec
                    break
            except Exception as e:
                if has_readings_record:
                    print(f'audio: {date}: {slug}: {e}')
        else:
            if has_readings_record:
                missing.append(date)
    if missing:
        print(f'::warning::USCCB audio missing for {", ".join(missing)}; will retry on next import.')
    return missing


# ---------- Justice tab: daily ~5-minute readings from public-domain texts ----------
# Add more public-domain pages here: (author, work, url). Each page is split into ~850-word readings.
JUSTICE_SOURCES = [
    ('St. John Chrysostom', 'Four Discourses on the Rich Man and Lazarus, I', 'https://tertullian.org/fathers/chrysostom_four_discourses_01_discourse1.htm'),
    ('St. John Chrysostom', 'Four Discourses on the Rich Man and Lazarus, II', 'https://tertullian.org/fathers/chrysostom_four_discourses_02_discourse2.htm'),
    ('St. John Chrysostom', 'Four Discourses on the Rich Man and Lazarus, III', 'https://tertullian.org/fathers/chrysostom_four_discourses_03_discourse3.htm'),
    ('St. John Chrysostom', 'Four Discourses on the Rich Man and Lazarus, IV', 'https://tertullian.org/fathers/chrysostom_four_discourses_04_discourse4.htm'),
    ('Asterius of Amasea', 'Sermon 1: The Rich Man and Lazarus', 'https://tertullian.org/fathers/asterius_01_sermon1.htm'),
    ('Asterius of Amasea', 'Sermon 2: The Unjust Steward', 'https://tertullian.org/fathers/asterius_02_sermon2.htm'),
    ('Asterius of Amasea', 'Sermon 3: Against Covetousness', 'https://tertullian.org/fathers/asterius_03_sermon3.htm'),
    ('Philoxenus of Hierapolis', 'First Discourse on Poverty', 'https://tertullian.org/fathers/philoxenus_discourse08.htm'),
    ('Philoxenus of Hierapolis', 'Second Discourse on Poverty', 'https://tertullian.org/fathers/philoxenus_discourse09.htm'),
    ('The Didache', 'The Teaching of the Twelve Apostles', 'https://www.newadvent.org/fathers/0714.htm'),
    ('St. Clement of Alexandria', 'Who is the Rich Man that shall be Saved?', 'https://www.newadvent.org/fathers/0207.htm'),
    ('St. Cyprian of Carthage', 'On Works and Alms', 'https://www.newadvent.org/fathers/050708.htm'),
    ('St. John Chrysostom', 'Homily 50 on Matthew (honouring Christ in the poor)', 'https://www.newadvent.org/fathers/200150.htm'),
    ('St. John Chrysostom', 'Homily 66 on Matthew (on almsgiving)', 'https://www.newadvent.org/fathers/200166.htm'),
    ('Pope St. Leo the Great', 'Sermon 9: Upon the Collections, IV', 'https://www.newadvent.org/fathers/360309.htm'),
    ('Pope St. Leo the Great', 'Sermon 10: On the Collections, V', 'https://www.newadvent.org/fathers/360310.htm'),
    ('James Connolly', 'Labour, Nationality and Religion (1910): Foreword', 'https://www.marxists.org/archive/connolly/1910/lnr/foreword.htm'),
    ('James Connolly', 'Labour, Nationality and Religion (1910): I. The Problem Stated', 'https://www.marxists.org/archive/connolly/1910/lnr/01.htm'),
    ('James Connolly', 'Labour, Nationality and Religion (1910): II. The Rights of Man', 'https://www.marxists.org/archive/connolly/1910/lnr/02.htm'),
    ('James Connolly', 'Labour, Nationality and Religion (1910): III. The Honour of the Home', 'https://www.marxists.org/archive/connolly/1910/lnr/03.htm'),
    ('James Connolly', 'Labour, Nationality and Religion (1910): IV. The Suicide of a Nation', 'https://www.marxists.org/archive/connolly/1910/lnr/04.htm'),
    ('James Connolly', 'Labour, Nationality and Religion (1910): V. God or Mammon', 'https://www.marxists.org/archive/connolly/1910/lnr/05.htm'),
    ('James Connolly', 'Labour, Nationality and Religion (1910): VI. The Firebrand or the Olive Leaf', 'https://www.marxists.org/archive/connolly/1910/lnr/06.htm'),
]
CHUNK_WORDS = 850
SKIP = re.compile(r'previous page|next page|table of contents|public domain|roger pearse|^footnotes?$|^notes?$|tertullian\.org|new advent|newadvent|instant download|church fathers:|marxists internet archive|transcri|^next:|^previous:|^index|^top of page|^\W*$', re.I)


class _Text(HTMLParser):
    BLOCK = {'p', 'br', 'div', 'h1', 'h2', 'h3', 'h4', 'li', 'tr', 'blockquote'}
    def __init__(self): super().__init__(convert_charrefs=True); self.out = []; self.skip = 0
    def handle_starttag(self, t, a):
        if t in ('script', 'style', 'head'): self.skip += 1
        if t in self.BLOCK: self.out.append('\n')
    def handle_endtag(self, t):
        if t in ('script', 'style', 'head'): self.skip = max(0, self.skip - 1)
        if t in self.BLOCK: self.out.append('\n')
    def handle_data(self, d):
        if not self.skip: self.out.append(d)


def trim_site(html, url=''):
    """Cut away the site furniture around the text (New Advent's donation notice above, its 'About this page' below)."""
    if 'newadvent.org' in url:
        i = html.find('Please help support the mission of New Advent')
        if i > 0:
            k = html.find('</div>', i)
            html = html[k if k > 0 else i:]
        j = html.find('About this page')
        if j > 0: html = html[:j]
    return html


def page_paragraphs(html, url=''):
    html = trim_site(html, url)
    p = _Text(); p.feed(html)
    raw = re.sub(r'\|\d+|\[p\. ?\d+\]', '', ''.join(p.out))      # page markers from the print edition
    lines = [re.sub(r'\s+', ' ', l).strip() for l in raw.split('\n')]
    paras = []
    for l in lines:
        if re.match(r'^(footnotes?|notes)\b', l, re.I) and len(l) < 20: break   # stop at the footnotes
        if SKIP.search(l) or len(l.split()) < 12: continue                        # nav, headings, stray bits
        paras.append(l)
    return paras


def split_long(par, limit):
    parts, cur = [], ''
    for sent in re.split(r'(?<=[.!?])\s+', par):
        if len((cur + ' ' + sent).split()) > limit and cur: parts.append(cur); cur = sent
        else: cur = (cur + ' ' + sent).strip()
    if cur: parts.append(cur)
    return parts


def chunk(paras, size=CHUNK_WORDS):
    flat = []
    for p in paras: flat += split_long(p, size) if len(p.split()) > size else [p]
    out, cur, n = [], [], 0
    for p in flat:
        w = len(p.split())
        if cur and n + w > size * 1.15: out.append(cur); cur, n = [], 0
        cur.append(p); n += w
    if cur and (n > 150 or not out): out.append(cur)
    elif cur: out[-1] += cur
    return out


def build_justice(fetch=None):
    fetch = fetch or (lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'ora-personal-prayer-app/1.0 (personal use)'}), timeout=30).read().decode('utf-8', 'replace'))
    items = []
    for author, work, url in JUSTICE_SOURCES:
        try:
            parts = chunk(page_paragraphs(fetch(url), url))
        except Exception as e:
            raise ValueError(f'{url}: {e}') from e
        if not parts:
            raise ValueError(f'{url}: no reading paragraphs found')
        for i, c in enumerate(parts, 1):
            items.append({'author': author, 'work': work, 'part': f'{i} of {len(parts)}', 'url': url, 'words': sum(len(p.split()) for p in c), 'paras': c})
    return items


def justice_word_counts(items):
    """Count actual paragraph words per source, independently of chunk boundaries."""
    counts = {}
    for item in items:
        url = item['url']
        counts[url] = counts.get(url, 0) + sum(len(p.split()) for p in item['paras'])
    return counts


def update_justice(old, fetch=None, *, today=None):
    """Refresh at most weekly; retain all saved readings on failed or shortened refreshes."""
    today = today or datetime.date.today()
    cutoff = (today - datetime.timedelta(days=7)).isoformat()
    cur = old.get('_justice') or {}
    urls = [u for _, _, u in JUSTICE_SOURCES]
    if cur.get('urls') == urls and cur.get('items') and cur.get('fetched', '') > cutoff:
        return
    # Failed attempts are not successful fetches. Avoid hammering a temporarily
    # unavailable source every time the unrelated Mass importer runs.
    if cur.get('attempted_urls') == urls and cur.get('last_attempt', '') > cutoff:
        return
    try:
        items = build_justice(fetch)
        counts = justice_word_counts(items)
        if not items or set(counts) != set(urls):
            raise ValueError('not every configured source produced readings')
        # Retain the known corpus when an existing source returns a shorter body.
        # A legitimate shorter edition needs review rather than automatic deletion.
        for url, count in justice_word_counts(cur.get('items', [])).items():
            if url in counts and counts[url] < count:
                raise ValueError(f'{url}: shorter than saved source ({counts[url]} < {count} words)')
    except Exception as e:
        print(f'::warning::Justice refresh failed; retaining saved readings: {e}')
        old['_justice'] = {**cur, 'last_attempt': today.isoformat(), 'attempted_urls': urls}
        return
    old['_justice'] = {'fetched': today.isoformat(), 'urls': urls, 'items': items}
    print(f'justice: {len(items)} readings')


def write_archive(out_path, data):
    """Replace the archive only after the new JSON is fully written."""
    directory = os.path.dirname(os.path.abspath(out_path))
    fd, temporary = tempfile.mkstemp(prefix='.ora-readings-', suffix='.tmp', dir=directory)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as archive:
            json.dump(data, archive, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
            archive.flush()
            os.fsync(archive.fileno())
        os.replace(temporary, out_path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def typography(cite):
    # The same verse span can use different printed dash characters.
    # Do not equate changed verse numbers, book names or section order.
    return ' '.join(cite.replace('–', '-').replace('—', '-').split()) if isinstance(cite, str) else cite

# The feed and dated page can print Roman numerals or words for the
# same reading role. Keep unknown labels exact; do not normalize
# away a qualifier such as Vigil or collapse the two reading slots.
def reading_role(label):
    if not isinstance(label, str):
        return label
    role = ' '.join(label.lower().split())
    if role in ('reading', 'reading 1', 'reading i', 'reading one', 'first reading'):
        return 'Reading 1'
    if role in ('reading 2', 'reading ii', 'reading two', 'second reading'):
        return 'Reading 2'
    if role in ('responsorial', 'responsorial psalm', 'psalm'):
        return 'Responsorial Psalm'
    return label


def preserve_matching_reading_text(previous, incoming):
    """Retain saved text only for an unchanged source and identical ordered sections."""
    if not isinstance(previous, dict) or previous.get('link') != incoming.get('link'):
        return
    old_parts, new_parts = previous.get('sections'), incoming.get('sections')
    if not isinstance(old_parts, list) or not isinstance(new_parts, list) or len(old_parts) != len(new_parts):
        return
    if any(not isinstance(old, dict) or not isinstance(new, dict)
           or reading_role(old.get('label')) != reading_role(new.get('label'))
           or typography(old.get('cite')) != typography(new.get('cite'))
           for old, new in zip(old_parts, new_parts)):
        return
    for old, new in zip(old_parts, new_parts):
        if old.get('cite') and not new.get('text') and isinstance(old.get('text'), str) and old['text'].strip():
            new['text'] = old['text']
        # RSS may omit printed alternatives. Carry them forward only for the
        # exact same dated source and ordered default citations checked above.
        if 'alternatives' not in new and isinstance(old.get('alternatives'), list):
            new['alternatives'] = [dict(option) for option in old['alternatives'] if isinstance(option, dict)]


def complete_default_slots(record):
    """Recognize a fully populated standard Mass record conservatively.

    Unknown legacy labels and partial archives are deliberately not frozen
    by this guard. They still follow the existing validation/recovery rules.
    """
    sections = record.get('sections') if isinstance(record, dict) else None
    if not isinstance(sections, list):
        return False
    roles = []
    for part in sections:
        if not isinstance(part, dict) or not isinstance(part.get('text'), str) or not part['text'].strip():
            return False
        label = reading_role(part.get('label'))
        if not isinstance(label, str):
            return False
        label = ' '.join(label.casefold().split())
        role = {
            'reading': 'first', 'reading 1': 'first', 'reading 2': 'second',
            'responsorial psalm': 'psalm', 'psalm': 'psalm',
            'sequence': 'sequence', 'sequence-- optional': 'optional_sequence',
            'sequence -- optional': 'optional_sequence', 'sequence – optional': 'optional_sequence',
            'sequence - optional': 'optional_sequence', 'sequence — optional': 'optional_sequence',
            'alleluia': 'acclamation',
            'verse before the gospel': 'acclamation', 'gospel acclamation': 'acclamation',
            'acclamation before the gospel': 'acclamation',
            'lenten gospel acclamation': 'acclamation', 'gospel': 'gospel',
        }.get(label)
        if role is None or (role != 'acclamation' and not isinstance(part.get('cite'), str)):
            return False
        if role not in ('acclamation', 'sequence') and not part['cite'].strip():
            return False
        # A complete record with a separately printed optional sequence is
        # still protected from unordered replacement. Normalize only exact
        # recognized labels here; keep their original rubric in the record.
        roles.append('sequence' if role == 'optional_sequence' else role)
    return roles in (['first', 'psalm', 'acclamation', 'gospel'],
                     ['first', 'psalm', 'second', 'acclamation', 'gospel'],
                     ['first', 'psalm', 'sequence', 'acclamation', 'gospel'],
                     ['first', 'psalm', 'second', 'sequence', 'acclamation', 'gospel'])


def hold_unordered_appointment(iso, previous, incoming, *, verified_check=None, archive=None):
    """Hold a complete record if its source/ordered citation identity changes.

    A verified mismatch of the prior citation or dated URL is different:
    the caller already validated the incoming appointment against independent
    date pins, so existing recovery of a demonstrably wrong record may run.
    """
    if not complete_default_slots(previous):
        return []
    def identity(record):
        sections=record.get('sections')
        if not isinstance(sections,list) or not all(isinstance(s,dict) for s in sections):
            return None
        return (record.get('link'), [(reading_role(s.get('label')),typography(s.get('cite'))) for s in sections])
    if identity(previous)==identity(incoming):
        return []
    if verified_check:
        # No exception for an unverified date (the validator returns []).
        # Check both records rather than assuming the caller did so.
        if not verified_check(iso,incoming,archive or {}):
            prior=verified_check(iso,previous,archive or {})
            if any(reason.startswith(('pin_mismatch:', 'url_date_mismatch:', 'url_form_mismatch:')) for reason in prior):
                print(f'::warning::{iso}: independently verified appointment repair (saved citation or dated URL failed pins; incoming passed).')
                return []
    def digest(record):
        return hashlib.sha256(json.dumps({'link':record.get('link'),'sections':record.get('sections')},
                                         sort_keys=True,ensure_ascii=False,separators=(',',':')).encode('utf-8')).hexdigest()
    before,after=digest(previous),digest(incoming)
    # Keep the entire saved record except independently sourced incoming
    # audio metadata. No mixing text from two different appointments.
    audio=incoming.get('audio')
    suffix=incoming.get('audio_suffix')
    incoming.clear()
    incoming.update(copy.deepcopy(previous))
    if audio:
        incoming['audio']=audio
        if suffix:
            incoming['audio_suffix']=suffix
        else:
            incoming.pop('audio_suffix',None)
    return [f'{iso}: possible correction held (appointment identity differs; no reliable source version; saved={before} incoming={after})']


# One demonstrated parser artifact, not a source wording correction. The
# December 23, 2026 raw RSS item, parsed before/after the exact same-date
# memorial navigation filter, produced these two normalized fingerprints.
# The old body ends with one non-scriptural navigation line. Never use a
# generic suffix heuristic or accept a new, unpinned body as a correction.
KNOWN_NAVIGATION_MIGRATIONS = {
    ('2026-12-23', 'https://bible.usccb.org/bible/readings/122326.cfm', 'Gospel', 'Luke 1:57-66'): (
        '15b9291f477956f4cda34ef5e2ff1bb3b871324c03f060f797c4e7a818b303e5',
        'df631878d87b5036795ac6c076801dcd1f21c45e5054c8a5c89f278eaa7ebed8',
    ),
}


def known_navigation_migration(iso, link, old, new):
    """Return proven navigation-only cleanup (or known prior copy), else None."""
    key = (iso, link, reading_role(old.get('label')), typography(old.get('cite')))
    if not all(isinstance(value, str) for value in key):
        return None
    expected = KNOWN_NAVIGATION_MIGRATIONS.get(key)
    if not expected or old.get('alternatives') or new.get('alternatives'):
        return None
    if (reading_role(new.get('label')), typography(new.get('cite'))) != key[2:]:
        return None
    before, after = old.get('text'), new.get('text')
    if not isinstance(before, str) or not isinstance(after, str):
        return None
    digest = lambda value: hashlib.sha256(' '.join(value.split()).encode('utf-8')).hexdigest()
    hashes = (digest(before), digest(after))
    if hashes == expected:
        dirty, clean, forward = before, after, True
    elif hashes == expected[::-1]:
        dirty, clean, forward = after, before, False
    else:
        return None
    matches = list(re.finditer(r'^Readings for the\s+', dirty, re.M))
    if len(matches) != 1 or len(dirty[matches[0].start():].splitlines()) != 1:
        return None
    prefix = dirty[:matches[0].start()].rstrip()
    if digest(prefix) != expected[1] or ' '.join(prefix.split()) != ' '.join(clean.split()):
        return None
    # On cleanup preserve all saved passage line breaks; on late arrival
    # preserve the already-clean saved text. Neither copies incoming wording.
    return prefix if forward else before


def hold_unordered_corrections(iso, previous, incoming):
    """Protect already published wording in the identical dated default slots.

    RSS has a publication date, not a reliable per-passage revision stamp.
    A different body therefore cannot prove it is newer. Retain current
    wording, report hashes only, and leave audio and newly supplied options
    independent. Changed appointments remain subject to the date validator.
    """
    if not isinstance(previous, dict) or previous.get('link') != incoming.get('link'):
        return []
    old_parts, new_parts = previous.get('sections'), incoming.get('sections')
    if not isinstance(old_parts, list) or not isinstance(new_parts, list) or len(old_parts)!=len(new_parts):
        return []
    key=lambda part: (reading_role(part.get('label')), typography(part.get('cite')))
    if any(not isinstance(a,dict) or not isinstance(b,dict) or key(a)!=key(b)
           for a,b in zip(old_parts,new_parts)):
        return []
    reasons=[]
    normalize=lambda value:' '.join(value.split()) if isinstance(value,str) else ''
    digest=lambda value:hashlib.sha256(normalize(value).encode('utf-8')).hexdigest()
    def retain(a,b,slot):
        before,after=normalize(a.get('text')),normalize(b.get('text'))
        if before and before!=after:
            if after:
                reasons.append(f'{iso} {slot}: possible correction held (no reliable source version; '
                               f'saved={digest(before)} incoming={digest(after)})')
            b['text']=a['text']
    for a,b in zip(old_parts,new_parts):
        slot=str(a.get('label','part'))
        prior_count=len(reasons)
        migrated=known_navigation_migration(iso, previous.get('link'), a, b)
        if migrated is not None:
            b['text']=migrated
            if migrated!=a.get('text'):
                print(f'{iso} {slot}: removed independently verified non-scriptural navigation footer.')
            else:
                print(f'{iso} {slot}: known prior navigation-contaminated copy ignored.')
        else:
            retain(a,b,slot)
        old_options=a.get('alternatives')
        def option_keys(options):
            return [typography(o.get('cite')) for o in options if isinstance(o,dict)] if isinstance(options,list) else []
        # A disputed default revision plus changed option layout may be a
        # parser migration (e.g. flattened OR). Keep the old structure;
        # never duplicate a new separately parsed option in the old body.
        if len(reasons)>prior_count and option_keys(old_options)!=option_keys(b.get('alternatives')):
            if 'alternatives' in a:
                b['alternatives']=copy.deepcopy(old_options)
            else:
                b.pop('alternatives',None)
            continue
        if not isinstance(old_options,list) or not old_options:continue
        new_options=b.get('alternatives')
        if not isinstance(new_options,list):
            b['alternatives']=copy.deepcopy(old_options)
            continue
        old_by_cite={typography(o.get('cite')):o for o in old_options if isinstance(o,dict)}
        new_by_cite={typography(o.get('cite')):o for o in new_options if isinstance(o,dict)}
        # Multiple options with the same printed citation cannot be compared
        # confidently. Preserve the saved list, not an arbitrary match.
        if len(old_by_cite)!=len(old_options) or len(new_by_cite)!=len(new_options):
            reasons.append(f'{iso} {slot}: possible correction held (ambiguous alternative identity; no reliable source version)')
            b['alternatives']=copy.deepcopy(old_options)
            continue
        if not old_by_cite.keys()<=new_by_cite.keys():
            reasons.append(f'{iso} {slot}: possible correction held (saved alternative omitted; no reliable source version)')
            b['alternatives']=copy.deepcopy(old_options)
            continue
        for cite,old_option in old_by_cite.items():
            retain(old_option,new_by_cite[cite],f'{slot} alternate {cite}')
    return reasons


def passages_with_text(record):
    sections = record.get('sections') if isinstance(record, dict) else None
    if not isinstance(sections, list):
        return 0
    return sum(1 for s in sections if isinstance(s, dict) and isinstance(s.get('text'), str) and s['text'].strip())


def drops_saved_passages(previous, incoming):
    """A feed item with fewer passages than the saved record for the same date (for example a
    Gospel-only item after the dated page supplied all four) must not replace it."""
    return passages_with_text(incoming) < passages_with_text(previous)


VERIFIED_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tools', 'dec11-readings-pilot')



# Source disagreement does not make a date eligible for the dated-page
# fallback. The 2027 U.S. printed calendar (p. 46) and 2021 Year C archive
# appoint Isaiah 2:1-5; the future dated page returned Isaiah 4:2-6 on
# 2026-12-28. Keep the independently confirmed Year C appointment gate
# for RSS, without adding this date to the dated-page verified table.
RSS_ONLY_APPOINTMENTS = {
    '2027-11-29': (
        {'title': 'Monday of the 1st Week of Advent', 'rank': 'Weekday', 'season': 'Advent'},
        {'first': 'Isaiah 2:1-5', 'psalm': 'Psalm 122:1-2, 3-4b, 4cd-5, 6-7, 8-9',
         'acclamation': 'See Psalm 80:4', 'gospel': 'Matthew 8:5-11',
         'source_title': 'Monday of the First Week of Advent',
         'source': 'https://bible.usccb.org/bible/readings/112927.cfm'},
    ),
}

def verified_feed_check():
    """For dates in the independently verified rows, a complete saved record may be replaced only
    by a feed item that has the required sections and the verified citations. Returns
    check(date, saved, incoming, archive) -> reasons to keep the saved record ([] = replace), or
    None when the verified rows are not in this checkout."""
    files = [os.path.join(VERIFIED_DIR, name) for name in ('usccb_dated_page.py', 'verified.json', 'calendar.json')]
    if not all(os.path.isfile(path) for path in files):
        return None
    import importlib.util
    spec = importlib.util.spec_from_file_location('ora_verified_pages', files[0])
    pages = importlib.util.module_from_spec(spec)
    no_pyc, sys.dont_write_bytecode = sys.dont_write_bytecode, True
    try:
        sys.modules[spec.name] = pages
        spec.loader.exec_module(pages)
    finally:
        sys.dont_write_bytecode = no_pyc
    with open(files[1], encoding='utf-8') as f:
        verified = json.load(f)
    with open(files[2], encoding='utf-8') as f:
        calendar = json.load(f)

    def check(iso, incoming, archive):
        rss_only = RSS_ONLY_APPOINTMENTS.get(iso)
        if rss_only:
            # This independently confirmed constraint takes precedence until
            # the source disagreement is resolved explicitly. It is not
            # passed to the separately scheduled dated-page importer.
            day_calendar, row = rss_only
            pins = {**verified, iso: row}
        else:
            if not isinstance(verified.get(iso), dict):
                return []                               # no independent pins; correction guard still applies
            day_calendar, pins = calendar.get(iso), verified
        day = datetime.date.fromisoformat(iso)
        expected = pages.expectation_for(day, day_calendar, pins, require_verified=True)
        if not expected.supported:
            return ['rss_only_appointment_constraint_invalid'] if rss_only else []
        # A first fill needs the same proof as a replacement. If the feed
        # is incomplete, leave the archive alone for dated-page recovery.
        return pages.validate_record(incoming, day, expected, archive)
    return check


def main():
    a = sys.argv[1:]
    out_path = a[a.index('--out') + 1] if '--out' in a else 'readings.json'
    rss_failed = False
    if '--file' in a:
        with open(a[a.index('--file') + 1], 'rb') as source:
            new, copyright_ = parse(source.read())
    else:
        req = urllib.request.Request(FEED, headers={'User-Agent': 'ora-personal-prayer-app/1.0 (personal use)'})
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                new, copyright_ = parse(response.read())
            if not new:
                raise ET.ParseError('RSS feed has no usable readings')
        except (OSError, HTTPException, ET.ParseError) as error:
            if '--no-audio' in a or not os.path.isfile(out_path):
                raise
            print(f'::warning::USCCB readings feed unavailable ({error}). Keeping saved readings and checking podcasts.')
            new, copyright_ = {}, ''
            rss_failed = True
    old = {}
    if os.path.exists(out_path):
        with open(out_path, encoding='utf-8') as archive:
            old = json.load(archive)
    kept = sorted(k for k, v in new.items() if drops_saved_passages(old.get(k), v))
    for k in kept:
        print(f'::warning::{k}: the feed item has {passages_with_text(new[k])} passages with text; '
              f'keeping the saved record with {passages_with_text(old[k])}.')
        del new[k]
    try:
        verified_check = verified_feed_check()
    except (OSError, ValueError, ImportError, SyntaxError) as error:
        print(f'::warning::Verified readings rows unavailable ({error}); verified dates are not checked.')
        verified_check = None
    if verified_check:
        for k in sorted(new):
            reasons = verified_check(k, new[k], old)
            if reasons:
                print(f'::warning::{k}: the feed item does not match the verified readings '
                      f'({", ".join(reasons)}); keeping the saved record.')
                del new[k]
    held_dates = []
    for k, v in new.items():
        preserve_matching_reading_text(old.get(k), v)
        held = hold_unordered_appointment(k, old.get(k), v, verified_check=verified_check, archive=old)
        if not held:
            held = hold_unordered_corrections(k, old.get(k), v)
        if held:
            held_dates.append(k)
        for reason in held:
            print(f'::warning::{reason}')
        if old.get(k, {}).get('audio') and not v.get('audio'):
            v['audio'] = old[k]['audio']
            if 'audio_suffix' in old[k]:
                v['audio_suffix'] = old[k]['audio_suffix']
    old.update(new)
    if '--no-audio' not in a:
        dates = {k: v for k, v in old.items() if not k.startswith('_')}
        eastern_today = datetime.datetime.now(ZoneInfo('America/New_York')).date()
        add_audio(dates, preview_from=eastern_today)
        old.update(dates)
    if '--no-justice' not in a and not rss_failed: update_justice(old)
    old['_copyright'] = copyright_ or old.get('_copyright', '')
    days = sorted(k for k in old if not k.startswith('_'))
    for k in days[:-KEEP_DAYS]: del old[k]
    # Opt-in publication fallback. Default remains unchanged until owner
    # elects citations-only distribution after rights-holder review.
    mode = os.environ.get('ORA_READINGS_PUBLICATION_MODE', 'full').strip().lower()
    if mode not in ('full', 'references-only'):
        raise ValueError('ORA_READINGS_PUBLICATION_MODE must be full or references-only')
    if mode == 'references-only':
        from publication_readings import references_only
        old = references_only(old)
    else:
        old.pop('_publication_mode', None)
    write_archive(out_path, old)
    if output := os.environ.get('GITHUB_OUTPUT'):
        with open(output, 'a', encoding='utf-8') as workflow_output:
            workflow_output.write(f"readings_feed={'fallback' if rss_failed else 'available'}\n")
    if held_dates and (summary := os.environ.get('GITHUB_STEP_SUMMARY')):
        try:
            with open(summary, 'a', encoding='utf-8') as report:
                report.write('**Possible reading corrections held for review:** '
                             + ', '.join(sorted(held_dates))
                             + '. Ora kept the previously published wording because no reliable source revision was available. Fingerprints are in the import log.\n')
        except OSError:
            # The archive is already intact; summary failure must not
            # discard valid first fills or independent audio updates.
            print('::warning::Could not write the correction review summary; see import warnings.')
    print(f'{len(new)} days from feed; {len(days)} total in {out_path}')


if __name__ == '__main__': main()
