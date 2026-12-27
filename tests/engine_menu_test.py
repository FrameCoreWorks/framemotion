"""The welcome menu comes from the registry: ten plain-language groups, every engine in exactly one."""
import json
from pathlib import Path
import re
import shlex
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
ENGINES = ROOT / 'skills/framemotion/assets/engines'
REGISTRY = json.loads((ENGINES / 'engines.json').read_text())
GOOD_FOR = {'logo', 'title', 'app', 'product', 'data', 'explainer', 'story', 'effect', 'transition', 'background'}
INPUTS = {'none', 'text', 'image', 'screenshots', 'logo', 'clip', 'data'}
JARGON = re.compile(r'three\.js|webgl|shader|lemo|kaventro|pixi|p5|svg|canvas|risograph|ukiyo|isometric|css', re.I)


def menu(*args):
    out = subprocess.run([sys.executable, str(ENGINES / 'menu.py'), *args, '--json'], capture_output=True, text=True,
                         check=True).stdout
    return json.loads(out)


class EngineMenuTest(unittest.TestCase):
    def test_help_prints_the_usage(self):
        for flag in ('--help', '-h'):
            run = subprocess.run([sys.executable, str(ENGINES / 'menu.py'), flag], capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stderr)
            self.assertIn('menu.py pick', run.stdout)

    def test_groups_are_plain_and_filled(self):
        groups = REGISTRY['groups']
        self.assertEqual(len(groups), 10)
        ids = [g['id'] for g in groups]
        self.assertEqual(len(ids), len(set(ids)))
        for g in groups:
            with self.subTest(g['id']):
                self.assertTrue(g['title'] and g['about'].endswith('.'))
                self.assertNotRegex(g['title'] + ' ' + g['about'], JARGON)
                self.assertTrue(any(e['group'] == g['id'] for e in REGISTRY['engines']), 'empty group')

    def test_every_engine_has_menu_fields(self):
        groups = {g['id'] for g in REGISTRY['groups']}
        for e in REGISTRY['engines']:
            with self.subTest(e['id']):
                self.assertIn(e['group'], groups)
                self.assertTrue(e['about'].endswith('.') and len(e['about']) <= 140)
                self.assertNotRegex(e['about'], JARGON)
                self.assertTrue(e['good_for'] and set(e['good_for']) <= GOOD_FOR, e['good_for'])
                self.assertTrue(e['inputs'] and set(e['inputs']) <= INPUTS, e['inputs'])

    def test_menu_equals_registry(self):
        full = menu()
        self.assertEqual([g['id'] for g in full], [g['id'] for g in REGISTRY['groups']])
        listed = [e['id'] for g in full for e in g['engines']] + [w['id'] for g in full for e in g['engines'] for w in e['ways']]
        self.assertEqual(sorted(listed), sorted(e['id'] for e in REGISTRY['engines']))
        self.assertEqual(len(listed), len(set(listed)), 'an engine sits in two groups')
        self.assertEqual(menu('2'), menu(full[1]['id']))

    def test_ways_belong_to_an_engine_of_the_same_group(self):
        by_id = {e['id']: e for e in REGISTRY['engines']}
        for e in REGISTRY['engines']:
            if 'method_of' in e:
                with self.subTest(e['id']):
                    parent = by_id[e['method_of']]
                    self.assertNotIn('method_of', parent, 'a way of a way')
                    self.assertEqual(e['group'], parent['group'])
                    self.assertTrue(e['about'].startswith('A second way: '))

    def test_pick_names_an_engine_that_serves_the_task(self):
        """Forty-six tasks in plain English; at most one miss in each list, and three really different proposals."""
        cases = json.loads(Path(__file__).with_name('engine_pick_cases.json').read_text())
        ids = {e['id'] for e in REGISTRY['engines']}
        for part in ('cases', 'held_out'):
            missed = []
            for c in cases[part]:
                self.assertLessEqual(set(c['any']), ids, c['task'])
                extra = [x for k in ('format', 'have') if k in c for x in (f'--{k}', c[k])]
                got = [e['id'] for e in menu('pick', c['task'], *extra)['engines']]
                if not set(got) & set(c['any']):
                    missed.append((c['task'], got))
            self.assertLessEqual(len(missed), 1, missed)

    def test_pick_gives_settings_and_a_ready_command(self):
        out = menu('pick', 'bar chart of quarterly sales', '--format', '9:16', '--seconds', '6', '--have', 'data')
        self.assertEqual(len(out['engines']), 3)
        self.assertIn('own-engine.md', out['otherwise'])
        by_id = {e['id']: e for e in REGISTRY['engines']}
        for e in out['engines']:
            with self.subTest(e['id']):
                self.assertTrue(e['why'] and e['settings'])
                self.assertIn(f"--engine {e['id']}", e['command'])
                self.assertIn('"length": 6', e['command'])
                self.assertEqual('"width": 1080, "height": 1920' in e['command'], by_id[e['id']]['size'] != {'width': 1080, 'height': 1920})

    def test_pick_ranks_the_subject_without_the_delivery_details(self):
        for plain, brief in (
                ('app demo', 'It’s an 8-second app demo 9:16 at 60 fps 1080×1920'),
                ('speaker name', "speaker's name 8.5 seconds 16:9"),
                ('data chart of returns', 'Data chart of 100 returns, 5 s'),
                ('company logo', 'company logo at 24 frames per second'),
                ('donut chart', 'donut chart at 29.97 frames per second'),
                ('company logo', 'company logo 24 frame/s'),
                ('app demo', 'app demo 60 frames/s'),
                ('company logo', 'Animate the company logo')):
            with self.subTest(brief):
                picked = menu('pick', brief)
                self.assertEqual(picked['task'], brief)
                self.assertTrue(picked['engines'])
                self.assertEqual(picked['engines'], menu('pick', plain)['engines'])
        beat = '8.5 seconds at 60 fps, 9:16'
        self.assertEqual(menu('pick', beat)['engines'], [])
        scene = menu('cast', beat)['plan']['scenes'][0]
        self.assertEqual(scene['beat'], beat)
        self.assertIsNone(scene['engine'])
        # Even when none of the subject words match, the verb alone should not pick the Animate starter.
        self.assertEqual(menu('pick', 'Animate the company emblem')['engines'], menu('pick', 'company emblem')['engines'])

    def test_pick_keeps_style_terms_and_engine_names(self):
        for label, hit in (('1960s spy titles', '1960'), ('2.5D city', '5d'), ('8-bit', '8'),
                           ('128 BPM', '128'), ('PS1', 'ps1'), ('Animate starter', 'animate')):
            with self.subTest(label):
                self.assertIn(hit, menu('pick', label)['engines'][0]['why'])

    def test_resolved_menu_matches_the_runner(self):
        import runpy
        settings = runpy.run_path(str(ENGINES / 'menu.py'))['settings']
        script = "import {registry} from './kit/render-engine.mjs'; console.log(JSON.stringify(registry().engines.map(e => e.params)))"
        rows = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script], cwd=ENGINES))
        self.assertEqual(len(rows), len(REGISTRY['engines']))
        for entry, params in zip(REGISTRY['engines'], rows):
            for spec in params.values():
                spec.pop('shared', None)
            self.assertEqual(settings(entry), params, entry['id'])
        for proposal in menu('pick', 'short title', '--seconds', '0.8')['engines']:
            self.assertNotIn('--frames', proposal['command'])

    def test_show_lists_settings_words_and_values(self):
        def show(engine):
            return subprocess.run([sys.executable, str(ENGINES / 'menu.py'), 'show', engine], capture_output=True, text=True, check=True).stdout
        self.assertIn('"DONE."', show('launch-shapes'))
        self.assertIn('"label": "Monthly listeners"', show('reels-graph'))
        for e in REGISTRY['engines']:
            self.assertIn('width, height', show(e['id']))

    def test_skill_uses_the_menu(self):
        skill = (ROOT / 'skills/framemotion/SKILL.md').read_text()
        self.assertIn('references/engine-routing.md', skill)
        self.assertIn('menu.py pick', skill)
        self.assertIn('references/own-engine.md', skill)
        self.assertTrue((ROOT / 'skills/framemotion/references/own-engine.md').is_file())
        self.assertIn('assets/engines/menu.py', (ROOT / 'skills/framemotion/references/engine-routing.md').read_text())

    def test_first_pick_command_works_without_a_format_or_assets(self):
        for guide in ('SKILL.md', 'references/engine-routing.md'):
            with self.subTest(guide=guide):
                skill = (ROOT / 'skills/framemotion' / guide).read_text()
                example = re.search(r'`python3 assets/engines/menu.py (pick [^`]+)`', skill)
                self.assertIsNotNone(example)
                args = shlex.split(example[1])
                args[1] = 'explain compound interest with a whiteboard drawing'
                picked = menu(*args)
                self.assertTrue(picked['engines'])
                self.assertEqual(picked, menu('pick', args[1]))
                self.assertTrue(all(e['layout'] == 'own' for e in picked['engines']))

    def test_cast_preserves_an_exact_film_rate(self):
        for value, wanted in (('30', 30), ('60/2', 30), ('60000/2002', '30000/1001')):
            self.assertEqual(menu('cast', 'song lyrics', '--fps', value)['plan']['fps'], wanted)
        for bad in ('30/0', '0', '1/2', '121', '29.97', 'nan'):
            result = subprocess.run([sys.executable, str(ENGINES / 'menu.py'), 'cast', 'song lyrics', '--fps', bad], capture_output=True)
            self.assertEqual(result.returncode, 2, bad)

    def test_cast_only_recolours_on_request(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'draft.json'
            args = ('cast', 'donut chart', 'large kinetic text', '--looks', '2', '--out', str(path))
            plan = menu(*args)['plan']
            self.assertEqual(plan, json.loads(path.read_text()))
            self.assertNotIn('look', plan)
            self.assertEqual(plan['blur'], 8)
            shared = menu(*args, '--look', '#000000,#eeeeee,#ff0011,#2277bb')['plan']
            self.assertEqual(shared, json.loads(path.read_text()))
            self.assertEqual(shared.pop('look'), {'ground': '#000000', 'ink': '#eeeeee', 'accent': '#ff0011', 'second': '#2277bb'})
            self.assertEqual(plan, shared)
            original = path.read_bytes()
            for missing in ('', ',,,', '#000000,,#ff0011,#2277bb', '#000000,#eeeeee,#ff0011,'):
                invalid = subprocess.run([sys.executable, str(ENGINES / 'menu.py'), *args, '--look', missing],
                                         text=True, capture_output=True)
                self.assertEqual(invalid.returncode, 2, missing)
                self.assertIn('--look', invalid.stderr)
                self.assertEqual(path.read_bytes(), original)

    def test_cast_chooses_the_frame_rate_and_says_why(self):
        for beats, wanted in ((('ink spreads in water',), 30), (('a finger swipes the card',), 60), (('a hand-drawn map',), 30),
                              (('song lyrics', '--footage', '25:40'), 25), (('song lyrics', '--footage', '25', '--motion', 'fast'), 50),
                              (('song lyrics', '--footage', '30000/1001'), '30000/1001'), (('song lyrics', '--footage', '25', '--fps', '30'), 30)):
            got = menu('cast', *beats)
            self.assertEqual(got['plan']['fps'], wanted, beats)
            self.assertIn(got['plan']['fps_why'], got['frame_rate']['sentence'])
        self.assertTrue(got['frame_rate']['warnings'])   # 25 in a film at 30, on the user's own word

    def test_cast_rejects_the_same_misspelled_inputs_as_pick(self):
        task = 'transition between two photos'
        self.assertEqual(menu('cast', task, '--have', 'image')['cast'][0]['engine'], 'gl-transition')
        for action in ('pick', 'cast'):
            run = subprocess.run([sys.executable, str(ENGINES / 'menu.py'), action, task, '--have', 'images'],
                                 text=True, capture_output=True)
            self.assertEqual(run.returncode, 2)
            self.assertIn('--have', run.stderr)
            self.assertIn('image,', run.stderr)

    def test_the_next_commands_run_from_the_folder_that_asked(self):
        import shlex
        import tempfile
        menu_path = [sys.executable, str(ENGINES / 'menu.py')]
        with tempfile.TemporaryDirectory(prefix='Film project ') as folder:
            for cwd in (ENGINES.parents[1], ENGINES, Path(folder)):
                pick = subprocess.check_output([*menu_path, 'pick', 'donut chart', '--json'], cwd=cwd, text=True)
                engines = json.loads(pick)['engines']
                self.assertTrue(engines)
                for e in engines:
                    node, script, *args = shlex.split(e['command'])
                    self.assertEqual(node, 'node')
                    self.assertEqual((cwd / script).resolve(), (ENGINES / 'kit/render-engine.mjs').resolve())
                    self.assertEqual(args[args.index('--out') + 1], 'frames')
                plan = "Sam's chart.json" if cwd == Path(folder) else str(Path(folder) / "Sam's chart.json")
                cast = subprocess.check_output([*menu_path, 'cast', 'donut chart', '--out', plan], cwd=cwd, text=True)
                command = cast.split('cuts first: node ', 1)[1].splitlines()[0]
                script, *args = shlex.split(command)
                self.assertEqual((cwd / script).resolve(), (ENGINES / 'kit/compose.mjs').resolve())
                self.assertEqual(args, [plan, '--sheet', 'seams.png'])

    def test_cast_explains_open_beats_before_suggesting_a_cut_sheet(self):
        import shlex
        import tempfile
        beats = ('confetti burst', 'anatomy headphones', 'qxzplm')
        rows = menu('cast', *beats, '--looks', '1')['cast']
        self.assertTrue(rows[0]['engine'])
        self.assertIsNone(rows[1]['engine'])
        self.assertIn('--looks', rows[1]['notes'][0])
        self.assertIsNone(rows[2]['engine'])
        self.assertNotIn('--looks', rows[2]['notes'][0])
        self.assertIn('menu.py pick', rows[2]['notes'][0])
        self.assertIn('own-engine.md', rows[2]['notes'][0])
        with tempfile.TemporaryDirectory() as folder:
            path = str(Path(folder) / 'My film.json')
            args = [sys.executable, str(ENGINES / 'menu.py'), 'cast', '--out', path]
            draft = subprocess.check_output([*args, *beats, '--looks', '1'], cwd=ENGINES, text=True)
            self.assertIn('Open scenes: 2, 3', draft)
            self.assertIn('remove "engine" and "params"', draft)
            self.assertNotIn('node kit/compose.mjs', draft)
            ready = subprocess.check_output([*args, *beats[:2], '--looks', '2'], cwd=ENGINES, text=True)
            command = ready.split('node kit/compose.mjs ', 1)[1].splitlines()[0]
            self.assertEqual(shlex.split(command), [path, '--sheet', 'seams.png'])

    def test_cast_gives_one_film_not_a_showreel(self):
        beats = ('ink spreads in water', 'bar chart of cups per day', 'route on a city map', 'big words title')
        got = menu('cast', *beats, '--format', '9:16', '--seconds', '3,2,3,2', '--look', '#ffffff,#101010,#e4482b')
        self.assertEqual([r['beat'] for r in got['cast']], list(beats))
        self.assertLessEqual(len({r['medium'] for r in got['cast'] if r['medium']}), 3)
        self.assertEqual([s['duration'] for s in got['plan']['scenes']], [3, 2, 3, 2])
        self.assertEqual(got['plan']['look'], {'ground': '#ffffff', 'ink': '#101010', 'accent': '#e4482b'})
        ids = {e['id'] for e in REGISTRY['engines']}
        self.assertTrue(all(s['engine'] in ids for s in got['plan']['scenes']))
        one = menu('cast', *beats, '--looks', '1')
        self.assertEqual(len({r['medium'] for r in one['cast'] if r['medium']}), 1)
        self.assertFalse(any(r['medium_changes'] for r in one['cast']))
        bad = subprocess.run([sys.executable, str(ENGINES / 'menu.py'), 'cast', 'a title', '--look', 'red'], capture_output=True, text=True)
        self.assertEqual(bad.returncode, 2)


if __name__ == '__main__':
    unittest.main()
