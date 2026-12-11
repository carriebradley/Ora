import datetime as dt
import json
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'dec11-readings-pilot'))
import usccb_dated_page as U  # noqa: E402

FIXTURE = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page', '121126-trimmed.html')
DEC11 = dt.date(2026, 12, 11)
DEC11_URL = 'https://bible.usccb.org/bible/readings/121126.cfm'
DEC11_CAL = {'title': 'Friday of the 2nd Week of Advent', 'rank': 'Weekday', 'season': 'Advent'}
NAVIGATION = ('Readings for the', 'Saint Damasus', 'LISTEN PODCAST', 'En Español', 'View Calendar',
              'Get Daily Readings E-mails')


def fixture():
    with open(FIXTURE, encoding='utf-8') as f:
        return f.read()


class DatedPageReadingBoundaryTests(unittest.TestCase):
    """Live bible.usccb.org markup, 2026-12-11: the readings sit in div.b-verse; site navigation follows."""

    def test_dec11_gospel_keeps_final_line_and_drops_only_site_navigation(self):
        sections = U.parse_page(fixture()).sections
        self.assertEqual([(s['label'], s['cite']) for s in sections], [
            ('Reading 1', 'Isaiah 48:17-19'), ('Responsorial Psalm', 'Psalm 1:1-2, 3, 4 and 6'),
            ('Alleluia', ''), ('Gospel', 'Matthew 11:16-19')])
        gospel = sections[-1]['text']
        self.assertTrue(gospel.startswith('Synthetic opening line.'))
        self.assertEqual(gospel.splitlines()[-1], 'Synthetic final line.')
        for s in sections:
            for nav in NAVIGATION:
                self.assertNotIn(nav, s['text'], f"{s['label']} kept navigation {nav!r}")

    def test_container_close_only_trims_text_after_the_last_reading(self):
        # Without the container boundary the parser ran on to "Lectionary for Mass". Simulate that
        # by removing the boundary class: every section must match, with only navigation appended.
        html = fixture()
        bounded = U.parse_page(html).sections
        unbounded = U.parse_page(html.replace('b-verse', 'b-verse-removed')).sections
        self.assertEqual(len(bounded), len(unbounded))
        for a, b in zip(bounded[:-1], unbounded[:-1]):
            self.assertEqual(a, b)
        tail = unbounded[-1]['text'][len(bounded[-1]['text']):]
        self.assertTrue(unbounded[-1]['text'].startswith(bounded[-1]['text']))
        self.assertEqual(tail.split(), 'Readings for the Optional Memorial of Saint Damasus I, Pope '
                                       'LISTEN PODCAST En Español View Calendar Get Daily Readings E-mails'.split())

    def test_dec11_page_validates_against_the_verified_row(self):
        with open(os.path.join(ROOT, 'tools', 'dec11-readings-pilot', 'verified.json'), encoding='utf-8') as f:
            verified = json.load(f)
        exp = U.expectation_for(DEC11, DEC11_CAL, verified, require_verified=True)
        bad, sections = U.validate_page(U.parse_page(fixture()), DEC11_URL, DEC11, exp, {})
        self.assertEqual(bad, [])
        self.assertEqual(len(sections), 4)

    def test_rss_description_shape_without_container_is_unchanged(self):
        html = ('<h4>Reading 1 <a href="x">Isaiah 48:17-19</a></h4><p>First line.<br>Second line.</p>'
                '<h4>Gospel <a href="y">Matthew 11:16-19</a></h4><p>Last line.</p>'
                '<p>- - -</p><p>Lectionary for Mass</p>')
        sections = U.parse_page(html).sections
        self.assertEqual([s['text'] for s in sections], ['First line.\nSecond line.', 'Last line.'])

    def test_nested_markup_inside_the_container_does_not_end_the_reading_early(self):
        html = ('<div class="b-verse"><div><h3 class="name">Gospel</h3><p class="address"><a>John 1:1-5</a></p>'
                '<div><p>First line.<br>Second line.</p></div><p>Final line.</p></div></div>'
                '<div class="b-note"><ul><li>Readings for the Optional Memorial</li></ul></div>')
        sections = U.parse_page(html).sections
        self.assertEqual(sections[0]['text'], 'First line.\nSecond line.\n\nFinal line.')


if __name__ == '__main__':
    unittest.main()
