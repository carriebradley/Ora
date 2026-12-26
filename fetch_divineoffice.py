#!/usr/bin/env python3
"""Collect the links to each day's Divine Office recordings (DivineOffice.org podcast feed)
into office_audio.json, so Ora can stream them in its Roman hours.

Only the episode links and titles are stored; the audio itself is streamed from
DivineOffice.org's own podcast host when someone presses play, as in any podcast app.
Run by .github/workflows/readings.yml. The feed is published the evening before, so the
workflow runs twice a day.

usage: python3 fetch_divineoffice.py [--file sample.xml] [--out office_audio.json]
"""
import json, re, sys, os, datetime, time, urllib.request, urllib.error
import xml.etree.ElementTree as ET
from urllib.parse import urlparse, parse_qs

FEED = 'https://divineoffice.org/feed/podcast/'
KEEP_DAYS = 21
WANT = {'Invitatory', 'OfficeOfReadings', 'MorningPrayer', 'MidmorningPrayer', 'MiddayPrayer',
        'MidafternoonPrayer', 'EveningPrayer', 'NightPrayer'}


def norm(s):
    return re.sub(r'[^A-Za-z]', '', s or '')


def parse(xml_bytes):
    out = {}
    root = ET.fromstring(xml_bytes)
    channel = root.find('channel') if root.tag == 'rss' else None
    if channel is None:
        raise ValueError('not an RSS feed with a channel')
    for it in channel.findall('item'):
        enc = it.find('enclosure')
        if enc is None or not enc.get('url'):
            continue
        url = enc.get('url')
        q = parse_qs(urlparse(url).query)
        prayer = norm((q.get('prayer') or [''])[0])
        date = (q.get('date') or [''])[0]
        title = (it.findtext('title') or '').strip()
        if not prayer:  # fall back to the title: "November 9th, 2026 – Morning Prayer – …"
            m = re.search(r'–\s*([^–]+?)\s*(?:–|$)', title)
            prayer = norm(m.group(1)) if m else ''
        if not (prayer in WANT or prayer.endswith('Prayer')) or not re.fullmatch(r'\d{8}', date):
            continue
        iso = f'{date[:4]}-{date[4:6]}-{date[6:]}'
        t = re.sub(r'\s*–\s*Divine Office: Liturgy of the Hours\s*$', '', title)
        t = re.sub(r'^[A-Z][a-z]+ \d{1,2}(st|nd|rd|th), \d{4}\s*–\s*', '', t)
        out.setdefault(iso, {})[prayer] = {'u': url, 't': t}
    if not out:
        raise ValueError('no usable recordings in RSS feed')
    return out


def main():
    args = sys.argv[1:]
    out = args[args.index('--out') + 1] if '--out' in args else 'office_audio.json'   # run from the repository's main folder
    local = '--file' in args
    for attempt in range(1 if local else 2):
        try:
            if local:
                with open(args[args.index('--file') + 1], 'rb') as f:
                    data = f.read()
            else:
                req = urllib.request.Request(FEED, headers={'User-Agent': 'ora-personal-prayer-app/1.0 (personal use)'})
                with urllib.request.urlopen(req, timeout=60 if attempt == 0 else 20) as response:
                    data = response.read()
        except urllib.error.HTTPError as exc:
            print(f'Divine Office feed fetch failed: HTTP {exc.code}', file=sys.stderr)
            return 1
        except (urllib.error.URLError, TimeoutError):
            print('Divine Office feed connection failed', file=sys.stderr)
            return 1
        try:
            new = parse(data)
            break
        except ET.ParseError as exc:
            line, column = exc.position
            # Only retry a response that actually starts as RSS, not a challenge
            # page or an arbitrary HTML/invalid response. Never repair malformed XML.
            looks_like_rss = re.match(rb'\s*(?:<\?xml[^?]*\?>\s*)?<rss(?:\s|>)',
                                       data.removeprefix(b'\xef\xbb\xbf'))
            if not local and attempt == 0 and looks_like_rss:
                print(f'Divine Office feed malformed XML at line {line}, column {column}; retrying once in 10s', file=sys.stderr)
                time.sleep(10)
                continue
            print(f'Divine Office feed rejected: malformed XML at line {line}, column {column}', file=sys.stderr)
            return 1
        except ValueError as exc:
            # Only log our own validation messages, never a feed body or enclosure URL.
            reason = str(exc)
            if reason not in {'not an RSS feed with a channel', 'no usable recordings in RSS feed'}:
                reason = 'invalid episode data'
            print(f'Divine Office feed rejected: {reason}', file=sys.stderr)
            return 1
    try:
        with open(out) as f:
            old = json.load(f)
    except Exception:
        old = {}
    for d, v in new.items():
        old.setdefault(d, {}).update(v)
    cutoff = (datetime.date.today() - datetime.timedelta(days=KEEP_DAYS)).isoformat()
    old = {d: v for d, v in sorted(old.items()) if d >= cutoff}
    with open(out, 'w') as f:
        json.dump(old, f, indent=0, ensure_ascii=False)
    print(f'{len(new)} days in feed, {len(old)} kept')
    return 0


if __name__ == '__main__':
    sys.exit(main())
