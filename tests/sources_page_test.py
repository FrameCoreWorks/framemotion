"""Every upstream project keeps its author, link and licence, whatever we improve in an engine."""
import json
from pathlib import Path
import subprocess
import sys
import unittest

REPO = Path(__file__).resolve().parents[1]
ROOT = REPO / 'plugins/framemotion'
SOURCES = json.loads((ROOT / 'integrations/sources.json').read_text(encoding='utf-8'))['sources']
ENGINES = json.loads((ROOT / 'skills/framemotion/assets/engines/engines.json').read_text(encoding='utf-8'))['engines']
LIBRARY = ROOT / 'skills/framemotion/assets/library'   # some packs keep their licence beside the copy
OWN = {'meme-inserts', 'word-gestures'}   # drawn from nothing but our own code; add an engine here only when that is true


class SourcesPageTest(unittest.TestCase):
    def test_page_matches_the_registries(self):
        run = subprocess.run([sys.executable, str(REPO / 'tools/build_sources_page.py'), '--check'], capture_output=True, text=True)
        self.assertEqual(run.returncode, 0, run.stderr)

    def test_only_our_own_engines_have_no_source(self):
        self.assertEqual({e['id'] for e in ENGINES if not e['sources']}, OWN)

    def test_every_source_is_credited(self):
        notice = (ROOT / 'NOTICE').read_text(encoding='utf-8').lower()
        for source in SOURCES:
            with self.subTest(source['name']):
                self.assertTrue(source['copyright'].strip() and source['licence'].strip())
                self.assertTrue(source.get('commit') or source.get('archive_sha256'), 'no exact version')
                repo = source['repo'].removeprefix('hackage:').removeprefix('https://').lower()
                self.assertIn(repo, notice, 'missing from NOTICE')
                if source['status'] == 'bundled':
                    folders = [ROOT / 'integrations' / source['name'], *LIBRARY.glob(f"*/upstream/{source['repo'].split('/')[-1]}")]
                    self.assertTrue(any(any(f.glob('LICEN[SC]E*')) for f in folders), 'no licence text')


if __name__ == '__main__':
    unittest.main()
