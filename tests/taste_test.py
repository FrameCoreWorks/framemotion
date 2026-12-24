"""Taste memory: Studio's tool unchanged, and the skill text that makes it run before the first idea."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SKILL = Path(__file__).resolve().parents[1] / 'plugins/framemotion' / 'skills/framemotion'
TOOL = SKILL / 'assets/taste/taste.py'
# Creative Studio owns taste.py (its 1.196.0). Change it there first, then copy it here and update this hash.
SHARED = '3d3bcf7667adeffef23042cabcec17781ce384d567ce39a4fe98f349d8e66e4f'


class TasteTest(unittest.TestCase):
    def test_the_tool_is_studios_byte_for_byte(self):
        self.assertEqual(hashlib.sha256(TOOL.read_bytes()).hexdigest(), SHARED)

    def test_nothing_is_kept_before_a_yes_and_a_rejection_comes_back_on_the_card(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / 'taste.json'
            def run(*args):
                return subprocess.run([sys.executable, '-B', str(TOOL), *args], capture_output=True, text=True, env={**os.environ, 'FRAMECORE_TASTE': str(file)})
            self.assertIn('has not been asked', run('card', '--medium', 'film').stdout)
            run('add', 'rejected', 'neon city at night', '--medium', 'film')
            self.assertFalse(file.exists())
            self.assertEqual(run('on', '--user-said', 'yes, remember it').returncode, 0)
            self.assertEqual(run('add', 'rejected', 'neon city at night', '--why', 'seen it everywhere', '--medium', 'film').returncode, 0)
            self.assertIn('neon city at night', run('card', '--medium', 'film').stdout)

    def test_the_skill_text_gives_the_command_before_the_first_idea(self):
        text = (SKILL / 'SKILL.md').read_text(encoding='utf-8')
        self.assertIn('assets/taste/taste.py card --medium film', text)
        self.assertLess(text.index('First command, before any idea'), text.index('**Concept and storyboard.**'))

    def test_every_direction_names_its_wow_moment(self):
        text = (SKILL / 'references/discovery.md').read_text(encoding='utf-8')
        self.assertIn('**the wow moment**', text)
        self.assertIn('do not offer three again', text)


if __name__ == '__main__':
    unittest.main()
