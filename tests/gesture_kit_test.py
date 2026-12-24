"""The gesture kit: any order of acts, any colours, and picture, plan and sound that agree."""
import copy
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

KIT = pathlib.Path(__file__).resolve().parents[1] / 'plugins/framemotion/skills/framemotion/assets/gesture-kit'
sys.path.insert(0, str(KIT))
import gestures  # noqa: E402
import gesture_sound  # noqa: E402

FILM = {'boards': [{'act': 'press', 'word': 'Go.'}, {'act': 'cut', 'word': 'Less.'}, {'act': 'sign', 'word': 'Name'}]}


BLACK = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABc3UBGAAAAABJRU5ErkJggg=='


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
            with mock.patch.object(gestures, 'clip_frames', return_value=[BLACK]):   # scenes of other engines are drawn by hand, not in a test
                page = gestures.build(film, self.folder / path.stem).read_text()
            self.assertIsNone(re.search(r'__[A-Z]+__', page))
            self.assertIn(f'data-duration="{gestures.times(film)[-1]["end"]:g}"', page)
        self.assertEqual(used, set(gestures.ACTS))

    def test_boards_touch_on_the_beat_and_never_open_on_their_own_world(self):
        for bpm in (96, 118, 132):
            film = self.load(bpm=bpm, look=['#e30613', '#ffffff'], boards=[{'act': a, 'word': 'A much longer line 7', 'to': 'After', 'list': ['a', 'b', 'c']}
                                                                          for a in gestures.ACTS if a != 'sign'])
            rows = gestures.times(film)
            for r in rows:
                for name, at in r['hit'].items():
                    if r['act'] != 'say' and name != 'half':   # the bar comes in between beats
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
                              ([{'act': 'press', 'word': 'Go', 'world': {'image': 'none.jpg'}}], 'picture not found'), ([{'act': 'press', 'word': 'Go', 'beats': 2}], 'at least 5 beats'),
                              ([{'act': 'count', 'word': 'Many'}], 'needs a number'), ([{'act': 'compare', 'word': 'Old'}], 'needs "to"'), ([{'act': 'check', 'word': 'In', 'list': ['a', 'b']}], 'exactly three'),
                              ([{'act': 'scene', 'world': {'clip': 'none.mp4'}}], 'clip not found'), ([{'act': 'scene', 'world': {'engine': 'no-such'}}], 'no engine'),
                              ([{'act': 'scene', 'world': 'ink', 'at': [2, 0]}], 'place in the frame')]:
            with self.assertRaisesRegex(gestures.FilmError, words):
                self.load(boards=boards)

    def test_a_moving_world_is_read_from_its_own_second_and_gets_readable_type(self):
        clip = self.folder / 'white.mp4'
        gestures.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=white:s=64x64:r=30:d=6', '-pix_fmt', 'yuv420p', clip])
        film = self.load(size=[270, 480], boards=[{'act': 'press', 'word': 'Go.', 'world': 'ink'}, {'act': 'press', 'word': 'In.', 'world': {'clip': 'white.mp4', 'from': 1}}, {'act': 'sign', 'word': 'Name', 'world': 'ink'}])
        name = next(n for n, w in film['worlds'].items() if 'clip' in w)
        page = gestures.build(film, self.folder / 'page')
        clips = json.loads((page.parent / 'clips.js').read_text().split('=', 1)[1].rstrip(';\n'))
        self.assertAlmostEqual(len(clips[name]), 30 * gestures.seconds_seen(film, name), delta=2)
        world = json.loads(page.read_text().split('window.GESTURE_FILM = ', 1)[1].split(';</script>', 1)[0])['worlds'][name]
        self.assertEqual((world['type'], world['shade'] < 0), ('#14151c', True))
        self.assertNotIn('auto', world)

    def test_the_engine_menu_offers_the_kit(self):
        entry = next(e for e in json.loads((KIT.parent / 'engines/engines.json').read_text())['engines'] if e['id'] == 'word-gestures')
        self.assertEqual(entry['build']['tool'], 'gestures')
        run = subprocess.run([sys.executable, str(KIT.parent / 'engines/menu.py'), 'pick', 'words acted out by phone controls: press, swipe, toggle', '--format', '9:16'], capture_output=True, text=True, check=True)
        self.assertIn('[word-gestures]', run.stdout)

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
