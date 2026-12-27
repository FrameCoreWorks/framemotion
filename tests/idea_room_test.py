"""The idea room: repeatable cards from the user's own parts, blind packets that give nothing away, and a tally that sees a biased list."""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import shlex
import tempfile
import unittest
from unittest.mock import patch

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

    def test_spread_uses_all_parts_before_reusing_one_and_keeps_the_hands(self):
        for n in range(3, 11):
            parts = [f'<{i}>' for i in range(n)]
            for seed in (5, 87, 259, 435):
                cards = ideas.deal(parts, n * (n - 1), seed, ENGINES, spread=True)
                pairs = [frozenset(p for p in parts if p in c['happens']) for c in cards]
                self.assertTrue(all(len(p) == 2 for p in pairs))
                for pos in range(1, (n + 1) // 2 + 1):
                    self.assertEqual(len(set().union(*pairs[:pos])), min(n, 2 * pos))
                self.assertEqual(len(set(pairs[:len(pairs) // 2])), len(pairs) // 2)
                self.assertEqual(set(pairs[:len(pairs) // 2]), set(pairs[len(pairs) // 2:]))
                self.assertEqual(ideas.deal(parts, 2, seed, ENGINES, spread=True), cards[:2])
                plain = ideas.deal(parts, 2, seed, ENGINES)
                for a, b in zip(plain, cards):
                    for field in ('operation', 'engine', 'rule'):
                        self.assertEqual(a[field], b[field])

    def test_a_short_deal_can_include_the_change_and_replay_either_order(self):
        args = ['deal', '--part', 'spines', '--part', 'shelf', '--part', 'june added sixty', '--part', 'returns',
                '--cards', '3', '--seed', '87']
        def deal(*options):
            with contextlib.redirect_stdout(io.StringIO()) as text:
                self.assertEqual(ideas.main([*args, *options]), 0)
            return text.getvalue()
        original = deal()
        spread = deal('--spread')
        self.assertNotIn('june added sixty', original.lower())
        self.assertIn('june added sixty', spread.lower())
        self.assertIn('--seed 87 --spread', spread)
        self.assertEqual(deal(), original)
        self.assertEqual(deal('--spread'), spread)

    def test_packets_hide_names_reasons_and_the_obvious_and_turn_the_order(self):
        with tempfile.TemporaryDirectory() as d:
            ideas.blind(SET, d, 1)
            a, b = (Path(d, f'packet-{p}.md').read_text() for p in 'ab')
            for word in ('The Bell', 'Tramline', 'Classic', 'secret', 'obvious'):
                self.assertNotIn(word, a + b)
            key = json.loads(Path(d, 'key.json').read_text())
            self.assertTrue(all(x != y for x, y in zip(key['key']['a'].values(), key['key']['b'].values())))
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
        self.assertIn('same place', middle['notes'][0])  # old keys still warn
        obvious = ideas.tally(key, [{'packet': 'a', 'remember': 'C'}, {'packet': 'b', 'remember': 'A'}])
        self.assertIn('obvious', ' '.join(obvious['notes']))
        self.assertIn('Only one packet', ideas.tally(key, [{'packet': 'a', 'remember': 'A'}])['notes'][0])
        with self.assertRaises(ValueError):
            ideas.tally(key, [{'packet': 'a', 'remember': 'D'}])

    def test_fresh_draws_print_replayable_seeds_including_zero(self):
        def draw(*extra):
            with contextlib.redirect_stdout(io.StringIO()) as stream:
                self.assertEqual(ideas.main(['deal', '--part', 'a', '--part', 'b', '--part', 'c', *extra]), 0)
                return stream.getvalue()
        with patch.object(ideas.random.SystemRandom, 'randrange', side_effect=[0, 17]):
            first, other = draw(), draw()
            self.assertEqual(first, draw('--seed', '0'))
            self.assertEqual(other, draw('--seed', '17'))
            self.assertNotEqual(first.splitlines()[4], other.splitlines()[4])

    def test_all_lengths_rotate_preserve_suggestions_and_allow_no_choice(self):
        for n in range(2, 13):
            with tempfile.TemporaryDirectory() as d:
                ideas.blind([{'id': str(i), 'happens': 'same'} for i in range(n)], d, 23)
                key = json.loads(Path(d, 'key.json').read_text())
                a, b = key['key'].values()
                self.assertTrue(all(a[k] != b[k] for k in a))
                middle = list(a)[n // 2]
                answers = [dict(packet=k, ticket=key['tickets'][k], remember=middle, retell=dict.fromkeys(a, 'unclear'), missing='show the rim') for k in 'ab']
                tally = ideas.tally(key, answers)
                self.assertIn('Repeated cards', str(tally['notes']))
                self.assertEqual(max(row['remember'] for row in tally['ideas'].values()), 1)
                self.assertEqual(tally['ideas'][b[middle]]['suggestions'], ['show the rim'])
                with self.assertRaises(ValueError):
                    ideas.tally(key, [dict(answers[0], ticket='old')])
                answers[1]['remember'] = None
                self.assertIn('insufficient', str(ideas.tally(key, answers)['notes']))
                with self.assertRaises(ValueError):
                    ideas.tally(key, [answers[0]] * 2)
                with self.assertRaises(ValueError):
                    ideas.tally(key, [dict(answers[0], retell={})])
                for bad in ({'seen': [None]}, {'retell': None}, {'retell': dict.fromkeys(a, '...')}):
                    with self.assertRaises(ValueError):
                        ideas.tally(key, [{**answers[0], **bad}])

    def test_the_first_deal_in_the_skill_uses_all_six_details_in_three_cards(self):
        command = next(c for c in (SKILL / 'SKILL.md').read_text().split('`')
                       if c.startswith('python3 assets/idea-room/ideas.py deal '))
        args = shlex.split(command)[2:]
        details = ['two bells', 'one shadow', 'an empty seat', 'the ticket', 'ice', 'time']
        slots = [i + 1 for i, flag in enumerate(args) if flag == '--part']
        self.assertEqual(len(slots), len(details))
        for i, detail in zip(slots, details):
            args[i] = '<' + detail + '>'
        with contextlib.redirect_stdout(io.StringIO()) as text:
            self.assertEqual(ideas.main([*args, '--seed', '87']), 0)
        first = [s for s in text.getvalue().splitlines() if '. **' in s][:3]
        for part in details:
            self.assertIn('<' + part + '>', ' '.join(first).lower())

    def test_the_skill_leads_to_it(self):
        for file in ('SKILL.md', 'references/discovery.md', 'references/reel-workflow.md', 'references/song-and-artist.md'):
            self.assertIn('idea-room.md', (SKILL / file).read_text(), file)


if __name__ == '__main__':
    unittest.main()
