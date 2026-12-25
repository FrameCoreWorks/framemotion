"""The project passport: Studio's tool unchanged, and its colours in the form FrameMotion's renderer and film plan take."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

SKILL = Path(__file__).resolve().parents[1] / 'plugins/framemotion' / 'skills/framemotion'
TOOL = SKILL / 'assets/project-passport/passport.py'
# Creative Studio owns passport.py. Change it there first, then copy it here and update this hash.
SHARED = 'ae74baa7b967e3efd95bf1393e9a2e31be1519f09c05133b0321b0210ca5c211'


def run(folder, *args):
    return subprocess.run([sys.executable, '-B', str(TOOL), *args], cwd=folder, capture_output=True, text=True)


class PassportTest(unittest.TestCase):
    def test_the_tool_is_studios_byte_for_byte(self):
        self.assertEqual(hashlib.sha256(TOOL.read_bytes()).hexdigest(), SHARED)

    def test_a_film_plan_takes_the_look_and_the_comparison_finds_what_strays(self):
        with tempfile.TemporaryDirectory() as folder:
            root, deep = Path(folder), Path(folder) / 'film/render'
            deep.mkdir(parents=True)
            self.assertEqual(run(root, 'init', '--title', 'Łódź nocą').returncode, 0)
            run(root, 'set', 'look.colors', '{"ground": "#0b1420", "ink": "#f2ead8", "accent": "#e8a13a"}')
            run(root, 'add', 'copy', '{"id": "title", "text": "Łódź nocą", "locked": true}')
            look = json.loads(run(deep, 'look').stdout)
            self.assertRegex(look['arg'], r'^#[0-9a-f]{6},#[0-9a-f]{6},#[0-9a-f]{6}$')
            self.assertEqual(set(look['look']), {'ground', 'ink', 'accent'})
            plan = root / 'plan.json'
            plan.write_text(json.dumps({'look': look['look'], 'scenes': [{'engine': 'launch-type', 'params': {'title': 'Łódź nocą'}}]}))
            self.assertEqual(run(root, 'compare', 'plan.json').returncode, 0)
            plan.write_text(json.dumps({'look': {**look['look'], 'accent': '#ff0000'}, 'scenes': []}))
            said = run(root, 'compare', 'plan.json').stdout
            self.assertIn('#ff0000', said)
            self.assertIn('Łódź nocą', said)

    def test_locked_copy_cannot_be_dropped(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertEqual(run(folder, 'init', '--title', 'Film').returncode, 0)
            self.assertEqual(run(folder, 'add', 'copy', '{"text":"Keep","locked":true}').returncode, 0)
            self.assertEqual(run(folder, 'set', 'copy', '[]').returncode, 2)
            self.assertIn('Keep', run(folder, 'show').stdout)

    def test_a_locked_look_waits_for_the_users_words(self):
        with tempfile.TemporaryDirectory() as folder:
            run(folder, 'init', '--title', 'Film')
            run(folder, 'set', 'look.colors.accent', '#e8a13a')
            self.assertEqual(run(folder, 'decide', 'Amber', '--about', 'look.colors', '--lock', 'look.colors').returncode, 0)
            self.assertNotEqual(run(folder, 'set', 'look.colors.accent', '#ff0000').returncode, 0)
            self.assertEqual(run(folder, 'set', 'look.colors.accent', '#ff0000', '--user-said', 'make it red').returncode, 0)

    def test_the_skill_text_itself_says_to_look_for_it(self):
        text = (SKILL / 'SKILL.md').read_text()
        self.assertTrue(re.search(r'framecore-passport\.json.*up to four folders above', text))


if __name__ == '__main__':
    unittest.main()
