"""Synthetic fixtures for the observed separately headed December 21 OR."""
import unittest
from fetch_readings import parse, hold_unordered_corrections
from xml.sax.saxutils import escape

DAY='2026-12-21'
BASE=[('Reading 1','Song of Songs 2:8-14','Synthetic primary reading.'),
      ('Or','Zephaniah 3:14-18a','Synthetic alternate reading.'),
      ('Responsorial Psalm','Psalm 33:2-3, 11-12, 20-21','Synthetic psalm wording.'),
      ('Alleluia','','Synthetic substantial acclamation.'),
      ('Gospel','Luke 1:39-45','Synthetic Gospel wording.')]

def feed(rows,date='122126',suffix=''):
    html=''.join(f'<h4>{escape(label)} <a>{escape(cite)}</a></h4><p>{escape(text)}</p>' for label,cite,text in rows)
    html+=suffix
    return f'<rss><channel><item><link>https://bible.usccb.org/bible/readings/{date}.cfm</link><description><![CDATA[{html}]]></description></item></channel></rss>'.encode()

class Alternate(unittest.TestCase):
    def test_explicit_or_is_nested_with_its_primary(self):
        parts=parse(feed(BASE))[0][DAY]['sections']
        self.assertEqual(len(parts),4)
        self.assertEqual(parts[0]['alternatives'],[{'cite':BASE[1][1],'text':BASE[1][2]}])
        self.assertEqual(parts[0]['text'],BASE[0][2])
        self.assertEqual(parts[-1]['text'],BASE[-1][2])
    def test_primary_only_accepted_no_fabrication(self):
        parts=parse(feed(BASE[:1]+BASE[2:]))[0][DAY]['sections']
        self.assertEqual(len(parts),4)
        self.assertNotIn('alternatives',parts[0])
    def test_unexpected_empty_or_misplaced_alternative_refused(self):
        for rows in (BASE[:1]+[('Or','Genesis 1:1','Wrong appointment.')]+BASE[2:],
                     BASE[:1]+[('Or',BASE[1][1],'')]+BASE[2:],
                     BASE[:1]+BASE[2:]+[BASE[1]],
                     BASE[:2]+[BASE[1]]+BASE[2:]):
            with self.subTest(rows=rows):
                self.assertNotIn(DAY,parse(feed(rows))[0])
    def test_unverified_neighbor_not_reinterpreted(self):
        self.assertEqual(parse(feed(BASE,'122026'))[0]['2026-12-20']['sections'][1]['label'],'Or')
    def test_unordered_changed_gospel_does_not_replace_saved(self):
        old=parse(feed(BASE))[0][DAY]
        new=parse(feed(BASE[:-1]+[('Gospel',BASE[-1][1],'Synthetic different Gospel.')]))[0][DAY]
        self.assertEqual(len(hold_unordered_corrections(DAY,old,new)),1)
        self.assertEqual(old['sections'],new['sections'])

    def test_future_memorial_pair_has_its_own_pins(self):
        rows=[('Reading I','2 Timothy 1:1-8','Synthetic primary.'),
              ('Or:','Titus 1:1-5','Synthetic alternate.'),
              ('Responsorial Psalm','Psalm 96:1-2a, 2b-3, 7-8a, 10','Synthetic psalm.'),
              ('Alleluia','See Matthew 11:25','Synthetic acclamation.'),
              ('Gospel','Mark 3:31-35','Synthetic Gospel.')]
        parts=parse(feed(rows,'012627'))[0]['2027-01-26']['sections']
        self.assertEqual(len(parts),4)
        self.assertEqual(parts[0]['alternatives'],[{'cite':'Titus 1:1-5','text':'Synthetic alternate.'}])
        self.assertNotIn('2027-01-26',parse(feed(BASE,'012627'))[0])
    def test_metadata_link_is_not_gospel_text(self):
        footer='</div><ul class="nested"><li>Readings for the <a href="https://bible.usccb.org/bible/readings/1221-memorial-peter-canisius.cfm" class="item" hreflang="en">Optional Memorial</a></li></ul><br><p>Lectionary for Mass</p>'
        parts=parse(feed(BASE,suffix=footer))[0][DAY]['sections']
        self.assertEqual(parts[-1]['text'],BASE[-1][2])
    def test_nonmatching_list_preserved_not_silently_removed(self):
        for footer in ('<ul class="nested"><li>Ordinary list content.</li></ul>',
                       '</div><ul class="nested"><li>Readings for the <a href="https://bible.usccb.org/bible/readings/1222-memorial-other.cfm">Different date link.</a></li></ul>'):
            parts=parse(feed(BASE,suffix=footer))[0][DAY]['sections']
            self.assertNotEqual(parts[-1]['text'],BASE[-1][2])

    def test_leading_hyphen_same_date_memorial_navigation_is_not_gospel(self):
        rows=[('Reading 1','1 John 2:3-11','Synthetic first reading.'),
              ('Responsorial Psalm','Psalm 96:1-2a, 2b-3, 5b-6','Synthetic psalm.'),
              ('Alleluia','Luke 2:32','Synthetic acclamation.'),
              ('Gospel','Luke 2:22-35','Synthetic Gospel.')]
        footer='</div><ul class="nested"><li>Readings for the <a href="https://bible.usccb.org/bible/readings/-1229-memorial-thomas-becket.cfm" class="item" hreflang="en">Optional Memorial</a></li></ul><br><p>Lectionary for Mass</p>'
        old=parse(feed(rows,'122926'))[0]['2026-12-29']
        new=parse(feed(rows,'122926',footer))[0]['2026-12-29']
        self.assertEqual(new['sections'],old['sections'])
        self.assertEqual(hold_unordered_corrections('2026-12-29',old,new),[])
        for bad in (footer.replace('-1229','-1230'),
                    footer.replace('-1229','--1229'),
                    footer.replace('bible.usccb.org','example.org'),
                    footer.replace('</li></ul>','</li><li>Other content</li></ul>'),
                    footer.replace('Readings for the ','Other material ')):
            with self.subTest(footer=bad):
                incoming=parse(feed(rows,'122926',bad))[0]['2026-12-29']
                self.assertNotEqual(incoming['sections'][-1]['text'],old['sections'][-1]['text'])
