"""The bundled collage kit matches its upstream files, nothing outside the licence list is bundled, and the engine is registered."""
import hashlib
import json
import re
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
ENGINE = ROOT / 'skills/framemotion/assets/collage-engine'
INTEGRATION = ROOT / 'integrations/collage-skill'
MANIFEST = json.loads((INTEGRATION / 'source-manifest.json').read_text())
REGISTRY = json.loads((ROOT / 'skills/framemotion/assets/engines/engines.json').read_text())
PACKAGE = json.loads((ROOT / 'skills/framemotion/assets/engines/package.json').read_text())


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class CollageEngineTest(unittest.TestCase):
    def test_every_file_is_listed_and_unchanged(self):
        listed = set()
        for f in MANIFEST['retained_files'] + MANIFEST['derived_files']:
            path = (INTEGRATION / f['destination_path']).resolve()
            listed.add(path)
            with self.subTest(f['destination_path']):
                self.assertEqual(sha(path), f['sha256'])
        listed |= {(INTEGRATION / f).resolve() for f in MANIFEST['own_files']}
        for path in ENGINE.rglob('*'):
            if path.is_file():
                self.assertIn(path.resolve(), listed, f'{path.relative_to(ENGINE)} is not in the source manifest')

    def test_one_skill_and_only_permitted_media(self):
        self.assertEqual(MANIFEST['source_commit'], 'b818d3d9ac9c481ea5005a791520a801c5aa85cd')
        self.assertEqual(list(ENGINE.rglob('SKILL.md')), [])
        self.assertTrue((ENGINE / 'upstream/SKILL.source.md').is_file())
        self.assertFalse((ENGINE / 'upstream/kit/eye.jpg').exists(), 'CC BY-SA 3.0 is outside the licence list')
        media = [p for p in ENGINE.rglob('*') if p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.wav', '.mp3', '.mp4')]
        derived = {(INTEGRATION / f['destination_path']).resolve() for f in MANIFEST['derived_files']}
        self.assertEqual({p.resolve() for p in media}, derived)
        for f in MANIFEST['derived_files']:
            self.assertTrue(f['licence'].startswith('CC0-1.0'), f['destination_path'])

    def test_licence_and_credit(self):
        self.assertEqual(sha(ENGINE / 'LICENSE'), sha(INTEGRATION / 'LICENSE'))
        self.assertIn('Prakhar Mehta', (INTEGRATION / 'LICENSE').read_text())
        notice = (ROOT / 'NOTICE').read_text()
        self.assertIn('prakhar2603/collage-skill', notice)
        self.assertIn(MANIFEST['source_commit'], notice)
        sources = json.loads((ROOT / 'integrations/sources.json').read_text())['sources']
        self.assertEqual([s['commit'] for s in sources if s['name'] == 'collage-skill'], [MANIFEST['source_commit']])
        credits = (ENGINE / 'films/time-zones/CREDITS.txt').read_text()
        self.assertEqual(credits.count('| CC0 |'), 2)

    def test_own_film_makes_no_outside_requests_but_the_ones_the_builder_replaces(self):
        text = (ENGINE / 'films/time-zones/build.mjs').read_text(encoding='utf-8')
        text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
        for url in re.findall(r'https?://[^\s"\'`<>]+', text):
            self.assertTrue(url.startswith('https://cdn.jsdelivr.net/npm/gsap@'), url)

    def test_the_kits_fonts_are_engine_dependencies(self):
        families = set()
        for kit in ('collage-kit.mjs', 'ransom-kit.mjs'):
            for query in re.findall(r'fonts\.googleapis\.com/css2\?([^"]+)"', (ENGINE / 'upstream/kit' / kit).read_text()):
                families |= {p[7:].split(':')[0].replace('+', ' ') for p in query.split('&') if p.startswith('family=')}
        self.assertEqual(len(families), 9)
        for family in families:
            self.assertEqual(PACKAGE['dependencies'].get('@fontsource/' + family.lower().replace(' ', '-')), '5.3.0', family)

    def test_registered(self):
        [entry] = [e for e in REGISTRY['engines'] if e.get('build', {}).get('tool') == 'collage']
        self.assertEqual(entry['id'], 'collage')
        self.assertTrue((ENGINE / 'films' / entry['build']['film'] / 'build.mjs').is_file())
        self.assertEqual(entry['duration'], 'page')
        self.assertEqual(set(entry['params']), {'film', 'folder', 'length', 'layers_off'})


if __name__ == '__main__':
    unittest.main()
