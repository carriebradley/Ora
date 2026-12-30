#!/usr/bin/env python3
"""Standalone prototype: prepare tomorrow's Roman Mass readings from the official dated USCCB
page when tomorrow is not in the RSS feed yet.

NOT wired into Ora. It imports nothing from the repo, writes nothing to the repo, and makes no
network call unless you pass --live. Everything is stdlib-only (Python 3.9+).

Design rule: FAIL CLOSED. A dated page is accepted only if *every* check passes:
  1. final URL is https://bible.usccb.org/bible/readings/MMDDYY[-Variant].cfm for the target date
  2. the page itself also says that date (canonical link / og:url / <time> / header date) and
     nothing on it says a different date
  3. the page is the expected Mass FORM (Christmas Day vs Night/Dawn/Vigil, Lord's Supper vs
     Chrism, ...), by URL variant, by title/heading words and by pinned citations
  4. every appointed section for that day's rank is present, once, in order, with text, and no
     unexpected section is present
  5. it is not a copy of the neighbouring day's readings
Then merge: valid RSS beats the page; existing good text is never replaced by the page; audio
fields are always carried over.

UNVERIFIED: the live bible.usccb.org dated-page markup could not be fetched from the build
sandbox. The parser understands (a) the RSS-description shape Ora already parses
(<h4>Label <a>cite</a></h4> + body) and (b) a "b-verse" block shape recalled from memory. Both are
tested only against synthetic fixtures. Validate a real saved page with:
    python3 usccb_dated_page.py --page saved.html --url <final url> --date YYYY-MM-DD --calendar cal.json

Checked against the live 2026-12-11 page (tests/test_usccb_dated_page.py): readings sit in one
div.b-verse container; a section ends when that container closes, so the memorial links and the
podcast / Español / calendar / e-mail buttons after it are never read as Gospel text.
"""
from __future__ import annotations

import argparse
import copy
import datetime as dt
import hashlib
import json
import re
import sys
import time
from dataclasses import dataclass, field
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from typing import Callable, Optional
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

EASTERN = ZoneInfo('America/New_York')
HOST = 'bible.usccb.org'
RECORD_KEYS = {'title', 'link', 'sections', 'audio', 'audio_suffix'}
AUDIO_KEYS = ('audio', 'audio_suffix')
MIN_TEXT_CHARS = 12
PLACEHOLDER_MAX_CHARS = 160   # a real passage can say "I am coming soon"; a placeholder notice is short

R1, PS, R2, SEQ, ACC, GOS = 'reading1', 'psalm', 'reading2', 'sequence', 'acclamation', 'gospel'
ORDER = (R1, PS, R2, SEQ, ACC, GOS)
ONE_READING = (R1, PS, ACC, GOS)
TWO_READINGS = (R1, PS, R2, ACC, GOS)

# ---------------------------------------------------------------- dates / URLs

def eastern_tomorrow(now: dt.datetime) -> dt.date:
    """Calendar date after `now` in Boston (America/New_York). `now` must be timezone-aware."""
    if now.tzinfo is None or now.utcoffset() is None:
        raise ValueError('now must be timezone-aware')
    return now.astimezone(EASTERN).date() + dt.timedelta(days=1)


def slug(d: dt.date) -> str:
    return d.strftime('%m%d%y')


def page_url(d: dt.date, variant: str = '') -> str:
    return f'https://{HOST}/bible/readings/{slug(d)}' + (f'-{variant}' if variant else '') + '.cfm'


_LINK_RE = re.compile(r'^/bible/readings/(\d{2})(\d{2})(\d{2})(?:-([A-Za-z]+))?\.cfm$')


def parse_link(url: str):
    """-> (date, variant, scheme, host) or None when the URL is not a dated reading page."""
    try:
        u = urlparse(url or '')
    except ValueError:
        return None
    m = _LINK_RE.match(u.path or '')
    if not m:
        return None
    try:
        d = dt.date(2000 + int(m.group(3)), int(m.group(1)), int(m.group(2)))
    except ValueError:
        return None
    return d, (m.group(4) or ''), u.scheme.lower(), (u.hostname or '').lower()


# ---------------------------------------------------------------- citations / labels

def cite_alts(cite: str) -> frozenset:
    """'A or B' -> {norm(A), norm(B)}; case, dash, whitespace and 'and'/',' drift removed."""
    out = set()
    for part in re.split(r'\bor\b', (cite or '').lower()):
        p = part.replace('\xa0', ' ')
        p = re.sub(r'[‐-―−]', '-', p)
        p = re.sub(r'\band\b|&', ',', p)
        p = re.sub(r'[\s.]+', '', p)
        if p:
            out.add(p)
    return frozenset(out)


def cite_matches(got: str, pinned: str) -> bool:
    g, p = cite_alts(got), cite_alts(pinned)
    return bool(g) and g <= p


_LABELS = [
    (R1, re.compile(r'^(reading( 1| i| one)?|first reading)$')),
    (R2, re.compile(r'^(reading (2|ii|two)|second reading)$')),
    # The dated February 1, 2027 page prints simply 'Responsorial'.
    (PS, re.compile(r'^(responsorial(?: psalm)?|psalm)$')),
    (SEQ, re.compile(r'^sequence(?:\s*(?:--|[–—-])\s*optional)?$')),
    (ACC, re.compile(r'^(alleluia|verse before the gospel|gospel acclamation|acclamation before the gospel|lenten gospel acclamation)$')),
    (GOS, re.compile(r'^gospel$')),
]


def is_or_marker(text: str) -> bool:
    """'Or', 'OR' and 'OR:' (2027-01-10 prints 'OR:') introduce the next printed option."""
    return ' '.join((text or '').replace('\xa0', ' ').split()).lower().rstrip(':').strip() == 'or'


def repeated_response_options(text: str, source_reference: str = '', require_reference: bool = False) -> bool:
    """Only accept standalone Or markers separating recurring psalm refrains.

    A numeric parenthetical verse reference may prefix the first printed
    response. A date-specific named reference may also be independently pinned.
    Do not remove any wording or normalize away distinct readings.
    """
    lines = [' '.join(line.split()) for line in text.splitlines() if line.strip()]
    markers = [i for i, line in enumerate(lines) if is_or_marker(line)]
    if not markers:
        return True
    pairs = []
    for number, i in enumerate(markers):
        if i == 0 or i == len(lines) - 1:
            return False
        before = re.fullmatch(r'R\.\s+(.+)', lines[i-1], re.I)
        after = re.fullmatch(r'R\.\s+(.+)', lines[i+1], re.I)
        # The first printed reference can touch the response or R. marker.
        # Accept only a numeric or explicitly pinned reference, never arbitrary wording.
        reference_pattern = re.escape(source_reference) if source_reference else r'\d+[a-z]?'
        # A witnessed numeric reference may have typographic space just
        # inside its parentheses (not within the reference itself). Apply
        # this only to an explicit numeric pin; never strip response text
        # or relax named/unpinned references.
        if source_reference and re.fullmatch(r'\d+(?:[a-d]|ab|bc|cd)?', source_reference):
            reference_pattern = r'\s*' + reference_pattern + r'\s*'
        numbered = (re.fullmatch(r'R\.\s*\(' + reference_pattern + r'\)\s*(\S.*)', lines[i-1], re.I)
                    if number == 0 else None)
        if number == 0 and source_reference and require_reference and not numbered:
            return False
        if not (before or numbered) or not after:
            return False
        first = numbered.group(1) if numbered else before.group(1)
        pair = (first, after.group(1))
        if pair[0] == pair[1]:
            return False
        pairs.append(pair)
    return len(pairs) >= 2 and len(set(pairs)) == 1


def classify_label(label: str) -> Optional[str]:
    l = ' '.join((label or '').lower().replace('\xa0', ' ').split())
    # 2026-12-28 prints the heading 'Alleluia See' with an empty citation link: the 'See' belongs to
    # the (missing) citation, not to the section name.
    l = re.sub(r'^alleluia\s+(see|cf\.?)$', 'alleluia', l)
    for role, rx in _LABELS:
        if rx.match(l):
            return role
    return None


_FORM_RX = {
    'vigil': re.compile(r'\bvigil\b'),
    'night': re.compile(r'\b(during the night|at night|midnight|night)\b'),
    'dawn': re.compile(r'\bdawn\b'),
    'day': re.compile(r'\b(during the day|mass of the day)\b'),
    'chrism': re.compile(r'\bchrism\b'),
    'supper': re.compile(r"\blord.?s supper\b"),
    'morning': re.compile(r'\bin the morning\b'),
}


def form_words(text: str) -> frozenset:
    t = (text or '').lower().replace('’', "'")
    return frozenset(k for k, rx in _FORM_RX.items() if rx.search(t))


_WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
           'september', 'october', 'november', 'december']
