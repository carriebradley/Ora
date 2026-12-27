"""Summarize the daily import and the reading and podcast data it saved."""

import datetime
from importlib import import_module
import json
import os
import re
import time
from pathlib import Path
from zoneinfo import ZoneInfo


VALIDATOR = import_module((__package__ + '.' if __package__ else '') + 'dec11-readings-pilot.usccb_dated_page')
CALENDAR = Path(__file__).resolve().parent / 'dec11-readings-pilot' / 'calendar.json'
VERIFIED = CALENDAR.with_name('verified.json')
INCOMPLETE_TEXT = 'Incomplete text'
APPOINTMENT_MISMATCH = 'Text does not match the appointed readings'

STEPS = (
    ('Mass readings and podcasts', 'MASS'),
    ('Divine Office audio', 'OFFICE'),
    ('Angelus', 'ANGELUS'),
    ('Save updates', 'SAVE'),
)


def available_content(record, date, missing, appointment=None, verified=None):
    if not isinstance(record, dict):
        return missing, missing
    sections = record.get('sections')
    parts = [part for part in sections if isinstance(part, dict)] if isinstance(sections, list) else []
    alternatives = [alt for part in parts if isinstance(part.get('alternatives'), list)
                    for alt in part['alternatives'] if isinstance(alt, dict)]

    def populated(part, key):
        value = part.get(key)
        return isinstance(value, str) and bool(value.strip())

    readings = missing
    if any(populated(part, 'text') for part in parts + alternatives):
        expectation = VALIDATOR.expectation_for(
            date, appointment if isinstance(appointment, dict) else None, verified)
        readings = 'Text present (completeness unverified)'
        if expectation.supported:
            try:
                issues = VALIDATOR.check_sections(sections, expectation.forms[expectation.default],
                                                  expectation.known)
                if any(issue.startswith(('pin_mismatch:', 'wrong_day:', 'wrong_service:')) for issue in issues):
                    readings = APPOINTMENT_MISMATCH
                else:
                    readings = INCOMPLETE_TEXT if issues else 'Text available'
            except (AttributeError, TypeError):
                readings = INCOMPLETE_TEXT  # a stored field has an invalid type
    elif any(populated(part, 'cite') for part in parts + alternatives):
        readings = 'References only'
    audio = bool(re.fullmatch(r'[0-9]+', str(record.get('audio', ''))))
    christmas_day = (date.month, date.day) == (12, 25)
    has_recording = audio and (not christmas_day or record.get('audio_suffix') == 'day')
    return readings, 'Available' if has_recording else missing


# Independently read the public repository and deployed archive. Do not accept
# the working tree, a merge result, or a successful deployment job as proof.
REPO_ARCHIVE = 'https://raw.githubusercontent.com/carriebradley/Ora/main/readings.json'
LIVE_ARCHIVE = 'https://carriebradley.github.io/Ora/readings.json'
REPO_PENDING = 'Repository update pending or candidate superseded'
PAGES_PENDING = 'Repository updated but deployment pending'
DEPLOYMENT_RECHECK_DELAYS = (10, 20, 25)
PUBLICATION_503_RETRY_DELAY = 10


def archive_snapshot(url):
    import urllib.request
    from urllib.error import HTTPError
    from uuid import uuid4
    request = urllib.request.Request(
        url + '?ora-publication-check=' + uuid4().hex,
        headers={'User-Agent': 'Ora publication verification', 'Cache-Control': 'no-cache',
                 'Accept': 'application/json'})
    observed = datetime.datetime.now(ZoneInfo('America/New_York')).isoformat()
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            if response.status != 200:
                return None, f'HTTP {response.status}', observed
            raw = response.read(16 * 1024 * 1024 + 1)
        if len(raw) > 16 * 1024 * 1024:
            raise ValueError('archive too large')
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise ValueError('archive is not an object')
        return data, 'HTTP 200', observed
    except HTTPError as exc:
        return None, f'HTTP {exc.code}', observed
    except (OSError, ValueError) as exc:
        return None, f'Fetch failed ({type(exc).__name__})', observed


