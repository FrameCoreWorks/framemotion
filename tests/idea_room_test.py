"""The idea room: repeatable cards from the user's own parts, blind packets that give nothing away, and a tally that sees a biased list."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

SKILL = Path(__file__).resolve().parents[1] / 'plugins/framemotion' / 'skills/framemotion'
spec = importlib.util.spec_from_file_location('ideas', SKILL / 'assets/idea-room/ideas.py')
ideas = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ideas)
ENGINES = [e for e in json.loads(ideas.ENGINES.read_text())['engines'] if e['status'] == 'ready']
PARTS = ['bell', 'tram', 'bag', 'starter']
SET = [{'id': 'x', 'name': 'The Bell', 'happens': 'A door opens by itself.', 'why': 'secret reason'},
       {'id': 'y', 'name': 'Tramline', 'happens': 'Crumbs draw a street.'},
       {'id': 'z', 'name': 'Classic', 'happens': 'Bread turns in light.', 'obvious': True}]


class IdeaRoomTest(unittest.TestCase):
    def test_cards_repeat_with_the_seed_and_use_every_pair_first(self):
        a = ideas.deal(PARTS, 12, 5, ENGINES)
        self.assertEqual(a, ideas.deal(PARTS, 12, 5, ENGINES))
        self.assertNotEqual(a, ideas.deal(PARTS, 12, 6, ENGINES))
        pairs = [frozenset(p for p in PARTS if p in c['happens']) for c in a]
        self.assertTrue(all(len(p) == 2 for p in pairs))
        self.assertEqual(len(set(pairs[:6])), 6)
        self.assertEqual(len({c['operation'] for c in a}), 12)
        self.assertEqual(len({c['rule'] for c in a}), 12)
        self.assertTrue({c['engine'] for c in a} <= {e['id'] for e in ENGINES})

    def test_packets_hide_names_reasons_and_the_obvious_and_turn_the_order(self):
        with tempfile.TemporaryDirectory() as d:
            ideas.blind(SET, d, 1)
            a, b = (Path(d, f'packet-{p}.md').read_text() for p in 'ab')
            for word in ('The Bell', 'Tramline', 'Classic', 'secret', 'obvious'):
                self.assertNotIn(word, a + b)
            key = json.loads(Path(d, 'key.json').read_text())
            self.assertEqual(list(key['key']['a'].values()), list(key['key']['b'].values())[::-1])
            self.assertEqual(key['obvious'], ['z'])
            for i in SET:
                self.assertIn(i['happens'], a)

    def test_a_name_in_the_text_or_a_missing_text_is_refused(self):
        with tempfile.TemporaryDirectory() as d:
            for bad in (SET[:1], [SET[0], {'id': 'q', 'name': 'Moonrise', 'happens': 'moonrise over a bakery'}], [SET[0], {'id': 'q'}], [SET[0], SET[0]]):
                with self.assertRaises(ValueError):
                    ideas.blind(bad, d, 1)

    def test_tally_maps_letters_back_and_sees_a_biased_list(self):
        key = {'key': {'a': {'A': 'x', 'B': 'y', 'C': 'z'}, 'b': {'A': 'z', 'B': 'y', 'C': 'x'}}, 'obvious': ['z']}
        fair = ideas.tally(key, [{'packet': 'a', 'remember': 'A', 'seen': ['C'], 'retell': {'A': 'a door'}}, {'packet': 'b', 'remember': 'C', 'seen': ['A'], 'lost': ['B']}])
        self.assertEqual((fair['ideas']['x']['remember'], fair['ideas']['z']['seen'], fair['ideas']['x']['retold']), (2, 2, ['a door']))
        self.assertEqual(len(fair['notes']), 1)
        self.assertIn('z: most readers have seen it', fair['notes'][0])
        biased = ideas.tally(key, [{'packet': 'a', 'remember': 'A'}, {'packet': 'b', 'remember': 'A'}])
        self.assertIn('same place', biased['notes'][0])
        middle = ideas.tally(key, [{'packet': 'a', 'remember': 'B'}, {'packet': 'b', 'remember': 'B'}])
        self.assertEqual(middle['notes'], [])       # the middle of three is the same idea in both packets
        obvious = ideas.tally(key, [{'packet': 'a', 'remember': 'C'}, {'packet': 'b', 'remember': 'A'}])
        self.assertIn('obvious', ' '.join(obvious['notes']))
        self.assertIn('Only one packet', ideas.tally(key, [{'packet': 'a', 'remember': 'A'}])['notes'][0])
        with self.assertRaises(ValueError):
            ideas.tally(key, [{'packet': 'a', 'remember': 'D'}])

    def test_the_skill_leads_to_it(self):
        for file in ('SKILL.md', 'references/discovery.md', 'references/reel-workflow.md', 'references/song-and-artist.md'):
            self.assertIn('idea-room.md', (SKILL / file).read_text(), file)


if __name__ == '__main__':
    unittest.main()
