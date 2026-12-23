"""The layered Blender template keeps one function per layer behind switches, sends nothing out, and is linked from the method."""
import ast
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
SKILL = ROOT / 'skills/framemotion'
SCRIPT = SKILL / 'assets/blender-layers/layered_scene.py'
METHOD = SKILL / 'references/workshop/blender-photoreal-layers.md'


class BlenderLayersTest(unittest.TestCase):
    def setUp(self):
        self.source = SCRIPT.read_text(encoding='utf-8')
        self.tree = ast.parse(self.source)

    def test_one_function_per_layer_and_a_switch_for_each(self):
        funcs = {n.name for n in self.tree.body if isinstance(n, ast.FunctionDef)}
        layers = sorted(int(m) for m in re.findall(r'^def layer(\d+)_', self.source, re.M))
        self.assertEqual(layers, list(range(1, 11)))
        build = re.search(r'BUILD = \{(.*?)\}', self.source, re.S).group(1)
        for n in layers:
            name = next(f for f in funcs if f.startswith(f'layer{n}_'))
            self.assertIn(f'{n}: {name}', build)
        for flag in ('--upto', '--off', '--seed', '--still', '--no-render'):
            self.assertIn(f"'{flag}'", self.source)

    def test_deterministic_and_offline(self):
        imported = {a.name.split('.')[0] for n in ast.walk(self.tree) if isinstance(n, ast.Import) for a in n.names}
        imported |= {n.module.split('.')[0] for n in ast.walk(self.tree) if isinstance(n, ast.ImportFrom) and n.module}
        self.assertEqual(imported - {'argparse', 'json', 'math', 'os', 'random', 'sys', 'bpy', 'bmesh', 'bpy_extras'}, set())
        self.assertNotIn('random.random(', self.source)          # only the seeded generator
        self.assertIn('random.Random(args.seed)', self.source)
        self.assertNotRegex(self.source, r'\b(time\.time|datetime\.now)\b')

    def test_method_lists_the_film_steps_and_the_added_ones(self):
        text = METHOD.read_text(encoding='utf-8')
        for step in ('1 Model and composition', '2 Camera and motion', '3 Base colour', '4 Texture and wear',
                     '5 Shading', '6 Light', '7 Atmosphere', '8 Weather and effects', '9 Lens',
                     '10 Post and grade', '11 Sound', '12 Frame and file QC'):
            self.assertIn(f'## {step}', text)
        self.assertEqual(text.count('**Pass when.**'), 11)
        for needle in ('every 0.5 s', '14%', '35%', '90 px', 'NOT_RUN'):
            self.assertIn(needle, text)
        for page in ('3d.md', 'README.md'):
            self.assertIn('blender-photoreal-layers.md', (SKILL / 'references/workshop' / page).read_text(encoding='utf-8'))

    def test_builds_with_bpy_when_available(self):
        try:
            import bpy  # noqa: F401
        except ImportError:
            self.skipTest('bpy is not installed here (Blender route NOT_RUN in this environment)')
        import runpy
        import sys
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            sys.argv = ['layered_scene.py', '--', '--upto', '10', '--no-render', '--out', f'{tmp}/t_']
            runpy.run_path(str(SCRIPT), run_name='__main__')
            self.assertTrue(Path(f'{tmp}/t_L10.json').exists())


if __name__ == '__main__':
    unittest.main()
