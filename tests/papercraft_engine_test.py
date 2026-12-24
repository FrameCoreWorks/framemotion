"""The bundled papercraft kit matches its upstream files, the gallery stays out, and the engine is registered."""
import hashlib
import json
import re
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
ENGINE = ROOT / 'skills/framemotion/assets/papercraft-engine'
INTEGRATION = ROOT / 'integrations/papercraft'
MANIFEST = json.loads((INTEGRATION / 'source-manifest.json').read_text())
REGISTRY = json.loads((ROOT / 'skills/framemotion/assets/engines/engines.json').read_text())


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class PapercraftEngineTest(unittest.TestCase):
    def test_every_file_is_listed_and_unchanged(self):
        listed = set()
        for f in MANIFEST['retained_files']:
            path = (INTEGRATION / f['destination_path']).resolve()
            listed.add(path)
            with self.subTest(f['source_path']):
                self.assertEqual(sha(path), f['sha256'])
        listed |= {(INTEGRATION / f).resolve() for f in MANIFEST['own_files']}
        for path in ENGINE.rglob('*'):
            if path.is_file():
                self.assertIn(path.resolve(), listed, f'{path.relative_to(ENGINE)} is not in the source manifest')

    def test_one_skill_and_no_gallery(self):
        self.assertEqual(MANIFEST['source_commit'], '30e9aaff8aa244e2237f3ea8921952dcd2e8cda8')
        self.assertEqual(list(ENGINE.rglob('SKILL.md')), [])
        self.assertTrue((ENGINE / 'upstream/skills/papercraft/SKILL.source.md').is_file())
        self.assertFalse((ENGINE / 'upstream/skills/papercraft/assets/gallery').exists())
        self.assertEqual([p for p in ENGINE.rglob('*') if p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.mp4', '.wav')], [])

    def test_licence_and_credit(self):
        self.assertEqual(sha(ENGINE / 'LICENSE'), sha(INTEGRATION / 'LICENSE'))
        self.assertIn('Shikhar', (INTEGRATION / 'LICENSE').read_text())
        notice = (ROOT / 'NOTICE').read_text()
        self.assertIn('xikhar/papercraft', notice)
        self.assertIn(MANIFEST['source_commit'], notice)
        sources = json.loads((ROOT / 'integrations/sources.json').read_text())['sources']
        self.assertEqual([s['commit'] for s in sources if s['name'] == 'papercraft'], [MANIFEST['source_commit']])

    def test_own_films_make_no_outside_requests(self):
        bad = re.compile(r'https?://(?!www\.w3\.org)')
        for path in (ENGINE / 'films').rglob('*'):
            if path.suffix in ('.js', '.html'):
                text = re.sub(r'/\*.*?\*/|(?<![:"\'])//[^\n]*', '', path.read_text(encoding='utf-8'), flags=re.S)
                self.assertIsNone(bad.search(text), path.relative_to(ENGINE))

    def test_registered(self):
        [entry] = [e for e in REGISTRY['engines'] if e.get('build', {}).get('tool') == 'papercraft']
        self.assertEqual(entry['id'], 'papercraft')
        self.assertTrue((ENGINE / 'films' / entry['build']['film'] / 'index.html').is_file())
        self.assertEqual(entry['duration'], 'page')
        self.assertEqual(set(entry['params']), {'film', 'folder', 'length', 'title', 'subtitle', 'layers_off', 'time'})


if __name__ == '__main__':
    unittest.main()
