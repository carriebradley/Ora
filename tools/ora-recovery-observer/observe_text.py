"""Read-only Ora observer. No GitHub or publication writes."""
import hashlib
import json
import urllib.request
import xml.etree.ElementTree as ET
from urllib.error import HTTPError, URLError
from http.client import HTTPException
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import sys
import importlib
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
# The exact production validators; do not maintain a static copy of the parser.
import fetch_readings
dated = importlib.import_module('tools.dec11-readings-pilot.usccb_dated_page')
REFERENCE = ROOT / 'tools/dec11-readings-pilot'
RSS = 'https://bible.usccb.org/readings.rss'
PAGES = 'https://carriebradley.github.io/Ora/readings.json'
RAW = 'https://raw.githubusercontent.com/carriebradley/Ora'
BOSTON = ZoneInfo('America/New_York')

@dataclass(frozen=True)
class Observation:
    fingerprint: str | None
    evidence: tuple[str, ...]
    text_sections: int | None = None
    audio_id: str | None = None


def get_once(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Ora-read-only-publication-observer/1.0',
                                                'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=10) as response:
        if response.status != 200:
            raise ValueError(f'HTTP {response.status}')
        body = response.read(8_000_001)
    if len(body) > 8_000_000:
        raise ValueError('response too large')
    return body


def retry_timed_out_read(url, fetch):
    """Retry a public read once for transport timeouts, never responses like 403."""
    try:
        return fetch(url)
    except HTTPError:
        raise
    except (TimeoutError, URLError) as exc:
        if not (isinstance(exc, TimeoutError) or isinstance(exc.reason, TimeoutError)):
            raise
        return fetch(url)


def get(url):
    return retry_timed_out_read(url, get_once)


def fingerprint(record):
    sections = [
        [dated.classify_label(s['label']), sorted(dated.cite_alts(s['cite'])),
         ' '.join(s['text'].split()),
         [[sorted(dated.cite_alts(a['cite'])), ' '.join(a['text'].split())]
          for a in s.get('alternatives', [])]]
        for s in record['sections']
    ]
    return hashlib.sha256(json.dumps(sections, ensure_ascii=False).encode()).hexdigest()


def dated_feed_records(body, day):
    """Inspect eligible same-date feed entries before trusting parser order."""
    import re
    channel = ET.fromstring(body).find('channel')
    if channel is None:
        raise ValueError('missing RSS channel')
    token = day.strftime('%m%d%y')
    entries = [item for item in channel.findall('item')
               if re.search(r'/' + token + r'(?:-Day)?\.cfm',
                            item.findtext('link') or '', re.I)]
    if len(entries) < 2:
        return []
    records = []
    for item in entries:
        root = ET.Element('rss')
        ET.SubElement(root, 'channel').append(item)
        record = fetch_readings.parse(ET.tostring(root))[0].get(day.isoformat())
        if record:
            records.append(record)
    return records


def measure(body, day, expectation, *, rss=False):
    try:
        if not expectation.supported:
            return Observation(None, ('no strict appointment: ' + expectation.reason,))
        archive = fetch_readings.parse(body)[0] if rss else json.loads(body)
        if not isinstance(archive, dict):
            raise ValueError('archive is not a date map')
        if rss and not archive:
            raise ValueError('feed contains no usable dated items')
        if rss:
            candidates = dated_feed_records(body, day)
            if len(candidates) > 1 and len({fingerprint(record) for record in candidates}) > 1:
                return Observation(None, ('conflicting same-date RSS entries',))
        if not rss and not any(isinstance(k, str) and len(k) == 10 and
                               k[4] == '-' and k[7] == '-' and isinstance(v, dict)
                               for k, v in archive.items()):
            raise ValueError('invalid archive shape')
        record = archive.get(day.isoformat())
        if record is not None and (not isinstance(record, dict) or
                                   not isinstance(record.get('sections'), list)):
            return Observation(None, ('malformed dated record',))
        count = fetch_readings.passages_with_text(record) if record else 0
        audio = record.get('audio') if record else None
        audio = str(audio) if isinstance(audio, (int, str)) and str(audio).isdigit() else None
        if not count:
            return Observation('', ('no reading text',), count, audio)
        errors = dated.validate_record(record, day, expectation, archive)
        if errors:
            incomplete = ('no_sections', 'missing_section:', 'empty_or_short_text:',
                          'placeholder_text:', 'uncited_acclamation_without_text')
            return Observation('' if all(e.startswith(incomplete) for e in errors) else None, tuple(errors), count, audio)
        return Observation(fingerprint(record), (), count, audio)
    except (ValueError, KeyError, AttributeError, TypeError, SyntaxError) as exc:
        return Observation(None, (type(exc).__name__,))


def pinned_metadata(main_sha, *, fetch=get):
    """Read the exact appointment data from the observed main commit."""
    import re
    if not re.fullmatch('[0-9a-f]{40}', main_sha or ''):
        raise ValueError('unverified main commit for source appointments')
    base = f'{RAW}/{main_sha}/tools/dec11-readings-pilot'
    rows = tuple(json.loads(fetch(f'{base}/{name}')) for name in ('calendar.json', 'verified.json'))
    if not all(isinstance(row, dict) for row in rows):
        raise ValueError('invalid appointment metadata')
    if set(rows[0]) != set(rows[1]):
        raise ValueError('calendar and verified rows disagree')
    return rows


def expectations(day, metadata=None):
    calendar, verified = metadata if metadata is not None else (
        json.loads((REFERENCE / name).read_text())
        for name in ('calendar.json', 'verified.json'))
    return dated.expectation_for(day, calendar.get(day.isoformat()), verified, require_verified=True)


def capture(main_sha, *, fetch=get, now=None, metadata=None):
    instant = (now or datetime.now(BOSTON)).astimezone(BOSTON)
    day = instant.date()
    return day, capture_dates(main_sha, (day,), fetch=fetch, now=instant, metadata=metadata)[day]


def capture_dates(main_sha, dates, *, fetch=get, now=None, metadata=None):
    """Compare several pinned dates from the same three fetched snapshots."""
    import re
    from concurrent.futures import ThreadPoolExecutor
    if main_sha is not None and not re.fullmatch('[0-9a-f]{40}', main_sha):
        raise ValueError('main must be pinned to an observed commit')
    instant = (now or datetime.now(BOSTON)).astimezone(BOSTON)
    appointments = {day: expectations(day, metadata) for day in dates}
    if not appointments:
        raise ValueError('at least one date is required')

    def observe(item):
        name, url = item
        try:
            body = fetch(url)
        except (OSError, ValueError, HTTPException) as exc:
            return name, dict.fromkeys(appointments, Observation(None, (str(exc),)))
        return name, {day: measure(body, day, exp, rss=name == 'rss')
                      for day, exp in appointments.items()}

    urls = {'pages': f'{PAGES}?ora_check={instant.timestamp():.6f}', 'rss': RSS}
    if main_sha is not None:
        urls['main'] = f'{RAW}/{main_sha}/readings.json'
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = dict(pool.map(observe, urls.items()))
    if main_sha is None:
        results['main'] = dict.fromkeys(appointments, Observation(None, ('main SHA unavailable',)))
    return {day: {source: values[day] for source, values in results.items()}
            for day in appointments}
