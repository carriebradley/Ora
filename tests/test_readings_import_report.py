import contextlib
import datetime
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from tools import report_readings_import as report


class ReadingsReportTests(unittest.TestCase):
    def setUp(self):
        self.date = datetime.date(2026, 12, 13)

    def run_report(self, sections, *, mode='full', verify_live=False, link='', **outcomes):
        record = {'audio': '123', 'sections': sections}
        if link:
            record['link'] = link
        archive = {self.date.isoformat(): record,
                   '_publication_mode': mode}
        with tempfile.TemporaryDirectory() as directory, contextlib.chdir(directory):
            Path('readings.json').write_text(json.dumps(archive), encoding='utf-8')
            environment = {key: 'success' for _, key in report.STEPS}
            environment.update(GITHUB_STEP_SUMMARY='summary.md', READINGS_FEED='available',
                               PUBLICATION='unchanged')
            with (patch.dict(os.environ, {**environment, **outcomes}, clear=True),
                  contextlib.redirect_stdout(io.StringIO()) as output):
                status = report.main(self.date, verify_live=verify_live)
            return status, output.getvalue(), Path('summary.md').read_text(encoding='utf-8')

    def test_dated_failure_and_gospel_only_sunday(self):
        status, log, summary = self.run_report([
            {'label': 'Gospel', 'cite': 'John 1:6-8, 19-28', 'text': 'Synthetic Gospel passage.'},
        ], DATED='failure')
        with self.subTest('dated failure'):
            self.assertEqual(status, 1)
            self.assertIn('::error::', log)
            self.assertIn('| Verified dated-page fill | failure |', summary)
        with self.subTest('incomplete Sunday'):
            self.assertIn('| 2026-12-13 | Incomplete text | Available |', summary)
            self.assertIn('Today has incomplete Mass reading text', log)

    def test_dated_http_failure_is_red_even_after_a_successful_save(self):
        status, log, summary = self.run_report(
            [], DATED='success', DATED_FETCH_FAILED_DATES='2026-12-13', PUBLICATION='merged')
        self.assertEqual(status, 1)
        self.assertIn('dated-page fetch failed:** 2026-12-13', summary)
        self.assertIn('GitHub Pages deployment is not yet verified', summary)
        self.assertIn('::error::', log)

    def test_weekday_and_sunday_with_alternatives_and_uncited_acclamation(self):
        first = {'label': 'Reading I', 'cite': 'Isaiah 48:17-19', 'text': 'Synthetic first passage.',
                 'alternatives': [{'cite': 'Isaiah 1:2', 'text': 'Synthetic alternate passage.'}]}
        psalm = {'label': 'Responsorial Psalm', 'cite': 'Psalm 5:1', 'text': 'Synthetic psalm passage.'}
        second = {'label': 'Reading II', 'cite': '1 Thessalonians 5:16-24', 'text': 'Synthetic second passage.'}
        verse = {'label': 'Alleluia', 'cite': '', 'text': 'R. Alleluia. An uncited test verse. R. Alleluia.'}
        gospel = {'label': 'Gospel', 'cite': 'Matthew 11:16-19', 'text': 'Synthetic Gospel passage.'}
        sunday_first = {**first, 'cite': 'Isaiah 61:1-2a, 10-11'}
        sunday_psalm = {**psalm, 'cite': 'Luke 1:46-48, 49-50, 53-54'}
        sunday_gospel = {**gospel, 'cite': 'John 1:6-8, 19-28'}
        cases = [
            (datetime.date(2026, 12, 11), [first, psalm, verse, gospel], 'Text available'),
            (datetime.date(2026, 12, 13), [sunday_first, sunday_psalm, second, verse, sunday_gospel], 'Text available'),
            (datetime.date(2026, 12, 13), [sunday_first, sunday_psalm, verse, sunday_gospel], 'Incomplete text'),
            (datetime.date(2026, 12, 11), [first, psalm, {**verse, 'text': 'R. Alleluia.'}, gospel],
             'Incomplete text'),
        ]
        for date, sections, expected in cases:
            self.date = date
            with self.subTest(date=date, expected=expected):
                status, _, summary = self.run_report(sections, DATED='success')
                self.assertEqual(status, 0)
                self.assertIn(f'| {date} | {expected} | Available |', summary)

    def test_complete_wrong_citations_cannot_report_text_available(self):
        citations = [('Reading I', 'Isaiah 61:1-2a, 10-11'),
                     ('Responsorial Psalm', 'Luke 1:46-48, 49-50, 53-54'),
                     ('Reading II', '1 Thessalonians 5:16-24'),
                     ('Alleluia', 'Isaiah 61:1'),
                     ('Gospel', 'Matthew 11:16-19')]
        sections = [{'label': label, 'cite': cite, 'text': 'Synthetic passage for this section.'}
                    for label, cite in citations]
        status, log, summary = self.run_report(sections, DATED='success')
        self.assertEqual(status, 1)
        self.assertIn('| 2026-12-13 | Text does not match the appointed readings | Available |', summary)
        self.assertIn('::error::2026-12-13 has text that does not match', log)
        self.assertNotIn('Text available', summary)

    def test_missing_verified_appointments_cannot_report_success(self):
        with patch.object(report, 'VERIFIED', Path('/nonexistent-ora-verified.json')):
            status, _, summary = self.run_report([])
        self.assertEqual(status, 1)
        self.assertIn('Could not load the verified reading appointments', summary)

    def test_christmas_requires_daytime_recording(self):
        date = datetime.date(2026, 12, 25)
        self.assertEqual(report.available_content({'audio': '123'}, date, 'Missing')[1], 'Missing')
        self.assertEqual(report.available_content(
            {'audio': '123', 'audio_suffix': 'day'}, date, 'Missing')[1], 'Available')

    def test_partial_today_warns_without_failing_successful_import(self):
        status, log, summary = self.run_report([
            {'label': 'Reading', 'cite': 'Isaiah 61:1-2a, 10-11', 'text': 'Synthetic first passage.'},
            {'label': 'Gospel', 'cite': 'John 1:6-8, 19-28'},
        ])
        self.assertEqual(status, 0)
        self.assertIn('Incomplete text', summary)
        self.assertIn('Pending', summary)
        self.assertIn('::warning::Today has incomplete Mass reading text', log)

    def test_reference_only_warning_respects_publication_mode(self):
        sections = [{'label': 'Gospel', 'cite': 'John 1'}]
        for mode, expect_warning in [('full', True), ('references-only', False)]:
            with self.subTest(mode=mode):
                status, log, summary = self.run_report(
                    sections, mode=mode, DATED='success' if expect_warning else 'skipped')
                self.assertEqual(status, 0)
                self.assertIn('| 2026-12-13 | References only | Available |', summary)
                self.assertEqual('no passages in the full-text archive' in log, expect_warning)
                self.assertIn('The report does not check the live app or podcast playback.', summary)

    def test_failed_save_marks_local_availability_as_unpublished(self):
        self.date = datetime.date(2026, 12, 3)
        status, log, summary = self.run_report([
            {'label': 'Reading', 'cite': 'Isaiah 1:1', 'text': 'Synthetic passage.'},
        ], SAVE='failure')
        self.assertEqual(status, 1)
        self.assertIn('Publication not confirmed', summary)
        self.assertIn('local working files only', summary)
        self.assertIn('Text present (completeness unverified)', summary)
        self.assertNotIn('Availability describes the saved archive', summary)
        self.assertIn('::error::', log)

    def test_missing_sections_and_citations_are_missing(self):
        self.assertEqual(report.available_content(
            {'sections': [{}, None]}, self.date, 'Missing'), ('Missing', 'Missing'))


    def test_independent_publication_states(self):
        date = self.date
        iso = date.isoformat()
        record = {'title': 'Third Sunday of Advent', 'link': 'https://bible.usccb.org/bible/readings/121326.cfm',
                  'audio': '123', 'sections': [
                      {'label': label, 'cite': cite, 'text': 'Synthetic passage for the ' + label}
                      for label, cite in [('Reading I', 'Isaiah 61:1-2a, 10-11'),
                                          ('Responsorial Psalm', 'Luke 1:46-48, 49-50, 53-54'),
                                          ('Reading II', '1 Thessalonians 5:16-24'),
                                          ('Alleluia', 'Isaiah 61:1'),
                                          ('Gospel', 'John 1:6-8, 19-28')]]}
        # The real validator is tested separately. Isolate its result here so that
        # publication comparisons have no dependency on synthetic verse formatting.
        archive = {iso: record}
        audio_changed = {iso: {**record, 'audio': '999'}}
        changed = {iso: {**record, 'sections': [{**record['sections'][0], 'text': 'Different synthetic text.'}]}}
        with (patch.object(report.VALIDATOR, 'expectation_for') as expectation,
              patch.object(report.VALIDATOR, 'validate_record', return_value=[]),
              patch.object(report, 'available_content', return_value=('Text available', 'Available'))):
            expectation.return_value.supported = True
            def state(repository, live, publication='merged', baseline=None):
                return report.publication_state(
                    date, archive, repository, live, {}, {}, publication, baseline=baseline)
            self.assertEqual(state(archive, archive), 'Live text verified; change not attributed')
            self.assertEqual(state(archive, archive, baseline={}), 'Published and independently verified on live Pages')
            self.assertEqual(state(archive, archive, baseline=archive), 'Already live and unchanged')
            self.assertEqual(state(archive, archive, baseline=changed), 'Published and independently verified on live Pages')
            self.assertEqual(state(archive, archive, 'unchanged'), 'Already live and unchanged')
            self.assertEqual(state(archive, audio_changed, baseline=audio_changed), 'Already live and unchanged')
            self.assertEqual(state(archive, archive, baseline={**archive, '2026-12-14': {}}),
                             'Already live and unchanged')
            self.assertEqual(state(archive, archive, baseline={iso: {**record, 'title': 'Earlier label'}}),
                             'Already live and unchanged')
            self.assertEqual(state(archive, changed), 'Repository updated but deployment pending')
            self.assertEqual(state(changed, archive), 'Repository update pending or candidate superseded')
            self.assertEqual(state(archive, None), 'Fetch or publication failed')
            self.assertEqual(state(archive, archive, 'queued'), 'Live text verified; save outcome unconfirmed')

    def test_import_baseline_distinguishes_missing_from_known_empty(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'baseline.json'
            with patch.dict(os.environ, {'ORA_READINGS_BASELINE': str(path)}):
                self.assertIsNone(report.import_baseline())
                for invalid in ('{', '[]'):
                    path.write_text(invalid, encoding='utf-8')
                    self.assertIsNone(report.import_baseline())
                path.write_text('{}', encoding='utf-8')
                self.assertEqual(report.import_baseline(), {})

    def test_fingerprints_keep_audio_and_text_independent(self):
        record = {'audio': '123', 'sections': [{'text': 'First'}]}
        first = report.fingerprints(record)
        text_update = report.fingerprints({**record, 'sections': [{'text': 'Second'}]})
        audio_update = report.fingerprints({**record, 'audio': '456'})
        self.assertNotEqual(first[0], text_update[0])
        self.assertEqual(first[1], text_update[1])
        self.assertEqual(first[0], audio_update[0])
        self.assertNotEqual(first[1], audio_update[1])

    def test_failed_rss_with_no_verified_live_text_is_red(self):
        with patch.object(report, 'archive_snapshot', return_value=({}, 'HTTP 200', 'test time')):
            status, _, summary = self.run_report([], verify_live=True, READINGS_FEED='fallback')
        self.assertEqual(status, 1)
        self.assertIn('Used saved readings', summary)

    def test_todays_live_text_is_not_blocked_by_audio_or_tomorrow(self):
        date = datetime.date(2026, 12, 13)
        iso = date.isoformat()
        section = {'label': 'Gospel', 'cite': 'John 1:6-8, 19-28', 'text': 'Synthetic complete text.'}
        candidate = {iso: {'audio': '123', 'sections': [section]}}
        deployed = {iso: {'sections': [section]}}
        with (patch.object(report.VALIDATOR, 'expectation_for') as expectation,
              patch.object(report.VALIDATOR, 'validate_record', return_value=[]),
              patch.object(report, 'archive_snapshot',
                           side_effect=[(candidate, 'HTTP 200', 'test time'),
                                        (deployed, 'HTTP 200', 'test time')])):
            expectation.return_value.supported = True
            lines, failed = report.live_publication_report(date, candidate, {}, {}, 'unchanged')
        self.assertFalse(failed)
        self.assertIn('| 2026-12-13 | Already live and unchanged | Pending |', '\n'.join(lines))
        self.assertIn('| 2026-12-14 | Text unavailable; source completeness unverified |', '\n'.join(lines))


    def test_live_report_distinguishes_backup_failure_from_stale_pages(self):
        iso = self.date.isoformat()
        link = 'https://bible.usccb.org/bible/readings/121326.cfm'
        sections = [
            {'label': 'Reading I', 'cite': 'Isaiah 61:1-2a, 10-11', 'text': 'Synthetic first reading.'},
            {'label': 'Responsorial Psalm', 'cite': 'Luke 1:46-48, 49-50, 53-54', 'text': 'Synthetic psalm.'},
            {'label': 'Reading II', 'cite': '1 Thessalonians 5:16-24', 'text': 'Synthetic second reading.'},
            {'label': 'Alleluia', 'cite': 'Isaiah 61:1', 'text': 'Alleluia. A synthetic verse. Alleluia.'},
            {'label': 'Gospel', 'cite': 'John 1:6-8, 19-28', 'text': 'Synthetic Gospel.'},
        ]
        repo = {iso: {'audio': '123', 'link': link, 'sections': sections}}
        for live, expected_status, expected_label in [
            (repo, 0, 'Already live and unchanged'),
            ({iso: {'audio': '123', 'link': link, 'sections': []}},
             1, 'Repository updated but deployment pending'),
        ]:
            with self.subTest(expected_label=expected_label), patch.object(
                    report, 'archive_snapshot',
                    side_effect=[(repo, 'HTTP 200', 'test time'), (live, 'HTTP 200', 'test time')]):
                status, _, summary = self.run_report(
                    sections, verify_live=True, link=link, DATED='success',
                    DATED_FETCH_FAILED_DATES='2026-12-14')
                self.assertEqual(status, expected_status)
                self.assertIn('dated-page fetch failed:** 2026-12-14', summary)
                self.assertIn(f'| {iso} | {expected_label} |', summary)


    def test_merged_readings_wait_briefly_for_pages_and_do_not_mask_stale_text(self):
        iso = self.date.isoformat()
        link = 'https://bible.usccb.org/bible/readings/121326.cfm'
        sections = [
            {'label': label, 'cite': cite, 'text': text}
            for label, cite, text in [
                ('Reading I', 'Isaiah 61:1-2a, 10-11', 'Synthetic first reading.'),
                ('Responsorial Psalm', 'Luke 1:46-48, 49-50, 53-54', 'Synthetic psalm.'),
                ('Reading II', '1 Thessalonians 5:16-24', 'Synthetic second reading.'),
                ('Alleluia', 'Isaiah 61:1', 'Alleluia. A synthetic verse. Alleluia.'),
                ('Gospel', 'John 1:6-8, 19-28', 'Synthetic Gospel.'),
            ]
        ]
        target = {iso: {'audio': '123', 'link': link, 'sections': sections}}
        stale = {iso: {'audio': '123', 'link': link, 'sections': []}}
        for publication, snapshots, expected, delays in [
            ('merged', [target, stale, stale, stale, target], 0, [10, 20, 25]),
            ('merged', [target, target], 0, []),
            ('merged', [target, stale, stale, stale, stale], 1, [10, 20, 25]),
            ('unchanged', [target, stale], 1, []),
            ('merged', [target, None], 1, []),
            ('merged', [stale, stale, target, target], 0, [10]),
        ]:
            replies = [(x, 'HTTP 200' if x is not None else 'HTTP 403', 'test time') for x in snapshots]
            with (self.subTest(publication=publication, expected=expected, pages=snapshots[-1]),
                  patch('time.sleep') as pause,
                  patch.object(report, 'import_baseline', return_value=stale),
                  patch.object(report, 'archive_snapshot', side_effect=replies) as snapshot):
                status, log, summary = self.run_report(
                    sections, link=link, verify_live=True, PUBLICATION=publication, DATED='success')
                self.assertEqual(status, expected)
                self.assertEqual([c.args[0] for c in pause.call_args_list], delays)
                self.assertEqual(snapshot.call_count, len(replies))
                self.assertEqual('Published and independently verified on live Pages' in summary, expected == 0)
                diagnostic_lines = [line.removeprefix('Live publication diagnostic: ')
                                    for line in log.splitlines() if line.startswith('Live publication diagnostic: ')]
                if expected:
                    self.assertIn('Live readings verification did not pass', log)
                    self.assertNotIn('import or save steps failed', log)
                    self.assertEqual(len(diagnostic_lines), 1)
                    diagnostic = json.loads(diagnostic_lines[0])
                    self.assertEqual(diagnostic['rechecks'], len(delays))
                    self.assertEqual(diagnostic['pages_status'], replies[-1][1])
                    self.assertEqual(diagnostic['pages_text_sha256'],
                                     report.fingerprints((snapshots[-1] or {}).get(iso))[0])
                else:
                    self.assertEqual(diagnostic_lines, [])



    def test_failed_live_verification_logs_final_states_without_text_or_extra_requests(self):
        iso = self.date.isoformat()
        link = 'https://bible.usccb.org/bible/readings/121326.cfm'
        sections = [{'label': label, 'cite': cite, 'text': 'Sensitive synthetic passage '+str(i)}
                    for i, (label, cite) in enumerate([
                        ('Reading I', 'Isaiah 61:1-2a, 10-11'),
                        ('Responsorial Psalm', 'Luke 1:46-48, 49-50, 53-54'),
                        ('Reading II', '1 Thessalonians 5:16-24'),
                        ('Alleluia', 'Isaiah 61:1'),
                        ('Gospel', 'John 1:6-8, 19-28')])]
        target = {iso: {'audio': '123', 'link': link, 'sections': sections}}
        stale = {iso: {'audio': '123', 'link': link, 'sections': []}}
        cases = [
            (target, None, 'HTTP 200', 'HTTP 403', 'Fetch or publication failed'),
            (None, target, 'Fetch failed (TimeoutError)', 'HTTP 200', 'Fetch or publication failed'),
            (target, stale, 'HTTP 200', 'HTTP 200', report.PAGES_PENDING),
            (stale, stale, 'HTTP 200', 'HTTP 200', report.REPO_PENDING),
            (target, target, 'HTTP 200', 'HTTP 200', None),
        ]
        prefix = 'Live publication diagnostic: '
        for repo, pages, repo_status, pages_status, reason in cases:
            with (self.subTest(reason=reason, repo_status=repo_status, pages_status=pages_status),
                  patch.object(report, 'archive_snapshot', side_effect=[
                      (repo, repo_status, 'repo observation'),
                      (pages, pages_status, 'pages observation')]) as snapshot,
                  patch('time.sleep') as pause):
                status, log, summary = self.run_report(sections, link=link, verify_live=True, DATED='success')
                self.assertEqual(status, int(reason is not None))
                self.assertEqual(snapshot.call_count, 2)
                pause.assert_not_called()
                diagnostics = [line[len(prefix):] for line in log.splitlines() if line.startswith(prefix)]
                self.assertNotIn('Sensitive synthetic passage', log)
                if reason is None:
                    self.assertEqual(diagnostics, [])
                    continue
                self.assertEqual(len(diagnostics), 1)
                self.assertEqual(json.loads(diagnostics[0]), {
                    'date': iso, 'state': reason, 'repository_status': repo_status,
                    'repository_observed': 'repo observation', 'pages_status': pages_status,
                    'pages_observed': 'pages observation', 'rechecks': 0,
                    'candidate_text_sha256': report.fingerprints(target[iso])[0],
                    'repository_text_sha256': report.fingerprints((repo or {}).get(iso))[0],
                    'pages_text_sha256': report.fingerprints((pages or {}).get(iso))[0]})
                self.assertIn(reason, summary)


class TransientPublicationFetchTests(unittest.TestCase):
    def setUp(self):
        self.today = datetime.date(2026, 12, 13)
        self.record = {self.today.isoformat(): {'audio': '123', 'sections': [
            {'label': 'Gospel', 'cite': 'John 1:1', 'text': 'Synthetic passage.'}]}}
        self.good = (self.record, 'HTTP 200', 'later')
        self.unavailable = (None, 'HTTP 503', 'first')

    def check(self, snapshots, publication='unchanged'):
        with (patch.object(report.VALIDATOR, 'expectation_for') as expected,
              patch.object(report.VALIDATOR, 'validate_record', return_value=[]),
              patch.object(report, 'available_content', return_value=('Text available', 'Available')),
              patch.object(report, 'archive_snapshot', side_effect=snapshots) as fetch,
              patch.object(report.time, 'sleep') as sleep,
              contextlib.redirect_stdout(io.StringIO()) as output):
            expected.return_value.supported = True
            lines, failed = report.live_publication_report(
                self.today, self.record, {}, {}, publication, baseline=self.record)
        return '\n'.join(lines), failed, fetch, sleep, output.getvalue()

    def test_repository_503_recovers_with_independent_evidence(self):
        summary, failed, fetch, sleep, output = self.check(
            [self.unavailable, self.good, self.good])
        self.assertFalse(failed)
        self.assertEqual([c.args[0] for c in fetch.call_args_list],
                         [report.REPO_ARCHIVE, report.REPO_ARCHIVE, report.LIVE_ARCHIVE])
        self.assertEqual(sleep.call_count, 1)
        self.assertIn('HTTP 503', summary)
        self.assertIn('HTTP 200', summary)
        self.assertIn('::warning::', output)
        self.assertIn('Already live and unchanged', summary)

    def test_pages_503_recovers_with_independent_evidence(self):
        summary, failed, fetch, sleep, output = self.check(
            [self.good, self.unavailable, self.good])
        self.assertFalse(failed)
        self.assertEqual([c.args[0] for c in fetch.call_args_list],
                         [report.REPO_ARCHIVE, report.LIVE_ARCHIVE, report.LIVE_ARCHIVE])
        self.assertEqual(sleep.call_count, 1)
        self.assertIn('HTTP 503', summary)
        self.assertIn('::warning::', output)

    def test_persistent_503_is_red_and_bounded(self):
        summary, failed, fetch, sleep, output = self.check(
            [self.unavailable, self.unavailable, self.good])
        self.assertTrue(failed)
        self.assertEqual(fetch.call_count, 3)
        self.assertEqual(sleep.call_count, 1)
        self.assertIn('Fetch or publication failed', summary)
        self.assertIn('HTTP 503', output)

    def test_403_is_not_retried(self):
        summary, failed, fetch, sleep, _ = self.check(
            [(None, 'HTTP 403', 'first'), self.good])
        self.assertTrue(failed)
        self.assertEqual(fetch.call_count, 2)
        sleep.assert_not_called()
        self.assertIn('HTTP 403', summary)

    def test_recovered_fetch_does_not_hide_stale_pages(self):
        stale = ({}, 'HTTP 200', 'later')
        summary, failed, fetch, sleep, _ = self.check(
            [self.unavailable, self.good, stale])
        self.assertTrue(failed)
        self.assertEqual(fetch.call_count, 3)
        self.assertIn(report.PAGES_PENDING, summary)

    def test_retry_budget_survives_post_merge_rechecks(self):
        stale = ({}, 'HTTP 200', 'later')
        summary, failed, fetch, sleep, output = self.check(
            [self.good, self.unavailable, stale, self.unavailable], 'merged')
        self.assertTrue(failed)
        self.assertEqual(fetch.call_count, 4)
        self.assertEqual(sleep.call_count, 2)
        self.assertEqual(output.count('::warning::Publication archive'), 1)
        self.assertIn('Fetch or publication failed', summary)


if __name__ == '__main__':
    unittest.main()
