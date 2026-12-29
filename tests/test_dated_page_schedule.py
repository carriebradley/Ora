import copy
import datetime as dt
import json
import os
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PILOT = os.path.join(ROOT, 'tools', 'dec11-readings-pilot')
sys.path.insert(0, PILOT)
import evening_import as E  # noqa: E402
import usccb_dated_page as U  # noqa: E402

with open(os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page', '121126-trimmed.html'), encoding='utf-8') as f:
    DEC11_PAGE = f.read()
with open(os.path.join(PILOT, 'verified.json'), encoding='utf-8') as f:
    PRODUCTION_VERIFIED = json.load(f)
# Keep the original one-day rollout and unverified-date cases independent of expanded coverage.
VERIFIED = {k: v for k, v in PRODUCTION_VERIFIED.items() if k != "2026-12-12"}
CALENDAR = U.calendar_from_json(os.path.join(PILOT, 'calendar.json'))
DEC11_URL = 'https://bible.usccb.org/bible/readings/121126.cfm'


def utc(text):
    return dt.datetime.fromisoformat(text)


def archive():
    """The archive shape main held on 2026-12-11: today and tomorrow are audio-only previews."""
    return {
        '_copyright': 'notice',
        '_justice': {'items': [1]},
        '2026-12-10': {'audio': '2439183021', 'link': 'https://bible.usccb.org/bible/readings/121026.cfm',
                       'title': 'Thursday', 'sections': [
                           {'label': 'Reading 1', 'cite': 'Isaiah 41:13-20', 'text': 'Synthetic first reading.'},
                           {'label': 'Gospel', 'cite': 'Matthew 11:11-15', 'text': 'Synthetic gospel text.'}]},
        '2026-12-11': {'audio': '2439183165', 'link': DEC11_URL, 'sections': []},
        '2026-12-12': {'audio': '2439183240', 'link': 'https://bible.usccb.org/bible/readings/121226.cfm',
                       'sections': []},
    }


class Fetcher:
    def __init__(self, pages=None):
        self.pages = pages if pages is not None else {DEC11_URL: DEC11_PAGE}
        self.urls = []

    def __call__(self, url):
        self.urls.append(url)
        if url not in self.pages:
            raise AssertionError(f'unexpected fetch {url}')
        return U.Fetched(url, 200, self.pages[url])


def plan(now, arch=None, fetch=None, verified=VERIFIED, calendar=CALENDAR):
    fetch = fetch or Fetcher()
    return E.plan_scheduled(utc(now), arch if arch is not None else archive(), fetch, calendar, verified), fetch


class MissedRunRecoveryTests(unittest.TestCase):
    def test_afternoon_run_after_missed_morning_recovers_today(self):
        # 15:00 Boston on 2026-12-11; every midnight and morning run was missed.
        rep, fetch = plan('2026-12-11T20:00:00+00:00')
        self.assertEqual([d['date'] for d in rep['dates']], ['2026-12-11', '2026-12-12'])
        self.assertEqual(rep['changed'], ['2026-12-11'])
        rec = rep['candidate']['2026-12-11']
        self.assertEqual([s['cite'] for s in rec['sections']],
                         ['Isaiah 48:17-19', 'Psalm 1:1-2, 3, 4 and 6', '', 'Matthew 11:16-19'])
        self.assertEqual(rec['sections'][-1]['text'].splitlines()[-1], 'Synthetic final line.')
        self.assertEqual(rec['audio'], '2439183165')
        self.assertEqual(rec['title'], 'Friday of the Second Week of Advent')
        self.assertEqual(fetch.urls, [DEC11_URL])          # tomorrow (unverified) is never fetched

    def test_tomorrow_only_planner_would_have_skipped_today(self):
        # The pilot's evening planner looks only at tomorrow; at the same moment it never sees Dec 11.
        with patch.object(E.U, 'prepare_date', wraps=U.prepare_date) as prep:
            E.plan(utc('2026-12-11T20:00:00+00:00'), archive(), {}, Fetcher({}), CALENDAR, VERIFIED)
        self.assertEqual(prep.call_args.args[0], dt.date(2026, 12, 12))

    def test_targets_follow_boston_midnight_not_utc(self):
        cases = {'2026-12-11T04:30:00+00:00': ['2026-12-10', '2026-12-11'],   # 23:30 Dec 10 Boston
                 '2026-12-11T05:05:00+00:00': ['2026-12-11', '2026-12-12'],   # 00:05 Dec 11 Boston
                 '2026-12-12T04:59:00+00:00': ['2026-12-11', '2026-12-12']}   # 23:59 Dec 11 Boston
        for now, dates in cases.items():
            with self.subTest(now=now):
                self.assertEqual([d.isoformat() for d in E.boston_today_and_tomorrow(utc(now))], dates)

    def test_evening_before_prepares_tomorrow_and_leaves_today(self):
        rep, fetch = plan('2026-12-11T02:00:00+00:00')         # 21:00 Dec 10 Boston
        self.assertEqual(rep['changed'], ['2026-12-11'])
        self.assertEqual(rep['candidate']['2026-12-10'], archive()['2026-12-10'])

    def test_rerun_after_recovery_is_a_no_op_without_fetching(self):
        first, _ = plan('2026-12-11T20:00:00+00:00')
        second, fetch = plan('2026-12-11T22:00:00+00:00', arch=first['candidate'], fetch=Fetcher({}))
        self.assertEqual(second['changed'], [])
        self.assertEqual(second['dates'][0]['source'], 'archive')
        self.assertEqual(fetch.urls, [])


class GuadalupeRecoveryTests(unittest.TestCase):
    def test_prepares_guadalupe_from_official_layout_with_default_options_and_audio(self):
        from pathlib import Path

        slug = '121226'
        url = PRODUCTION_VERIFIED['2026-12-12']['source']
        page = (Path(ROOT) / 'tests' / 'fixtures' / 'usccb-dated-page' / f'{slug}-citations.html').read_text(encoding='utf-8')
        rep, fetch = plan('2026-12-11T20:00:00+00:00',
                          fetch=Fetcher({DEC11_URL: DEC11_PAGE, url: page}),
                          verified=PRODUCTION_VERIFIED)
        self.assertIn('2026-12-12', rep['changed'])
        record = rep['candidate']['2026-12-12']
        self.assertEqual(record['audio'], '2439183240')
        self.assertEqual(record['title'], 'Feast of Our Lady of Guadalupe')
        self.assertEqual([s['cite'] for s in record['sections']],
                         ['Zechariah 2:14-17', 'Judith 13:18bcde, 19', '', 'Luke 1:26-38'])
        self.assertTrue(all(' 2 text' not in s['text'] for s in record['sections']))
        self.assertEqual([s['alternatives'][0]['cite'] for s in (record['sections'][0], record['sections'][-1])],
                         ['Revelation 11:19a; 12:1-6a, 10ab', 'Luke 1:39-47'])
        self.assertEqual(fetch.urls, [DEC11_URL, url])


class LateAdventRecoveryTests(unittest.TestCase):
    # Printed default citations from the five English USCCB dated pages.
    CASES = {
        '2026-12-19': ('Judges 13:2-7, 24-25a', 'Psalm 71:3-4a, 5-6ab, 16-17', None, '', 'Luke 1:5-25'),
        '2026-12-20': ('2 Samuel 7:1-5, 8b-12, 14a, 16', 'Psalm 89:2-3, 4-5, 27, 29',
                       'Romans 16:25-27', 'Luke 1:38', 'Luke 1:26-38'),
        '2026-12-21': ('Song of Songs 2:8-14', 'Psalm 33:2-3, 11-12, 20-21', None, '', 'Luke 1:39-45'),
        '2026-12-22': ('1 Samuel 1:24-28', '1 Samuel 2:1, 4-5, 6-7, 8abcd', None, '', 'Luke 1:46-56'),
        '2026-12-23': ('Malachi 3:1-4, 23-24', 'Psalm 25:4-5ab, 8-9, 10 and 14', None, '', 'Luke 1:57-66'),
    }

    def test_five_new_dates_recover_only_correct_default_with_audio_kept(self):
        from pathlib import Path

        for iso, citations in self.CASES.items():
            with self.subTest(iso=iso):
                day = dt.date.fromisoformat(iso)
                url = U.page_url(day)
                saved = {iso: {'audio': '1234567', 'sections': []}}
                expected = [cite for cite in citations if cite is not None]
                if iso == '2026-12-21':
                    # Real page structure without passage text; this day prints a separate Or block.
                    page = (Path(ROOT) / 'tests' / 'fixtures' / 'usccb-dated-page' /
                            '122126-citations.html').read_text(encoding='utf-8')
                    # The trimmed fixture omits the head title; its witnessed h2 is exact.
                    page = page.replace('<html><head>', '<html><head><title>Monday of the Fourth Week of Advent | USCCB</title>')
                else:
                    labels = ('Reading 1', 'Responsorial Psalm', 'Reading 2', 'Alleluia', 'Gospel')
                    parts = ''.join(
                        f'<h4>{label} <a>{cite}</a></h4><p>Synthetic {label} passage text.</p>'
                        for label, cite in zip(labels, citations) if cite is not None
                    )
                    page = f'<link rel="canonical" href="{url}"><time datetime="{iso}"></time>{parts}'
                result = U.prepare_date(day, saved, {}, Fetcher({url: page}), CALENDAR,
                                        verified=PRODUCTION_VERIFIED, require_verified=True)
                self.assertTrue(result.accepted, result.to_dict())
                self.assertEqual(result.source, 'dated-page')
                self.assertEqual([s['cite'] for s in result.record['sections']], expected)
                self.assertEqual(result.record['audio'], '1234567')
                self.assertEqual(saved[iso]['sections'], [])
                wrong = page.replace(citations[-1], 'Matthew 1:1-17')
                rejected = U.prepare_date(day, saved, {}, Fetcher({url: wrong}), CALENDAR,
                                          verified=PRODUCTION_VERIFIED, require_verified=True)
                self.assertFalse(rejected.accepted)
                self.assertEqual(rejected.archive, saved)


class ChristmasDefaultRecoveryTests(unittest.TestCase):
    def setUp(self):
        self.iso = '2026-12-25'
        self.url = 'https://bible.usccb.org/bible/readings/122526-Day.cfm'
        self.now = '2026-12-25T01:00:00+00:00'  # Christmas Eve, 8 p.m. Boston
        fixtures = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page')
        with open(os.path.join(fixtures, '122526-Day-citations.html'), encoding='utf-8') as f:
            self.page = f.read()
        self.archive = {self.iso: {'sections': [], 'audio': '2439185304', 'audio_suffix': 'day'}}
        self.verified = {self.iso: PRODUCTION_VERIFIED[self.iso]}

    def run_day(self, page=None, archive=None, verified=None):
        return plan(self.now, arch=self.archive if archive is None else archive,
                    fetch=Fetcher({self.url: self.page if page is None else page}),
                    verified=self.verified if verified is None else verified)

    def test_day_recovery_uses_the_named_page_and_keeps_the_day_recording(self):
        report, fetch = self.run_day()
        self.assertEqual(report['changed'], [self.iso], report['dates'])
        self.assertEqual(fetch.urls, [self.url])
        record = report['candidate'][self.iso]
        self.assertEqual((record['audio'], record['audio_suffix']), ('2439185304', 'day'))
        self.assertEqual([s['cite'] for s in record['sections']],
                         ['Isaiah 52:7-10', 'Psalm 98:1, 2-3, 3-4, 5-6.', 'Hebrews 1:1-6', '', 'John 1:1-18'])
        self.assertNotIn('[Gospel 2 text]', record['sections'][-1]['text'])
        # A valid Day RSS record may use the bare Christmas link. Keep it without fetching the hub.
        record['link'] = self.url.replace('-Day', '')
        again, fetch = self.run_day(archive={self.iso: record})
        self.assertEqual((again['changed'], fetch.urls), ([], []))

    def test_christmas_eve_recovers_only_the_bare_dated_morning_page(self):
        iso = '2026-12-24'
        url = 'https://bible.usccb.org/bible/readings/122426.cfm'
        parts = [('Reading 1', '2 Samuel 7:1-5, 8b-12, 14a, 16'), ('Responsorial Psalm', 'Psalm 89:2-3, 4-5, 27 and 29'),
                 ('Alleluia', ''), ('Gospel', 'Luke 1:67-79')]
        body = ''.join(f'<h3 class="name">{label}</h3><p class="address">{cite}</p>'
                       '<p>Synthetic passage text.</p>' for label, cite in parts)
        page = (f'<link rel="canonical" href="{url}"><time datetime="{iso}"></time>'
                '<h2>Thursday of the Fourth Week of Advent Mass in the Morning</h2>'
                f'<div class="wr-block b-verse">{body}</div>')
        initial = {iso: {'sections': [], 'audio': '2439184818'}}
        verified = {iso: PRODUCTION_VERIFIED[iso]}
        report, fetch = plan('2026-12-24T01:00:00+00:00', arch=initial,
                             fetch=Fetcher({url: page}), verified=verified)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][iso]['audio'], '2439184818')
        self.assertEqual([(s['label'], s['cite']) for s in report['candidate'][iso]['sections']], parts)
        self.assertEqual(initial[iso]['sections'], [])

    def test_wrong_form_pin_or_hub_rejected(self):
        for key, value in [('mass_form', 'night'), ('source', self.url.replace('-Day', '')),
                           ('gospel', 'Luke 2:1-14')]:
            with self.subTest(key=key):
                verified = {self.iso: {**self.verified[self.iso], key: value}}
                report, fetch = self.run_day(verified=verified)
                self.assertEqual((report['changed'], fetch.urls), ([], []))
        wrong = self.page.replace('Mass during the Day', 'Mass during the Night')
        report, fetch = self.run_day(page=wrong)
        self.assertEqual((report['changed'], fetch.urls), ([], [self.url]))
        shortened = self.page.replace('John 1:1-18', 'John 1:1-5, 9-14')
        report, fetch = self.run_day(page=shortened)
        self.assertEqual((report['changed'], fetch.urls), ([], [self.url]))
        self.assertTrue(any('christmas_day_default_gospel_missing' in r for r in report['dates'][-1]['reasons']))
        night = {self.iso: {**self.archive[self.iso], 'audio': '2439185385', 'audio_suffix': 'night'}}
        report, fetch = self.run_day(archive=night)
        self.assertEqual((report['changed'], fetch.urls), ([], []))
        self.assertEqual(report['candidate'], night)


class VerifiedRolloutLimitTests(unittest.TestCase):
    def test_unverified_date_is_never_fetched(self):
        rep, fetch = plan('2026-12-11T20:00:00+00:00', verified={})
        self.assertEqual(rep['changed'], [])
        self.assertEqual(fetch.urls, [])
        self.assertTrue(all(d['reasons'] == ['dated_page:date_not_independently_verified'] for d in rep['dates']))

    def test_only_the_verified_default_form_is_published(self):
        for form in ('memorial', 'vigil', 'night', 'alternative'):
            with self.subTest(form=form):
                verified = {'2026-12-11': {**VERIFIED['2026-12-11'], 'form': form}}
                rep, fetch = plan('2026-12-11T20:00:00+00:00', verified=verified)
                self.assertEqual(rep['changed'], [])
                self.assertEqual(fetch.urls, [])
                self.assertIn(f'dated_page:form_not_verified_for_publishing:{form}', rep['dates'][0]['reasons'])

    def test_incomplete_verified_row_or_missing_calendar_is_refused(self):
        bare = {'2026-12-11': {'first': 'Isaiah 48:17-19', 'gospel': 'Matthew 11:16-19'}}   # no source
        rep, fetch = plan('2026-12-11T20:00:00+00:00', verified=bare)
        self.assertEqual((rep['changed'], fetch.urls), ([], []))
        rep, fetch = plan('2026-12-11T20:00:00+00:00', calendar=lambda d: None)
        self.assertEqual(rep['changed'], [])
        self.assertIn('unsupported:no_calendar_entry', rep['dates'][0]['reasons'])

    def test_page_that_contradicts_the_verified_pins_is_refused(self):
        wrong = {'2026-12-11': {**VERIFIED['2026-12-11'], 'gospel': 'Luke 1:39-47'}}
        rep, _ = plan('2026-12-11T20:00:00+00:00', verified=wrong)
        self.assertEqual(rep['changed'], [])
        self.assertTrue(any('pin_mismatch:gospel' in r for r in rep['dates'][0]['reasons']))

    def test_incomplete_text_on_a_verified_date_is_replaced_by_the_verified_page(self):
        arch = archive()
        arch['2026-12-11']['sections'] = [{'label': 'Gospel', 'cite': 'Matthew 11:16-19', 'text': 'Feed text only.'}]
        rep, fetch = plan('2026-12-11T20:00:00+00:00', arch=arch)
        self.assertEqual(rep['changed'], ['2026-12-11'])
        self.assertEqual(fetch.urls, [DEC11_URL])
        self.assertEqual(len(rep['candidate']['2026-12-11']['sections']), 4)
        self.assertEqual(rep['candidate']['2026-12-11']['audio'], '2439183165')

    def test_complete_valid_record_is_kept_even_when_the_page_differs(self):
        arch = archive()
        arch['2026-12-11']['sections'] = [
            {'label': 'Reading 1', 'cite': 'Isaiah 48:17-19', 'text': 'Saved first reading text.'},
            {'label': 'Responsorial Psalm', 'cite': 'Psalm 1:1-2, 3, 4 and 6', 'text': 'Saved psalm text.'},
            {'label': 'Alleluia', 'cite': '', 'text': 'R. Alleluia. Saved acclamation verse.'},
            {'label': 'Gospel', 'cite': 'Matthew 11:16-19', 'text': 'Saved Gospel text.'}]
        rep, fetch = plan('2026-12-11T20:00:00+00:00', arch=arch, fetch=Fetcher({}))
        self.assertEqual((rep['changed'], fetch.urls, rep['dates'][0]['source']), ([], [], 'archive'))
        self.assertEqual(rep['candidate']['2026-12-11'], arch['2026-12-11'])

    def test_incomplete_text_on_an_unverified_date_is_left_alone(self):
        arch = archive()
        arch['2026-12-12']['sections'] = [{'label': 'Gospel', 'cite': 'Luke 1:26-38', 'text': 'Feed text only.'}]
        rep, fetch = plan('2026-12-11T20:00:00+00:00', arch=arch)
        self.assertEqual(rep['candidate']['2026-12-12'], arch['2026-12-12'])
        self.assertNotIn('https://bible.usccb.org/bible/readings/121226.cfm', fetch.urls)
        self.assertIn('dated_page:date_not_independently_verified', rep['dates'][1]['reasons'])

    def test_nothing_outside_today_and_tomorrow_changes(self):
        rep, _ = plan('2026-12-11T20:00:00+00:00')
        before = archive()
        for k in before:
            if k != '2026-12-11':
                self.assertEqual(rep['candidate'][k], before[k], k)


