"""Synthetic page and archive fixtures, no source reading prose."""
import copy
import datetime as dt
import unittest
from test_dated_page_schedule import U, plan, Fetcher, PRODUCTION_VERIFIED, CALENDAR
from fetch_readings import parse, verified_feed_check

ISO='2027-03-19'
DAY=dt.date.fromisoformat(ISO)
URL=U.page_url(DAY)
TITLE='Solemnity of Saint Joseph, Spouse of the Blessed Virgin Mary'
DEFAULT='Matthew 1:16, 18-21, 24a'
ALTERNATE='Luke 2:41-51a'
PARTS=[('Reading 1','2 Samuel 7:4-5a, 12-14a, 16'),
       ('Responsorial Psalm','Psalm 89:2-3, 4-5, 27 and 29'),
       ('Reading 2','Romans 4:13, 16-18, 22'),
       ('Verse Before the Gospel','Psalm 84:5'),('Gospel',DEFAULT)]
def page(parts=PARTS,alt=ALTERNATE,title=TITLE):
    parts=list(parts)+([('Or',alt)] if alt is not None else [])
    blocks=''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                   f'<p class="address"><a>{cite}</a></p></header><p>Synthetic passage {i}.</p>'
                   for i,(label,cite) in enumerate(parts))
    return (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{URL}"></head>'
            f'<body><time datetime="{ISO}">{ISO}</time><div class="b-lectionary"><h2>{title}</h2>'
            '<p>Lectionary: 543</p></div><div class="b-verse">'+blocks+'</div></body></html>')
def records(parts=PARTS):
    return {'link':URL,'title':TITLE,'sections':[dict(label=l,cite=c,text='Synthetic substantive reading '+str(i)) for i,(l,c) in enumerate(parts)]}
def expectation():
    return U.expectation_for(DAY,CALENDAR(DAY),PRODUCTION_VERIFIED,require_verified=True)

class JosephOptions(unittest.TestCase):
    def test_complete_page_recovers_five_sections_separate_gospel_preserves_audio_and_neighbor(self):
        # March 20 now has independent coverage; seed its valid completed archive
        # to prove Joseph's recovery never rewrites it or fetches it needlessly.
        next_parts=[('Reading 1','Ezekiel 37:21-28'),
                    ('Responsorial Psalm','Jeremiah 31:10, 11-12abcd, 13'),
                    ('Verse Before the Gospel','Ezekiel 18:31'),('Gospel','John 11:45-56')]
        next_record={'audio':'87654321','link':U.page_url(dt.date(2027,3,20)),
                     'title':'Saturday of the Fifth Week of Lent',
                     'sections':[dict(label=l,cite=c,text='Synthetic next-day reading '+str(i))
                                 for i,(l,c) in enumerate(next_parts)]}
        arch={ISO:{'audio':'12345678','sections':[]},'2027-03-20':next_record}
        rep,fetch=plan(ISO+'T12:00:00-04:00',arch=arch,fetch=Fetcher({URL:page()}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(rep['changed'],[ISO],rep['dates'])
        self.assertEqual(fetch.urls,[URL])
        rec=rep['candidate'][ISO];self.assertEqual(len(rec['sections']),5)
        self.assertEqual(rec['audio'],'12345678'); self.assertEqual(rep['candidate']['2027-03-20'],arch['2027-03-20'])
        gos=rec['sections'][-1]
        self.assertEqual(gos['cite'],DEFAULT)
        self.assertEqual(gos['text'],'Synthetic passage 4.')
        self.assertEqual(gos['alternatives'],[{'cite':ALTERNATE,'text':'Synthetic passage 5.'}])
        again,f=plan(ISO+'T12:00:00-04:00',arch=rep['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(again['changed'],[]);self.assertEqual(f.urls,[])
    def test_dated_wrong_missing_or_combined_options_and_acclamation_rejected(self):
        for markup in [page(alt='Luke 2:41-52'),page(alt=None),
                       page(parts=PARTS[:-1]+[('Gospel',ALTERNATE)],alt=DEFAULT),
                       page(parts=PARTS[:-1]+[('Gospel',DEFAULT+' or '+ALTERNATE)],alt=None),
                       page(parts=PARTS[:3]+[('Verse Before the Gospel','Psalm 84:6'),PARTS[-1]]),
                       page(parts=PARTS[:3]+[('Verse Before the Gospel',''),PARTS[-1]]),
                       page(title='Wrong feast with same readings')]:
            self.assertTrue(U.validate_page(U.parse_page(markup),URL,DAY,expectation(),{})[0])
    def test_good_rss_primary_or_authorized_single_alternate_with_uncited_acclamation(self):
        for g in (DEFAULT,ALTERNATE):
            rec=records(PARTS[:3]+[('Verse Before the Gospel',''),('Gospel',g)])
            self.assertEqual(U.validate_record(rec,DAY,expectation(),{}),[])
    def test_rss_alternative_identity_and_unseparated_body(self):
        rec=records()
        rec['sections'][-1]['alternatives']=[{'cite':ALTERNATE,'text':'Distinct synthetic alternative Gospel.'}]
        self.assertEqual(U.validate_record(rec,DAY,expectation(),{}),[])
        bad=copy.deepcopy(rec);bad['sections'][-1]['alternatives'][0]['cite']='Luke 2:41-52'
        self.assertTrue(U.validate_record(bad,DAY,expectation(),{}))
        bad=records();bad['sections'][-1]['text']+='\nOR:\nSynthetic unseparated option.'
        self.assertTrue(U.validate_record(bad,DAY,expectation(),{}))
        bad=records();bad['sections'][0]['alternatives']=[{'cite':'Acts 1:1-5','text':'Unexpected synthetic option.'}]
        self.assertTrue(U.validate_record(bad,DAY,expectation(),{}))
        bad=records();bad['sections'][-1]['cite']=DEFAULT+' or '+ALTERNATE
        self.assertTrue(U.validate_record(bad,DAY,expectation(),{}))

    def test_rss_headed_or_gospel_keeps_exact_options(self):
        def feed(alternative):
            blocks=''.join(f'<h4>{l} <a>{c}</a></h4><p>Synthetic passage {i}.</p>'
                           for i,(l,c) in enumerate(PARTS+[('Or',alternative)]))
            return ('<rss><channel><item><link>'+URL+'</link><title>'+TITLE+
                    '</title><description><![CDATA['+blocks+']]></description></item></channel></rss>').encode()
        parsed,_=parse(feed(ALTERNATE))
        rec=parsed[ISO]
        self.assertEqual(len(rec['sections']),5)
        self.assertEqual(rec['sections'][-1]['alternatives'][0]['cite'],ALTERNATE)
        self.assertEqual(verified_feed_check()(ISO,rec,{}),[])
        bad,_=parse(feed('Luke 2:41-52'))
        self.assertNotIn(ISO,bad)

    def test_production_feed_guard_accepts_only_valid_appointment(self):
        check=verified_feed_check()
        rec=records(PARTS[:3]+[('Verse Before the Gospel',''),PARTS[-1]])
        self.assertEqual(check(ISO,rec,{}),[])
        wrong=copy.deepcopy(rec)
        wrong['sections'][-1]['cite']='John 1:1-5'
        self.assertTrue(check(ISO,wrong,{}))
        wrong=copy.deepcopy(rec)
        wrong['sections'][3]['cite']='Psalm 84:6'
        self.assertTrue(check(ISO,wrong,{}))
