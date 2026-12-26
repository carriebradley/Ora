"""Synthetic text only: conflicting same-appointment RSS versions."""
import copy
import io, json, os, sys, tempfile
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
import unittest
from fetch_readings import hold_unordered_corrections, main

DAY='2027-01-25'
def record(default='Published text.',alt='Published alternate.',audio='100'):
    return {'link':'https://bible.usccb.org/bible/readings/012527.cfm',
            'sections':[{'label':'Reading 1','cite':'Acts 22:3-16','text':default,
                         'alternatives':[{'cite':'Acts 9:1-22','text':alt}]},
                        {'label':'Gospel','cite':'Mark 16:15-18','text':'Published Gospel.'}],
            'audio':audio}

class CorrectionGuardTests(unittest.TestCase):
    def test_unknown_newer_default_and_alternate_held_audio_independent(self):
        old=record()
        candidate=record('Unstamped different text.','Unstamped different alternative.','200')
        snapshot=copy.deepcopy(old)
        reasons=hold_unordered_corrections(DAY,old,candidate)
        self.assertEqual(candidate['sections'],old['sections'])
        self.assertEqual(candidate['audio'],'200')
        self.assertEqual(old,snapshot)
        self.assertEqual(len(reasons),2)
        self.assertTrue(all('possible correction' in r and 'source version' in r for r in reasons))
        self.assertFalse(any('Unstamped different' in r for r in reasons))
    def test_newly_available_alternate_not_discarded(self):
        old=record();del old['sections'][0]['alternatives']
        candidate=record(alt='Newly available option.')
        self.assertEqual(hold_unordered_corrections(DAY,old,candidate),[])
        self.assertEqual(candidate['sections'][0]['alternatives'][0]['text'],'Newly available option.')
    def test_disputed_default_with_new_alternate_layout_is_not_mixed(self):
        old=record('Synthetic default.\nOR:\nSynthetic alternative.')
        del old['sections'][0]['alternatives']
        candidate=record('Synthetic default.','Synthetic alternative.')
        self.assertEqual(len(hold_unordered_corrections(DAY,old,candidate)),1)
        self.assertEqual(candidate['sections'],old['sections'])
    def test_whitespace_only_and_identical_replay_no_warning(self):
        old=record(); candidate=record('Published\n  text.')
        self.assertEqual(hold_unordered_corrections(DAY,old,candidate),[])
        self.assertEqual(candidate['sections'][0]['text'],'Published\n  text.')
        self.assertEqual(hold_unordered_corrections(DAY,old,copy.deepcopy(old)),[])
    def test_first_fill_and_nonidentical_appointment_not_copied(self):
        old={'link':record()['link'],'sections':[],'audio':'100'}
        candidate=record()
        self.assertEqual(hold_unordered_corrections(DAY,old,candidate),[])
        old=record();candidate=record('Different appointment.')
        candidate['sections'][0]['cite']='Acts 9:1-22'
        self.assertEqual(hold_unordered_corrections(DAY,old,candidate),[])
        self.assertEqual(candidate['sections'][0]['text'],'Different appointment.')
        candidate=record('Different source.');candidate['link']='https://example.test/another.cfm'
        self.assertEqual(hold_unordered_corrections(DAY,old,candidate),[])
        self.assertEqual(candidate['sections'][0]['text'],'Different source.')
    def test_normalized_citation_and_role_same_slot(self):
        old=record(); candidate=record('Different wording.')
        candidate['sections'][0]['label']='Reading I'
        candidate['sections'][0]['cite']='Acts  22:3–16'
        self.assertEqual(len(hold_unordered_corrections(DAY,old,candidate)),1)
        self.assertEqual(candidate['sections'][0]['text'],old['sections'][0]['text'])
    def test_existing_option_absent_from_partial_list_does_not_disappear(self):
        old=record()
        old['sections'][0]['alternatives'].append({'cite':'Acts 9:1-9','text':'Second prior option.'})
        candidate=record()
        reasons=hold_unordered_corrections(DAY,old,candidate)
        self.assertEqual(candidate['sections'][0]['alternatives'],old['sections'][0]['alternatives'])
        self.assertEqual(len(reasons),1)
    def test_known_previous_copy_cannot_replace_corrected_saved(self):
        current=record('Corrected published wording.','Current alternate.','200')
        late=record('Old wording.','Old alternate.','200')
        reasons=hold_unordered_corrections(DAY,current,late)
        self.assertEqual(late['sections'],current['sections'])
        self.assertEqual(late['audio'],'200')
        self.assertEqual(len(reasons),2)

    def test_import_summary_is_separate_from_valid_archive_and_failures(self):
        for broken in (False,True):
            with self.subTest(broken=broken), tempfile.TemporaryDirectory() as directory:
                p=Path(directory);archive=p/'readings.json';feed=p/'feed.xml'
                summary=p if broken else p/'summary.md'
                archive.write_text(json.dumps({'2027-04-05':{'link':'https://bible.usccb.org/bible/readings/040527.cfm','sections':[{'label':'Gospel','cite':'John 1:1','text':'Synthetic saved.'}],'audio':'123'}}))
                feed.write_text('<rss><channel><item><link>https://bible.usccb.org/bible/readings/040527.cfm</link><description><![CDATA[<h4>Gospel <a>John 1:1</a></h4><p>Synthetic changed.</p>]]></description></item></channel></rss>')
                with patch.object(sys,'argv',['fetch_readings.py','--file',str(feed),'--out',str(archive),'--no-audio','--no-justice']),patch.dict(os.environ,{'GITHUB_STEP_SUMMARY':str(summary),'ORA_READINGS_PUBLICATION_MODE':'full'}),patch('fetch_readings.verified_feed_check',return_value=None),redirect_stdout(io.StringIO()) as log:
                    main()
                self.assertEqual(json.loads(archive.read_text())['2027-04-05']['sections'][0]['text'],'Synthetic saved.')
                self.assertIn('possible correction held',log.getvalue())
                self.assertNotIn('Synthetic changed',log.getvalue())
                if broken:self.assertIn('Could not write the correction review summary',log.getvalue())
                else:self.assertIn('2027-04-05',summary.read_text());self.assertIn('held for review',summary.read_text())


