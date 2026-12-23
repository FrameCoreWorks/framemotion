"""The team mode: Studio's tool unchanged, roles that point at real pages, and one agent as the default in the skill text."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SKILL = Path(__file__).resolve().parents[1] / 'plugins/framemotion' / 'skills/framemotion'
TEAM = SKILL / 'assets/production-team'
# Creative Studio owns team.py (its 1.195.1). Change it there first, then copy it here and update this hash.
SHARED = '7aefd2c84576fdbeaa0b4b0cbcbf62643cd353d6dd67fcb99cb0b1753fa3099a'


def run(*args):
    return subprocess.run([sys.executable, '-B', str(TEAM / 'team.py'), *args], capture_output=True, text=True, check=True).stdout


class ProductionTeamTest(unittest.TestCase):
    def setUp(self):
        self.team = json.loads((TEAM / 'roles.json').read_text(encoding='utf-8'))

    def test_the_tool_is_studios_byte_for_byte(self):
        self.assertEqual(hashlib.sha256((TEAM / 'team.py').read_bytes()).hexdigest(), SHARED)

    def test_roles_name_real_pages_and_rooms_name_real_roles(self):
        self.assertEqual(self.team['schema'], 'framecore-team/1')
        ids = [r['id'] for r in self.team['roles']]
        self.assertEqual(len(ids), len(set(ids)))
        for role in self.team['roles']:
            self.assertTrue((SKILL.parent / role['owner'] / 'SKILL.md').is_file())
            for page in role['read']:
                self.assertTrue((SKILL.parent / page).is_file(), page)
        for name, room in self.team['rooms'].items():
            for wave in room['waves']:
                self.assertLessEqual(len(wave), 5)
                self.assertLessEqual(set(wave), set(ids), name)
        self.assertEqual({n for r in self.team['rooms'].values() for w in r['waves'] for n in w}, set(ids))

    def test_a_brief_carries_paths_and_the_cold_viewer_learns_nothing(self):
        with tempfile.TemporaryDirectory() as folder:
            out = f'{folder}/shots/03/NOTES.md'
            text = run('brief', 'threed-artist', '--task', 'Shot 3', '--out', out, '--passport', f'{folder}/framecore-passport.json')
            self.assertIn(str(SKILL / 'references/engine-picture.md'), text)
            self.assertIn('framecore-passport.json', text)
            cold = run('brief', 'cold-viewer', '--task', 'Look at the film', '--out', out, '--passport', f'{folder}/framecore-passport.json')
            self.assertNotIn('framecore-passport.json', cold)
            self.assertNotIn('SKILL.md', cold)

    def test_one_agent_is_the_default_in_the_skill_text(self):
        text = (SKILL / 'SKILL.md').read_text(encoding='utf-8')
        rule = next(line for line in text.splitlines() if line.startswith('- **One agent, or a team on request.**'))
        for words in ('explicit wish', 'crew card', 'cost', 'wait for the yes', '"One agent" ends it'):
            self.assertIn(words, rule)


if __name__ == '__main__':
    unittest.main()