class DecemberCoverageTests(unittest.TestCase):
    def test_verified_december_pages_fill_tomorrow_without_rss(self):
        # Synthetic passage bodies; the citations and section counts were read
        # from the official dated pages, not derived from the pinned rows.
        cases = {
            13: ('Isaiah 61:1-2a, 10-11', 'Luke 1:46-48, 49-50, 53-54',
                 '1 Thessalonians 5:16-24', 'Isaiah 61:1 (cited in Luke 4:18)', 'John 1:6-8, 19-28'),
            14: ('Numbers 24:2-7, 15-17a', 'Psalm 25:4-5ab, 6 and 7bc, 8-9',
                 '', 'Psalm 85:8', 'Matthew 21:23-27'),
            15: ('Zephaniah 3:1-2, 9-13', 'Psalm 34:2-3, 6-7, 17-18, 19 and 23',
                 '', '', 'Matthew 21:28-32'),
            16: ('Isaiah 45:6c-8, 18, 21c-25', 'Psalm 85:9ab, 10, 11-12, 13-14',
                 '', 'See Isaiah 40:9-10', 'Luke 7:18b-23'),
            17: ('Genesis 49:2, 8-10', 'Psalm 72:1-2, 3-4ab, 7-8, 17',
                 '', '', 'Matthew 1:1-17'),
            18: ('Jeremiah 23:5-8', 'Psalm 72:1-2, 12-13, 18-19',
                 '', '', 'Matthew 1:18-25'),
        }
        import html
        for day, (first, psalm, second, verse, gospel) in cases.items():
            with self.subTest(day=day):
                iso = f'2026-12-{day}'
                url = f'https://bible.usccb.org/bible/readings/12{day}26.cfm'
                self.assertEqual(VERIFIED[iso]['source'], url)
                parts = [('Reading I' if day == 15 else 'Reading 1', first), ('Responsorial Psalm', psalm)]
                if second:
                    parts.append(('Reading 2', second))
                parts.extend([('Alleluia', verse), ('Gospel', gospel)])
                body = ''.join(f'<h3 class="name">{label}</h3><p class="address">{html.escape(cite)}</p>'
                               f'<p>Synthetic passage number {n}.</p>'
                               for n, (label, cite) in enumerate(parts, 1))
                outside = ('<div class="wr-block b-note"><a href="/memorial">Readings for the Optional '
                           'Memorial of Saint John of the Cross</a></div>') if day == 14 else ''
                title = 'Memorial of Saint John of the Cross, Priest and Doctor of the Church' if day == 14 else 'Advent readings test'
                page = (f'<title>{title} | USCCB</title><link rel="canonical" href="{url}"><time datetime="{iso}"></time>'
                        f'<div class="wr-block b-lectionary"><h2>{title}</h2></div>'
                        f'<div class="wr-block b-verse">{body}</div>{outside}')
                now = f'2026-12-{day-1:02}T23:00:00+00:00'
                initial = {iso: {'link': url, 'sections': [], 'audio': '12345', 'audio_suffix': 'test'}}
                report, _ = plan(now, arch=initial, fetch=Fetcher({url: page}))
                self.assertEqual(report['changed'], [iso], report['dates'])
                record = report['candidate'][iso]
                self.assertEqual([(x['label'], x['cite']) for x in record['sections']], parts)
                self.assertEqual((record['audio'], record['audio_suffix']), ('12345', 'test'))
                self.assertNotIn('Memorial', record['sections'][-1]['text'])
                if day == 14:
                    # The complete historical pin must remain distinct by date and title
                    # even when another year's four Scripture appointments are identical.
                    for bad in (page.replace(title, 'Memorial of Saint Lucy, Virgin and Martyr'),
                                page.replace('Psalm 85:8', 'John 1:1'),
                                page.replace(iso, '2027-12-13')):
                        rejected, _ = plan(now, arch=initial, fetch=Fetcher({url: bad}))
                        self.assertEqual(rejected['candidate'], initial)
                    repeat, _ = plan(now, arch=report['candidate'], fetch=Fetcher({}))
                    self.assertEqual(repeat['candidate'], report['candidate'])


class ChristmasOctaveCoverageTests(unittest.TestCase):
    def test_verified_octave_defaults_fill_text_and_preserve_audio(self):
        from pathlib import Path
        cases = (
            (26, ['Acts 6:8-10; 7:54-59', 'Psalm 31:3cd-4, 6 and 8ab, 16bc and 17',
                  'Psalm 118:26a, 27a', 'Matthew 10:17-22']),
            (27, ['Sirach 3:2-6, 12-14', 'Psalm 128:1-2, 3, 4-5.', 'Colossians 3:12-21',
                  'Colossians 3:15a, 16a', 'Luke 2:22-40']),
            (28, ['1 John 1:5—2:2', 'Psalm 124:2-3, 4-5, 7cd-8', '', 'Matthew 2:13-18']),
        )
        prior = {}
        for day, cites in cases:
            with self.subTest(day=day):
                iso = f'2026-12-{day}'
                url = f'https://bible.usccb.org/bible/readings/12{day}26.cfm'
                self.assertEqual(PRODUCTION_VERIFIED[iso]['source'], url)
                if day == 26:
                    labels = ['Reading 1', 'Responsorial Psalm', 'Alleluia', 'Gospel']
                    body = ''.join(f'<h3 class="name">{label}</h3><p class="address">{cite}</p>'
                                   f'<p>Synthetic passage number {n}.</p>'
                                   for n, (label, cite) in enumerate(zip(labels, cites), 1))
                    page = (f'<link rel="canonical" href="{url}"><time datetime="{iso}"></time>'
                            '<div class="wr-block b-lectionary"><h2>Feast of Saint Stephen, First Martyr</h2></div>'
                            f'<div class="wr-block b-verse">{body}</div>')
                else:
                    # Real layout and citations, with synthetic passage bodies.
                    page = (Path(ROOT) / 'tests' / 'fixtures' / 'usccb-dated-page' /
                            f'12{day}26-citations.html').read_text(encoding='utf-8')
                original = {**prior, iso: {'link': url, 'sections': [], 'audio': '12345'}}
                yesterday = (dt.date(2026, 12, day) - dt.timedelta(days=1)).isoformat()
                octave = {k: v for k, v in PRODUCTION_VERIFIED.items() if '2026-12-26' <= k <= '2026-12-28'}
                rep, fetch = plan(f'{yesterday}T23:00:00+00:00', arch=original,
                                  fetch=Fetcher({url: page}), verified=octave)
                self.assertEqual(rep['changed'], [iso], rep['dates'])
                self.assertEqual(fetch.urls, [url])
                record = rep['candidate'][iso]
                prior = {iso: record}
                self.assertEqual(record['audio'], '12345')
                self.assertEqual([section['cite'] for section in record['sections']], cites)
                if day == 27:
                    self.assertNotIn('[Gospel 2 text]', record['sections'][-1]['text'])
                if day == 28:
                    self.assertEqual(record['sections'][-2]['label'], 'Alleluia')


    def test_late_octave_and_new_year_use_the_dated_default_before_midnight(self):
        from html import escape
        # The expected citations are independently checked against the English USCCB pages.
        # Passage bodies are synthetic. Jan 2's published memorial link is a separate set.
        cases = (
            ('2026-12-29', '1 John 2:3-11', 'Psalm 96:1-2a, 2b-3, 5b-6', '', 'Luke 2:32', 'Luke 2:22-35'),
            ('2026-12-30', '1 John 2:12-17', 'Psalm 96:7-8a, 8b-9, 10', '', '', 'Luke 2:36-40'),
            ('2026-12-31', '1 John 2:18-21', 'Psalm 96:1-2, 11-12, 13', '', 'John 1:14a, 12a', 'John 1:1-18'),
            ('2027-01-01', 'Numbers 6:22-27', 'Psalm 67:2-3, 5, 6, 8', 'Galatians 4:4-7', 'Hebrews 1:1-2', 'Luke 2:16-21'),
            ('2027-01-02', '1 John 2:22-28', 'Psalm 98:1, 2-3ab, 3cd-4', '', 'Hebrews 1:1-2', 'John 1:19-28'),
        )
        prior = {}
        for iso, first, psalm, second, verse, gospel in cases:
            with self.subTest(date=iso):
                target = dt.date.fromisoformat(iso)
                slug = target.strftime('%m%d%y')
                url = f'https://bible.usccb.org/bible/readings/{slug}.cfm'
                self.assertEqual(PRODUCTION_VERIFIED[iso]['source'], url)
                parts = [('Reading I' if iso in ('2026-12-31', '2027-01-01') else 'Reading 1', first),
                         ('Responsorial Psalm', psalm)]
                if second:
                    parts.append(('Reading II', second))
                parts.extend([('Alleluia', verse), ('Gospel', gospel)])
                body = ''.join(f'<h3 class="name">{label}</h3><p class="address">{escape(cite)}</p>'
                               f'<p>Synthetic passage number {n}.</p>'
                               for n, (label, cite) in enumerate(parts, 1))
                memorial = ('<div class="wr-block b-note"><a href="/saints">Readings for the Memorial of '
                            'Saints Basil the Great and Gregory Nazianzen</a></div>') if iso == '2027-01-02' else ''
                page = (f'<link rel="canonical" href="{url}"><time datetime="{iso}"></time>'
                        f'{memorial}<div class="wr-block b-lectionary">'
                        f'<h2>{escape(CALENDAR(target)["title"])}</h2></div>'
                        f'<div class="wr-block b-verse">{body}</div>')
                previous = (target - dt.timedelta(days=1)).isoformat()
                original = {**prior, iso: {'link': url, 'sections': [], 'audio': '12345'}}
                sources = {url: page}
                if iso == '2026-12-29':
                    # Populate Dec 28 as well if the prior day is still audio-only;
                    # that uses its own official date and must not change the Dec 29 selection.
                    previous_url = PRODUCTION_VERIFIED[previous]['source']
                    fixtures = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page')
                    with open(os.path.join(fixtures, '122826-citations.html'), encoding='utf-8') as f:
                        sources[previous_url] = f.read()
                rep, fetch = plan(f'{previous}T23:00:00+00:00', arch=original,
                                  fetch=Fetcher(sources), verified=PRODUCTION_VERIFIED)
                expected_dates = [previous, iso] if len(sources) == 2 else [iso]
                self.assertEqual(rep['changed'], expected_dates, rep['dates'])
                self.assertEqual(set(fetch.urls), set(sources))
                record = rep['candidate'][iso]
                self.assertEqual(record['audio'], '12345')
                self.assertEqual([(s['label'], s['cite']) for s in record['sections']], parts)
                self.assertNotIn('Gregory Nazianzen', record['sections'][-1]['text'])
                prior = {iso: record}



class JanuaryCoverageTests(unittest.TestCase):
    def test_verified_epiphany_through_baptism_recover_only_the_dated_default(self):
        from html import escape
        sources = (
            ('Isaiah 60:1-6', 'Psalm 72:1-2, 7-8, 10-11, 12-13.', 'Ephesians 3:2-3a, 5-6', 'Matthew 2:2', 'Matthew 2:1-12'),
            ('1 John 3:22–4:6', 'Psalm 2:7bc-8, 10-12a', '', 'See Matthew 4:23', 'Matthew 4:12-17, 23-25'),
            ('1 John 4:7-10', 'Psalm 72:1-2, 3-4, 7-8', '', 'Luke 4:18', 'Mark 6:34-44'),
            ('1 John 4:11-18', 'Psalm 72:1-2, 10, 12-13', '', '1 Timothy 3:16', 'Mark 6:45-52'),
            ('1 John 4:19–5:4', 'Psalm 72:1-2, 14 and 15bc, 17', '', 'Luke 4:18', 'Luke 4:14-22'),
            ('1 John 5:5-13', 'Psalm 147:12-13, 14-15, 19-20', '', 'See Matthew 4:23', 'Luke 5:12-16'),
            ('1 John 5:14-21', 'Psalm 149:1-2, 3-4, 5-6a and 9b', '', 'Matthew 4:16', 'John 3:22-30'),
            ('Isaiah 42:1-4, 6-7', 'Psalm 29:1-2, 3-4, 3, 9-10', 'Acts 10:34-38', 'See Mark 9:7', 'Mark 1:7-11'),
        )
        for day, (first, psalm, second, verse, gospel) in enumerate(sources, 3):
            with self.subTest(day=day):
                iso = f'2027-01-{day:02}'
                url = f'https://bible.usccb.org/bible/readings/01{day:02}27.cfm'
                row = PRODUCTION_VERIFIED[iso]
                self.assertEqual(row['source'], url)
                self.assertTrue(U.cite_matches(psalm, row['psalm']))
                parts = [('Reading I', first), ('Responsorial Psalm', psalm)]
                if second:
                    parts.append(('Reading II', second))
                parts.extend([('Alleluia', verse), ('Gospel', gospel)])
                if day == 10:
                    fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page', '011027-citations.html')
                    with open(fixture, encoding='utf-8') as f:
                        page = f.read()
                else:
                    body = ''.join(f'<h3 class="name">{label}</h3><p class="address">{escape(cite)}</p>'
                                   f'<p>Synthetic passage number {n}.</p>'
                                   for n, (label, cite) in enumerate(parts, 1))
                    page = (f'<link rel="canonical" href="{url}"><time datetime="{iso}"></time>'
                            f'<div class="wr-block b-verse">{body}</div>')
                feed = {iso: {'link': url, 'sections': [], 'audio': '12345'}}
                report, fetch = plan(f'2027-01-{day-1:02}T23:00:00+00:00', arch=feed,
                                     fetch=Fetcher({url: page}), verified={iso: row})
                self.assertEqual((report['changed'], fetch.urls), ([iso], [url]), report['dates'])
                record = report['candidate'][iso]
                self.assertEqual(record['audio'], '12345')
                self.assertEqual([(s['label'], s['cite']) for s in record['sections']], parts)
                if day == 10:
                    self.assertNotIn('[Reading I 2 text]', record['sections'][0]['text'])


