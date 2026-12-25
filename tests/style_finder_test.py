"""Style finder (2026-12-13): an index only, pinned and credited; offline search across C++ styles and engines;
downloads show their size, wait for a yes and keep only files whose hash matches."""
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
SKILL = ROOT / 'skills/framemotion'
FINDER = SKILL / 'assets/style-finder'
SCRIPT = FINDER / 'style_finder.py'
INDEX = json.loads((FINDER / 'cpp-styles.json').read_text())
SOURCES = {s['name']: s for s in json.loads((ROOT / 'integrations/sources.json').read_text())['sources']}
ENGINE_IDS = {e['id'] for e in json.loads((SKILL / 'assets/engines/engines.json').read_text())['engines']}

spec = importlib.util.spec_from_file_location('style_finder', SCRIPT)
sf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sf)


def run(*args):
    return subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True)


class IndexTest(unittest.TestCase):
    def test_frame_without_node_offers_offline_descriptions(self):
        with tempfile.TemporaryDirectory() as tmp, mock.patch.dict('os.environ', {'PATH': tmp}):
            result = run('frame', 'anidoodle', '--out', tmp)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Node.js', result.stderr)
        self.assertIn('offline', result.stderr)
        self.assertNotIn('Traceback', result.stderr)

    def test_only_missing_packages_suggest_setup(self):
        for detail, setup in [('ERR_MODULE_NOT_FOUND: Cannot find package esbuild', True),
                              ('ERR_MODULE_NOT_FOUND: Cannot find module /node_modules/esbuild/lib/main.js', True),
                              ('ERR_MODULE_NOT_FOUND: Cannot find module /kit/foo.mjs', False),
                              ('invalid scene', False)]:
            with mock.patch.object(sf.subprocess, 'run', return_value=subprocess.CompletedProcess([], 1, '', detail)):
                with self.assertRaises(SystemExit) as error:
                    sf.render_engine('anidoodle', '0', '.')
            self.assertEqual('permission' in str(error.exception), setup)
            self.assertIn(detail, str(error.exception))

    def test_index_is_pinned_and_complete(self):
        src = SOURCES['cpp-3d-styles']
        self.assertEqual(INDEX['source']['commit'], src['commit'])
        self.assertEqual(src['bundled_commit'], src['commit'])
        self.assertIn(src['commit'], INDEX['source']['still_url'])
        styles = INDEX['styles']
        self.assertEqual(sorted(s['n'] for s in styles), list(range(1, 631)))
        self.assertEqual(len({s['id'] for s in styles}), 630)
        for s in styles:
            self.assertRegex(s['clip_sha256'], r'^[0-9a-f]{64}$')
            self.assertRegex(s['still_sha256'], r'^[0-9a-f]{64}$')
            self.assertGreater(s['clip_bytes'], 0)
            self.assertTrue(s['title'] and s['signature'] and s['tags'])

    def test_films_are_night_shift_only(self):
        films = INDEX['films']
        self.assertEqual(len(films), 13)
        for f in films:
            self.assertTrue(f['url'].startswith(
                'https://github.com/petergpt/cpp-3d-styles/releases/download/night-shift-v1.0.0/'))
            self.assertGreater(f['bytes'], 0)
        self.assertFalse([f for f in films if 'parkour' in (f['id'] + f['url']).lower()])

    def test_no_upstream_code_or_media_in_the_package(self):
        self.assertEqual(sorted(p.name for p in FINDER.iterdir() if p.name != '__pycache__'),
                         ['README.md', 'cpp-styles.json', 'style_finder.py'])

    def test_licence_credit_and_routing(self):
        self.assertIn('petergpt and contributors', (ROOT / 'integrations/cpp-3d-styles/LICENSE').read_text())
        notice = (ROOT / 'NOTICE').read_text()
        self.assertIn('petergpt/cpp-3d-styles', notice)
        self.assertIn(INDEX['source']['commit'], notice)
        routing = (SKILL / 'references/engine-routing.md').read_text()
        self.assertIn('../assets/style-finder/README.md', routing)
        self.assertIn('style_finder.py find', routing)
        readme = (FINDER / 'README.md').read_text()
        self.assertIn(INDEX['source']['commit'], readme)
        self.assertIn("user's own computer", readme)


class FindTest(unittest.TestCase):
    def setUp(self):
        patcher = mock.patch.object(sf.urllib.request, 'urlopen', side_effect=AssertionError('no network in find'))
        patcher.start()
        self.addCleanup(patcher.stop)

    def picks(self, query):
        return [sf.proposal(d) for d in sf.pick_three(sf.rank(query))]

    def test_wet_neon_street_finds_style_503_and_an_engine(self):
        picks = self.picks('rain soaked neon street at night')
        self.assertEqual(len(picks), 3)
        self.assertEqual((picks[0]['source'], picks[0]['style']), ('cpp', 503))
        self.assertIn('fm', {p['source'] for p in picks})

    def test_engines_win_where_they_fit(self):
        self.assertEqual(self.picks('pixel art explosion')[0]['engine'], 'pixel-big-explosion')
        self.assertEqual(self.picks('glass product in studio light')[0]['engine'], 'lemo-glass-product')
        for p in self.picks('hand drawn stick figure story'):
            if p['source'] == 'fm':
                self.assertIn(p['engine'], ENGINE_IDS)

    def test_proposals_name_their_control_frame(self):
        for p in self.picks('paper cut layers unfolding'):
            self.assertIn('style_finder.py frame', p['control_frame'])

    def test_cli_json_and_empty_query(self):
        out = run('find', 'wet street neon rain', '--json')
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(len(json.loads(out.stdout)['proposals']), 3)
        self.assertNotEqual(run('find', 'the of a').returncode, 0)


class DownloadTest(unittest.TestCase):
    def test_clip_film_and_fetch_wait_for_a_yes(self):
        with tempfile.TemporaryDirectory() as tmp:
            for args in (('clip', '503'), ('film', 'night-shift-08')):
                out = run(*args, '--out', tmp)
                self.assertEqual(out.returncode, 2, out.stderr)
                self.assertIn('MB', out.stdout)
            lib = Path(tmp) / 'lib'
            out = run('fetch', '--dir', str(lib))
            self.assertEqual(out.returncode, 2, out.stderr)
            self.assertEqual(sorted(Path(tmp).iterdir()), [])

    def test_a_file_with_the_wrong_hash_is_not_kept(self):
        class Fake(io.BytesIO):
            def __enter__(self):
                return self

            def __exit__(self, *exc):
                return False
        with tempfile.TemporaryDirectory() as tmp, \
                mock.patch.object(sf.urllib.request, 'urlopen', return_value=Fake(b'not the film')):
            with self.assertRaises(SystemExit):
                sf.download('https://example.invalid/x.mp4', Path(tmp) / 'x.mp4', sha256='0' * 64)
            self.assertEqual(list(Path(tmp).iterdir()), [])
        with tempfile.TemporaryDirectory() as tmp, \
                mock.patch.object(sf.urllib.request, 'urlopen', return_value=Fake(b'abc')):
            good = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
            self.assertTrue(sf.download('https://example.invalid/x', Path(tmp) / 'x', sha256=good).exists())


if __name__ == '__main__':
    unittest.main()
