import copy
import json
import unittest
from unittest.mock import Mock
from urllib.error import HTTPError, URLError
from http.client import IncompleteRead
from datetime import date, datetime
from html import escape
from recovery_guard import Snapshot, Outcome, decide
from observe_text import BOSTON, capture, capture_dates, expectations, fingerprint, measure, retry_timed_out_read

DAY = date(2026, 12, 16)
URL = 'https://bible.usccb.org/bible/readings/121626.cfm'

def record():
    return {'link': URL, 'audio': '1', 'sections': [
        {'label': label, 'cite': cite, 'text': f'Synthetic fixture for {label}, not lectionary text.'}
        for label, cite in [('Reading 1','Isaiah 45:6c-8, 18, 21c-25'),
                            ('Responsorial Psalm','Psalm 85:9ab, 10, 11-12, 13-14'),
                            ('Alleluia',''), ('Gospel','Luke 7:18b-23')]
    ]}

def archive(item):
    return json.dumps({"_copyright": "synthetic", DAY.isoformat(): item}).encode()

def feed(item):
    desc = ''.join('<h4>' + s['label'] + (f"<a>{s['cite']}</a>" if s['cite'] else '') +
                   '</h4><p>' + s['text'] + '</p>' for s in item['sections'])
    return f"<rss><channel><item><link>{item['link']}</link><description>{escape(desc)}</description></item></channel></rss>".encode()

