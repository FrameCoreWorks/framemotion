"""The gesture kit: any order of acts, any colours, and picture, plan and sound that agree."""
import copy
import json
import pathlib
import re
import sys
import tempfile
import unittest

KIT = pathlib.Path(__file__).resolve().parents[1] / 'plugins/framemotion/skills/framemotion/assets/gesture-kit'
sys.path.insert(0, str(KIT))
import gestures  # noqa: E402
import gesture_sound  # noqa: E402

FILM = {'boards': [{'act': 'press', 'word': 'Go.'}, {'act': 'cut', 'word': 'Less.'}, {'act': 'sign', 'word': 'Name'}]}


class GestureKit(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = pathlib.Path(folder.name)

    def load(self, **changes):
        path = self.folder / 'film.json'
        path.write_text(json.dumps({**copy.deepcopy(FILM), **changes}))
        return gestures.load(path)

    def test_every_act_has_a_picture_and_a_sound(self):
        body = (KIT / 'kit.js').read_text().split('const draw = {', 1)[1].split('\n  };', 1)[0]
        self.assertEqual(set(re.findall(r'^    (\w+)\(c\) \{', body, re.M)), set(gestures.ACTS))
        self.assertEqual(set(gesture_sound.EFFECTS), set(gestures.ACTS))
        for name, act in gestures.ACTS.items():
            self.assertTrue(all(0 <= v < act['beats'] for v in act['hits'].values()), name)

    def test_examples_and_the_page(self):
        used = set()
        for path in sorted((KIT / 'examples').glob('*.json')):
            film = gestures.load(path)
            used |= {b['act'] for b in film['boards']}
            self.assertEqual(gestures.warnings(film), [], path.name)
            page = gestures.build(film, self.folder / path.stem).read_text()
            self.assertIsNone(re.search(r'__[A-Z]+__', page))
            self.assertIn(f'data-duration="{gestures.times(film)[-1]["end"]:g}"', page)
        self.assertEqual(used, set(gestures.ACTS))

    def test_boards_touch_on_the_beat_and_never_open_on_their_own_world(self):
        for bpm in (96, 118, 132):
            film = self.load(bpm=bpm, look=['#e30613', '#ffffff'], boards=[{'act': a, 'word': 'A much longer line', 'list': ['a', 'b', 'c']} if a == 'pick' else {'act': a, 'word': 'A much longer line'}
                                                                          for a in gestures.ACTS if a != 'sign'])
            rows = gestures.times(film)
            for r in rows:
                for name, at in r['hit'].items():
                    if r['act'] != 'say':
                        self.assertAlmostEqual(at * bpm / 60 % 1, round(at * bpm / 60 % 1), places=6)
                    self.assertLess(at, r['end'], (r['act'], name))
            for a, b in zip(rows, rows[1:]):
                self.assertNotEqual(a['then'] or a['world'], b['world'])

    def test_colours_make_readable_type(self):
        for colour in ('#ffffff', '#000000', '#e30613', '#ffd400', '#1746d1', '#808080', '#00a676'):
            tones, ink = gestures.from_colour(colour)
            self.assertEqual(len(tones), 4)
            self.assertGreaterEqual(min(gestures.contrast(ink, t) for t in tones), 1.9, colour)

    def test_a_word_cannot_leave_the_script(self):
        film = self.load(boards=[{'act': 'say', 'word': '</script><b>'}, {'act': 'sign', 'word': 'Name'}])
        self.assertNotIn('</script><b>', gestures.build(film, self.folder / 'page').read_text())

    def test_mistakes_are_named(self):
        sign = {'act': 'sign', 'word': 'Name'}
        for boards, words in [([], 'no boards'), ([{'act': 'fly', 'word': 'Up'}], 'does not exist'), ([{'act': 'press'}], 'no word'), ([sign, {'act': 'press', 'word': 'Go'}], 'last board'),
                              ([{'act': 'pick', 'word': 'Choose', 'list': ['a']}], 'at least three'), ([{'act': 'press', 'word': 'Go', 'wrold': 'ink'}], 'unknown wrold'),
                              ([{'act': 'press', 'word': 'Go', 'world': 'ink'}, {'act': 'cut', 'word': 'Cut', 'world': 'ink'}], 'same world'),
                              ([{'act': 'press', 'word': 'Go', 'world': {'image': 'none.jpg'}}], 'picture not found'), ([{'act': 'press', 'word': 'Go', 'beats': 2}], 'at least 5 beats')]:
            with self.assertRaisesRegex(gestures.FilmError, words):
                self.load(boards=boards)

    def test_the_sound_is_on_the_touch(self):
        film = self.load()
        rows = gestures.times(film)
        score = gesture_sound.compose(film, rows)
        at = {e['label']: e['t'] for e in score.events() if e['label']}
        for label, act, hit in (('key down', 0, 'down'), ('blade', 1, 'cut'), ('colour lands', 2, 'pour')):
            self.assertAlmostEqual(at[label], rows[act]['hit'][hit], places=3)
        self.assertFalse([e for e in gesture_sound.compose(film, gestures.times(film), music=False).events() if e['part'] != 'effects'])


if __name__ == '__main__':
    unittest.main()
