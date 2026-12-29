import datetime as dt
import json
import os
import sys
import unittest
from unittest.mock import MagicMock, call, patch
from urllib.error import HTTPError, URLError

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'dec11-readings-pilot'))
import usccb_dated_page as U  # noqa: E402

FIXTURE = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page', '121126-trimmed.html')
DEC11 = dt.date(2026, 12, 11)
DEC11_URL = 'https://bible.usccb.org/bible/readings/121126.cfm'
DEC11_CAL = {'title': 'Friday of the 2nd Week of Advent', 'rank': 'Weekday', 'season': 'Advent'}
NAVIGATION = ('Readings for the', 'Saint Damasus', 'LISTEN PODCAST', 'En Español', 'View Calendar',
              'Get Daily Readings E-mails')


def fixture():
    with open(FIXTURE, encoding='utf-8') as f:
        return f.read()


class DatedPageFetchDiagnosticsTests(unittest.TestCase):
    def test_http_failure_reports_only_status_and_known_request_url(self):
        archive = {DEC11.isoformat(): {'audio': '12345', 'sections': []}}
        for status in (403, 404, 429, 503):
            with self.subTest(status=status):
                error = HTTPError(
                    DEC11_URL + '?untrusted-query=secret', status, 'untrusted-error-message',
                    {'Authorization': 'not-for-logs'}, None)
                with (patch('urllib.request.urlopen', side_effect=error) as request,
                      patch.object(U.time, 'sleep') as sleep):
                    result = U.prepare_date(DEC11, archive, {}, U.live_fetch, lambda _: DEC11_CAL)
                expected_attempts = 1 if status in (403, 404) else 3
                self.assertEqual(request.call_count, expected_attempts)
                self.assertEqual(sleep.call_args_list, [] if expected_attempts == 1 else [call(3), call(10)])
                self.assertFalse(result.accepted)
                self.assertEqual(result.archive, archive)
                self.assertIn(f'fetch_failed:{DEC11_URL}:HTTPError:{status}', result.reasons)
                serialized = json.dumps(result.to_dict())
                for private in ('untrusted-query', 'untrusted-error-message', 'not-for-logs'):
                    self.assertNotIn(private, serialized)

    def test_retry_recovers_from_timeout_and_retry_after(self):
        throttled = HTTPError(DEC11_URL, 429, 'Too Many Requests', {'Retry-After': '8'}, None)
        response = MagicMock()
        response.__enter__.return_value = response
        response.geturl.return_value = DEC11_URL
        response.status = 200
        response.read.return_value = fixture().encode('utf-8')
        with (patch('urllib.request.urlopen', side_effect=[URLError(TimeoutError()), throttled, response]) as request,
              patch.object(U.time, 'sleep') as sleep):
            result = U.prepare_date(DEC11, {}, {}, U.live_fetch, lambda _: DEC11_CAL)
        self.assertTrue(result.accepted, result.reasons)
        self.assertEqual(request.call_count, 3)
        self.assertEqual(sleep.call_args_list, [call(3), call(8)])

    def test_long_retry_after_is_deferred_without_early_request(self):
        throttled = HTTPError(DEC11_URL, 429, 'Too Many Requests', {'Retry-After': '120'}, None)
        with (patch('urllib.request.urlopen', side_effect=throttled) as request,
              patch.object(U.time, 'sleep') as sleep):
            result = U.prepare_date(DEC11, {}, {}, U.live_fetch, lambda _: DEC11_CAL)
        self.assertFalse(result.accepted)
        request.assert_called_once()
        sleep.assert_not_called()


