"""Observe the existing Ora importer using public GitHub GETs only."""
import json
import re
from http.client import HTTPException
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, time, timedelta, timezone
from urllib.parse import urlencode

from observe_text import BOSTON, Observation, capture, get, pinned_metadata
from recovery_guard import Snapshot, decide

API = 'https://api.github.com/repos/carriebradley/Ora'
WORKFLOW = '/actions/workflows/readings.yml/runs'
ACTIVE = ('queued', 'in_progress', 'waiting', 'pending', 'requested')
IMPORT_PREFIXES = ('ora-import/daily-', 'ora-recovery/')
MAX_PAGE = 9


@dataclass(frozen=True)
class GitHub:
    main: str | None
    protected: bool | None
    open_prs: tuple | None
    active_runs: tuple | None
    finished_attempts: tuple | None
    errors: tuple


def timestamp(value):
    stamp = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if stamp.utcoffset() is None:
        raise ValueError('GitHub timestamp has no offset')
    return stamp


def inspect(now, fetch=get):
    errors = []
    midnight = datetime.combine(now.astimezone(BOSTON).date(), time(), BOSTON)
    # GitHub allows reruns for 30 days. Cover a margin before that window.
    earliest_creation = midnight.astimezone(timezone.utc) - timedelta(days=32)
    # The skew allowance is elapsed time, not Boston wall-clock arithmetic.
    # At fall-back, adding two minutes locally can otherwise jump an hour.
    latest_update = now.astimezone(timezone.utc) + timedelta(minutes=2)
    window = earliest_creation.isoformat().replace('+00:00','Z')

    def read(path, **params):
        return json.loads(fetch(API + path + ('?' + urlencode(params) if params else '')))

    def rows(path, key=None, **params):
        accumulator = []
        for page in range(1, MAX_PAGE + 1):
            result = read(path, per_page=100, page=page, **params)
            part = result[key] if key else result
            if not isinstance(part, list) or len(part) > 100 or not all(isinstance(row, dict) for row in part):
                raise ValueError('malformed paginated list')
            accumulator.extend(part)
            total = result['total_count'] if key else None
            if total is not None and (type(total) is not int or total >= 1000 or len(accumulator) > total):
                raise ValueError('truncated or unstable GitHub result set')
            if len(part) < 100 or total == len(accumulator):
                if total is not None and len(accumulator) != total:
                    raise ValueError('incomplete GitHub result set')
                ids = [row['id'] for row in accumulator]
                if len(set(ids)) != len(ids):
                    raise ValueError('duplicate GitHub results across pages')
                return accumulator
        raise ValueError('GitHub pagination limit reached')

    def probe(name, fn):
        try:
            return fn()
        except (OSError, ValueError, TypeError, AttributeError, KeyError, HTTPException) as exc:
            errors.append(f'{name}: {exc}')
            return None

    def branch():
        info = read('/branches/main')
        commit = info['commit']['sha']
        if not re.fullmatch('[0-9a-f]{40}', commit):
            raise ValueError('invalid main commit')
        # A protected boolean alone is insufficient: require both actual
        # named checks, and fail closed if metadata is incomplete.
        if info.get('protected') is False:
            return commit, False
        if info.get('protected') is not True:
            return commit, None
        protection = info.get('protection')
        if not isinstance(protection, dict):
            return commit, None
        if protection.get('enabled') is False:
            return commit, False
        checks = protection.get('required_status_checks')
        if protection.get('enabled') is not True or not isinstance(checks, dict):
            return commit, None
        contexts = checks.get('contexts')
        if not isinstance(contexts, list) or not all(isinstance(c, str) for c in contexts):
            return commit, None
        return commit, {'verify', 'webkit'}.issubset(contexts)

    def prs():
        # Both paths write the same archive. Even a different date's open
        # recovery must be surfaced, not treated as an idle publisher.
        return tuple(p['number'] for p in rows('/pulls', state='open', base='main')
                     if p['head']['ref'].startswith(IMPORT_PREFIXES))

    def active():
        result = set()
        for status in ACTIVE:
            for run in rows(WORKFLOW, 'workflow_runs', branch='main', status=status):
                if run['status'] not in ACTIVE:
                    # The response disagrees with the active query. It is not
                    # evidence that the queue is empty, even if its row ended.
                    raise ValueError('inconsistent active run result')
                result.add(run['id'])
        return tuple(sorted(result))

    def finished():
        attempts = []
        for run in rows(WORKFLOW, 'workflow_runs', branch='main', status='completed', created='>='+window):
            created = timestamp(run['created_at'])
            start = timestamp(run['run_started_at'])
            updated = timestamp(run['updated_at'])
            # An ignored filter or stale API listing is not proof of no attempt.
            # Allow small observer/server clock skew, but reject incoherent rows.
            if (run['status'] != 'completed' or created < earliest_creation
                or not created <= start <= updated <= latest_update):
                raise ValueError('completed run outside requested window or inconsistent')
            if updated < midnight:
                continue
            # An older run can be retried today: use the latest attempt's actual fetch job,
            # not created_at or the original event type retained on a rerun.
            jobs = rows(f"/actions/runs/{int(run['id'])}/attempts/{int(run['run_attempt'])}/jobs", 'jobs')
            matched = [j for j in jobs if j['name'] == 'fetch']
            if len(matched) > 1:
                raise ValueError('ambiguous import job')
            if not matched:
                if start >= midnight:
                    raise ValueError('completed run has no import job evidence')
                continue
            job = matched[0]
            if job['status'] != 'completed':
                raise ValueError('run and job snapshots disagree')
            if job['conclusion'] == 'skipped':
                continue
            if not job['started_at']:
                if job['conclusion'] != 'cancelled':
                    raise ValueError('missing job attempt timestamp')
                continue
            stamp = timestamp(job['started_at'])
            if stamp >= midnight:
                attempts.append((run['id'], run['run_attempt'], job['id'], job['conclusion']))
        return tuple(attempts)

    tasks = [('main', branch), ('open PRs', prs), ('active runs', active),
             ('attempts since Boston midnight', finished)]
    with ThreadPoolExecutor(max_workers=len(tasks)) as pool:
        main, open_prs, active_runs, finished_attempts = pool.map(lambda task: probe(*task), tasks)
    return GitHub(*(main or (None, None)), open_prs, active_runs, finished_attempts, tuple(sorted(errors)))


