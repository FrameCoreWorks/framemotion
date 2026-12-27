"""The cinetic kit is unchanged upstream text and starter files, credited, and the launch copy check works."""
import hashlib
import json
import shlex
import subprocess
import sys
import tempfile
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
KIT = ROOT / 'skills/framemotion/assets/cinetic-kit'
CHECK = ROOT / 'skills/framemotion/assets/launch-copy/copy_check.py'
INTEGRATION = ROOT / 'integrations/cinetic'
MANIFEST = json.loads((INTEGRATION / 'source-manifest.json').read_text())
V2 = KIT / 'v2'   # cinetic 2.0.0 (owner decision 2026-12-11): its own manifest, Remotion kit allowed
V2_INTEGRATION = ROOT / 'integrations/cinetic-2'
V2_MANIFEST = json.loads((V2_INTEGRATION / 'source-manifest.json').read_text())


def v1_files():
    return [p for p in KIT.rglob('*') if V2 not in p.parents and p != V2]


def run(text):
    with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False, encoding='utf-8') as f:
        f.write(text)
    out = subprocess.run([sys.executable, str(CHECK), f.name, '--json'], capture_output=True, text=True)
    Path(f.name).unlink()
    return out.returncode, json.loads(out.stdout)


class CineticKitTest(unittest.TestCase):
    def test_files_are_listed_and_unchanged(self):
        listed = {(INTEGRATION / f).resolve() for f in MANIFEST['own_files']}
        for f in MANIFEST['retained_files']:
            path = (INTEGRATION / f['destination_path']).resolve()
            listed.add(path)
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), f['sha256'], f['source_path'])
        for path in v1_files():
            if path.is_file():
                self.assertIn(path.resolve(), listed, str(path.relative_to(KIT)))

    def test_v2_files_are_listed_and_unchanged(self):
        listed = {(V2_INTEGRATION / f).resolve() for f in V2_MANIFEST['own_files']}
        for f in V2_MANIFEST['retained_files']:
            path = (V2_INTEGRATION / f['destination_path']).resolve()
            listed.add(path)
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), f['sha256'], f['source_path'])
        for path in V2.rglob('*'):
            if path.is_file():
                self.assertIn(path.resolve(), listed, str(path.relative_to(KIT)))

    def test_v2_left_out_parts_stay_out(self):
        names = {p.name for p in V2.rglob('*')}
        for name in ('logos.mjs', 'logo-brands.json', 'sfx.mjs', 'assets.mjs', 'sfx-catalogue.json',
                     'music-shortlist.json', 'footage-recipes.json', 'SKILL.md'):
            self.assertNotIn(name, names)
        self.assertFalse((V2 / 'kit/public/logos').exists(), 'no third-party brand marks')
        self.assertIn('MIT License', (V2 / 'LICENSE.txt').read_text())
        self.assertIn('95252313ff821e8c450455e13bdf013acb557369', (ROOT / 'NOTICE').read_text())

    def test_left_out_parts_stay_out(self):
        names = {p.name for p in v1_files()}
        for name in ('logos.mjs', 'logo-brands.json', 'package.json', 'setup.mjs', 'gsap.min.js', 'SKILL.md', 'techniques.json'):
            self.assertNotIn(name, names)
        self.assertFalse(any(p.suffix in ('.ts', '.tsx') for p in v1_files()), 'no Remotion sources in version 1')
        for js in (KIT / 'upstream/hyperframes-starter').glob('*.js'):
            self.assertNotRegex(js.read_text(), r'\bfetch\(|https?://', js.name)

    def test_credit(self):
        self.assertIn('MIT License', (KIT / 'LICENSE').read_text())
        self.assertIn('Leonxlnx/cinetic', (ROOT / 'NOTICE').read_text())
        names = [s['name'] for s in json.loads((ROOT / 'integrations/sources.json').read_text())['sources']]
        self.assertIn('cinetic', names)

    def test_skill_reserves_the_script_check_for_announcements(self):
        skill = ROOT / 'skills/framemotion'
        rows = (skill / 'SKILL.md').read_text().splitlines()
        scripts = [line for line in rows if line.startswith('|') and 'assets/launch-copy/' in line]
        self.assertEqual(len(scripts), 1)
        route, instruction = scripts[0].strip('|').split('|', 1)
        self.assertNotIn('app flow', route.lower())
        self.assertTrue(all(word in route.lower() for word in ('launch', 'update', 'script')))
        examples = instruction.split('`')[1::2]
        command = next(c for c in examples if 'copy_check.py' in c)
        update = next(c for c in examples if c.startswith('--kind'))
        with tempfile.TemporaryDirectory() as temp:
            args = shlex.split(command)
            script = Path(temp) / args[-1]
            for flag, opening, expected in [([], 'Library turns counts into book charts.', 'launch'),
                                            (shlex.split(update), 'Library 2.0 is here.', 'update')]:
                script.write_text('name: Library\n0 | ' + opening + '\n3 | Import your totals.\n5 | Try Library\n')
                done = subprocess.run([*args[:-1], str(script), *flag, '--json'], cwd=skill, capture_output=True, text=True)
                self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
                self.assertEqual(json.loads(done.stdout)['kind'], expected)

    def test_copy_check(self):
        code, bad = run('name: Kadr\n0.3 | Meet Kadr!\n1.5 | Unleash your creative superpower.\n3.5 | It always works for every team in every country on earth.\n')
        self.assertEqual(code, 1)
        self.assertEqual({i['check'] for i in bad['issues'] if i['severity'] == 'error'}, {'slogan', 'vague', 'metaphor', 'long', 'what-it-is'})
        code, good = run('name: Kadr\n0.4 | Kadr turns photos into short reels.\n2 | Drop in ten photos.\n3.5 | Get a reel in a minute.\n5 | kadr.app\n')
        self.assertEqual((code, good['issues']), (0, []))
        code, pl = run('name: Kadr\nkind: update\n0.4 | Kadr 2.0 jest już dostępny.\n2 | Napisy po polsku.\n3.5 | Pobierz z kadr.pl\n')
        self.assertEqual(code, 0, pl['issues'])
        # The closing line may hold the name and what to do; a question is a hook, so only a warning.
        code, end = run('name: Kadr\n0.4 | Kadr robi rolki ze zdjęć.\n2 | Masz dziesięć zdjęć?\n4 | Kadr. Wypróbuj za darmo.\n')
        self.assertEqual(code, 0, end['issues'])
        self.assertEqual([(i['severity'], i['check']) for i in end['issues']], [('warning', 'slogan')])
        code, plbad = run('name: Kadr\n0.4 | Rewolucyjna aplikacja z supermocą.\n')
        self.assertEqual(code, 1)
        self.assertTrue({'vague', 'metaphor'} <= {i['check'] for i in plbad['issues']})


if __name__ == '__main__':
    unittest.main()