def fingerprints(record, *, passages_only=False):
    import hashlib
    import unicodedata

    def normalize(value):
        if isinstance(value, str):
            return unicodedata.normalize('NFC', value.replace('\r\n', '\n').replace('\r', '\n'))
        if isinstance(value, list):
            return [normalize(item) for item in value]
        if isinstance(value, dict):
            return {key: normalize(item) for key, item in value.items()}
        return value

    def digest(value):
        canonical = json.dumps(normalize(value), sort_keys=True, ensure_ascii=False,
                               separators=(',', ':'))
        return hashlib.sha256(canonical.encode('utf-8')).hexdigest()

    if not isinstance(record, dict):
        return None, None
    text_fields = ('sections',) if passages_only else ('title', 'link', 'sections')
    return (digest({key: record.get(key) for key in text_fields}),
            digest({key: record.get(key) for key in ('audio', 'audio_suffix')}))


def publication_state(date, candidate, repository, live, calendar, verified, publication, *, baseline=None):
    iso = date.isoformat()
    if repository is None or live is None:
        return 'Fetch or publication failed'
    local_record, repo_record, live_record = (archive.get(iso) for archive in (candidate, repository, live))
    appointment = calendar.get(iso)
    expected = VALIDATOR.expectation_for(date, appointment, verified, require_verified=True)
    if not expected.supported:
        return 'Backup coverage unavailable'
    if not isinstance(local_record, dict):
        return 'Text unavailable; source completeness unverified'
    try:
        issues = VALIDATOR.validate_record(local_record, date, expected, candidate)
    except (TypeError, AttributeError, KeyError, ValueError):
        return 'Fetch or publication failed'
    if issues:
        return 'Text unavailable or invalid; source completeness unverified'
    if fingerprints(local_record)[0] != fingerprints(repo_record)[0]:
        return REPO_PENDING
    if fingerprints(repo_record)[0] != fingerprints(live_record)[0]:
        return PAGES_PENDING
    try:
        if VALIDATOR.validate_record(live_record, date, expected, live):
            return 'Fetch or publication failed'
    except (TypeError, AttributeError, KeyError, ValueError):
        return 'Fetch or publication failed'
    if publication == 'unchanged':
        return 'Already live and unchanged'
    if publication == 'merged':
        if baseline is None:
            return 'Live text verified; change not attributed'
        baseline_text = fingerprints(baseline.get(iso), passages_only=True)[0]
        live_text = fingerprints(live_record, passages_only=True)[0]
        if baseline_text == live_text:
            return 'Already live and unchanged'
        return 'Published and independently verified on live Pages'
    return 'Live text verified; save outcome unconfirmed'