def unpinned_status(texts):
    """Report only observations from the separate structural signal."""
    rows = [texts.get(name) for name in ('main', 'pages', 'rss')]
    if any(row is None or row.appointment_basis != 'unpinned' for row in rows):
        return None
    main, pages, rss = (row.structural_fingerprint for row in rows)
    if pages == '':
        return 'UNPINNED_PAGES_LAG' if main else 'UNPINNED_TEXT_NOT_LIVE'
    if main and pages and rss and main == pages == rss:
        return 'UNPINNED_RSS_MATCH'
    if main and pages and main == pages and rss == '':
        return 'UNPINNED_LIVE_WITHOUT_RSS_CONFIRMATION'
    if main and pages and rss and not (main == pages == rss):
        return 'UNPINNED_TEXT_DISAGREEMENT'
    return None


def shadow(now, fetch=get):
    if now.utcoffset() is None:
        raise ValueError('shadow observation requires a timezone')
    local = now.astimezone(BOSTON)
    gh = inspect(local, fetch)
    target = local.date()
    try:
        metadata = pinned_metadata(gh.main, fetch=fetch)
        texts = capture(gh.main, fetch=fetch, now=now, metadata=metadata)[1]
    except (OSError, ValueError, TypeError, KeyError, HTTPException) as exc:
        texts = dict.fromkeys(('main', 'pages', 'rss'),
                             Observation(None, ('pinned appointment metadata unavailable: ' + str(exc),)))
    expired = datetime.now(BOSTON).date() != target and fetch is get
    fp = lambda key: None if expired or key not in texts else texts[key].fingerprint
    flag = lambda field: None if field is None else bool(field)
    snapshot = Snapshot(target, target, target if fp('rss') else None, fp('main'), fp('pages'), fp('rss'),
                        flag(gh.open_prs), flag(gh.active_runs), flag(gh.finished_attempts),
                        local.time() >= time(1,20), protected=gh.protected)
    decision = decide(snapshot).value
    # Never allow an unpinned observation to return a strict green outcome
    # or a dispatch candidate. Only label a same-date diagnostic.
    if not expired and decision == 'EVIDENCE_UNAVAILABLE':
        decision = unpinned_status(texts) or decision
    return decision, gh, texts


if __name__ == '__main__':
    from dataclasses import asdict
    outcome, gh, texts = shadow(datetime.now(BOSTON))
    print(json.dumps({'read_only': True, 'outcome': outcome, 'github': asdict(gh),
                      'texts': {name: asdict(value) for name, value in texts.items()}}, indent=2))
