"""Synthetic appointed section boundaries; no source prose."""
import copy
import datetime as dt
import unittest
from test_dated_page_schedule import U, PRODUCTION_VERIFIED
from fetch_readings import complete_default_slots, hold_unordered_appointment

ISO='2027-03-29'
DAY=dt.date.fromisoformat(ISO)
URL=U.page_url(DAY)
TITLE='Monday in the Octave of Easter'
CAL={'title':'Monday within the Octave of Easter','rank':'Solemnity','season':'Easter Time'}
PARTS=[('Reading 1','Acts 2:14, 22-33'),
       ('Responsorial Psalm','Psalm 16:1-2a and 5, 7-8, 9-10, 11'),
       ('Sequence-- optional','Victimae paschali laudes'),
       ('Alleluia','Psalm 118:24'),('Gospel','Matthew 28:8-15')]
ROW=dict(first=PARTS[0][1],psalm=PARTS[1][1],optional_sequence=PARTS[2][1],
         acclamation=PARTS[3][1],gospel=PARTS[4][1],source=URL,source_title=TITLE)

def exp(row=ROW):
    return U.expectation_for(DAY,CAL,{**PRODUCTION_VERIFIED,ISO:row},require_verified=True)
def rec(parts=PARTS):
    return dict(link=URL,title=TITLE,audio='12345678',
                sections=[dict(label=l,cite=c,text='Synthetic substantial part '+str(i))
                          for i,(l,c) in enumerate(parts)])
def html(parts=PARTS):
    blocks=''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                   f'<p class="address"><a>{cite}</a></p></header><p>Synthetic passage {i}.</p>'
                   for i,(label,cite) in enumerate(parts))
    return (f'<html><head><title>{TITLE} | USCCB</title><link rel="canonical" href="{URL}"></head>'
            f'<body><time datetime="{ISO}">{ISO}</time><div class="b-lectionary"><h2>{TITLE}</h2>'
            '</div><div class="b-verse">'+blocks+'</div></body></html>')

class OptionalSequence(unittest.TestCase):
    def test_dated_page_retains_witnessed_optional_sequence(self):
        errors,parts=U.validate_page(U.parse_page(html()),URL,DAY,exp(),{})
        self.assertEqual(errors,[])
        self.assertEqual([x['label'] for x in parts],[l for l,_ in PARTS])
        self.assertEqual([x['cite'] for x in parts],[c for _,c in PARTS])
    def test_dated_page_missing_or_mislabeled_sequence_rejected(self):
        for parts in (PARTS[:2]+PARTS[3:],
                      PARTS[:2]+[('Sequence','Victimae paschali laudes')]+PARTS[3:],
                      PARTS[:2]+[('Sequence-- optional','Unverified alternate sequence')]+PARTS[3:],
                      PARTS[:2]+PARTS[3:]+[PARTS[2]],
                      PARTS[:3]+[PARTS[2]]+PARTS[3:]):
            self.assertTrue(U.validate_page(U.parse_page(html(parts)),URL,DAY,exp(),{})[0])
    def test_rss_may_legitimately_omit_optional_section(self):
        for parts in (PARTS,PARTS[:2]+PARTS[3:],PARTS[:2]+[('Sequence',PARTS[2][1])]+PARTS[3:]):
            self.assertEqual(U.validate_record(rec(parts),DAY,exp(),{}),[])
        wrong=rec();wrong['sections'][2]['cite']='Unverified alternate sequence'
        self.assertTrue(U.validate_record(wrong,DAY,exp(),{}))
        wrong=rec();wrong['sections'][2]['text']=''
        self.assertTrue(U.validate_record(wrong,DAY,exp(),{}))
    def test_unpinned_date_does_not_admit_sequence(self):
        row=dict(ROW);del row['optional_sequence']
        self.assertTrue(U.validate_record(rec(),DAY,exp(row),{}))
        self.assertEqual(U.validate_record(rec(PARTS[:2]+PARTS[3:]),DAY,exp(row),{}),[])
    def test_full_optional_sequence_record_protected_from_unordered_replacement(self):
        self.assertTrue(complete_default_slots(rec()))
        incoming=rec(PARTS[:2]+PARTS[3:])
        self.assertTrue(hold_unordered_appointment(ISO,rec(),incoming))
        self.assertEqual(incoming,rec(), 'later omission must retain the saved full sequence')
        self.assertFalse(complete_default_slots(rec(PARTS[:2]+[('Sequence-- optional','')]+PARTS[3:])))

    def test_bad_optional_sequence_metadata_cannot_enable_a_form(self):
        for title in ('A or B', [], None):
            row=dict(ROW,optional_sequence=title)
            self.assertFalse(exp(row).supported)
        self.assertFalse(exp(dict(ROW,source_title='')).supported)

    def test_psalm_response_options_are_not_flattened_readings(self):
        # A verse number is printed only with the first refrain. The two
        # distinct responses repeat after each stanza and remain one psalm.
        first='R. (5) Synthetic primary refrain.'
        primary='R. Synthetic primary refrain.'
        alternative='R. Synthetic alternate refrain.'
        body='\n'.join([first,'Or:',alternative,'Synthetic stanza one.',
                        primary,'OR',alternative,'Synthetic stanza two.',
                        primary,'Or',alternative])
        item=rec();item['sections'][1]['text']=body
        self.assertEqual(U.validate_record(item,DAY,exp(),{}),[])
        # March 31's first response has a tightly joined verse reference.
        # The other responses are identical; recognize only that exact prefix.
        for compact in ('R. (3b)Synthetic primary refrain.',
                        'R.(3b) Synthetic primary refrain.'):
            item=rec();item['sections'][1]['text']=body.replace(first,compact,1)
            self.assertEqual(U.validate_record(item,DAY,exp(),{}),[])
        for broken in (body.replace('R. (5) Synthetic primary refrain.','R. A different response.'),
                       body.replace('Synthetic stanza one.','Or\nSynthetic stanza one.'),
                       body.replace('R. Synthetic alternate refrain.','A separate reading.',1),
                       body.replace('R. Synthetic alternate refrain.','R. New alternative.',1),
                       body+'\nOr',
                       body.replace('(5) ','(unverified) ')):
            item=rec();item['sections'][1]['text']=broken
            self.assertIn('unseparated_psalm_option',U.validate_record(item,DAY,exp(),{}))

    def test_mandatory_gospel_and_psalm_still_required(self):
        for parts in (PARTS[:-1],PARTS[:1]+PARTS[2:],PARTS[:2]+PARTS[3:4]):
            self.assertTrue(U.validate_record(rec(parts),DAY,exp(),{}))