class DatedPageReadingBoundaryTests(unittest.TestCase):
    """Live bible.usccb.org markup, 2026-12-11: the readings sit in div.b-verse; site navigation follows."""

    def test_dec11_gospel_keeps_final_line_and_drops_only_site_navigation(self):
        sections = U.parse_page(fixture()).sections
        self.assertEqual([(s['label'], s['cite']) for s in sections], [
            ('Reading 1', 'Isaiah 48:17-19'), ('Responsorial Psalm', 'Psalm 1:1-2, 3, 4 and 6'),
            ('Alleluia', ''), ('Gospel', 'Matthew 11:16-19')])
        gospel = sections[-1]['text']
        self.assertTrue(gospel.startswith('Synthetic opening line.'))
        self.assertEqual(gospel.splitlines()[-1], 'Synthetic final line.')
        for s in sections:
            for nav in NAVIGATION:
                self.assertNotIn(nav, s['text'], f"{s['label']} kept navigation {nav!r}")

    def test_container_close_only_trims_text_after_the_last_reading(self):
        # Without the container boundary the parser ran on to "Lectionary for Mass". Simulate that
        # by removing the boundary class: every section must match, with only navigation appended.
        html = fixture()
        bounded = U.parse_page(html).sections
        unbounded = U.parse_page(html.replace('b-verse', 'b-verse-removed')).sections
        self.assertEqual(len(bounded), len(unbounded))
        for a, b in zip(bounded[:-1], unbounded[:-1]):
            self.assertEqual(a, b)
        tail = unbounded[-1]['text'][len(bounded[-1]['text']):]
        self.assertTrue(unbounded[-1]['text'].startswith(bounded[-1]['text']))
        self.assertEqual(tail.split(), 'Readings for the Optional Memorial of Saint Damasus I, Pope '
                                       'LISTEN PODCAST En Español View Calendar Get Daily Readings E-mails'.split())

    def test_dec11_page_validates_against_the_verified_row(self):
        with open(os.path.join(ROOT, 'tools', 'dec11-readings-pilot', 'verified.json'), encoding='utf-8') as f:
            verified = json.load(f)
        exp = U.expectation_for(DEC11, DEC11_CAL, verified, require_verified=True)
        bad, sections = U.validate_page(U.parse_page(fixture()), DEC11_URL, DEC11, exp, {})
        self.assertEqual(bad, [])
        self.assertEqual(len(sections), 4)

    def test_rss_description_shape_without_container_is_unchanged(self):
        html = ('<h4>Reading 1 <a href="x">Isaiah 48:17-19</a></h4><p>First line.<br>Second line.</p>'
                '<h4>Gospel <a href="y">Matthew 11:16-19</a></h4><p>Last line.</p>'
                '<p>- - -</p><p>Lectionary for Mass</p>')
        sections = U.parse_page(html).sections
        self.assertEqual([s['text'] for s in sections], ['First line.\nSecond line.', 'Last line.'])

    def test_nested_markup_inside_the_container_does_not_end_the_reading_early(self):
        html = ('<div class="b-verse"><div><h3 class="name">Gospel</h3><p class="address"><a>John 1:1-5</a></p>'
                '<div><p>First line.<br>Second line.</p></div><p>Final line.</p></div></div>'
                '<div class="b-note"><ul><li>Readings for the Optional Memorial</li></ul></div>')
        sections = U.parse_page(html).sections
        self.assertEqual(sections[0]['text'], 'First line.\nSecond line.\n\nFinal line.')



def citation_fixture(slug):
    with open(os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page', f'{slug}-citations.html'),
              encoding='utf-8') as f:
        return f.read()


def tags(text):
    """Citation-only fixtures replace passage text with [<section> <printed option> text]."""
    import re
    return sorted(set(re.findall(r'\[([A-Za-z0-9 ]+ \d) text\]', text)))


