"""Offline importer checks using synthetic text and the existing facts bundle."""
import json
import sys
import unittest
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from import_edmonton_calendar import calendar_script, source_anchors
from import_edmonton_propers import extract, valid_source_dates, verified_candidate_dates


class EdmontonPropersTests(unittest.TestCase):
    def test_existing_2026_bundle_retains_its_bytes_and_candidate_dates(self):
        original = (ROOT / 'edmonton-2026.js').read_bytes()
        data, _ = json.JSONDecoder().raw_decode(original.decode('utf-8').split('function(){return ', 1)[1])
        self.assertEqual(calendar_script(data).encode('utf-8'), original)
        self.assertEqual(valid_source_dates(2026), set(data['days']))

    def test_november_sunday_anchor_follows_the_year(self):
        self.assertEqual(source_anchors(2026)['2026-11-15'], ('Sunday',))
        anchors = source_anchors(2027)
        self.assertEqual(anchors['2027-11-21'], ('Sunday',))
        self.assertNotIn('2027-11-15', anchors)

    def test_rollover_uses_only_available_verified_year_bundles(self):
        start, end = date(2026, 12, 30), date(2027, 1, 3)
        with TemporaryDirectory() as temp, patch('import_edmonton_propers.ROOT', Path(temp)):
            old = {'year': 2026, 'days': {'2026-12-31': {}, '2027-01-02': {}}}
            new = {'year': 2027, 'days': {'2027-01-01': {}, '2027-01-05': {}}}
            Path(temp, 'edmonton-2026.js').write_text(calendar_script(old), encoding='utf-8')
            self.assertEqual(verified_candidate_dates(start, end), ['2026-12-31'])
            script = calendar_script(new)
            self.assertIn('root.EDMONTON_2027=factory()', script)
            Path(temp, 'edmonton-2027.js').write_text(script, encoding='utf-8')
            self.assertEqual(verified_candidate_dates(start, end), ['2026-12-31', '2027-01-01'])

    def test_sections_exclude_scripture_and_other_offices(self):
        html = """<main><article>
          <div class="liturgical-day-service-body">
            <h3>Troparia and Kontakia</h3>
            <p>Troparion, Tone 8: Fixture hymn about the Resurrection.</p>
            <p>Kontakion, Tone 8: Fixture hymn about mercy.</p>
            <h3>Prokeimenon, Tone 8</h3>
            <p>Fixture prokeimenon.</p><p>verse: Fixture psalm verse.</p>
            <h3>Epistle</h3><p>Ephesians 4:1-6</p>
            <p>Brothers and Sisters, this is fictional Scripture prose.</p>
            <h3>Alleluia, Tone 8</h3><p>verse: Fictional Alleluia.</p>
            <h3>Gospel</h3><p>Luke 10:25-37</p>
            <p>At that time, this is fictional Gospel prose.</p>
            <h3>Communion Hymn</h3><p>Fixture communion verse.</p>
          </div>
          <div class="liturgical-day-service-body">
            <h3>Other Office</h3><p>This material must not appear.</p>
          </div></article></main>"""
        day = extract(html, '2026-11-15')
        groups = day['groups']
        self.assertEqual(day['church'], 'ukrainian')
        self.assertEqual(groups['troparia'], [
            'Troparion, Tone 8: Fixture hymn about the Resurrection.',
            'Kontakion, Tone 8: Fixture hymn about mercy.'])
        self.assertEqual(groups['prokeimenon'], [
            'Prokeimenon, Tone 8', 'Fixture prokeimenon.',
            'verse: Fixture psalm verse.'])
        self.assertEqual(groups['alleluia'], ['Alleluia, Tone 8', 'verse: Fictional Alleluia.'])
        self.assertEqual(groups['communion'], ['Fixture communion verse.'])
        self.assertNotIn('Ephesians', str(day))
        self.assertNotIn('Luke', str(day))
        self.assertNotIn('Other Office', str(day))

    def test_english_lookalike_is_normalized(self):
        html = ('<main><div class="liturgical-day-service-body">'
                '<p>Troparia and Kontakia</p>'
                '<p>Тeach us through mercy.</p></div></main>')
        result = extract(html, '2026-11-20')
        self.assertEqual(result['groups']['troparia'], ['Teach us through mercy.'])

    def test_fail_closed_when_no_liturgy_section(self):
        with self.assertRaisesRegex(ValueError, 'missing liturgical-day'):
            extract('<main><h2>Hours</h2></main>', '2026-11-15')

    def test_fail_closed_if_scripture_is_mislabeled_as_hymn(self):
        html = ('<main><div class="liturgical-day-service-body">'
                '<p>Troparia and Kontakia</p>'
                '<p>Brothers and Sisters, should not be imported.</p></div></main>')
        with self.assertRaisesRegex(ValueError, 'Scripture prose'):
            extract(html, '2026-11-15')


if __name__ == '__main__':
    unittest.main()
