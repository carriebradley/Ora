from dataclasses import replace
from datetime import date, datetime, timedelta
import unittest
from zoneinfo import ZoneInfo
from recovery_guard import Snapshot, Outcome
from recheck_guard import confirm, Readback, Gate


class RecheckGuardTests(unittest.TestCase):
    def setUp(self):
        d=date(2026,12,18)
        self.now=datetime(2026,12,18,1,30,tzinfo=ZoneInfo("America/New_York"))
        self.s=Snapshot(d,d,d,"","","source",False,False,False,True,protected=True)
        self.a=Readback(self.s,'a'*40,self.now-timedelta(seconds=20),self.now-timedelta(seconds=21))
        self.b=Readback(self.s,'a'*40,self.now-timedelta(seconds=3),self.now-timedelta(seconds=4))

    def check(self, a=None, b=None, claimed=False, now=None):
        return confirm(a or self.a, b or self.b, now or self.now, already_requested=claimed)

    def test_matching_without_dispatch(self):
        self.assertEqual(self.check(),Gate.CONFIRMED)

    def test_skip_when_normal_run_started_or_pr_opened(self):
        for k,want in [('active_import',Outcome.RUN), ('open_import_pr',Outcome.PR)]:
            self.assertEqual(self.check(b=replace(self.b,snapshot=replace(self.s,**{k:True}))),want)

    def test_skip_if_publication_moved_on(self):
        latest=replace(self.s,main='source')
        self.assertEqual(self.check(b=replace(self.b,snapshot=latest)),Outcome.PAGES)
        self.assertEqual(self.check(b=replace(self.b,snapshot=replace(latest,pages='source'))),Outcome.LIVE)

    def test_skip_on_branch_or_rss_change(self):
        self.assertEqual(self.check(b=replace(self.b,main_sha='b'*40)),Gate.CHANGED)
        self.assertEqual(self.check(b=replace(self.b,snapshot=replace(self.s,rss='new'))),Gate.CHANGED)

    def test_unknown_new_read_fails_closed(self):
        self.assertEqual(self.check(b=replace(self.b,snapshot=replace(self.s,rss=None))),Outcome.UNKNOWN)
        self.assertEqual(self.check(claimed=None),Outcome.UNKNOWN)

    def test_old_or_future_snapshot_fails_closed(self):
        for delta in [-300,1]:
            self.assertEqual(self.check(a=replace(self.a,completed_at=self.now+timedelta(seconds=delta))),Gate.STALE)

    def test_date_rollover(self):
        tomorrow=self.now+timedelta(days=1)
        self.assertEqual(self.check(a=replace(self.a,completed_at=tomorrow-timedelta(seconds=20)),
                                    b=replace(self.b,completed_at=tomorrow-timedelta(seconds=3)),
                                    now=tomorrow),Gate.STALE)

    def test_pending_receipt_deduplicates(self):
        self.assertEqual(self.check(claimed=True),Gate.ALREADY_REQUESTED)

    def test_read_before_deadline_not_eligible(self):
        self.assertEqual(self.check(a=replace(self.a,snapshot=replace(self.s,after_deadline=False))),Gate.NO_CANDIDATE)

    def test_fall_back_does_not_make_hour_old_read_fresh(self):
        boston = ZoneInfo('America/New_York')
        now = datetime(2027, 11, 7, 1, 31, tzinfo=boston, fold=1)
        snap = replace(self.s, target=now.date(), observed_on=now.date(), source_date=now.date())
        stale = Readback(snap, 'a'*40, now.replace(minute=30, second=20, fold=0), now.replace(minute=30, second=20, fold=0))
        fresh = Readback(snap, 'a'*40, now.replace(minute=30, second=50), now.replace(minute=30, second=50))
        self.assertEqual(self.check(a=stale, b=fresh, now=now), Gate.STALE)

    def test_consecutive_reads_can_span_eastern_fall_back(self):
        boston = ZoneInfo('America/New_York')
        now = datetime(2027, 11, 7, 1, 0, 10, tzinfo=boston, fold=1)
        snap = replace(self.s, target=now.date(), observed_on=now.date(), source_date=now.date())
        a = Readback(snap, 'a'*40, now.replace(minute=59, second=50, fold=0), now.replace(minute=59, second=50, fold=0))
        b = Readback(snap, 'a'*40, now.replace(second=3), now.replace(second=3))
        self.assertEqual(self.check(a=a, b=b, now=now), Gate.CONFIRMED)

    def test_slow_snapshot_is_stale_even_if_it_just_finished(self):
        a = replace(self.a, started_at=self.now-timedelta(minutes=3))
        self.assertEqual(self.check(a=a), Gate.STALE)

    def test_overlapping_reads_cannot_corroborate_each_other(self):
        b = replace(self.b, started_at=self.a.completed_at-timedelta(seconds=1))
        self.assertEqual(self.check(b=b), Gate.STALE)

    def test_missing_probe_start_is_not_proof_of_freshness(self):
        b = replace(self.b, started_at=None)
        self.assertEqual(self.check(b=b), Gate.STALE)

    def test_fresh_read_must_still_verify_protection(self):
        for flag in (None,False):
            read=replace(self.b,snapshot=replace(self.s,protected=flag))
            self.assertEqual(self.check(b=read),Outcome.PROTECTION)