class PrintedAlternativesTests(unittest.TestCase):
    """Live markup, fetched 2026-12-11, with passage text removed (see make_citation_only_fixture.py)."""

    EXPECTED = {
        '121226': [('Reading 1', 'Zechariah 2:14-17', ['Revelation 11:19a; 12:1-6a, 10ab']),
                   ('Responsorial Psalm', 'Judith 13:18bcde, 19', []),
                   ('Alleluia', '', []),
                   ('Gospel', 'Luke 1:26-38', ['Luke 1:39-47'])],
        '122126': [('Reading 1', 'Song of Songs 2:8-14', ['Zephaniah 3:14-18a']),
                   ('Responsorial Psalm', 'Psalm 33:2-3, 11-12, 20-21', []),
                   ('Alleluia', '', []),
                   ('Gospel', 'Luke 1:39-45', [])],
        '122726': [('Reading 1', 'Sirach 3:2-6, 12-14', ['Genesis 15:1-6; 21:1-3']),
                   ('Responsorial Psalm', 'Psalm 128:1-2, 3, 4-5.', ['Psalm 105:1-2, 3-4, 5-6, 8-9']),
                   ('Reading 2', 'Colossians 3:12-21', ['Colossians 3:12-17', 'Hebrews 11:8, 11-12, 17-19']),
                   ('Alleluia', 'Colossians 3:15a, 16a', ['Hebrews 1:1-2']),
                   ('Gospel', 'Luke 2:22-40', ['Luke 2:22, 39-40'])],
        # Printed as a separate paragraph 'OR:' before each alternative citation.
        '011027': [('Reading I', 'Isaiah 42:1-4, 6-7', ['Isaiah 55:1-11']),
                   ('Responsorial Psalm', 'Psalm 29:1-2, 3-4, 3, 9-10', ['Isaiah 12:2-3, 4bcd, 5-6']),
                   ('Reading II', 'Acts 10:34-38', ['1 John 5:1-9']),
                   ('Alleluia', 'See Mark 9:7', ['Cf. John 1:29']),
                   ('Gospel', 'Mark 1:7-11', [])],
    }
    CALENDAR = {
        '121226': (dt.date(2026, 12, 12), {'title': 'Our Lady of Guadalupe', 'rank': 'Feast', 'season': 'Advent'}),
        '122126': (dt.date(2026, 12, 21), {'title': 'Monday of the 4th Week of Advent', 'rank': 'Weekday',
                                           'season': 'Advent'}),
        '122726': (dt.date(2026, 12, 27), {'title': 'The Holy Family of Jesus, Mary and Joseph', 'rank': 'Feast',
                                           'season': 'Christmas'}),
        '011027': (dt.date(2027, 1, 10), {'title': 'The Baptism of the Lord', 'rank': 'Feast of the Lord',
                                          'season': 'Christmas Time'}),
    }

    def test_first_printed_option_is_the_default_and_alternatives_stay_with_their_section(self):
        for slug, expected in self.EXPECTED.items():
            with self.subTest(slug=slug):
                sections = U.parse_page(citation_fixture(slug)).sections
                self.assertEqual([(s['label'], s['cite'], [a['cite'] for a in s['alternatives']])
                                  for s in sections], expected)
                for s in sections:
                    self.assertEqual(tags(s['text']), [f"{s['label']} 1"], f"{s['label']} default mixes options")
                    self.assertNotIn('or', [l.strip().lower() for l in s['text'].splitlines()])
                    for n, alt in enumerate(s['alternatives'], 2):
                        self.assertEqual(tags(alt['text']), [f"{s['label']} {n}"], f"{s['label']} option {n}")

    def test_dec21_separate_or_block_and_memorial_link_are_not_mixed_in(self):
        html = citation_fixture('122126')
        self.assertIn('Optional Memorial of Saint Peter Canisius', html)     # the page links it separately
        for s in U.parse_page(html).sections:
            self.assertNotEqual(s['label'].lower(), 'or')
            for part in [s['text'], *(a['text'] for a in s['alternatives'])]:
                self.assertNotIn('Canisius', part)
                self.assertNotIn('Readings for the', part)

    def test_pages_with_alternatives_pass_structural_validation(self):
        for slug, (date, cal) in self.CALENDAR.items():
            with self.subTest(slug=slug):
                exp = U.expectation_for(date, cal)
                url = f'https://bible.usccb.org/bible/readings/{slug}.cfm'
                bad, sections = U.validate_page(U.parse_page(citation_fixture(slug)), url, date, exp, {})
                self.assertEqual(bad, [])
                self.assertEqual(len(sections), len(self.EXPECTED[slug]))

    def test_dec28_alleluia_heading_with_stray_see_is_the_acclamation(self):
        # The live heading is 'Alleluia See' with an empty citation link (fetched 2026-12-11).
        date = dt.date(2026, 12, 28)
        cal = {'title': 'Holy Innocents, Martyrs', 'rank': 'Feast', 'season': 'Christmas Time'}
        page = U.parse_page(citation_fixture('122826'))
        self.assertEqual([s['label'] for s in page.sections], ['Reading 1', 'Responsorial Psalm', 'Alleluia', 'Gospel'])
        url = 'https://bible.usccb.org/bible/readings/122826.cfm'
        bad, sections = U.validate_page(page, url, date, U.expectation_for(date, cal), {})
        self.assertEqual(bad, [])
        self.assertEqual(sections[-1]['cite'], 'Matthew 2:13-18')

    def test_or_colon_marker_is_an_alternative_not_passage_text(self):
        for marker in ('OR:', 'Or:', 'or'):
            html = (f'<h4>Reading I <a>Isaiah 42:1-4, 6-7</a></h4><p>Default passage text here.</p>'
                    f'<p>{marker}</p><p><a>Isaiah 55:1-11</a></p><p>Alternative passage text here.</p>'
                    '<p>Lectionary for Mass</p>')
            (s,) = U.parse_page(html).sections
            self.assertEqual(s['text'], 'Default passage text here.', marker)
            self.assertEqual([a['cite'] for a in s['alternatives']], ['Isaiah 55:1-11'], marker)

    def test_lone_or_without_a_citation_stays_in_the_passage(self):
        html = ('<h4>Gospel <a>Luke 1:1-4</a></h4><p>Shall I go<br>or<br>stay here today?</p>'
                '<p>Lectionary for Mass</p>')
        (s,) = U.parse_page(html).sections
        self.assertEqual(s['text'], 'Shall I go\nor\nstay here today?')
        self.assertEqual(s['alternatives'], [])

    def test_or_block_with_no_preceding_section_is_rejected(self):
        html = ('<div class="b-verse"><h3 class="name">Or</h3><p class="address"><a>Luke 1:1-4</a></p>'
                '<p>Some passage text here.</p></div>')
        (s,) = U.parse_page(html).sections
        self.assertIn("unknown_label:'Or'", U.check_sections([s], U._plain('d', 't', (U.GOS,))))

    def test_alternative_without_text_is_rejected(self):
        html = ('<h4>Gospel <a>Luke 2:22-40</a></h4><p>Default passage text, long enough.</p>'
                '<p><strong>Or</strong> <a>Luke 2:22, 39-40</a></p><p>Lectionary for Mass</p>')
        sections = U.parse_page(html).sections
        self.assertIn('malformed_alternative:gospel', U.check_sections(sections, U._plain('d', 't', (U.GOS,))))