class ProductionOptionalSequence(unittest.TestCase):
    def test_scheduled_import_is_date_scoped_and_idempotent(self):
        from test_dated_page_schedule import plan, Fetcher
        neighbor='2027-03-30'
        saved={ISO:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=ISO+'T12:00:00-04:00'
        page=html()
        report, fetch=plan(now,arch=saved,fetch=Fetcher({URL:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[ISO],report['dates'])
        self.assertEqual(fetch.urls,[URL])
        actual=report['candidate'][ISO]
        self.assertEqual(actual['audio'],saved[ISO]['audio'])
        self.assertEqual([p['cite'] for p in actual['sections']],[c for l,c in PARTS])
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (html(PARTS[:2]+PARTS[3:]),html(PARTS[:2]+[('Sequence-- optional','Wrong title')]+PARTS[3:]),
                        page.replace('Synthetic passage 1.','Synthetic passage 1.<br>Or<br>Separate reading')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({URL:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)

    def test_production_pin_accepts_rss_with_or_without_optional_sequence(self):
        spec=U.expectation_for(DAY,CAL,PRODUCTION_VERIFIED,require_verified=True)
        self.assertTrue(spec.supported)
        self.assertEqual(U.validate_record(rec(),DAY,spec,{}),[])
        self.assertEqual(U.validate_record(rec(PARTS[:2]+PARTS[3:]),DAY,spec,{}),[])

class WednesdayOctaveSequence(unittest.TestCase):
    def test_verified_wednesday_recovery_with_compact_psalm_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-03-31';neighbor='2027-04-01';url=U.page_url(dt.date.fromisoformat(date))
        parts=[('Reading 1','Acts 3:1-10'),('Responsorial Psalm','Psalm 105:1-2, 3-4, 6-7, 8-9'),
               ('Sequence -- optional','Victimae paschali laudes'),('Alleluia','Psalm 118:24'),('Gospel','Luke 24:13-35')]
        body='R. (3b)Synthetic primary response.<br>Or<br>R. Alternate response.<br>Synthetic stanza.<br>R. Synthetic primary response.<br>Or<br>R. Alternate response.'
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Wednesday in the Octave of Easter').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        incorrect=page.replace('R. Synthetic primary response.','R. Different response.')
        rejected,_=plan(now,arch=saved,fetch=Fetcher({url:incorrect}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(rejected['candidate'],saved)

class FridayOctaveSequence(unittest.TestCase):
    def test_verified_friday_recovery_with_optional_sequence(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-02';neighbor='2027-04-03';url=U.page_url(dt.date.fromisoformat(date))
        parts=[('Reading 1','Acts 4:1-12'),('Responsorial Psalm','Psalm 118:1-2 and 4, 22-24, 25-27a'),
               ('Sequence -- optional','Victimae paschali laudes'),('Alleluia','Psalm 118:24'),('Gospel','John 21:1-14')]
        body='R. (22)Synthetic primary response.<br>Or<br>R. Alternate response.<br>Synthetic stanza.<br>R. Synthetic primary response.<br>Or<br>R. Alternate response.'
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Friday in the Octave of Easter').replace('Synthetic passage 1.',body)
        neighbor_record=rec([('Reading 1','Acts 4:13-21'),
                             ('Responsorial Psalm','Psalm 118:1 and 14-15ab, 16-18, 19-21'),
                             ('Alleluia','Psalm 118:24'),('Gospel','Mark 16:9-15')])
        neighbor_record.update(title='Saturday in the Octave of Easter',
                               link=U.page_url(dt.date.fromisoformat(neighbor)),audio='23456789')
        saved={date:{'audio':'12345678','sections':[]},neighbor:neighbor_record}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        incorrect=page.replace('R. Synthetic primary response.','R. Different response.')
        rejected,_=plan(now,arch=saved,fetch=Fetcher({url:incorrect}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(rejected['candidate'],saved)

class SaturdayOctaveSequence(unittest.TestCase):
    def test_verified_saturday_recovery_with_optional_sequence(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-03';neighbor='2027-04-04';url=U.page_url(dt.date.fromisoformat(date))
        parts=[('Reading 1','Acts 4:13-21'),('Responsorial Psalm','Psalm 118:1 and 14-15ab, 16-18, 19-21'),
               ('Sequence -- optional','Victimae paschali laudes'),('Alleluia','Psalm 118:24'),('Gospel','Mark 16:9-15')]
        body='R. (21a)Synthetic primary response.<br>Or<br>R. Alternate response.<br>Synthetic stanza.<br>R. Synthetic primary response.<br>Or<br>R. Alternate response.'
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Saturday in the Octave of Easter').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        incorrect=page.replace('R. Synthetic primary response.','R. Different response.')
        rejected,_=plan(now,arch=saved,fetch=Fetcher({url:incorrect}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(rejected['candidate'],saved)


class RepeatedPsalmResponse(unittest.TestCase):
    def test_only_explicit_numeric_reference_allows_parenthetical_edge_space(self):
        first='R. ( 5a) Synthetic primary response.'
        primary='R. Synthetic primary response.'
        other='R. Synthetic alternate response.'
        body='\n'.join([first,'Or',other]+
                       ['Synthetic stanza.',primary,'Or',other]*3)
        self.assertTrue(U.repeated_response_options(body,'5a',True))
        self.assertTrue(U.repeated_response_options(body.replace('( 5a)','(5a )'),'5a',True))
        self.assertTrue(U.repeated_response_options(body.replace('( 5a)','( 5a )'),'5a',True))
        self.assertFalse(U.repeated_response_options(body))
        for wrong in ('( 5b)','( 5 a)','( 5a additional words)','( 5a,6)','( )','( 5a)(5a)'):
            self.assertFalse(U.repeated_response_options(body.replace('( 5a)',wrong),'5a',True),wrong)
        self.assertFalse(U.repeated_response_options(body.replace('Synthetic stanza.\nR. Synthetic primary','Synthetic stanza.\nR. Synthetic changed',1),'5a',True))
        self.assertFalse(U.repeated_response_options(body.replace('( 5a)','( Mark 16:15)'),'Mark 16:15',True))
        self.assertTrue(U.repeated_response_options(body.replace('( 5a)','(Mark 16:15)'),'Mark 16:15',True))

    def test_november_three_numeric_psalm_reference_and_four_pairs(self):
        from test_dated_page_schedule import plan, Fetcher, CALENDAR
        iso='2027-11-03';neighbor='2027-11-04';day=dt.date.fromisoformat(iso)
        url=U.page_url(day);title='Wednesday of the Thirty-first Week of Ordinary Time'
        parts=[('Reading 1','Romans 13:8-10'),('Responsorial Psalm','Psalm 112:1b-2, 4-5, 9'),
               ('Alleluia','1 Peter 4:14'),('Gospel','Luke 14:25-33')]
        self.assertEqual(PRODUCTION_VERIFIED[iso]['psalm_response_pairs'],4)
        self.assertEqual(PRODUCTION_VERIFIED[iso]['psalm_response_reference'],'5a')
        self.assertEqual(CALENDAR(day)['rank'],'Weekday')
        primary='R. Synthetic primary response.'
        other='R. Synthetic alternate response.'
        pair='<br>Or<br>'+other
        body='R. ( 5a) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,iso).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={iso:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=iso+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[iso],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][iso]
        self.assertEqual(record['audio'],saved[iso]['audio'])
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        self.assertEqual(record['sections'][1]['text'],U.parse_page(page).sections[1]['text'])
        self.assertIn('( 5a)',record['sections'][1]['text'])
        self.assertEqual(record['sections'][1]['text'].splitlines().count('Or'),4)
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['candidate'],report['candidate'])
        self.assertEqual(fetch.urls,[])
        for bad in (page.replace('( 5a)','( 5b)'),page.replace('( 5a)','( 5 a)'),
                    page.replace(pair,'',1),page.replace(other,'R. Wrong refrain.',1),
                    page.replace('Psalm 112:1b-2, 4-5, 9','Psalm 111:1-3'),
                    page.replace(title,'Wednesday of the Thirtieth Week of Ordinary Time'),
                    page.replace('Synthetic passage 3.','Synthetic first gospel.<br>Or<br>Wrong gospel.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:bad}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        exp=U.expectation_for(day,CALENDAR(day),PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single authorized synthetic refrain.'
        self.assertEqual(U.validate_record(rss,day,exp,{}),[])

    def test_verified_ordinary_weekday_repeated_response_options(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-14';neighbor='2027-04-15';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        parts=[('Reading 1','Acts 8:1b-8'),('Responsorial Psalm','Psalm 66:1-3a, 4-5, 6-7a'),
               ('Alleluia','See John 6:40'),('Gospel','John 6:35-40')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair=' <br>Or<br>'+alternate
        body='R. (1)Synthetic primary response.'+pair+(' <br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Wednesday of the Third Week of Easter').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),
                        page.replace(alternate,'R. Different response.',1),
                        page.replace(body,'Synthetic substantial psalm.'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Wednesday of the 3rd Week of Easter','rank':'Weekday','season':'Easter Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        self.assertTrue(spec.supported)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])
        rss['sections'][1]['text']='Distinct text\nOr\nUnverified alternate psalm.'
        self.assertIn('unseparated_psalm_option',U.validate_record(rss,day,spec,{}))
        for bad in (True, 1, '4', -1, 21, None):
            row=dict(PRODUCTION_VERIFIED[date],psalm_response_pairs=bad)
            self.assertFalse(U.expectation_for(day,cal,{date:row},require_verified=True).supported)

    def test_april_sixteen_named_psalm_response_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-16';neighbor='2027-04-17';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        parts=[('Reading 1','Acts 9:1-20'),('Responsorial Psalm','Psalm 117:1bc, 2'),
               ('Alleluia','John 6:56'),('Gospel','John 6:52-59')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (Mark 16:15) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*2
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Friday of the Third Week of Easter').replace('Synthetic passage 1.',body)
        # April 17 now has independently verified coverage. Use a complete
        # neighboring record and prove the April 16 import retains it unchanged.
        neighbor_record=rec([('Reading I','Acts 9:31-42'),
                            ('Responsorial Psalm','Psalm 116:12-13, 14-15, 16-17'),
                            ('Alleluia','See John 6:63c, 68c'),('Gospel','John 6:60-69')])
        neighbor_record.update(link=U.page_url(dt.date.fromisoformat(neighbor)),
                               title='Saturday of the Third Week of Easter',audio='23456789')
        saved={date:{'audio':'12345678','sections':[]},neighbor:neighbor_record}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        self.assertEqual(record['sections'][1]['text'].count('Or'),3)
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(Mark 16:15)','(Mark 16:14)'),
                        page.replace('(Mark 16:15) ',''),
                        page.replace('(Mark 16:15)','(1)'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Friday of the 3rd Week of Easter','rank':'Weekday','season':'Easter Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])
        for bad in (True, '', 'unverified wording', None):
            row=dict(PRODUCTION_VERIFIED[date],psalm_response_reference=bad)
            self.assertFalse(U.expectation_for(day,cal,{date:row},require_verified=True).supported)
        row=dict(PRODUCTION_VERIFIED[date]);del row['psalm_response_pairs']
        self.assertFalse(U.expectation_for(day,cal,{date:row},require_verified=True).supported)

    def test_april_seventeen_repeated_psalm_responses(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-17';neighbor='2027-04-18';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        parts=[('Reading I','Acts 9:31-42'),('Responsorial Psalm','Psalm 116:12-13, 14-15, 16-17'),
               ('Alleluia','See John 6:63c, 68c'),('Gospel','John 6:60-69')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (12) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Saturday of the Third Week of Easter').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('Acts 9:31-42','Acts 9:31-41'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Saturday of the 3rd Week of Easter','rank':'Weekday','season':'Easter Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_april_nineteen_exact_see_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-19';neighbor='2027-04-20';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        parts=[('Reading I','Acts 11:1-18'),('Responsorial Psalm','Psalm 42:2-3; 43:3, 4'),
               ('Alleluia','John 10:14'),('Gospel','John 10:1-10')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (see 3a) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Monday of the Fourth Week of Easter').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(see 3a)','(see 3b)'),page.replace('(see 3a) ',''),
                        page.replace('(see 3a)','(3a)'),
                        page.replace('Psalm 42:2-3; 43:3, 4','Psalm 42:2-3; 43:3'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Monday of the 4th Week of Easter','rank':'Weekday','season':'Easter Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])
        for bad in ('see arbitrary wording','see 3a extra','see 3a or 4',True):
            row=dict(PRODUCTION_VERIFIED[date],psalm_response_reference=bad)
            self.assertFalse(U.expectation_for(day,cal,{date:row},require_verified=True).supported)

    def test_april_twenty_one_repeated_psalm_responses(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-21';neighbor='2027-04-22';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        parts=[('Reading I','Acts 12:24—13:5a'),('Responsorial Psalm','Psalm 67:2-3, 5, 6 and 8'),
               ('Alleluia','John 8:12'),('Gospel','John 12:44-50')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (4) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Wednesday of the Fourth Week of Easter').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('Acts 12:24—13:5a','Acts 12:24—13:4'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Wednesday of the 4th Week of Easter','rank':'Weekday','season':'Easter Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_april_twenty_three_exact_compound_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-23';neighbor='2027-04-24';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        parts=[('Reading I','Acts 13:26-33'),('Responsorial Psalm','Psalm 2:6-7, 8-9, 10-11ab'),
               ('Alleluia','John 14:6'),('Gospel','John 14:1-6')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (7bc) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Friday of the Fourth Week of Easter').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(7bc)','(7ab)'),page.replace('(7bc) ',''),
                        page.replace('(7bc)','(7b)'),
                        page.replace('Psalm 2:6-7, 8-9, 10-11ab','Psalm 2:6-7, 8-9'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Friday of the 4th Week of Easter','rank':'Weekday','season':'Easter Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])
        for bad in ('7ba','7bcd','7xy','7bc extra',True):
            row=dict(PRODUCTION_VERIFIED[date],psalm_response_reference=bad)
            self.assertFalse(U.expectation_for(day,cal,{date:row},require_verified=True).supported)
        row=dict(PRODUCTION_VERIFIED[date]);del row['psalm_response_reference']
        unpinned,_=plan(now,arch=saved,fetch=Fetcher({url:page}),verified={**PRODUCTION_VERIFIED,date:row})
        self.assertEqual(unpinned['candidate'],saved)

    def test_april_twenty_five_sunday_repeated_psalm_responses(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-25';neighbor='2027-04-26';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        parts=[('Reading I','Acts 9:26-31'),('Responsorial Psalm','Psalm 22:26-27, 28, 30, 31-32'),
               ('Reading II','1 John 3:18-24'),('Alleluia','John 15:4a, 5b'),('Gospel','John 15:1-8')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (26a) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*4
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Fifth Sunday of Easter').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),5)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('Acts 9:26-31','1 Peter 5:5b-14'),
                        page.replace('Synthetic passage 4.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'5th Sunday of Easter','rank':'Sunday','season':'Easter Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])
        missing_second=copy.deepcopy(record);del missing_second['sections'][2]
        self.assertTrue(U.validate_record(missing_second,day,spec,{}))

    def test_april_twenty_seven_exact_see_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-27';neighbor='2027-04-28';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        parts=[('Reading I','Acts 14:19-28'),('Responsorial Psalm','Psalm 145:10-11, 12-13ab, 21'),
               ('Alleluia','See Luke 24:46, 26'),('Gospel','John 14:27-31a')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (see 12) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Tuesday of Fifth Week of Easter').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(see 12)','(see 13)'),page.replace('(see 12) ',''),
                        page.replace('(see 12)','(12)'),
                        page.replace('Psalm 145:10-11, 12-13ab, 21','Psalm 145:10-11, 12-13ab'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Tuesday of the 5th Week of Easter','rank':'Weekday','season':'Easter Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])
        for bad in ('see arbitrary wording','see 3a extra','see 3a or 4',True):
            row=dict(PRODUCTION_VERIFIED[date],psalm_response_reference=bad)
            self.assertFalse(U.expectation_for(day,cal,{date:row},require_verified=True).supported)

    def test_june_first_memorial_exact_see_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-06-01';neighbor='2027-06-02';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        parts=[('Reading I','Tobit 2:9-14'),('Responsorial Psalm','Psalm 112:1-2, 7-8, 9'),
               ('Alleluia','See Ephesians 1:17-18'),('Gospel','Mark 12:13-17')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (see 7c) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,'Memorial of Saint Justin, Martyr').replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(see 7c)','(see 7b)'),page.replace('(see 7c) ',''),
                        page.replace('(see 7c)','(7c)'),
                        page.replace('Psalm 112:1-2, 7-8, 9','Psalm 112:1-2, 7-8'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Saint Justin, Martyr','rank':'Memorial','season':'Ordinary Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])
        for bad in ('see arbitrary wording','see 3a extra','see 3a or 4',True):
            row=dict(PRODUCTION_VERIFIED[date],psalm_response_reference=bad)
            self.assertFalse(U.expectation_for(day,cal,{date:row},require_verified=True).supported)

    def test_june_sixteen_weekday_exact_numeric_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-06-16';neighbor='2027-06-17';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        title='Wednesday of the Eleventh Week in Ordinary Time'
        parts=[('Reading I','2 Corinthians 9:6-11'),('Responsorial Psalm','Psalm 112:1bc-2, 3-4, 9'),
               ('Alleluia','John 14:23'),('Gospel','Matthew 6:1-6, 16-18')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (1b) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        # Scope this regression to the target pin and an unverified neighbor.
        verified={key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(1b)','(1a)'),page.replace('(1b) ',''),
                        page.replace('Psalm 112:1bc-2, 3-4, 9','Psalm 112:1bc-2, 3-4'),
                        page.replace(title,'Thursday of the Eleventh Week in Ordinary Time'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=verified)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Wednesday of the 11th Week in Ordinary Time','rank':'Weekday','season':'Ordinary Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_june_seventeen_weekday_exact_numeric_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-06-17';neighbor='2027-06-18';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        title='Thursday of the Eleventh Week in Ordinary Time'
        parts=[('Reading I','2 Corinthians 11:1-11'),('Responsorial Psalm','Psalm 111:1b-2, 3-4, 7-8'),
               ('Alleluia','Romans 8:15bc'),('Gospel','Matthew 6:7-15')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (7a) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        # Scope this regression to the target pin and an unverified neighbor.
        verified={key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(7a)','(7b)'),page.replace('(7a) ',''),
                        page.replace('Psalm 111:1b-2, 3-4, 7-8','Psalm 111:1b-2, 3-4'),
                        page.replace(title,'Friday of the Eleventh Week in Ordinary Time'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=verified)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Thursday of the 11th Week in Ordinary Time','rank':'Weekday','season':'Ordinary Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_september_five_sunday_exact_numeric_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-09-05';neighbor='2027-09-06';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        title='Twenty-third Sunday in Ordinary Time'
        parts=[('Reading I','Isaiah 35:4-7a'),('Responsorial Psalm','Psalm 146:6-7, 8-9, 9-10'),
               ('Reading II','James 2:1-5'),('Alleluia','Cf. Matthew 4:23'),('Gospel','Mark 7:31-37')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (1b) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        # Scope this regression to the target pin and an unverified neighbor.
        verified={key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(1b)','(1a)'),page.replace('(1b) ',''),
                        page.replace('Psalm 146:6-7, 8-9, 9-10','Psalm 146:6-7, 8-9'),
                        page.replace(title,'Twenty-fourth Sunday in Ordinary Time'),
                        page.replace('James 2:1-5','Romans 8:14-17'),
                        page.replace('Isaiah 35:4-7a','Isaiah 35:4-7'),
                        page.replace('Synthetic passage 4.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=verified)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'23rd Sunday in Ordinary Time','rank':'Sunday','season':'Ordinary Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_june_twenty_sunday_exact_numeric_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-06-20';neighbor='2027-06-21';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        title='Twelfth Sunday in Ordinary Time'
        parts=[('Reading I','Job 38:1, 8-11'),('Responsorial Psalm','Psalm 107:23-24, 25-26, 28-29, 30-31'),
               ('Reading II','2 Corinthians 5:14-17'),('Alleluia','Luke 7:16'),('Gospel','Mark 4:35-41')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (1b) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*4
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        # Scope this regression to the target pin and an unverified neighbor.
        verified={key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),5)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(1b)','(1a)'),page.replace('(1b) ',''),
                        page.replace('Psalm 107:23-24, 25-26, 28-29, 30-31','Psalm 107:23-24, 25-26'),
                        page.replace(title,'Thirteenth Sunday in Ordinary Time'),
                        page.replace('2 Corinthians 5:14-17','Romans 8:14-17'),
                        page.replace('Job 38:1, 8-11','Job 38:1'),
                        page.replace('Synthetic passage 4.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=verified)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'12th Sunday in Ordinary Time','rank':'Sunday','season':'Ordinary Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_june_twenty_three_weekday_exact_numeric_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-06-23';neighbor='2027-06-24';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        title='Wednesday of the Twelfth Week in Ordinary Time'
        parts=[('Reading I','Genesis 15:1-12, 17-18'),('Responsorial Psalm','Psalm 105:1-2, 3-4, 6-7, 8-9'),
               ('Alleluia','John 15:4a, 5b'),('Gospel','Matthew 7:15-20')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (8a) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*4
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        # Scope this regression to the target pin and an unverified neighbor.
        verified={key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),5)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(8a)','(8b)'),page.replace('(8a) ',''),
                        page.replace('Psalm 105:1-2, 3-4, 6-7, 8-9','Psalm 105:1-2, 3-4'),
                        page.replace(title,'Thursday of the Twelfth Week in Ordinary Time'),
                        page.replace('Genesis 15:1-12, 17-18','Genesis 15:1-12'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=verified)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Wednesday of the 12th Week in Ordinary Time','rank':'Weekday','season':'Ordinary Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_july_eight_weekday_exact_numeric_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-07-08';neighbor='2027-07-09';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        title='Thursday of the Fourteenth Week in Ordinary Time'
        parts=[('Reading I','Genesis 44:18-21, 23b-29; 45:1-5'),('Responsorial Psalm','Psalm 105:16-17, 18-19, 20-21'),
               ('Alleluia','Mark 1:15'),('Gospel','Matthew 10:7-15')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (5a) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        # Scope this regression to the target pin and an unverified neighbor.
        verified={key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(5a)','(5b)'),page.replace('(5a) ',''),
                        page.replace('Psalm 105:16-17, 18-19, 20-21','Psalm 105:16-17, 18-19'),
                        page.replace(title,'Friday of the Fourteenth Week in Ordinary Time'),
                        page.replace('Genesis 44:18-21, 23b-29; 45:1-5','Genesis 44:18-21, 23b-29'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=verified)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Thursday of the 14th Week in Ordinary Time','rank':'Weekday','season':'Ordinary Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_november_thirteen_cabrini_memorial_exact_numeric_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-11-13';neighbor='2027-11-14';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        title='Memorial of Saint Frances Xavier Cabrini, Virgin [In the Dioceses of the United States]'
        parts=[('Reading I','Wisdom 18:14-16; 19:6-9'),('Responsorial Psalm','Psalm 105:2-3, 36-37, 42-43'),
               ('Alleluia','See 2 Thessalonians 2:14'),('Gospel','Luke 18:1-8')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (5a) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        # Scope this regression to the target pin and an unverified neighbor.
        verified={key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(5a)','(5b)'),page.replace('(5a) ',''),
                        page.replace('Psalm 105:2-3, 36-37, 42-43','Psalm 105:2-3, 36-37'),
                        page.replace(title,'Memorial of Saint Martin of Tours, Bishop'),
                        page.replace('Wisdom 18:14-16; 19:6-9','Wisdom 18:14-16'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=verified)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Saint Frances Xavier Cabrini, Virgin','rank':'Memorial','season':'Ordinary Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_july_one_weekday_exact_numeric_reference(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-07-01';neighbor='2027-07-02';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        title='Thursday of the Thirteenth Week in Ordinary Time'
        parts=[('Reading I','Genesis 22:1b-19'),('Responsorial Psalm','Psalm 115:1-2, 3-4, 5-6, 8-9'),
               ('Alleluia','2 Corinthians 5:19'),('Gospel','Matthew 9:1-8')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (9) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*4
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        # Scope this regression to the target pin and an unverified neighbor.
        verified={key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),5)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('(9)','(10)'),page.replace('(9)','(9a)'),page.replace('(9) ',''),
                        page.replace('Psalm 115:1-2, 3-4, 5-6, 8-9','Psalm 115:1-2, 3-4'),
                        page.replace(title,'Friday of the Thirteenth Week in Ordinary Time'),
                        page.replace('Genesis 22:1b-19','Genesis 22:1b'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=verified)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Thursday of the 13th Week in Ordinary Time','rank':'Weekday','season':'Ordinary Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])
        for bad in ('9xy','9 extra','9 or 10',True,''):
            row=dict(PRODUCTION_VERIFIED[date],psalm_response_reference=bad)
            self.assertFalse(U.expectation_for(day,cal,{date:row},require_verified=True).supported)
        # A different valid bare verse must still fail the exact date pin.
        wrong=dict(PRODUCTION_VERIFIED[date],psalm_response_reference='10')
        rejected,_=plan(now,arch=saved,fetch=Fetcher({url:page}),verified={**verified,date:wrong})
        self.assertEqual(rejected['candidate'],saved)

    def test_april_twenty_nine_memorial_dated_refrains(self):
        from test_dated_page_schedule import plan, Fetcher
        date='2027-04-29';neighbor='2027-04-30';day=dt.date.fromisoformat(date)
        url=U.page_url(day)
        title='Memorial of Saint Catherine of Siena, Virgin and Doctor of the Church'
        parts=[('Reading I','Acts 15:7-21'),('Responsorial Psalm','Psalm 96:1-2a, 2b-3, 10'),
               ('Alleluia','John 10:27'),('Gospel','John 15:9-11')]
        primary='R. Synthetic primary response.'
        alternate='R. Synthetic alternate response.'
        pair='<br>Or<br>'+alternate
        body='R. (3) Synthetic primary response.'+pair+('<br>Synthetic stanza.<br>'+primary+pair)*3
        page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
        saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
        now=date+'T12:00:00-04:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[date],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][date]
        self.assertEqual(record['audio'],saved[date]['audio'])
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in parts])
        self.assertEqual(record['sections'][1]['text'].count('Or'),4)
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                        page.replace('Acts 15:7-21','Acts 14:19-28'),page.replace(title,'Thursday of Fifth Week of Easter'),
                        page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)
        cal={'title':'Saint Catherine of Siena, Virgin and Doctor','rank':'Memorial','season':'Easter Time'}
        spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
        rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
        self.assertEqual(U.validate_record(rss,day,spec,{}),[])

    def test_may_first_third_fifth_seventh_tenth_and_fourteenth_dated_refrains(self):
        from test_dated_page_schedule import plan, Fetcher
        cases=[
            ('2027-05-01','2027-05-02','Saturday of the Fifth Week of Easter','Saturday of the 5th Week of Easter','Weekday',4,'2a',
             ['Acts 16:1-10','Psalm 100:1b-2, 3, 5','Colossians 3:1','John 15:18-21']),
            ('2027-05-03','2027-05-04','Feast of Saints Philip and James, Apostles','Saints Philip and James, Apostles','Feast',3,'5',
             ['1 Corinthians 15:1-8','Psalm 19:2-3, 4-5','John 14:6b, 9c','John 14:6-14']),
            ('2027-05-05','2027-05-06','Wednesday of the Sixth Week of Easter','Wednesday of the 6th Week of Easter','Weekday',5,None,
             ['Acts 17:15, 22—18:1','Psalm 148:1-2, 11-12, 13, 14','John 14:16','John 16:12-15']),
            ('2027-05-07','2027-05-08','Friday of the Sixth Week of Easter','Friday of the 6th Week of Easter','Weekday',4,'8a',
             ['Acts 18:9-18','Psalm 47:2-3, 4-5, 6-7','See Luke 24:46, 26','John 16:20-23']),
            ('2027-05-10','2027-05-11','Monday of the Seventh Week of Easter','Monday of the 7th Week of Easter','Weekday',4,'33a',
             ['Acts 19:1-8','Psalm 68:2-3ab, 4-5acd, 6-7ab','Colossians 3:1','John 16:29-33']),
            ('2027-05-14','2027-05-15','Feast of Saint Matthias, Apostle','Saint Matthias, Apostle','Feast',5,'8',
             ['Acts 1:15-17, 20-26','Psalm 113:1-2, 3-4, 5-6, 7-8','See John 15:16','John 15:9-17']),
        ]
        for date,neighbor,title,cal_title,rank,count,ref,cites in cases:
            with self.subTest(date=date):
                day=dt.date.fromisoformat(date);url=U.page_url(day)
                parts=list(zip(['Reading 1','Responsorial Psalm','Alleluia','Gospel'],cites))
                primary='R. Synthetic primary response.'
                alternate='R. Synthetic alternate response.'
                pair='<br>Or<br>'+alternate
                body=(f'R. ({ref}) Synthetic primary response.' if ref else primary)+pair+('<br>Synthetic stanza.<br>'+primary+pair)*(count-1)
                page=html(parts).replace(ISO,date).replace(URL,url).replace(TITLE,title).replace('Synthetic passage 1.',body)
                saved={date:{'audio':'12345678','sections':[]},neighbor:{'audio':'23456789','sections':[]}}
                now=date+'T12:00:00-04:00'
                report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
                self.assertEqual(report['changed'],[date],report['dates'])
                self.assertEqual(fetch.urls,[url])
                record=report['candidate'][date]
                self.assertEqual(record['audio'],saved[date]['audio'])
                self.assertEqual([s['cite'] for s in record['sections']],cites)
                self.assertEqual(record['sections'][1]['text'].count('Or'),count)
                self.assertEqual(report['candidate'][neighbor],saved[neighbor])
                repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
                self.assertEqual(repeat['changed'],[])
                self.assertEqual(fetch.urls,[])
                for invalid in (page.replace(pair,'',1),page.replace(alternate,'R. Different response.',1),
                                page.replace(cites[0],'Acts 14:19-28'),page.replace(title,'Unrelated feast'),
                                page.replace('Synthetic passage 3.','First gospel.<br>Or<br>Unverified alternative.')):
                    rejected,_=plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
                    self.assertEqual(rejected['candidate'],saved)
                cal={'title':cal_title,'rank':rank,'season':'Easter Time'}
                spec=U.expectation_for(day,cal,PRODUCTION_VERIFIED,require_verified=True)
                rss=copy.deepcopy(record);rss['sections'][1]['text']='Single legitimate synthetic psalm response.'
                self.assertEqual(U.validate_record(rss,day,spec,{}),[])

class DatedUnseparatedOptions(unittest.TestCase):
    """July 11 source joins two second-reading forms into one body."""
    def test_unseparated_non_psalm_choices_fail_closed_for_verified_dated_pages(self):
        date=dt.date(2027,7,11)
        url=U.page_url(date)
        title='Fifteenth Sunday in Ordinary Time'
        cal={'title':'15th Sunday in Ordinary Time','rank':'Sunday','season':'Ordinary Time'}
        row=dict(first='Amos 7:12-15',psalm='Psalm 85:9-10, 11-12, 13-14',
                 second='Ephesians 1:3-14 or 1:3-10',
                 acclamation='Cf. Ephesians 1:17-18',gospel='Mark 6:7-13',
                 source=url,source_title=title)
        def page(row, marker=False):
            refs=[row[k] for k in ('first','psalm','second','acclamation','gospel')]
            parts=[('Reading I',refs[0]),('Responsorial Psalm',refs[1]),
                   ('Reading II',refs[2]),('Alleluia',refs[3]),('Gospel',refs[4])]
            body=''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic passage {i}.</p>'
                         + ('<p>Or</p><p>Synthetic shorter passage.</p>' if marker and i==2 else '')
                         for i,(label,cite) in enumerate(parts))
            return (f'<html><head><title>{title} | USCCB</title>'
                    f'<link rel="canonical" href="{url}"></head><body>'
                    f'<time datetime="{date}">{date}</time><h2>{title}</h2>'
                    f'<div class="b-verse">{body}</div></body></html>')
        def verify(row, marker=False):
            expectation=U.expectation_for(date,cal,{date.isoformat():row},require_verified=True)
            self.assertTrue(expectation.supported)
            return U.validate_page(U.parse_page(page(row,marker)),url,date,expectation,{})[0]
        self.assertIn('unseparated_dated_option:reading2',verify(row,True))
        self.assertIn('unseparated_dated_option:reading2',verify(row,False))
        single=dict(row,second='Ephesians 1:3-14')
        self.assertIn('unseparated_dated_option:reading2',verify(single,True))
        self.assertEqual(verify(single,False),[])
        # Do not change RSS validation or ordinary single-form readings.
        rss=dict(link=url,title=title,sections=U.parse_page(page(single)).sections)
        expectation=U.expectation_for(date,cal,{date.isoformat():single},require_verified=True)
        self.assertEqual(U.validate_record(rss,date,expectation,{}),[])
        from test_dated_page_schedule import plan, Fetcher
        iso=date.isoformat()
        saved={iso:dict(audio='12345678',sections=[]),
               '2027-07-12':dict(audio='23456789',sections=[])}
        report, fetch=plan(iso+'T12:00:00-04:00',arch=saved,
                          fetch=Fetcher({url:page(row,True)}),
                          verified={iso:row},calendar=lambda day: cal if day==date else None)
        self.assertEqual(fetch.urls,[url])
        self.assertEqual(report['changed'],[])
        self.assertEqual(report['candidate'],saved)

    def test_recurring_psalm_refrains_still_valid_for_dated_pages(self):
        mark='<p>R. (5) Synthetic primary refrain.<br>Or<br>R. Synthetic alternate refrain.<br>Synthetic stanza.<br>R. Synthetic primary refrain.<br>Or<br>R. Synthetic alternate refrain.</p>'
        source=html().replace('<p>Synthetic passage 1.</p>',mark)
        self.assertEqual(U.validate_page(U.parse_page(source),URL,DAY,exp(),{})[0],[])