class ScheduledWriteTests(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp(prefix='ora-dated-')
        shutil.copy(os.path.join(ROOT, 'fetch_readings.py'), self.root)
        self.path = os.path.join(self.root, 'readings.json')
        with open(self.path, 'w', encoding='utf-8') as f:
            json.dump(archive(), f)

    def tearDown(self):
        shutil.rmtree(self.root)

    def read(self):
        with open(self.path, encoding='utf-8') as f:
            return json.load(f)

    def test_write_fills_only_today(self):
        with patch.dict(os.environ, {'ORA_READINGS_PUBLICATION_MODE': 'full'}):
            rep = E.run_scheduled(utc('2026-12-11T20:00:00+00:00'), self.root, Fetcher(), CALENDAR, VERIFIED, write=True)
        self.assertEqual(rep['action'], 'written')
        after, before = self.read(), archive()
        self.assertEqual(sorted(k for k in after if after[k] != before.get(k)), ['2026-12-11'])

    def test_scheduled_cli_reports_denied_date_without_rolling_back_good_date(self):
        output = os.path.join(self.root, 'github-output')
        args = ['--ora-root', self.root, '--verified', os.path.join(PILOT, 'verified.json'),
                '--calendar', os.path.join(PILOT, 'calendar.json'),
                '--scheduled', '--write', '--live', '--now', '2026-12-11T20:00:00+00:00']

        def fetch(url):
            if url == DEC11_URL:
                return U.Fetched(url, 200, DEC11_PAGE)
            raise U.HTTPError(url, 403, 'Forbidden', None, None)

        with (patch.dict(os.environ, {'ORA_READINGS_PUBLICATION_MODE': 'full', 'GITHUB_OUTPUT': output}),
              patch.object(U, 'live_fetch', side_effect=fetch)):
            self.assertEqual(E.main(args), 0)  # the save step can still use the good date
        with open(output, encoding='utf-8') as f:
            self.assertEqual(f.read(), 'fetch_failed_dates=2026-12-12\n')
        after = self.read()
        self.assertEqual(len(after['2026-12-11']['sections']), 4)
        self.assertEqual(after['2026-12-12'], archive()['2026-12-12'])

    def test_report_only_by_default_and_references_mode_refused(self):
        with patch.dict(os.environ, {'ORA_READINGS_PUBLICATION_MODE': 'full'}):
            rep = E.run_scheduled(utc('2026-12-11T20:00:00+00:00'), self.root, Fetcher(), CALENDAR, VERIFIED)
        self.assertEqual((rep['action'], self.read()), ('report', archive()))
        with patch.dict(os.environ, {'ORA_READINGS_PUBLICATION_MODE': 'references-only'}), \
                self.assertRaisesRegex(E.Refused, 'full mode'):
            E.run_scheduled(utc('2026-12-11T20:00:00+00:00'), self.root, Fetcher(), CALENDAR, VERIFIED, write=True)
        self.assertEqual(self.read(), archive())

    def test_cli_rejects_mixing_scheduled_with_git_staging(self):
        args = ['--ora-root', self.root, '--verified', os.path.join(PILOT, 'verified.json'), '--scheduled']
        self.assertEqual(E.main(args + ['--submit']), 2)
        self.assertEqual(E.main(['--ora-root', self.root, '--verified', os.path.join(PILOT, 'verified.json'),
                                 '--write']), 2)
        self.assertEqual(self.read(), archive())



def rss_xml(sections, link=DEC11_URL, title='Friday of the Second Week of Advent'):
    """A synthetic USCCB feed with one item, in the feed's own description markup."""
    from xml.sax.saxutils import escape
    body = ''.join(f'<h4>{label} <a href="https://bible.usccb.org/bible/x">{cite}</a></h4><p>{text}</p>'
                   for label, cite, text in sections)
    return ('<?xml version="1.0"?><rss version="2.0"><channel><title>Daily Readings</title>'
            '<copyright>Synthetic fixture</copyright>'
            f'<item><title>{escape(title)}</title><link>{link}</link>'
            f'<description>{escape(body)}</description></item></channel></rss>')


class ImporterThenRecoveryTests(unittest.TestCase):
    """End to end: the real RSS importer (fetch_readings.py) runs first, then scheduled recovery,
    exactly as the update-readings job does."""

    def setUp(self):
        self.root = tempfile.mkdtemp(prefix='ora-e2e-')
        for name in ('fetch_readings.py', 'publication_readings.py'):
            shutil.copy(os.path.join(ROOT, name), self.root)
        shutil.copytree(PILOT, os.path.join(self.root, 'tools', 'dec11-readings-pilot'),
                        ignore=shutil.ignore_patterns('__pycache__'))
        with open(os.path.join(self.root, 'tools', 'dec11-readings-pilot', 'verified.json'),
                  'w', encoding='utf-8') as f:
            json.dump(VERIFIED, f)
        # Pre-stage all four Dec 11 sections the way recovery stages them, with the original audio.
        staged, _ = plan('2026-12-11T02:00:00+00:00')
        self.staged = staged['candidate']
        self.dec11 = copy.deepcopy(self.staged['2026-12-11'])
        self.assertEqual(len(self.dec11['sections']), 4)
        self.assertEqual(self.dec11['audio'], '2439183165')
        self.path = os.path.join(self.root, 'readings.json')
        with open(self.path, 'w', encoding='utf-8') as f:
            json.dump(self.staged, f)

    def tearDown(self):
        shutil.rmtree(self.root)

    def import_rss(self, xml):
        import subprocess
        feed = os.path.join(self.root, 'feed.xml')
        with open(feed, 'w', encoding='utf-8') as f:
            f.write(xml)
        env = {**os.environ, 'ORA_READINGS_PUBLICATION_MODE': 'full'}
        env.pop('GITHUB_OUTPUT', None)
        done = subprocess.run([sys.executable, '-B', 'fetch_readings.py', '--file', feed, '--out', 'readings.json',
                               '--no-audio', '--no-justice'], cwd=self.root, env=env, capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr)
        return done.stdout

    def recover(self):
        with patch.dict(os.environ, {'ORA_READINGS_PUBLICATION_MODE': 'full'}):
            return E.run_scheduled(utc('2026-12-11T20:00:00+00:00'), self.root, Fetcher(), CALENDAR, VERIFIED,
                                   write=True)

    def read(self):
        with open(self.path, encoding='utf-8') as f:
            return json.load(f)

    def test_gospel_only_rss_item_cannot_erase_staged_sections(self):
        out = self.import_rss(rss_xml([('Gospel', 'Matthew 11:16-19', 'Synthetic Gospel-only feed text.')]))
        self.recover()
        final = self.read()['2026-12-11']
        self.assertEqual([s['label'] for s in final['sections']],
                         ['Reading 1', 'Responsorial Psalm', 'Alleluia', 'Gospel'])
        self.assertEqual(final['sections'], self.dec11['sections'])
        self.assertEqual(final['audio'], '2439183165')
        self.assertEqual(final, self.dec11)
        self.assertIn('2026-12-11', out)                                  # the importer says why it kept it

    def test_complete_correctly_dated_rss_with_unordered_changed_words_is_held(self):
        sections = [('Reading I', 'Isaiah 48:17-19', 'Synthetic corrected first reading.'),
                    ('Responsorial Psalm', 'Psalm 1:1-2, 3, 4 and 6', 'Synthetic corrected psalm text.'),
                    ('Alleluia', '', 'R. Alleluia. Synthetic corrected acclamation verse.'),
                    ('Gospel', 'Matthew 11:16-19', 'Synthetic corrected Gospel text.')]
        log = self.import_rss(rss_xml(sections))
        rep = self.recover()
        final = self.read()['2026-12-11']
        # A validated citation does not prove changed wording is a newer
        # source revision. Keep the existing passage text independently of
        # display-label typography; report the potential correction by hash.
        self.assertEqual([s['text'] for s in final['sections']], [s['text'] for s in self.dec11['sections']])
        self.assertEqual(final['link'], DEC11_URL)
        self.assertEqual(final['audio'], '2439183165')
        self.assertIn('possible correction held', log)
        self.assertNotIn('Synthetic corrected', log)
        self.assertEqual(rep['dates'][0]['source'], 'archive')
        self.assertEqual(rep['changed'], [])

    def test_complete_verified_rss_fills_audio_only_record_without_review_flag(self):
        sections = [('Reading I', 'Isaiah 48:17-19', 'Synthetic first reading.'),
                    ('Responsorial Psalm', 'Psalm 1:1-2, 3, 4 and 6', 'Synthetic psalm text.'),
                    ('Alleluia', '', 'R. Alleluia. Synthetic acclamation verse.'),
                    ('Gospel', 'Matthew 11:16-19', 'Synthetic Gospel text.')]
        archive = self.read()
        archive['2026-12-11']['sections'] = []
        with open(self.path,'w',encoding='utf-8') as f: json.dump(archive,f)
        log=self.import_rss(rss_xml(sections))
        self.assertNotIn('possible correction held', log)
        final=self.read()['2026-12-11']
        self.assertEqual([(s['label'],s['cite'],s['text']) for s in final['sections']],sections)
        self.assertEqual(final['audio'],'2439183165')

    def assert_saved_record_kept(self, sections, reason):
        out = self.import_rss(rss_xml(sections))
        self.recover()
        final = self.read()['2026-12-11']
        self.assertEqual(final['sections'], self.dec11['sections'])
        self.assertEqual(final['audio'], '2439183165')
        self.assertEqual(final, self.dec11)
        self.assertIn(reason, out)

    def test_four_sections_with_a_duplicate_gospel_instead_of_the_psalm_are_refused(self):
        self.assert_saved_record_kept([
            ('Reading I', 'Isaiah 48:17-19', 'Synthetic first reading.'),
            ('Gospel', 'Matthew 11:16-19', 'Synthetic Gospel text in the psalm slot.'),
            ('Alleluia', '', 'R. Alleluia. Synthetic acclamation verse text.'),
            ('Gospel', 'Matthew 11:16-19', 'Synthetic Gospel text.')], 'duplicate_section:gospel')

    def test_four_sections_with_a_wrong_gospel_are_refused(self):
        self.assert_saved_record_kept([
            ('Reading I', 'Isaiah 48:17-19', 'Synthetic first reading.'),
            ('Responsorial Psalm', 'Psalm 1:1-2, 3, 4 and 6', 'Synthetic psalm text.'),
            ('Alleluia', '', 'R. Alleluia. Synthetic acclamation verse text.'),
            ('Gospel', 'Luke 1:39-47', 'Synthetic wrong Gospel text.')], 'pin_mismatch:gospel')

    def test_unverified_complete_dates_hold_changed_appointments_for_review(self):
        dec12 = 'https://bible.usccb.org/bible/readings/121226.cfm'
        archive = self.read()
        archive['2026-12-12'] = {'audio': '2439183240', 'link': dec12, 'sections': [
            {'label': l, 'cite': c, 'text': 'Saved synthetic text.'}
            for l, c in (('Reading 1', 'Zechariah 2:14-17'), ('Responsorial Psalm', 'Judith 13:18bcde, 19'),
                         ('Alleluia', ''), ('Gospel', 'Luke 1:26-38'))]}
        with open(self.path, 'w', encoding='utf-8') as f:
            json.dump(archive, f)
        incoming = [('Reading I', 'Zechariah 2:14-17', 'Feed text.'), ('Responsorial Psalm', 'Judith 13', 'Feed text.'),
                    ('Alleluia', '', 'R. Alleluia. Feed acclamation verse.'), ('Gospel', 'Luke 1:39-47', 'Feed text.')]
        out = self.import_rss(rss_xml(incoming, link=dec12, title='Our Lady of Guadalupe'))
        final = self.read()['2026-12-12']
        self.assertEqual(final, archive['2026-12-12'])
        self.assertIn('appointment identity differs', out)
        self.assertEqual(final['audio'], '2439183240')

    def test_audio_only_then_gospel_only_rss_is_recovered_from_the_verified_page(self):
        archive = self.read()
        archive['2026-12-11'] = {'audio': '2439183165', 'link': DEC11_URL, 'sections': []}
        with open(self.path, 'w', encoding='utf-8') as f:
            json.dump(archive, f)
        out = self.import_rss(rss_xml([('Gospel', 'Matthew 11:16-19', 'Synthetic Gospel-only feed text.')]))
        after_import = self.read()['2026-12-11']
        self.assertEqual(after_import, archive['2026-12-11'])  # still audio-only before recovery
        self.assertIn('missing_section:reading1', out)
        rep = self.recover()
        final = self.read()['2026-12-11']
        self.assertEqual(rep['changed'], ['2026-12-11'])
        self.assertEqual([(s['label'], s['cite']) for s in final['sections']], [
            ('Reading 1', 'Isaiah 48:17-19'), ('Responsorial Psalm', 'Psalm 1:1-2, 3, 4 and 6'),
            ('Alleluia', ''), ('Gospel', 'Matthew 11:16-19')])
        self.assertEqual(final['sections'], self.dec11['sections'])          # the verified page's own text
        self.assertEqual(final['sections'][-1]['text'].splitlines()[-1], 'Synthetic final line.')
        self.assertEqual(final['audio'], '2439183165')
        others = lambda a: {k: v for k, v in a.items() if not k.startswith('_') and k != '2026-12-11'}
        self.assertEqual(others(self.read()), others(archive))                  # no other date changed

    def test_complete_verified_rss_fills_an_audio_only_record(self):
        archive = self.read()
        archive['2026-12-11'] = {'audio': '2439183165', 'link': DEC11_URL, 'sections': []}
        with open(self.path, 'w', encoding='utf-8') as f:
            json.dump(archive, f)
        sections = [('Reading I', 'Isaiah 48:17-19', 'Synthetic first reading.'),
                    ('Responsorial Psalm', 'Psalm 1:1-2, 3, 4 and 6', 'Synthetic psalm.'),
                    ('Alleluia', '', 'R. Alleluia. Synthetic acclamation verse.'),
                    ('Gospel', 'Matthew 11:16-19', 'Synthetic Gospel.')]
        self.import_rss(rss_xml(sections))
        final = self.read()['2026-12-11']
        self.assertEqual([(s['label'], s['cite'], s['text']) for s in final['sections']], sections)
        self.assertEqual(final['audio'], '2439183165')

    def test_wrongly_dated_rss_item_does_not_touch_dec11(self):
        self.import_rss(rss_xml([('Gospel', 'Matthew 11:16-19', 'Synthetic text.')],
                                link='https://bible.usccb.org/bible/readings/121026.cfm'))
        self.recover()
        self.assertEqual(self.read()['2026-12-11'], self.dec11)

class FirstOrdinaryWeekRecoveryTests(unittest.TestCase):
    def test_january_11_recovers_its_own_default_and_keeps_audio(self):
        from pathlib import Path

        iso = '2027-01-11'
        day = dt.date.fromisoformat(iso)
        url = U.page_url(day)
        page = (Path(ROOT) / 'tests' / 'fixtures' / 'usccb-dated-page' /
                '011127-citations.html').read_text(encoding='utf-8')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-10': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-11T00:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-10'], saved['2027-01-10'])
        self.assertEqual(report['candidate'][iso]['audio'], '1234567')
        self.assertEqual([section['cite'] for section in report['candidate'][iso]['sections']],
                         ['Hebrews 1:1-6', 'Psalm 97:1 and 2b, 6 and 7c, 9', 'Mark 1:15', 'Mark 1:14-20'])
        self.assertIn(url, fetch.urls)
        wrong = page.replace('Mark 1:14-20', 'Mark 1:21-28')
        result = U.prepare_date(day, saved, {}, Fetcher({url: wrong}), CALENDAR,
                                verified=PRODUCTION_VERIFIED, require_verified=True)
        self.assertFalse(result.accepted, result.to_dict())
        self.assertEqual(saved[iso]['sections'], [])

    def test_january_12_uses_verified_page_and_leaves_january_11_untouched(self):
        iso = '2027-01-12'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '011227-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-11': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-12T00:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-11'], saved['2027-01-11'])
        self.assertEqual(report['candidate'][iso]['audio'], '1234567')
        self.assertEqual([s['cite'] for s in report['candidate'][iso]['sections']],
                         ['Hebrews 2:5-12', 'Psalm 8:2ab and 5, 6-7, 8-9',
                          '1 Thessalonians 2:13', 'Mark 1:21-28'])
        self.assertIn(url, fetch.urls)

    def test_january_13_uses_verified_page_and_leaves_january_12_untouched(self):
        iso = '2027-01-13'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '011327-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-12': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-13T00:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-12'], saved['2027-01-12'])
        self.assertEqual(report['candidate'][iso]['audio'], '1234567')
        self.assertEqual([s['cite'] for s in report['candidate'][iso]['sections']],
                         ['Hebrews 2:14-18', 'Psalm 105:1-2, 3-4, 6-7, 8-9',
                          'John 10:27', 'Mark 1:29-39'])
        self.assertIn(url, fetch.urls)

    def test_january_14_uses_verified_page_and_leaves_january_13_untouched(self):
        iso = '2027-01-14'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '011427-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-13': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-14T00:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-13'], saved['2027-01-13'])
        self.assertEqual(report['candidate'][iso]['audio'], '1234567')
        self.assertEqual([s['cite'] for s in report['candidate'][iso]['sections']],
                         ['Hebrews 3:7-14', 'Psalm 95:6-7c, 8-9, 10-11',
                          'Matthew 4:23', 'Mark 1:40-45'])
        self.assertIn(url, fetch.urls)

    def test_january_15_uses_verified_page_and_leaves_january_14_untouched(self):
        iso = '2027-01-15'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '011527-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-14': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-15T00:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-14'], saved['2027-01-14'])
        self.assertEqual(report['candidate'][iso]['audio'], '1234567')
        self.assertEqual([s['cite'] for s in report['candidate'][iso]['sections']],
                         ['Hebrews 4:1-5, 11', 'Psalm 78:3 & 4bc, 6c-7, 8',
                          'Luke 7:16', 'Mark 2:1-12'])
        self.assertIn(url, fetch.urls)

    def test_january_17_recovers_even_if_january_16_is_unavailable(self):
        iso = '2027-01-17'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '011727-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-16': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-17T00:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-16'], saved['2027-01-16'])
        self.assertEqual(report['candidate'][iso]['audio'], '1234567')
        self.assertEqual([s['cite'] for s in report['candidate'][iso]['sections']],
                         ['1 Samuel 3:3b-10, 19', 'Psalm 40:2, 4, 7-8, 8-9, 10',
                          '1 Corinthians 6:13c-15a, 17-20', 'John 1:41, 17b', 'John 1:35-42'])
        self.assertEqual(fetch.urls, [U.page_url(dt.date(2027, 1, 16)), url])


    def test_january_18_uses_verified_page_and_keeps_january_17(self):
        iso = '2027-01-18'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '011827-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-17': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-18T17:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-17'], saved['2027-01-17'])
        self.assertEqual(report['candidate'][iso]['audio'], '1234567')
        self.assertEqual([s['cite'] for s in report['candidate'][iso]['sections']],
                         ['Hebrews 5:1-10', 'Psalm 110:1, 2, 3, 4',
                          'Hebrews 4:12', 'Mark 2:18-22'])
        # The following date is covered, but an unavailable page is not published.
        self.assertEqual(fetch.urls, [url, U.page_url(dt.date(2027, 1, 19))])


    def test_january_19_uses_verified_page_and_keeps_january_18(self):
        iso = '2027-01-19'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '011927-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-18': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-19T17:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-18'], saved['2027-01-18'])
        self.assertEqual(report['candidate'][iso]['audio'], '1234567')
        self.assertEqual([s['cite'] for s in report['candidate'][iso]['sections']],
                         ['Hebrews 6:10-20', 'Psalm 111:1-2, 4-5, 9, 10c',
                          'Ephesians 1:17-18', 'Mark 2:23-28'])
        self.assertEqual(fetch.urls, [url, U.page_url(dt.date(2027, 1, 20))])


    def test_january_20_uses_verified_page_and_keeps_january_19(self):
        iso = '2027-01-20'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '012027-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-19': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-20T17:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-19'], saved['2027-01-19'])
        self.assertEqual(report['candidate'][iso]['audio'], '1234567')
        self.assertEqual([s['cite'] for s in report['candidate'][iso]['sections']],
                         ['Hebrews 7:1-3, 15-17', 'Psalm 110:1, 2, 3, 4',
                          'See Matthew 4:23', 'Mark 3:1-6'])
        self.assertEqual(fetch.urls, [url, U.page_url(dt.date(2027, 1, 21))])

    def test_january_21_uses_default_not_the_linked_saint_agnes_readings(self):
        iso = '2027-01-21'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '012127-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-20': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-21T17:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-20'], saved['2027-01-20'])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], '1234567')
        self.assertEqual([s['cite'] for s in record['sections']],
                         ['Hebrews 7:25—8:6', 'Psalm 40:7-8a, 8b-9, 10, 17',
                          '2 Timothy 1:10', 'Mark 3:7-12'])
        self.assertNotIn('Saint Agnes', record['sections'][-1]['text'])
        self.assertEqual(fetch.urls, [url, U.page_url(dt.date(2027, 1, 22))])


    def test_january_22_keeps_the_linked_special_mass_separate(self):
        iso = '2027-01-22'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '012227-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-21': {'audio': '7654321', 'sections': []}}
        report, fetch = plan('2027-01-22T17:00:00+00:00', arch=saved,
                             fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(report['candidate']['2027-01-21'], saved['2027-01-21'])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], '1234567')
        self.assertEqual([s['cite'] for s in record['sections']],
                         ['Hebrews 8:6-13', 'Psalm 85:8 and 10, 11-12, 13-14',
                          '2 Corinthians 5:19', 'Mark 3:13-19'])
        self.assertNotIn('Readings for the Day of Prayer', record['sections'][-1]['text'])
        self.assertEqual(fetch.urls, [url, U.page_url(dt.date(2027, 1, 23))])
        # A wrong set still tagged with the correct dated URL must not publish.
        wrong = page.replace('Hebrews 8:6-13', 'Isaiah 49:1-6').replace('Mark 3:13-19', 'Luke 1:39-56')
        rejected, _ = plan('2027-01-22T17:00:00+00:00', arch=saved,
                           fetch=Fetcher({url: wrong}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(rejected['changed'], [])
        self.assertFalse(rejected['candidate'][iso]['sections'])


    def test_january_23_and_24_recover_distinct_dates_and_keep_audio(self):
        dates = ['2027-01-23', '2027-01-24']
        urls = [U.page_url(dt.date.fromisoformat(i)) for i in dates]
        pages = []
        for iso in dates:
            fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                                   f'01{iso[-2:]}27-citations.html')
            with open(fixture, encoding='utf-8') as source:
                pages.append(source.read())
        saved = {iso: {'audio': str(1234567 + i), 'sections': []}
                 for i, iso in enumerate(dates)}
        saved['2027-01-22'] = {'audio': '7654321', 'sections': []}
        report, fetch = plan('2027-01-23T17:00:00+00:00', arch=saved,
                             fetch=Fetcher(dict(zip(urls, pages))), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], dates, report['dates'])
        self.assertEqual(fetch.urls, urls)
        self.assertEqual(report['candidate']['2027-01-22'], saved['2027-01-22'])
        expected = [
            ['Hebrews 9:2-3, 11-14', 'Psalm 47:2-3, 6-7, 8-9', 'See Acts 16:14b', 'Mark 3:20-21'],
            ['Jonah 3:1-5, 10', 'Psalm 25:4-5, 6-7, 8-9', '1 Corinthians 7:29-31',
             'Mark 1:15', 'Mark 1:14-20'],
        ]
        for iso, expected_cites in zip(dates, expected):
            record = report['candidate'][iso]
            self.assertEqual(record['audio'], saved[iso]['audio'])
            self.assertEqual([s['cite'] for s in record['sections']], expected_cites)
        self.assertNotIn('Optional Memorial', report['candidate'][dates[0]]['sections'][-1]['text'])

        # Even with the correct URL and date, a wrong Sunday Second Reading fails closed.
        wrong_sunday = pages[1].replace('1 Corinthians 7:29-31', '1 Corinthians 7:32-35')
        rejected, _ = plan('2027-01-23T17:00:00+00:00', arch=saved,
                           fetch=Fetcher({urls[0]: pages[0], urls[1]: wrong_sunday}),
                           verified=PRODUCTION_VERIFIED)
        self.assertEqual(rejected['changed'], dates[:1])
        self.assertEqual(rejected['candidate'][dates[1]], saved[dates[1]])



    def test_conversion_of_saint_paul_retains_alternate_and_audio(self):
        iso = '2027-01-25'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '012527-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []}}
        report, _ = plan('2027-01-25T17:00:00+00:00', arch=saved,
                         fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], '1234567')
        self.assertEqual([s['cite'] for s in record['sections']],
                         ['Acts 22:3-16', 'Psalm 117:1bc, 2', 'John 15:16', 'Mark 16:15-18'])
        self.assertEqual(record['sections'][0]['alternatives'][0]['cite'], 'Acts 9:1-22')

    def test_january_27_weekday_with_uncited_acclamation(self):
        iso = '2027-01-27'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '012727-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-28': {'audio': '7654321', 'sections': []}}
        fetch = Fetcher({url: page})
        report, _ = plan('2027-01-27T17:00:00+00:00', arch=saved,
                         fetch=fetch, verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], '1234567')
        self.assertEqual([s['cite'] for s in record['sections']],
                         ['Hebrews 10:11-18', 'Psalm 110:1, 2, 3, 4', '', 'Mark 4:1-20'])
        self.assertNotIn('Optional Memorial', record['sections'][-1]['text'])
        self.assertEqual(report['candidate']['2027-01-28'], saved['2027-01-28'])


    def test_january_29_keeps_its_dated_text_and_audio_separate(self):
        iso = '2027-01-29'
        url = U.page_url(dt.date.fromisoformat(iso))
        fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                               '012927-citations.html')
        with open(fixture, encoding='utf-8') as source:
            page = source.read()
        saved = {iso: {'audio': '1234567', 'sections': []},
                 '2027-01-28': {'audio': '7654321', 'sections': []}}
        fetch = Fetcher({url: page})
        report, _ = plan('2027-01-29T17:00:00+00:00', arch=saved,
                         fetch=fetch, verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], '1234567')
        self.assertEqual([s['cite'] for s in record['sections']],
                         ['Hebrews 10:32-39', 'Psalm 37:3-4, 5-6, 23-24, 39-40', 'See Matthew 11:25', 'Mark 4:26-34'])
        self.assertEqual(report['candidate']['2027-01-28'], saved['2027-01-28'])


    def test_january_memorials_use_dated_readings_and_keep_inline_alternate(self):
        for iso, citations, alt in [('2027-01-26', ['2 Timothy 1:1-8', 'Psalm 96:1-2a, 2b-3, 7-8a, 10', 'See Matthew 11:25', 'Mark 3:31-35'], 'Titus 1:1-5'), ('2027-01-28', ['Hebrews 10:19-25', 'Psalm 24:1-2, 3-4ab, 5-6', 'Psalm 119:105', 'Mark 4:21-25'], '')]:
            with self.subTest(iso=iso):
                url = U.page_url(dt.date.fromisoformat(iso))
                fixture = os.path.join(ROOT, 'tests', 'fixtures', 'usccb-dated-page',
                                       '01' + iso[-2:] + '27-citations.html')
                with open(fixture, encoding='utf-8') as source:
                    page = source.read()
                saved = {iso: {'audio': '1234567', 'sections': []}}
                report, _ = plan(iso + 'T17:00:00+00:00', arch=saved,
                                 fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
                self.assertEqual(report['changed'], [iso], report['dates'])
                record = report['candidate'][iso]
                self.assertEqual(record['audio'], '1234567')
                self.assertEqual([s['cite'] for s in record['sections']], citations)
                self.assertEqual([x['cite'] for x in record['sections'][0].get('alternatives', [])],
                                 [alt] if alt else [])


class JanuaryCoverageBoundaryTests(unittest.TestCase):
    def test_new_appointments_recover_only_the_verified_date(self):
        cases = [
            ('2027-01-16', '310', 'Saturday of the First Week in Ordinary Time',
             [('Reading 1', 'Hebrews 4:12-16'), ('Responsorial Psalm', 'Psalm 19:8, 9, 10, 15'),
              ('Alleluia', 'Luke 4:18'), ('Gospel', 'Mark 2:13-17')]),
        ]
        for iso, number, name, appointments in cases:
            with self.subTest(date=iso):
                url = U.page_url(dt.date.fromisoformat(iso))
                blocks = ''.join(
                    f'<header class="content-header"><h3 class="name">{label}</h3>'
                    f'<p class="address">{cite}</p></header><p>Synthetic section text.</p>'
                    for label, cite in appointments)
                page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                        f'<ul class="pager"><li class="current"><time datetime="{iso}">{iso}</time></li></ul>'
                        f'<div class="b-lectionary"><h2>{name}</h2><p>Lectionary: {number}</p></div>'
                        f'<div class="b-verse">{blocks}</div></body></html>')
                neighbor = '2027-01-15'
                saved = {iso: {'audio': '1234567', 'sections': []},
                         neighbor: {'audio': '7654321', 'sections': []}}
                report, fetch = plan(iso + 'T12:00:00-05:00', arch=saved,
                                     fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
                self.assertEqual(report['changed'], [iso], report['dates'])
                self.assertEqual(report['candidate'][neighbor], saved[neighbor])
                self.assertEqual(report['candidate'][iso]['audio'], '1234567')
                self.assertEqual([s['cite'] for s in report['candidate'][iso]['sections']],
                                 [cite for _, cite in appointments])

    def test_last_january_weekend_fills_two_distinct_records(self):
        cases = {
            '2027-01-30': ('Saturday of the Third Week in Ordinary Time', '322', [
                ('Reading I', 'Hebrews 11:1-2, 8-19'),
                ('Responsorial Psalm', 'Luke 1:69-70, 71-72, 73-75'),
                ('Alleluia', 'John 3:16'), ('Gospel', 'Mark 4:35-41')]),
            '2027-01-31': ('Fourth Sunday in Ordinary Time', '71', [
                ('Reading 1', 'Deuteronomy 18:15-20'),
                ('Responsorial Psalm', 'Psalm 95:1-2, 6-7, 7-9'),
                ('Reading 2', '1 Corinthians 7:32-35'),
                ('Alleluia', 'Matthew 4:16'), ('Gospel', 'Mark 1:21-28')]),
        }
        pages, saved = {}, {}
        for i, (iso, (title, number, appointments)) in enumerate(cases.items()):
            url = U.page_url(dt.date.fromisoformat(iso))
            blocks = ''.join(
                f'<header class="content-header"><h3 class="name">{label}</h3>'
                f'<p class="address">{cite}</p></header><p>Synthetic {iso} passage.</p>'
                for label, cite in appointments)
            pages[url] = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                          f'<time datetime="{iso}">{iso}</time>'
                          f'<div class="b-lectionary"><h2>{title}</h2><p>Lectionary: {number}</p></div>'
                          f'<div class="b-verse">{blocks}</div></body></html>')
            saved[iso] = {'audio': str(99001+i), 'sections': []}
        neighbor = '2027-01-29'
        saved[neighbor] = {'audio': '99000', 'sections': []}
        now = '2027-01-30T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher(pages), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], list(cases), report['dates'])
        candidate = report['candidate']
        self.assertEqual(candidate[neighbor], saved[neighbor])
        for iso, (_, _, appointments) in cases.items():
            self.assertEqual(candidate[iso]['audio'], saved[iso]['audio'])
            self.assertEqual([s['cite'] for s in candidate[iso]['sections']],
                             [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=candidate, fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['candidate'], candidate)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])

