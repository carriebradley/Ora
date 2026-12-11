"""Submit only staged daily data through GitHub's ordinary protected PR process."""

import json
import os
import re
import subprocess
import time

ALLOWED = {'readings.json', 'office_audio.json', 'angelus.json'}
PREFIX = 'ora-import/daily-'
REQUIRED_WORKFLOWS = ('verify.yml', 'verify-webkit.yml')
WAIT_SECONDS = 7 * 60
POLL_SECONDS = 20


def command(*args, env=None):
    return subprocess.run(args, check=True, text=True, stdout=subprocess.PIPE,
                          env=env, timeout=25).stdout.strip()


def output(name, value):
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as file:
        file.write(f'{name}={value}\n')


def pr_state(repo, url, head):
    pr = json.loads(command('gh', 'pr', 'view', url, '--repo', repo,
                            '--json', 'state,headRefOid'))
    if pr['headRefOid'] != head:
        raise ValueError('Import PR head changed; refusing to merge.')
    if pr['state'] not in ('OPEN', 'MERGED'):
        raise ValueError('Unexpected import pull request state: ' + pr['state'])
    return pr['state']


def check_result(repo, branch, head, workflow, check_env):
    result = json.loads(command(
        'gh', 'api', '--method', 'GET',
        f'repos/{repo}/actions/workflows/{workflow}/runs',
        '-f', 'event=pull_request', '-f', f'branch={branch}',
        '-f', f'head_sha={head}', '-f', 'per_page=100', env=check_env))
    runs = [run for run in result['workflow_runs']
            if run.get('event') == 'pull_request' and run.get('head_sha') == head
            and run.get('head_branch') == branch
            and run.get('path') == f'.github/workflows/{workflow}']
    if not runs:
        return None
    latest = max(runs, key=lambda run: (run['run_number'], run['run_attempt']))
    return latest.get('conclusion') if latest.get('status') == 'completed' else None


def wait_for_merge(repo, url, branch, head):
    # Read workflow results with a separate, read-only Actions credential. The
    # fine-grained publishing token does not need any additional permissions.
    check_token = os.environ.get('ORA_CHECKS_TOKEN')
    if not check_token:
        raise ValueError('Missing read-only workflow-check credential.')
    check_env = {**os.environ, 'GH_TOKEN': check_token}
    deadline = time.monotonic() + WAIT_SECONDS
    green_once = False
    refused = None
    while time.monotonic() < deadline:
        if pr_state(repo, url, head) == 'MERGED':
            return
        results = {workflow: check_result(repo, branch, head, workflow, check_env)
                   for workflow in REQUIRED_WORKFLOWS}
        failed = [f'{workflow} ({result})' for workflow, result in results.items()
                  if result not in (None, 'success')]
        if failed:
            raise ValueError('Import PR checks did not pass: ' + ', '.join(failed))
        green = all(result == 'success' for result in results.values())
        # Give GitHub's queued auto-merge one further poll to land the PR.
        if green and green_once and refused is None:
            if pr_state(repo, url, head) == 'MERGED':
                return
            try:
                command('gh', 'pr', 'merge', url, '--repo', repo, '--squash',
                        '--match-head-commit', head)
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
                # Branch protection may refuse this direct merge while GitHub is still
                # landing the queued auto-merge (run 48641039010 / PR #427 merged three
                # seconds later). Do not retry or bypass: keep confirming the same
                # head-pinned PR until the deadline.
                if pr_state(repo, url, head) == 'MERGED':
                    return
                refused = error
            else:
                if pr_state(repo, url, head) != 'MERGED':
                    raise ValueError('Protected merge was not confirmed; inspect the import PR.')
                return
        green_once = green
        time.sleep(min(POLL_SECONDS, max(0, deadline - time.monotonic())))
    if pr_state(repo, url, head) != 'MERGED':
        if refused is not None:
            raise ValueError('Direct merge was refused and the queued auto-merge did not land before the '
                             'deadline; required checks and protection remain in force. Inspect the import PR.')
        raise ValueError('Timed out waiting for the import PR; required checks and protection remain in force.')


def publish():
    changed = set(command('git', 'diff', '--cached', '--name-only').splitlines())
    if not changed:
        output('publication', 'unchanged')
        return
    if not changed <= ALLOWED:
        raise ValueError('Unexpected staged files; refusing to publish daily import.')
    if not os.environ.get('GH_TOKEN'):
        raise ValueError('Set repository Actions secret ORA_IMPORT_TOKEN (Ora-only Contents and Pull requests: read/write). See docs/DAILY-IMPORT-PUBLISHING.md.')
    if not os.environ.get('ORA_CHECKS_TOKEN'):
        raise ValueError('Missing read-only workflow-check credential.')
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
    wait_for_merge(repo, url, branch, head)
    output('publication', 'merged')


if __name__ == '__main__':
    try:
        publish()
    except (ValueError, KeyError, OSError, subprocess.SubprocessError) as error:
        print(f'::error::{error}')
        raise SystemExit(1)
