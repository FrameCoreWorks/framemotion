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


def words(act, line):
    """A list every act can use: two more words, three lines, or parts of its own line."""
    return {'tap': ['a', 'b'], 'calendar': ['a', 'b'], 'sing': line.split()[:2] if ' ' in line else [line[:1], line[1:]]}.get(act, ['a', 'b', 'c'])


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
        drawn = re.findall(r'^    (\w+)\(c\) \{', '\n'.join([body, *(f.read_text() for f in sorted((KIT / 'acts').glob('*.js')))]), re.M)
        self.assertEqual(sorted(drawn), sorted(gestures.ACTS))   # each once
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

    def test_a_plain_film_keeps_one_ground(self):
        for plain, ground in ((True, '#ffffff'), ('#f4efe6', '#f4efe6')):
            film = self.load(plain=plain, boards=[{'act': 'press', 'word': 'Go'}, {'act': 'like', 'word': 'Nice'}, {'act': 'sign', 'word': 'N'}])
            for b in film['boards']:
                self.assertEqual({t.lower() for t in film['worlds'][b['world']]['tones']}, {ground})
            self.assertEqual(gestures.warnings(film), [])

    def test_boards_touch_on_the_beat_and_never_open_on_their_own_world(self):
        for bpm in (96, 118, 132):
            film = self.load(bpm=bpm, look=['#e30613', '#ffffff'], boards=[{'act': a, 'word': 'Letters' if a in ('build', 'flap', 'domino') else 'A much longer line 7', 'to': 'After', 'list': words(a, 'A much longer line 7')} for a in gestures.ACTS if a != 'sign'])
            rows = gestures.times(film)
            for r in rows:
                for name, at in r['hit'].items():
                    self.assertAlmostEqual(at * bpm / 30, round(at * bpm / 30), places=6)   # on a beat, or halfway between two
                    self.assertLess(at, r['end'], (r['act'], name))
            for a, b in zip(rows, rows[1:]):
                self.assertNotEqual(a['then'] or a['world'], b['world'])

    def test_long_text_never_waits_on_an_empty_picture(self):
        long = {'word': 'Fresh', 'sub': 'roasted this morning, five minutes from you'}
        for act, spec in gestures.ACTS.items():
            for hit in spec.get('arrives', ()):
                film = self.load(boards=[{'act': act, **long, 'to': 'After', 'list': words(act, long['word'])}, {'act': 'sign', 'word': 'N'}])
                row = gestures.times(film)[0]
                self.assertAlmostEqual(row['hit'][hit], spec['hits'][hit] * 60 / film['bpm'], msg=act)
                self.assertGreater(film['boards'][0]['extra'], 0, act)

    def test_colours_make_readable_type(self):
        for colour in ('#ffffff', '#000000', '#e30613', '#ffd400', '#1746d1', '#808080', '#00a676'):
            tones, ink = gestures.from_colour(colour)
            self.assertEqual(len(tones), 4)
            self.assertGreaterEqual(min(gestures.contrast(ink, t) for t in tones), 1.9, colour)

    def test_the_light_never_drowns_in_the_ground(self):
        for look in (None, ['pink', 'tomato'], ['#e30613', '#ffffff'], ['#1746d1', '#ffd400'], ['#808080', '#00a676']):
            film = self.load(boards=[{'act': 'press', 'word': w} for w in ('One.', 'Two.', 'Three.', 'Four.')], **({'look': look} if look else {}))
            for b in film['boards']:
                ground = film['worlds'][b['world']]
                self.assertGreaterEqual(min(gestures.apart(b['accent'], t) for t in ground['tones']), 100, (look, b))
                self.assertGreaterEqual(gestures.contrast(b['accent'], ground['type']), 2.5, (look, b))

    def test_a_short_film_keeps_a_lively_light(self):
        film = self.load(boards=[{'act': 'stamp', 'word': 'One.'}, {'act': 'chat', 'word': 'Two?', 'to': 'Yes!'}])
        for b in film['boards']:
            r, g, blue = (int(b['accent'][i:i + 2], 16) for i in (1, 3, 5))
            self.assertGreaterEqual(max(r, g, blue), 200, b)

    def test_the_frame_rate_is_the_films(self):
        self.assertEqual(self.load()['fps'], 60)
        self.assertEqual([self.load(fps=f)['fps'] for f in (25, 48)], [25, 48])
        with self.assertRaisesRegex(gestures.FilmError, 'fps'):
            self.load(fps=12)

    def test_render_parts_cover_the_same_half_frame_tail_as_the_page(self):
        film = self.load(fps=25, boards=[{'act': 'press', 'word': 'Łódź'}])
        for jobs in (3, 64):
            with mock.patch.object(gestures, 'capture') as capture, mock.patch.object(gestures, 'run'), mock.patch.object(gestures.shutil, 'copyfile'):
                gestures.render(film, self.folder / 'test.mp4', 180, jobs, 1, True)
            parts = sorted((c.args[4], c.args[5]) for c in capture.call_args_list)
            step = 21 if jobs == 3 else 1
            self.assertEqual(parts, [(i / 25, step / 25) for i in range(0, 63, step)])

    def test_export_parts_start_on_a_frame_instead_of_rounded_seconds(self):
        with mock.patch.object(gestures, 'run') as run:
            gestures.capture('index.html', 'film.mp4', self.load(), 180, 110 / 60, 115 / 60, 1)
        args = run.call_args.args[0]
        self.assertIn('first=110', args[args.index('--query') + 1].split('&'))
        self.assertEqual(args[args.index('--frames') + 1], 115)

    def test_capture_leaves_the_first_draw_to_the_export_clock(self):
        with mock.patch.object(gestures, 'run') as run:
            gestures.capture('index.html', 'film.mp4', self.load(), 180, 0, 1, 1)
        args = run.call_args.args[0]
        self.assertIn('export=1', args[args.index('--query') + 1].split('&'))

    def test_a_sheet_always_has_a_frame_inside_the_film(self):
        self.assertEqual(gestures.sample_times(2.5, 12, None), [1.25])
        self.assertEqual(gestures.sample_times(2.5, 1, None), [0.5, 1.5])
        self.assertEqual(gestures.sample_times(2.5, 1, '2.5,0,1'), [2.5, 0, 1])
        for every in (0, -1, 1e-50, float('nan'), float('inf')):
            with self.assertRaisesRegex(gestures.FilmError, '--every'):
                gestures.sample_times(2.5, every, None)
        for at in ('0,wrong', '0,nan', '', '-1', '2.6'):
            with self.assertRaisesRegex(gestures.FilmError, '--at'):
                gestures.sample_times(2.5, 1, at)

    def test_blur_counts_whole_samples(self):
        for blur in (-1, 0, 1.5, True, 'three'):
            with self.subTest(blur=blur), self.assertRaisesRegex(gestures.FilmError, 'blur'):
                self.load(blur=blur)
        self.assertEqual([self.load(**o)['blur'] for o in [{}, {'fps': 30}, {'blur': 1}]], [6, 8, 1])
        for command, count in [('frames', '0'), ('render', '-1')]:
            args = ['gestures.py', command, str(self.folder / 'film.json'), str(self.folder / 'out'), '--blur', count]
            with mock.patch.object(sys, 'argv', args), self.assertRaisesRegex(gestures.FilmError, '--blur'):
                gestures.main()

    def test_a_word_cannot_leave_the_script(self):
        film = self.load(boards=[{'act': 'say', 'word': '</script><b>'}, {'act': 'sign', 'word': 'Name'}])
        self.assertNotIn('</script><b>', gestures.build(film, self.folder / 'page').read_text())

    def test_mistakes_are_named(self):
        sign = {'act': 'sign', 'word': 'Name'}
        for boards, words in [([], 'no boards'), ([{'act': 'fly', 'word': 'Up'}], 'does not exist'), ([{'act': 'press'}], 'no word'), ([sign, {'act': 'press', 'word': 'Go'}], 'last board'),
                              ([{'act': 'pick', 'word': 'Choose', 'list': ['a']}], 'at least three'), ([{'act': 'press', 'word': 'Go', 'wrold': 'ink'}], 'unknown wrold'),
                              ([{'act': 'press', 'word': 'Go', 'world': 'ink'}, {'act': 'cut', 'word': 'Cut', 'world': 'ink'}], 'same world'),
                              ([{'act': 'press', 'word': 'Go', 'world': {'image': 'none.jpg'}}], 'picture not found'), ([{'act': 'press', 'word': 'Go', 'beats': 2}], 'at least 5 beats'),
                              ([{'act': 'count', 'word': 'Many'}], 'needs a number'), ([{'act': 'compare', 'word': 'Old'}], 'needs "to"'), ([{'act': 'check', 'word': 'In', 'list': ['a', 'b']}], 'exactly three'), ([{'act': 'tap', 'word': 'In', 'list': ['a']}], 'two'),
                              ([{'act': 'chat', 'word': 'Ready?'}], 'needs "to"'), ([{'act': 'build', 'word': 'Constructions'}], 'ten letters'),
                              ([{'act': 'scene', 'world': {'clip': 'none.mp4'}}], 'clip not found'), ([{'act': 'scene', 'world': {'engine': 'no-such'}}], 'no engine'),
                              ([{'act': 'scene', 'world': 'ink', 'at': [2, 0]}], 'place in the frame')]:
            with self.assertRaisesRegex(gestures.FilmError, words):
                self.load(boards=boards)

    def test_only_completed_self_contained_scenes_are_reused(self):
        cache = self.folder / 'cache'
        cache.mkdir()
        plan = cache / 'plan.json'
        plan.write_text('other job')
        film = self.load(boards=[{'act': 'scene', 'world': {'engine': 'torph-text', 'params': {'words': ['Łódź']}}}])
        name = film['boards'][0]['world']
        params = film['worlds'][name]['params']
        builds = []

        def draw(cmd):
            if cmd[0] == 'node':
                out = pathlib.Path(cmd[cmd.index('--out') + 1])
                builds.append(out)
                out.write_bytes(b'picture')
                if len(builds) == 1:
                    raise SystemExit('interrupted')
                self.assertEqual(pathlib.Path(cmd[cmd.index('--work') + 1]).parent, out.parent)
                self.assertEqual(json.loads(pathlib.Path(cmd[2]).read_text())['scenes'][0]['params'], params)
            else:
                self.assertEqual(pathlib.Path(cmd[cmd.index('-i') + 1]).read_bytes(), b'picture')
                (pathlib.Path(cmd[-1]).parent / '00001.jpg').write_bytes(b'frame')

        def render():
            return gestures.clip_frames(film, name, 240, cache)

        assets = self.folder / 'plugin/skills/framemotion/assets'
        (assets / 'engines/node_modules').mkdir(parents=True)
        manifest = self.folder / 'plugin/plugin.json'
        manifest.write_text('{"version":"1"}')
        with mock.patch.object(gestures, 'ASSETS', assets), mock.patch.object(gestures, 'run', draw), mock.patch.dict(gestures.os.environ, {'FRAMEMOTION_STYLES': ''}):
            with self.assertRaisesRegex(SystemExit, 'interrupted'):
                render()
            self.assertEqual(list(cache.iterdir()), [plan])
            self.assertEqual(render(), render())
            self.assertEqual(len(builds), 2)
            for engine, settings in [('art-flat-science', {'values': {'items': ['logo.png']}}),
                                     ('reels-map-route', {'values': {'template': 'maps.html'}}),
                                     ('word-gestures', {'font': 'brand.ttf'}), ('anidoodle', {'scene': 'own.json'})]:
                self.assertIsNone(gestures.scene_cache(cache, {'engine': engine, 'params': settings}, 'request'))
            trip = gestures.load(KIT / 'examples/trip.json')
            for world in trip['worlds'].values():
                if 'engine' in world:
                    self.assertIsNotNone(gestures.scene_cache(cache, world, 'request'))
            params['font_file'] = 'brand.ttf'
            render()
            render()
            self.assertEqual(len(builds), 4)
            del params['font_file']
            manifest.write_text('{"version":"2"}')
            render()
            self.assertEqual(len(builds), 5)
            gestures.os.environ['FRAMEMOTION_STYLES'] = 'styles.json'
            render()
            self.assertEqual(len(builds), 6)
        self.assertTrue(all(not out.parent.exists() for out in builds))
        self.assertEqual(plan.read_text(), 'other job')
        self.assertEqual(len(list(cache.glob('*.mp4'))), 2)

    def test_a_moving_world_is_read_from_its_own_second_and_gets_readable_type(self):
        clip = self.folder / 'white.mp4'
        gestures.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=white:s=64x64:r=30:d=6', '-pix_fmt', 'yuv420p', clip])
        film = self.load(size=[270, 480], boards=[{'act': 'press', 'word': 'Go.', 'world': 'ink'}, {'act': 'press', 'word': 'In.', 'world': {'clip': 'white.mp4', 'from': 1}}, {'act': 'sign', 'word': 'Name', 'world': 'ink'}])
        name = next(n for n, w in film['worlds'].items() if 'clip' in w)
        page = gestures.build(film, self.folder / 'page')
        clips = json.loads((page.parent / 'clips.js').read_text().split('=', 1)[1].rstrip(';\n'))
        self.assertAlmostEqual(len(clips[name]), film['fps'] * gestures.seconds_seen(film, name), delta=2)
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
        rest = [a for a in gestures.ACTS if a not in ('press', 'cut', 'sign')]   # every other act is heard, and none before its board or after it
        for some in (rest[::4], rest[1::4], rest[2::4], rest[3::4]):
            rows = gestures.times(self.load(boards=[{'act': a, 'word': 'Word 7', 'to': 'After', 'list': words(a, 'Word 7')} for a in some] + [{'act': 'sign', 'word': 'N'}]))
            for r in rows[:-1]:
                heard = []
                gesture_sound.EFFECTS[r['act']]({**r, 'last': False}, r['hit'], .5, lambda at, *_, **__: heard.append(at))
                self.assertTrue(heard, r['act'])
                self.assertTrue(all(r['start'] - 0.01 <= at <= r['end'] + 0.1 for at in heard), r['act'])
        self.assertFalse([e for e in gesture_sound.compose(film, gestures.times(film), music=False).events() if e['part'] != 'effects'])


if __name__ == '__main__':
    unittest.main()