class VerifiedPsalmPinTests(unittest.TestCase):
    def test_all_supplied_weekday_psalms_are_enforced_without_requiring_second_reading(self):
        checked = []
        for iso, row in PRODUCTION_VERIFIED.items():
            if row.get('second') or not row.get('psalm') or iso == '2026-12-24':
                continue
            day = dt.date.fromisoformat(iso)
            exp = U.expectation_for(day, CALENDAR(day), PRODUCTION_VERIFIED, require_verified=True)
            self.assertTrue(exp.supported, iso)
            self.assertEqual(exp.forms[exp.default].pins[U.PS], row['psalm'], iso)
            # Each test uses citations only and synthetic text. A plausible but
            # unrelated psalm may never pass with matching first reading and Gospel.
            good = [
                {'label':'Reading 1', 'cite': row.get('first_options', [row['first']])[0], 'text':'Synthetic first reading.'},
                {'label':'Responsorial Psalm', 'cite': row['psalm'], 'text':'Synthetic psalm text.'},
                {'label':'Alleluia', 'cite':'', 'text':'Synthetic acclamation verse.'},
                {'label':'Gospel', 'cite':row['gospel'], 'text':'Synthetic gospel text.'},
            ]
            self.assertFalse(U.check_sections(good, exp.forms[exp.default]), iso)
            wrong = copy.deepcopy(good)
            wrong[1]['cite'] = 'Psalm 151:1-7'
            self.assertTrue(any(reason.startswith('pin_mismatch:') for reason in U.check_sections(wrong, exp.forms[exp.default])), iso)
            checked.append(iso)
        self.assertGreaterEqual(len(checked), 40)

    def test_exact_ampersand_separator_is_equivalent_but_verse_numbers_are_not(self):
        self.assertTrue(U.cite_matches('Psalm 78:3 and 4bc, 6c-7, 8', 'Psalm 78:3 & 4bc, 6c-7, 8'))
        self.assertFalse(U.cite_matches('Psalm 78:3 and 4b, 6c-7, 8', 'Psalm 78:3 & 4bc, 6c-7, 8'))


