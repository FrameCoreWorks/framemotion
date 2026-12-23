"""The Excalidraw way of the whiteboard engine: its licence, fonts and own files are recorded, and it is registered as a way."""
import hashlib
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
ENGINE = ROOT / 'skills/framemotion/assets/excalidraw-engine'
INTEGRATION = ROOT / 'integrations/excalidraw'
MANIFEST = json.loads((INTEGRATION / 'source-manifest.json').read_text())
REGISTRY = json.loads((ROOT / 'skills/framemotion/assets/engines/engines.json').read_text())
PACKAGE = json.loads((ROOT / 'skills/framemotion/assets/engines/package.json').read_text())


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class ExcalidrawEngineTest(unittest.TestCase):
    def test_every_file_is_listed(self):
        listed = {(INTEGRATION / f['destination_path']).resolve() for f in MANIFEST['retained_files']}
        for f in MANIFEST['retained_files']:
            self.assertEqual(sha((INTEGRATION / f['destination_path'])), f['sha256'])
        for f in MANIFEST['added_fonts']:
            path = (INTEGRATION / f['file']).resolve()
            listed.add(path)
            self.assertEqual(sha(path), f['sha256'])
            self.assertEqual(f['licence'], 'OFL-1.1')
        listed |= {(INTEGRATION / f).resolve() for f in MANIFEST['own_files']}
        for path in ENGINE.rglob('*'):
            if path.is_file():
                self.assertIn(path.resolve(), listed, f'{path.relative_to(ENGINE)} is not in the source manifest')

    def test_licences_and_credit(self):
        self.assertEqual(sha(ENGINE / 'LICENSE'), sha(INTEGRATION / 'LICENSE'))
        self.assertIn('Open Font License', (ENGINE / 'fonts/OFL.txt').read_text(encoding='utf-8'))
        notice = (ROOT / 'NOTICE').read_text()
        for name in ('excalidraw/excalidraw', 'Excalifont', 'rough.js 4.6.4', 'perfect-freehand 1.2.0'):
            self.assertIn(name, notice)
        self.assertEqual(PACKAGE['dependencies']['roughjs'], '4.6.4')
        self.assertEqual(PACKAGE['dependencies']['perfect-freehand'], '1.2.0')

    def test_example_is_a_drawing(self):
        drawing = json.loads((ENGINE / 'examples/idea-to-film.excalidraw').read_text())
        self.assertEqual(drawing['type'], 'excalidraw')
        kinds = {e['type'] for e in drawing['elements']}
        self.assertTrue({'rectangle', 'ellipse', 'arrow', 'line', 'freedraw', 'text'} <= kinds)

    def test_registered_as_a_way_of_the_whiteboard(self):
        [entry] = [e for e in REGISTRY['engines'] if e.get('build', {}).get('tool') == 'excalidraw']
        self.assertEqual(entry['id'], 'excalidraw-sketch')
        self.assertEqual(entry['method_of'], 'lemo-whiteboard')
        self.assertTrue((ENGINE / entry['build']['example']).is_file())
        self.assertEqual(set(entry['params']), {'file', 'camera', 'length', 'background', 'ground'})


if __name__ == '__main__':
    unittest.main()
