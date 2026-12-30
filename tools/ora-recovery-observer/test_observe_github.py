import json
import unittest
from datetime import datetime
from urllib.parse import parse_qs, urlsplit
from observe_github import BOSTON, inspect, shadow
from observe_text import REFERENCE
from test_observe_text import archive, feed, record

NOW = datetime(2026,12,16,1,21,tzinfo=BOSTON)
YESTERDAY = '2026-12-16T01:06:59Z'
TODAY = '2026-12-16T06:15:00Z'
SHA = 'b'*40
RUN = {'id':111,'status':'completed','run_attempt':2,'created_at':YESTERDAY,
       'run_started_at':TODAY,'updated_at':TODAY,'event':'schedule'}
JOB = {'id':222,'status':'completed','name':'fetch','conclusion':'failure','started_at':TODAY}

class Replay:
    run = None
    jobs = (JOB,)
    pending = None
    prs = ()
    deny = False
    incomplete = False
    live = False
    protected = True

    def __call__(self, url):
        loc = urlsplit(url)
        path, q = loc.path, parse_qs(loc.query)
        if path.endswith('/calendar.json') or path.endswith('/verified.json'):
            assert SHA in path, 'appointment metadata must be pinned'
            return (REFERENCE / path.rsplit('/',1)[-1]).read_bytes()
        if path.endswith('/readings.rss'):
            return feed(record())
        if path.endswith('/readings.json'):
            return archive(record() if self.live else dict(sections=[], audio='1'))
        if path.endswith('/branches/main'):
            obj = dict(commit={'sha':SHA}, protected=self.protected, protection={'enabled':True,'required_status_checks':{'contexts':['verify','webkit']}})
        elif path.endswith('/pulls'):
            assert q.get('base') == ['main']
            if self.deny:
                raise OSError('simulated GitHub read failure')
            obj = self.prs
        elif path.endswith('/attempts/2/jobs'):
            obj = dict(total_count=len(self.jobs),jobs=self.jobs)
        elif path.endswith('/runs'):
            status = q['status'][0]
            part = ([self.run] if self.run else []) if status=='completed' else (
                [self.pending] if self.pending and status==self.pending['status'] else [])
            obj = dict(total_count=(1000 if self.incomplete else len(part)), workflow_runs=part)
        else:
            raise AssertionError(url)
        return json.dumps(obj).encode()