class VerifiedNavigationMigrationTests(unittest.TestCase):
    DAY='2026-12-23'
    LINK='https://bible.usccb.org/bible/readings/122326.cfm'
    CITE='Luke 1:57-66'
    BODY='Synthetic prayer passage.\nPreserve this line break.'
    DIRTY=BODY+'\nReadings for the synthetic memorial'
    CLEAN='Synthetic prayer passage. Preserve this line break.'

    def rec(self,text,link=None,label='Gospel',cite=None,audio='100'):
        return {'link':link or self.LINK,'sections':[
            {'label':'Reading 1','cite':'Synthetic 1:1','text':'Unchanged neighbor passage.'},
            {'label':label,'cite':cite or self.CITE,'text':text}], 'audio':audio}

    def pinned(self):
        import hashlib
        digest=lambda x:hashlib.sha256(' '.join(x.split()).encode()).hexdigest()
        return {(self.DAY,self.LINK,'Gospel',self.CITE):(digest(self.DIRTY),digest(self.CLEAN))}

    def test_exact_footer_removed_without_replacing_saved_formatting_and_replay(self):
        saved=self.rec(self.DIRTY);incoming=self.rec(self.CLEAN,audio='200')
        snapshot=copy.deepcopy(saved)
        with patch('fetch_readings.KNOWN_NAVIGATION_MIGRATIONS',self.pinned(),create=True),redirect_stdout(io.StringIO()) as log:
            self.assertEqual(hold_unordered_corrections(self.DAY,saved,incoming),[])
            self.assertEqual(incoming['sections'][-1]['text'],self.BODY)
            self.assertEqual(saved,snapshot)
            self.assertEqual(incoming['audio'],'200')
            self.assertEqual(incoming['sections'][0],saved['sections'][0])
            self.assertIn('navigation footer',log.getvalue())
            self.assertNotIn('Synthetic prayer',log.getvalue())
            replay=copy.deepcopy(incoming)
            self.assertEqual(hold_unordered_corrections(self.DAY,incoming,replay),[])
            late=self.rec(self.DIRTY,audio='300')
            self.assertEqual(hold_unordered_corrections(self.DAY,incoming,late),[])
            self.assertEqual(late['sections'],incoming['sections'])
            self.assertEqual(late['audio'],'300')

    def test_wrong_date_source_citation_slot_or_hash_is_held(self):
        for day,kwargs,old_body,new_body in (
            ('2026-12-24',{},self.DIRTY,self.CLEAN),
            (self.DAY,{'link':'https://example.test/elsewhere'},self.DIRTY,self.CLEAN),
            (self.DAY,{'cite':'Luke 1:57-65'},self.DIRTY,self.CLEAN),
            (self.DAY,{'label':'Reading 2'},self.DIRTY,self.CLEAN),
            (self.DAY,{},self.DIRTY+' additional text',self.CLEAN),
            (self.DAY,{},self.DIRTY,self.CLEAN+' substantive revision'),
            (self.DAY,{},self.DIRTY,self.CLEAN.replace('Synthetic','Different')),
        ):
            with self.subTest(day=day,kwargs=kwargs):
                saved=self.rec(old_body,**kwargs);incoming=self.rec(new_body,**kwargs)
                with patch('fetch_readings.KNOWN_NAVIGATION_MIGRATIONS',self.pinned(),create=True):
                    self.assertEqual(len(hold_unordered_corrections(day,saved,incoming)),1)
                self.assertEqual(incoming['sections'],saved['sections'])
        # Even an exact normalized fingerprint pair cannot authorize deletion
        # if the navigation prefix is not a distinct trailing line.
        saved=self.rec(self.DIRTY.replace('\nReadings for the',' Readings for the'))
        incoming=self.rec(self.CLEAN)
        with patch('fetch_readings.KNOWN_NAVIGATION_MIGRATIONS',self.pinned(),create=True):
            self.assertEqual(len(hold_unordered_corrections(self.DAY,saved,incoming)),1)
        self.assertEqual(incoming['sections'],saved['sections'])

    def test_missing_legacy_source_still_holds_unordered_change(self):
        saved=self.rec(self.DIRTY);incoming=self.rec(self.CLEAN)
        del saved['link'];del incoming['link']
        self.assertEqual(len(hold_unordered_corrections(self.DAY,saved,incoming)),1)
        self.assertEqual(incoming['sections'],saved['sections'])

    def test_different_alternative_layout_remains_quarantined(self):
        saved=self.rec(self.DIRTY);incoming=self.rec(self.CLEAN)
        incoming['sections'][-1]['alternatives']=[{'cite':'Luke 1:57-60','text':'Synthetic alternate.'}]
        with patch('fetch_readings.KNOWN_NAVIGATION_MIGRATIONS',self.pinned(),create=True):
            self.assertEqual(len(hold_unordered_corrections(self.DAY,saved,incoming)),1)
        self.assertEqual(incoming['sections'],saved['sections'])

if __name__=='__main__':unittest.main()
