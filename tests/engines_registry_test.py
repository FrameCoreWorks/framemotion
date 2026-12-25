"""Every engine folder is registered, every registered engine is complete and credited."""
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
ENGINES = ROOT / 'skills/framemotion/assets/engines'
REGISTRY = json.loads((ENGINES / 'engines.json').read_text())
SOURCES = {s['name'] for s in json.loads((ROOT / 'integrations/sources.json').read_text())['sources']}
SHARED = {'kit', 'node_modules', 'starter'}
BUILDERS = set(re.findall(r'^  (?:async )?(\w+)\(entry, enginesRoot(?:, params = \{\})?\)', (ENGINES / 'kit/builders.mjs').read_text(), re.M))


class EnginesRegistryTest(unittest.TestCase):
    def test_entries_are_complete(self):
        ids = [e['id'] for e in REGISTRY['engines']]
        self.assertEqual(len(ids), len(set(ids)))
        for e in REGISTRY['engines']:
            with self.subTest(e['id']):
                self.assertRegex(e['id'], r'^[a-z0-9][a-z0-9-]*$')
                self.assertIn(e['status'], {'ready', 'experimental'})
                self.assertIn(e['kind'], {'three', 'canvas', 'svg', 'pixi', 'p5', 'html'})
                if 'page' in e:
                    page = ENGINES / e['page']
                    self.assertTrue(page.is_file(), e['page'])
                    self.assertIn('__framemotion', page.read_text())
                    self.assertIn(f"id: '{e['id']}'", self._page_scripts(page))
                else:
                    self.assertIn(e['build']['tool'], BUILDERS)
                    self.assertIn(e.get('adapter', 'own' if e['build']['tool'] in ('anatomy', 'window') else None), {'renderFrame', 'renderFrameAt', 'seek', 'own'})   # these pages register their own engine
                    self.assertTrue(e['fps'] > 0)
                    if e['duration'] == 'page':   # a Stickman film follows its voice lines, a teardown its spec, a launch film its FILM config, a reel its spec or film, an art film its segments or clip spec, a papercraft film its PAPERCRAFT_FILM, an Excalidraw sketch its drawing, a collage film its GSAP timeline, a lyric film its song timing, a bot film its cues, an explainer its film file
                        self.assertIn(e['build']['tool'], {'stickman', 'cutaway', 'launch', 'reels', 'art', 'pixel', 'lemo', 'papercraft', 'excalidraw', 'collage', 'lyricsync', 'sakuga', 'spritestack', 'fluid', 'botavatar', 'anatomy', 'window', 'gestures'})
                    else:
                        self.assertTrue(e['duration'] > 0)
                    if 'piece' in e['build']:
                        self.assertTrue((ENGINES / e['build']['piece'] / 'piece.json').is_file())
                self.assertTrue((ENGINES / e['readme']).is_file())
                for block in e['blocks']:
                    self.assertTrue((ENGINES / block).is_file(), block)
                self.assertTrue(set(e['sources']) <= SOURCES, set(e['sources']) - SOURCES)
                self.assertTrue(e['size']['width'] >= 16 and e['size']['height'] >= 16)

    def _page_scripts(self, page):
        text = page.read_text()   # an engine may be defined in the page itself
        for path in page.parent.rglob('*.mjs'):
            text += path.read_text()
        return text

    def test_every_engine_folder_is_registered(self):
        used = {Path(e['page']).parts[0] for e in REGISTRY['engines'] if 'page' in e}
        folders = {p.name for p in ENGINES.iterdir() if p.is_dir()} - SHARED
        self.assertEqual(folders - used, set(), 'engine folders missing from engines.json')

    def test_engines_share_one_dependency_set(self):
        for path in ENGINES.rglob('package.json'):
            if 'node_modules' in path.parts:
                continue
            self.assertEqual(path.parent, ENGINES, f'{path}: engines share assets/engines/package.json')
        package = json.loads((ENGINES / 'package.json').read_text())
        for group in ('dependencies', 'devDependencies'):
            for name, version in package.get(group, {}).items():
                self.assertRegex(version, r'^\d+\.\d+\.\d+$', f'{name} must be pinned exactly')

    def test_npm_scripts_name_registered_engines(self):
        ids = {e['id'] for e in REGISTRY['engines']}
        scripts = json.loads((ENGINES / 'package.json').read_text()).get('scripts', {})
        for name, command in scripts.items():
            for engine in re.findall(r'--engine\s+(\S+)', command):
                self.assertIn(engine, ids, f'npm run {name} names unknown engine {engine}')

    def test_shared_settings_belong_to_builders_and_words_to_films(self):
        used = {e['build']['tool'] + ('/spec' if e['build'].get('spec') or e['build'].get('clip') else '')
                for e in REGISTRY['engines'] if 'build' in e}
        self.assertLessEqual(set(REGISTRY['settings']) - {'all', 'fitted', 'lit'}, used)
        for e in REGISTRY['engines']:
            with self.subTest(e['id']):
                frame = e.get('frame')
                self.assertTrue(frame in (None, 'fitted') or all(re.fullmatch(r'\d+:\d+', r) for r in frame))
                row = REGISTRY['settings'].get(e.get('build', {}).get('tool'), {})
                for key, setting in (('words', 'replace'), ('colors', 'colors')):
                    if key in e:
                        self.assertIn(setting, row)
                        self.assertTrue(e[key] and len(e[key]) == len(set(e[key])))
                self.assertTrue(all(re.fullmatch(r'#[0-9a-f]{6}', c) for c in e.get('colors', [])))

    def test_params_follow_the_declared_settings(self):
        rows = [{'id': f'settings {k}', 'params': v} for k, v in REGISTRY['settings'].items()]
        for e in REGISTRY['engines'] + rows:
            for name, spec in e.get('params', {}).items():
                with self.subTest(f"{e['id']}.{name}"):
                    self.assertIn(spec['type'], {'integer', 'number', 'boolean', 'string', 'object', 'array'})
                    self.assertIn('default', spec)
                    if 'enum' in spec:
                        self.assertIn(spec['default'], spec['enum'])
                    if spec['type'] == 'array':
                        self.assertIsInstance(spec['default'], list)
                        self.assertTrue(all(isinstance(v, str) for v in spec['default']) or spec.get('items') != 'string')
                    if 'min' in spec:
                        self.assertLessEqual(spec['min'], spec['default'])
                    if 'max' in spec:
                        self.assertGreaterEqual(spec['max'], spec['default'])

    def test_no_network_or_server_in_engine_code(self):
        # The SVG and XLink namespace names are identifiers that SVG text must carry, never fetched.
        bad = re.compile(r"\b(fetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|new\s+(?:Shared)?Worker\(|"
                         r"importScripts|RTCPeerConnection|child_process|createServer|http\.request|https?://(?!framemotion\.local|www\.w3\.org/(?:2000/svg|1999/xlink)\b))")
        for path in ENGINES.rglob('*'):
            if path.suffix not in {'.mjs', '.js', '.html'} or 'node_modules' in path.parts:
                continue
            if path.name in {'render-engine.mjs', 'builders.mjs'}:
                continue
            text = path.read_text()
            if '// same-origin only:' in text:
                # A page may read its own files with fetch, but only by URLs built from import.meta.url.
                self.assertNotRegex(text, r'https?://')
                for call in re.findall(r'new URL\(([^;]*?)\)', text):
                    self.assertIn('import.meta.url', call, f'{path.relative_to(ENGINES)}: {call}')
                text = text.replace('fetch(', 'same_origin_read(')
            if path.relative_to(ENGINES).as_posix() == 'photoreal/bake-node.mjs':
                # The light bake runs in Node on worker threads, and each worker is this same file.
                self.assertIn("from 'node:worker_threads'", text)
                self.assertEqual(re.findall(r'new Worker\(([^,]*),', text), ['fileURLToPath(import.meta.url)'])
                text = text.replace('new Worker(', 'same_file_worker(')
            if path.relative_to(ENGINES).as_posix() in {'kit/compose.mjs', 'kit/phone-copy.mjs'}:
                # The film joiner and the phone copy run in Node and start only ffmpeg and its ffprobe, with an argument list (no shell).
                self.assertEqual(re.findall(r"spawnSync\(([^,]*),", text), ["'ffmpeg'", "'ffprobe'"] if path.name == 'compose.mjs' else ["'ffmpeg'"])
                self.assertNotIn('shell', text)
                text = text.replace("import {spawnSync} from 'node:child_process';", '')
            self.assertIsNone(bad.search(text), f'{path.relative_to(ENGINES)} reaches the network or a process')

if __name__ == '__main__':
    unittest.main()
