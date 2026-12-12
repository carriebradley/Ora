#!/usr/bin/env python3
"""Evening import (local draft): prepare ONLY the next Boston date's Roman Mass readings before midnight.

Order, for that one date:
  1. complete RSS item                     -> source "rss"
  2. complete archived record (kept as is) -> source "archive"  (nothing to change)
  3. dated USCCB page, only when the date is in the independently verified rows AND the page is that
     date's verified (default) Mass form   -> source "dated-page"
A date that is not in the verified rows can only be prepared from RSS or the archive; no page is fetched.

Guarantees: every other date and every `_` key stay exactly as they are (no trimming, no audio refresh,
no justice refresh); existing audio on the target record survives; a refused run changes nothing.

Modes (default is report-only):
  --apply   write readings.json in the Ora checkout (atomic, the importer's own writer) and stage it
  --submit  --apply, then hand the staged file to Ora's ordinary protected PR path,
            tools/publish_daily_import.py, unchanged. That path refuses while an older import PR is open;
            this script never closes, edits or merges around it.

Scheduled mode (--scheduled --write), run by update-readings after fetch_readings.py:
  * targets Boston TODAY first, then tomorrow, so a run after a missed midnight/morning run still
    repairs today instead of moving on to tomorrow;
  * publishes from the dated page ONLY for a date with a complete row in --verified whose verified
    form is the day's default form (no memorial option, no alternative Mass form, no row = no fetch);
  * writes readings.json atomically and changes nothing but those dates; staging and the protected
    PR stay with the workflow's ordinary save step. Exit 0 = done (including "nothing to do"),
    2 = refused (nothing written).

Exit 0 = ready, 1 = not ready / not submitted, 2 = refused.
"""
from __future__ import annotations

import argparse
import contextlib
import copy
import datetime as dt
import hashlib
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import urllib.request
from typing import Callable, Optional

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import usccb_dated_page as U     # noqa: E402

ARCHIVE = 'readings.json'
DEFAULT_CALENDAR = os.path.join(HERE, 'fixtures', 'calendar-from-ora-2026-12-11_2027-12-31.json')


class Refused(Exception):
    """The evening import will not run (exit 2). Nothing has been written."""


def load_ora_module(ora_root: str, relpath: str, name: str):
    """Read-only import of one of Ora's own modules; leaves no __pycache__ in the checkout."""
    path = os.path.join(ora_root, relpath)
    if not os.path.isfile(path):
        raise Refused(f'Ora checkout has no {relpath}')
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    no_pyc, sys.dont_write_bytecode = sys.dont_write_bytecode, True
    try:
        spec.loader.exec_module(mod)
    finally:
        sys.dont_write_bytecode = no_pyc
    return mod


def _no_fetch(url):
    raise RuntimeError('dated page not allowed for an unverified date')


def plan(now: dt.datetime, archive: dict, rss_records: dict, fetch: Callable, calendar: Callable,
         verified: dict) -> dict:
    """Decide the next Boston date only. Pure: returns the full candidate archive, never mutates input."""
    target = U.eastern_tomorrow(now)
    iso = target.isoformat()
    is_verified = iso in verified
    if is_verified:     # pins apply to RSS and archive too, so a wrong set under the right date is caught
        res = U.prepare_date(target, archive, rss_records, fetch, calendar, verified=verified, require_verified=True)
    else:               # RSS or archive only, validated by shape; the page is never fetched
        res = U.prepare_date(target, archive, rss_records, _no_fetch, calendar)
        res.reasons = [r for r in res.reasons if not r.startswith('fetch_failed:')]
        if not res.accepted:
            res.reasons.append('dated_page:date_not_independently_verified')
    out = {'date': iso, 'verified_date': is_verified, 'ready': res.accepted,
           'source': res.source if res.accepted else 'none', 'form': res.expected_form,
           'sections': len(res.record['sections']) if res.accepted else None,
           'reasons': res.reasons, 'fetched': list(res.tried), 'changed': False, 'candidate': None}
    if not res.accepted:
        return out
    candidate = copy.deepcopy(archive)
    candidate[iso] = copy.deepcopy(res.record)
    # belt and braces: nothing but the target date may differ, and its audio must survive
    if set(candidate) - {iso} != set(archive) - {iso} or any(candidate[k] != archive[k] for k in archive if k != iso):
        raise Refused('candidate would change another date; refusing')
    old = archive.get(iso) if isinstance(archive.get(iso), dict) else {}
    lost = [k for k in U.AUDIO_KEYS if k in old and candidate[iso].get(k) != old[k]]
    if lost:
        raise Refused(f'candidate would change existing audio ({", ".join(lost)}); refusing')
    out.update(changed=candidate[iso] != archive.get(iso), candidate=candidate,
               audio_kept=[k for k in U.AUDIO_KEYS if k in old])
    return out


