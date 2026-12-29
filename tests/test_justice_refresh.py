"""Synthetic, offline regressions for the independent Justice archive refresh."""
import copy
import datetime
import io
import json
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch, Mock

import fetch_readings as importer

SOURCES = [('Author A', 'Work A', 'https://example.org/a'),
           ('Author B', 'Work B', 'https://example.org/b')]
TODAY = datetime.date(2026, 12, 29)
PARAGRAPH = ' '.join(['example'] * 40)
FULL = '<p>' + PARAGRAPH + '</p><p>' + PARAGRAPH + '</p>'
SHORT = '<p>' + PARAGRAPH + '</p>'


class JusticeRefreshTests(unittest.TestCase):
    def setUp(self):
        self.sources = patch.object(importer, 'JUSTICE_SOURCES', SOURCES)
        self.sources.start()
        self.addCleanup(self.sources.stop)
        items = importer.build_justice(lambda url: FULL)
        self.archive = {'_justice': {'fetched': '2026-12-22',
                                    'urls': [s[2] for s in SOURCES], 'items': items},
                        '2026-12-29': {'audio': 'fixture', 'sections': [{'text': 'fixture'}]}}
        self.before = copy.deepcopy(self.archive)

    def assert_preserved(self):
        for key in ('fetched', 'urls', 'items'):
            self.assertEqual(self.archive['_justice'][key], self.before['_justice'][key])
        self.assertEqual(self.archive['2026-12-29'], self.before['2026-12-29'])

    def test_timeout_after_success_preserves_all_saved_material(self):
        def fetch(url):
            if url == SOURCES[1][2]:
                raise TimeoutError('simulated timeout')
            return FULL
        with redirect_stdout(io.StringIO()) as log:
            importer.update_justice(self.archive, fetch, today=TODAY)
        self.assert_preserved()
        self.assertIn('warning', log.getvalue().lower())
        self.assertIn(SOURCES[1][2], log.getvalue())
        self.assertEqual(self.archive['_justice']['last_attempt'], TODAY.isoformat())

    def test_empty_response_does_not_remove_old_source(self):
        importer.update_justice(self.archive, lambda url: FULL if url == SOURCES[0][2] else '<html>Unavailable</html>', today=TODAY)
        self.assert_preserved()

    def test_nonempty_but_truncated_source_does_not_replace_archive(self):
        importer.update_justice(self.archive, lambda url: FULL if url == SOURCES[0][2] else SHORT, today=TODAY)
        self.assert_preserved()

    def test_failed_refresh_is_not_repeated_until_weekly_window(self):
        failed = Mock(side_effect=TimeoutError('simulated timeout'))
        importer.update_justice(self.archive, failed, today=TODAY)
        failed.reset_mock()
        importer.update_justice(self.archive, failed, today=TODAY + datetime.timedelta(days=1))
        failed.assert_not_called()
        importer.update_justice(self.archive, lambda url: FULL, today=TODAY + datetime.timedelta(days=7))
        self.assertEqual(self.archive['_justice']['fetched'], '2027-01-05')
        self.assertNotIn('last_attempt', self.archive['_justice'])
        self.assertEqual(self.archive['_justice']['items'], self.before['_justice']['items'])

    def test_success_replaces_corpus_only_after_every_source_is_complete(self):
        importer.update_justice(self.archive, lambda url: FULL + '<p>' + PARAGRAPH + '</p>', today=TODAY)
        self.assertEqual(self.archive['_justice']['fetched'], TODAY.isoformat())
        self.assertEqual(len(self.archive['_justice']['items']), 2)
        self.assertTrue(all(item['words'] == 120 for item in self.archive['_justice']['items']))
        self.assertEqual(self.archive['2026-12-29'], self.before['2026-12-29'])
        fetch = Mock()
        importer.update_justice(self.archive, fetch, today=TODAY)
        fetch.assert_not_called()

    def test_changed_configuration_does_not_inherit_failed_attempt_cooldown(self):
        importer.update_justice(self.archive, Mock(side_effect=TimeoutError('simulated timeout')), today=TODAY)
        with patch.object(importer, 'JUSTICE_SOURCES', SOURCES[:1]):
            fetch = Mock(return_value=FULL)
            importer.update_justice(self.archive, fetch, today=TODAY)
            fetch.assert_called_once_with(SOURCES[0][2])
        self.assertEqual(self.archive['_justice']['urls'], [SOURCES[0][2]])
        self.assertEqual(len(self.archive['_justice']['items']), 1)

    def test_initial_failure_does_not_publish_partial_corpus(self):
        archive = {}
        importer.update_justice(archive, lambda url: FULL if url == SOURCES[0][2] else '', today=TODAY)
        self.assertFalse(archive.get('_justice', {}).get('items'))
        self.assertFalse(archive.get('_justice', {}).get('fetched'))


class SavedJusticeCoverageTests(unittest.TestCase):
    def test_saved_archive_covers_every_saved_source(self):
        archive = json.loads((Path(__file__).resolve().parents[1] / 'readings.json').read_text())
        self.assertEqual(set(archive['_justice']['urls']), {item['url'] for item in archive['_justice']['items']})


if __name__ == '__main__':
    unittest.main()
