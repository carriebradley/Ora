"""Synthetic archive and feed records; no reading text is reproduced."""
import copy
import io
import json
import os
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
from fetch_readings import main, hold_unordered_appointment

DAY='2027-04-05'
LINK='https://bible.usccb.org/bible/readings/040527.cfm'
PARTS=[('Reading 1','Acts 1:1-5','Synthetic saved first.'),
       ('Responsorial Psalm','Psalm 1:1-2','Synthetic saved psalm.'),
       ('Alleluia','','Synthetic saved acclamation.'),
       ('Gospel','John 1:1-5','Synthetic saved Gospel.')]

def record(rows=PARTS,link=LINK):
    return {'link':link,'title':'Saved synthetic title','sections':[dict(label=l,cite=c,text=t) for l,c,t in rows],'audio':'100'}

def replay(old,rows,validator=None):
    html=''.join(f'<h4>{l} <a>{c}</a></h4><p>{t}</p>' for l,c,t in rows)
    with tempfile.TemporaryDirectory() as directory:
        p=Path(directory);archive=p/'readings.json';feed=p/'feed.xml';summary=p/'summary.md'
        archive.write_text(json.dumps({DAY:old}))
        feed.write_text(f'<rss><channel><item><link>{LINK}</link><title>Candidate synthetic title</title><description><![CDATA[{html}]]></description></item></channel></rss>')
        with patch.object(sys,'argv',['fetch_readings.py','--file',str(feed),'--out',str(archive),'--no-audio','--no-justice']),patch.dict(os.environ,{'GITHUB_STEP_SUMMARY':str(summary),'ORA_READINGS_PUBLICATION_MODE':'full'}),patch('fetch_readings.verified_feed_check',return_value=validator),redirect_stdout(io.StringIO()) as log:
            main()
        return json.loads(archive.read_text())[DAY],log.getvalue(),summary.read_text() if summary.exists() else ''

class AppointmentReview(unittest.TestCase):
    def test_changed_citation_in_complete_unverified_record_is_held(self):
        old=record()
        rows=PARTS[:-1]+[('Gospel','John 2:1-5','Synthetic incoming Gospel.')]
        result,log,summary=replay(old,rows)
        self.assertEqual(result,old)
        self.assertIn('possible correction held',log)
        self.assertIn('appointment identity',log)
        self.assertNotIn('Synthetic incoming Gospel',log)
        self.assertIn(DAY,summary)
    def test_changed_link_is_held_for_complete_record(self):
        old=record(link=LINK+'?source=archive')
        result,log,_=replay(old,PARTS)
        self.assertEqual(result,old)
        self.assertIn('appointment identity',log)
    def test_first_fill_and_partial_fill_still_allowed(self):
        for old in (record([]),record(PARTS[:1]),record(PARTS[:-1])):
            with self.subTest(old=old):
                result,log,_=replay(old,PARTS)
                self.assertEqual(result['sections'],record()['sections'])
                self.assertEqual(result['audio'],'100')
                self.assertNotIn('appointment identity',log)
    def test_independently_invalid_old_appointment_can_be_repaired(self):
        old=record()
        rows=PARTS[:-1]+[('Gospel','John 2:1-5','Synthetic incoming Gospel.')]
        def check(iso,rec,archive):
            return ['pin_mismatch:GOS:old'] if rec['sections'][-1]['cite']=='John 1:1-5' else []
        result,log,_=replay(old,rows,check)
        self.assertEqual(result['sections'][-1]['cite'],'John 2:1-5')
        self.assertIn('independently verified appointment repair',log)
        self.assertNotIn('appointment identity',log)
    def test_valid_prior_with_changed_unpinned_acclamation_is_held(self):
        old=record()
        rows=PARTS[:2]+[('Alleluia','Luke 1:1','Synthetic changed acclamation.')]+PARTS[3:]
        result,log,_=replay(old,rows,lambda *args:[])
        self.assertEqual(result,old)
        self.assertIn('appointment identity',log)

    def test_changed_appointment_does_not_rollback_independent_recording(self):
        old=record();old['audio_suffix']='legacy'
        incoming=record(PARTS[:-1]+[('Gospel','John 2:1-5','Synthetic incoming Gospel.')])
        incoming['audio']='200'
        snapshot=copy.deepcopy(old)
        self.assertTrue(hold_unordered_appointment(DAY,old,incoming))
        self.assertEqual(incoming['sections'],old['sections'])
        self.assertEqual(incoming['audio'],'200')
        self.assertNotIn('audio_suffix',incoming)
        self.assertEqual(old,snapshot)

    def test_printed_responsorial_alias_preserves_same_slot_and_holds_changed_body(self):
        # The official February 1, 2027 page prints “Responsorial”.
        # A spelling-only label change is not an appointment change.
        old=record();rows=[PARTS[0],('Responsorial','Psalm 1:1-2','Synthetic changed psalm.'),*PARTS[2:]]
        result,log,_=replay(old,rows)
        self.assertEqual(result['sections'][1]['text'],old['sections'][1]['text'])
        self.assertIn('possible correction held',log)
        self.assertNotIn('appointment identity',log)
        old['sections'][1]['label']='Responsorial'
        changed=PARTS[:-1]+[('Gospel','John 2:1-5','Synthetic incoming Gospel.')]
        result,log,_=replay(old,changed)
        self.assertEqual(result,old)
        self.assertIn('appointment identity',log)

    def test_bare_reading_label_is_first_reading_not_a_new_appointment(self):
        old=record();old['sections'][0]['label']='Reading'
        result,log,_=replay(old,PARTS)
        self.assertNotIn('possible correction held',log)
        self.assertEqual(result['sections'][0]['text'],old['sections'][0]['text'])
