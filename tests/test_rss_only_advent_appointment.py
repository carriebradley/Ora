"""Synthetic first-fill tests for the documented 2027 Advent source conflict."""
import datetime as dt
import json
import os
import tempfile
import io
from contextlib import redirect_stdout
from unittest.mock import patch
import sys
import unittest
from pathlib import Path
from fetch_readings import verified_feed_check, main
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'/'dec11-readings-pilot'))
import evening_import as E
import usccb_dated_page as U
DAY='2027-11-29'
URL='https://bible.usccb.org/bible/readings/112927.cfm'
def record(first='Isaiah 2:1-5', gospel='Matthew 8:5-11'):
    refs=[('Reading 1',first),('Responsorial Psalm','Psalm 122:1-2, 3-4b, 4cd-5, 6-7, 8-9'),
          ('Alleluia','See Psalm 80:4'),('Gospel',gospel)]
    return dict(link=URL,title='Monday of the First Week of Advent',sections=[
        dict(label=label,cite=cite,text='Synthetic section '+str(i)+'.') for i,(label,cite) in enumerate(refs)])
class RSSOnlyAdvent(unittest.TestCase):
    def test_wrong_first_reading_rejected_on_first_fill(self):
        validate=verified_feed_check()
        self.assertTrue(any('pin_mismatch' in x for x in validate(DAY,record('Isaiah 4:2-6'),{DAY:{'sections':[],'audio':'99029'}})))
    def test_calendar_appointment_accepted_and_missing_part_refused(self):
        validate=verified_feed_check()
        rec=record()
        self.assertEqual(validate(DAY,rec,{}),[])
        rec['sections'].pop(1)
        self.assertTrue(validate(DAY,rec,{}))
    def test_wrong_gospel_rejected(self):
        self.assertTrue(verified_feed_check()(DAY,record(gospel='Matthew 4:18-22'),{}))
    def test_dated_page_remains_ineligible(self):
        p=ROOT/'tools'/'dec11-readings-pilot'
        verified=json.loads((p/'verified.json').read_text())
        self.assertNotIn(DAY,verified)
        self.assertEqual(E.verified_default_form(verified.get(DAY)),'date_not_independently_verified')
        saved={DAY:dict(sections=[],audio='99029')}
        def no_fetch(url):self.fail('unverified dated page must not be fetched')
        r=E.plan_scheduled(dt.datetime.fromisoformat(DAY+'T12:00:00-05:00'),saved,no_fetch,U.calendar_from_json(str(p/'calendar.json')),verified)
        self.assertEqual(r['candidate'],saved)
    def test_real_rss_merge_keeps_audio_and_refuses_wrong_first_fill(self):
        for first, accepted in [('Isaiah 4:2-6',False),('Isaiah 2:1-5',True)]:
            with self.subTest(first=first), tempfile.TemporaryDirectory() as directory:
                p=Path(directory); archive=p/'readings.json'; feed=p/'feed.xml'
                old={DAY:{'sections':[],'audio':'99029'},'2027-11-28':{'sections':[],'audio':'88028'}}
                archive.write_text(json.dumps(old))
                html=''.join(f'<h4>{r["label"]} <a>{r["cite"]}</a></h4><p>{r["text"]}</p>' for r in record(first)['sections'])
                feed.write_text(f'<rss><channel><item><link>{URL}</link><title>Monday of the First Week of Advent</title><description><![CDATA[{html}]]></description></item></channel></rss>')
                with patch.object(sys,'argv',['fetch_readings.py','--file',str(feed),'--out',str(archive),'--no-audio','--no-justice']),patch.dict(os.environ,{'ORA_READINGS_PUBLICATION_MODE':'full','GITHUB_STEP_SUMMARY':str(p/'summary.md')}),redirect_stdout(io.StringIO()) as log:
                    main()
                result=json.loads(archive.read_text())
                self.assertEqual(result[DAY]['audio'],'99029')
                self.assertEqual(result['2027-11-28'],old['2027-11-28'])
                if accepted:
                    self.assertEqual([r['cite'] for r in result[DAY]['sections']],[r['cite'] for r in record()['sections']])
                else:
                    self.assertEqual(result[DAY],old[DAY])
                    self.assertIn('does not match the verified readings',log.getvalue())
    def test_unpinned_neighbor_unchanged(self):
        self.assertEqual(verified_feed_check()('2027-11-30',record(),{}),[])
if __name__=='__main__':unittest.main()
