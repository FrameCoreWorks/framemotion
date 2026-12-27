"""Motion activity (framemotion/assets/motion-quality/motion_activity.py): still time in a rendered video."""
import importlib.util
import pathlib
import shutil
import subprocess
import tempfile
import unittest

import numpy as np

PLUGIN = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion'
TOOL = PLUGIN / 'skills/framemotion/assets/motion-quality/motion_activity.py'
spec = importlib.util.spec_from_file_location('motion_activity', TOOL)
activity = importlib.util.module_from_spec(spec)
spec.loader.exec_module(activity)


def encode(path, source, seconds):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f"{source}{':' if '=' in source else '='}size=360x640:rate=30:duration={seconds}",
                    '-pix_fmt', 'yuv420p', path], check=True)


class EndHoldTest(unittest.TestCase):
    def test_an_arriving_line_is_not_part_of_the_end_hold(self):
        for fps in (24, 30, 60, 120):
            for retract in (False, True):
                with self.subTest(fps=fps, retract=retract):
                    frames = np.full((4 * fps, 54, 96), 25, np.int16)
                    for i, frame in enumerate(frames):
                        length = min(75, round(75 * i / (2.5 * fps)))
                        frame[21:24, :75 - length if retract else length] = 226
                    result = activity.frame_checks(frames, fps)
                    self.assertAlmostEqual(result['end_hold_seconds'], 1.5, delta=0.15)
                    self.assertFalse(result['end_hold_declared'])

    def test_a_single_speck_and_shading_do_not_hide_a_long_pause(self):
        frames = np.full((120, 54, 96), 25, np.int16)
        for i, frame in enumerate(frames):
            frame[:, :40] = 100
            frame[15:21, :] += i // 24
            frame[8, i % 96] = 200
        result = activity.frame_checks(frames, 30)
        self.assertEqual(result['end_hold_seconds'], round(119 / 30, 2))
        self.assertFalse(activity.frame_checks(frames, 30, [(2, 4)])['end_hold_declared'])
        self.assertTrue(activity.frame_checks(frames, 30, [(0, 4)])['end_hold_declared'])


@unittest.skipUnless(shutil.which('ffmpeg'), 'ffmpeg is needed')
class MotionActivityTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        root = pathlib.Path(cls.tmp.name)
        cls.moving = str(root / 'moving.mp4')
        cls.still = str(root / 'still.mp4')
        cls.mixed = str(root / 'mixed.mp4')
        encode(cls.moving, 'testsrc2', 4)
        encode(cls.still, 'color=c=0x223344', 4)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', cls.moving, '-i', cls.still, '-filter_complex',
                        '[0:v][1:v]concat=n=2:v=1[v]', '-map', '[v]', '-pix_fmt', 'yuv420p', cls.mixed], check=True)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_moving_video_passes(self):
        report = activity.measure(activity.samples(self.moving))
        self.assertLess(report['still_share'], 0.1)
        self.assertEqual(activity.verdict(report), [])

    def test_still_video_fails_on_share_and_length(self):
        report = activity.measure(activity.samples(self.still))
        self.assertGreater(report['still_share'], 0.9)
        problems = activity.verdict(report)
        self.assertEqual(len(problems), 2)

    def test_still_tail_is_found_and_a_declared_hold_excuses_it(self):
        report = activity.measure(activity.samples(self.mixed))
        self.assertGreaterEqual(report['longest_still_seconds'], 3.5)
        self.assertGreaterEqual(report['longest_still_ends_at'], 7.5)
        self.assertTrue(activity.verdict(report))
        held = activity.measure(activity.samples(self.mixed), holds=[(4.0, 8.0)])
        self.assertEqual(activity.verdict(held), [])

    def test_empty_frames_and_end_hold(self):
        full = lambda path: activity.samples(path, fps=activity.video_fps(path), size=activity.FULL_SIZE)
        moving = activity.frame_checks(full(self.moving), 30.0)
        self.assertEqual(moving['empty_runs'], [])
        self.assertLess(moving['end_hold_seconds'], 0.2)
        mixed = activity.frame_checks(full(self.mixed), 30.0)
        self.assertEqual(mixed['empty_runs'][0][:2], [4.0, 8.0])        # four seconds of one flat colour
        self.assertGreaterEqual(mixed['end_hold_seconds'], 3.9)
        problems = activity.verdict({**activity.measure(activity.samples(self.mixed), holds=[(4.0, 8.0)]), **mixed})
        self.assertEqual(len(problems), 2)
        declared = activity.frame_checks(full(self.mixed), 30.0, holds=[(4.0, 8.0)])
        self.assertEqual(declared['empty_runs'], [])
        self.assertTrue(declared['end_hold_declared'])

    def test_quiet_stretch_is_a_question_and_never_a_failure(self):
        frames = np.zeros((61, 114, 64), np.int16)                       # 10 s at 6 frames a second
        for index in range(61):
            if index <= 18 or index >= 37:
                frames[index] = (index % 2) * 60                         # the whole picture changes
            else:
                frames[index, 50:52, 20:50] = (index % 2) * 200          # one small thing moves
        report = activity.measure(frames)
        self.assertEqual(len(report['quiet_stretches']), 1)
        start, end = report['quiet_stretches'][0]
        self.assertAlmostEqual(start, 3.0, delta=0.4)
        self.assertAlmostEqual(end, 6.2, delta=0.4)
        self.assertEqual(activity.verdict(report), [])
        self.assertEqual(activity.measure(frames, holds=[(2.5, 6.5)])['quiet_stretches'], [])

    def test_cli_exit_codes(self):
        self.assertEqual(activity.main([self.moving]), 0)
        self.assertEqual(activity.main([self.still, '--json']), 1)


if __name__ == '__main__':
    unittest.main()