def live_publication_report(today, candidate, calendar, verified, publication, *, baseline=None):
    transient_fetches = {}
    def fetch_archive(url):
        snapshot = archive_snapshot(url)
        # A temporary archive-host outage is not evidence of missing readings.
        # Allow one delayed retry per host for this entire report, not a new
        # import, and preserve both observations. Never retry denials.
        if snapshot[1] == 'HTTP 503' and url not in transient_fetches:
            initial = snapshot
            time.sleep(PUBLICATION_503_RETRY_DELAY)
            snapshot = archive_snapshot(url)
            transient_fetches[url] = (initial, snapshot)
            print(f'::warning::Publication archive {url}: {initial[1]} at {initial[2]}; '
                  f'one retry returned {snapshot[1]} at {snapshot[2]}.')
        return snapshot

    repo, repo_status, repo_time = fetch_archive(REPO_ARCHIVE)
    live, live_status, live_time = fetch_archive(LIVE_ARCHIVE)
    rechecks = 0
    # The import PR can merge before its Pages build has even started.
    # Recheck only a complete, newly merged candidate that is not yet visible.
    if publication == 'merged':
        for delay in DEPLOYMENT_RECHECK_DELAYS:
            state = publication_state(today, candidate, repo, live, calendar, verified, publication, baseline=baseline)
            if state not in (REPO_PENDING, PAGES_PENDING):
                break
            time.sleep(delay)
            rechecks += 1
            if state == REPO_PENDING:
                repo, repo_status, repo_time = fetch_archive(REPO_ARCHIVE)
            live, live_status, live_time = fetch_archive(LIVE_ARCHIVE)
    lines = ['', '## Independent publication verification',
             f'- Repository: {REPO_ARCHIVE} — {repo_status} at {repo_time}',
             f'- Pages: {LIVE_ARCHIVE} — {live_status} at {live_time}; post-merge rechecks: {rechecks}',
             *[f'- Temporary archive fetch failure: {url} — {initial[1]} at {initial[2]}; '
               f'one retry: {retried[1]} at {retried[2]}.'
               for url, (initial, retried) in transient_fetches.items()],
             '- Fingerprints are SHA-256 of canonical record fields; text and audio are independent.',
             '- This verifies deployed archive bytes and appointments, not source-text identity or audio playback.',
             '', '| Boston date (default Mass) | Text publication state | Live audio | Candidate text / audio | Repository text / audio | Pages text / audio |',
             '| --- | --- | --- | --- | --- | --- |']
    failed = False
    for offset in range(2):
        date = today + datetime.timedelta(days=offset)
        iso = date.isoformat()
        state = publication_state(date, candidate, repo, live, calendar, verified, publication, baseline=baseline)
        def pair(archive):
            return ' / '.join(value or '—' for value in fingerprints((archive or {}).get(iso)))
        live_audio = available_content((live or {}).get(iso), date, 'Pending', calendar.get(iso), verified)[1]
        lines.append(f'| {iso} | {state} | {live_audio} | {pair(candidate)} | {pair(repo)} | {pair(live)} |')
        if offset == 0:
            failed = state not in ('Already live and unchanged',
                                   'Published and independently verified on live Pages',
                                   'Live text verified; save outcome unconfirmed',
                                   'Live text verified; change not attributed')
            if failed:
                # Job logs remain accessible when the rendered Actions summary
                # is not. Emit only bounded status, observation times and
                # content fingerprints, never provider bodies or raw errors.
                print('Live publication diagnostic: ' + json.dumps({
                    'date': iso, 'state': state,
                    'repository_status': repo_status, 'repository_observed': repo_time,
                    'pages_status': live_status, 'pages_observed': live_time,
                    'rechecks': rechecks,
                    'candidate_text_sha256': fingerprints(candidate.get(iso))[0],
                    'repository_text_sha256': fingerprints((repo or {}).get(iso))[0],
                    'pages_text_sha256': fingerprints((live or {}).get(iso))[0],
                }, sort_keys=True))
    return lines, failed


def import_baseline():
    path = os.environ.get('ORA_READINGS_BASELINE')
    if path:
        try:
            data = json.loads(Path(path).read_text(encoding='utf-8'))
            if isinstance(data, dict):
                return data
        except (OSError, ValueError):
            pass
    return None


