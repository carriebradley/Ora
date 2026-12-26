import datetime
import hashlib
import io
from email.message import Message
from contextlib import redirect_stderr
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch, MagicMock
import urllib.error
import importlib.util

spec = importlib.util.spec_from_file_location("fetch_divineoffice", Path(__file__).resolve().parents[1] / "fetch_divineoffice.py")
F = importlib.util.module_from_spec(spec)
spec.loader.exec_module(F)


IMPORTER = Path(__file__).resolve().parents[1] / 'fetch_divineoffice.py'


class DivineOfficeImportTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.feed = Path(directory.name) / 'source.xml'
        self.archive = Path(directory.name) / 'office_audio.json'
        self.date = datetime.date.today().isoformat()
        self.old = {
            '2000-01-01': {'NightPrayer': {'u': 'https://example.com/old.mp3'}},
            self.date: {'NightPrayer': {'u': 'https://example.com/current.mp3'}},
        }
        self.original = (json.dumps(self.old, indent=2) + '\n').encode()
        self.archive.write_bytes(self.original)

    def run_import(self, xml):
        self.feed.write_text(xml)
        return subprocess.run(
            [sys.executable, str(IMPORTER), '--file', str(self.feed), '--out', str(self.archive)],
            capture_output=True, text=True, check=False,
        )

    def test_bad_feed_preserves_archive_exactly(self):
        for xml, reason in (
            ('<rss><channel></rss>', 'malformed XML'),
            ('<html><body>Checking connection</body></html>', 'not an RSS feed'),
            ('<rss/>', 'not an RSS feed'),
            ('<rss><channel/></rss>', 'no usable recordings'),
            ('<rss><channel><item><title>Unrelated episode</title>'
             '<enclosure url="https://example.com/episode.mp3"/>'
             '</item></channel></rss>', 'no usable recordings'),
        ):
            with self.subTest(reason=reason, xml=xml):
                result = self.run_import(xml)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(self.archive.read_bytes(), self.original)
                self.assertIn(reason, result.stderr)
                self.assertNotIn('Traceback', result.stderr)
                self.assertNotIn('Checking connection', result.stderr)

    def response(self, xml, content_type=None):
        response = MagicMock()
        response.__enter__.return_value.read.return_value = xml.encode()
        response.read.return_value = xml.encode()
        headers = Message()
        if content_type is not None:
            headers["Content-Type"] = content_type
        response.__enter__.return_value.headers = headers
        return response

    def good_feed(self):
        compact = self.date.replace('-', '')
        return ('<rss><channel><item><title>Morning Prayer</title>'
                f'<enclosure url="https://example.com/episode.mp3?date={compact}&amp;prayer=MorningPrayer"/>'
                '</item></channel></rss>')

    def test_transient_malformed_remote_feed_retries_once(self):
        with patch.object(sys, 'argv', ['fetch_divineoffice.py', '--out', str(self.archive)]), \
             patch.object(F.urllib.request, 'urlopen', side_effect=[
                self.response('<rss><channel></rss>'), self.response(self.good_feed())]) as request, \
             patch('time.sleep') as pause:
            self.assertEqual(F.main(), 0)
            self.assertEqual(request.call_count, 2)
            pause.assert_called_once_with(10)
            self.assertEqual([c.kwargs['timeout'] for c in request.call_args_list], [60, 20])
            actual = json.loads(self.archive.read_text())
            self.assertEqual(actual[self.date]['NightPrayer'], self.old[self.date]['NightPrayer'])
            self.assertIn('MorningPrayer', actual[self.date])

    def test_persistent_malformed_remote_feed_preserves_archive(self):
        with patch.object(sys, 'argv', ['fetch_divineoffice.py', '--out', str(self.archive)]), \
             patch.object(F.urllib.request, 'urlopen', side_effect=[
                self.response('<rss><channel></rss>'), self.response('<rss><channel></rss>')]) as request, \
             patch('time.sleep') as pause:
            self.assertEqual(F.main(), 1)
            self.assertEqual(request.call_count, 2)
            pause.assert_called_once_with(10)
            self.assertEqual([c.kwargs['timeout'] for c in request.call_args_list], [60, 20])
            self.assertEqual(self.archive.read_bytes(), self.original)

    def test_remote_non_feed_and_http_denial_do_not_retry(self):
        for outcome in (self.response('<html>Checking connection</html>'),
                        self.response('<html><head>Checking connection</html>'),
                        urllib.error.HTTPError(F.FEED, 403, 'Forbidden', {}, None)):
            with self.subTest(outcome=type(outcome).__name__), \
                 patch.object(sys, 'argv', ['fetch_divineoffice.py', '--out', str(self.archive)]), \
                 patch.object(F.urllib.request, 'urlopen', side_effect=[outcome]) as request, \
                 patch('time.sleep') as pause:
                self.assertEqual(F.main(), 1)
                request.assert_called_once()
                pause.assert_not_called()
                self.assertEqual(self.archive.read_bytes(), self.original)

    def test_malformed_remote_body_has_safe_evidence_and_no_extra_retry(self):
        for xml, mime, expected_mime, shape, retry in (
            ('<rss><channel></rss>', 'application/rss+xml', 'rss', 'rss', True),
            ('<!doctype html><html><head>PRIVATE_FIXTURE</html>', 'application/rss+xml', 'rss', 'html', False),
            ('<html><head>PRIVATE_FIXTURE</html>', 'text/html', 'html', 'html', False),
            ('<!invalid PRIVATE_FIXTURE', 'application/x-private-fixture', 'other', 'other', False),
            ('<!invalid PRIVATE_FIXTURE', None, 'missing', 'other', False),
        ):
            with self.subTest(mime=mime, shape=shape), \
                 patch.object(sys, 'argv', ['fetch_divineoffice.py', '--out', str(self.archive)]), \
                 patch.object(F.urllib.request, 'urlopen', side_effect=[
                     self.response(xml,mime), self.response(xml,mime)]) as request, \
                 patch('time.sleep') as pause, redirect_stderr(io.StringIO()) as err:
                self.assertEqual(F.main(), 1)
                self.assertEqual(request.call_count, 2 if retry else 1)
                self.assertEqual(pause.call_count, 1 if retry else 0)
                self.assertEqual(self.archive.read_bytes(), self.original)
                output=err.getvalue()
                digest=hashlib.sha256(xml.encode()).hexdigest()
                self.assertIn(f'mime={expected_mime} prefix={shape} bytes={len(xml.encode())} sha256={digest}',output)
                self.assertIn('retry=once' if retry else 'retry=no', output)
                self.assertEqual(output.count('response evidence'), 2 if retry else 1)
                self.assertNotIn('PRIVATE_FIXTURE',output)
                self.assertNotIn('application/x-private-fixture',output)
                self.assertNotIn(xml,output)

    def test_well_formed_non_feed_has_safe_evidence(self):
        xml='<html><body>PRIVATE_FIXTURE</body></html>'
        with patch.object(sys, 'argv', ['fetch_divineoffice.py', '--out', str(self.archive)]), \
             patch.object(F.urllib.request, 'urlopen', return_value=self.response(xml,'text/html')) as request, \
             patch('time.sleep') as pause, redirect_stderr(io.StringIO()) as err:
            self.assertEqual(F.main(),1)
            request.assert_called_once()
            pause.assert_not_called()
            self.assertEqual(self.archive.read_bytes(),self.original)
            self.assertIn('mime=html prefix=html',err.getvalue())
            self.assertIn('retry=no',err.getvalue())
            self.assertNotIn('PRIVATE_FIXTURE',err.getvalue())

    def test_valid_partial_feed_merges_without_losing_other_recordings(self):
        compact = self.date.replace('-', '')
        url = f'https://example.com/episode.mp3?date={compact}&prayer=MorningPrayer'
        result = self.run_import(
            '<rss><channel><item><title>Morning Prayer</title>'
            f'<enclosure url="{url.replace("&", "&amp;")}"/>'
            '</item></channel></rss>',
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        actual = json.loads(self.archive.read_text())
        self.assertEqual(actual, {self.date: {
            **self.old[self.date],
            'MorningPrayer': {'u': url, 't': 'Morning Prayer'},
        }})


if __name__ == '__main__':
    unittest.main()
