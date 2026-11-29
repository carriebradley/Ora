import datetime
import json
import os
import re
from pathlib import Path
from zoneinfo import ZoneInfo

steps = [('Mass readings and podcasts', 'MASS'),
         ('Divine Office audio', 'OFFICE'), ('Angelus', 'ANGELUS'),
         ('Save updates', 'SAVE')]
lines = ['## Ora daily import', '', '| Step | Outcome |', '| --- | --- |']
failed = False
for label, key in steps:
    outcome = os.environ.get(key, 'skipped') or 'skipped'
    lines.append(f'| {label} | {outcome} |')
    failed |= outcome != 'success'
lines += ['', '| Eastern date | Readings / references | Podcast ID |', '| --- | --- | --- |']
today = datetime.datetime.now(ZoneInfo('America/New_York')).date()
try:
    data = json.loads(Path('readings.json').read_text(encoding='utf-8'))
    if not isinstance(data, dict):
        raise ValueError('Archive must be a JSON object')
except (OSError, ValueError):
    print('::error::Unable to read the saved readings archive.')
    data = {}
    failed = True
for offset in range(3):
    date = (today + datetime.timedelta(days=offset)).isoformat()
    record = data.get(date, {})
    if not isinstance(record, dict):
        record = {}
    sections = record.get('sections')
    readings = isinstance(sections, list) and bool(sections)
    audio = bool(re.fullmatch(r'[0-9]+', str(record.get('audio', ''))))
    missing = 'Missing' if offset == 0 else 'Pending'
    lines.append(f'| {date} | {"Available" if readings else missing} | {"Available" if audio else missing} |')
    if offset == 0 and not (readings and audio):
        print('::warning::Today has missing Mass readings/references or podcast ID; the next import will retry.')
lines += ['', 'Availability is based on saved metadata, not a playback test. Future dates may be pending.']
with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as summary:
    summary.write('\n'.join(lines) + '\n')
if failed:
    print('::error::One or more import or save steps did not succeed. See the job summary.')
    raise SystemExit(1)
