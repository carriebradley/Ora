import datetime
import io
import json
import tempfile
import unittest
from contextlib import chdir, redirect_stdout
from pathlib import Path
from unittest.mock import patch
from zoneinfo import ZoneInfo

from fetch_readings import FEED, MONTHS, PODCAST, add_audio, main, parse, track_id, write_archive, preserve_matching_reading_text
from tools.report_readings_import import main as report_import

class DailyReadingsAudioTests(unittest.TestCase):
    def test_pentecost_day_wins_over_vigil_and_bare_feed_entries(self):
        def item(page, first, gospel):
            return f"""<item><link>https://bible.usccb.org/bible/readings/{page}.cfm</link>
            <description><![CDATA[<h4>Reading I <a>{first}</a></h4>Fixture reading.
            <h4>Gospel <a>{gospel}</a></h4>Fixture Gospel.]]></description></item>"""

        def feed(*items):
            return parse(('<rss><channel>' + ''.join(items) + '</channel></rss>').encode())[0]

        vigil = [item('051627' + suffix, 'Genesis 11:1-9', 'John 7:37-39')
                 for suffix in ('', '-Vigil', '-Extended')]
        self.assertNotIn('2027-05-16', feed(*vigil))
        for gospel in ('John 20:19-23', 'Jn 15:26-27; 16:12-15'):
            day = item('051627-Day', 'Acts 2:1-11', gospel)
            bare_day = item('051627', 'Acts 2:1-11', gospel)
            saturday = item('051527', 'Acts 28:16-20, 30-31', 'John 21:20-25')
            records = feed(*vigil, day, *vigil, bare_day, saturday)
            self.assertTrue(records['2027-05-16']['link'].endswith('051627-Day.cfm'))
            self.assertEqual(records['2027-05-16']['sections'][0]['cite'], 'Acts 2:1-11')
            self.assertEqual(records['2027-05-15']['sections'][-1]['cite'], 'John 21:20-25')
            self.assertIn('2027-05-16', feed(*vigil, bare_day))
        self.assertNotIn('2027-05-16', feed(item('051627-Day', 'Acts 2:1-11', 'John 7:37-39')))

    def test_archive_replaces_existing_json(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory, 'readings.json')
            archive.write_text('{"old":true}', encoding='utf-8')
            write_archive(archive, {'new': 'café'})
            self.assertEqual(json.loads(archive.read_text(encoding='utf-8')), {'new': 'café'})
            self.assertEqual(list(Path(directory).iterdir()), [archive])

    def test_archive_survives_failed_serialization(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory, 'readings.json')
            original = b'{"saved":true}'
            archive.write_bytes(original)
            with self.assertRaises(TypeError):
                write_archive(archive, {'a': 'partially written', 'z': object()})
            self.assertEqual(archive.read_bytes(), original)
            self.assertEqual(list(Path(directory).iterdir()), [archive])

    def test_archive_survives_failed_replace(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory, 'readings.json')
            original = b'{"saved":true}'
            archive.write_bytes(original)
            with patch('os.replace', side_effect=OSError('simulated replace failure')):
                with self.assertRaises(OSError):
                    write_archive(archive, {'new': True})
            self.assertEqual(archive.read_bytes(), original)
            self.assertEqual(list(Path(directory).iterdir()), [archive])

    def test_track_id_escaped(self):
        for url in [
            'https://api.soundcloud.com/tracks/2418304374',
            'https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F2418304374',
            'https%253A%252F%252Fapi.soundcloud.com%252Ftracks%252F2418304374',
        ]:
            self.assertEqual(track_id(url), '2418304374')

    def test_missing_audio_retries_and_preserves_existing(self):
        days = {'2026-11-23': {'audio': '123'}, '2026-11-24': {}}
        def unavailable(url):
            raise OSError('temporary failure')
        self.assertEqual(add_audio(days, unavailable), ['2026-11-24'])
        self.assertEqual(days['2026-11-23']['audio'], '123')
        def recovered(url):
            if url == PODCAST:
                return ''
            self.assertTrue(url.endswith('november-24-2026'))
            return 'https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F2418304374'
        self.assertEqual(add_audio(days, recovered), [])
        self.assertEqual(days['2026-11-24']['audio'], '2418304374')

    def test_near_term_podcast_can_arrive_before_its_readings(self):
        today = datetime.date(2026, 11, 27)
        days = {'2026-11-27': {'audio': '123', 'sections': [{'cite': 'Existing reading'}]}}
        requested = []

        def fetch(url):
            if url == PODCAST:
                return ''
            requested.append(url.rsplit('/', 1)[-1])
            if url.endswith('november-28-2026'):
                return ''
            return 'https://api.soundcloud.com/tracks/456'

        self.assertEqual(add_audio(days, fetch, preview_from=today), [])
        self.assertEqual(requested, [
            'daily-mass-reading-podcast-november-28-2026',
            'daily-mass-reading-podcast-november-29-2026',
        ])
        self.assertNotIn('2026-11-28', days)
        self.assertEqual(days[today.isoformat()]['sections'], [{'cite': 'Existing reading'}])
        self.assertEqual(days['2026-11-29'], {
            'link': 'https://bible.usccb.org/bible/readings/112926.cfm',
            'sections': [],
            'audio': '456',
        })

    def test_import_keeps_saved_readings_and_adds_audio_during_a_readings_feed_outage(self):
        today = datetime.datetime.now(ZoneInfo('America/New_York')).date()
        date = today.isoformat()
        suffix = '-day' if (today.month, today.day) == (12, 25) else ''
        slug = f'daily-mass-reading-podcast-{MONTHS[today.month - 1]}-{today.day}-{today.year}{suffix}'
        saved = {'sections': [{'label': 'Gospel', 'cite': 'John 1:1', 'text': 'Test fixture'}]}

        link = f'https://bible.usccb.org/bible/readings/{today:%m%d%y}.cfm'
        empty_item = f'<rss><channel><item><link>{link}</link></item></channel></rss>'.encode()
        for failure in (TimeoutError('test timeout'), b'<html>Unavailable</html>', empty_item):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as directory:
                archive = Path(directory, 'readings.json')
                outputs = Path(directory, 'outputs')
                archive.write_text(json.dumps({date: saved, '_copyright': 'Test source credit'}))

                def open_url(request, timeout):
                    url = request.full_url
                    if url == FEED:
                        if isinstance(failure, Exception):
                            raise failure
                        return io.BytesIO(failure)
                    if url == f'{PODCAST}/{slug}':
                        return io.BytesIO(b'https://api.soundcloud.com/tracks/456')
                    return io.BytesIO(b'')

                with (
                    patch('sys.argv', ['fetch_readings.py', '--out', str(archive), '--no-justice']),
                    patch('fetch_readings.urllib.request.urlopen', side_effect=open_url),
                    patch.dict('os.environ', {'ORA_READINGS_PUBLICATION_MODE': 'full', 'GITHUB_OUTPUT': str(outputs)}),
                ):
                    main()

                updated = json.loads(archive.read_text())
                self.assertEqual(updated[date]['sections'], saved['sections'])
                self.assertEqual(updated[date]['audio'], '456')
                self.assertEqual(updated['_copyright'], 'Test source credit')
                self.assertEqual(outputs.read_text(), 'readings_feed=fallback\n')

    def test_import_reports_a_feed_with_usable_readings(self):
        xml = b'''<rss><channel><item>
          <link>https://bible.usccb.org/bible/readings/010127.cfm</link>
          <description><![CDATA[
            <h4>Reading 1 <a>Numbers 6:22-27</a></h4><p>Reading fixture.</p>
            <h4>Responsorial Psalm <a>Psalm 67:2-3, 5, 6, 8</a></h4><p>Psalm fixture.</p>
            <h4>Reading 2 <a>Galatians 4:4-7</a></h4><p>Second reading fixture.</p>
            <h4>Alleluia</h4><p>R. Alleluia. Acclamation fixture.</p>
            <h4>Gospel <a>Luke 2:16-21</a></h4><p>Gospel fixture.</p>
          ]]></description>
        </item></channel></rss>'''
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory, 'readings.json')
            outputs = Path(directory, 'outputs')
            with (
                patch('sys.argv', ['fetch_readings.py', '--out', str(archive), '--no-justice', '--no-audio']),
                patch('fetch_readings.urllib.request.urlopen', return_value=io.BytesIO(xml)),
                patch.dict('os.environ', {'ORA_READINGS_PUBLICATION_MODE': 'full', 'GITHUB_OUTPUT': str(outputs)}),
            ):
                main()
            self.assertEqual(outputs.read_text(), 'readings_feed=available\n')
            self.assertEqual(json.loads(archive.read_text())['2027-01-01']['sections'][0]['text'], 'Reading fixture.')

    def test_christmas_replaces_legacy_track_with_the_daytime_recording(self):
        date = '2026-12-25'
        base = f'{PODCAST}/daily-mass-reading-podcast-december-25-2026'
        days = {date: {'audio': '111'}}
        attempts = []

        def fetch(url):
            if url == PODCAST:
                return f'<a href="{base}-night">Night</a><a href="{base}-day">Day</a>'
            attempts.append(url)
            self.assertEqual(url, f'{base}-day')
            return 'https://api.soundcloud.com/tracks/333'

        self.assertEqual(add_audio(days, fetch), [])
        self.assertEqual(days[date], {'audio': '333', 'audio_suffix': 'day'})
        self.assertEqual(add_audio(days, fetch), [])
        self.assertEqual(attempts, [f'{base}-day'])

        days[date] = {}

        def missing_day(url):
            if url == PODCAST:
                return f'<a href="{base}-night">Night</a>'
            self.assertEqual(url, f'{base}-day')
            return ''

        self.assertEqual(add_audio(days, missing_day), [date])
        self.assertEqual(days[date], {})

    def test_christmas_feed_keeps_only_the_daytime_reading_set(self):
        def item(suffix, first, gospel):
            return f'''<item><title>Fixture Christmas Mass</title>
                <link>https://bible.usccb.org/bible/readings/122526{suffix}.cfm</link>
                <description><![CDATA[<h4>Reading I <a>{first}</a></h4><p>First reading fixture.</p>
                <h4>Gospel <a>{gospel}</a></h4><p>Gospel fixture.</p>]]></description></item>'''

        day = item('-Day', 'Isaiah 52:7-10', 'John 1:1-18')
        night = item('-Night', 'Isaiah 9:1-6', 'Luke 2:1-14')
        generic_wrong_mass = item('', 'Isaiah 9:1-6', 'Luke 2:1-14')
        generic_day = item('', 'Isaiah 52:7–10', 'John 1:1-5, 9-14')
        for xml in (day + night + generic_wrong_mass, generic_wrong_mass + generic_day):
            with self.subTest(xml=xml):
                records, _ = parse(f'<rss><channel>{xml}</channel></rss>'.encode())
                record = records['2026-12-25']
                self.assertTrue(record['sections'][0]['cite'].startswith('Isaiah 52'))
                self.assertTrue(record['sections'][-1]['cite'].startswith('John 1'))
        records, _ = parse(f'<rss><channel>{night}{generic_wrong_mass}</channel></rss>'.encode())
        self.assertNotIn('2026-12-25', records)

    def test_an_indexed_alternate_keeps_its_suffix_with_its_track(self):
        date = '2026-11-26'
        base = f'{PODCAST}/daily-mass-reading-podcast-november-26-2026'
        days = {date: {}}
        urls = {
            PODCAST: f'<a href="{base}-weekday">Weekday</a>',
            base: '',
            f'{base}-weekday': 'https://api.soundcloud.com/tracks/456',
        }
        self.assertEqual(add_audio(days, urls.__getitem__), [])
        self.assertEqual(days[date], {'audio': '456', 'audio_suffix': 'weekday'})

        days[date] = {}
        urls[PODCAST] = f'<a href="{base}-thanksgiving">Thanksgiving</a>'
        urls[f'{base}-thanksgiving'] = 'https://api.soundcloud.com/tracks/789'
        self.assertEqual(add_audio(days, urls.__getitem__), [date])
        self.assertEqual(days[date], {})


    def test_preserves_text_only_for_identical_ordered_readings_and_source(self):
        previous = {'link': 'https://example.test/day', 'sections': [
            {'label': 'Reading 1', 'cite': 'Isaiah 1', 'text': 'First'},
            {'label': 'Gospel', 'cite': 'John 1', 'text': 'Gospel'},
        ]}
        def incoming():
            return {'link': previous['link'], 'sections': [
                {'label': 'Reading 1', 'cite': 'Isaiah 1', 'text': 'Updated first'},
                {'label': 'Gospel', 'cite': 'John 1', 'text': ''},
            ]}
        previous['sections'].insert(1, {'label': 'Alleluia', 'cite': '', 'text': 'Acclamation'})
        def with_acclamation():
            value = incoming()
            value['sections'].insert(1, {'label': 'Alleluia', 'cite': '', 'text': ''})
            return value
        candidate = with_acclamation()
        preserve_matching_reading_text(previous, candidate)
        self.assertEqual(candidate['sections'][1]['text'], '')
        self.assertEqual(candidate['sections'][2]['text'], 'Gospel')
        previous['sections'].pop(1)
        matching = incoming()
        preserve_matching_reading_text(previous, matching)
        self.assertEqual([s['text'] for s in matching['sections']], ['Updated first', 'Gospel'])
        for change in ('citation', 'link', 'order', 'count'):
            candidate = incoming()
            if change == 'citation':
                candidate['sections'][1]['cite'] = 'John 2'
            elif change == 'link':
                candidate['link'] = 'https://example.test/other'
            elif change == 'order':
                candidate['sections'].reverse()
            else:
                candidate['sections'].pop(0)
            preserve_matching_reading_text(previous, candidate)
            self.assertTrue(any(not s['text'] for s in candidate['sections']), change)

    def test_import_keeps_matching_saved_text_when_feed_omits_it(self):
        xml = b'''<rss><channel><item><link>https://example.test/010127.cfm</link>
          <description><![CDATA[<h4>Gospel <a>John 1:1</a></h4>]]></description>
          </item></channel></rss>'''
        saved = {'2027-01-01': {'link': 'https://example.test/010127.cfm',
                  'sections': [{'label': 'Gospel', 'cite': 'John 1:1', 'text': 'Saved text'}], 'audio': '123'}}
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory, 'readings.json')
            feed = Path(directory, 'feed.xml')
            archive.write_text(json.dumps(saved))
            feed.write_bytes(xml)
            with patch('sys.argv', ['fetch_readings.py', '--file', str(feed), '--out', str(archive),
                                    '--no-audio', '--no-justice']), patch.dict('os.environ', {'ORA_READINGS_PUBLICATION_MODE': 'full'}):
                main()
            record = json.loads(archive.read_text())['2027-01-01']
            self.assertEqual(record['sections'][0]['text'], 'Saved text')
            self.assertEqual(record['audio'], '123')


    def test_feed_skips_invalid_dates_without_losing_valid_readings(self):
        def item(date):
            return f"""<item><link>https://example.test/{date}.cfm</link>
                <description><![CDATA[<h4>Gospel <a>John 1:1</a></h4><p>Test text.</p>]]></description>
                </item>"""
        xml = f"<rss><channel>{item('023127')}{item('010127')}</channel></rss>".encode()
        records, _ = parse(xml)
        self.assertEqual(list(records), ['2027-01-01'])


