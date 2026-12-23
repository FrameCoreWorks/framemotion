"""Takumi plates (2026-12-13): the renderer stays an exact npm pin, it is credited and offline, the tool refuses web
addresses and bad specs, and the plate is routed from the skill."""
import json
import re
import subprocess
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
ASSETS = ROOT / 'skills/framemotion/assets'
PLATES = ASSETS / 'takumi-plates'
ENGINES = ASSETS / 'engines'
SOURCES = {s['name']: s for s in json.loads((ROOT / 'integrations/sources.json').read_text())['sources']}
PACKAGE = json.loads((ENGINES / 'package.json').read_text())
LOCK = json.loads((ENGINES / 'package-lock.json').read_text())
NOTICE = (ROOT / 'NOTICE').read_text()
PLATE = PLATES / 'plate.mjs'
EXAMPLE = PLATES / 'examples/cover-9x16.json'


def run(*args):
    return subprocess.run(['node', str(PLATE), *args], capture_output=True, text=True)


class TakumiPlatesTest(unittest.TestCase):
    def test_renderer_is_an_exact_pin_never_copied(self):
        s = SOURCES['takumi']
        self.assertEqual((s['package'], s['version'], s['status']), ('@takumi-rs/core', '2.23.2', 'dependency'))
        self.assertEqual(PACKAGE['dependencies']['@takumi-rs/core'], '2.23.2')
        self.assertEqual(LOCK['packages']['node_modules/@takumi-rs/core']['version'], '2.23.2')
        self.assertEqual(LOCK['packages']['node_modules/@takumi-rs/core']['license'], '(MIT OR Apache-2.0)')
        for name, entry in LOCK['packages'].items():
            if name.startswith('node_modules/@takumi-rs/'):
                self.assertEqual(entry['version'], '2.23.2' if 'core' in name else entry['version'], name)
                self.assertTrue(entry['resolved'].startswith('https://registry.npmjs.org/'), name)
        for path in PLATES.rglob('*'):
            self.assertNotIn('.node', path.suffix, 'no native binary is copied into the plugin')
        self.assertFalse(list(PLATES.rglob('*.rs')))

    def test_licence_and_credit(self):
        self.assertIn('MIT License', (ROOT / 'integrations/takumi/LICENSE').read_text())
        self.assertIn('Kane Wang', (ROOT / 'integrations/takumi/LICENSE').read_text())
        self.assertEqual((PLATES / 'LICENSE').read_bytes(), (ROOT / 'integrations/takumi/LICENSE').read_bytes())
        for needle in ('kane50613/takumi', SOURCES['takumi']['commit']):
            self.assertIn(needle, NOTICE)

    def test_our_code_makes_no_requests(self):
        text = PLATE.read_text()
        self.assertNotRegex(text, r'\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|node:https?|node:net')
        # a web address appears only in the one line that refuses it
        lines = [l for l in text.splitlines() if 'http' in l and not l.lstrip().startswith('//')]
        self.assertEqual(len(lines), 1, lines)
        self.assertIn('problems.push', lines[0])

    def test_checks_refuse_bad_specs(self):
        good = run('check', str(EXAMPLE))
        self.assertEqual(good.returncode, 0, good.stderr)
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / 'bad.json'
            for spec, needle in (
                ({'width': 10, 'height': 100, 'root': {'type': 'container'}}, 'width'),
                ({'width': 100, 'height': 100}, 'root'),
                ({'width': 100, 'height': 100, 'root': {'type': 'image', 'src': 'https://example.com/a.png'}}, 'web address'),
                ({'width': 100, 'height': 100, 'fonts': [{'file': 'missing.woff2'}], 'root': {'type': 'container'}}, 'font file not found'),
            ):
                bad.write_text(json.dumps(spec))
                out = run('check', str(bad))
                self.assertEqual(out.returncode, 1, spec)
                self.assertIn(needle, out.stderr)

    def test_example_fonts_cover_polish(self):
        fonts = {f['file'] for f in json.loads(EXAMPLE.read_text())['fonts']}
        self.assertTrue(any('latin-ext' in f for f in fonts), 'Polish letters need the latin-ext file')

    def test_routing(self):
        skill = (ROOT / 'skills/framemotion/SKILL.md').read_text()
        self.assertIn('assets/takumi-plates/README.md', skill)
        self.assertLessEqual(len(skill.encode('utf-8')), 40000)
        self.assertIn('takumi-plates', (ENGINES / 'README.md').read_text())


if __name__ == '__main__':
    unittest.main()