class FebruaryCoverageBoundaryTests(unittest.TestCase):
    def test_february_one_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-01'
        neighbor = '2027-02-02'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Hebrews 11:32-40'),
            ('Responsorial', 'Psalm 31:20, 21, 22, 23, 24'),
            ('Alleluia', 'Luke 7:16'), ('Gospel', 'Mark 5:1-20'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Monday of the Fourth Week in Ordinary Time</h2>'
                '<p>Lectionary: 323</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Mark 5:1-20', 'Mark 6:14-29')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)
        self.assertEqual(record['sections'][1]['label'], 'Responsorial')
        for invalid in ('Responsorial Hymn', 'Psalm for another Mass'):
            refused, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('>Responsorial<', '>'+invalid+'<')}), verified=PRODUCTION_VERIFIED)
            self.assertEqual(refused['changed'], [])
            self.assertEqual(refused['candidate'], saved)
        wrong_psalm, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Psalm 31:20, 21, 22, 23, 24', 'Psalm 32:1-2')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(wrong_psalm['changed'], [])
        self.assertEqual(wrong_psalm['candidate'], saved)



    def test_february_four_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-04'
        neighbor = '2027-02-05'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Hebrews 12:18-19, 21-24'),
            ('Responsorial Psalm', 'Psalm 48:2-3ab, 3cd-4, 9, 10-11'),
            ('Alleluia', 'Mark 1:15'), ('Gospel', 'Mark 6:7-13'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Thursday of the Fourth Week in Ordinary Time</h2>'
                '<p>Lectionary: 326</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Mark 6:7-13', 'Mark 6:14-29')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_february_six_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-06'
        neighbor = '2027-02-07'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Hebrews 13:15-17, 20-21'),
            ('Responsorial Psalm', 'Psalm 23:1-3a, 3b-4, 5, 6'),
            ('Alleluia', 'John 10:27'), ('Gospel', 'Mark 6:30-34'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Memorial of Saint Paul Miki and Companions, Martyrs</h2>'
                '<p>Lectionary: 328</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        # Historical single-date boundary; the next date now has its own coverage.
        verified = {k:v for k,v in PRODUCTION_VERIFIED.items() if k != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=verified)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        wrong_psalm, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Psalm 23:1-3a, 3b-4, 5, 6', 'Psalm 24:1-2')}), verified=verified)
        self.assertEqual(wrong_psalm['changed'], [])
        self.assertEqual(wrong_psalm['candidate'], saved)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Mark 6:30-34', 'Mark 6:14-29')}), verified=verified)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_february_seven_sunday_and_next_weekday_stay_distinct(self):
        sunday, monday = '2027-02-07', '2027-02-08'
        rows = {
            sunday: ('Fifth Sunday in Ordinary Time', 74, [
                ('Reading 1', 'Job 7:1-4, 6-7'),
                ('Responsorial Psalm', 'Psalm 147:1-2, 3-4, 5-6'),
                ('Reading 2', '1 Corinthians 9:16-19, 22-23'),
                ('Alleluia', 'Matthew 8:17'), ('Gospel', 'Mark 1:29-39')]),
            monday: ('Monday of the Fifth Week in Ordinary Time', 329, [
                ('Reading 1', 'Genesis 1:1-19'),
                ('Responsorial Psalm', 'Psalm 104:1-2a, 5-6, 10, 12, 24, 35c'),
                ('Alleluia', 'Matthew 4:23'), ('Gospel', 'Mark 6:53-56')]),
        }
        pages = {}
        for iso, (title, lectionary, appointments) in rows.items():
            url = U.page_url(dt.date.fromisoformat(iso))
            blocks = ''.join(
                f'<header class="content-header"><h3 class="name">{label}</h3>'
                f'<p class="address">{cite}</p></header><p>Synthetic {iso} section {i}.</p>'
                for i, (label, cite) in enumerate(appointments))
            pages[url] = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                          f'<time datetime="{iso}">{iso}</time>'
                          f'<div class="b-lectionary"><h2>{title}</h2>'
                          f'<p>Lectionary: {lectionary}</p></div>'
                          f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {sunday: {'audio':'1234567','sections':[]}, monday:{'audio':'7654321','sections':[]}}
        now = sunday + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher(pages), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [sunday,monday], report['dates'])
        self.assertEqual(fetch.urls, list(pages))
        for iso in rows:
            record = report['candidate'][iso]
            self.assertEqual(record['audio'],saved[iso]['audio'])
            self.assertEqual([x['cite'] for x in record['sections']], [c for _,c in rows[iso][2]])
        repeated, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeated['changed'], [])
        self.assertEqual(fetch.urls, [])
        wrong = dict(pages)
        url = U.page_url(dt.date.fromisoformat(sunday))
        wrong[url] = wrong[url].replace('1 Corinthians 9:16-19, 22-23','1 Corinthians 7:32-35')
        refused, _ = plan(now, arch=saved, fetch=Fetcher(wrong), verified=PRODUCTION_VERIFIED)
        self.assertEqual(refused['changed'], [monday])
        self.assertEqual(refused['candidate'][sunday], saved[sunday])


    def test_february_eight_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-08'
        neighbor = '2027-02-09'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Genesis 1:1-19'),
            ('Responsorial Psalm', 'Psalm 104:1-2a, 5-6, 10, 12, 24, 35c'),
            ('Alleluia', 'Matthew 4:23'), ('Gospel', 'Mark 6:53-56'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Monday of the Fifth Week in Ordinary Time</h2>'
                '<p>Lectionary: 329</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Mark 6:53-56', 'Mark 7:1-13')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_february_eleven_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-11'
        neighbor = '2027-02-12'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Deuteronomy 30:15-20'),
            ('Responsorial Psalm', 'Psalm 1:1-2, 3, 4 and 6'),
            ('Alleluia', 'Matthew 4:17'), ('Gospel', 'Luke 9:22-25'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Thursday after Ash Wednesday</h2>'
                '<p>Lectionary: 220</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        verified = {k:v for k,v in PRODUCTION_VERIFIED.items() if k != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=verified)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Luke 9:22-25', 'Matthew 9:14-15')}), verified=verified)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_february_thirteen_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-13'
        neighbor = '2027-02-14'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Isaiah 58:9b-14'),
            ('Responsorial Psalm', 'Psalm 86:1-2, 3-4, 5-6'),
            ('Verse Before the Gospel', 'Ezekiel 33:11'), ('Gospel', 'Luke 5:27-32'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Saturday after Ash Wednesday</h2>'
                '<p>Lectionary: 222</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'link': U.page_url(dt.date.fromisoformat(neighbor)),
                            'title': 'First Sunday of Lent',
                            'sections': [dict(label=label,cite=cite,text=f'Synthetic adjacent {i} passage.')
                                         for i,(label,cite) in enumerate([
                                             ('Reading 1','Genesis 9:8-15'),
                                             ('Responsorial Psalm','Psalm 25:4-5, 6-7, 8-9.'),
                                             ('Reading 2','1 Peter 3:18-22'),
                                             ('Verse Before the Gospel','Matthew 4:4b'),
                                             ('Gospel','Mark 1:12-15')])]}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Luke 5:27-32', 'Matthew 9:14-15')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_february_twelve_and_thirteen_recover_independently(self):
        friday, saturday = '2027-02-12', '2027-02-13'
        rows = {
            friday: ('Friday after Ash Wednesday', 221, [
                ('Reading 1', 'Isaiah 58:1-9a'),
                ('Responsorial Psalm', 'Psalm 51:3-4, 5-6ab, 18-19'),
                ('Verse Before the Gospel', 'See Amos 5:14'),
                ('Gospel', 'Matthew 9:14-15')]),
            saturday: ('Saturday after Ash Wednesday', 222, [
                ('Reading 1', 'Isaiah 58:9b-14'),
                ('Responsorial Psalm', 'Psalm 86:1-2, 3-4, 5-6'),
                ('Verse Before the Gospel', 'Ezekiel 33:11'),
                ('Gospel', 'Luke 5:27-32')]),
        }
        pages = {}
        for iso, (title, lectionary, appointments) in rows.items():
            url = U.page_url(dt.date.fromisoformat(iso))
            blocks = ''.join(
                f'<header class="content-header"><h3 class="name">{label}</h3>'
                f'<p class="address">{cite}</p></header><p>Synthetic {iso} section {i}.</p>'
                for i, (label, cite) in enumerate(appointments))
            pages[url] = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                          f'<time datetime="{iso}">{iso}</time>'
                          f'<div class="b-lectionary"><h2>{title}</h2>'
                          f'<p>Lectionary: {lectionary}</p></div>'
                          f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {friday: {'audio':'1234567','sections':[]}, saturday:{'audio':'7654321','sections':[]}}
        now = friday + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher(pages), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [friday,saturday], report['dates'])
        self.assertEqual(fetch.urls, list(pages))
        for iso in rows:
            record = report['candidate'][iso]
            self.assertEqual(record['audio'],saved[iso]['audio'])
            self.assertEqual([x['cite'] for x in record['sections']], [c for _,c in rows[iso][2]])
        repeated, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeated['changed'], [])
        self.assertEqual(fetch.urls, [])
        wrong = dict(pages)
        url = U.page_url(dt.date.fromisoformat(friday))
        wrong[url] = wrong[url].replace('Psalm 51:3-4, 5-6ab, 18-19','Psalm 86:1-2, 3-4, 5-6')
        refused, _ = plan(now, arch=saved, fetch=Fetcher(wrong), verified=PRODUCTION_VERIFIED)
        self.assertEqual(refused['changed'], [saturday])
        self.assertEqual(refused['candidate'][friday], saved[friday])


    def test_february_fifteen_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-15'
        neighbor = '2027-02-16'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Leviticus 19:1-2, 11-18'),
            ('Responsorial Psalm', 'Psalm 19:8, 9, 10, 15'),
            ('Verse Before the Gospel', '2 Corinthians 6:2b'), ('Gospel', 'Matthew 25:31-46'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><title>Monday of the First Week of Lent | USCCB</title><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Monday of the First Week of Lent</h2>'
                '<p>Lectionary: 224</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Leviticus 19:1-2, 11-18', 'Leviticus 19:1-2, 11-15')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)
        for bad in (page.replace('Psalm 19:8, 9, 10, 15', 'Psalm 19:8, 9'), page.replace('Monday of the First Week of Lent', 'Tuesday of the First Week of Lent'), page.replace('Matthew 25:31-46', 'Matthew 6:7-15')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'], saved)


    def test_transferred_annunciation_strict_pin_only_recovers_verified_date(self):
        iso = '2027-04-05'
        neighbor = '2027-04-06'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Isaiah 7:10-14; 8:10'),
            ('Responsorial Psalm', 'Psalm 40:7-8a, 8b-9, 10, 11'),
            ('Reading 2', 'Hebrews 10:4-10'), ('Verse Before the Gospel', 'John 1:14ab'), ('Gospel', 'Luke 1:26-38'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><title>Solemnity of the Annunciation of the Lord | USCCB</title><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Solemnity of the Annunciation of the Lord</h2>'
                '<p>Lectionary: 545</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []},
                 '2027-03-25': {'audio': '1111111', 'sections': [{'label': 'Gospel', 'cite': 'John 13:1-15', 'text': 'Synthetic Holy Thursday.'}]}}
        now = iso + 'T12:00:00-04:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate']['2027-03-25'], saved['2027-03-25'])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Isaiah 7:10-14; 8:10', 'Isaiah 7:10-14')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)
        for bad in (page.replace('Psalm 40:7-8a, 8b-9, 10, 11', 'Psalm 40:7-8a, 8b-9'), page.replace('Solemnity of the Annunciation of the Lord', 'Monday of the Second Week of Easter'), page.replace('Luke 1:26-38', 'Luke 1:39-56')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'], saved)


    def test_february_eighteen_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-18'
        neighbor = '2027-02-19'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Esther C:12, 14-16, 23-25'),
            ('Responsorial Psalm', 'Psalm 138:1-2ab, 2cde-3, 7c-8'),
            ('Verse Before the Gospel', 'Psalm 51:12a, 14a'), ('Gospel', 'Matthew 7:7-12'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Thursday of the First Week in Lent</h2>'
                '<p>Lectionary: 227</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Esther C:12, 14-16, 23-25', 'Esther C:12-25')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_february_twenty_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-20'
        neighbor = '2027-02-21'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Deuteronomy 26:16-19'),
            ('Responsorial Psalm', 'Psalm 119:1-2, 4-5, 7-8'),
            ('Verse Before the Gospel', '2 Corinthians 6:2b'), ('Gospel', 'Matthew 5:43-48'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Saturday of the First Week of Lent</h2>'
                '<p>Lectionary: 229</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Deuteronomy 26:16-19', 'Deuteronomy 26:16-18')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_february_chair_of_peter_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-22'
        neighbor = '2027-02-23'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', '1 Peter 5:1-4'),
            ('Responsorial Psalm', 'Psalm 23:1-3a, 4, 5, 6'),
            ('Verse Before the Gospel', 'Matthew 16:18'), ('Gospel', 'Matthew 16:13-19'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Feast of the Chair of Saint Peter, Apostle</h2>'
                '<p>Lectionary: 535</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('1 Peter 5:1-4', 'Daniel 9:4b-10')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_february_twenty_four_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-24'
        neighbor = '2027-02-25'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Jeremiah 18:18-20'),
            ('Responsorial Psalm', 'Psalm 31:5-6, 14, 15-16'),
            ('Verse Before the Gospel', 'John 8:12'), ('Gospel', 'Matthew 20:17-28'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Wednesday of the Second Week of Lent</h2>'
                '<p>Lectionary: 232</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Jeremiah 18:18-20', 'Jeremiah 18:18-19')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_february_twenty_six_strict_pin_only_recovers_verified_date(self):
        iso = '2027-02-26'
        neighbor = '2027-02-27'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Genesis 37:3-4, 12-13a, 17b-28a'),
            ('Responsorial Psalm', 'Psalm 105:16-17, 18-19, 20-21'),
            ('Verse Before the Gospel', 'John 3:16'), ('Gospel', 'Matthew 21:33-43, 45-46'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Friday of the Second Week of Lent</h2>'
                '<p>Lectionary: 234</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Genesis 37:3-4, 12-13a, 17b-28a', 'Genesis 37:3-4, 12-13a, 17b-28')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_march_two_strict_pin_only_recovers_verified_date(self):
        iso = '2027-03-02'
        neighbor = '2027-03-03'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Daniel 3:25, 34-43'),
            ('Responsorial Psalm', 'Psalm 25:4-5ab, 6 and 7bc, 8-9'),
            ('Verse Before the Gospel', 'Joel 2:12-13'), ('Gospel', 'Matthew 18:21-35'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Tuesday of the Third Week of Lent</h2>'
                '<p>Lectionary: 238</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Daniel 3:25, 34-43', 'Daniel 3:25, 34-42')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_march_four_strict_pin_only_recovers_verified_date(self):
        iso = '2027-03-04'
        neighbor = '2027-03-05'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Jeremiah 7:23-28'),
            ('Responsorial Psalm', 'Psalm 95:1-2, 6-7, 8-9'),
            ('Verse Before the Gospel', 'Joel 2:12-13'), ('Gospel', 'Luke 11:14-23'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Thursday of the Third Week of Lent</h2>'
                '<p>Lectionary: 240</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Jeremiah 7:23-28', 'Jeremiah 7:23-27')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_march_six_strict_pin_only_recovers_verified_date(self):
        iso = '2027-03-06'
        neighbor = '2027-03-07'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Hosea 6:1-6'),
            ('Responsorial Psalm', 'Psalm 51:3-4, 18-19, 20-21ab'),
            ('Verse Before the Gospel', 'Psalm 95:8'), ('Gospel', 'Luke 18:9-14'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Saturday of the Third Week of Lent</h2>'
                '<p>Lectionary: 242</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Hosea 6:1-6', 'Hosea 6:1-5')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_march_eight_strict_pin_only_recovers_verified_date(self):
        iso = '2027-03-08'
        neighbor = '2027-03-09'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Isaiah 65:17-21'),
            ('Responsorial Psalm', 'Psalm 30:2 and 4, 5-6, 11-12a and 13b'),
            ('Verse Before the Gospel', 'Amos 5:14'), ('Gospel', 'John 4:43-54'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Monday of the Fourth Week of Lent</h2>'
                '<p>Lectionary: 244</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Isaiah 65:17-21', 'Isaiah 65:17-20')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)

    def test_march_ten_strict_pin_only_recovers_verified_date(self):
        iso = '2027-03-10'
        neighbor = '2027-03-11'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Isaiah 49:8-15'),
            ('Responsorial Psalm', 'Psalm 145:8-9, 13cd-14, 17-18'),
            ('Verse Before the Gospel', 'John 11:25a, 26'), ('Gospel', 'John 5:17-30'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Wednesday of the Fourth Week of Lent</h2>'
                '<p>Lectionary: 246</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Isaiah 49:8-15', 'Isaiah 49:8-14')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)

    def test_march_twelve_strict_pin_only_recovers_verified_date(self):
        iso = '2027-03-12'
        neighbor = '2027-03-13'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Wisdom 2:1a, 12-22'),
            ('Responsorial Psalm', 'Psalm 34:17-18, 19-20, 21 and 23'),
            ('Verse Before the Gospel', 'Matthew 4:4b'), ('Gospel', 'John 7:1-2, 10, 25-30'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Friday of the Fourth Week of Lent</h2>'
                '<p>Lectionary: 248</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Wisdom 2:1a, 12-22', 'Wisdom 2:1a, 12-21')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_march_seventeen_strict_pin_only_recovers_verified_date(self):
        iso = '2027-03-17'
        neighbor = '2027-03-18'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Daniel 3:14-20, 91-92, 95'),
            ('Responsorial Psalm', 'Daniel 3:52, 53, 54, 55, 56'),
            ('Verse Before the Gospel', 'See Luke 8:15'), ('Gospel', 'John 8:31-42'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Wednesday of the Fifth Week of Lent</h2>'
                '<p>Lectionary: 253</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Daniel 3:14-20, 91-92, 95', 'Daniel 3:14-20, 91-92, 94')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)


    def test_march_twenty_strict_pin_only_recovers_verified_date(self):
        iso = '2027-03-20'
        neighbor = '2027-03-21'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Ezekiel 37:21-28'),
            ('Responsorial Psalm', 'Jeremiah 31:10, 11-12abcd, 13'),
            ('Verse Before the Gospel', 'Ezekiel 18:31'), ('Gospel', 'John 11:45-56'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Saturday of the Fifth Week of Lent</h2>'
                '<p>Lectionary: 256</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Ezekiel 37:21-28', 'Ezekiel 37:21-27')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)
        wrong_acclamation, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Ezekiel 18:31', 'Ezekiel 18:32')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(wrong_acclamation['candidate'], saved)


    def test_march_twenty_two_strict_pin_only_recovers_verified_date(self):
        iso = '2027-03-22'
        neighbor = '2027-03-23'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Isaiah 42:1-7'),
            ('Responsorial Psalm', 'Psalm 27:1, 2, 3, 13-14'),
            ('Verse Before the Gospel', ''), ('Gospel', 'John 12:1-11'),
        ]
        blocks = ''.join(
            f'<header class="content-header"><h3 class="name">{label}</h3>'
            f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
            for i, (label, cite) in enumerate(appointments))
        page = (f'<html><head><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time>'
                '<div class="b-lectionary"><h2>Monday of Holy Week</h2>'
                '<p>Lectionary: 257</p></div>'
                f'<div class="b-verse">{blocks}</div></body></html>')
        saved = {iso: {'audio': '1234567', 'sections': []},
                 neighbor: {'audio': '7654321', 'sections': []}}
        now = iso + 'T12:00:00-05:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url: page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [iso], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        record = report['candidate'][iso]
        self.assertEqual(record['audio'], saved[iso]['audio'])
        self.assertEqual([a['cite'] for a in record['sections']], [cite for _, cite in appointments])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        mislabeled, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Isaiah 42:1-7', 'Isaiah 42:1-6')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(mislabeled['changed'], [])
        self.assertEqual(mislabeled['candidate'], saved)
        missing_verse, _ = plan(now, arch=saved, fetch=Fetcher({url: page.replace('Synthetic section 2.', 'R. Alleluia')}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(missing_verse['candidate'], saved)


# Synthetic first-reading alternative validation; no source prose.
FIRST_OPTION_ISO = '2027-05-17'
FIRST_OPTION_DAY = dt.date.fromisoformat(FIRST_OPTION_ISO)
FIRST_OPTION_URL = U.page_url(FIRST_OPTION_DAY)
FIRST_OPTION_TITLE = 'Memorial of the Blessed Virgin Mary, Mother of the Church'
FIRST_OPTION_CAL = {'title': 'Blessed Virgin Mary, Mother of the Church', 'rank': 'Memorial', 'season': 'Ordinary Time'}
FIRST_OPTION_OPTIONS = ['Genesis 3:9-15, 20', 'Acts 1:12-14']
FIRST_OPTION_ROW = dict(first=' or '.join(FIRST_OPTION_OPTIONS), first_options=FIRST_OPTION_OPTIONS, acclamation_uncited=True, psalm='Psalm 87:1-2, 3 and 5, 6-7',
           gospel='John 19:25-34', source_title=FIRST_OPTION_TITLE, source=FIRST_OPTION_URL)
FIRST_OPTION_PARTS = [('Reading I', FIRST_OPTION_OPTIONS[0]), ('Responsorial Psalm', FIRST_OPTION_ROW['psalm']),
         ('Alleluia', ''), ('Gospel', FIRST_OPTION_ROW['gospel'])]

def first_option_expectation(row=FIRST_OPTION_ROW):
    return U.expectation_for(FIRST_OPTION_DAY, FIRST_OPTION_CAL, {**PRODUCTION_VERIFIED, FIRST_OPTION_ISO: row}, require_verified=True)

def first_option_record():
    sections = [dict(label=l, cite=c, text='Synthetic substantial passage '+str(i))
                for i, (l,c) in enumerate(FIRST_OPTION_PARTS)]
    sections[0]['alternatives'] = [dict(cite=FIRST_OPTION_OPTIONS[1], text='Synthetic distinct alternative passage.')]
    return dict(link=FIRST_OPTION_URL, title=FIRST_OPTION_TITLE, audio='123456', sections=sections)

def first_option_page_of(rec):
    page = U.Page(title=FIRST_OPTION_TITLE, h1=FIRST_OPTION_TITLE, date_evidence=[('canonical', FIRST_OPTION_DAY)])
    page.sections = copy.deepcopy(rec['sections'])
    return page

class FirstReadingOptions(unittest.TestCase):
    def test_date_page_requires_both_exact_ordered_distinct_options(self):
        exp = first_option_expectation()
        self.assertTrue(exp.supported)
        self.assertEqual(U.validate_page(first_option_page_of(first_option_record()), FIRST_OPTION_URL, FIRST_OPTION_DAY, exp, {})[0], [])
        for mutation in ('missing', 'wrong-citation', 'reversed', 'duplicate-text', 'flattened',
                         'unexpected-other', 'flattened-other', 'combined-cite'):
            with self.subTest(mutation=mutation):
                r = first_option_record()
                s = r['sections'][0]
                if mutation == 'missing':
                    s.pop('alternatives')
                elif mutation == 'wrong-citation':
                    s['alternatives'][0]['cite'] = 'Acts 1:1-2'
                elif mutation == 'reversed':
                    s['cite'], s['alternatives'][0]['cite'] = s['alternatives'][0]['cite'], s['cite']
                elif mutation == 'duplicate-text':
                    s['alternatives'][0]['text'] = s['text']
                elif mutation == 'flattened':
                    s['text'] += '\nOr:\nSynthetic option.'
                elif mutation == 'unexpected-other':
                    r['sections'][-1]['alternatives'] = [dict(cite='John 1:1-5', text='Unrelated synthetic reading.')]
                elif mutation == 'flattened-other':
                    r['sections'][1]['text'] += '\nOR:\nSynthetic unwanted reading.'
                else:
                    s['cite'] = FIRST_OPTION_ROW['first']
                self.assertTrue(U.validate_page(first_option_page_of(r), FIRST_OPTION_URL, FIRST_OPTION_DAY, exp, {})[0])

    def test_rss_can_supply_either_choice_but_not_flattened_or_wrong_text(self):
        exp = first_option_expectation()
        for idx in (0,1):
            r = first_option_record()
            s = r['sections'][0]
            if idx:
                s.update(s['alternatives'][0])
            s.pop('alternatives')
            self.assertEqual(U.validate_record(r, FIRST_OPTION_DAY, exp, {}), [])
        r = first_option_record()
        r['sections'][0].pop('alternatives')
        r['sections'][0]['text'] += '\nOR:\nSynthetic flattened reading.'
        self.assertTrue(U.validate_record(r, FIRST_OPTION_DAY, exp, {}))
        for bad_cite in (FIRST_OPTION_ROW['first'], 'Acts 1:1-2'):
            r = first_option_record()
            r['sections'][0].pop('alternatives')
            r['sections'][0]['cite'] = bad_cite
            self.assertTrue(U.validate_record(r, FIRST_OPTION_DAY, exp, {}))

    def test_malformed_pins_do_not_enable_recovery(self):
        for opts in (None, [], FIRST_OPTION_OPTIONS[::-1], [FIRST_OPTION_OPTIONS[0]], [FIRST_OPTION_OPTIONS[0], FIRST_OPTION_OPTIONS[0]], [FIRST_OPTION_OPTIONS[0], 'Acts 1:1-2'],
                     [' or '.join(FIRST_OPTION_OPTIONS), FIRST_OPTION_OPTIONS[1]], 'not a list'):
            with self.subTest(opts=opts):
                self.assertFalse(first_option_expectation(dict(FIRST_OPTION_ROW, first_options=opts)).supported)
        self.assertFalse(first_option_expectation(dict(FIRST_OPTION_ROW, source_title='')).supported)

    def test_uncited_acclamation_is_text_bearing_and_never_fabricated(self):
        exp = first_option_expectation()
        for change in ({'cite':'John 1:1'}, {'text':'R. Alleluia, alleluia.'}):
            r = first_option_record()
            r['sections'][2].update(change)
            self.assertTrue(U.validate_page(first_option_page_of(r), FIRST_OPTION_URL, FIRST_OPTION_DAY, exp, {})[0])
        for row in (dict(FIRST_OPTION_ROW, acclamation_uncited='true'),
                    dict(FIRST_OPTION_ROW, acclamation='John 1:1')):
            self.assertFalse(first_option_expectation(row).supported)

    def test_synthetic_page_import_is_lossless_and_idempotent(self):
        def block(label, cite, body):
            return (f'<header class="content-header"><h3 class="name">{label}</h3>'
                    f'<p class="address"><a>{cite}</a></p></header><p>{body}</p>')
        page = (f'<html><head><title>{FIRST_OPTION_TITLE} | USCCB</title><link rel="canonical" href="{FIRST_OPTION_URL}"></head>'
                f'<body><time datetime="{FIRST_OPTION_ISO}">{FIRST_OPTION_ISO}</time><h2>{FIRST_OPTION_TITLE}</h2><div class="b-verse">'
                + block(*FIRST_OPTION_PARTS[0], 'Synthetic first reading.')
                + f'<p><span><strong>Or</strong></span><br><a>{FIRST_OPTION_OPTIONS[1]}</a><br>Synthetic alternate reading.</p>'
                + ''.join(block(l,c,'Synthetic substantial passage '+str(i))
                          for i, (l,c) in enumerate(FIRST_OPTION_PARTS[1:]))
                + '</div></body></html>')
        calendar = CALENDAR
        verified = PRODUCTION_VERIFIED
        self.assertTrue(U.expectation_for(FIRST_OPTION_DAY, CALENDAR(FIRST_OPTION_DAY), verified, require_verified=True).supported)
        self.assertEqual(verified[FIRST_OPTION_ISO], FIRST_OPTION_ROW)
        neighbor = '2027-05-18'
        archive = {FIRST_OPTION_ISO: {'audio':'12345678','sections':[]},
                   neighbor: {'audio':'23456789','sections':[]}}
        now = FIRST_OPTION_ISO+'T12:00:00-04:00'
        report, fetch = plan(now, arch=archive, fetch=Fetcher({FIRST_OPTION_URL:page}),
                             verified=verified, calendar=calendar)
        self.assertEqual(report['changed'], [FIRST_OPTION_ISO], report['dates'])
        self.assertEqual(fetch.urls, [FIRST_OPTION_URL])
        result = report['candidate']
        self.assertEqual(result[FIRST_OPTION_ISO]['audio'], archive[FIRST_OPTION_ISO]['audio'])
        self.assertEqual(result[neighbor], archive[neighbor])
        self.assertEqual(result[FIRST_OPTION_ISO]['sections'][0]['cite'], FIRST_OPTION_OPTIONS[0])
        self.assertEqual(result[FIRST_OPTION_ISO]['sections'][0]['alternatives'][0]['cite'], FIRST_OPTION_OPTIONS[1])
        self.assertNotIn('alternate reading', result[FIRST_OPTION_ISO]['sections'][0]['text'])
        self.assertNotIn('first reading', result[FIRST_OPTION_ISO]['sections'][0]['alternatives'][0]['text'])
        repeat, fetch = plan(now, arch=result, fetch=Fetcher({}), verified=verified, calendar=calendar)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for invalid in (page.replace(FIRST_OPTION_OPTIONS[1], 'Acts 1:1-2'), page.replace('<strong>Or</strong>', '')):
            rejected, _ = plan(now, arch=archive, fetch=Fetcher({FIRST_OPTION_URL:invalid}),
                               verified=verified, calendar=calendar)
            self.assertEqual(rejected['candidate'], archive)

    def test_unpinned_date_still_cannot_import(self):
        unverified = {k:v for k,v in PRODUCTION_VERIFIED.items() if k != FIRST_OPTION_ISO}
        self.assertFalse(U.expectation_for(FIRST_OPTION_DAY, FIRST_OPTION_CAL, unverified, require_verified=True).supported)


class MayOrdinaryWeekdayCoverage(unittest.TestCase):
    def test_may_19_recovers_ordinary_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-05-19','2027-05-20','Wednesday',
                           ['Sirach 4:11-19','Psalm 119:165, 168, 171, 172, 174, 175','John 14:6','Mark 9:38-40'])

    def test_may_21_recovers_ordinary_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-05-21','2027-05-22','Friday',
                           ['Sirach 6:5-17','Psalm 119:12, 16, 18, 27, 34, 35','John 17:17b, 17a','Mark 10:1-12'])

    def test_may_25_recovers_ordinary_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-05-25','2027-05-26','Tuesday',
                           ['Sirach 35:1-12','Psalm 50:5-6, 7-8, 14, 23','Matthew 11:25','Mark 10:28-31'], week='Eighth')

    def test_may_27_recovers_ordinary_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-05-27','2027-05-28','Thursday',
                           ['Sirach 42:15-25','Psalm 33:2-3, 4-5, 6-7, 8-9','John 8:12','Mark 10:46-52'], week='Eighth')

    def test_may_29_recovers_ordinary_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-05-29','2027-05-30','Saturday',
                           ['Sirach 51:12 cd-20','Psalm 19:8, 9, 10, 11','See Colossians 3:16a, 17c','Mark 11:27-33'], week='Eighth')

    def test_june_3_memorial_recovers_multi_chapter_tobit_without_touching_sacred_heart(self):
        self.check_weekday('2027-06-03','2027-06-04','Thursday',
                           ['Tobit 6:10-11; 7:1bcde, 9-17; 8:4-9a','Psalm 128:1-2, 3, 4-5','See 2 Timothy 1:10','Mark 12:28-34'],
                           title='Memorial of Saint Charles Lwanga and Companions, Martyrs')

    def test_june_8_recovers_ordinary_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-06-08','2027-06-09','Tuesday',
                           ['2 Corinthians 1:18-22','Psalm 119:129, 130, 131, 132, 133, 135','Matthew 5:16','Matthew 5:13-16'],week='Tenth')

    def test_june_10_recovers_cross_chapter_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-06-10','2027-06-11','Thursday',
                           ['2 Corinthians 3:15 - 4:1, 3-6','Psalm 85:9ab and 10, 11-12, 13-14','John 13:34','Matthew 5:20-26'],week='Tenth',truncated_first='2 Corinthians 3:15')

    def test_june_12_recovers_ordinary_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-06-12','2027-06-13','Saturday',
                           ['2 Corinthians 5:14-21','Psalm 103:1-2, 3-4, 9-10, 11-12','Psalm 119:36a, 29b','Matthew 5:33-37'],week='Tenth')

    def test_june_14_recovers_ordinary_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-06-14','2027-06-15','Monday',
                           ['2 Corinthians 6:1-10','Psalm 98:1, 2b, 3ab, 3cd-4','Psalm 119:105','Matthew 5:38-42'],week='Eleventh')

    def test_june_18_recovers_discontinuous_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-06-18','2027-06-19','Friday',
                           ['2 Corinthians 11:18, 21-30','Psalm 34:2-3, 4-5, 6-7','Matthew 5:3','Matthew 6:19-23'],week='Eleventh',truncated_first='2 Corinthians 11:18')

    def test_june_21_memorial_recovers_appointed_readings_without_touching_neighbor(self):
        self.check_weekday('2027-06-21','2027-06-22','Monday',
                           ['Genesis 12:1-9','Psalm 33:12-13, 18-19, 20 and 22','Hebrews 4:12','Matthew 7:1-5'],
                           title='Memorial of Saint Aloysius Gonzaga, Religious',week='Twelfth',truncated_first='Genesis 12:1')

    def test_june_25_recovers_discontinuous_weekday_without_touching_neighbor(self):
        self.check_weekday('2027-06-25','2027-06-26','Friday',
                           ['Genesis 17:1, 9-10, 15-22','Psalm 128:1-2, 3, 4-5','Matthew 8:17','Matthew 8:1-4'],week='Twelfth',truncated_first='Genesis 17:1')

    def test_june_28_irenaeus_recovers_without_touching_peter_paul(self):
        self.check_weekday('2027-06-28','2027-06-29','Monday',
                           ['Genesis 18:16-33','Psalm 103:1b-2, 3-4, 8-9, 10-11','Psalm 95:8','Matthew 8:18-22'],
                           title='Memorial of Saint Irenaeus, Bishop, Martyr, and Doctor of the Church',week='Thirteenth',truncated_first='Genesis 18:16')

    def test_july_2_cross_chapter_weekday_recovers_without_touching_thomas(self):
        self.check_weekday('2027-07-02','2027-07-03','Friday',
                           ['Genesis 23:1-4, 19; 24:1-8, 62-67','Psalm 106:1b-2, 3-4a, 4b-5','Matthew 11:28','Matthew 9:9-13'],
                           week='Thirteenth',truncated_first='Genesis 23:1-4, 19')

    def test_july_3_thomas_feast_recovers_without_touching_sunday(self):
        self.check_weekday('2027-07-03','2027-07-04','Saturday',
                           ['Ephesians 2:19-22','Psalm 117:1bc, 2','John 20:29','John 20:24-29'],
                           title='Feast of Saint Thomas, Apostle',truncated_first='Ephesians 2:19-21')

    def test_july_6_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-07-06','2027-07-07','Tuesday',
                           ['Genesis 32:23-33','Psalm 17:1b, 2-3, 6-7ab, 8b and 15','John 10:14','Matthew 9:32-38'],
                           week='Fourteenth',truncated_first='Genesis 32:23')

    def test_july_9_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-07-09','2027-07-10','Friday',
                           ['Genesis 46:1-7, 28-30','Psalm 37:3-4, 18-19, 27-28, 39-40','John 16:13a, 14:26d','Matthew 10:16-23'],
                           week='Fourteenth',truncated_first='Genesis 46:1-7')

    def test_july_12_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-07-12','2027-07-13','Monday',
                           ['Exodus 1:8-14, 22','Psalm 124:1b-3, 4-6, 7-8','Matthew 5:10','Matthew 10:34—11:1'],
                           week='Fifteenth',truncated_first='Exodus 1:8-14')

    def test_july_14_kateri_recovers_without_touching_bonaventure(self):
        self.check_weekday('2027-07-14','2027-07-15','Wednesday',
                           ['Exodus 3:1-6, 9-12','Psalm 103:1b-2, 3-4, 6-7','See Matthew 11:25','Matthew 11:25-27'],
                           title='Memorial of Saint Kateri Tekakwitha, Virgin [In the Dioceses of the United States]',
                           week='Fifteenth',truncated_first='Exodus 3:1-6')

    def test_july_16_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-07-16','2027-07-17','Friday',
                           ['Exodus 11:10—12:14','Psalm 116:12-13, 15 and 16bc, 17-18','John 10:27','Matthew 12:1-8'],
                           week='Fifteenth',truncated_first='Exodus 11:10')

    def test_july_20_exodus_canticle_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-07-20','2027-07-21','Tuesday',
                           ['Exodus 14:21—15:1','Exodus 15:8-9, 10 and 12, 17','John 14:23','Matthew 12:46-50'],
                           week='Sixteenth',truncated_first='Exodus 14:21')

    def test_july_23_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-07-23','2027-07-24','Friday',
                           ['Exodus 20:1-17','Psalm 19:8, 9, 10, 11','See Luke 8:15','Matthew 13:18-23'],
                           week='Sixteenth',truncated_first='Exodus 20:1-10')

    def test_july_27_weekday_uncited_acclamation_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-07-27','2027-07-28','Tuesday',
                           ['Exodus 33:7-11; 34:5b-9, 28','Psalm 103:6-7, 8-9, 10-11, 12-13','','Matthew 13:36-43'],
                           week='Seventeenth',truncated_first='Exodus 33:7-11')

    def test_july_30_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-07-30','2027-07-31','Friday',
                           ['Leviticus 23:1, 4-11, 15-16, 27, 34b-37', 'Psalm 81:3-4, 5-6, 10-11ab', '1 Peter 1:25', 'Matthew 13:54-58'],
                           week='Seventeenth',truncated_first='Leviticus 23:1, 4-11')

    def test_august_3_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-03','2027-08-04','Tuesday',
                           ['Numbers 12:1-13', 'Psalm 51:3-4, 5-6ab, 6cd-7, 12-13', 'John 1:49b', 'Matthew 14:22-36'],
                           week='Eighteenth',truncated_first='Numbers 12:1-10')

    def test_august_5_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-05','2027-08-06','Thursday',
                           ['Numbers 20:1-13', 'Psalm 95:1-2, 6-7, 8-9', 'Matthew 16:18', 'Matthew 16:13-23'],
                           week='Eighteenth',truncated_first='Numbers 20:1-10')

    def test_august_7_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-07','2027-08-08','Saturday',
                           ['Deuteronomy 6:4-13', 'Psalm 18:2-3a, 3bc-4, 47 and 51', 'See 2 Timothy 1:10', 'Matthew 17:14-20'],
                           week='Eighteenth',truncated_first='Deuteronomy 6:4-10')

    def test_august_9_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-09','2027-08-10','Monday',
                           ['Deuteronomy 10:12-22', 'Psalm 147:12-13, 14-15, 19-20', 'See 2 Thessalonians 2:14', 'Matthew 17:22-27'],
                           week='Nineteenth',truncated_first='Deuteronomy 10:12-19')

    def test_august_11_clare_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-11','2027-08-12','Wednesday',
                           ['Deuteronomy 34:1-12', 'Psalm 66:1-3a, 5 and 8, 16-17', '2 Corinthians 5:19', 'Matthew 18:15-20'],
                           title='Memorial of Saint Clare, Virgin',week='Nineteenth',truncated_first='Deuteronomy 34:1-10')

    def test_august_13_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-13','2027-08-14','Friday',
                           ['Joshua 24:1-13', 'Psalm 136:1-3, 16-18, 21-22 and 24', 'See 1 Thessalonians 2:13', 'Matthew 19:3-12'],
                           week='Nineteenth',truncated_first='Joshua 24:1-10')

    def test_august_16_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-16','2027-08-17','Monday',
                           ['Judges 2:11-19', 'Psalm 106:34-35, 36-37, 39-40, 43ab and 44', 'Matthew 5:3', 'Matthew 19:16-22'],
                           week='Twentieth',truncated_first='Judges 2:11-16')

    def test_august_18_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-18','2027-08-19','Wednesday',
                           ['Judges 9:6-15', 'Psalm 21:2-3, 4-5, 6-7', 'Hebrews 4:12', 'Matthew 20:1-16'],
                           week='Twentieth',truncated_first='Judges 9:6-12')

    def test_august_20_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-20','2027-08-21','Friday',
                           ['Ruth 1:1, 3-6, 14b-16, 22', 'Psalm 146:5-6ab, 6c-7, 8-9a, 9bc-10', 'Psalm 25:4b, 5a', 'Matthew 22:34-40'],
                           title='Memorial of Saint Bernard, Abbot and Doctor of the Church',
                           week='Twentieth',truncated_first='Ruth 1:1, 3-6')

    def test_august_24_feast_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-24','2027-08-25','Tuesday',
                           ['Revelation 21:9b-14', 'Psalm 145:10-11, 12-13, 17-18', 'John 1:49b', 'John 1:45-51'],
                           title='Feast of Saint Bartholomew, Apostle',
                           week='Twenty-first',truncated_first='Revelation 21:9b-12')

    def test_august_26_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-26','2027-08-27','Thursday',
                           ['1 Thessalonians 3:7-13', 'Psalm 90:3-5a, 12-13, 14 and 17', 'Matthew 24:42a, 44', 'Matthew 24:42-51'],
                           week='Twenty-first',truncated_first='1 Thessalonians 3:7-10')

    def test_august_28_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-28','2027-08-29','Saturday',
                           ['1 Thessalonians 4:9-11', 'Psalm 98:1, 7-8, 9', 'John 13:34', 'Matthew 25:14-30'],
                           title='Memorial of Saint Augustine, Bishop and Doctor of the Church',
                           week='Twenty-first',truncated_first='1 Thessalonians 4:9-10')

    def test_august_30_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-08-30','2027-08-31','Monday',
                           ['1 Thessalonians 4:13-18', 'Psalm 96:1 and 3, 4-5, 11-12, 13', 'See Luke 4:18', 'Luke 4:16-30'],
                           week='Twenty-second',truncated_first='1 Thessalonians 4:13-17')

    def test_september_1_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-01','2027-09-02','Wednesday',
                           ['Colossians 1:1-8', 'Psalm 52:10, 11', 'Luke 4:18', 'Luke 4:38-44'],
                           week='Twenty-second',truncated_first='Colossians 1:1-7')

    def test_september_3_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-03','2027-09-04','Friday',
                           ['Colossians 1:15-20', 'Psalm 100:1b-2, 3, 4, 5', 'John 8:12', 'Luke 5:33-39'],
                           title='Memorial of Saint Gregory the Great, Pope and Doctor of the Church',
                           week='Twenty-second',truncated_first='Colossians 1:15-19')

    def test_september_7_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-07','2027-09-08','Tuesday',
                           ['Colossians 2:6-15', 'Psalm 145:1b-2, 8-9, 10-11', 'See John 15:16', 'Luke 6:12-19'],
                           week='Twenty-third',truncated_first='Colossians 2:6-14')

    def test_september_9_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-09','2027-09-10','Thursday',
                           ['Colossians 3:12-17', 'Psalm 150:1b-2, 3-4, 5-6', '1 John 4:12', 'Luke 6:27-38'],
                           title='Memorial of Saint Peter Claver, Priest [In the Dioceses of the United States]',
                           week='Twenty-third',truncated_first='Colossians 3:12-16')

    def test_september_11_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-11','2027-09-12','Saturday',
                           ['1 Timothy 1:15-17', 'Psalm 113:1b-2, 3-4, 5 and 6-7', 'John 14:23', 'Luke 6:43-49'],
                           title='Saturday of the Twenty-Third Week in Ordinary Time',
                           week='Twenty-third',truncated_first='1 Timothy 1:15-16')

    def test_september_13_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-13','2027-09-14','Monday',
                           ['1 Timothy 2:1-8', 'Psalm 28:2, 7, 8-9', 'John 3:16', 'Luke 7:1-10'],
                           title='Memorial of Saint John Chrysostom, Bishop and Doctor of the Church',
                           week='Twenty-fourth',truncated_first='1 Timothy 2:1-7')

    def test_september_17_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-17','2027-09-18','Friday',
                           ['1 Timothy 6:2c-12', 'Psalm 49:6-7, 8-10, 17-18, 19-20', 'See Matthew 11:25', 'Luke 8:1-3'],
                           week='Twenty-fourth',truncated_first='1 Timothy 6:2c-11')

    def test_september_21_matthew_uncited_acclamation_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-21','2027-09-22','Tuesday',
                           ['Ephesians 4:1-7, 11-13','Psalm 19:2-3, 4-5','','Matthew 9:9-13'],
                           title='Feast of Saint Matthew, Apostle and Evangelist',
                           week='Twenty-fifth',truncated_first='Ephesians 4:1-7')

    def test_september_23_pius_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-23','2027-09-24','Thursday',
                           ['Haggai 1:1-8','Psalm 149:1b-2, 3-4, 5-6a and 9b','John 14:6','Luke 9:7-9'],
                           title='Memorial of Saint Pius of Pietrelcina, Priest',
                           week='Twenty-fifth',truncated_first='Haggai 1:1-7')

    def test_september_25_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-25','2027-09-26','Saturday',
                           ['Zechariah 2:5-9, 14-15a','Jeremiah 31:10, 11-12ab, 13','See 2 Timothy 1:10','Luke 9:43b-45'],
                           title='Saturday of the Twenty-Fifth Week in Ordinary Time',
                           week='Twenty-fifth',truncated_first='Zechariah 2:5-9')

    def test_september_27_vincent_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-09-27','2027-09-28','Monday',
                           ['Zechariah 8:1-8','Psalm 102:16-18, 19-21, 29 and 22-23','Mark 10:45','Luke 9:46-50'],
                           title='Memorial of Saint Vincent de Paul, Priest',
                           week='Twenty-sixth',truncated_first='Zechariah 8:1-7')

    def test_october_1_therese_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-01','2027-10-02','Friday',
                           ['Baruch 1:15-22','Psalm 79:1b-2, 3-5, 8, 9','Psalm 95:8','Luke 10:13-16'],
                           title='Memorial of Saint Thérèse of the Child Jesus, Virgin and Doctor of the Church',
                           week='Twenty-sixth',truncated_first='Baruch 1:15-21')

    def test_october_5_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-05','2027-10-06','Tuesday',
                           ['Jonah 3:1-10','Psalm 130:1b-2, 3-4ab, 7-8','Luke 11:28','Luke 10:38-42'],
                           title='Tuesday of the Twenty-seventh Week in Ordinary Time',
                           week='Twenty-seventh',truncated_first='Jonah 3:1-9')

    def test_october_7_rosary_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-07','2027-10-08','Thursday',
                           ['Malachi 3:13-20b','Psalm 1:1-2, 3, 4 and 6','See Acts 16:14b','Luke 11:5-13'],
                           title='Memorial of Our Lady of the Rosary',
                           week='Twenty-seventh',truncated_first='Malachi 3:13-20a')

    def test_october_9_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-09','2027-10-10','Saturday',
                           ['Joel 4:12-21','Psalm 97:1-2, 5-6, 11-12','Luke 11:28','Luke 11:27-28'],
                           title='Saturday of the Twenty-seventh Week in Ordinary Time',
                           week='Twenty-seventh',truncated_first='Joel 4:12-20')

    def test_october_11_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-11','2027-10-12','Monday',
                           ['Romans 1:1-7','Psalm 98:1bcde, 2-3ab, 3cd-4','Psalm 95:8','Luke 11:29-32'],
                           title='Monday of the Twenty-eighth Week in Ordinary Time',
                           week='Twenty-eighth',truncated_first='Romans 1:1-6')

    def test_october_13_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-13','2027-10-14','Wednesday',
                           ['Romans 2:1-11','Psalm 62:2-3, 6-7, 9','John 10:27','Luke 11:42-46'],
                           title='Wednesday of the Twenty-eighth Week in Ordinary Time',
                           week='Twenty-eighth',truncated_first='Romans 2:1-10')

    def test_october_15_teresa_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-15','2027-10-16','Friday',
                           ['Romans 4:1-8','Psalm 32:1b-2, 5, 11','Psalm 33:22','Luke 12:1-7'],
                           title='Memorial of Saint Teresa of Jesus, Virgin and Doctor of the Church',
                           week='Twenty-eighth',truncated_first='Romans 4:1-7')

    def test_october_20_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-20','2027-10-21','Wednesday',
                           ['Romans 6:12-18','Psalm 124:1b-3, 4-6, 7-8','Matthew 24:42a, 44','Luke 12:39-48'],
                           title='Wednesday of the Twenty-ninth Week in Ordinary Time',
                           week='Twenty-ninth',truncated_first='Romans 6:12-17')

    def test_october_23_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-23','2027-10-24','Saturday',
                           ['Romans 8:1-11','Psalm 24:1b-2, 3-4ab, 5-6','Ezekiel 33:11','Luke 13:1-9'],
                           title='Saturday of the Twenty-ninth Week in Ordinary Time',
                           week='Twenty-ninth',truncated_first='Romans 8:1-10')

    def test_october_25_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-25','2027-10-26','Monday',
                           ['Romans 8:12-17','Psalm 68:2 and 4, 6-7ab, 20-21','John 17:17b, 17a','Luke 13:10-17'],
                           title='Monday of the Thirtieth Week in Ordinary Time',
                           week='Thirtieth',truncated_first='Romans 8:12-16')

    def test_october_27_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-27','2027-10-28','Wednesday',
                           ['Romans 8:26-30','Psalm 13:4-5, 6','See 2 Thessalonians 2:14','Luke 13:22-30'],
                           title='Wednesday of the Thirtieth Week in Ordinary Time',
                           week='Thirtieth',truncated_first='Romans 8:26-29')

    def test_october_29_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-10-29','2027-10-30','Friday',
                           ['Romans 9:1-5','Psalm 147:12-13, 14-15, 19-20','John 10:27','Luke 14:1-6'],
                           title='Friday of the Thirtieth Week in Ordinary Time',
                           week='Thirtieth',truncated_first='Romans 9:1-4')

    def test_november_5_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-11-05','2027-11-06','Friday',
                           ['Romans 15:14-21','Psalm 98:1, 2-3ab, 3cd-4','1 John 2:5','Luke 16:1-8'],
                           title='Friday of the Thirty-first Week in Ordinary Time',
                           week='Thirty-first',truncated_first='Romans 15:14-20')

    def test_november_11_martin_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-11-11','2027-11-12','Thursday',
                           ['Wisdom 7:22b–8:1','Psalm 119:89, 90, 91, 130, 135, 175','John 15:5','Luke 17:20-25'],
                           title='Memorial of Saint Martin of Tours, Bishop',
                           week='Thirty-second',truncated_first='Wisdom 7:22b-30')

    def test_november_15_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-11-15','2027-11-16','Monday',
                           ['1 Maccabees 1:10-15, 41-43, 54-57, 62-63','Psalm 119:53, 61, 134, 150, 155, 158','John 8:12','Luke 18:35-43'],
                           title='Monday of the Thirty-third Week in Ordinary Time',
                           week='Thirty-third',truncated_first='1 Maccabees 1:10-15')

    def test_november_17_elizabeth_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-11-17','2027-11-18','Wednesday',
                           ['2 Maccabees 7:1, 20-31','Psalm 17:1bcd, 5-6, 8b and 15','See John 15:16','Luke 19:11-28'],
                           title='Memorial of Saint Elizabeth of Hungary, Religious',
                           week='Thirty-third',truncated_first='2 Maccabees 7:1, 20-30')

    def test_november_19_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-11-19','2027-11-20','Friday',
                           ['1 Maccabees 4:36-37, 52-59','1 Chronicles 29:10bcd, 11abc, 11d-12a, 12bcd','John 10:27','Luke 19:45-48'],
                           title='Friday of the Thirty-third Week in Ordinary Time',
                           week='Thirty-third',truncated_first='1 Maccabees 4:36-37, 52-58')

    def test_november_23_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-11-23','2027-11-24','Tuesday',
                           ['Daniel 2:31-45','Daniel 3:57, 58, 59, 60, 61','Revelation 2:10c','Luke 21:5-11'],
                           title='Tuesday of the Thirty-fourth Week in Ordinary Time',
                           week='Thirty-fourth',truncated_first='Daniel 2:31-44')

    def test_november_27_weekday_recovers_without_touching_advent_neighbor(self):
        self.check_weekday('2027-11-27','2027-11-28','Saturday',
                           ['Daniel 7:15-27','Daniel 3:82, 83, 84, 85, 86, 87','Luke 21:36','Luke 21:34-36'],
                           title='Saturday of the Thirty-fourth Week in Ordinary Time',
                           week='Thirty-fourth',truncated_first='Daniel 7:15-26')

    def test_december_1_advent_weekday_uncited_acclamation_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-01','2027-12-02','Wednesday',
                           ['Isaiah 25:6-10a','Psalm 23:1-3a, 3b-4, 5, 6','','Matthew 15:29-37'],
                           title='Wednesday of the First Week of Advent',
                           week='First',truncated_first='Isaiah 25:6-9')

    def test_december_3_advent_memorial_uncited_acclamation_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-03','2027-12-04','Friday',
                           ['Isaiah 29:17-24','Psalm 27:1, 4, 13-14','','Matthew 9:27-31'],
                           title='Memorial of Saint Francis Xavier, Priest',
                           week='First',truncated_first='Isaiah 29:17-23')

    def test_december_7_advent_memorial_uncited_acclamation_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-07','2027-12-08','Tuesday',
                           ['Isaiah 40:1-11','Psalm 96:1-2, 3 and 10ac, 11-12, 13','','Matthew 18:12-14'],
                           title='Memorial of Saint Ambrose, Bishop and Doctor of the Church',
                           week='Second',truncated_first='Isaiah 40:1-10')

    def test_december_9_advent_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-09','2027-12-10','Thursday',
                           ['Isaiah 41:13-20','Psalm 145:1 and 9, 10-11, 12-13ab','See Isaiah 45:8','Matthew 11:11-15'],
                           title='Thursday of the Second Week of Advent',
                           week='Second',truncated_first='Isaiah 41:13-19')

    def test_december_11_advent_weekday_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-11','2027-12-12','Saturday',
                           ['Sirach 48:1-4, 9-11','Psalm 80:2ac and 3b, 15-16, 18-19','Luke 3:4, 6','Matthew 17:9a, 10-13'],
                           title='Saturday of the Second Week of Advent',
                           week='Second',truncated_first='Sirach 48:1-4')

    def test_december_13_lucy_memorial_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-13','2027-12-14','Monday',
                           ['Numbers 24:2-7, 15-17a','Psalm 25:4-5ab, 6 and 7bc, 8-9','Psalm 85:8','Matthew 21:23-27'],
                           title='Memorial of Saint Lucy, Virgin and Martyr',truncated_first='Numbers 24:2-7')

    def test_december_17_late_advent_weekday_uncited_acclamation_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-17','2027-12-18','Friday',
                           ['Genesis 49:2, 8-10','Psalm 72:1-2, 3-4ab, 7-8, 17','','Matthew 1:1-17'],
                           title='Friday of the Third Week of Advent',
                           week='Third',truncated_first='Genesis 49:2, 8-9')

    def test_december_23_late_advent_weekday_uncited_acclamation_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-23','2027-12-24','Thursday',
                           ['Malachi 3:1-4, 23-24','Psalm 25:4-5ab, 8-9, 10 and 14','','Luke 1:57-66'],
                           title='Thursday of the Fourth Week of Advent',
                           week='Fourth',truncated_first='Malachi 3:1-4')

    def test_december_28_holy_innocents_feast_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-28','2027-12-29','Tuesday',
                           ['1 John 1:5—2:2','Psalm 124:2-3, 4-5, 7cd-8','','Matthew 2:13-18'],
                           title='Feast of the Holy Innocents, Martyrs',
                           truncated_first='1 John 1:5-10')

    def test_december_30_christmas_octave_recovers_without_touching_neighbor(self):
        self.check_weekday('2027-12-30','2027-12-31','Thursday',
                           ['1 John 2:12-17','Psalm 96:7-8a, 8b-9, 10','','Luke 2:36-40'],
                           title='The Sixth Day in the Octave of Christmas',
                           truncated_first='1 John 2:12-14')

    def check_weekday(self, date, neighbor, weekday, refs, week='Seventh', title=None, truncated_first=None):
        url = U.page_url(dt.date.fromisoformat(date))
        wrong_title = 'Friday of the Ninth Week in Ordinary Time' if title else ('Friday' if weekday=='Thursday' else 'Thursday')+' of the '+week+' Week in Ordinary Time'
        title = title or weekday + ' of the ' + week + ' Week in Ordinary Time'
        parts = list(zip(('Reading 1','Responsorial Psalm','Alleluia','Gospel'),refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        # Scope the regression to an unverified neighbor even after later pins.
        verified = {key: row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], [c for _,c in parts])
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        if not refs[2]:
            for bad in (page.replace('<p class="address"><a></a></p>','<p class="address"><a>John 1:1</a></p>'),
                        page.replace('Synthetic part 2 text.','R. Alleluia, alleluia.')):
                rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
                self.assertEqual(rejected['candidate'], saved)
        for bad in (page.replace(refs[1],'Psalm 151:1-7'),
                    page.replace(title,wrong_title),
                    page.replace(refs[0],truncated_first or (refs[0].split(';')[0] if ';' in refs[0] else 'Genesis 1:1')),
                    page.replace(refs[3],'Mark 9:41-50')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)


class TrinityCoverage(unittest.TestCase):
    def test_trinity_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-05-23', '2027-05-24'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'The Solemnity of the Most Holy Trinity'
        refs = ['Deuteronomy 4:32-34, 39-40', 'Psalm 33:4-5, 6, 9, 18-19, 20, 22',
                'Romans 8:14-17', 'Revelation 1:8', 'Matthew 28:16-20']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'Hebrews 9:11-15'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'The Solemnity of the Most Holy Body and Blood of Christ')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'], saved)

    def test_june_6_sunday_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-06-06', '2027-06-07'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'Tenth Sunday in Ordinary Time'
        refs = ['Genesis 3:9-15', 'Psalm 130:1-2, 3-4, 5-6, 7-8',
                '2 Corinthians 4:13—5:1', 'John 12:31b-32', 'Mark 3:20-35']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'2 Corinthians 4:13-18'),
                    page.replace(refs[1],'Psalm 130:1-2, 3-4'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'The Solemnity of the Most Holy Body and Blood of Christ')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'], saved)
    def test_july_18_sunday_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-07-18', '2027-07-19'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'Sixteenth Sunday in Ordinary Time'
        refs = ['Jeremiah 23:1-6', 'Psalm 23:1-3, 3-4, 5, 6',
                'Ephesians 2:13-18', 'John 10:27', 'Mark 6:30-34']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        verified = {key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'Ephesians 2:13-16'),
                    page.replace(refs[1],'Psalm 23:1-3, 3-4'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'Seventeenth Sunday in Ordinary Time')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)

    def test_july_25_sunday_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-07-25', '2027-07-26'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'Seventeenth Sunday in Ordinary Time'
        refs = ['2 Kings 4:42-44', 'Psalm 145:10-11, 15-16, 17-18',
                'Ephesians 4:1-6', 'Luke 7:16', 'John 6:1-15']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        verified = {key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'Ephesians 4:1-4'),
                    page.replace(refs[1],'Psalm 145:10-11, 15-16'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'Eighteenth Sunday in Ordinary Time')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)

    def test_august_1_sunday_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-08-01', '2027-08-02'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'Eighteenth Sunday in Ordinary Time'
        refs = ['Exodus 16:2-4, 12-15', 'Psalm 78:3-4, 23-24, 25, 54',
                'Ephesians 4:17, 20-24', 'Matthew 4:4b', 'John 6:24-35']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        verified = {key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'Ephesians 4:17-20'),
                    page.replace(refs[1],'Psalm 78:3-4, 23-24'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'Nineteenth Sunday in Ordinary Time')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)

    def test_september_19_sunday_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-09-19', '2027-09-20'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'Twenty-fifth Sunday in Ordinary Time'
        refs = ['Wisdom 2:12, 17-20', 'Psalm 54:3-4, 5, 6 and 8',
                'James 3:16—4:3', 'Cf. 2 Thessalonians 2:14', 'Mark 9:30-37']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        verified = {key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'James 3:16-17'),
                    page.replace(refs[1],'Psalm 54:3-4, 5, 6'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'Twenty-sixth Sunday in Ordinary Time')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)

    def test_october_31_sunday_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-10-31', '2027-11-01'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'Thirty-first Sunday in Ordinary Time'
        refs = ['Deuteronomy 6:2-6', 'Psalm 18:2-3, 3-4, 47, 51',
                'Hebrews 7:23-28', 'John 14:23', 'Mark 12:28b-34']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        verified = {key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'Hebrews 7:23-27'),
                    page.replace(refs[1],'Psalm 18:2-3, 3-4, 47'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'Thirty-second Sunday in Ordinary Time')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)

    def test_november_9_lateran_feast_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-11-09', '2027-11-10'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'Feast of the Dedication of the Lateran Basilica in Rome'
        refs = ['Ezekiel 47:1-2, 8-9, 12', 'Psalm 46:2-3, 5-6, 8-9',
                '1 Corinthians 3:9c-11, 16-17', '2 Chronicles 7:16', 'John 2:13-22']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        verified = {key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'1 Corinthians 3:9c-11'),
                    page.replace(refs[1],'Psalm 46:2-3, 5-6'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'Feast of the Exaltation of the Holy Cross')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)

    def test_november_21_christ_king_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-11-21', '2027-11-22'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'The Solemnity of Our Lord Jesus Christ, King of the Universe'
        refs = ['Daniel 7:13-14', 'Psalm 93:1, 1-2, 5',
                'Revelation 1:5-8', 'Mark 11:9, 10', 'John 18:33b-37']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-05:00'
        verified = {key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'Revelation 1:5-7'),
                    page.replace(refs[1],'Psalm 93:1, 1-2'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'Thirty-third Sunday in Ordinary Time')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)


    def test_december_5_advent_sunday_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-12-05', '2027-12-06'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'Second Sunday of Advent'
        refs = ['Baruch 5:1-9', 'Psalm 126:1-2, 2-3, 4-5, 6.',
                'Philippians 1:4-6, 8-11', 'Luke 3:4, 6', 'Luke 3:1-6']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-04:00'
        verified = {key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'Philippians 1:4-6'),
                    page.replace(refs[1],'Psalm 126:1-2, 2-3, 4-5'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'Third Sunday of Advent')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)

    def test_december_19_advent_sunday_five_parts_recover_without_touching_neighbor(self):
        date, neighbor = '2027-12-19', '2027-12-20'
        url = U.page_url(dt.date.fromisoformat(date))
        title = 'Fourth Sunday of Advent'
        refs = ['Micah 5:1-4a', 'Psalm 80:2-3, 15-16, 18-19',
                'Hebrews 10:5-10', 'Luke 1:38', 'Luke 1:39-45']
        parts = list(zip(('Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'), refs))
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address"><a>{cite}</a></p></header><p>Synthetic part {i} text.</p>'
                         for i,(label,cite) in enumerate(parts))
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{date}">{date}</time><h2>{title}</h2><div class="b-verse">{blocks}</div></body></html>')
        saved = {date:{'sections':[], 'audio':'12345678'}, neighbor:{'sections':[], 'audio':'23456789'}}
        now = date+'T12:00:00-05:00'
        verified = {key:row for key,row in PRODUCTION_VERIFIED.items() if key != neighbor}
        report, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(report['changed'], [date], report['dates'])
        self.assertEqual(fetch.urls, [url])
        self.assertEqual(report['candidate'][neighbor], saved[neighbor])
        self.assertEqual(report['candidate'][date]['audio'], saved[date]['audio'])
        self.assertEqual([s['cite'] for s in report['candidate'][date]['sections']], refs)
        repeat, fetch = plan(now, arch=report['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'], [])
        self.assertEqual(fetch.urls, [])
        for bad in (page.replace(refs[2],'Hebrews 10:5-9'),
                    page.replace(refs[1],'Psalm 80:2-3, 15-16'),
                    page.replace(refs[4],'Mark 14:12-16, 22-26'),
                    page.replace(title,'Third Sunday of Advent')):
            rejected, _ = plan(now, arch=saved, fetch=Fetcher({url:bad}), verified=verified)
            self.assertEqual(rejected['candidate'], saved)


