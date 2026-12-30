from dataclasses import replace
from datetime import date
import unittest
from recovery_guard import Snapshot, Outcome, decide

class GuardTests(unittest.TestCase):
    def test_replays(self):
        wed=date(2026,12,16)
        base=Snapshot(wed,wed,wed,'','','current',False,False,False,True,protected=True)
        check=[
          ('Wednesday missed start',{},Outcome.CANDIDATE),
          ('protection off',dict(protected=False),Outcome.PROTECTION),
          ('protection unverified',dict(protected=None),Outcome.PROTECTION),
          ('too early',dict(after_deadline=False),Outcome.EARLY),
          ('queued or in progress',dict(active_import=True),Outcome.RUN),
          ('import PR remains open',dict(open_import_pr=True),Outcome.PR),
          ('cannot verify PRs',dict(open_import_pr=None),Outcome.UNKNOWN),
          ('cannot verify active runs',dict(active_import=None),Outcome.UNKNOWN),
          ('no reliable source read',dict(rss=None),Outcome.UNKNOWN),
          ('source not ready',dict(rss='',source_date=None),Outcome.SOURCE),
          ('unknown source date',dict(source_date=None),Outcome.UNKNOWN),
          ('wrong date',dict(source_date=date(2026,12,15)),Outcome.SOURCE_MISMATCH),
          ('crossed midnight',dict(observed_on=date(2026,12,17)),Outcome.SOURCE_MISMATCH),
          ('earlier import ended',dict(finished_today_attempt=True),Outcome.PRIOR),
          ('main complete, Pages behind',dict(main='current'),Outcome.PAGES),
          ('already live',dict(main='current',pages='current'),Outcome.LIVE),
          ('matching copies but RSS failed',dict(main='current',pages='current',rss=None,source_date=None),'LIVE_WITHOUT_SOURCE_CONFIRMATION'),
          ('matching copies but RSS lacks text',dict(main='current',pages='current',rss='',source_date=None),'LIVE_WITHOUT_SOURCE_CONFIRMATION'),
          ('matching copies and RSS hash but no date',dict(main='current',pages='current',source_date=None),'LIVE_WITHOUT_SOURCE_CONFIRMATION'),
          ('possible correction',dict(main='current',pages='current',rss='unreviewed'),Outcome.REVIEW),
          ('Pages ahead of main',dict(pages='current'),Outcome.REVIEW),
          ('Pages unavailable',dict(pages=None,main='current'),Outcome.UNKNOWN),
        ]
        for title,args,expected in check:
            with self.subTest(title):
                self.assertEqual(decide(replace(base,**args)),expected)

if __name__=='__main__':
    unittest.main()
