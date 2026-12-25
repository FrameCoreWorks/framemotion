"""kit/check_external.py: frames from a program that is not a page must repeat and not be blank."""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

KIT = Path(__file__).resolve().parents[1] / 'plugins/framemotion' / 'skills/framemotion/assets/engines/kit/check_external.py'
spec = importlib.util.spec_from_file_location('check_external', KIT)
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)

# A tiny renderer: writes a PNG per frame with the standard library only. KIND says how it misbehaves.
RENDERER = '''
import struct, sys, zlib
kind, frames, out = sys.argv[1:]
def png(path, rows, w=8, h=8, mode=2):
    chunk = lambda n, d: struct.pack('>I', len(d)) + n + d + struct.pack('>I', zlib.crc32(n + d))
    raw = b''.join(b'\\0' + bytes(r) for r in rows)
    open(path, 'wb').write(b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, mode, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))
if kind == 'crash': sys.exit('no such lamp')
for n, f in enumerate(map(int, frames.split(','))):
    if kind == 'missing' and f == 5: continue
    if kind == 'duplicate': png(f'{out}/other-{f}.png', [[0]*24]*8)
    if kind in ('alpha', 'hidden', 'red', 'silhouette', 'shape', 'resize'):
        w = 16 if (kind == 'shape' and n == 2) or (kind == 'resize' and f == 5) else 8
        row = []
        for x in range(w):
            a = {'alpha': n, 'hidden': 0, 'silhouette': 255 if x else 0}.get(kind, 255)
            row.extend([{'hidden': n, 'silhouette': 0}.get(kind, 255), 0, 0, a])
        png(f'{out}/shot-{f}.png', [row]*(64//w), w, 64//w, 6)
        continue
    v = {'state': n, 'flat': 0}.get(kind, f)
    png(f'{out}/shot-{f:05d}.png', [[(40 + v + (0 if kind == 'flat' else x * 3)) % 256 for x in range(24)] for _ in range(8)])
'''


@unittest.skipUnless(shutil.which('ffmpeg'), 'FFmpeg is not installed')
class CheckExternal(unittest.TestCase):
    def run_kind(self, kind, *extra):
        with tempfile.TemporaryDirectory() as folder:
            script = Path(folder) / 'draw it.py'
            script.write_text(RENDERER)
            out, err = io.StringIO(), io.StringIO()
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
                try:
                    code = check.main(['--cmd', f'"{sys.executable}" "{script}" {kind} {{frames}} {{out}}', '--frames', '0,5,9', *extra])
                except SystemExit as stop:
                    code = stop.code
            return code, out.getvalue(), err.getvalue()

    def test_good_frames_pass(self):
        code, out, _ = self.run_kind('good')
        self.assertEqual(code, 0)
        self.assertTrue(all(f['deterministic'] and not f['flat'] for f in json.loads(out)['frames']))

    def test_state_between_frames_is_found(self):
        code, out, err = self.run_kind('state')
        self.assertEqual(code, 3)
        self.assertEqual([f['max_difference'] for f in json.loads(out)['frames']], [2, 0, 2])
        self.assertIn('order', err)
        self.assertEqual(self.run_kind('state', '--tolerance', '2')[0], 0)

    def test_colour_and_coverage(self):
        self.assertEqual(self.run_kind('red')[0], 4)
        self.assertEqual(self.run_kind('silhouette')[0], 0)
        self.assertEqual(self.run_kind('hidden')[0], 4)
        for kind in ('alpha', 'shape', 'resize'):
            self.assertEqual(self.run_kind(kind, '--allow-flat', '--tolerance', '255')[0], 3, kind)
        self.assertEqual(self.run_kind('duplicate')[0], 2)

    def test_flat_missing_and_failing(self):
        self.assertEqual(self.run_kind('flat')[0], 4)
        self.assertEqual(self.run_kind('flat', '--allow-flat')[0], 0)
        code, _, err = self.run_kind('missing')
        self.assertEqual(code, 2)
        self.assertIn('[5]', err)
        code, _, err = self.run_kind('crash')
        self.assertEqual(code, 2)
        self.assertIn('no such lamp', err)


if __name__ == '__main__':
    unittest.main()