class LateAdventRecurringFirstOptions(unittest.TestCase):
    # The already published 2026-12-21 record and independent 2027-12-21
    # dated source both witness these distinct first-reading options.
    options = ['Song of Songs 2:8-14', 'Zephaniah 3:14-18a']
    parts = [('Reading 1', options[0]), ('Responsorial Psalm', 'Psalm 33:2-3, 11-12, 20-21'),
             ('Alleluia', ''), ('Gospel', 'Luke 1:39-45')]

    def make(self, iso, title):
        day = dt.date.fromisoformat(iso)
        url = U.page_url(day)
        def block(label, cite, body):
            return (f'<header class="content-header"><h3 class="name">{label}</h3>'
                    + (f'<p class="address"><a>{cite}</a></p>' if cite else '')
                    + f'</header><p>{body}</p>')
        html = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{iso}">{iso}</time><h2>{title}</h2><div class="b-verse">'
                + block(*self.parts[0], 'Synthetic primary passage.')
                + block('Or', self.options[1], 'Synthetic separate alternative passage.')
                + ''.join(block(label,cite,'Synthetic substantial passage '+str(i))
                          for i,(label,cite) in enumerate(self.parts[1:]))
                + '</div></body></html>')
        return day,url,html

    def test_historical_and_verified_pins_can_coexist_without_false_wrong_day(self):
        # The direct 2027 dated response passed full-table lossless replay.
        historical = '2026-12-21'
        future = '2027-12-21'
        future_title = 'Tuesday of the Fourth Week of Advent'
        candidate = dict(first=' or '.join(self.options), first_options=self.options,
                         psalm=self.parts[1][1], gospel=self.parts[3][1],
                         acclamation_uncited=True, source_title=future_title,
                         source=U.page_url(dt.date.fromisoformat(future)))
        self.assertEqual(PRODUCTION_VERIFIED[future], candidate)
        rows = PRODUCTION_VERIFIED
        for iso,title in ((historical,'Monday of the Fourth Week of Advent'),(future,future_title)):
            with self.subTest(iso=iso):
                day,url,html = self.make(iso,title)
                cal = CALENDAR(day)
                self.assertEqual(cal['rank'], 'Weekday')
                self.assertEqual(cal['season'], 'Advent')
                exp = U.expectation_for(day,cal,rows,require_verified=True)
                initial = {iso:{'audio':'12345678','sections':[]},
                           (day+dt.timedelta(days=1)).isoformat():{'audio':'87654321'}}
                calls = []
                def fetch(link):
                    calls.append(link)
                    return U.Fetched(url,200,html)
                result = U.prepare_date(day,initial,{},fetch,lambda d:cal,verified=rows,require_verified=True)
                self.assertTrue(result.accepted,result.reasons)
                self.assertEqual(result.record['sections'][0]['alternatives'][0]['cite'],self.options[1])
                self.assertEqual(result.record['audio'],'12345678')
                repeat = U.prepare_date(day,result.archive,{},fetch,lambda d:cal,verified=rows,require_verified=True)
                self.assertTrue(repeat.accepted,repeat.reasons)
                self.assertEqual(repeat.source,'archive')
                self.assertEqual(repeat.archive,result.archive)
                self.assertEqual(calls,[url])
                for invalid in (html.replace(self.options[1],'Genesis 1:1'),
                                html.replace(title,'Wrong date title'),
                                html.replace(iso,('2027-12-22' if iso==future else '2026-12-22')),
                                html.replace('Synthetic separate alternative passage.','Synthetic primary passage.')):
                    self.assertTrue(U.validate_page(U.parse_page(invalid),url,day,exp,{})[0])
                # Valid single-option RSS remains permitted, with no mistaken cross-year collision.
                rss = copy.deepcopy(result.record)
                rss['sections'][0].update(rss['sections'][0].pop('alternatives')[0])
                self.assertEqual(U.validate_record(rss,day,exp,{}),[])

    def test_verified_2027_date_scheduled_recovery_preserves_neighbor(self):
        iso = '2027-12-21'
        day,url,page = self.make(iso,'Tuesday of the Fourth Week of Advent')
        neighbor = '2027-12-22'
        saved = {iso:{'audio':'12345678','sections':[]},
                 neighbor:{'audio':'87654321','sections':[]}}
        now = iso+'T12:00:00-05:00'
        report, fetch = plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[iso],report['dates'])
        self.assertEqual(fetch.urls,[url])
        result = report['candidate']
        self.assertEqual(result[neighbor],saved[neighbor])
        self.assertEqual(result[iso]['audio'],saved[iso]['audio'])
        self.assertEqual(result[iso]['sections'][0]['alternatives'][0]['cite'],self.options[1])
        repeat, fetch = plan(now,arch=result,fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['candidate'],result)
        self.assertEqual(fetch.urls,[])
        for invalid in (page.replace(self.options[1],'Acts 1:1-2'),
                        page.replace('Tuesday of the Fourth Week of Advent','Tuesday of the Third Week of Advent')):
            rejected,_ = plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)

