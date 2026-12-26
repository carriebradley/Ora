#!/usr/bin/env python3
"""Collect the links to each day's Divine Office recordings (DivineOffice.org podcast feed)
into office_audio.json, so Ora can stream them in its Roman hours.

Only the episode links and titles are stored; the audio itself is streamed from
DivineOffice.org's own podcast host when someone presses play, as in any podcast app.
Run by .github/workflows/readings.yml. The feed is published the evening before, so the
workflow runs twice a day.

usage: python3 fetch_divineoffice.py [--file sample.xml] [--out office_audio.json]
"""
import json, re, sys, os, datetime, time, hashlib, urllib.request, urllib.error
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


def rss_prefix(data):
    # Preserve the existing strict retry eligibility rule.
    return bool(re.match(rb'\s*(?:<\?xml[^?]*\?>\s*)?<rss(?:\s|>)',
                         data.removeprefix(b'\xef\xbb\xbf')))


def report_response_evidence(data, content_type, retry):
    # Report only fixed classifications, byte count, and a digest. Neither
    # untrusted header values nor feed body/URLs are printed.
    mime = content_type.split(';', 1)[0].strip().lower() if isinstance(content_type, str) else ''
    mime_class = {'application/rss+xml': 'rss', 'application/xml': 'xml',
                  'text/xml': 'xml', 'text/html': 'html',
                  'application/xhtml+xml': 'html'}.get(mime, 'other' if mime else 'missing')
    if rss_prefix(data):
        prefix = 'rss'
    elif re.match(rb'\s*(?:<!doctype\s+html\s*[^>]*>\s*)?<html(?:\s|>)',
                  data.removeprefix(b'\xef\xbb\xbf'), re.IGNORECASE):
        prefix = 'html'
    else:
        prefix = 'other'
    print(f'Divine Office response evidence: mime={mime_class} prefix={prefix} '
          f'bytes={len(data)} sha256={hashlib.sha256(data).hexdigest()} '
          f'retry={"once" if retry else "no"}', file=sys.stderr)


def main():
    args = sys.argv[1:]
    out = args[args.index('--out') + 1] if '--out' in args else 'office_audio.json'   # run from the repository's main folder
    local = '--file' in args
    for attempt in range(1 if local else 2):
        content_type = None
        try:
            if local:
                with open(args[args.index('--file') + 1], 'rb') as f:
                    data = f.read()
            else:
                req = urllib.request.Request(FEED, headers={'User-Agent': 'ora-personal-prayer-app/1.0 (personal use)'})
                with urllib.request.urlopen(req, timeout=60 if attempt == 0 else 20) as response:
                    data = response.read()
                    content_type = response.headers.get("Content-Type")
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
            retry = not local and attempt == 0 and rss_prefix(data)
            if not local:
                report_response_evidence(data, content_type, retry)
            if retry:
                print(f'Divine Office feed malformed XML at line {line}, column {column}; retrying once in 10s', file=sys.stderr)
                time.sleep(10)
                continue
            print(f'Divine Office feed rejected: malformed XML at line {line}, column {column}', file=sys.stderr)
            return 1
        except ValueError as exc:
            if not local:
                report_response_evidence(data, content_type, False)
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