class DailyImportReportTests(unittest.TestCase):
    def report(self, archive, **outcomes):
        with tempfile.TemporaryDirectory() as directory, chdir(directory):
            Path('readings.json').write_text(archive, encoding='utf-8')
            env = dict.fromkeys(('MASS', 'OFFICE', 'ANGELUS', 'SAVE'), 'success')
            env.update(GITHUB_STEP_SUMMARY='report.md', READINGS_FEED='available')
            with patch.dict('os.environ', {**env, **outcomes}), redirect_stdout(io.StringIO()) as log:
                status = report_import(datetime.date(2026, 12, 24))
            return status, log.getvalue(), Path('report.md').read_text(encoding='utf-8')

    def test_reports_text_references_and_christmas_daytime_podcast(self):
        records = {
            '2026-12-24': {'sections': [
                {'label': 'Reading I', 'cite': '2 Samuel 7:1-5, 8b-12, 14a, 16', 'text': 'Synthetic first passage.'},
                {'label': 'Psalm', 'cite': 'Psalm 89:2-3, 4-5, 27 and 29', 'text': 'Synthetic psalm passage.'},
                {'label': 'Alleluia', 'cite': '', 'text': 'R. Alleluia. An uncited test verse. R. Alleluia.'},
                {'label': 'Gospel', 'cite': 'Luke 1:67-79', 'text': 'Synthetic Gospel passage.'},
            ], 'audio': '123'},
            '2026-12-25': {'sections': [{'cite': 'Test 1:1'}], 'audio': '234', 'audio_suffix': 'night'},
        }
        status, log, report = self.report(json.dumps(records))
        self.assertEqual((status, log), (0, ''))
        self.assertIn('| 2026-12-24 | Text available | Available |', report)
        self.assertIn('| 2026-12-25 | References only | Pending |', report)
        self.assertIn('| 2026-12-26 | Pending | Pending |', report)

        records['2026-12-25']['audio_suffix'] = 'day'
        _, _, report = self.report(json.dumps(records))
        self.assertIn('| 2026-12-25 | References only | Available |', report)

    def test_reports_fallback_and_missing_today_as_warnings(self):
        status, log, report = self.report('{}', READINGS_FEED='fallback')
        self.assertEqual(status, 0)
        self.assertIn('::warning::The USCCB readings feed was unavailable.', log)
        self.assertIn('::warning::Today is missing Mass readings or the podcast ID.', log)
        self.assertIn('**USCCB feed** · Used saved readings', report)
        self.assertIn('| 2026-12-24 | Missing | Missing |', report)

    def test_reports_failed_steps_and_unreadable_archives(self):
        for archive, outcomes in [('{}', {'OFFICE': 'failure', 'SAVE': 'skipped'}), ('[]', {})]:
            with self.subTest(archive=archive, outcomes=outcomes):
                status, log, report = self.report(archive, **outcomes)
                self.assertEqual(status, 1)
                self.assertIn('::error::An import, save or archive validation check failed.', log)
                if outcomes:
                    self.assertIn('| Divine Office audio | failure |', report)
                    self.assertIn('| Save updates | skipped |', report)
                else:
                    self.assertIn('::error::Unable to read the saved readings archive.', log)



