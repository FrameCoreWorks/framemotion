"""Check the shared discovery contract and probe the motion route offline."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

PLUGIN = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
sys.path.insert(0, str(PLUGIN / 'skills/framemotion/assets/earshot/scripts'))
import contract


class Discovery(unittest.TestCase):
    def test_declarations_and_probe_without_external_tools(self):
        doc = json.loads((PLUGIN / 'capabilities.json').read_text())
        self.assertEqual(contract.validate(doc, 'capabilities'), [])
        caps = {row['id']: row for row in doc['capabilities']}
        for row in caps.values():
            command, script, *_ = row['readiness_command'].split()
            self.assertEqual(command, 'python3')
            self.assertTrue((PLUGIN / script).is_file())
        script = caps['framemotion']['readiness_command'].split()[1:]
        with tempfile.TemporaryDirectory() as folder:
            result = subprocess.run([sys.executable, '-B', '-S', *script], cwd=PLUGIN,
                                    env={**os.environ, 'PATH': folder, 'HOME': folder},
                                    text=True, capture_output=True, check=True, timeout=10)
            info = json.loads(result.stdout)
            self.assertEqual(info['plugin_version'], doc['plugin']['version'])
            self.assertIsNone(info['ffmpeg'])
            self.assertIsNone(info['node'])
            self.assertEqual(info['render_check'], 'NOT_RUN')
            self.assertEqual(list(Path(folder).iterdir()), [])


if __name__ == '__main__':
    unittest.main()
