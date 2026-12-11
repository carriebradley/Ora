"""Summarize the daily import and the reading and podcast data it saved."""

import datetime
import json
import os
import re
from pathlib import Path
from zoneinfo import ZoneInfo


STEPS = (
    ('Mass readings and podcasts', 'MASS'),
    ('Divine Office audio', 'OFFICE'),
    ('Angelus', 'ANGELUS'),
    ('Save updates', 'SAVE'),
)


def available_content(record, date, missing):
    if not isinstance(record, dict):
        return missing, missing
    sections = record.get('sections')
    sections = [part for part in sections if isinstance(part, dict)] if isinstance(sections, list) else []
    def populated(part, key):
        value = part.get(key)
        return isinstance(value, str) and bool(value.strip())

    # Only judge sections that have a label, citation, or text; ignore empty
    # placeholders. This does not prove the feed supplied every appointed part.
    meaningful = [part for part in sections
                  if any(populated(part, key) for key in ('label', 'cite', 'text'))]
    with_text = [part for part in meaningful if populated(part, 'text')]
    with_citation = [part for part in meaningful if populated(part, 'cite')]
    readings = missing
    if with_text and len(with_text) < len(meaningful):
        readings = 'Partial text'
    elif with_text:
        readings = 'Text available'
    elif with_citation:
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

    # Informational: the dated-page step is skipped outside full mode and does nothing for unverified dates.
    dated = os.environ.get('DATED')
    if dated:
        lines.append(f'| Verified dated-page fill | {dated} |')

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

    lines += ['| Eastern date | Readings | Podcast ID |', '| --- | --- | --- |']
    for offset in range(3):
        date = today + datetime.timedelta(days=offset)
        missing = 'Pending' if offset else 'Missing'
        readings, podcast = available_content(data.get(date.isoformat()), date, missing)
        lines.append(f'| {date} | {readings} | {podcast} |')
        if offset == 0 and missing in (readings, podcast):
            print('::warning::Today is missing Mass readings or the podcast ID. The next import will retry.')
        if offset == 0 and readings == 'Partial text':
            print('::warning::Today has incomplete Mass reading text. The next import will retry.')
        if offset == 0 and readings == 'References only' and data.get('_publication_mode') != 'references-only':
            print('::warning::Today has Mass reading references but no passages in the full-text archive. The next import will retry.')

    archive_description = 'the saved archive' if saved else 'local working files only (publication not confirmed)'
    lines += ['', f'Availability describes {archive_description}; it does not verify completeness or playback. Future dates may be pending.']
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as summary:
        summary.write('\n'.join(lines) + '\n')
    if failed:
        print('::error::One or more import or save steps failed. See the job summary.')
    return int(failed)


if __name__ == '__main__':
    raise SystemExit(main())