_DATE_TEXT = re.compile(r'\b(' + '|'.join(_MONTHS) + r')\s+(\d{1,2}),?\s+(\d{4})\b', re.I)
_PLACEHOLDER = re.compile(r'(not yet available|coming soon|no readings|to be announced|placeholder|lorem ipsum|text not available|(?:reading|scripture) text unavailable|loading readings)', re.I)


# ---------------------------------------------------------------- page parser

@dataclass
class Page:
    title: str = ''
    h1: str = ''
    canonical: str = ''
    og_url: str = ''
    date_evidence: list = field(default_factory=list)   # [(source, date)]
    groups: list = field(default_factory=list)          # [{'heading','words'}]
    sections: list = field(default_factory=list)        # [{'label','cite','text','alternatives','group'}]


class _PageParser(HTMLParser):
    SKIP = {'script', 'style', 'noscript', 'template'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.p = Page()
        self.title, self.h1 = [], []
        self.in_title = self.in_h1 = False
        self.skip = 0
        self.stop = False
        self.mode = None            # label | body | heading | None
        self.cur = None
        self.label_tag = self.heading_tag = None
        self.heading_buf = []
        self.in_a = False
        self.addr_tag, self.addr_depth = None, 0
        self.cap_tag, self.cap_depth, self.cap_buf = None, 0, []
        self.verse_tag, self.verse_depth = None, 0   # the dated page's reading container (div.b-verse)
        self.in_alt_cite = False
        self.group = -1

    # -- helpers
    @staticmethod
    def _text(parts):
        text = ''.join(parts).replace('\xa0', ' ')
        lines = [re.sub(r'[ \t]+', ' ', l).strip() for l in text.split('\n')]
        return re.sub(r'\n{3,}', '\n\n', '\n'.join(lines)).strip()

    @staticmethod
    def _cite(parts):
        return ' '.join(''.join(parts).replace('\xa0', ' ').split())

    def _new_section(self):
        c = {'label': [], 'cite': [], 'body': [], 'alts': [], 'pending_or': None, 'group': self.group}
        c['dest'] = c                       # where passage text goes: the default option or an alternative
        return c

    def _flush(self):
        c = self.cur
        self.cur = None
        if not c or not (c['label'] or c['cite']):
            return
        label = ' '.join(''.join(c['label']).split())
        if not self._cite(c['cite']) and re.fullmatch(r'Alleluia\s+(See|Cf\.?)', label, flags=re.I):
            label = 'Alleluia'   # 2026-12-28: empty citation link
        alternatives = [{'cite': self._cite(a['cite']), 'text': self._text(a['body'])} for a in c['alts']]
        own = {'cite': self._cite(c['cite']), 'text': self._text(c['body'])}
        prev = self.p.sections[-1] if self.p.sections else None
        if is_or_marker(label) and prev is not None and prev['group'] == c['group']:
            # A separate "Or" block (e.g. 2026-12-21) is the preceding section's next printed option.
            prev['alternatives'] += [own, *alternatives]
            return
        self.p.sections.append({'label': label, **own, 'alternatives': alternatives, 'group': c['group']})

    def _evidence(self, source, text):
        for m in _DATE_TEXT.finditer(text or ''):
            try:
                self.p.date_evidence.append((source, dt.date(int(m.group(3)), _MONTHS.index(m.group(1).lower()) + 1, int(m.group(2)))))
            except ValueError:
                self.p.date_evidence.append((source, None))

    def _url_evidence(self, source, url):
        if not url:
            return
        pl = parse_link(url)
        self.p.date_evidence.append((source, pl[0] if pl else None))

    # -- HTMLParser hooks
    def handle_starttag(self, tag, attrs):
        if self.stop:
            return
        a = {k: (v or '') for k, v in attrs}
        classes = set(a.get('class', '').split())
        if tag in self.SKIP:
            self.skip += 1
            return
        if self.addr_tag == tag:
            self.addr_depth += 1
        if self.cap_tag == tag:
            self.cap_depth += 1
        if self.verse_tag == tag:
            self.verse_depth += 1
        elif self.verse_tag is None and 'b-verse' in classes:
            self.verse_tag, self.verse_depth = tag, 1
        if tag == 'title':
            self.in_title = True
        elif tag == 'link' and a.get('rel', '').lower() == 'canonical':
            self.p.canonical = a.get('href', '')
            self._url_evidence('canonical', self.p.canonical)
        elif tag == 'meta' and a.get('property', '').lower() == 'og:url':
            self.p.og_url = a.get('content', '')
            self._url_evidence('og:url', self.p.og_url)
        elif tag == 'time' and a.get('datetime'):
            try:
                self.p.date_evidence.append(('time', dt.date.fromisoformat(a['datetime'][:10])))
            except ValueError:
                self.p.date_evidence.append(('time', None))
        elif tag == 'footer':
            self._flush(); self.mode = None; self.stop = True
        elif tag == 'h1':
            self.in_h1 = True
        elif tag == 'h4' or (tag in ('h3', 'h5') and 'name' in classes):
            self._flush()
            self.cur = self._new_section()
            self.mode, self.label_tag = 'label', tag
        elif tag in ('h2', 'h3'):
            self._flush(); self.mode, self.heading_tag, self.heading_buf = 'heading', tag, []
        elif tag == 'a' and self.mode == 'label':
            self.in_a = True
        elif tag == 'a' and self.mode == 'body' and self.cur and self.cur['pending_or'] is not None:
            # "or" followed by a citation link: the next printed option of this same section.
            parts, index = self.cur['pending_or']
            del parts[index]                # the marker is not passage text
            self.cur['pending_or'] = None
            alt = {'cite': [], 'body': []}
            self.cur['alts'].append(alt)
            self.cur['dest'] = alt
            self.in_alt_cite = True
        elif self.mode == 'body' and self.addr_tag is None and 'address' in classes and self.cur and not ''.join(self.cur['cite']).strip():
            self.addr_tag, self.addr_depth = tag, 1
        elif tag == 'br' and self.mode == 'body':
            self.cur['dest']['body'].append('\n')
        if self.cap_tag is None and any(re.search(r'(^|[-_])date($|[-_])', c.lower()) for c in classes):
            self.cap_tag, self.cap_depth, self.cap_buf = tag, 1, []

    def handle_endtag(self, tag):
        if tag in self.SKIP:
            self.skip = max(0, self.skip - 1)
            return
        if self.stop:
            return
        if tag == 'title':
            self.in_title = False
        elif tag == 'h1':
            self.in_h1 = False
        if self.mode == 'label' and tag == self.label_tag:
            self.mode = 'body'
        elif self.mode == 'heading' and tag == self.heading_tag:
            text = ' '.join(''.join(self.heading_buf).split())
            self._evidence('heading', text)
            w = form_words(text)
            if w:
                self.p.groups.append({'heading': text, 'words': w})
                self.group = len(self.p.groups) - 1
            self.mode = None
        if tag == 'a':
            self.in_a = self.in_alt_cite = False
        elif tag == 'p' and self.mode == 'body':
            self.cur['dest']['body'].append('\n\n')
        if self.addr_tag == tag:
            self.addr_depth -= 1
            if self.addr_depth <= 0:
                self.addr_tag, self.addr_depth = None, 0
        if self.cap_tag == tag:
            self.cap_depth -= 1
            if self.cap_depth <= 0:
                self._evidence('date-element', ''.join(self.cap_buf))
                self.cap_tag, self.cap_depth, self.cap_buf = None, 0, []
        if self.verse_tag == tag:
            self.verse_depth -= 1
            if self.verse_depth <= 0:
                # The last reading ends with its container. What follows on the live page (memorial
                # links, podcast / Español / calendar / e-mail buttons) is site navigation, not text.
                self._flush()
                if self.mode in ('label', 'body'):
                    self.mode = None
                self.verse_tag, self.verse_depth = None, 0

    def handle_data(self, data):
        if self.skip or self.stop:
            return
        if self.in_title:
            self.title.append(data)
        if self.in_h1:
            self.h1.append(data)
        if self.cap_tag is not None:
            self.cap_buf.append(data)
        if data.strip().startswith('- - -') or 'Lectionary for Mass' in data:
            self._flush(); self.mode = None; self.stop = True
            return
        if self.mode == 'label' and self.cur is not None:
            (self.cur['cite'] if self.in_a else self.cur['label']).append(data)
        elif self.mode == 'heading':
            self.heading_buf.append(data)
        elif self.mode == 'body' and self.cur is not None:
            c = self.cur
            if self.addr_tag:
                c['cite'].append(data)
            elif self.in_alt_cite:
                c['dest']['cite'].append(data)
            else:
                if is_or_marker(data):
                    # Kept as text unless the next thing is a citation link (see handle_starttag).
                    c['pending_or'] = (c['dest']['body'], len(c['dest']['body']))
                elif data.strip():
                    c['pending_or'] = None
                c['dest']['body'].append(data)

    def close(self):
        super().close()
        self._flush()


def parse_page(html_text: str) -> Page:
    ps = _PageParser()
    ps.feed(html_text or '')
    ps.close()
    p = ps.p
    p.title = ' '.join(''.join(ps.title).split())
    p.h1 = ' '.join(''.join(ps.h1).split())
    ps._evidence('title', p.title)
    ps._evidence('h1', p.h1)
    return p


_SITE_H1 = re.compile(r'^daily readings$', re.I)   # the live page's <h1> is the site section, not the day


def day_heading(page: Page) -> str:
    return page.h1 if page.h1 and not _SITE_H1.match(page.h1.strip()) else page.title


def clean_title(page: Page) -> str:
    return re.sub(r'\s*[|–—-]\s*USCCB.*$', '', day_heading(page), flags=re.I).strip()


# ---------------------------------------------------------------- expectations

@dataclass(frozen=True)
class FormSpec:
    key: str
    label: str
    variants: tuple               # acceptable URL variants; first is fetched first
    roles: tuple
    pins: dict = field(default_factory=dict)   # role -> pinned citation string (may contain 'or')
    words: frozenset = frozenset()             # form words the page may mention
    provenance: str = 'repo'                   # where the pins came from
    gospel_options: tuple = ()    # separately witnessed, ordered dated-page options
    source_title: str = ''       # optional exact dated-source heading
    optional_sequence: str = ''  # separately witnessed title, optional in RSS only
    psalm_response_pairs: int = 0  # independently witnessed recurring response pairs in the dated page
    psalm_response_reference: str = ''  # exact named, see-verse or compound verse reference before first refrain
    first_options: tuple = ()   # separately witnessed, ordered first-reading alternatives
    acclamation_uncited: bool = False  # explicit witness prints text without a Scripture citation
    combined_gospel_heading: str = ''  # exact independently witnessed combined citation
    combined_gospel_hashes: tuple = ()  # ordered normalized bodies, independently compared
    second_options: tuple = ()  # separately witnessed, ordered second-reading alternatives
    combined_second_heading: str = ''  # exact independently witnessed combined citation
    combined_second_hashes: tuple = ()  # ordered normalized bodies
    passion_note_hash: str = ''  # exact separately printed editorial guidance, not Scripture
    passion_body_hashes: tuple = ()  # independently compared full five appointed bodies


@dataclass
class Expectation:
    date: dt.date
    supported: bool
    reason: str = ''
    calendar: dict = field(default_factory=dict)
    kind: str = ''
    default: str = ''
    forms: dict = field(default_factory=dict)
    known: dict = field(default_factory=dict)   # extra named sets (verified neighbours) for wrong-day naming


CHRISTMAS_MORNING = FormSpec('morning', 'Christmas Eve, Mass in the Morning', ('',), ONE_READING,
    {R1: '2 Samuel 7:1-5, 8b-12, 14a, 16', PS: 'Psalm 89:2-3, 4-5, 27 and 29', GOS: 'Luke 1:67-79'},
    frozenset({'morning'}), 'app.js CHRISTMAS_EVE_MORNING')
_CHRISTMAS_DAY = FormSpec('day', 'Christmas, Mass during the Day', ('Day',), TWO_READINGS,
    {R1: 'Isaiah 52:7-10', PS: 'Psalm 98:1, 2-3, 3-4, 5-6', R2: 'Hebrews 1:1-6',
     GOS: 'John 1:1-18 or John 1:1-5, 9-14'}, frozenset({'day'}), 'app.js CHRISTMAS_DAY_CITATIONS')
_CHRISTMAS_ALTS = {
    'vigil': FormSpec('vigil', 'Christmas Vigil Mass', ('Vigil',), TWO_READINGS,
        {R1: 'Isaiah 62:1-5', PS: 'Psalm 89:4-5, 16-17, 27, 29', R2: 'Acts 13:16-17, 22-25',
         GOS: 'Matthew 1:1-25 or Matthew 1:18-25'}, frozenset({'vigil'}), 'app.js CHRISTMAS_MASS_FORMS'),
    'night': FormSpec('night', 'Christmas, Mass during the Night', ('Night',), TWO_READINGS,
        {R1: 'Isaiah 9:1-6', PS: 'Psalm 96:1-2, 2-3, 11-12, 13', R2: 'Titus 2:11-14', ACC: 'Luke 2:10-11',
         GOS: 'Luke 2:1-14'}, frozenset({'night'}), 'app.js CHRISTMAS_MASS_FORMS'),
    'dawn': FormSpec('dawn', 'Christmas, Mass at Dawn', ('Dawn',), TWO_READINGS,
        {R1: 'Isaiah 62:11-12', PS: 'Psalm 97:1, 6, 11-12', R2: 'Titus 3:4-7', ACC: 'Luke 2:14',
         GOS: 'Luke 2:15-20'}, frozenset({'dawn'}), 'app.js CHRISTMAS_MASS_FORMS'),
}
HOLY_THURSDAY_FORMS = {
    'supper': FormSpec('supper', "Holy Thursday, Mass of the Lord's Supper", ('', 'Supper'), TWO_READINGS,
        {R1: 'Exodus 12:1-8, 11-14', R2: '1 Corinthians 11:23-26', GOS: 'John 13:1-15'},
        frozenset({'supper'}), 'patch 0004 HOLY_THURSDAY_2027'),
    'chrism': FormSpec('chrism', 'Holy Thursday, Chrism Mass', ('Chrism',), TWO_READINGS,
        {R1: 'Isaiah 61:1-3a, 6a, 8b-9', GOS: 'Luke 4:16-21'}, frozenset({'chrism'}),
        'patch 0004 HOLY_THURSDAY_2027 (Chrism Mass reading set; roles unverified)'),
}
GOOD_FRIDAY_FORM = FormSpec('passion', "Good Friday, Celebration of the Lord's Passion", ('',), TWO_READINGS,
    {R1: 'Isaiah 52:13-53:12', PS: 'Psalm 31:2, 6, 12-13, 15-16, 17, 25', R2: 'Hebrews 4:14-16; 5:7-9',
     ACC: 'Philippians 2:8-9', GOS: 'John 18:1-19:42'}, frozenset(), 'patch 0003 GOOD_FRIDAY_MASS_2027')
PENTECOST_DAY_2027 = FormSpec('day', 'Pentecost, Mass during the Day', ('Day',), (R1, PS, R2, SEQ, ACC, GOS),
    {R1: 'Acts 2:1-11', PS: 'Psalm 104:1, 24, 29-30, 31, 34', GOS: 'John 20:19-23 or John 15:26-27; 16:12-15'},
    frozenset({'day'}), 'app.js PENTECOST_DAY_MASS')

# Every pinned set the prototype knows, used to name a WRONG service when a page matches one.
KNOWN_SETS = {
    'christmas-eve-morning': CHRISTMAS_MORNING, 'christmas-day': _CHRISTMAS_DAY,
    'christmas-vigil': _CHRISTMAS_ALTS['vigil'], 'christmas-night': _CHRISTMAS_ALTS['night'],
    'christmas-dawn': _CHRISTMAS_ALTS['dawn'], 'holy-thursday-lords-supper': HOLY_THURSDAY_FORMS['supper'],
    'holy-thursday-chrism': HOLY_THURSDAY_FORMS['chrism'], 'good-friday-passion': GOOD_FRIDAY_FORM,
    'pentecost-day-2027': PENTECOST_DAY_2027,
}

# Structure assumptions taken from the general shape of the Roman Lectionary, NOT from the repo.
# A wrong entry here can only cause a wrong REJECTION (the section-count check is exact).
TWO_READING_FEASTS = re.compile(r'(Ash Wednesday|Presentation of the Lord|Transfiguration of the Lord|'
                                r'Exaltation of the (Holy )?Cross|Dedication of the Lateran)', re.I)
MULTI_MASS = re.compile(r'(Ascension of the Lord|Assumption|Peter and Paul|Nativity of Saint John the Baptist|'
                        r'^Easter Sunday|^Pentecost Sunday)', re.I)
PENTECOST_DAY_ISO = '2027-05-16'


def _unsupported(d, cal, reason):
    return Expectation(d, False, reason, cal)


def _supported(d, cal, kind, forms, default):
    return Expectation(d, True, '', cal, kind, default, {f.key: f for f in forms})


def _plain(key, label, roles):
    return FormSpec(key, label, ('',), roles)


def verified_pins(entry: dict) -> dict:
    """Pin every supplied appointment, not only Sunday psalms. The psalm
    slot can hold a canticle; rows without a verified psalm remain unchanged."""
    pins = {R1: entry['first'], GOS: entry['gospel']}
    if entry.get('second'):
        pins[R2] = entry['second']
    if entry.get('psalm'):
        pins[PS] = entry['psalm']
    if entry.get('acclamation'):
        pins[ACC] = entry['acclamation']
    if entry.get('optional_sequence'):
        pins[SEQ] = entry['optional_sequence']
    return pins


_VERIFIABLE_KINDS = ('weekday', 'sunday-or-solemnity', 'saint-feast', 'two-reading-feast')
# Date-only storage can hold only one Christmas Mass per date. Enable the
# two verified defaults explicitly; a row cannot enable any alternate Mass.
_CHRISTMAS_RECOVERY = {
    '2026-12-24': ('christmas-eve', CHRISTMAS_MORNING),
    '2026-12-25': ('christmas', _CHRISTMAS_DAY),
}


def _verified_christmas_default(exp: Expectation, row: dict) -> Expectation:
    entry = _CHRISTMAS_RECOVERY.get(exp.date.isoformat())
    if entry is None or entry[0] != exp.kind:
        return _unsupported(exp.date, exp.calendar, 'verified_christmas_calendar_mismatch')
    spec = entry[1]
    if row.get('mass_form') != spec.key or row.get('source') != page_url(exp.date, spec.variants[0]):
        return _unsupported(exp.date, exp.calendar, 'verified_christmas_source_or_form_mismatch')
    keys = {R1: 'first', PS: 'psalm', R2: 'second', GOS: 'gospel'}
    if any(not isinstance(row.get(keys[r]), str) or
           cite_alts(row[keys[r]]) != cite_alts(citation)
           for r, citation in spec.pins.items()):
        return _unsupported(exp.date, exp.calendar, 'verified_christmas_pins_mismatch')
    exp.forms = {spec.key: spec}
    return exp


# Only the independently checked, single-form 2027 celebration. The publisher
# prints one uncited editorial paragraph between the acclamation and Passion.
# It is not an appointed reading; keep its provenance/hash and source link,
# never append editorial prose to Scripture or accept an arbitrary extra block.
_GOOD_FRIDAY_RECOVERY_DATE = '2027-03-26'
_GOOD_FRIDAY_SOURCE_TITLE = 'Good Friday of the Lord’s Passion'


def _verified_good_friday(exp: Expectation, row: dict) -> Expectation:
    spec = GOOD_FRIDAY_FORM
    keys = {R1: 'first', PS: 'psalm', R2: 'second', ACC: 'acclamation', GOS: 'gospel'}
    allowed = set(keys.values()) | {'source', 'source_title', 'mass_form', 'form',
                                     'passion_note_hash', 'passion_body_hashes'}
    hashes = row.get('passion_body_hashes')
    hexhash = lambda value: isinstance(value, str) and re.fullmatch(r'[0-9a-f]{64}', value)
    if (exp.kind != 'good-friday' or exp.calendar.get('rank') != 'Triduum'
            or exp.calendar.get('season') != 'Paschal Triduum' or set(row) - allowed
            or row.get('mass_form') != 'passion' or row.get('form', 'default') != 'default'
            or row.get('source') != page_url(exp.date)
            or row.get('source_title') != _GOOD_FRIDAY_SOURCE_TITLE
            or not hexhash(row.get('passion_note_hash')) or not isinstance(hashes, list)
            or len(hashes) != len(TWO_READINGS) or not all(map(hexhash, hashes))
            or len(set([*hashes, row['passion_note_hash']])) != len(TWO_READINGS)+1
            or any(not isinstance(row.get(keys[r]), str) or
                   cite_alts(row[keys[r]]) != cite_alts(citation)
                   for r, citation in spec.pins.items())):
        return _unsupported(exp.date, exp.calendar, 'verified_good_friday_witness_invalid')
    exp.forms = {spec.key: FormSpec(spec.key, spec.label, spec.variants, spec.roles, spec.pins,
                                    source_title=_GOOD_FRIDAY_SOURCE_TITLE,
                                    passion_note_hash=row['passion_note_hash'],
                                    passion_body_hashes=tuple(hashes))}
    return exp


def _body_hash(text):
    return hashlib.sha256(' '.join(text.split()).encode('utf-8')).hexdigest() if isinstance(text, str) else ''


def valid_combined_gospel_witness(heading, hashes, options, source_title):
    """A combined header is not a generic license to split any reading.
    Require two fully cited ordered Gospel options, a witnessed exact header
    (allow only the second book abbreviation when both books are identical),
    and the independently observed hashes of the two distinct bodies.
    """
    if (not source_title or not isinstance(heading, str)
            or not isinstance(options, list) or len(options) != 2
            or not all(isinstance(c, str) for c in options)
            or not isinstance(hashes, list) or len(hashes) != 2
            or not all(isinstance(h, str) and re.fullmatch(r'[0-9a-f]{64}', h) for h in hashes)
            or hashes[0] == hashes[1]):
        return False
    refs = [re.fullmatch(r'(.+?) (\d+:[0-9a-z, –—-]+)', c) for c in options]
    if not all(refs):
        return False
    allowed = [options[0] + ' or ' + options[1]]
    if refs[0].group(1) == refs[1].group(1):
        allowed.append(options[0] + ' or ' + refs[1].group(2))
    return heading in allowed


def _apply_verified(exp: Expectation, verified: dict) -> Expectation:
    """Pin the default form from Ora's own table, keep any memorial option as a SEPARATE
    non-default form, and name sibling days so a neighbour's set is reported as `wrong_day`."""
    iso = exp.date.isoformat()
    exp.known = {}
    for k, row in verified.items():
        if not isinstance(row, dict) or not row.get('first') or not row.get('gospel'):
            continue
        if k != iso:   # a day's own default set is the expectation itself, not a "wrong day"
            exp.known[f'verified-{k}'] = FormSpec('known', k, ('',), (), verified_pins(row))
        mem = row.get('memorial')
        if isinstance(mem, dict) and mem.get('first') and mem.get('gospel'):
            exp.known[f'verified-{k}#memorial'] = FormSpec('known', k, ('',), (), verified_pins(mem))
    row = verified.get(iso)
    if not exp.supported or not isinstance(row, dict):
        return exp
    if iso == _GOOD_FRIDAY_RECOVERY_DATE:
        return _verified_good_friday(exp, row)
    if 'passion_note_hash' in row or 'passion_body_hashes' in row:
        return _unsupported(exp.date, exp.calendar, 'verified_good_friday_date_mismatch')
    if iso in _CHRISTMAS_RECOVERY:
        return _verified_christmas_default(exp, row)
    if exp.kind not in _VERIFIABLE_KINDS:
        return exp
    if not row.get('first') or not row.get('gospel'):
        return _unsupported(exp.date, exp.calendar, 'verified_row_incomplete')
    base = exp.forms[exp.default]
    if bool(row.get('second')) != (R2 in base.roles):
        return _unsupported(exp.date, exp.calendar, 'verified_table_conflicts_with_calendar')
    gospel_options = row.get('gospel_options', [])
    first_options = row.get('first_options', [])
    combined_gospel_heading = row.get('combined_gospel_heading', '')
    combined_gospel_hashes = row.get('combined_gospel_hashes', [])
    second_options = row.get('second_options', [])
    combined_second_heading = row.get('combined_second_heading', '')
    combined_second_hashes = row.get('combined_second_hashes', [])
    acclamation_uncited = row.get('acclamation_uncited', False)
    source_title = row.get('source_title', '')
    optional_sequence = row.get('optional_sequence', '')
    psalm_response_pairs = row.get('psalm_response_pairs', 0)
    psalm_response_reference = row.get('psalm_response_reference', '')
    if (('combined_gospel_heading' in row or 'combined_gospel_hashes' in row) and
            (first_options or optional_sequence or
             (psalm_response_pairs and not psalm_response_reference) or
             not valid_combined_gospel_witness(combined_gospel_heading, combined_gospel_hashes, gospel_options, source_title))):
        return _unsupported(exp.date, exp.calendar, 'verified_combined_gospel_witness_invalid')
    if any(k in row for k in ('second_options', 'combined_second_heading', 'combined_second_hashes')):
        if (R2 not in base.roles or first_options or gospel_options or optional_sequence
                or psalm_response_pairs or acclamation_uncited
                or not isinstance(source_title, str)
                or not valid_combined_gospel_witness(combined_second_heading, combined_second_hashes, second_options, source_title)
                or not isinstance(row.get('second'), str)
                or row['second'] != ' or '.join(second_options)
                or len(cite_alts(row['second'])) != 2):
            return _unsupported(exp.date, exp.calendar, 'verified_combined_second_witness_invalid')
    if (not isinstance(gospel_options, list) or
            (gospel_options and (len(gospel_options) < 2 or
             any(not isinstance(c, str) or len(cite_alts(c)) != 1 for c in gospel_options) or
             len(cite_alts(' or '.join(gospel_options))) != len(gospel_options) or
             cite_alts(' or '.join(gospel_options)) != cite_alts(row['gospel']))) or
            ('first_options' in row and (
              not isinstance(first_options, list) or len(first_options) < 2 or
              any(not isinstance(c, str) or len(cite_alts(c)) != 1 for c in first_options) or
              len(cite_alts(' or '.join(first_options))) != len(first_options) or
              tuple(cite_alts(c) for c in first_options) != tuple(
                  cite_alts(c) for c in re.split(r'\bor\b', row['first'], flags=re.I)) or
              not source_title or gospel_options or psalm_response_pairs)) or
            (type(acclamation_uncited) is not bool or
             (acclamation_uncited and (not source_title or row.get('acclamation') or ACC not in base.roles))) or
            not isinstance(source_title, str) or not isinstance(optional_sequence, str) or
            ('psalm_response_pairs' in row and (type(psalm_response_pairs) is not int or
              not 2 <= psalm_response_pairs <= 20 or not source_title or not isinstance(row.get('psalm'), str)
              or len(cite_alts(row['psalm'])) != 1)) or
            ('psalm_response_reference' in row and (not psalm_response_pairs or
              not isinstance(psalm_response_reference, str) or
              not re.fullmatch(r'(?:[1-3]? ?[A-Z][a-z]+(?: [A-Z][a-z]+)* \d+:\d+[a-z]?|see \d+[a-z]?|\d+(?:[a-d]|ab|bc|cd)?)', psalm_response_reference))) or
            (optional_sequence and (len(cite_alts(optional_sequence)) != 1 or SEQ in base.roles or not source_title))):
        return _unsupported(exp.date, exp.calendar, 'verified_option_pins_invalid')
    forms = {exp.default: FormSpec(base.key, base.label, base.variants, base.roles, verified_pins(row),
                                   base.words, 'caller-supplied verified table', tuple(gospel_options), source_title, optional_sequence, psalm_response_pairs, psalm_response_reference,
                                   first_options=tuple(first_options), acclamation_uncited=acclamation_uncited,
                                   combined_gospel_heading=combined_gospel_heading, combined_gospel_hashes=tuple(combined_gospel_hashes),
                                   second_options=tuple(second_options), combined_second_heading=combined_second_heading,
                                   combined_second_hashes=tuple(combined_second_hashes))}
    mem = row.get('memorial')
    if isinstance(mem, dict) and mem.get('first') and mem.get('gospel'):
        forms['memorial'] = FormSpec('memorial', 'Memorial option (separate from the day\'s default readings)', ('',),
                                     ONE_READING, verified_pins(mem), frozenset(), 'caller-supplied memorial pins')
    exp.forms = forms
    return exp


def expectation_for(d: dt.date, cal: Optional[dict], verified: Optional[dict] = None,
                    require_verified: bool = False) -> Expectation:
    """`require_verified` is PILOT MODE: a date is supported only if `verified` has a complete row
    for it AND that row was applied to the default form. Anything else is refused, never accepted on
    page shape alone."""
    if require_verified and not isinstance((verified or {}).get(d.isoformat()), dict):
        return _unsupported(d, cal or {}, 'unverified_date_pilot_mode')
    exp = _expectation_for(d, cal)
    if verified:
        exp = _apply_verified(exp, verified)
    christmas = _CHRISTMAS_RECOVERY.get(d.isoformat())
    special_verified = (christmas is not None and exp.kind == christmas[0] and
                        tuple(exp.forms) == (christmas[1].key,) and
                        isinstance((verified or {}).get(d.isoformat()), dict))
    passion_verified = (d.isoformat() == _GOOD_FRIDAY_RECOVERY_DATE and exp.kind == 'good-friday'
                        and tuple(exp.forms) == ('passion',) and bool(exp.forms['passion'].passion_note_hash))
    if require_verified and exp.supported and exp.kind not in _VERIFIABLE_KINDS and not (special_verified or passion_verified):
        return _unsupported(d, exp.calendar, 'unverified_date_pilot_mode')   # a row exists but cannot pin this kind of day
    return exp


def _expectation_for(d: dt.date, cal: Optional[dict]) -> Expectation:
    """Which Mass form and sections must a page for `d` have? `cal` is Ora's calendar.js entry
    ({title, rank, season}); without it nothing is supported."""
    if not cal or not cal.get('title') or not cal.get('rank'):
        return _unsupported(d, cal or {}, 'no_calendar_entry')
    title, rank, season = cal['title'], cal['rank'], cal.get('season', '')
    md, iso, sunday = d.strftime('%m-%d'), d.isoformat(), d.weekday() == 6

    if md == '12-25':
        return _supported(d, cal, 'christmas', [_CHRISTMAS_DAY, *_CHRISTMAS_ALTS.values()], 'day')
    if md == '12-24' and rank == 'Weekday':
        return _supported(d, cal, 'christmas-eve', [CHRISTMAS_MORNING], 'morning')
    if re.match(r'^Holy Thursday', title):
        return _supported(d, cal, 'holy-thursday', list(HOLY_THURSDAY_FORMS.values()), 'supper')
    if re.match(r'^Good Friday', title):
        return _supported(d, cal, 'good-friday', [GOOD_FRIDAY_FORM], 'passion')
    if re.match(r'^Holy Saturday', title):
        return _unsupported(d, cal, 'holy_saturday_no_day_mass_page_is_easter_vigil')
    if re.match(r'^Palm Sunday', title):
        return _unsupported(d, cal, 'palm_sunday_two_gospels_procession_and_passion')
    if re.match(r'^Pentecost Sunday', title) and iso == PENTECOST_DAY_ISO:
        return _supported(d, cal, 'pentecost', [PENTECOST_DAY_2027], 'day')
    if MULTI_MASS.search(title):
        return _unsupported(d, cal, 'multi_mass_solemnity_variants_unverified')
    if re.search(r'Faithful Departed', title, re.I):
        return _unsupported(d, cal, 'all_souls_three_sets')

    octave = rank == 'Solemnity' and re.search(r'Octave of Easter', title) is not None
    if rank in ('Weekday', 'Memorial') or octave:
        return _supported(d, cal, 'weekday', [_plain('default', title, ONE_READING)], 'default')
    if rank in ('Sunday', 'Solemnity') or (sunday and rank in ('Feast', 'Feast of the Lord')):
        return _supported(d, cal, 'sunday-or-solemnity', [_plain('default', title, TWO_READINGS)], 'default')
    if TWO_READING_FEASTS.search(title):
        return _supported(d, cal, 'two-reading-feast', [_plain('default', title, TWO_READINGS)], 'default')
    if rank == 'Feast':
        return _supported(d, cal, 'saint-feast', [_plain('default', title, ONE_READING)], 'default')
    return _unsupported(d, cal, f'rank_{rank.replace(" ", "_").lower()}_structure_unverified')


# ---------------------------------------------------------------- validation

def roles_of(sections) -> dict:
    out = {}
    for s in sections:
        r = classify_label(s.get('label', ''))
        if r and r not in out:
            out[r] = s
    return out


def check_sections(sections, spec: FormSpec, known: Optional[dict] = None, *, dated_page: bool = False) -> list:
    """Structure + pins + wrong-service naming for one candidate section list."""
    bad = []
    if not isinstance(sections, list) or not sections:
        return ['no_sections']
    seen, roles = {}, []
    for s in sections:
        if not isinstance(s, dict):
            return ['malformed_section']
        r = classify_label(s.get('label', ''))
        if r is None:
            bad.append(f"unknown_label:{s.get('label', '')!r}")
            continue
        if r in seen:
            bad.append(f'duplicate_section:{r}')
            continue
        seen[r] = s
        roles.append(r)
    allowed = set(spec.roles)
    if spec.optional_sequence:
        allowed.add(SEQ)
        # The witnessed dated page prints the optional sequence; RSS is
        # permitted to omit it. Never require it on unrelated dates.
        if dated_page and SEQ not in seen:
            bad.append('missing_printed_optional_sequence')
        if dated_page and SEQ in seen and not re.fullmatch(
                r'sequence\s*(?:--|[–—-])\s*optional',
                ' '.join(seen[SEQ].get('label','').casefold().split())):
            bad.append('optional_sequence_rubric_mismatch')
    for r in spec.roles:
        if r not in seen:
            bad.append(f'missing_section:{r}')
    for r in roles:
        if r not in allowed:
            bad.append(f'unexpected_section:{r}')
    present = [r for r in roles if r in allowed]
    if present != sorted(present, key=ORDER.index):
        bad.append('section_order')
    for r, s in seen.items():
        if r not in allowed:
            continue
        t = (s.get('text') or '').strip()
        if r == ACC and spec.acclamation_uncited and (s.get('cite') or '').strip():
            bad.append('unexpected_acclamation_citation')
        if not (s.get('cite') or '').strip():
            # The feed gives many Alleluia / Verse sections with no citation. That is accepted only
            # when the acclamation text itself is present (more than the bare "R. Alleluia" refrain).
            if r == ACC:
                body = re.sub(r'[^A-Za-z0-9]', '', re.sub(r'\b(?:alleluia|r|v)\b', '', t, flags=re.I))
                if len(body) < MIN_TEXT_CHARS:
                    bad.append('uncited_acclamation_without_text')
            else:
                bad.append(f'missing_cite:{r}')
        if len(re.sub(r'\s+', '', t)) < MIN_TEXT_CHARS:
            bad.append(f'empty_or_short_text:{r}')
        elif len(t) < PLACEHOLDER_MAX_CHARS and _PLACEHOLDER.search(t):
            bad.append(f'placeholder_text:{r}')
        alternatives = s.get('alternatives', [])
        if not isinstance(alternatives, list):
            bad.append(f'malformed_alternative:{r}')
            continue
        for alt in alternatives:
            if not isinstance(alt, dict):
                bad.append(f'malformed_alternative:{r}')
                continue
            ref, body = alt.get('cite'), alt.get('text')
            if (not isinstance(ref, str) or not ref.strip() or not isinstance(body, str)
                    or len(re.sub(r'\s+', '', body)) < MIN_TEXT_CHARS
                    or (len(body) < PLACEHOLDER_MAX_CHARS and _PLACEHOLDER.search(body))):
                bad.append(f'malformed_alternative:{r}')
        # The July 11, 2027 dated page joins long/short second-reading
        # forms in one paragraph sequence with a combined citation. A
        # citation pin alone is not evidence that the parser separated them.
        # Fail closed for regular verified dated pages; keep RSS and the
        # separately supported Christmas paths unchanged. Recurring psalm
        # refrain choices are handled by their own structural validators.
        if (dated_page and spec.provenance == 'caller-supplied verified table'
                and r in (R1, R2, ACC, GOS)):
            bodies = [t, *(a.get('text', '') for a in alternatives if isinstance(a, dict)
                          and isinstance(a.get('text'), str))]
            refs = [s.get('cite', ''), *(a.get('cite', '') for a in alternatives
                    if isinstance(a, dict) and isinstance(a.get('cite'), str))]
            if (any(len(cite_alts(ref)) > 1 for ref in refs)
                    or any(is_or_marker(line) for body in bodies for line in body.splitlines())):
                bad.append(f'unseparated_dated_option:{r}')
        if (spec.optional_sequence or spec.psalm_response_pairs) and r == PS and not repeated_response_options(t, spec.psalm_response_reference, dated_page):
            bad.append('unseparated_psalm_option')
        if spec.psalm_response_pairs:
            # This date's witnessed choices are recurring refrains within
            # one psalm, not alternate readings. The RSS may use one refrain.
            markers = sum(is_or_marker(line) for line in t.splitlines())
            # A separately hash-witnessed combined Gospel has its own
            # strict ordered option checks. No other role is exempted.
            if alternatives and not (r == GOS and spec.combined_gospel_heading):
                bad.append(f'unexpected_printed_option:{r}')
            if r == PS and dated_page and markers != spec.psalm_response_pairs:
                bad.append('psalm_response_pair_count_mismatch')
            if r != PS and markers:
                bad.append(f'unseparated_option:{r}')
        # A date may explicitly pin alternative first readings. Dated pages
        # must keep every witnessed option separate and ordered. RSS may carry
        # one authorized option, never a combined citation/body or other choice.
        if spec.first_options:
            if r != R1:
                if alternatives:
                    bad.append(f'unexpected_printed_option:{r}')
                if any(is_or_marker(line) for line in t.splitlines()):
                    bad.append(f'unseparated_option:{r}')
            if r == R1:
                expected = tuple(cite_alts(c) for c in spec.first_options)
                refs = (cite_alts(s.get('cite', '')), *(
                    cite_alts(a.get('cite', '')) for a in alternatives
                    if isinstance(a, dict) and isinstance(a.get('cite'), str)))
                if (dated_page or alternatives) and refs != expected:
                    bad.append('first_options_mismatch')
                elif not dated_page and not alternatives and refs[0] not in expected:
                    bad.append('first_option_mismatch')
                bodies = [t, *(a['text'] for a in alternatives
                              if isinstance(a, dict) and isinstance(a.get('text'), str))]
                normalized = [' '.join(b.split()) for b in bodies]
                if len(set(normalized)) != len(normalized):
                    bad.append('duplicate_first_option_text')
                if any(is_or_marker(line) for b in bodies for line in b.splitlines()):
                    bad.append('unseparated_first_option')
        # The witnessed long/short second reading follows the same separation
        # rule, but cannot opt into other alternative structures.
        if spec.second_options:
            if r != R2:
                if alternatives:
                    bad.append(f'unexpected_printed_option:{r}')
                if any(is_or_marker(line) for line in t.splitlines()):
                    bad.append(f'unseparated_option:{r}')
            if r == R2:
                expected = tuple(cite_alts(c) for c in spec.second_options)
                refs = (cite_alts(s.get('cite', '')), *(
                    cite_alts(a.get('cite', '')) for a in alternatives
                    if isinstance(a, dict) and isinstance(a.get('cite'), str)))
                if (dated_page or alternatives) and refs != expected:
                    bad.append('second_options_mismatch')
                elif not dated_page and not alternatives and refs[0] not in expected:
                    bad.append('second_option_mismatch')
                bodies = [t, *(a['text'] for a in alternatives
                              if isinstance(a, dict) and isinstance(a.get('text'), str))]
                normalized = [' '.join(b.split()) for b in bodies]
                if len(set(normalized)) != len(normalized):
                    bad.append('duplicate_second_option_text')
                if any(is_or_marker(line) for b in bodies for line in b.splitlines()):
                    bad.append('unseparated_second_option')
        # Explicitly witnessed option structures are date-scoped. A dated page
        # must contain all printed choices in order, not one flattened body.
        # The RSS feed may legitimately publish just either authorized Gospel.
        if spec.gospel_options:
            if r != GOS and alternatives:
                bad.append(f'unexpected_printed_option:{r}')
            if r == GOS:
                expected = tuple(cite_alts(c) for c in spec.gospel_options)
                refs = (cite_alts(s.get('cite', '')), *(
                    cite_alts(a.get('cite', '')) for a in alternatives if isinstance(a, dict)
                    and isinstance(a.get('cite'), str)))
                if (dated_page or alternatives) and refs != expected:
                    bad.append('gospel_options_mismatch')
                elif not dated_page and not alternatives and refs[0] not in expected:
                    bad.append('gospel_option_mismatch')
                bodies = [t, *(a.get('text', '') for a in alternatives if isinstance(a, dict)
                              and isinstance(a.get('text'), str))]
                normalized = [' '.join(b.split()) for b in bodies]
                if len(set(normalized)) != len(normalized):
                    bad.append('duplicate_gospel_option_text')
                if any(re.search(r'^\s*or:?\s*$', b, re.I | re.M) for b in bodies):
                    bad.append('unseparated_gospel_option')
    if spec.passion_body_hashes:
        # This unusually long proclamation must not pass on citation + short
        # excerpt alone. Exact normalized witnesses also protect against a
        # stale or shortened RSS copy. A changed body requires new evidence.
        if any(r not in seen or _body_hash(seen[r].get('text')) != expected or
               seen[r].get('alternatives') or cite_alts(seen[r].get('cite', '')) != cite_alts(spec.pins[r])
               or (r == ACC and seen[r].get('label', '').strip().casefold() == 'alleluia')
               for r, expected in zip(spec.roles, spec.passion_body_hashes)):
            bad.append('good_friday_appointed_body_mismatch')
    # RSS often omits the acclamation's citation. A text-bearing uncited
    # acclamation remains valid there; a conflicting citation never does.
    pin_bad = [r for r, c in spec.pins.items() if r in seen and
               not (r == ACC and not dated_page and not (seen[r].get('cite') or '').strip()) and
               not cite_matches(seen[r].get('cite', ''), c)]
    bad += [f"pin_mismatch:{r}:{seen[r].get('cite', '')!r}" for r in pin_bad]
    # Name a WRONG service: Reading 1 AND Gospel both match another pinned set.
    for name, other in {**KNOWN_SETS, **(known or {})}.items():
        if other.pins == spec.pins or not all(r in other.pins for r in (R1, GOS)):
            continue
        if all(r in seen and cite_matches(seen[r].get('cite', ''), other.pins[r]) for r in (R1, GOS)):
            bad.append(f'wrong_day:{name[len("verified-"):]}' if name.startswith('verified-') else f'wrong_service:{name}')
    return bad


def signature(sections) -> Optional[tuple]:
    r = roles_of(sections or [])
    if R1 in r and GOS in r:
        return (cite_alts(r[R1].get('cite', '')), cite_alts(r[GOS].get('cite', '')))
    return None


def neighbour_duplicates(sections, target: dt.date, archive: dict) -> list:
    sig = signature(sections)
    out = []
    if sig is None:
        return out
    for delta in (-1, 1):
        iso = (target + dt.timedelta(days=delta)).isoformat()
        rec = archive.get(iso)
        if isinstance(rec, dict) and signature(rec.get('sections')) == sig:
            out.append(f'duplicates_neighbour_day:{iso}')
    return out


def validate_link(link: str, target: dt.date, spec: FormSpec, *, strict_https_host: bool) -> list:
    pl = parse_link(link)
    if pl is None:
        return ['url_not_dated_reading_page']
    d, variant, scheme, host = pl
    bad = []
    if host != HOST or (strict_https_host and scheme != 'https'):
        bad.append('url_not_https_usccb_host' if strict_https_host else 'url_not_usccb_host')
    if d != target:
        bad.append(f'url_date_mismatch:{d.isoformat()}')
    if variant.lower() not in {v.lower() for v in spec.variants}:
        other = [n for n, k in KNOWN_SETS.items() if variant and variant.lower() in {v.lower() for v in k.variants}]
        bad.append(f'url_form_mismatch:{variant or "(none)"}' + (f'~{other[0]}' if other else ''))
    return bad


def validate_record(record, target: dt.date, exp: Expectation, archive: dict, *, form: Optional[str] = None, stored_archive: bool = False) -> list:
    """Validate a record that already has a link + sections (RSS item or stored archive entry)."""
    if not exp.supported:
        return [f'unsupported:{exp.reason}']
    spec = exp.forms[form or exp.default]
    if not isinstance(record, dict):
        return ['not_a_record']
    link = record.get('link', '')
    bad = validate_link(link, target, spec, strict_https_host=False)
    if spec is _CHRISTMAS_DAY and link == page_url(target) and bad == ['url_form_mismatch:(none)']:
        bad = []  # a stored Day record from RSS still has to pass all citation and section checks
    # Once a dated page has been validated and stored, retain that complete
    # record without requiring another request solely because an older year
    # has the same three non-Alleluia pins. The record must carry the exact
    # verified source title, target link and all four pins. RSS is unchanged.
    known = exp.known
    if (stored_archive and not bad and spec.source_title
            and isinstance(record.get('title'), str)
            and record['title'].casefold() == spec.source_title.casefold()
            and isinstance(record.get('sections'), list)
            and all(isinstance(section, dict) for section in record['sections'])):
        known = dated_known_sets(spec, target, record['sections'], known)
    bad += check_sections(record.get('sections'), spec, known, dated_page=known != exp.known)
    bad += neighbour_duplicates(record.get('sections'), target, archive)
    return bad


def dated_known_sets(spec: FormSpec, target: dt.date, sections: list, known: dict) -> dict:
    """Ignore only a cross-year legacy default pin lacking the Alleluia cite.

    The caller has checked the target URL and exact source title, plus
    in-page date evidence for a new dated page. A fully pinned plain one-reading appointment can legitimately
    recur in another year. Retain every conflicting, same-year, memorial or
    special-form comparison, and do not change RSS or neighbour validation.
    """
    if (spec.provenance != 'caller-supplied verified table' or not spec.source_title
            or spec.roles != ONE_READING or set(spec.pins) != set(ONE_READING)
            or spec.words or spec.first_options or spec.gospel_options
            or spec.optional_sequence or spec.psalm_response_pairs or spec.acclamation_uncited):
        return known
    seen = roles_of(sections)
    if (set(seen) != set(ONE_READING) or len(sections) != len(ONE_READING)
            or any(section.get('alternatives') or not isinstance(section.get('text'), str)
                   or any(is_or_marker(line) for line in section['text'].splitlines()) for section in sections)
            or any(cite_alts(seen[role].get('cite', '')) != cite_alts(pin)
                   for role, pin in spec.pins.items())):
        return known
    result = {}
    for name, other in known.items():
        match = re.fullmatch(r'verified-(\d{4})-\d{2}-\d{2}', name)
        if (match and int(match[1]) != target.year
                and set(other.pins) == set(ONE_READING) - {ACC}
                and all(cite_alts(pin) == cite_alts(spec.pins[role])
                        for role, pin in other.pins.items())):
            continue
        result[name] = other
    return result


def separate_witnessed_combined_gospel(sections, spec):
    return separate_witnessed_combined_options(sections, GOS, spec.combined_gospel_heading,
                                              spec.combined_gospel_hashes, spec.gospel_options)


def separate_witnessed_combined_options(sections, role, heading, expected_hashes, options):
    """Return a separated copy only for an exact witnessed pair of bodies.
    The hash gate is deliberately stronger than a citation/Or-marker check:
    any changed, swapped, merged or missing prose requires fresh evidence.
    RSS and previous archive records do not pass through this function.
    """
    matches = [i for i, section in enumerate(sections)
               if classify_label(section.get('label')) == role]
    if len(matches) != 1:
        return None
    idx = matches[0]
    section = sections[idx]
    if section.get('cite') != heading or section.get('alternatives'):
        return None
    lines = section.get('text', '').splitlines()
    markers = [i for i, line in enumerate(lines) if is_or_marker(line)]
    if len(markers) != 1:
        return None
    i = markers[0]
    bodies = ['\n'.join(lines[:i]).strip(), '\n'.join(lines[i+1:]).strip()]
    if not all(bodies):
        return None
    hashes = tuple(hashlib.sha256(' '.join(body.split()).encode('utf-8')).hexdigest()
                   for body in bodies)
    if hashes != expected_hashes:
        return None
    out = copy.deepcopy(sections)
    out[idx].update(cite=options[0], text=bodies[0],
                    alternatives=[{'cite': options[1], 'text': bodies[1]}])
    return out


def validate_page(page: Page, final_url: str, target: dt.date, exp: Expectation, archive: dict,
                  *, form: Optional[str] = None):
    """-> (reasons, chosen_sections). Empty reasons means accept."""
    if not exp.supported:
        return [f'unsupported:{exp.reason}'], []
    spec = exp.forms[form or exp.default]
    bad = validate_link(final_url, target, spec, strict_https_host=True)

    ev = page.date_evidence
    if not ev:
        bad.append('no_in_page_date_evidence')
    for source, d in ev:
        if d is None:
            if source in ('canonical', 'og:url'):
                bad.append(f'page_date_unreadable:{source}')
        elif d != target:
            bad.append(f'page_date_conflict:{source}={d.isoformat()}')

    head = day_heading(page)
    m = re.match(r'^(?:the\s+)?(' + '|'.join(_WEEKDAYS) + r')\b', head.strip().lower())
    if m and m.group(1) != _WEEKDAYS[target.weekday()]:
        bad.append(f'weekday_name_mismatch:{m.group(1)}')

    found = form_words(page.title) | form_words(page.h1)
    if found - spec.words:
        bad.append('form_words_mismatch:' + ','.join(sorted(found - spec.words)))

    sections = page.sections
    if page.groups:
        if any(s['group'] == -1 for s in sections):
            bad.append('ambiguous_page_layout:sections_outside_mass_groups')
            return bad, []
        idx = [i for i, g in enumerate(page.groups) if g['words'] == spec.words and spec.words]
        if len(idx) != 1:
            names = '; '.join(g['heading'] for g in page.groups)
            bad.append(('form_group_missing' if not idx else 'form_group_ambiguous') + f':{names}')
            return bad, []
        sections = [s for s in sections if s['group'] == idx[0]]
    if spec.source_title and clean_title(page).casefold() != spec.source_title.casefold():
        bad.append('verified_source_title_mismatch')
    if spec.passion_note_hash:
        # Preserve the exact editorial note's identity in the verified table
        # and original page link, not in the five proclaimed passages.
        note = sections[4] if len(sections) == 6 else {}
        if (page.groups or note.get('label') != '' or note.get('cite') != ''
                or note.get('alternatives') or _body_hash(note.get('text')) != spec.passion_note_hash):
            bad.append('good_friday_editorial_note_mismatch')
        else:
            sections = sections[:4] + sections[5:]
    if spec.combined_gospel_heading:
        separated = separate_witnessed_combined_gospel(sections, spec)
        if separated is None:
            bad.append('combined_gospel_witness_mismatch')
        else:
            sections = separated
    if spec.combined_second_heading:
        separated = separate_witnessed_combined_options(sections, R2, spec.combined_second_heading,
                                                       spec.combined_second_hashes, spec.second_options)
        if separated is None:
            bad.append('combined_second_witness_mismatch')
        else:
            sections = separated
    known = dated_known_sets(spec, target, sections, exp.known) if not bad else exp.known
    bad += check_sections(sections, spec, known, dated_page=True)
    if spec is _CHRISTMAS_DAY and target.isoformat() in _CHRISTMAS_RECOVERY:
        gospel = roles_of(sections).get(GOS, {})
        if not cite_matches(gospel.get('cite', ''), 'John 1:1-18'):
            bad.append('christmas_day_default_gospel_missing')
    bad += neighbour_duplicates(sections, target, archive)
    return bad, sections


# ---------------------------------------------------------------- merge

def preserve_matching_text(old: Optional[dict], new: dict) -> dict:
    """Mirror of fetch_readings.preserve_matching_reading_text: identical link + ordered
    label/cite -> keep the text already stored."""
    if not old or old.get('link') != new.get('link'):
        return new
    key = lambda secs: [(s.get('label'), s.get('cite')) for s in secs or []]
    if key(old.get('sections')) != key(new.get('sections')):
        return new
    out = dict(new)
    out['sections'] = copy.deepcopy(old['sections'])
    return out


def merge_record(existing: Optional[dict], incoming: dict, *extra_audio_sources) -> dict:
    """old.update(new) like the live importer, but audio from existing (or a rejected RSS item)
    survives, and the result carries only the schema Ora already stores."""
    out = dict(existing or {})
    out.update({k: copy.deepcopy(v) for k, v in incoming.items() if k in RECORD_KEYS})
    for src in (existing, *extra_audio_sources):
        for k in AUDIO_KEYS:
            if k not in incoming and isinstance(src, dict) and src.get(k) and not out.get(k):
                out[k] = src[k]
    return out


@dataclass
class Result:
    target: dt.date
    source: str = 'none'           # rss | archive | dated-page | none
    accepted: bool = False
    record: Optional[dict] = None
    archive: dict = field(default_factory=dict)
    reasons: list = field(default_factory=list)   # why a candidate was refused
    tried: list = field(default_factory=list)
    notes: list = field(default_factory=list)
    expected_form: str = ''

    def to_dict(self):
        d = dict(self.__dict__)
        d['target'] = self.target.isoformat()
        d.pop('archive')
        return d


@dataclass
class Fetched:
    url: str
    status: int
    body: str


def prepare_date(target: dt.date, archive: dict, rss_records: dict, fetch: Callable[[str], Fetched],
                 calendar: Callable[[dt.date], Optional[dict]], *, form: Optional[str] = None,
                 verified: Optional[dict] = None, require_verified: bool = False) -> Result:
    """Decide what Ora should hold for `target`. Never mutates `archive`; returns a merged copy."""
    iso = target.isoformat()
    res = Result(target, archive=copy.deepcopy(archive))
    exp = expectation_for(target, calendar(target), verified, require_verified)
    if not exp.supported:
        res.reasons.append(f'unsupported:{exp.reason}')
        res.notes.append('No change. The live importer keeps its existing behaviour for this date.')
        return res
    chosen = form or exp.default
    if chosen not in exp.forms:
        res.reasons.append(f'unknown_form:{chosen}')
        return res
    res.expected_form = exp.forms[chosen].label
    primary = chosen == exp.default
    existing = archive.get(iso) if isinstance(archive.get(iso), dict) else None
    rss = rss_records.get(iso) if isinstance(rss_records.get(iso), dict) else None

    def finish(source, rec, note):
        res.source, res.accepted, res.record = source, True, rec
        if primary:
            res.archive[iso] = rec
        else:
            res.notes.append('Alternate form validated but NOT written into the date\'s primary record.')
        res.notes.append(note)
        return res

    # 1. valid RSS wins
    if rss is not None:
        bad = validate_record(rss, target, exp, archive, form=chosen)
        if not bad:
            incoming = preserve_matching_text(existing, {k: rss[k] for k in rss if k in RECORD_KEYS})
            return finish('rss', merge_record(existing, incoming), 'Valid RSS item takes precedence; no page fetched.')
        res.reasons += [f'rss:{b}' for b in bad]
    # 2. existing good text is never replaced by the page
    if existing is not None and primary:
        bad = validate_record(existing, target, exp, archive, stored_archive=True)
        if not bad:
            return finish('archive', copy.deepcopy(existing), 'Existing record is complete and valid; page not used.')
        res.reasons += [f'archive:{b}' for b in bad]

    # 3. dated page
    spec = exp.forms[chosen]
    for variant in spec.variants:
        url = page_url(target, variant)
        res.tried.append(url)
        try:
            got = fetch(url)
        except HTTPError as e:
            # Use only the known requested URL and status, never remote error text or headers.
            res.reasons.append(f'fetch_failed:{url}:HTTPError:{e.code}')
            continue
        except Exception as e:  # network errors are data, not crashes
            res.reasons.append(f'fetch_failed:{url}:{type(e).__name__}')
            continue
        if not isinstance(got, Fetched) or got.status != 200 or not isinstance(got.body, str):
            res.reasons.append(f'http_status_{getattr(got, "status", "?")}:{url}')
            continue
        bad, sections = validate_page(parse_page(got.body), got.url, target, exp, archive, form=chosen)
        if bad:
            res.reasons += [f'page:{b}' for b in bad]
            continue
        page = parse_page(got.body)
        published_sections = []
        for section in sections:
            entry = {key: section[key] for key in ('label', 'cite', 'text')}
            if section.get('alternatives'):
                entry['alternatives'] = copy.deepcopy(section['alternatives'])
            published_sections.append(entry)
        incoming = {'title': clean_title(page), 'link': got.url, 'sections': published_sections}
        incoming = preserve_matching_text(existing, incoming)
        return finish('dated-page', merge_record(existing, incoming, rss),
                      'Accepted from the dated USCCB page; audio and prior fields carried over.')
    return res


def prepare_tomorrow(now: dt.datetime, archive: dict, rss_records: dict, fetch, calendar, *, form=None,
                     verified=None, require_verified=False) -> Result:
    return prepare_date(eastern_tomorrow(now), archive, rss_records, fetch, calendar, form=form, verified=verified,
                        require_verified=require_verified)


# ---------------------------------------------------------------- calendar + live fetch + CLI

def calendar_from_json(path: str) -> Callable[[dt.date], Optional[dict]]:
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    return lambda d: data.get(d.isoformat())


def retry_delay(header: str, default: float) -> float:
    if not header:
        return default
    if header.isascii() and header.isdecimal():
        # More than two digits already exceeds our in-run budget (unless padded).
        digits = header.lstrip('0') or '0'
        return float(digits) if len(digits) <= 2 else float('inf')
    try:
        retry_at = parsedate_to_datetime(header)
        if retry_at.tzinfo is None:
            return default
        return max(0.0, (retry_at - dt.datetime.now(dt.timezone.utc)).total_seconds())
    except (TypeError, ValueError, OverflowError):
        return default


def live_fetch(url: str) -> Fetched:
    import urllib.request
    u = urlparse(url)
    if u.scheme != 'https' or u.hostname != HOST:
        raise ValueError('refusing non-USCCB URL')
    req = urllib.request.Request(url, headers={'User-Agent': 'ora-dated-page-prototype/0'})
    backoff = (3, 10)
    for attempt in range(len(backoff) + 1):
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return Fetched(r.geturl(), r.status, r.read(2_000_000).decode('utf-8', 'replace'))
        except HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or attempt == len(backoff):
                raise
            delay = retry_delay(e.headers.get('Retry-After', '') if e.headers else '', backoff[attempt])
            if delay > 30:
                # Do not retry sooner than the source asked. Defer to the next run.
                raise
            e.close()
            print(f'::warning::USCCB dated-page HTTP {e.code}; retry {attempt + 1}/2 in {delay:.0f}s.')
        except (URLError, TimeoutError, ConnectionError) as e:
            if attempt == len(backoff) or (isinstance(e, URLError) and not
                                          isinstance(e.reason, (TimeoutError, ConnectionError))):
                raise
            delay = backoff[attempt]
            print(f'::warning::Temporary USCCB connection failure; retry {attempt + 1}/2 in {delay}s.')
        time.sleep(delay)
    raise AssertionError('retry loop exhausted without a result')


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--calendar', required=True, help='JSON from tools/export_calendar.cjs')
    ap.add_argument('--archive', help='readings.json (read only)')
    ap.add_argument('--rss-json', help='JSON map iso -> record parsed from the RSS feed')
    ap.add_argument('--date', help='target YYYY-MM-DD (default: tomorrow, Boston time)')
    ap.add_argument('--form', help='validate an alternate form (never merged)')
    ap.add_argument('--page', help='validate a saved HTML file instead of fetching')
    ap.add_argument('--url', help='the final URL that page was served from (with --page)')
    ap.add_argument('--verified', help='JSON from tools/export_verified_citations.cjs (Ora\'s own table)')
    ap.add_argument('--pilot', help='PILOT MODE: JSON of verified rows; any date not in it is refused')
    ap.add_argument('--live', action='store_true', help='fetch from bible.usccb.org (unverified)')
    a = ap.parse_args(argv)
    cal = calendar_from_json(a.calendar)
    archive = json.load(open(a.archive, encoding='utf-8')) if a.archive else {}
    rss = json.load(open(a.rss_json, encoding='utf-8')) if a.rss_json else {}
    target = dt.date.fromisoformat(a.date) if a.date else eastern_tomorrow(dt.datetime.now(dt.timezone.utc))
    if a.page:
        body = open(a.page, encoding='utf-8').read()
        fetch = lambda url: Fetched(a.url or url, 200, body)
    elif a.live:
        fetch = live_fetch
    else:
        print('refusing: pass --page FILE or --live (no network by default)', file=sys.stderr)
        return 2
    vpath = a.pilot or a.verified
    verified = json.load(open(vpath, encoding='utf-8')) if vpath else None
    res = prepare_date(target, archive, rss, fetch, cal, form=a.form, verified=verified, require_verified=bool(a.pilot))
    print(json.dumps({**res.to_dict(), 'record': res.record}, indent=2, ensure_ascii=False))
    return 0 if res.accepted else 1


if __name__ == '__main__':
    sys.exit(main())
