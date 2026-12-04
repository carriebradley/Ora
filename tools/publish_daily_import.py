"""Submit only staged daily data through GitHub's ordinary protected PR process."""

import json
import os
import re
import subprocess

ALLOWED = {'readings.json', 'office_audio.json', 'angelus.json'}
PREFIX = 'ora-import/daily-'


def command(*args):
    return subprocess.run(args, check=True, text=True, stdout=subprocess.PIPE).stdout.strip()


def output(name, value):
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as file:
        file.write(f'{name}={value}\n')


def publish():
    changed = set(command('git', 'diff', '--cached', '--name-only').splitlines())
    if not changed:
        output('publication', 'unchanged')
        return
    if not changed <= ALLOWED:
        raise ValueError('Unexpected staged files; refusing to publish daily import.')
    if not os.environ.get('GH_TOKEN'):
        raise ValueError('Set repository Actions secret ORA_IMPORT_TOKEN (Ora-only Contents and Pull requests: read/write). See docs/DAILY-IMPORT-PUBLISHING.md.')
    repo = os.environ['GITHUB_REPOSITORY']
    run_id = os.environ['GITHUB_RUN_ID']
    attempt = os.environ['GITHUB_RUN_ATTEMPT']
    if not re.fullmatch(r'[0-9]+', run_id) or not re.fullmatch(r'[0-9]+', attempt):
        raise ValueError('Invalid GitHub run identifiers.')
    branch = f'{PREFIX}{run_id}-{attempt}'
    # The built-in workflow token cannot reliably trigger unattended PR checks
    # or Pages publication. Checkout deliberately did not persist credentials.
    command('gh', 'auth', 'setup-git', '--hostname', 'github.com')
    prs = json.loads(command('gh', 'pr', 'list', '--repo', repo, '--base', 'main',
                             '--state', 'open', '--limit', '1000', '--json', 'headRefName,url'))
    for pr in prs:
        if pr['headRefName'].startswith(PREFIX):
            output('pull_request', pr['url'])
            output('publication', 'pending-existing')
            raise ValueError('An earlier daily import PR is still open. Resolve it before submitting a newer archive: ' + pr['url'])
    base = command('git', 'rev-parse', 'HEAD')
    remote = command('git', 'ls-remote', '--exit-code', 'origin', 'refs/heads/main').split()
    if not remote or remote[0] != base:
        raise ValueError('Main advanced during the import; rerun against the latest archive.')
    command('git', 'commit', '-m', 'Update readings, office audio and Angelus')
    head = command('git', 'rev-parse', 'HEAD')
    command('git', 'push', 'origin', f'HEAD:refs/heads/{branch}')
    url = command('gh', 'pr', 'create', '--repo', repo, '--base', 'main', '--head', branch,
                  '--title', 'Refresh daily readings and audio',
                  '--body', 'Scheduled data-only import. Normal protected checks must pass before merge.')
    output('pull_request', url)
    command('gh', 'pr', 'merge', url, '--repo', repo, '--auto', '--squash', '--match-head-commit', head)
    state = command('gh', 'pr', 'view', url, '--repo', repo, '--json', 'state', '--jq', '.state')
    if state not in ('OPEN', 'MERGED'):
        raise ValueError('Unexpected import pull request state: ' + state)
    output('publication', 'merged' if state == 'MERGED' else 'queued')


if __name__ == '__main__':
    try:
        publish()
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError) as error:
        print(f'::error::{error}')
        raise SystemExit(1)
