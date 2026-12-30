import json
import os
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

from tools import publish_daily_import as publisher


class ProtectedDailyImportTests(unittest.TestCase):
    def setUp(self):
        self.env = {'GH_TOKEN': 'fixture', 'GITHUB_REPOSITORY': 'owner/repo',
                    'ORA_CHECKS_TOKEN': 'checks-read-only', 'GITHUB_RUN_ID': '12', 'GITHUB_RUN_ATTEMPT': '1'}
        self.url = 'https://github.com/owner/repo/pull/3'

    def run_publish(self, replies, **overrides):
        with patch.dict(os.environ, {**self.env, **overrides}), \
                patch.object(publisher, 'command', side_effect=replies) as cmd, \
                patch.object(publisher, 'wait_for_merge') as wait, \
                patch.object(publisher, 'output') as out:
            publisher.publish()
            return [c.args for c in cmd.call_args_list], [c.args for c in out.call_args_list], wait

    def test_unchanged_needs_no_token_or_remote_write(self):
        calls, outputs, wait = self.run_publish([''], GH_TOKEN='')
        self.assertEqual(calls, [('git', 'diff', '--cached', '--name-only')])
        self.assertEqual(outputs, [('publication', 'unchanged')])

    def test_creates_and_queues_data_only_pr_before_confirming_merge(self):
        calls, outputs, wait = self.run_publish([
            'readings.json\noffice_audio.json', '', '[]', 'base', 'base\trefs/heads/main',
            '', 'head', '', self.url, '',
        ])
        self.assertIn(('git', 'push', 'origin', 'HEAD:refs/heads/ora-import/daily-12-1'), calls)
        merge = next(c for c in calls if c[:3] == ('gh', 'pr', 'merge'))
        self.assertIn('--auto', merge)
        self.assertIn('--match-head-commit', merge)
        self.assertNotIn('--admin', merge)
        wait.assert_called_once_with('owner/repo', self.url, 'ora-import/daily-12-1', 'head')
        self.assertEqual(outputs, [('pull_request', self.url), ('publication', 'merged')])

    def test_refuses_unexpected_files_or_missing_token(self):
        with self.assertRaisesRegex(ValueError, 'Unexpected staged files'):
            self.run_publish(['app.js'])
        with self.assertRaisesRegex(ValueError, 'ORA_IMPORT_TOKEN'):
            self.run_publish(['readings.json'], GH_TOKEN='')

    def test_refuses_missing_read_token_before_any_pr_writes(self):
        with self.assertRaisesRegex(ValueError, 'read-only workflow-check credential'):
            self.run_publish(['readings.json'], ORA_CHECKS_TOKEN='')

    def test_refuses_overlapping_pending_import(self):
        with self.assertRaisesRegex(ValueError, 'earlier daily import PR'):
            self.run_publish(['readings.json', '', '[{"headRefName":"ora-import/daily-11-1","url":"https://github.com/owner/repo/pull/2"}]'])

    def test_daily_import_has_one_verify_trigger_before_merge(self):
        # Every import PR still runs the full named Verify Ora and WebKit
        # jobs. Only the duplicate push run on the generated branch is
        # suppressed; main and normal development branches keep push CI.
        workflows = Path(publisher.__file__).resolve().parent.parent / '.github/workflows'
        verify = (workflows / 'verify.yml').read_text()
        self.assertIn(
            "on:\n  pull_request:\n  push:\n    branches-ignore: ['ora-import/daily-*']\n",
            verify,
        )
        self.assertIn('jobs:\n  verify:', verify)
        webkit = (workflows / 'verify-webkit.yml').read_text()
        self.assertIn('on:\n  pull_request:\n  push:\n    branches: [main]', webkit)
        self.assertIn('jobs:\n  webkit:', webkit)
        self.assertEqual(publisher.REQUIRED_WORKFLOWS, ('verify.yml', 'verify-webkit.yml'))

    def test_refuses_stale_checkout(self):
        with self.assertRaisesRegex(ValueError, 'Main advanced'):
            self.run_publish(['readings.json', '', '[]', 'base', 'new\trefs/heads/main'])


