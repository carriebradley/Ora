"""Summarize the daily import and the reading and podcast data it saved."""

import datetime
from importlib import import_module
import json
import os
import re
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


def main(today=None):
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
        failed = True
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
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as summary:
        summary.write('\n'.join(lines) + '\n')
    if failed:
        print('::error::One or more import or save steps failed. See the job summary.')
    return int(failed)


if __name__ == '__main__':
    raise SystemExit(main())
