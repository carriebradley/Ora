"""Prepare a versioned Edmonton data PR without pushing to protected main."""

import argparse
import json
import os
from pathlib import Path
import re
import subprocess

TARGETS = {
    'calendar': ('edmonton-2026.js', 'Refresh verified Edmonton calendar facts'),
    'propers': ('ukrainian-propers.json', 'Refresh dated Ukrainian hymns'),
}
PREFIX = 'ora-import/edmonton-'
APP = re.compile(r"(\bconst APP_BUILD\s*=\s*['\"])ora-v(\d+)(['\"])")
WORKER = re.compile(r"(\bconst V\s*=\s*['\"])ora-v(\d+)(['\"])")


def command(*args):
    return subprocess.run(args, check=True, text=True, stdout=subprocess.PIPE).stdout.strip()


def next_versions(app, worker):
    def version(pattern, content):
        matches = list(pattern.finditer(content))
        if len(matches) != 1:
            raise ValueError('Expected exactly one Ora build marker.')
        return int(matches[0].group(2))
    current = version(APP, app)
    if version(WORKER, worker) != current:
        raise ValueError('App and service worker versions do not match.')
    build = f'ora-v{current + 1}'
    def replace(pattern, content):
        return pattern.sub(lambda m: m.group(1) + build + m.group(3), content, count=1)
    return replace(APP, app), replace(WORKER, worker), build


def publish(kind):
    target, title = TARGETS[kind]
    # The runner starts on main, with only a known imported file allowed to change.
    if command('git', 'diff', '--cached', '--name-only'):
        raise ValueError('Unexpected staged files before preparing import.')
    changed = set(command('git', 'diff', '--name-only').splitlines())
    untracked = command('git', 'ls-files', '--others', '--exclude-standard')
    if not changed <= {target} or untracked:
        raise ValueError('Unexpected changes outside the selected Edmonton data file.')
    if not changed:
        print('No Edmonton data changes; no PR needed.')
        return
    if not os.environ.get('GH_TOKEN'):
        raise ValueError('Configure the Ora-only ORA_IMPORT_TOKEN Actions secret before publishing.')
    repo = os.environ['GITHUB_REPOSITORY']
    run_id = os.environ['GITHUB_RUN_ID']
    attempt = os.environ['GITHUB_RUN_ATTEMPT']
    if not all(re.fullmatch(r'[0-9]+', value) for value in (run_id, attempt)):
        raise ValueError('Invalid GitHub run identifiers.')
    branch = f'{PREFIX}{kind}-{run_id}-{attempt}'
    command('gh', 'auth', 'setup-git', '--hostname', 'github.com')
    prs = json.loads(command('gh', 'pr', 'list', '--repo', repo, '--base', 'main',
                             '--state', 'open', '--limit', '1000', '--json', 'headRefName,url'))
    for pr in prs:
        if pr['headRefName'].startswith(PREFIX):
            raise ValueError('Earlier Edmonton update needs review: ' + pr['url'])
    base = command('git', 'rev-parse', 'HEAD')
    remote = command('git', 'ls-remote', '--exit-code', 'origin', 'refs/heads/main').split()
    if not remote or remote[0] != base:
        raise ValueError('Main advanced during import; rerun on the latest main.')
    app, worker = Path('app.js'), Path('sw.js')
    app_text, worker_text, build = next_versions(app.read_text(encoding='utf-8'),
                                                  worker.read_text(encoding='utf-8'))
    app.write_text(app_text, encoding='utf-8')
    worker.write_text(worker_text, encoding='utf-8')
    command('git', 'add', '--', target, 'app.js', 'sw.js')
    if set(command('git', 'diff', '--cached', '--name-only').splitlines()) != {target, 'app.js', 'sw.js'}:
        raise ValueError('Unexpected staged files after preparing import.')
    command('git', 'config', 'user.name', 'ora-bot')
    command('git', 'config', 'user.email', 'ora-bot@users.noreply.github.com')
    command('git', 'commit', '-m', f'{title} ({build})')
    command('git', 'push', 'origin', f'HEAD:refs/heads/{branch}')
    url = command('gh', 'pr', 'create', '--repo', repo, '--base', 'main', '--head', branch,
                  '--title', f'{title} ({build})',
                  '--body', 'Edmonton source-data update with matching offline cache version. Review source differences and latest main version; merge only after required checks pass.')
    print(f'Prepared {url}; source review and required checks remain necessary.')
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as summary:
        summary.write(f'## Edmonton import\n\n[{title} ({build})]({url}) awaits review and protected merge.\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('kind', choices=TARGETS)
    try:
        publish(parser.parse_args().kind)
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError) as error:
        print(f'::error::{error}')
        raise SystemExit(1)