class MaryMagdaleneFirstOptions(unittest.TestCase):
    def test_july22_separate_options_preserve_neighbor_and_single_option_rss(self):
        iso = '2027-07-22'
        day = dt.date.fromisoformat(iso)
        url = U.page_url(day)
        title = 'Feast of Saint Mary Magdalene'
        opts = ['Song of Songs 3:1-4b','2 Corinthians 5:14-17']
        row = dict(first=' or '.join(opts),first_options=opts,psalm='Psalm 63:2, 3-4, 5-6, 8-9',
                   gospel='John 20:1-2, 11-18',acclamation_uncited=True,source_title=title,source=url)
        self.assertEqual(PRODUCTION_VERIFIED[iso],row)
        self.assertEqual(CALENDAR(day)['rank'],'Feast')
        def block(label,cite,body):
            return (f'<header class="content-header"><h3 class="name">{label}</h3>'
                    + (f'<p class="address"><a>{cite}</a></p>' if cite else '')
                    + f'</header><p>{body}</p>')
        page = (f'<html><head><title>{title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{iso}">{iso}</time><h2>{title}</h2><div class="b-verse">'
                + block('Reading 1',opts[0],'Synthetic primary reading.')
                + block('Or',opts[1],'Synthetic distinct alternate.')
                + block('Responsorial Psalm',row['psalm'],'Synthetic substantial psalm.')
                + block('Alleluia','','Synthetic substantial acclamation.')
                + block('Gospel',row['gospel'],'Synthetic substantial gospel.')
                + '</div></body></html>')
        neighbor = '2027-07-23'
        nrow = PRODUCTION_VERIFIED[neighbor]
        nrecord = dict(audio='87654321',title=nrow['source_title'],link=nrow['source'],sections=[
            dict(label=label,cite=nrow[key],text='Synthetic neighboring passage.')
            for label,key in [('Reading 1','first'),('Responsorial Psalm','psalm'),('Alleluia','acclamation'),('Gospel','gospel')]])
        saved = {iso:{'audio':'12345678','sections':[]},neighbor:nrecord}
        now = iso+'T12:00:00-04:00'
        report, fetch = plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[iso],report['dates'])
        self.assertEqual(fetch.urls,[url])
        result = report['candidate']
        self.assertEqual(result[neighbor],nrecord)
        self.assertEqual(result[iso]['audio'],'12345678')
        self.assertEqual(result[iso]['sections'][0]['alternatives'][0]['cite'],opts[1])
        repeat, fetch = plan(now,arch=result,fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['candidate'],result)
        self.assertEqual(fetch.urls,[])
        exp = U.expectation_for(day,CALENDAR(day),PRODUCTION_VERIFIED,require_verified=True)
        for idx in (0,1):
            rss = copy.deepcopy(result[iso])
            section = rss['sections'][0]
            if idx:
                section.update(section['alternatives'][0])
            section.pop('alternatives')
            self.assertEqual(U.validate_record(rss,day,exp,{}),[])
        for invalid in (page.replace(opts[1],'Acts 1:1-2'),
                        page.replace('Synthetic distinct alternate.','Synthetic primary reading.'),
                        page.replace(title,'Wrong feast'),
                        page.replace(iso,neighbor),
                        page.replace('Synthetic substantial acclamation.','R. Alleluia, alleluia.')):
            rejected,_ = plan(now,arch=saved,fetch=Fetcher({url:invalid}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)



class CombinedGospelWitnessTests(unittest.TestCase):
    """Only explicit ordered, hash-witnessed long/short bodies may be separated."""
    day = '2027-10-17'
    neighbor = '2027-10-18'
    title = 'Twenty-ninth Sunday in Ordinary Time'
    refs = ('Isaiah 53:10-11', 'Psalm 33:4-5, 18-19, 20, 22', 'Hebrews 4:14-16', 'Mark 10:45')
    options = ['Mark 10:35-45', 'Mark 10:42-45']
    heading = 'Mark 10:35-45 or 10:42-45'
    long = 'Synthetic longer Gospel body.\nIts second distinct line.'
    short = 'Synthetic shorter Gospel option.\nIts own second line.'

    def setup_case(self):
        import hashlib
        url = U.page_url(dt.date.fromisoformat(self.day))
        # Test the production metadata separately from synthetic passage text.
        row = PRODUCTION_VERIFIED[self.day]
        self.assertEqual(row['gospel_options'], self.options)
        self.assertEqual(row['combined_gospel_heading'], self.heading)
        self.assertEqual(row['combined_gospel_hashes'], [
            '6371cda7e284192dac5c8e4e027e47179c4c90bd640544b04043f8f40f468185',
            'ba5733d65be87ef2c0d0474554548796e4e6c3093dbbfea693cc3f690aae4574'])
        test_row = dict(row, combined_gospel_hashes=[
            hashlib.sha256(' '.join(body.split()).encode()).hexdigest()
            for body in (self.long,self.short)])
        verified = {k:v for k,v in PRODUCTION_VERIFIED.items() if k != self.neighbor}
        verified[self.day] = test_row
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{l}</h3>'
                         f'<p class="address"><a>{c}</a></p></header><p>Synthetic substantial section {i}.</p>'
                         for i,(l,c) in enumerate(zip(('Reading I','Responsorial Psalm','Reading II','Alleluia'), self.refs)))
        gospel = f'<header class="content-header"><h3 class="name">Gospel</h3><p class="address"><a>{self.heading}</a></p></header>'
        gbody = '<p>'+self.long.replace('\n','<br>')+'</p><p>Or</p><p>'+self.short.replace('\n','<br>')+'</p>'
        page = (f'<html><head><title>{self.title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{self.day}">{self.day}</time><h2>{self.title}</h2><div class="b-verse"><div class="innerblock">{blocks}{gospel}{gbody}</div></div></body></html>')
        saved = {self.day:dict(sections=[],audio='12345678'), self.neighbor:dict(sections=[],audio='23456789')}
        return url, verified, page, saved

    def test_combined_gospel_witness_recovers_only_exact_distinct_options(self):
        url, verified, page, saved = self.setup_case()
        now = self.day+'T12:00:00-04:00'
        rep, fetch = plan(now, arch=saved, fetch=Fetcher({url:page}), verified=verified)
        self.assertEqual(rep['changed'], [self.day], rep['dates'])
        self.assertEqual(fetch.urls, [url])
        rec = rep['candidate'][self.day]
        self.assertEqual(rec['audio'],saved[self.day]['audio'])
        self.assertEqual(rep['candidate'][self.neighbor],saved[self.neighbor])
        self.assertEqual([s['cite'] for s in rec['sections']],list(self.refs)+[self.options[0]])
        self.assertEqual(rec['sections'][-1]['text'],self.long)
        self.assertEqual(rec['sections'][-1]['alternatives'],[dict(cite=self.options[1],text=self.short)])
        repeat, fetch = plan(now, arch=rep['candidate'], fetch=Fetcher({}), verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        # Each rejected input preserves the exact archive, including its audio.
        mutations = (page.replace('<p>Or</p>','<p>And</p>'),
                     page.replace('<p>Or</p>','<p>Or</p><p>Or</p>'),
                     page.replace('Synthetic shorter Gospel option.','Altered shorter Gospel option.'),
                     page.replace('Synthetic longer Gospel body.','Altered longer Gospel body.'),
                     page.replace(self.heading,'Mark 10:42-45 or 10:35-45'),
                     page.replace(self.title,'Thirtieth Sunday in Ordinary Time'),
                     page.replace(self.refs[2],'Hebrews 4:14-15'),
                     page.replace(self.day,self.neighbor),
                     page.replace('<p>Or</p>','<p>Or </p>').replace('Its own second line.','Its second distinct line.'))
        for i,bad in enumerate(mutations):
            with self.subTest(mutation=i):
                rep,_=plan(now,arch=saved,fetch=Fetcher({url:bad}),verified=verified)
                self.assertEqual(rep['candidate'],saved)
        # No synthetic fixture can pass the production source-hash gate.
        actual = dict(verified, **{self.day:PRODUCTION_VERIFIED[self.day]})
        rep,_=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=actual)
        self.assertEqual(rep['candidate'],saved)

    def test_combined_gospel_witness_never_normalizes_rss(self):
        url, verified, page, saved = self.setup_case()
        day = dt.date.fromisoformat(self.day)
        exp = U.expectation_for(day,CALENDAR(day),verified,require_verified=True)
        record = dict(link=url,sections=U.parse_page(page).sections)
        self.assertTrue(U.validate_record(record,day,exp,saved))
        for cite in self.options:
            one = copy.deepcopy(record)
            one['sections'][-1] = dict(label='Gospel',cite=cite,text='Synthetic valid RSS passage.')
            self.assertEqual(U.validate_record(one,day,exp,saved),[])
        for broken in (dict(combined_gospel_hashes=[]),
                       dict(combined_gospel_hashes=['a'*64,'a'*64]),
                       dict(combined_gospel_heading='Mark 10:35-45 or 10:40-45'),
                       dict(gospel_options=list(reversed(self.options)))):
            invalid=dict(verified,**{self.day:dict(verified[self.day],**broken)})
            self.assertFalse(U.expectation_for(day,CALENDAR(day),invalid,require_verified=True).supported)

    def test_october_3_production_combined_pin_matches_official_witness(self):
        row = PRODUCTION_VERIFIED['2027-10-03']
        self.assertEqual(row['gospel_options'], ['Mark 10:2-16','Mark 10:2-12'])
        self.assertEqual(row['combined_gospel_heading'], 'Mark 10:2-16 or 10:2-12')
        self.assertEqual(row['combined_gospel_hashes'], [
            'da6892c335f1df2e88abc86271cef04c75eae75ac60c81133dd7c99c50f6225c',
            '5342368a55a6a38fb5da6b54ea8112e891a0600c68879c2c93e5b8c2f0ec4fd2'])
        day = dt.date(2027,10,3)
        exp = U.expectation_for(day,CALENDAR(day),PRODUCTION_VERIFIED,require_verified=True)
        self.assertTrue(exp.supported,exp.reason)

    def test_november_7_production_dual_pin_matches_official_witness(self):
        row = PRODUCTION_VERIFIED['2027-11-07']
        self.assertEqual(row['gospel_options'], ['Mark 12:38-44','Mark 12:41-44'])
        self.assertEqual(row['combined_gospel_heading'], 'Mark 12:38-44 or 12:41-44')
        self.assertEqual(row['combined_gospel_hashes'], [
            '0b8877b33cb147ddd77bb6c2e71d9dc83f2982cf9c6d2066eee2c7eae708a418',
            'c609af0cde9babef4ed7ffdc1b88bd2c2e021c73cedbb575e109336a2b213dfa'])
        self.assertEqual((row['psalm_response_pairs'],row['psalm_response_reference']),(4,'1b'))
        day = dt.date(2027,11,7)
        exp = U.expectation_for(day,CALENDAR(day),PRODUCTION_VERIFIED,require_verified=True)
        self.assertTrue(exp.supported,exp.reason)

    def test_dual_witness_only_allows_independently_pinned_gospel_and_recurring_psalm(self):
        url, verified, page, saved = self.setup_case()
        pair = '<br>Or<br>R. Synthetic alternate.'
        psalm = 'R. (1b) Synthetic primary.' + pair + ('<br>Synthetic stanza.<br>R. Synthetic primary.' + pair)*3
        page = page.replace('Synthetic substantial section 1.', psalm)
        row = dict(verified[self.day], psalm_response_pairs=4, psalm_response_reference='1b')
        verified[self.day] = row
        day = dt.date.fromisoformat(self.day)
        exp = U.expectation_for(day, CALENDAR(day), verified, require_verified=True)
        self.assertTrue(exp.supported, exp.reason)
        now = self.day+'T12:00:00-04:00'
        rep, fetch = plan(now, arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(rep['changed'],[self.day],rep['dates'])
        rec = rep['candidate'][self.day]
        self.assertEqual(rec['audio'],saved[self.day]['audio'])
        self.assertEqual(rep['candidate'][self.neighbor],saved[self.neighbor])
        self.assertEqual(rec['sections'][1]['text'].splitlines().count('Or'),4)
        self.assertEqual(rec['sections'][-1]['alternatives'],[dict(cite=self.options[1],text=self.short)])
        repeat,fetch=plan(now,arch=rep['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['changed'],[])
        self.assertEqual(fetch.urls,[])
        for bad in (page.replace('(1b)','(2b)'),page.replace('Synthetic primary.','Changed primary.',1),
                    page.replace(pair,'',1),page.replace('Synthetic shorter Gospel option.','Changed Gospel option.'),
                    page.replace('Synthetic substantial section 2.','Synthetic section.<br>Or<br>Synthetic alternative.')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:bad}),verified=verified)
            self.assertEqual(rejected['candidate'],saved)
        for badrow in (dict(row,psalm_response_reference=''),dict(row,psalm_response_pairs=0),
                       dict(row,first_options=['Isaiah 1:1','Isaiah 1:2']),
                       dict(row,optional_sequence='Sequence 1:1')):
            self.assertFalse(U.expectation_for(day,CALENDAR(day),{**verified,self.day:badrow},require_verified=True).supported)
        # RSS is not passed through the combined-Gospel body split. One
        # appointed Gospel and a single Psalm response are valid in the feed.
        for cite in self.options:
            rss=copy.deepcopy(rec)
            rss['sections'][1]['text']='R. Synthetic response.\nSynthetic substantial stanza.'
            rss['sections'][-1]=dict(label='Gospel',cite=cite,text='Synthetic authorized Gospel.')
            self.assertEqual(U.validate_record(rss,day,exp,saved),[])
            rss['sections'][2]['alternatives']=[dict(cite='Hebrews 4:14-16',text='Synthetic other option.')]
            self.assertTrue(U.validate_record(rss,day,exp,saved))



if __name__ == '__main__':
    unittest.main()

class CombinedSecondWitnessTests(unittest.TestCase):
    day = '2027-07-11'
    neighbor = '2027-07-12'
    title = 'Fifteenth Sunday in Ordinary Time'
    refs = ('Amos 7:12-15', 'Psalm 85:9-10, 11-12, 13-14', 'Cf. Ephesians 1:17-18', 'Mark 6:7-13')
    options = ['Ephesians 1:3-14', 'Ephesians 1:3-10']
    heading = 'Ephesians 1:3-14 or 1:3-10'
    long = 'Synthetic longer second reading.\nIts distinct second line.'
    short = 'Synthetic shorter second reading.\nIts own distinct second line.'

    def setup_case(self):
        import hashlib
        url = U.page_url(dt.date.fromisoformat(self.day))
        row = PRODUCTION_VERIFIED[self.day]
        self.assertEqual(row['second_options'], self.options)
        self.assertEqual(row['combined_second_heading'], self.heading)
        self.assertEqual(row['combined_second_hashes'], [
            '6340e3f566f03ec0773211717d9d18cce0384ba6a30f47e387148181393af9fa',
            'f80ba3a4f2878720792b2e765b2629d24e9a2d64a0b7d8ea55a3f994fba3ebb8'])
        test_row = dict(row, combined_second_hashes=[
            hashlib.sha256(' '.join(body.split()).encode()).hexdigest()
            for body in (self.long, self.short)])
        verified = {k:v for k,v in PRODUCTION_VERIFIED.items() if k != self.neighbor}
        verified[self.day] = test_row
        def block(label,cite,body):
            return (f'<header class="content-header"><h3 class="name">{label}</h3>'
                    f'<p class="address"><a>{cite}</a></p></header>'+body)
        blocks = block('Reading I',self.refs[0],'<p>Synthetic first reading.</p>')
        blocks += block('Responsorial Psalm',self.refs[1],'<p>Synthetic psalm text.</p>')
        blocks += block('Reading II',self.heading,'<p>'+self.long.replace('\n','<br>')+'</p><p>Or</p><p>'+self.short.replace('\n','<br>')+'</p>')
        blocks += block('Alleluia',self.refs[2],'<p>Synthetic acclamation text.</p>')
        blocks += block('Gospel',self.refs[3],'<p>Synthetic gospel text.</p>')
        page = (f'<html><head><title>{self.title} | USCCB</title><link rel="canonical" href="{url}"></head>'
                f'<body><time datetime="{self.day}">{self.day}</time><h2>{self.title}</h2><div class="b-verse"><div class="innerblock">{blocks}</div></div></body></html>')
        saved = {self.day:dict(sections=[],audio='12345678'), self.neighbor:dict(sections=[],audio='23456789')}
        return url, verified, page, saved

    def test_exact_second_reading_options_import_and_retain_audio_neighbor(self):
        url, verified, page, saved = self.setup_case()
        now = self.day+'T12:00:00-04:00'
        rep, fetch = plan(now,arch=saved,fetch=Fetcher({url:page}),verified=verified)
        self.assertEqual(rep['changed'],[self.day],rep['dates'])
        self.assertEqual(fetch.urls,[url])
        rec=rep['candidate'][self.day]
        self.assertEqual(rec['audio'],saved[self.day]['audio'])
        self.assertEqual(rep['candidate'][self.neighbor],saved[self.neighbor])
        self.assertEqual([s['cite'] for s in rec['sections']],list(self.refs[:2])+[self.options[0]]+list(self.refs[2:]))
        self.assertEqual(rec['sections'][2]['text'],self.long)
        self.assertEqual(rec['sections'][2]['alternatives'],[dict(cite=self.options[1],text=self.short)])
        repeat,fetch=plan(now,arch=rep['candidate'],fetch=Fetcher({}),verified=verified)
        self.assertEqual(repeat['candidate'],rep['candidate'])
        self.assertEqual(fetch.urls,[])
        for bad in (page.replace('<p>Or</p>','<p>And</p>'),
                    page.replace('<p>Or</p>','<p>Or</p><p>Or</p>'),
                    page.replace('Synthetic shorter second reading.','Changed shorter reading.'),
                    page.replace(self.heading,'Ephesians 1:3-10 or 1:3-14'),
                    page.replace(self.title,'Sixteenth Sunday in Ordinary Time'),
                    page.replace(self.day,self.neighbor)):
            rep,_=plan(now,arch=saved,fetch=Fetcher({url:bad}),verified=verified)
            self.assertEqual(rep['candidate'],saved)
        rep,_=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(rep['candidate'],saved)

    def test_rss_accepts_one_cited_option_never_flattened(self):
        url,verified,page,saved=self.setup_case()
        day=dt.date.fromisoformat(self.day)
        exp=U.expectation_for(day,CALENDAR(day),verified,require_verified=True)
        record=dict(link=url,sections=U.parse_page(page).sections)
        self.assertTrue(U.validate_record(record,day,exp,saved))
        for cite in self.options:
            one=copy.deepcopy(record)
            one['sections'][2]=dict(label='Reading II',cite=cite,text='Synthetic valid RSS passage.')
            self.assertEqual(U.validate_record(one,day,exp,saved),[])
            one['sections'][2]['text']+='\nOr\nSynthetic unwanted extra passage.'
            self.assertTrue(U.validate_record(one,day,exp,saved))
        for broken in (dict(combined_second_hashes=[]),
                       dict(combined_second_hashes=['a'*64,'a'*64]),
                       dict(combined_second_heading='Ephesians 1:3-14 or 1:3-9'),
                       dict(second_options=list(reversed(self.options))),
                       dict(gospel_options=['Mark 6:7-13','Mark 6:7-10']),
                       dict(first_options=['Amos 7:12-15','Amos 7:12-14']),
                       dict(psalm_response_pairs=4)):
            invalid=dict(verified,**{self.day:dict(verified[self.day],**broken)})
            self.assertFalse(U.expectation_for(day,CALENDAR(day),invalid,require_verified=True).supported)

class FirstLentSundayCoverageTests(unittest.TestCase):
    def test_first_lent_sunday_complete_strict_dated_recovery(self):
        iso = '2027-02-14'
        neighbor = '2027-02-15'
        url = U.page_url(dt.date.fromisoformat(iso))
        appointments = [
            ('Reading 1', 'Genesis 9:8-15'), ('Responsorial Psalm', 'Psalm 25:4-5, 6-7, 8-9.'),
            ('Reading 2', '1 Peter 3:18-22'), ('Verse Before the Gospel', 'Matthew 4:4b'),
            ('Gospel', 'Mark 1:12-15'),
        ]
        blocks = ''.join(f'<header class="content-header"><h3 class="name">{label}</h3>'
                         f'<p class="address">{cite}</p></header><p>Synthetic section {i}.</p>'
                         for i,(label,cite) in enumerate(appointments))
        page = (f'<html><head><title>First Sunday of Lent | USCCB</title><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time><div class="b-lectionary"><h2>First Sunday of Lent</h2>'
                f'<p>Lectionary: 23</p></div><div class="b-verse">{blocks}</div></body></html>')
        # The following weekday is independently complete; it must not be fetched or overwritten.
        adjacent = PRODUCTION_VERIFIED[neighbor]
        saved = {iso:{'audio':'12345678','sections':[]},
                 neighbor:{'audio':'23456789','title':adjacent['source_title'],'link':adjacent['source'],
                           'sections':[dict(label=label,cite=adjacent[key],text=f'Synthetic neighbor {key} passage.')
                                       for label,key in [('Reading 1','first'),('Responsorial Psalm','psalm'),
                                                         ('Verse Before the Gospel','acclamation'),('Gospel','gospel')]]}}
        now=iso+'T12:00:00-05:00'
        report,fetch=plan(now,arch=saved,fetch=Fetcher({url:page}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(report['changed'],[iso],report['dates'])
        self.assertEqual(fetch.urls,[url])
        record=report['candidate'][iso]
        self.assertEqual(record['audio'],saved[iso]['audio'])
        self.assertEqual(record['sections'][3]['label'],'Verse Before the Gospel')
        self.assertEqual([s['cite'] for s in record['sections']],[c for _,c in appointments])
        self.assertEqual(report['candidate'][neighbor],saved[neighbor])
        repeat,fetch=plan(now,arch=report['candidate'],fetch=Fetcher({}),verified=PRODUCTION_VERIFIED)
        self.assertEqual(repeat['candidate'],report['candidate'])
        self.assertEqual(fetch.urls,[])
        for bad in (page.replace('First Sunday of Lent','Second Sunday of Lent'),
                    page.replace('Mark 1:12-15','Mark 9:2-10'),
                    page.replace('1 Peter 3:18-22','Romans 8:31b-34'),
                    page.replace('Matthew 4:4b','Matthew 17:5')):
            rejected,_=plan(now,arch=saved,fetch=Fetcher({url:bad}),verified=PRODUCTION_VERIFIED)
            self.assertEqual(rejected['candidate'],saved)

class GoodFridayCoverageTests(unittest.TestCase):
    day = dt.date(2027,3,26)
    title = 'Good Friday of the Lord’s Passion'
    cal = {'title':'Good Friday of the Passion of the Lord','rank':'Triduum','season':'Paschal Triduum'}
    appoint = [('Reading I','Isaiah 52:13—53:12'),('Responsorial Psalm','Psalm 31:2, 6, 12-13, 15-16, 17, 25'),
               ('Reading II','Hebrews 4:14-16; 5:7-9'),('Verse Before the Gospel','Philippians 2:8-9'),
               ('Gospel','John 18:1—19:42')]
    note = 'Synthetic editorial guidance about proclaiming the Passion, not Scripture.'
    bodies = [f'Synthetic appointed passage {i}. Full teaching and heading.' for i in range(5)]

    def setup_case(self):
        import hashlib
        iso = str(self.day)
        url = U.page_url(self.day)
        digest = lambda body: hashlib.sha256(' '.join(body.split()).encode()).hexdigest()
        row = dict(first='Isaiah 52:13-53:12',psalm=self.appoint[1][1],second=self.appoint[2][1],
                   acclamation=self.appoint[3][1],gospel='John 18:1-19:42',source=url,source_title=self.title,
                   mass_form='passion',passion_note_hash=digest(self.note),
                   passion_body_hashes=list(map(digest,self.bodies)))
        blocks = [f'<header class="content-header"><h3 class="name">{label}</h3><p class="address">{cite}</p></header><p>{body}</p>'
                  for (label,cite),body in zip(self.appoint,self.bodies)]
        note = f'<header class="content-header"><h3 class="name"> </h3><p class="address"> </p></header><p><em>{self.note}</em></p>'
        blocks.insert(4,note)
        page = (f'<html><head><title>{self.title} | USCCB</title><link rel="canonical" href="{url}"></head><body>'
                f'<time datetime="{iso}">{iso}</time><div class="b-lectionary"><h2>{self.title}</h2><p>Lectionary: 40</p></div>'
                f'<div class="b-verse">{"".join(blocks)}</div></body></html>')
        return url,row,page,note

    def test_dated_page_only_exact_five_passages_and_editorial_note(self):
        iso = str(self.day)
        url,row,page,note = self.setup_case()
        verified={iso:row}
        saved={iso:{'audio':'12345678','sections':[]},'2027-03-25':{'audio':'23456789','sections':[]}}
        cal=lambda d:self.cal if d==self.day else None
        report,fetch=plan(iso+'T12:00:00-04:00',arch=saved,fetch=Fetcher({url:page}),verified=verified,calendar=cal)
        self.assertEqual(report['changed'],[iso],report['dates'])
        self.assertEqual(fetch.urls,[url])
        rec=report['candidate'][iso]
        self.assertEqual(rec['audio'],saved[iso]['audio'])
        self.assertEqual(report['candidate']['2027-03-25'],saved['2027-03-25'])
        self.assertEqual([(s['label'],s['cite']) for s in rec['sections']],self.appoint)
        self.assertEqual([s['text'] for s in rec['sections']],self.bodies)
        self.assertEqual(rec['link'],url) # editorial guidance remains accessible on official page
        repeat,fetch=plan(iso+'T12:00:00-04:00',arch=report['candidate'],fetch=Fetcher({}),verified=verified,calendar=cal)
        self.assertEqual(repeat['candidate'],report['candidate'])
        self.assertEqual(fetch.urls,[])
        for bad in (page.replace(note,''), page.replace(self.note,'Unverified new editorial comment.'),
                    page.replace(note,note+note),page.replace(self.title,'Other day'),
                    page.replace(self.bodies[-1], 'Synthetic truncated Passion.'),
                    page.replace('John 18:1—19:42','John 18:1—19:41')):
            rejected,_=plan(iso+'T12:00:00-04:00',arch=saved,fetch=Fetcher({url:bad}),verified=verified,calendar=cal)
            self.assertEqual(rejected['candidate'],saved)

    def test_rss_complete_bodies_only_and_no_broad_special_form_enablement(self):
        url,row,_,_=self.setup_case()
        iso=str(self.day)
        exp=U.expectation_for(self.day,self.cal,{iso:row},require_verified=True)
        self.assertTrue(exp.supported,exp.reason)
        sections=[dict(label=label,cite=cite,text=body) for (label,cite),body in zip(self.appoint,self.bodies)]
        record=dict(title=self.title,link=url,sections=sections)
        self.assertEqual(U.validate_record(record,self.day,exp,{}),[])
        bad=copy.deepcopy(record)
        bad['sections'][-1]['text']='Synthetic truncated Passion.'
        self.assertTrue(U.validate_record(bad,self.day,exp,{}))
        for badrow in (dict(row,mass_form='chrism'),dict(row,passion_note_hash=''),dict(row,passion_body_hashes=[]),
                       dict(row,source_title='Wrong title'),dict(row,first='Isaiah 1:1'),dict(row,gospel_options=['John 1:1'])):
            self.assertFalse(U.expectation_for(self.day,self.cal,{iso:badrow},require_verified=True).supported)
        self.assertFalse(U.expectation_for(dt.date(2028,4,14),self.cal,{'2028-04-14':row},require_verified=True).supported)
        self.assertFalse(U.expectation_for(self.day,dict(self.cal,rank='Weekday'),{iso:row},require_verified=True).supported)

    def test_production_good_friday_pins(self):
        exp=U.expectation_for(self.day,CALENDAR(self.day),PRODUCTION_VERIFIED,require_verified=True)
        self.assertTrue(exp.supported,exp.reason)
        self.assertEqual(exp.forms[exp.default].passion_note_hash,'2bdb8d75ec7dc551e8efc13c41c89d852394d7a321ad95bc3a9d3fc1f1dd1083')
        self.assertEqual(exp.forms[exp.default].passion_body_hashes[-1],'f45aff6a3b377434a6625612913fa54553bb011a6e92de33eeba5bb5ebda3dc7')
