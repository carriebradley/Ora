import os
import unittest
from unittest.mock import patch

from tools import publish_daily_import as publisher


class ProtectedDailyImportTests(unittest.TestCase):
    def setUp(self):
        self.env = {'GH_TOKEN': 'fixture', 'GITHUB_REPOSITORY': 'owner/repo',
                    'GITHUB_RUN_ID': '12', 'GITHUB_RUN_ATTEMPT': '1'}
        self.url = 'https://github.com/owner/repo/pull/3'

    def run_publish(self, replies, **overrides):
        with patch.dict(os.environ, {**self.env, **overrides}), \
                patch.object(publisher, 'command', side_effect=replies) as cmd, \
                patch.object(publisher, 'output') as out:
            publisher.publish()
            return [c.args for c in cmd.call_args_list], [c.args for c in out.call_args_list]

    def test_unchanged_needs_no_token_or_remote_write(self):
        calls, outputs = self.run_publish([''], GH_TOKEN='')
        self.assertEqual(calls, [('git', 'diff', '--cached', '--name-only')])
        self.assertEqual(outputs, [('publication', 'unchanged')])

    def test_queues_data_only_pr_without_direct_push_or_admin_bypass(self):
        calls, outputs = self.run_publish([
            'readings.json\noffice_audio.json', '', '[]', 'base', 'base\trefs/heads/main',
            '', 'head', '', self.url, '', 'OPEN',
        ])
        self.assertIn(('git', 'push', 'origin', 'HEAD:refs/heads/ora-import/daily-12-1'), calls)
        merge = next(c for c in calls if c[:3] == ('gh', 'pr', 'merge'))
        self.assertIn('--auto', merge)
        self.assertIn('--match-head-commit', merge)
        self.assertNotIn('--admin', merge)
        self.assertEqual(outputs, [('pull_request', self.url), ('publication', 'queued')])

    def test_refuses_unexpected_files_or_missing_token(self):
        with self.assertRaisesRegex(ValueError, 'Unexpected staged files'):
            self.run_publish(['app.js'])
        with self.assertRaisesRegex(ValueError, 'ORA_IMPORT_TOKEN'):
            self.run_publish(['readings.json'], GH_TOKEN='')

    def test_refuses_overlapping_pending_import(self):
        with self.assertRaisesRegex(ValueError, 'earlier daily import PR'):
            self.run_publish(['readings.json', '', '[{"headRefName":"ora-import/daily-11-1","url":"https://github.com/owner/repo/pull/2"}]'])

    def test_refuses_stale_checkout(self):
        with self.assertRaisesRegex(ValueError, 'Main advanced'):
            self.run_publish(['readings.json', '', '[]', 'base', 'new\trefs/heads/main'])


if __name__ == '__main__':
    unittest.main()