class ProtectedMergeWaitTests(unittest.TestCase):
    repo = 'owner/repo'
    url = 'https://github.com/owner/repo/pull/3'
    branch = 'ora-import/daily-12-1'
    head = 'expected-head'

    def wait(self):
        with patch.dict(os.environ, {'ORA_CHECKS_TOKEN': 'checks-read-only',
                                    'GH_TOKEN': 'publishing-token'}), patch.object(publisher.time, 'sleep'):
            publisher.wait_for_merge(self.repo, self.url, self.branch, self.head)

    def test_waits_for_both_checks_then_uses_ordinary_head_pinned_merge(self):
        with patch.object(publisher, 'pr_state', side_effect=['OPEN'] * 4 + ['MERGED']), \
                patch.object(publisher, 'check_result', side_effect=[
                    'success', None, 'success', 'success', 'success', 'success']) as check, \
                patch.object(publisher, 'command') as cmd:
            self.wait()
        cmd.assert_called_once_with('gh', 'pr', 'merge', self.url, '--repo', self.repo,
                                    '--squash', '--match-head-commit', self.head)
        self.assertEqual(check.call_args.args[-1]['GH_TOKEN'], 'checks-read-only')

    def test_already_merged_skips_checks_and_fallback(self):
        with patch.object(publisher, 'pr_state', return_value='MERGED'), \
                patch.object(publisher, 'check_result') as check, patch.object(publisher, 'command') as cmd:
            self.wait()
        check.assert_not_called()
        cmd.assert_not_called()

    def test_failed_check_never_attempts_fallback(self):
        with patch.object(publisher, 'pr_state', return_value='OPEN'), \
                patch.object(publisher, 'check_result', side_effect=['success', 'failure']), \
                patch.object(publisher, 'command') as cmd, \
                self.assertRaisesRegex(ValueError, 'verify-webkit.yml'):
            self.wait()
        cmd.assert_not_called()

    def test_missing_checks_time_out_without_merge(self):
        with patch.object(publisher.time, 'monotonic',
                          side_effect=[0, 0, publisher.WAIT_SECONDS, publisher.WAIT_SECONDS]), \
                patch.object(publisher, 'pr_state', return_value='OPEN'), \
                patch.object(publisher, 'check_result', return_value=None), \
                patch.object(publisher, 'command') as cmd, self.assertRaisesRegex(ValueError, 'Timed out'):
            self.wait()
        cmd.assert_not_called()

    def test_rejects_changed_head(self):
        with patch.object(publisher, 'command', return_value=json.dumps(
                {'state': 'OPEN', 'headRefOid': 'other'})), self.assertRaisesRegex(ValueError, 'head changed'):
            publisher.pr_state(self.repo, self.url, self.head)

    def test_reports_merge_race_only_after_confirming_the_expected_head_merged(self):
        err = subprocess.CalledProcessError(1, ['gh', 'pr', 'merge'])
        with patch.object(publisher, 'pr_state', side_effect=['OPEN'] * 3 + ['MERGED']), \
                patch.object(publisher, 'check_result', return_value='success'), \
                patch.object(publisher, 'command', side_effect=err):
            self.wait()

    def clocked(self):
        """A fake monotonic clock that only moves when the publisher sleeps."""
        now = [0.0]
        return (patch.object(publisher.time, 'monotonic', side_effect=lambda: now[0]),
                patch.object(publisher.time, 'sleep', side_effect=lambda s: now.__setitem__(0, now[0] + s)))

    def test_queued_auto_merge_landing_after_refused_direct_merge_is_success(self):
        # Run 48641039010 / PR #427: both checks green, the direct merge is refused by the base
        # branch policy at 20:35:29, and GitHub's queued auto-merge lands the PR at 20:35:32.
        refused = subprocess.CalledProcessError(1, ['gh', 'pr', 'merge'], 'the base branch policy prohibits the merge')
        states = ['OPEN', 'OPEN', 'OPEN', 'OPEN', 'MERGED']
        monotonic, sleep = self.clocked()
        with monotonic, sleep, patch.dict(os.environ, {'ORA_CHECKS_TOKEN': 'checks-read-only'}), \
                patch.object(publisher, 'pr_state', side_effect=states) as state, \
                patch.object(publisher, 'check_result', return_value='success'), \
                patch.object(publisher, 'command', side_effect=refused) as cmd:
            publisher.wait_for_merge(self.repo, self.url, self.branch, self.head)
        cmd.assert_called_once_with('gh', 'pr', 'merge', self.url, '--repo', self.repo,
                                    '--squash', '--match-head-commit', self.head)
        self.assertEqual(state.call_count, len(states))
        for c in state.call_args_list:
            self.assertEqual(c.args, (self.repo, self.url, self.head))      # still head-pinned

    def test_refused_direct_merge_without_landing_still_fails_at_deadline(self):
        refused = subprocess.CalledProcessError(1, ['gh', 'pr', 'merge'])
        monotonic, sleep = self.clocked()
        with monotonic, sleep, patch.dict(os.environ, {'ORA_CHECKS_TOKEN': 'checks-read-only'}), \
                patch.object(publisher, 'pr_state', return_value='OPEN'), \
                patch.object(publisher, 'check_result', return_value='success'), \
                patch.object(publisher, 'command', side_effect=refused) as cmd, \
                self.assertRaisesRegex(ValueError, 'Direct merge was refused'):
            publisher.wait_for_merge(self.repo, self.url, self.branch, self.head)
        cmd.assert_called_once()                    # never retried, never --admin, never closed

    def test_check_failing_after_refused_direct_merge_still_fails(self):
        refused = subprocess.CalledProcessError(1, ['gh', 'pr', 'merge'])
        monotonic, sleep = self.clocked()
        with monotonic, sleep, patch.dict(os.environ, {'ORA_CHECKS_TOKEN': 'checks-read-only'}), \
                patch.object(publisher, 'pr_state', return_value='OPEN'), \
                patch.object(publisher, 'check_result', side_effect=['success'] * 4 + ['success', 'failure']), \
                patch.object(publisher, 'command', side_effect=refused), \
                self.assertRaisesRegex(ValueError, 'checks did not pass: verify-webkit.yml'):
            publisher.wait_for_merge(self.repo, self.url, self.branch, self.head)

    def test_publisher_never_closes_or_admin_merges(self):
        with open(publisher.__file__, encoding='utf-8') as f:
            source = f.read()
        self.assertNotIn("'close'", source)
        self.assertNotIn('--admin', source)

    def test_ignores_other_sha_branch_event_and_workflow_and_uses_latest_run(self):
        wf = 'verify.yml'
        valid = {'event': 'pull_request', 'head_sha': self.head, 'head_branch': self.branch,
                 'path': '.github/workflows/verify.yml', 'status': 'completed',
                 'conclusion': 'success', 'run_number': 4, 'run_attempt': 1}
        bad = [{**valid, k: v, 'run_number': 99, 'conclusion': 'failure'} for k, v in
               [('event', 'push'), ('head_sha', 'other'), ('head_branch', 'other'),
                ('path', '.github/workflows/other.yml')]]
        older = {**valid, 'run_number': 3, 'conclusion': 'failure'}
        retry = {**valid, 'run_attempt': 2, 'status': 'in_progress', 'conclusion': None}
        for runs, expected in [(bad, None), ([valid, older, *bad], 'success'),
                               ([valid, older, retry, *bad], None)]:
            with self.subTest(expected=expected), patch.object(publisher, 'command', return_value=json.dumps(
                    {'workflow_runs': runs})):
                self.assertEqual(publisher.check_result(self.repo, self.branch, self.head, wf, {}), expected)


if __name__ == '__main__':
    unittest.main()