def main(today=None, *, verify_live=False):
    today = today or datetime.datetime.now(ZoneInfo('America/New_York')).date()
    lines = ['## Ora daily import', '', '| Step | Outcome |', '| --- | --- |']
    failed = False
    for label, key in STEPS:
        outcome = os.environ.get(key) or 'skipped'
        lines.append(f'| {label} | {outcome} |')
        failed |= outcome != 'success'

    # Citation-only mode intentionally skips the dated-page fill.
    dated = os.environ.get('DATED')
    if dated:
        lines.append(f'| Verified dated-page fill | {dated} |')
        failed |= dated not in ('success', 'skipped')

    denied_or_unavailable = os.environ.get('DATED_FETCH_FAILED_DATES', '')
    if denied_or_unavailable:
        failed |= not verify_live
        dates = [d for d in denied_or_unavailable.split(',') if re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', d)]
        lines += ['', '**USCCB dated-page fetch failed:** ' + (', '.join(dates) or 'date unavailable')
                  + '. This does not mean that USCCB has not posted the text.']

    publication = os.environ.get('PUBLICATION')
    saved = os.environ.get('SAVE') == 'success' and publication not in ('queued', 'pending-existing')
    if publication == 'queued' and os.environ.get('SAVE') == 'success':
        lines += ['', '**Queued for protected merge.** The data below is from the import pull request, not confirmed on the live app.']
    elif publication == 'merged' and saved:
        lines += ['', '**Merged to main.** GitHub Pages deployment is not yet verified.']
    elif not saved:
        lines += ['', '**Publication not confirmed.** The save step did not succeed; the availability below describes local working files only, not the published archive.']

    pr = os.environ.get('IMPORT_PR')
    if pr and re.fullmatch(r'https://github\.com/[^/\s]+/[^/\s]+/pull/[0-9]+', pr):
        lines += ['', f'[Import pull request]({pr})']

    source = os.environ.get('READINGS_FEED')
    if source == 'fallback':
        print('::warning::The USCCB readings feed was unavailable. Ora checked for podcasts using the saved archive.')
    feed_status = {'available': 'Readings received', 'fallback': 'Used saved readings'}.get(source, 'No result')
    lines += ['', f'**USCCB feed** · {feed_status}', '']

    try:
        data = json.loads(Path('readings.json').read_text(encoding='utf-8'))
        if not isinstance(data, dict):
            raise ValueError('Archive must be a JSON object')
    except (OSError, ValueError):
        archive_kind = 'saved' if saved else 'local'
        print(f'::error::Unable to read the {archive_kind} readings archive.')
        data = {}
        failed = True

    try:
        calendar = json.loads(CALENDAR.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        calendar = {}
    if not isinstance(calendar, dict):
        calendar = {}
    try:
        verified = json.loads(VERIFIED.read_text(encoding='utf-8'))
        if not isinstance(verified, dict):
            raise ValueError('Verified appointments must be a JSON object')
    except (OSError, ValueError):
        verified = {}
        failed = True
        lines += ['', '**Could not load the verified reading appointments.** The archive has not been checked against them.', '']

    lines += ['| Eastern date | Readings | Podcast ID |', '| --- | --- | --- |']
    for offset in range(3):
        date = today + datetime.timedelta(days=offset)
        missing = 'Pending' if offset else 'Missing'
        iso = date.isoformat()
        readings, podcast = available_content(data.get(iso), date, missing, calendar.get(iso), verified)
        lines.append(f'| {date} | {readings} | {podcast} |')
        if readings == APPOINTMENT_MISMATCH:
            print(f'::error::{iso} has text that does not match the appointed Mass readings.')
            failed = True
        if offset == 0 and missing in (readings, podcast):
            print('::warning::Today is missing Mass readings or the podcast ID. The next import will retry.')
        if offset == 0 and readings == INCOMPLETE_TEXT:
            print('::warning::Today has incomplete Mass reading text. The next import will retry.')
        if offset == 0 and readings == 'References only' and data.get('_publication_mode') != 'references-only':
            print('::warning::Today has Mass reading references but no passages in the full-text archive. The next import will retry.')

    archive_description = 'the saved archive' if saved else 'local working files only (publication not confirmed)'
    lines += ['', f'Availability describes {archive_description}. The report does not check the live app or podcast playback. Future dates may be pending.']
    unconfirmed = False
    if verify_live and data.get('_publication_mode') != 'references-only':
        evidence, unconfirmed = live_publication_report(
            today, data, calendar, verified, publication, baseline=import_baseline())
        lines.extend(evidence)
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as summary:
        summary.write('\n'.join(lines) + '\n')
    if failed:
        print('::error::An import, save or archive validation check failed. See the job summary.')
    if unconfirmed:
        print('::error::Live readings verification did not pass. See the publication state in the job summary.')
    return int(failed or unconfirmed)


if __name__ == '__main__':
    raise SystemExit(main(verify_live=os.environ.get('GITHUB_ACTIONS') == 'true'))
