"""The Bot Avatar engine (2026-12-11): its copied files match the source, the renderer stays an exact npm pin,
it is credited and offline, and it is registered and routed."""
import hashlib
import json
import re
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
ASSETS = ROOT / 'skills/framemotion/assets'
ENGINE = ASSETS / 'bot-avatar-engine'
INTEGRATION = ROOT / 'integrations/open-bot-avatar'
MANIFEST = json.loads((INTEGRATION / 'source-manifest.json').read_text())
REGISTRY = json.loads((ASSETS / 'engines/engines.json').read_text())
PACKAGE = json.loads((ASSETS / 'engines/package.json').read_text())
LOCK = json.loads((ASSETS / 'engines/package-lock.json').read_text())
SOURCES = {s['name']: s for s in json.loads((ROOT / 'integrations/sources.json').read_text())['sources']}
NOTICE = (ROOT / 'NOTICE').read_text()
REQUESTS = re.compile(r'\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|gtag|googletagmanager|https?://')


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def code(path):
    return re.sub(r'/\*.*?\*/|//[^\n]*|<!--.*?-->', '', path.read_text(), flags=re.S)


class BotAvatarEngineTest(unittest.TestCase):
    def test_every_file_is_listed_and_copies_are_unchanged(self):
        listed = {(INTEGRATION / f).resolve() for f in MANIFEST['own_files']}
        for f in MANIFEST['retained_files']:
            path = (INTEGRATION / f['destination_path']).resolve()
            listed.add(path)
            self.assertEqual(sha(path), f['sha256'], f['destination_path'])
        for f in MANIFEST['derived_files']:
            listed.add((INTEGRATION / f['destination_path']).resolve())
        for path in ENGINE.rglob('*'):
            if path.is_file():
                self.assertIn(path.resolve(), listed, f'{path.relative_to(ASSETS)} is not in the source manifest')
        self.assertEqual(list(ENGINE.rglob('SKILL.md')), [], 'one skill only')

    def test_gallery_holds_the_upstream_definitions(self):
        gallery = json.loads((ENGINE / 'gallery.json').read_text())
        sources = MANIFEST['derived_files'][0]['sources']
        names = {Path(s['source_path']).stem for s in sources}
        self.assertEqual(names - {'colors'}, {a['id'] for a in gallery['avatars']})
        self.assertEqual(len(gallery['avatars']), 16)
        for a in gallery['avatars']:
            self.assertEqual(set(a), {'version', 'id', 'name', 'body', 'eyes'}, a['id'])
            self.assertRegex(gallery['colors'][a['id']], r'^#[0-9a-f]{6}$')

    def test_renderer_is_an_exact_npm_pin_never_copied(self):
        self.assertEqual(PACKAGE['dependencies']['open-bot-avatar'], '0.5.2')
        lock = LOCK['packages']['node_modules/open-bot-avatar']
        self.assertEqual(lock['version'], '0.5.2')
        self.assertEqual(lock['integrity'], MANIFEST['package']['integrity'])
        self.assertEqual(MANIFEST['package']['gitHead'], MANIFEST['source_commit'])
        self.assertFalse(list(ENGINE.rglob('*.ts')))
        for path in ENGINE.rglob('*.js'):
            self.assertNotIn('Deterministic pose model', path.read_text(), f'{path.name} looks like a copy of the renderer')

    def test_licence_and_credit(self):
        licence = (INTEGRATION / 'LICENSE').read_text()
        self.assertIn('MIT License', licence)
        self.assertIn('Dominik Scholz', licence)
        self.assertEqual(sha(ENGINE / 'LICENSE'), sha(INTEGRATION / 'LICENSE'))
        s = SOURCES['open-bot-avatar']
        self.assertEqual(s['bundled_commit'], MANIFEST['source_commit'])
        self.assertEqual((s['package'], s['version']), ('open-bot-avatar', '0.5.2'))
        for needle in (s['repo'], s['bundled_commit'], SOURCES['open-bot-kit']['repo'], SOURCES['open-bot-kit']['commit']):
            self.assertIn(needle, NOTICE)
        self.assertEqual(SOURCES['open-bot-kit']['status'], 'patterns')

    def test_our_code_makes_no_requests(self):
        for path in [*(ENGINE / 'framemotion').rglob('*'), *(ENGINE / 'web').rglob('*')]:
            if path.suffix in ('.js', '.mjs', '.html'):
                with self.subTest(path.relative_to(ASSETS)):
                    self.assertIsNone(REQUESTS.search(code(path)))

    def test_registry_and_routing(self):
        entries = {e['id']: e for e in REGISTRY['engines'] if e['id'].startswith('bot-avatar')}
        self.assertEqual(set(entries), {'bot-avatar', 'bot-avatar-reel'})
        films = {p.stem for p in (ENGINE / 'framemotion/films').glob('*.json')}
        for e in entries.values():
            self.assertEqual(e['build']['tool'], 'botavatar')
            self.assertEqual(e['sources'], ['open-bot-avatar'])
            self.assertEqual(e['group'], 'characters-stories')
            self.assertIn(e['build']['film'], films)
            self.assertEqual(e['params']['material']['enum'], ['clay', 'flat', 'glass', 'fluffy'])
        self.assertEqual(entries['bot-avatar-reel']['size'], {'width': 1080, 'height': 1920})
        skill = (ROOT / 'skills/framemotion/SKILL.md').read_text()
        self.assertIn('assets/bot-avatar-engine/README.md', skill)
        self.assertIn('bot-avatar', (ASSETS / 'engines/README.md').read_text())


if __name__ == '__main__':
    unittest.main()
