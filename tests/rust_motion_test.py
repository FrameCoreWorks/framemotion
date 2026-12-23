"""The Rust Motion launcher installs nothing without --yes, remembers 'not now', and refuses a file that is not the pinned asset."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
SCRIPT = ROOT / 'skills/framemotion/assets/rust-motion/rust_motion.py'
EXAMPLE = ROOT / 'skills/framemotion/assets/rust-motion/examples/guilloche.rhai'


def load():
    spec = importlib.util.spec_from_file_location('rust_motion', SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class RustMotionTest(unittest.TestCase):
    def run_cli(self, tmp, *args, check=True):
        env = {**os.environ, 'FRAMEMOTION_HOME': str(Path(tmp) / 'fm'), 'FRAMEMOTION_SETTINGS': str(Path(tmp) / 'fm' / 'settings.json')}
        return subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True, env=env, check=check)

    def test_check_writes_nothing_and_install_needs_yes(self):
        with tempfile.TemporaryDirectory() as tmp:
            state = json.loads(self.run_cli(tmp, 'check').stdout)
            self.assertEqual(state['pinned_version'], '1.3.0')
            self.assertIsNone(state['installed'])
            self.assertFalse(state['declined'])
            self.assertFalse((Path(tmp) / 'fm').exists(), 'check writes nothing')
            run = self.run_cli(tmp, 'install', check=False)
            if state['supported']:
                self.assertEqual(run.returncode, 3, 'no download without --yes')
                self.assertIn('--yes', run.stdout)
            self.assertFalse((Path(tmp) / 'fm' / 'rust-motion').exists())

    def test_decline_is_remembered_and_reset(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.run_cli(tmp, 'decline')
            self.assertTrue(json.loads(self.run_cli(tmp, 'check').stdout)['declined'])
            self.run_cli(tmp, 'reset')
            self.assertFalse(json.loads(self.run_cli(tmp, 'check').stdout)['declined'])

    def test_pinned_table_and_hash_check(self):
        module = load()
        self.assertEqual(set(module.ASSETS), {'linux-x86_64', 'macos-aarch64', 'macos-x86_64', 'windows-x86_64'})
        for name, size, digest in module.ASSETS.values():
            self.assertRegex(digest, r'^[0-9a-f]{64}$')
            self.assertGreater(size, 5_000_000)
            self.assertIn('v1.3.0', module.BASE)
        with tempfile.TemporaryDirectory() as tmp:
            fake = Path(tmp) / 'fake.tar.gz'
            fake.write_bytes(b'not the release')
            self.assertFalse(module.check_download(fake, 'linux-x86_64'))

    def test_render_without_install_points_to_setup(self):
        with tempfile.TemporaryDirectory() as tmp:
            run = self.run_cli(tmp, 'render', str(EXAMPLE), str(Path(tmp) / 'o.mp4'), check=False)
            self.assertEqual(run.returncode, 2)
            self.assertIn('not installed', run.stderr)

    def test_example_scene_uses_only_the_cpu_calls(self):
        text = EXAMPLE.read_text()
        self.assertNotIn('.shader(', text)
        self.assertIn('props.font', text)


if __name__ == '__main__':
    unittest.main()