def boston_today_and_tomorrow(now: dt.datetime) -> list:
    """Boston today, then tomorrow. A late run must still repair today before looking ahead."""
    if now.tzinfo is None or now.utcoffset() is None:
        raise ValueError('now must be timezone-aware')
    today = now.astimezone(U.EASTERN).date()
    return [today, today + dt.timedelta(days=1)]


def verified_default_form(row) -> Optional[str]:
    """None when the row allows dated-page publishing; otherwise the reason it does not.
    Only the day's default form can be verified for automatic publishing."""
    if not isinstance(row, dict):
        return 'date_not_independently_verified'
    form = row.get('form', 'default')
    if form != 'default':
        return f'form_not_verified_for_publishing:{form}'
    if not all(isinstance(row.get(k), str) and row[k].strip() for k in ('first', 'gospel', 'source')):
        return 'verified_row_incomplete'
    return None


def plan_scheduled(now: dt.datetime, archive: dict, fetch: Callable, calendar: Callable, verified: dict) -> dict:
    """Decide Boston today and tomorrow. Pure: returns the candidate archive, never mutates input.
    RSS is not consulted here: fetch_readings.py has already merged it. For a verified date, a record
    that passes the verified checks is accepted as 'archive' and left alone (no fetch); an incomplete
    or failing one (for example Gospel-only RSS) is replaced by the verified page, keeping its audio.
    Unverified dates are never considered."""
    candidate = copy.deepcopy(archive)
    dates = []
    for target in boston_today_and_tomorrow(now):
        iso = target.isoformat()
        entry = {'date': iso, 'source': 'none', 'changed': False, 'reasons': [], 'fetched': []}
        dates.append(entry)
        refusal = verified_default_form(verified.get(iso))
        if refusal:
            entry['reasons'].append(f'dated_page:{refusal}')
            continue
        old = candidate.get(iso) if isinstance(candidate.get(iso), dict) else {}
        if iso == '2026-12-25' and old.get('audio') and old.get('audio_suffix') != 'day':
            entry['reasons'].append('dated_page:christmas_day_audio_form_unverified')
            continue
        res = U.prepare_date(target, candidate, {}, fetch, calendar, verified=verified, require_verified=True)
        entry.update(source=res.source if res.accepted else 'none', form=res.expected_form,
                     reasons=list(res.reasons), fetched=list(res.tried))
        if not res.accepted:
            continue
        if res.source == 'dated-page':
            # prepare_date reaches the page only when the saved record failed the verified checks.
            lost = [k for k in U.AUDIO_KEYS if k in old and res.record.get(k) != old[k]]
            if lost:
                raise Refused(f'{iso}: dated page would change existing audio ({", ".join(lost)}); refusing')
            candidate[iso] = copy.deepcopy(res.record)
            entry.update(changed=candidate[iso] != archive.get(iso), sections=len(res.record['sections']),
                         audio_kept=[k for k in U.AUDIO_KEYS if k in old])
    targets = {d['date'] for d in dates}
    if set(candidate) - targets != set(archive) - targets or \
            any(candidate[k] != archive[k] for k in archive if k not in targets):
        raise Refused('candidate would change a date outside Boston today and tomorrow; refusing')
    return {'dates': dates, 'changed': [d['date'] for d in dates if d['changed']], 'candidate': candidate}


def run_scheduled(now: dt.datetime, ora_root: str, fetch: Callable, calendar: Callable, verified: dict, *,
                  write: bool = False) -> dict:
    ora_root = os.path.realpath(ora_root)
    path = os.path.join(ora_root, ARCHIVE)
    mode = os.environ.get('ORA_READINGS_PUBLICATION_MODE', 'full').strip().lower()
    if mode != 'full':
        raise Refused(f'publication mode {mode!r}: dated-page text is published only in full mode')
    before = _sha(path)
    with open(path, encoding='utf-8') as f:
        archive = json.load(f)
    rep = plan_scheduled(now, archive, fetch, calendar, verified)
    candidate = rep.pop('candidate')
    rep['action'] = 'report'
    if rep['changed'] and write:
        if _sha(path) != before:
            raise Refused(f'{ARCHIVE} changed while the dated-page import was running')
        importer = load_ora_module(ora_root, 'fetch_readings.py', 'ora_fetch_readings_scheduled')
        importer.write_archive(path, candidate)
        with open(path, encoding='utf-8') as f:
            if json.load(f) != candidate:
                raise Refused(f'{ARCHIVE} does not hold the prepared candidate after writing')
        rep['action'] = 'written'
    return rep