class RepeatedAnnualAppointmentTests(unittest.TestCase):
    """A fully pinned dated page is not a wrong day merely because an older
    year's legacy pin omits the Alleluia citation for the same appointment."""
    target = dt.date(2027, 12, 13)
    historical = '2026-12-14'
    title = 'Memorial of Saint Lucy, Virgin and Martyr'
    cal = {'title': 'Saint Lucy, Virgin and Martyr', 'rank': 'Memorial', 'season': 'Advent'}
    row = {'first': 'Numbers 24:2-7, 15-17a', 'psalm': 'Psalm 25:4-5ab, 6 and 7bc, 8-9',
           'acclamation': 'Psalm 85:8', 'gospel': 'Matthew 21:23-27',
           'source_title': title, 'source': U.page_url(target)}

    def setUp(self):
        self.older = {k: v for k, v in self.row.items() if k not in ('acclamation', 'source_title')}
        self.older['source'] = U.page_url(dt.date.fromisoformat(self.historical))
        self.verified = {self.target.isoformat(): dict(self.row), self.historical: self.older}
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{self.row[key]}</a></p></header><p>Synthetic passage, sufficiently long for validation.</p>'
                         for label, key in [('Reading 1','first'),('Responsorial Psalm','psalm'),('Alleluia','acclamation'),('Gospel','gospel')])
        self.html = (f'<html><head><title>{self.title} | USCCB</title><link rel="canonical" href="{self.row["source"]}"></head>'
                     f'<body><time datetime="{self.target.isoformat()}">date</time><h2>{self.title}</h2><div class="b-verse">{blocks}</div></body></html>')

    def validate(self, html=None, verified=None, archive=None, final_url=None):
        expectation = U.expectation_for(self.target, self.cal, self.verified if verified is None else verified, require_verified=True)
        return U.validate_page(U.parse_page(self.html if html is None else html), final_url or self.row['source'], self.target, expectation, archive or {})[0]

    def test_cross_year_legacy_pin_missing_acclamation_does_not_reject_exact_dated_page(self):
        self.assertEqual(self.validate(), [])

    def test_wrong_acclamation_is_still_rejected(self):
        bad = self.validate(self.html.replace('Psalm 85:8', 'John 1:1'))
        self.assertTrue(any(x.startswith('pin_mismatch:') for x in bad), bad)

    def test_identical_first_and_gospel_but_conflicting_psalm_still_held(self):
        self.older['psalm'] = 'Psalm 151:1-7'
        self.assertIn('wrong_day:'+self.historical, self.validate())

    def test_validated_heading_is_required(self):
        self.verified[self.target.isoformat()].pop('source_title')
        self.assertIn('wrong_day:'+self.historical, self.validate())
        self.verified[self.target.isoformat()]['source_title'] = self.title
        self.assertIn('verified_source_title_mismatch', self.validate(self.html.replace(self.title, 'Another memorial')))

    def test_wrong_final_or_page_date_still_rejected(self):
        self.assertTrue(any(x.startswith('url_date_mismatch:') for x in self.validate(final_url=self.older['source'])))
        html = self.html.replace(self.row['source'], self.older['source']).replace(self.target.isoformat(), self.historical)
        self.assertTrue(any(x.startswith('page_date_conflict:') for x in self.validate(html)))

    def test_same_year_collision_and_neighbor_duplicate_still_rejected(self):
        self.verified['2027-12-14'] = self.verified.pop(self.historical)
        self.assertIn('wrong_day:2027-12-14', self.validate())
        self.verified[self.historical] = self.verified.pop('2027-12-14')
        sections = U.parse_page(self.html).sections
        self.assertIn('duplicates_neighbour_day:2027-12-14', self.validate(archive={'2027-12-14':{'sections':sections}}))

    def test_rss_validation_not_relaxed(self):
        exp = U.expectation_for(self.target, self.cal, self.verified, require_verified=True)
        self.assertIn('wrong_day:'+self.historical, U.validate_record({'link':self.row['source'], 'sections':U.parse_page(self.html).sections}, self.target, exp, {}))

    def test_older_pin_missing_more_than_acclamation_is_not_exempt(self):
        self.older.pop('psalm')
        self.assertIn('wrong_day:'+self.historical, self.validate())

    def test_older_memorial_option_is_not_exempt(self):
        self.verified[self.historical] = {'first':'Genesis 1:1','gospel':'John 1:1', 'memorial':self.older}
        self.assertIn('wrong_day:'+self.historical+'#memorial', self.validate())


    def test_validated_dated_page_keeps_archive_idempotent(self):
        calls = []
        def fetch(url):
            calls.append(url)
            return U.Fetched(url, 200, self.html)
        original = {self.target.isoformat():{'sections':[], 'audio':'12345678'},
                    '2027-12-14':{'sections':[], 'audio':'23456789'}}
        calendar = lambda d: self.cal if d == self.target else None
        result = U.prepare_date(self.target, original, {}, fetch, calendar, verified=self.verified, require_verified=True)
        self.assertTrue(result.accepted, result.reasons)
        self.assertEqual(result.source,'dated-page')
        self.assertEqual(result.record['audio'],'12345678')
        repeat = U.prepare_date(self.target, result.archive, {}, fetch, calendar, verified=self.verified, require_verified=True)
        self.assertTrue(repeat.accepted, repeat.reasons)
        self.assertEqual(repeat.source,'archive')
        self.assertEqual(calls,[self.row['source']])
        self.assertEqual(repeat.archive,result.archive)
        self.assertEqual(repeat.archive['2027-12-14'],original['2027-12-14'])

    def test_archive_requires_exact_verified_title_and_complete_pins(self):
        exp = U.expectation_for(self.target, self.cal, self.verified, require_verified=True)
        good = {'title':self.title, 'link':self.row['source'], 'sections':U.parse_page(self.html).sections}
        self.assertEqual(U.validate_record(good,self.target,exp,{},stored_archive=True),[])
        for title in ('Another day', ''):
            self.assertIn('wrong_day:'+self.historical,U.validate_record({**good,'title':title},self.target,exp,{},stored_archive=True))
        missing = {**good,'sections':[x for x in good['sections'] if U.classify_label(x['label']) != U.ACC]}
        self.assertTrue(U.validate_record(missing,self.target,exp,{},stored_archive=True))
        self.assertTrue(U.validate_record({**good,'link':self.older['source']},self.target,exp,{},stored_archive=True))
        malformed = {**good,'sections':[dict(x) for x in good['sections']]}
        malformed['sections'][0]['alternatives']=[{'cite':'Genesis 1:1','text':'Synthetic alternative passage.'}]
        self.assertIn('wrong_day:'+self.historical,U.validate_record(malformed,self.target,exp,{},stored_archive=True))


    def test_repeated_third_week_wednesday_uses_complete_pin_without_refetch(self):
        day=dt.date(2027,12,15)
        title='Wednesday of the Third Week of Advent'
        row={'first':'Isaiah 45:6c-8, 18, 21c-25','psalm':'Psalm 85:9ab, 10, 11-12, 13-14',
             'acclamation':'See Isaiah 40:9-10','gospel':'Luke 7:18b-23','source_title':title,'source':U.page_url(day)}
        older={k:v for k,v in row.items() if k not in ('acclamation','source_title')}
        older['source']=U.page_url(dt.date(2026,12,16))
        rows={day.isoformat():row,'2026-12-16':older}
        cal={'title':'Wednesday of the 3rd Week of Advent','rank':'Weekday','season':'Advent'}
        sections=[{'label':label,'cite':row[key],'text':'Synthetic passage, sufficiently long for validation.'}
                  for label,key in [('Reading 1','first'),('Responsorial Psalm','psalm'),('Alleluia','acclamation'),('Gospel','gospel')]]
        record={'title':title,'link':row['source'],'sections':sections,'audio':'12345678'}
        saved={day.isoformat():record,'2027-12-16':{'sections':[],'audio':'23456789'}}
        fetch=MagicMock(side_effect=AssertionError('must not refetch'))
        result=U.prepare_date(day,saved,{},fetch,lambda d:cal,verified=rows,require_verified=True)
        self.assertTrue(result.accepted,result.reasons)
        self.assertEqual(result.source,'archive')
        self.assertEqual(result.archive,saved)
        fetch.assert_not_called()


if __name__ == '__main__':
    unittest.main()