class Observe(unittest.TestCase):
    def test_read_timeout_retries_once_without_changing_target(self):
        for error in (TimeoutError('read timed out'), URLError(TimeoutError('connect timed out'))):
            fetch = Mock(side_effect=[error, b'ok'])
            self.assertEqual(retry_timed_out_read(URL, fetch), b'ok')
            self.assertEqual([call.args for call in fetch.call_args_list], [(URL,), (URL,)])

    def test_access_denial_rate_limit_and_non_timeout_errors_are_not_retried(self):
        for code in (403, 429, 503):
            fetch = Mock(side_effect=HTTPError(URL, code, 'HTTP error', None, None))
            with self.assertRaises(HTTPError):
                retry_timed_out_read(URL, fetch)
            fetch.assert_called_once_with(URL)
        fetch = Mock(side_effect=URLError('TLS verification failed'))
        with self.assertRaises(URLError):
            retry_timed_out_read(URL, fetch)
        fetch.assert_called_once_with(URL)

    def test_truncated_transport_body_is_unknown_not_empty_and_not_retried(self):
        fetch = Mock(side_effect=IncompleteRead(b'partial',100))
        _, results = capture('f'*40, fetch=fetch, now=datetime(2026,12,16,1,20,tzinfo=BOSTON))
        self.assertEqual(fetch.call_count,3)
        self.assertTrue(all(o.fingerprint is None for o in results.values()))
        self.assertTrue(all('IncompleteRead' in ' '.join(o.evidence) for o in results.values()))

    def test_second_timeout_is_not_hidden_or_retried(self):
        fetch = Mock(side_effect=TimeoutError('timed out'))
        with self.assertRaises(TimeoutError):
            retry_timed_out_read(URL, fetch)
        self.assertEqual(fetch.call_count, 2)

    def test_text_matches_across_three_independent_reads(self):
        calls = []
        def retrieve(url):
            calls.append(url)
            return feed(record()) if url.endswith('.rss') else archive(record())
        day, results = capture('f'*40, fetch=retrieve, now=datetime(2026,12,16,1,20,tzinfo=BOSTON))
        self.assertEqual(day, DAY)
        self.assertEqual({o.fingerprint for o in results.values()}, {fingerprint(record())}, results)
        self.assertTrue(any('?ora_check=' in url for url in calls))
        self.assertTrue(any('/'+'f'*40+'/' in url for url in calls))

    def test_two_dates_share_reads_but_keep_text_and_audio_separate(self):
        tomorrow = date(2026, 12, 17)
        archive_two_days = json.loads(archive(record()))
        archive_two_days[tomorrow.isoformat()] = {'sections': [], 'audio': '2'}
        calls = []
        def retrieve(url):
            calls.append(url)
            return feed(record()) if url.endswith('.rss') else json.dumps(archive_two_days).encode()
        rows = capture_dates('f'*40, (DAY, tomorrow), fetch=retrieve)
        self.assertEqual(len(calls), 3)
        self.assertEqual({o.fingerprint for o in rows[DAY].values()}, {fingerprint(record())})
        self.assertEqual({o.fingerprint for o in rows[tomorrow].values()}, {''})
        self.assertEqual(rows[tomorrow]['pages'].audio_id, '2')
        self.assertIsNone(rows[tomorrow]['rss'].audio_id)

    def test_unpinned_diagnostic_never_supplies_strict_fingerprint(self):
        exp = expectations(DAY, ({}, {}))
        self.assertFalse(exp.supported)
        for body, rss in ((archive(record()), False), (feed(record()), True)):
            obs = measure(body, DAY, exp, rss=rss)
            self.assertIsNone(obs.fingerprint)
            self.assertEqual(obs.appointment_basis, 'unpinned')
            self.assertEqual(obs.structural_fingerprint, fingerprint(record()))
        absent = measure(archive(dict(sections=[], audio='1')), DAY, exp)
        self.assertEqual(absent.structural_fingerprint, '')
        self.assertIsNone(absent.fingerprint)
        self.assertEqual(absent.audio_id,'1')

    def test_unpinned_wrong_date_host_partial_or_placeholder_not_a_match(self):
        exp = expectations(DAY, ({}, {}))
        for changed in (URL.replace('1216','1215'),URL.replace('bible.usccb.org','example.org'),URL.replace('.cfm','-Vigil.cfm')):
            item=record();item['link']=changed
            obs=measure(archive(item),DAY,exp)
            self.assertIsNone(obs.structural_fingerprint,changed)
            self.assertIsNone(obs.fingerprint)
        for mode in ('partial','placeholder','bare-alleluia'):
            item=record()
            if mode=='partial': item['sections'].pop()
            elif mode=='placeholder': item['sections'][-1]['text']='Text not available'
            else: item['sections'][2]['text']='Alleluia'
            obs=measure(archive(item),DAY,exp)
            self.assertIsNone(obs.structural_fingerprint,mode)
            self.assertIsNone(obs.fingerprint,mode)

    def test_strict_source_does_not_accept_text_not_available_or_placeholder_alternative(self):
        exp=expectations(DAY)
        item=record();item['sections'][-1]['text']='Text not available'
        obs=measure(archive(item),DAY,exp)
        self.assertEqual(obs.fingerprint,'')
        self.assertIn('placeholder_text:gospel',obs.evidence)
        item=record();item['sections'][0]['alternatives']=[{'cite':'Isaiah 2:1','text':'Loading readings'}]
        obs=measure(archive(item),DAY,exp)
        self.assertIsNone(obs.fingerprint)
        self.assertTrue(any(e.startswith('malformed_alternative:') for e in obs.evidence))

    def test_unpinned_sunday_without_second_reading_is_not_standard_match(self):
        sunday=date(2027,2,7)
        exp=expectations(sunday, ({}, {}))
        item=record();item['link']='https://bible.usccb.org/bible/readings/020727.cfm'
        obs=measure(json.dumps({sunday.isoformat():item}).encode(),sunday,exp)
        self.assertIsNone(obs.fingerprint)
        self.assertIsNone(obs.structural_fingerprint)
        self.assertIn('Sunday second reading not present',obs.evidence)

    def test_partial_unknown_and_wrong_date_are_distinct(self):
        exp = expectations(DAY)
        self.assertEqual(measure(archive({'sections': [], 'audio':'1'}), DAY, exp).fingerprint, '')
        self.assertIsNone(measure(b'<html>Checking connection</html>', DAY, exp, rss=True).fingerprint)
        bad = record()
        bad['link'] = URL.replace('1216','1215')
        self.assertIsNone(measure(archive(bad), DAY, exp).fingerprint)
        bad = record()
        bad['sections'].pop()
        self.assertEqual(measure(archive(bad), DAY, exp).fingerprint, '')
        self.assertIsNone(measure(archive({'sections': 'wrong type'}), DAY, exp).fingerprint)

    def test_missing_main_still_collects_independent_rss_and_pages(self):
        def retrieve(url):
            self.assertNotIn('raw.githubusercontent.com', url)
            return feed(record()) if url.endswith('.rss') else archive({'sections': [], 'audio':'1'})
        _, results = capture(None, fetch=retrieve, now=datetime(2026,12,16,1,30,tzinfo=BOSTON))
        self.assertIsNone(results['main'].fingerprint)
        self.assertEqual(results['rss'].fingerprint, fingerprint(record()))
        self.assertEqual(results['rss'].text_sections, 4)
        self.assertEqual(results['pages'].fingerprint, '')
        self.assertEqual(results['pages'].text_sections, 0)
        self.assertEqual(results['pages'].audio_id, '1')

    def test_replay_waiting_for_todays_text_then_verified_publication(self):
        exp = expectations(DAY)
        def decision(main, pages, rss):
            return decide(Snapshot(DAY, DAY, DAY, main.fingerprint, pages.fingerprint,
                                   rss.fingerprint, False, False, False, True, protected=True))
        missing = measure(archive(dict(sections=[], audio='1')), DAY, exp)
        good = measure(archive(record()), DAY, exp)
        rss = measure(feed(record()), DAY, exp, rss=True)
        self.assertEqual(decision(missing, missing, rss), Outcome.CANDIDATE)
        self.assertEqual(decision(good, missing, rss), Outcome.PAGES)
        self.assertEqual(decision(good, good, rss), Outcome.LIVE)
        unavailable = measure(b'<html>Checking connection</html>', DAY, exp, rss=True)
        self.assertEqual(decision(missing, missing, unavailable), Outcome.UNKNOWN)

    def test_duplicate_same_date_feed_entries_do_not_select_by_order(self):
        exp = expectations(DAY)
        first = record()
        changed = record()
        changed['sections'][-1]['text'] += ' Different Gospel content.'
        partial = record()
        partial['sections'].pop()
        def combined(a, b):
            return feed(a).replace(b'</channel></rss>', feed(b).split(b'<channel>')[1])
        for other in (changed, partial):
            for a, b in ((first, other), (other, first)):
                obs = measure(combined(a, b), DAY, exp, rss=True)
                self.assertIsNone(obs.fingerprint)
                self.assertIn('conflicting same-date RSS entries', obs.evidence)
        self.assertEqual(measure(combined(first, first), DAY, exp, rss=True).fingerprint,
                         fingerprint(first))

    def test_audio_spacing_dont_change_text_but_alternatives_do(self):
        orig = record()
        changed = copy.deepcopy(orig)
        changed['audio'] = '2'
        changed['sections'][0]['text'] += '\n '
        self.assertEqual(fingerprint(orig), fingerprint(changed))
        changed['sections'][0]['alternatives'] = [{'cite':'Isaiah 2:1', 'text':'Alternate fixture text.'}]
        self.assertNotEqual(fingerprint(orig), fingerprint(changed))

if __name__ == '__main__':
    unittest.main()
