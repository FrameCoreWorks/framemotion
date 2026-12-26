"""Blender scene tools: physics is right and repeatable, the render plan adds up, surfaces build where bpy exists."""
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

import numpy as np

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
TOOLS = ROOT / 'skills/framemotion/assets/blender-scene'


def load(name):
    spec = importlib.util.spec_from_file_location(name, TOOLS / f'{name}.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


physics, render_plan = load('physics'), load('render_plan')


class PhysicsTest(unittest.TestCase):
    def test_a_fall_keeps_real_time_and_ends_on_the_ground(self):
        self.assertAlmostEqual(physics.hits(0.2)[0][0], (2 * 0.2 / 9.81) ** 0.5)
        self.assertEqual(physics.fall(-1, 1.2, 0.5), 1.2)
        for when, _ in physics.hits(1.2, 0.5):
            self.assertAlmostEqual(physics.fall(when, 1.2, 0.5), 0, places=6)
        self.assertTrue(all(physics.fall(t / 100, 1.2, 0.5) >= 0 for t in range(1000)))
        self.assertEqual(physics.fall(60, 1.2, 0.5), 0)
        self.assertEqual(physics.fall(0.77, 1.2, 0.5), physics.fall(0.77, 1.2, 0.5))

    def test_swings_of_any_length_come_to_rest_without_a_jump(self):
        for reach in (0.08, 0.3, 1.0, 3.0):
            with self.subTest(reach):
                path = [physics.swing(t / 60, 0.4, reach) for t in range(60 * 60)]
                self.assertEqual(path[0], 0.4)
                self.assertEqual(path[-1], 0)
                stop = next(i for i, x in enumerate(path) if x == 0 and not any(path[i:]))
                self.assertLess(abs(path[stop - 1]), 0.002)      # upstream froze a 1 m swing at 0.046 rad
        self.assertEqual(physics.rattle(60, 0.2, 1.0), 0)

    def test_impossible_numbers_stop_with_a_message(self):
        for call in (lambda: physics.fall(1, 1, 1), lambda: physics.fall(1, -1), lambda: physics.swing(1, 0.4, 0), lambda: physics.swing(1, 0.4, 1, 0)):
            with self.assertRaises(ValueError):
                call()


class RenderPlanTest(unittest.TestCase):
    def test_grain_is_seen_and_a_soft_shift_is_not(self):
        rng = np.random.default_rng(1)
        flat = np.full((144, 192, 3), 0.5)
        noisy = flat + rng.normal(0, 0.06, (144, 192, 1))
        self.assertGreater(render_plan.grain(noisy, flat), render_plan.LIMIT)
        self.assertLess(render_plan.grain(flat + np.linspace(0, 0.05, 192)[None, :, None], flat), 0.5)

    def test_only_noisy_stretches_get_the_careful_drawing(self):
        self.assertEqual(render_plan.stretches({15: 1, 50: 9, 88: 1}, 3, 1, 100), [[16, 87]])
        self.assertEqual(render_plan.stretches({15: 9, 50: 9, 88: 1}, 3, 1, 100), [[1, 87]])
        self.assertEqual(render_plan.stretches({15: 1, 50: 1, 88: 9}, 3, 1, 100), [[51, 100]])
        self.assertEqual(render_plan.stretches({15: 9, 50: 1, 88: 9}, 3, 1, 100), [[1, 49], [51, 100]])
        p = render_plan.summary([(2, 6), (2, 6), (2, 6)], {15: 1, 50: 1, 88: 9}, 3, 1, 100, 16, 48)
        self.assertEqual(p['minutes'], round((50 * 6 + 50 * 2) / 60, 1))
        self.assertEqual(p['minutes_all_careful'], 10)


class PackageTest(unittest.TestCase):
    def test_offline_and_linked(self):
        for script in TOOLS.glob('*.py'):
            self.assertNotRegex(script.read_text(), r'(?m)^\s*(import|from) (urllib|requests|http|socket)\b', script.name)
        self.assertIn('Seif Hashish', (TOOLS / 'LICENSE').read_text())
        shop = TOOLS.parents[1] / 'references/workshop'
        self.assertIn('blender-realism.md', (shop / '3d.md').read_text())
        self.assertIn('assets/blender-scene/README.md', (shop / '3d.md').read_text())

    def test_every_surface_in_the_readme_exists(self):
        names = set(re.findall(r'^def (\w+)\(name', (TOOLS / 'surfaces.py').read_text(), re.M))
        board = re.search(r'NAMES = \[(.*?)\]', (TOOLS / 'material_board.py').read_text()).group(1)
        self.assertEqual(names, set(re.findall(r"'(\w+)'", board)))

    def test_the_board_builds_and_is_measured_with_bpy_when_available(self):
        if importlib.util.find_spec('bpy') is None:
            self.skipTest('bpy is not installed here (Blender route NOT_RUN in this environment)')
        with tempfile.TemporaryDirectory() as tmp:
            code = (f"import sys; sys.path.insert(0, {str(TOOLS)!r}); import material_board as b, render_plan as r, json; b.build(96, 72, 4);"
                    f"json.dump(r.plan((1, 72), 1, 4), open({tmp + '/plan.json'!r}, 'w'))")
            subprocess.run([sys.executable, '-c', code], check=True, capture_output=True)
            self.assertEqual(len(json.loads(Path(tmp, 'plan.json').read_text())['grain']), 3)


if __name__ == '__main__':
    unittest.main()
