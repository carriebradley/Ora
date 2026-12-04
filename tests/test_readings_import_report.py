import contextlib
import datetime
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location(
    'report_readings_import', Path(__file__).resolve().parents[1] / 'tools' / 'report_readings_import.py')
report = importlib.util.module_from_spec(spec)
spec.loader.exec_module(report)


class ReadingsReportTests(unittest.TestCase):
    def setUp(self):
        self.date = datetime.date(2026, 12, 3)

    def test_classifies_complete_partial_reference_only_and_empty(self):
        part = lambda label, text='': {'label': label, 'cite': label, 'text': text}
        cases = [
            ([part('Reading', 'first'), part('Gospel', 'last')], 'Text available'),
            ([part('Reading', 'first'), part('Gospel')], 'Partial text'),
            ([part('Reading'), part('Gospel')], 'References only'),
            ([{}, None], 'Missing'),
        ]
        for sections, expected in cases:
            with self.subTest(expected=expected):
                self.assertEqual(report.available_content(
                    {'sections': sections, 'audio': '123'}, self.date, 'Missing'),
                    (expected, 'Available'))

    def test_christmas_requires_daytime_recording(self):
        date = datetime.date(2026, 12, 25)
        self.assertEqual(report.available_content({'audio': '123'}, date, 'Missing')[1], 'Missing')
        self.assertEqual(report.available_content(
            {'audio': '123', 'audio_suffix': 'day'}, date, 'Missing')[1], 'Available')

    def test_partial_today_warns_without_failing_successful_import(self):
        archive = {'2026-12-03': {'audio': '123', 'sections': [
            {'label': 'Reading', 'text': 'some text'},
            {'label': 'Gospel', 'cite': 'John 1'},
        ]}}
        with tempfile.TemporaryDirectory() as directory:
            old_cwd = os.getcwd()
            try:
                os.chdir(directory)
                Path('readings.json').write_text(json.dumps(archive), encoding='utf-8')
                environment = {key: 'success' for _, key in report.STEPS}
                environment.update(GITHUB_STEP_SUMMARY='summary.md', READINGS_FEED='available')
                with patch.dict(os.environ, environment), contextlib.redirect_stdout(io.StringIO()) as output:
                    self.assertEqual(report.main(self.date), 0)
                summary = Path('summary.md').read_text(encoding='utf-8')
            finally:
                os.chdir(old_cwd)
        self.assertIn('Partial text', summary)
        self.assertIn('Pending', summary)
        self.assertIn('::warning::', output.getvalue())
        self.assertIn('does not verify completeness or playback', summary)

    def test_reference_only_warning_respects_publication_mode(self):
        record = {'audio': '123', 'sections': [{'label': 'Gospel', 'cite': 'John 1'}]}
        for mode, expect_warning in [('full', True), ('references-only', False)]:
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as directory:
                old_cwd = os.getcwd()
                try:
                    os.chdir(directory)
                    archive = {self.date.isoformat(): record, '_publication_mode': mode}
                    Path('readings.json').write_text(json.dumps(archive), encoding='utf-8')
                    environment = {key: 'success' for _, key in report.STEPS}
                    environment.update(GITHUB_STEP_SUMMARY='summary.md', READINGS_FEED='available')
                    with patch.dict(os.environ, environment), contextlib.redirect_stdout(io.StringIO()) as output:
                        self.assertEqual(report.main(self.date), 0)
                    self.assertEqual('no passages in the full-text archive' in output.getvalue(), expect_warning)
                finally:
                    os.chdir(old_cwd)

    def test_failed_save_marks_local_availability_as_unpublished(self):
        archive = {'2026-12-03': {'audio': '123', 'sections': [
            {'label': 'Reading', 'text': 'fixture text'},
        ]}}
        with tempfile.TemporaryDirectory() as directory:
            old_cwd = os.getcwd()
            try:
                os.chdir(directory)
                Path('readings.json').write_text(json.dumps(archive), encoding='utf-8')
                environment = {key: 'success' for _, key in report.STEPS}
                environment.update(SAVE='failure', GITHUB_STEP_SUMMARY='summary.md',
                                   READINGS_FEED='available')
                with patch.dict(os.environ, environment), contextlib.redirect_stdout(io.StringIO()) as output:
                    self.assertEqual(report.main(self.date), 1)
                summary = Path('summary.md').read_text(encoding='utf-8')
            finally:
                os.chdir(old_cwd)
        self.assertIn('Publication not confirmed', summary)
        self.assertIn('local working files only', summary)
        self.assertIn('Text available', summary)
        self.assertNotIn('Availability describes the saved archive', summary)
        self.assertIn('::error::', output.getvalue())


if __name__ == '__main__':
    unittest.main()