class ReadingAlternativeTests(unittest.TestCase):
    def test_exact_rss_match_keeps_saved_alternative_without_replacing_default(self):
        source = 'https://bible.usccb.org/bible/readings/012527.cfm'
        alt = {'cite': 'Acts 9:1-22', 'text': 'Synthetic alternate passage'}
        saved = {'link': source, 'sections': [
            {'label': 'Reading 1', 'cite': 'Acts 22:3-16', 'text': 'Old', 'alternatives': [alt]},
        ]}
        incoming = {'link': source, 'sections': [
            {'label': 'Reading 1', 'cite': 'Acts 22:3-16', 'text': 'New'},
        ]}
        preserve_matching_reading_text(saved, incoming)
        self.assertEqual(incoming['sections'][0]['text'], 'New')
        self.assertEqual(incoming['sections'][0]['alternatives'], [alt])
        incoming['sections'][0]['alternatives'][0]['text'] = 'Changed'
        self.assertEqual(saved['sections'][0]['alternatives'][0], alt)
        unrelated = {'link': source, 'sections': [
            {'label': 'Reading 1', 'cite': 'Acts 9:1-22', 'text': 'Different citation'},
        ]}
        preserve_matching_reading_text(saved, unrelated)
        self.assertNotIn('alternatives', unrelated['sections'][0])

    def test_citation_dash_and_spacing_keep_alternate_for_same_source_and_role(self):
        source = 'https://bible.usccb.org/bible/readings/012527.cfm'
        alt = {'cite': 'Acts 9:1-22', 'text': 'Synthetic alternate'}
        saved = {'link': source, 'sections': [
            {'label': 'Reading 1', 'cite': 'Acts 22:3–16', 'text': 'Saved', 'alternatives': [alt]},
        ]}
        cases = [
            (source, 'Reading 1', 'Acts  22:3-16', True),
            (source, 'Reading 1', 'Acts 22:3—16', True),
            (source, 'Reading I', 'Acts 22:3–16', True),
            (source, 'First Reading', 'Acts 22:3-16', True),
            (source, 'Reading II', 'Acts 22:3–16', False),
            (source, 'Reading I (Vigil)', 'Acts 22:3–16', False),
            (source, 'Reading 1', 'Acts 22:3-17', False),
            (source, 'Gospel', 'Acts 22:3-16', False),
            (source.replace('0125', '0126'), 'Reading 1', 'Acts 22:3-16', False),
        ]
        for link, role, citation, keep in cases:
            with self.subTest(link=link, role=role, citation=citation):
                section = {'label': role, 'cite': citation, 'text': 'Incoming'}
                preserve_matching_reading_text(saved, {'link': link, 'sections': [section]})
                self.assertEqual(section['text'], 'Incoming')
                self.assertEqual(section['cite'], citation)
                self.assertEqual(section.get('alternatives'), [alt] if keep else None)

    def test_citation_only_keeps_alternate_citation_but_discards_its_text(self):
        from publication_readings import references_only
        date = '2027-01-25'
        section = {'label': 'Reading 1', 'cite': 'Acts 22:3-16', 'text': 'Default text',
                   'alternatives': [{'cite': 'Acts 9:1-22', 'text': 'Alternate text'}]}
        result = references_only({date: {'sections': [section]}})
        self.assertEqual(result[date]['sections'], [
            {'label': 'Reading 1', 'cite': 'Acts 22:3-16', 'alternatives': [{'cite': 'Acts 9:1-22'}]},
        ])

if __name__ == '__main__':
    unittest.main()
