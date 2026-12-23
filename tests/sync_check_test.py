"""Sync check (framemotion/assets/motion-quality/sync_check.py): cuts against audio onsets and loudness jumps."""
import contextlib
import importlib.util
import io
import json
import pathlib
import subprocess
import tempfile
import unittest

import numpy as np

PLUGIN = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion'
TOOL = PLUGIN / 'skills/framemotion/assets/motion-quality/sync_check.py'
spec = importlib.util.spec_from_file_location('sync_check', TOOL)
sync = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)

RATE = sync.RATE


def make_wav(path, seconds, hits, drone_db=-30):
    """A steady drone with decaying noise hits at the given times (peak amplitude per hit in dB)."""
    rng = np.random.default_rng(3)
    t_all = np.arange(int(seconds * RATE)) / RATE
    audio = (10 ** (drone_db / 20) * np.sqrt(2) * np.sin(2 * np.pi * 220 * t_all)).astype(np.float32)
    for start, level in hits:
        n = int(0.25 * RATE)
        envelope = np.exp(-np.arange(n) / RATE / 0.05)
        audio[int(start * RATE): int(start * RATE) + n] += (10 ** (level / 20) * envelope * rng.normal(0, 1, n)).astype(np.float32)
    data = (np.clip(audio, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', path], input=data, check=True)
    return path


def run(args):
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
        code = sync.main(args)
    return code, out.getvalue()


class SyncCheckTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = pathlib.Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def test_cuts_on_onsets_pass(self):
        wav = make_wav(self.dir / 'a.wav', 8, [(2.0, -22), (4.0, -22), (6.0, -22)])
        code, text = run([str(wav), '--cuts', '2.0,4.0,6.0', '--json'])
        report = json.loads(text)
        self.assertEqual(code, 0, text)
        self.assertEqual(report['verdict'], 'PASS')
        for row in report['cuts']:
            self.assertLessEqual(abs(row['offset_ms']), 40)

    def test_cut_between_onsets_is_off_beat(self):
        wav = make_wav(self.dir / 'b.wav', 8, [(2.0, -22), (4.0, -22)])
        code, text = run([str(wav), '--cuts', '2.0,3.0', '--json'])
        report = json.loads(text)
        self.assertEqual(code, 1)
        self.assertEqual([r['status'] for r in report['cuts']], ['OK', 'OFF-BEAT'])

    def test_late_onset_is_off_beat(self):
        wav = make_wav(self.dir / 'c.wav', 6, [(2.2, -22)])
        code, text = run([str(wav), '--cuts', '2.0', '--json'])
        self.assertEqual(code, 1)
        self.assertEqual(json.loads(text)['cuts'][0]['status'], 'OFF-BEAT')

    def test_jump_scare_is_startle(self):
        wav = make_wav(self.dir / 'd.wav', 6, [(3.0, 0)], drone_db=-45)
        code, text = run([str(wav), '--cuts', '3.0', '--json'])
        row = json.loads(text)['cuts'][0]
        self.assertEqual(code, 1)
        self.assertIn('STARTLE', row['status'])
        self.assertGreater(row['jump_db'], 6)

    def test_edges_are_skipped(self):
        wav = make_wav(self.dir / 'e.wav', 6, [(2.0, -22)])
        code, text = run([str(wav), '--cuts', '0.4,5.5,2.0', '--json'])
        self.assertEqual(code, 0)
        self.assertEqual([r['status'] for r in json.loads(text)['cuts']], ['SKIP', 'OK', 'SKIP'])

    def test_cues_file_and_unreadable_input(self):
        wav = make_wav(self.dir / 'f.wav', 6, [(2.0, -22)])
        cues = self.dir / 'cues.json'
        cues.write_text(json.dumps({'cuts': [2.0]}))
        self.assertEqual(run([str(wav), '--cues-file', str(cues)])[0], 0)
        self.assertEqual(run([str(self.dir / 'missing.mp4'), '--cuts', '2'])[0], 2)


if __name__ == '__main__':
    unittest.main()
