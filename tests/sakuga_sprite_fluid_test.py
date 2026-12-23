"""The Sakuga, Sprite-stack and Fluid engines (2026-12-11) match their sources, stay credited and offline, and are registered."""
import hashlib
import json
import re
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
ASSETS = ROOT / 'skills/framemotion/assets'
REGISTRY = json.loads((ASSETS / 'engines/engines.json').read_text())
NOTICE = (ROOT / 'NOTICE').read_text()
SOURCES = {s['name']: s for s in json.loads((ROOT / 'integrations/sources.json').read_text())['sources']}
ENGINES = {   # integration -> engine folder, the builder, the registered ids, the upstream copyright holder
    'sakuga-vfx': ('sakuga-engine', 'sakuga', {'sakuga-fx', 'sakuga-fx-reel'}, 'Justin Finkelman'),
    'sprite-stacking': ('sprite-stack-engine', 'spritestack', {'sprite-stack'}, 'Daniel White'),
    'webgl-fluid': ('fluid-engine', 'fluid', {'fluid-ink', 'fluid-smoke', 'fluid-neon'}, 'Pavel Dobryakov'),
}
REQUESTS = re.compile(r'\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|\bga\(|gtag|googletagmanager|https?://')


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def manifest(name):
    return json.loads((ROOT / 'integrations' / name / 'source-manifest.json').read_text())


def code(path):
    return re.sub(r'/\*.*?\*/|//[^\n]*', '', path.read_text(), flags=re.S)


class NewEnginesTest(unittest.TestCase):
    def test_every_file_is_listed_and_unchanged_unless_marked(self):
        for name, (folder, *_rest) in ENGINES.items():
            m, integration, engine = manifest(name), ROOT / 'integrations' / name, ASSETS / folder
            listed = {(integration / f).resolve() for f in m['own_files']}
            for f in m['retained_files']:
                path = (integration / f['destination_path']).resolve()
                listed.add(path)
                with self.subTest(f['destination_path']):
                    # a file FrameMotion changed on purpose keeps the upstream hash and records its own as well
                    self.assertEqual(sha(path), f['current_sha256'] if f.get('changed') else f['sha256'])
                    if f.get('changed'):
                        self.assertNotEqual(f['sha256'], f['current_sha256'])
            for path in engine.rglob('*'):
                if path.is_file():
                    self.assertIn(path.resolve(), listed, f'{path.relative_to(ASSETS)} is not in its source manifest')
            self.assertEqual(list(engine.rglob('SKILL.md')), [], 'one skill only')

    def test_only_the_fluid_script_is_changed(self):
        changed = [f['destination_path'] for n in ENGINES for f in manifest(n)['retained_files'] if f.get('changed')]
        self.assertEqual(changed, ['../../skills/framemotion/assets/fluid-engine/src/fluid.js'])

    def test_licence_and_credit(self):
        for name, (folder, _tool, _ids, holder) in ENGINES.items():
            with self.subTest(name):
                licence = ROOT / 'integrations' / name / 'LICENSE'
                self.assertIn('MIT License', licence.read_text())
                self.assertIn(holder, licence.read_text())
                self.assertEqual(sha(ASSETS / folder / 'LICENSE'), sha(licence))
                s = SOURCES[name]
                self.assertEqual(s['bundled_commit'], manifest(name)['source_commit'])
                self.assertIn(s['repo'], NOTICE)
                self.assertIn(s['bundled_commit'], NOTICE)

    def test_the_fluid_page_sends_nothing(self):
        script = (ASSETS / 'fluid-engine/src/fluid.js').read_text()
        self.assertIn('Copyright (c) 2017 Pavel Dobryakov', script)
        for gone in ('ga(', 'dat.GUI', 'startGUI()', "addEventListener('mousedown'", 'promo'):
            self.assertNotIn(gone, code(ASSETS / 'fluid-engine/src/fluid.js'), gone)

    def test_our_code_makes_no_requests(self):
        ours = [ASSETS / 'sakuga-engine/framemotion', ASSETS / 'sprite-stack-engine/framemotion', ASSETS / 'fluid-engine/framemotion']
        for folder in ours:
            for path in folder.rglob('*'):
                if path.suffix in ('.js', '.mjs', '.html'):
                    with self.subTest(path.relative_to(ASSETS)):
                        self.assertIsNone(REQUESTS.search(code(path)))
        self.assertIsNone(REQUESTS.search(code(ASSETS / 'fluid-engine/src/fluid.js')))

    def test_registered_films(self):
        for name, (folder, tool, ids, _holder) in ENGINES.items():
            found = {e['id']: e for e in REGISTRY['engines'] if e.get('build', {}).get('tool') == tool}
            self.assertEqual(set(found), ids)
            for e in found.values():
                with self.subTest(e['id']):
                    self.assertEqual(e['sources'], [name])
                    self.assertEqual(e['adapter'], 'renderFrameAt')
                    film = e.get('build', {}).get('film')
                    if film:
                        self.assertTrue((ASSETS / folder / 'framemotion/films' / f'{film}.json').is_file())

    def test_skill_routes_to_the_engines(self):
        skill = (ROOT / 'skills/framemotion/SKILL.md').read_text()
        for folder in ('sakuga-engine', 'sprite-stack-engine', 'fluid-engine'):
            self.assertIn(f'assets/{folder}/README.md', skill)


if __name__ == '__main__':
    unittest.main()
