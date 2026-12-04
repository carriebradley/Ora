import os
import tempfile
import unittest
from contextlib import chdir
from pathlib import Path
from unittest.mock import patch

from tools import publish_edmonton_import as publisher


class EdmontonPublishingTests(unittest.TestCase):
    def test_build_advance_preserves_all_other_source(self):
        app = "const APP_BUILD = 'ora-v527';\nconst other = 'ora-v527';"
        worker = "const V = 'ora-v527', DATA = 'ora-data-v1';"
        new_app, new_worker, build = publisher.next_versions(app, worker)
        self.assertEqual(build, 'ora-v528')
        self.assertEqual(new_app, app.replace('ora-v527', 'ora-v528', 1))
        self.assertEqual(new_worker, worker.replace('ora-v527', 'ora-v528', 1))

    def test_mismatched_missing_and_duplicate_versions_fail_closed(self):
        app = "const APP_BUILD = 'ora-v527';"
        for worker in ("const V = 'ora-v525';", '', "const V = 'ora-v527'; const V = 'ora-v527';"):
            with self.subTest(worker=worker), self.assertRaises(ValueError):
                publisher.next_versions(app, worker)

    def test_no_changes_require_no_credential(self):
        with patch.dict(os.environ, {'GH_TOKEN': ''}), patch.object(publisher, 'command', side_effect=['', '', '']) as cmd:
            publisher.publish('calendar')
        self.assertEqual(cmd.call_count, 3)

    def test_unexpected_changes_fail_before_publication(self):
        with patch.object(publisher, 'command', side_effect=['', 'app.js', '']) as cmd:
            with self.assertRaisesRegex(ValueError, 'Unexpected changes'):
                publisher.publish('calendar')
        self.assertEqual(cmd.call_count, 3)

    def test_prepares_pr_and_never_merges_or_pushes_main(self):
        env = {'GH_TOKEN': 'fixture', 'GITHUB_REPOSITORY': 'owner/repo',
               'GITHUB_RUN_ID': '12', 'GITHUB_RUN_ATTEMPT': '1',
               'GITHUB_STEP_SUMMARY': 'summary.md'}
        replies = ['', 'ukrainian-propers.json', '', '', '[]', 'base', 'base\trefs/heads/main',
                   '', 'app.js\nsw.js\nukrainian-propers.json', '', '', '', '',
                   'https://github.com/owner/repo/pull/3']
        with tempfile.TemporaryDirectory() as directory, chdir(directory):
            Path('app.js').write_text("const APP_BUILD = 'ora-v527';")
            Path('sw.js').write_text("const V = 'ora-v527';")
            with patch.dict(os.environ, env), patch.object(publisher, 'command', side_effect=replies) as cmd:
                publisher.publish('propers')
            self.assertIn('ora-v528', Path('app.js').read_text())
            self.assertIn('awaits review', Path('summary.md').read_text())
        calls = [call.args for call in cmd.call_args_list]
        self.assertIn(('git', 'push', 'origin', 'HEAD:refs/heads/ora-import/edmonton-propers-12-1'), calls)
        self.assertTrue(any(c[:3] == ('gh', 'pr', 'create') for c in calls))
        self.assertFalse(any(c[:3] == ('gh', 'pr', 'merge') for c in calls))


if __name__ == '__main__':
    unittest.main()