def scheduled_summary(rep: dict) -> str:
    lines = []
    for d in rep['dates']:
        if d['changed']:
            lines.append(f"{d['date']}  filled from the dated page  sections={d['sections']}  "
                         f"audio kept: {', '.join(d['audio_kept']) or 'none on file'}")
        elif d['source'] in ('archive', 'rss'):
            lines.append(f"{d['date']}  already complete; unchanged")
        else:
            lines.append(f"{d['date']}  unchanged  because: {d['reasons'][-1] if d['reasons'] else 'unknown'}")
    return '\n'.join(lines + [f"action={rep['action']}"])


def _git(ora_root, *args) -> subprocess.CompletedProcess:
    return subprocess.run(('git', *args), cwd=ora_root, text=True, capture_output=True, timeout=25)


def _sha(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


@contextlib.contextmanager
def _cwd(path):
    old = os.getcwd()
    os.chdir(path)
    try:
        yield
    finally:
        os.chdir(old)


def preflight(ora_root: str):
    """Fail closed before anything is written."""
    mode = os.environ.get('ORA_READINGS_PUBLICATION_MODE', 'full').strip().lower()
    if mode != 'full':
        raise Refused(f'publication mode {mode!r} is not supported by the evening import draft')
    if _git(ora_root, 'diff', '--cached', '--quiet').returncode != 0:
        raise Refused('the index already has staged changes')
    if _git(ora_root, 'diff', '--quiet', 'HEAD', '--', ARCHIVE).returncode != 0:
        raise Refused(f'{ARCHIVE} differs from HEAD')


def verify_staged(ora_root: str, candidate: dict, iso: str) -> dict:
    """The index must hold readings.json only, equal to the candidate, differing from HEAD only at `iso`."""
    names = [n for n in _git(ora_root, 'diff', '--cached', '--name-only').stdout.splitlines() if n]
    if names != [ARCHIVE]:
        raise Refused('staged files are not readings.json alone: ' + ', '.join(names or ['(none)']))
    shown = _git(ora_root, 'show', f':{ARCHIVE}'), _git(ora_root, 'show', f'HEAD:{ARCHIVE}')
    if any(s.returncode != 0 for s in shown):
        raise Refused('could not read the staged or committed ' + ARCHIVE)
    staged, head = (json.loads(s.stdout) for s in shown)
    changed = sorted(k for k in set(staged) | set(head) if staged.get(k, None) != head.get(k, None))
    if changed != [iso]:
        raise Refused(f'staged {ARCHIVE} changes {", ".join(changed) or "nothing"}, not only {iso}')
    if staged != candidate:
        raise Refused(f'staged {ARCHIVE} is not the prepared candidate')
    return {'files': names, 'changed_dates': changed}


def run(now: dt.datetime, ora_root: str, rss_records: dict, fetch: Callable, calendar: Callable, verified: dict, *,
        apply: bool = False, submit: bool = False, publisher=None) -> dict:
    ora_root = os.path.realpath(ora_root)
    path = os.path.join(ora_root, ARCHIVE)
    if apply or submit:
        preflight(ora_root)
    before = _sha(path)
    with open(path, encoding='utf-8') as f:
        archive = json.load(f)
    rep = plan(now, archive, rss_records, fetch, calendar, verified)
    candidate = rep.pop('candidate')
    rep['action'] = 'report'
    if not rep['ready'] or not rep['changed'] or not (apply or submit):
        if rep['ready'] and rep['changed']:
            outdir = tempfile.mkdtemp(prefix='ora-evening-')
            rep['candidate_file'] = os.path.join(outdir, ARCHIVE)
            with open(rep['candidate_file'], 'w', encoding='utf-8') as f:
                json.dump(candidate, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
        rep['archive_unchanged'] = _sha(path) == before
        return rep
    # Recheck the checkout AFTER fetching: the fetch can take a while, and anything staged or edited
    # meanwhile would otherwise ride along in the import commit.
    preflight(ora_root)
    if _sha(path) != before:
        raise Refused(f'{ARCHIVE} changed while the evening import was running')
    importer = load_ora_module(ora_root, 'fetch_readings.py', 'ora_fetch_readings_evening')
    importer.write_archive(path, candidate)          # same atomic writer and JSON format as the importer
    staged = _git(ora_root, 'add', '--', ARCHIVE)
    if staged.returncode != 0:
        raise Refused('could not stage ' + ARCHIVE)
    rep['action'] = 'staged'
    if submit:
        publisher = publisher or load_ora_module(ora_root, os.path.join('tools', 'publish_daily_import.py'),
                                                 'ora_publish_daily_import_evening')
    rep['staged_check'] = verify_staged(ora_root, candidate, rep['date'])       # immediately before submission
    if submit:
        try:
            with _cwd(ora_root):
                publisher.publish()
            rep['action'] = 'submitted'
        except (ValueError, KeyError, OSError, subprocess.SubprocessError) as e:
            rep['action'] = 'submit_refused'
            rep['submit_error'] = str(e)
    return rep


def summary(r: dict) -> str:
    head = f"{r['date']}  {'READY' if r['ready'] else 'NOT READY'}  source={r['source']}"
    if not r['ready']:
        return f"{head}  because: {r['reasons'][-1] if r['reasons'] else 'unknown'}"
    audio = 'audio kept (' + ', '.join(r['audio_kept']) + ')' if r.get('audio_kept') else 'no audio on file'
    line = f"{head}  sections={r['sections']}  {audio}  change={'updated' if r['changed'] else 'none'}  action={r['action']}"
    if r.get('submit_error'):
        line += f"  ({r['submit_error']})"
    return line


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--ora-root', required=True)
    ap.add_argument('--verified', required=True, help='independently verified rows (e.g. pilot/verified-dec11-12.json)')
    ap.add_argument('--calendar', default=DEFAULT_CALENDAR)
    ap.add_argument('--rss-xml', help='saved feed (missing or empty = no RSS)')
    ap.add_argument('--rss-live', action='store_true', help="download the feed (importer's FEED and parser)")
    ap.add_argument('--page'); ap.add_argument('--url')
    ap.add_argument('--live', action='store_true', help='fetch the dated page (untested live fetcher)')
    ap.add_argument('--now')
    ap.add_argument('--scheduled', action='store_true',
                    help='Boston today and tomorrow, verified default forms only (update-readings)')
    g = ap.add_mutually_exclusive_group()
    g.add_argument('--apply', action='store_true')
    g.add_argument('--submit', action='store_true')
    g.add_argument('--write', action='store_true', help='with --scheduled: write readings.json, no git staging')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args(argv)
    try:
        now = dt.datetime.fromisoformat(a.now) if a.now else dt.datetime.now(dt.timezone.utc)
        if now.tzinfo is None:
            raise Refused('--now needs a UTC offset')
        with open(a.verified, encoding='utf-8') as f:
            verified = json.load(f)
        importer = load_ora_module(a.ora_root, 'fetch_readings.py', 'ora_fetch_readings_evening')
        if a.scheduled and (a.apply or a.submit):
            raise Refused('--scheduled writes with --write; staging and the PR belong to the workflow save step')
        if a.write and not a.scheduled:
            raise Refused('--write is only for --scheduled')
        rss = {}
        if a.scheduled:
            pass        # fetch_readings.py has already merged the feed into readings.json
        elif a.rss_live:
            req = urllib.request.Request(importer.FEED, headers={'User-Agent': 'ora-personal-prayer-app/1.0 (personal use)'})
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    rss = importer.parse(r.read())[0]
            except Exception as e:      # a late or broken feed is the case this import exists for
                print(f'feed unavailable ({type(e).__name__}); continuing without RSS', file=sys.stderr)
        elif a.rss_xml and os.path.isfile(a.rss_xml) and os.path.getsize(a.rss_xml):
            with open(a.rss_xml, 'rb') as f:
                try:
                    rss = importer.parse(f.read())[0]
                except Exception as e:
                    print(f'feed unparseable ({type(e).__name__}); continuing without RSS', file=sys.stderr)
        if a.page:
            with open(a.page, encoding='utf-8') as f:
                body = f.read()
            fetch = lambda url: U.Fetched(a.url or url, 200, body)
        elif a.live:
            fetch = U.live_fetch
        else:
            fetch = lambda url: (_ for _ in ()).throw(RuntimeError('no network: pass --page FILE or --live'))
        if a.scheduled:
            rep = run_scheduled(now, a.ora_root, fetch, U.calendar_from_json(a.calendar), verified, write=a.write)
            print(json.dumps(rep, indent=1) if a.json else scheduled_summary(rep))
            for d in rep['dates']:
                if not verified_default_form(verified.get(d['date'])) and d['source'] == 'none':
                    print(f"::warning::{d['date']} is verified for dated-page publishing but was not filled: "
                          f"{d['reasons'][-1] if d['reasons'] else 'unknown'}")
            output = os.environ.get('GITHUB_OUTPUT')
            if a.write and output:
                failures = [d['date'] for d in rep['dates'] if d['source'] == 'none'
                            and any(r.startswith(('fetch_failed:', 'http_status_')) for r in d['reasons'])]
                with open(output, 'a', encoding='utf-8') as fh:
                    fh.write(f"fetch_failed_dates={','.join(failures)}\n")
            return 0
        rep = run(now, a.ora_root, rss, fetch, U.calendar_from_json(a.calendar), verified, apply=a.apply, submit=a.submit)
    except Refused as e:
        print(f'REFUSED  {e}', file=sys.stderr)
        return 2
    print(json.dumps(rep, indent=1) if a.json else summary(rep))
    return 0 if rep['ready'] and rep['action'] not in ('submit_refused',) else 1


if __name__ == '__main__':
    sys.exit(main())