class ObserverTests(unittest.TestCase):
    def test_inconsistent_active_listing_is_not_an_empty_queue(self):
        r = Replay()
        def raced(url):
            if parse_qs(urlsplit(url).query).get('status') == ['queued']:
                return json.dumps(dict(total_count=1, workflow_runs=[RUN])).encode()
            return r(url)
        observation = inspect(NOW, raced)
        self.assertIsNone(observation.active_runs)
        self.assertIn('inconsistent active run result', ' '.join(observation.errors))
        self.assertEqual(shadow(NOW,raced)[0], 'EVIDENCE_UNAVAILABLE')
        r.live = True
        self.assertEqual(shadow(NOW,raced)[0], 'VERIFIED_LIVE')

    def test_rerun_uses_real_attempt_not_old_creation_or_original_event(self):
        r = Replay()
        r.run = RUN
        self.assertEqual(inspect(NOW,r).finished_attempts, ((111,2,222,'failure'),))
        self.assertEqual(shadow(NOW,r)[0], 'INVESTIGATE_PRIOR_ATTEMPT')

    def test_yesterdays_active_and_open_pr_block(self):
        r = Replay()
        r.pending = dict(RUN,status='pending',run_started_at=YESTERDAY)
        self.assertEqual(shadow(NOW,r)[0], 'WAIT_RUN_ACTIVE')
        r.prs = ({'id':777,'number':33,'head':{'ref':'ora-import/daily-old'}},)
        self.assertEqual(shadow(NOW,r)[0], 'WAIT_PR_OPEN')

    def test_manual_recovery_waits_like_scheduled_import(self):
        r = Replay()
        r.prs = ({'id':778,'number':34,'head':{'ref':'ora-recovery/2026-12-15'}},
                 {'id':779,'number':35,'head':{'ref':'docs/ora-recovery/example'}})
        self.assertEqual(inspect(NOW,r).open_prs, (34,))
        self.assertEqual(shadow(NOW,r)[0], 'WAIT_PR_OPEN')
        r.prs = r.prs[1:]
        self.assertEqual(shadow(NOW,r)[0], 'WOULD_DISPATCH')

    def test_unknown_and_truncated_fetch_isnt_absence(self):
        r = Replay()
        r.deny = True
        self.assertEqual(shadow(NOW,r)[0], 'EVIDENCE_UNAVAILABLE')
        r.deny = False
        r.incomplete = True
        self.assertEqual(shadow(NOW,r)[0], 'EVIDENCE_UNAVAILABLE')
        r.incomplete = False
        r.run = RUN
        r.jobs = ()
        self.assertEqual(shadow(NOW,r)[0], 'EVIDENCE_UNAVAILABLE')

    def test_out_of_window_or_inconsistent_run_cannot_clear_attempt_gate(self):
        r = Replay()
        for changes in (dict(created_at='2026-10-01T00:00:00Z'),
                        dict(updated_at='2026-12-16T06:10:00Z'),
                        dict(updated_at='2026-12-16T07:15:00Z'),
                        dict(status='in_progress')):
            with self.subTest(changes=changes):
                r.run = dict(RUN, **changes)
                observation = inspect(NOW, r)
                self.assertIsNone(observation.finished_attempts)
                self.assertIn('outside requested window', ' '.join(observation.errors))
                self.assertEqual(shadow(NOW,r)[0], 'EVIDENCE_UNAVAILABLE')
                r.live = True
                self.assertEqual(shadow(NOW,r)[0], 'VERIFIED_LIVE')
                r.live = False

    def test_dispatch_candidate_only_when_missing_after_deadline(self):
        r = Replay()
        self.assertEqual(shadow(NOW.replace(minute=19),r)[0], 'BEFORE_DEADLINE')
        self.assertEqual(shadow(NOW,r)[0], 'WOULD_DISPATCH')
        r.live = True
        self.assertEqual(shadow(NOW,r)[0], 'VERIFIED_LIVE')

    def test_second_fall_back_hour_accepts_real_completed_attempt(self):
        now = datetime(2027,11,7,1,21,tzinfo=BOSTON,fold=1)
        stamp = '2027-11-07T06:15:00Z'
        r = Replay()
        r.run = dict(RUN,created_at='2027-11-07T04:05:00Z',run_started_at=stamp,updated_at=stamp)
        r.jobs = (dict(JOB,started_at=stamp),)
        observation = inspect(now,r)
        self.assertEqual(observation.finished_attempts, ((111,2,222,'failure'),))
        self.assertFalse(observation.errors)

    def test_first_fall_back_hour_rejects_impossible_future_completion(self):
        now = datetime(2027,11,7,1,59,50,tzinfo=BOSTON,fold=0)
        stamp = '2027-11-07T06:30:00Z'
        r = Replay()
        r.run = dict(RUN,created_at='2027-11-07T04:05:00Z',run_started_at=stamp,updated_at=stamp)
        r.jobs = (dict(JOB,started_at=stamp),)
        observation = inspect(now,r)
        self.assertIsNone(observation.finished_attempts)
        self.assertIn('outside requested window', ' '.join(observation.errors))

    def test_protected_flag_without_both_named_checks_cannot_be_a_candidate(self):
        r = Replay()
        for protection in ({'enabled':True,'required_status_checks':{'contexts':['verify']}},
                           {'enabled':True}, None):
            def wrong_checks(url):
                if urlsplit(url).path.endswith('/branches/main'):
                    return json.dumps(dict(commit={'sha':SHA}, protected=True, protection=protection)).encode()
                return r(url)
            self.assertIn(shadow(NOW,wrong_checks)[0],('BRANCH_PROTECTION_NOT_CONFIRMED',))

    def test_failed_or_inconsistent_pinned_appointments_fail_closed(self):
        r=Replay()
        for payload in (b'{}', b'<html>not metadata</html>'):
            def wrong_pin(url):
                if urlsplit(url).path.endswith('/verified.json'):
                    return payload
                return r(url)
            self.assertEqual(shadow(NOW,wrong_pin)[0],'EVIDENCE_UNAVAILABLE')
        def blocked_pin(url):
            if urlsplit(url).path.endswith('/calendar.json'):
                raise OSError('unavailable')
            return r(url)
        self.assertEqual(shadow(NOW,blocked_pin)[0],'EVIDENCE_UNAVAILABLE')

    def test_unpinned_ordinary_date_read_only_diagnostics_never_dispatch(self):
        r=Replay()
        def unpinned(url):
            if urlsplit(url).path.endswith(('/calendar.json','/verified.json')):
                data=json.loads(r(url));data.pop(NOW.date().isoformat(),None)
                return json.dumps(data).encode()
            return r(url)
        outcome,_,texts=shadow(NOW,unpinned)
        self.assertEqual(outcome,'UNPINNED_TEXT_NOT_LIVE')
        self.assertTrue(all(t.fingerprint is None for t in texts.values()))
        r.live=True
        outcome,_,texts=shadow(NOW,unpinned)
        self.assertEqual(outcome,'UNPINNED_RSS_MATCH')
        self.assertTrue(all(t.fingerprint is None for t in texts.values()))
        def page_lag(url):
            if 'github.io' in url and urlsplit(url).path.endswith('/readings.json'):
                return archive(dict(sections=[],audio='1'))
            return unpinned(url)
        self.assertEqual(shadow(NOW,page_lag)[0],'UNPINNED_PAGES_LAG')
        def differing_rss(url):
            if urlsplit(url).path.endswith('/readings.rss'):
                item=record();item['sections'][-1]['text']+=' Different but full specimen.'
                return feed(item)
            return unpinned(url)
        self.assertEqual(shadow(NOW,differing_rss)[0],'UNPINNED_TEXT_DISAGREEMENT')

    def test_unpinned_rss_absence_is_not_strict_confirmation(self):
        r=Replay();r.live=True
        def missing_rss(url):
            path=urlsplit(url).path
            if path.endswith(('/calendar.json','/verified.json')):
                data=json.loads(r(url));data.pop(NOW.date().isoformat(),None)
                return json.dumps(data).encode()
            if path.endswith('/readings.rss'):
                item=record();item['link']=item['link'].replace('1216','1217')
                return feed(item)
            return r(url)
        self.assertEqual(shadow(NOW,missing_rss)[0],'UNPINNED_LIVE_WITHOUT_RSS_CONFIRMATION')

    def test_protection_unknown_blocks_only_the_candidate(self):
        r = Replay()
        for status in (False, None):
            r.protected = status
            self.assertEqual(shadow(NOW,r)[0], 'BRANCH_PROTECTION_NOT_CONFIRMED')
            r.live = True
            self.assertEqual(shadow(NOW,r)[0], 'VERIFIED_LIVE')
            r.live = False

if __name__ == '__main__':
    unittest.main()
