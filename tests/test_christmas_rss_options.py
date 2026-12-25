import unittest
from fetch_readings import parse, preserve_matching_reading_text

def item(page, gospel, markup):
    return f"""<item><link>https://bible.usccb.org/bible/readings/{page}.cfm</link><description><![CDATA[
    <h4>Reading I <a>Isaiah 52:7-10</a></h4><p>Synthetic first reading.</p>
    <h4>Reading II <a>Hebrews 1:1-6</a></h4><p>Synthetic second reading.<br>Or again:<br>Another quotation.</p>
    <h4>Gospel <a>{gospel}</a></h4>{markup}
    ]]></description></item>"""

def feed(*items):
    return parse(('<rss><channel>'+''.join(items)+'</channel></rss>').encode())[0]

LONG='<p>Synthetic long option.</p>'
SHORT='<p>OR:</p><p><a href="https://bible.usccb.org/bible/john/1?1">John 1:1-5, 9-14</a></p><p>Synthetic short option.</p>'

class ChristmasRssOptionsTests(unittest.TestCase):
    def test_printed_gospel_options_separate_and_internal_hebrews_quote_preserved(self):
        r=feed(item('122526-Day','John 1:1-18',LONG+SHORT))['2026-12-25']
        gospel=r['sections'][-1]
        self.assertEqual(gospel['text'],'Synthetic long option.')
        self.assertEqual(gospel['alternatives'],[{'cite':'John 1:1-5, 9-14','text':'Synthetic short option.'}])
        self.assertIn('Or again:',r['sections'][1]['text'])
        self.assertNotIn('alternatives',r['sections'][1])
        prior=feed(item('122526-Day','John 1:1-18',LONG))['2026-12-25']
        preserve_matching_reading_text(prior,r)
        self.assertEqual(gospel['alternatives'][0]['text'],'Synthetic short option.')

    def test_malformed_or_marker_does_not_publish_concatenated_text(self):
        for malformed in (SHORT.replace('John 1:1-5, 9-14','Luke 2:1-14'),SHORT.replace('Synthetic short option.',''),SHORT+SHORT):
            with self.subTest(markup=malformed):
                result=feed(item('122526-Day','John 1:1-18',LONG+malformed))
                self.assertNotIn('2026-12-25',result)

    def test_dedicated_day_wins_over_bare_day_and_other_forms(self):
        day=item('122526-Day','John 1:1-18',LONG+SHORT)
        bare=item('122526','John 1:1-18',LONG)
        night=item('122526-Night','Luke 2:1-14',LONG)
        for entries in ((day,bare,night),(bare,night,day)):
            r=feed(*entries)['2026-12-25']
            self.assertTrue(r['link'].endswith('-Day.cfm'))
            self.assertEqual(len(r['sections'][-1]['alternatives']),1)
