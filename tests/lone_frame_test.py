"""The lone frame check finds one bad picture and leaves movement, cuts and planned flashes alone."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

import numpy as np

TOOL = Path(__file__).resolve().parents[1] / 'plugins/framemotion/skills/framemotion/assets/motion-quality/lone_frame.py'


def film(path, frames, fps='30'):
    h, w = frames[0].shape
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{w}x{h}', '-r', fps, '-i', '-',
                    '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', str(path)], input=np.stack(frames).astype(np.uint8).tobytes(), check=True)


def moving(count=60):
    """A square crossing the picture, and a hard cut in the middle."""
    out = []
    for i in range(count):
        a = np.full((144, 256), 40 if i < count // 2 else 200)
        a[40:90, i * 3:i * 3 + 50] = 230 if i < count // 2 else 20
        out.append(a)
    return out


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg is not installed')
class LoneFrameTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.film = Path(self.tmp.name) / 'film.mp4'

    def run_tool(self, *args):
        r = subprocess.run([sys.executable, str(TOOL), *map(str, args), '--json'], capture_output=True, text=True)
        return r.returncode, json.loads(r.stdout) if r.stdout else r.stderr

    def test_movement_and_a_cut_pass(self):
        film(self.film, moving())
        code, report = self.run_tool(self.film)
        self.assertEqual((code, report['frames'], report['lone_frames']), (0, 60, []))

    def test_one_bad_frame_is_named_and_can_be_allowed(self):
        frames = moving()
        frames[20] = frames[20] * 0 + 90
        for rate in ('30', '60'):
            film(self.film, frames, rate)
            code, report = self.run_tool(self.film)
            self.assertEqual((code, [f['frame'] for f in report['lone_frames']]), (1, [20]), rate)
            self.assertAlmostEqual(report['lone_frames'][0]['seconds'], 20 / int(rate), places=2)
            self.assertEqual(self.run_tool(self.film, '--allow', str(20 / int(rate)))[0], 0)

    def test_a_folder_of_frames_and_unreadable_input(self):
        frames = moving(12)
        frames[4] = frames[4] * 0
        film(self.film, frames)
        folder = Path(self.tmp.name) / 'frames'
        folder.mkdir()
        subprocess.run(['ffmpeg', '-v', 'error', '-i', str(self.film), str(folder / '%d.png')], check=True)
        code, report = self.run_tool(folder)
        self.assertEqual((code, report['lone_frames'][0]['file']), (1, '5.png'))
        (folder / '6.png').write_bytes(b'half a file')
        self.assertEqual(self.run_tool(folder)[0], 2)
        self.assertEqual(self.run_tool(TOOL)[0], 2)


if __name__ == '__main__':
    unittest.main()
