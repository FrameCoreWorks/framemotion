"""Film gate (framemotion/assets/motion-quality/film_gate.py): workprint, compare and the delivered-file check."""
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest

PLUGIN = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion'
TOOL = PLUGIN / 'skills/framemotion/assets/motion-quality/film_gate.py'


def ff(*args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], check=True)


def gate(*args):
    return subprocess.run([sys.executable, str(TOOL), *map(str, args)], capture_output=True, text=True)


def film(path, seconds=3.0, audio='tone', audio_seconds=None, offset=None, gain=None):
    args = ['-f', 'lavfi', '-i', f'testsrc2=size=180x320:rate=30:duration={seconds}']
    if audio:
        a = audio_seconds or seconds
        if offset:
            args += ['-itsoffset', str(offset)]
        args += ['-f', 'lavfi', '-i', f'sine=frequency=440:sample_rate=48000:duration={a}']
        args += ['-af', gain or 'loudnorm=I=-14:TP=-3:LRA=7']
        args += ['-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k']
    args += ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', str(path)]
    ff(*args)
    return path


def checks(result_json):
    data = json.loads(pathlib.Path(result_json).read_text())
    return data['verdict'], {c['name']: c['status'] for c in data['checks']}


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg and ffprobe are needed')
class DeliverTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.root = pathlib.Path(cls.tmp.name)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def run_deliver(self, path, *extra):
        report = self.root / (path.stem + '-' + str(len(list(self.root.glob('*.json')))) + '.json')
        result = gate('deliver', path, '--json', report, *extra)
        verdict, by_name = checks(report)
        return result, verdict, by_name

    def test_clean_film_passes(self):
        path = film(self.root / 'clean.mp4')
        result, verdict, by_name = self.run_deliver(path, '--duration', 3, '--size', '180x320', '--fps', 30)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(verdict, 'pass')
        for name in ('decode', 'size', 'fps', 'length', 'av start', 'av end', 'loudness', 'true peak'):
            self.assertEqual(by_name[name], 'pass', name)
        self.assertIn('not heard', result.stdout)

    def test_wrong_length_size_and_rate_fail(self):
        path = film(self.root / 'long.mp4', seconds=3.5)
        result, verdict, by_name = self.run_deliver(path, '--duration', 3, '--size', '1080x1920', '--fps', 60)
        self.assertEqual(result.returncode, 1)
        self.assertEqual((by_name['length'], by_name['size'], by_name['fps']), ('fail', 'fail', 'fail'))

    def test_one_frame_off_is_tolerated(self):
        path = film(self.root / 'frame.mp4', seconds=3 + 1 / 30)
        _, _, by_name = self.run_deliver(path, '--duration', 3)
        self.assertEqual(by_name['length'], 'pass')

    def test_short_sound_fails_the_end(self):
        path = film(self.root / 'short.mp4', seconds=3, audio_seconds=2)
        result, _, by_name = self.run_deliver(path)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(by_name['av end'], 'fail')

    def test_late_sound_fails_the_start(self):
        path = film(self.root / 'late.mp4', seconds=3, audio_seconds=2.7, offset=0.3)
        result, _, by_name = self.run_deliver(path)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(by_name['av start'], 'fail')

    def test_hot_mix_fails_true_peak_and_loudness(self):
        path = film(self.root / 'hot.mp4', gain='volume=20dB')
        result, _, by_name = self.run_deliver(path)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(by_name['true peak'], 'fail')
        self.assertEqual(by_name['loudness'], 'fail')

    def test_encode_rise_is_reported_against_the_source(self):
        wav = self.root / 'master.wav'
        ff('-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=3', '-af', 'volume=-6dB', str(wav))
        path = self.root / 'muxed.mp4'
        ff('-f', 'lavfi', '-i', 'testsrc2=size=180x320:rate=30:duration=3', '-i', str(wav),
           '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', str(path))
        _, _, by_name = self.run_deliver(path, '--source-audio', wav)
        self.assertIn(by_name['encode rise'], ('pass', 'warn'))

    def test_missing_sound_fails_unless_planned_silent(self):
        path = film(self.root / 'mute.mp4', audio=None)
        result, _, by_name = self.run_deliver(path)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(by_name['audio'], 'fail')
        result, verdict, by_name = self.run_deliver(path, '--no-audio', '--duration', 3)
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(by_name['audio'], 'pass')

    def test_silent_track_fails(self):
        path = self.root / 'silence.mp4'
        ff('-f', 'lavfi', '-i', 'testsrc2=size=180x320:rate=30:duration=3', '-f', 'lavfi', '-i',
           'anullsrc=r=48000:cl=stereo', '-t', '3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', str(path))
        result, _, by_name = self.run_deliver(path)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(by_name['loudness'], 'fail')

    def test_truncated_file_fails_decode(self):
        good = film(self.root / 'whole.ts.mp4')
        broken = self.root / 'broken.mp4'
        data = good.read_bytes()
        broken.write_bytes(data[: len(data) // 2])
        result = gate('deliver', broken, '--json', self.root / 'broken.json')
        self.assertEqual(result.returncode, 1, result.stdout)
        verdict, by_name = checks(self.root / 'broken.json')
        self.assertEqual(verdict, 'fail')
        self.assertEqual(by_name['decode'], 'fail')


def colour_at(path, t):
    """Mean RGB of the frame at time t."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', str(path), '-frames:v', '1',
                          '-vf', 'scale=4:4', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                         capture_output=True, check=True).stdout
    n = len(raw) // 3
    return tuple(sum(raw[i::3]) / n for i in range(3))


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg and ffprobe are needed')
class WorkprintTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        root = pathlib.Path(cls.tmp.name)
        cls.root = root
        cls.stills = root / 'stills'
        cls.stills.mkdir()
        for name, colour in (('000.00-hook', 'red'), ('001.50-turn', 'lime'), ('003.00-end', 'blue')):
            ff('-f', 'lavfi', '-i', f'color=c={colour}:size=320x240', '-frames:v', '1', str(cls.stills / f'{name}.png'))
        cls.music = root / 'music.wav'
        ff('-f', 'lavfi', '-i', 'sine=frequency=330:sample_rate=48000:duration=4.2', '-af', 'volume=-10dB', str(cls.music))
        cls.workprint = root / 'workprint.mp4'
        cls.made = gate('workprint', cls.stills, '--audio', cls.music, '--out', cls.workprint, '--size', '180x320')

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_workprint_and_delivery_share_the_exact_clock(self):
        for fps, count, cut in (('60', 252, 90), ('24000/1001', 101, 36), ('30000/1001', 126, 45), ('60000/1001', 252, 90)):
            with self.subTest(fps=fps):
                path = self.root / (fps.replace('/', '-') + '.mp4')
                made = gate('workprint', self.stills, '--duration', 4.2, '--out', path, '--size', '64x48', '--fps', fps)
                self.assertEqual(made.returncode, 0, made.stderr)
                info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=avg_frame_rate', '-of', 'json', str(path)]))
                self.assertEqual(info['streams'][0]['avg_frame_rate'], fps if '/' in fps else fps + '/1')
                raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-vf', 'scale=1:1:flags=area',
                                               '-pix_fmt', 'rgb24', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'])
                self.assertEqual(len(raw), 3 * count)
                self.assertGreater(raw[3 * (cut - 1)], 160)
                self.assertGreater(raw[3 * cut + 1], 160)
                report = path.with_suffix('.json')
                result = gate('deliver', path, '--no-audio', '--fps', fps, '--json', report)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(checks(report)[1]['fps'], 'pass')
                if fps == '30000/1001':
                    self.assertEqual(gate('deliver', path, '--no-audio', '--fps', '29.97').returncode, 0)
                    self.assertEqual(gate('deliver', path, '--no-audio', '--fps', '2997/100').returncode, 1)

    def test_invalid_rates_are_usage_errors(self):
        for fps in ('-1', '0', 'nan', '30/0', 'a/b'):
            for action in ('deliver', 'workprint'):
                args = [self.workprint] if action == 'deliver' else [self.stills, '--out', self.root / 'invalid.mp4', '--duration', 4]
                result = gate(action, *args, '--fps', fps)
                self.assertEqual(result.returncode, 2, result.stderr)
                self.assertNotIn('Traceback', result.stderr)

    def test_stills_land_on_their_times(self):
        self.assertEqual(self.made.returncode, 0, self.made.stderr)
        # the stills are letterboxed into 180x320, so compare channels, not absolute levels
        for t, channel in ((0.10, 0), (1.40, 0), (1.55, 1), (2.95, 1), (3.05, 2), (4.10, 2)):
            rgb = colour_at(self.workprint, t)
            others = [v for i, v in enumerate(rgb) if i != channel]
            self.assertGreater(rgb[channel], 4 * max(max(others), 1), f'{t} s: {rgb}')

    def test_workprint_is_as_long_as_the_music_and_aligned(self):
        report = self.root / 'wp.json'
        gate('deliver', self.workprint, '--duration', 4.2, '--size', '180x320', '--fps', 30, '--json', report)
        _, by_name = checks(report)
        for name in ('decode', 'length', 'size', 'fps', 'av start', 'av end'):
            self.assertEqual(by_name[name], 'pass', name)

    def test_workprint_is_never_overwritten(self):
        result = gate('workprint', self.stills, '--audio', self.music, '--out', self.workprint)
        self.assertEqual(result.returncode, 2)
        self.assertIn('kept unchanged', result.stderr)

    def test_still_without_a_time_is_refused(self):
        bad = self.root / 'bad'
        bad.mkdir()
        shutil.copy(self.stills / '000.00-hook.png', bad / 'hook.png')
        result = gate('workprint', bad, '--audio', self.music, '--out', self.root / 'x.mp4')
        self.assertEqual(result.returncode, 2)
        self.assertIn('time in seconds', result.stderr)

    def test_compare_puts_the_passes_side_by_side(self):
        sheet = self.root / 'sheet.png'
        after = film(self.root / 'after.mp4', seconds=4.2)
        result = gate('compare', self.workprint, after, '--out', sheet, '--times', '0.5,2,3.5', '--height', 120)
        self.assertEqual(result.returncode, 0, result.stderr)
        info = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(sheet)],
                                         capture_output=True, text=True, check=True).stdout)['streams'][0]
        self.assertGreater(info['width'], info['height'] / 3 * 1.0)
        self.assertGreaterEqual(info['height'], 3 * 120)

    def test_sparse_board_beside_a_movie_at_default_and_odd_heights(self):
        for options, size in [((), (1080, 500)), (('--columns', 4, '--height', 161), (364, 342))]:
            with self.subTest(options=options):
                sheet = self.root / f'sparse-{size[0]}.png'
                result = gate('siblings', self.stills, self.workprint, '--out', sheet, *options)
                self.assertEqual(result.returncode, 0, result.stderr)
                info = json.loads(subprocess.check_output(
                    ['ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(sheet)]))['streams'][0]
                self.assertEqual((info['width'], info['height']), size)
                self.assertTrue(info['pix_fmt'].startswith('gray'))

    def test_siblings_puts_films_and_boards_in_grey_rows(self):
        sheet = self.root / 'siblings.png'
        older = film(self.root / 'older.mp4')
        result = gate('siblings', self.stills, older, self.workprint, '--out', sheet, '--columns', 5, '--height', 160)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('Two of three the same', result.stdout)
        info = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(sheet)],
                                         capture_output=True, text=True, check=True).stdout)['streams'][0]
        self.assertEqual((info['width'], info['height']), (5 * 90, 3 * 170))
        self.assertTrue(info['pix_fmt'].startswith('gray'), info['pix_fmt'])

    def test_siblings_keeps_numbered_boards_in_order_through_the_last_picture(self):
        # Same five poses named by workprint time, frame number or padded index.
        boards = [self.root / tag for tag in ('times', 'frames', 'padded', 'single')]
        for board in boards:
            board.mkdir()
        for i, (time, frame) in enumerate(zip(('0', '1.05', '1.2', '2', '10'), (0, 8, 21, 110, 120))):
            file = boards[0] / (time + '-pose.png')
            colour = f'{24 + 48 * i:02x}' * 3
            ff('-f', 'lavfi', '-i', f'color=c=0x{colour}:s=90x160', '-frames:v', '1', str(file))
            shutil.copyfile(file, boards[1] / f'frame-{frame}.png')
            shutil.copyfile(file, boards[2] / f'{i:03}.png')
        shutil.copyfile(file, boards[3] / 'cover.png')
        sheet = self.root / 'poses.png'
        result = gate('siblings', *boards, '--out', sheet, '--columns', 3, '--height', 160)
        self.assertEqual(result.returncode, 0, result.stderr)
        grey = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', sheet, '-pix_fmt', 'gray', '-f', 'rawvideo', '-'])
        for row in range(4):
            for col, level in enumerate((24, 120, 216) if row < 3 else (216,)):
                with self.subTest(board=boards[row].name, column=col):
                    self.assertAlmostEqual(grey[(row * 170 + 80) * 270 + col * 90 + 45], level, delta=4)

    def test_siblings_refuses_an_empty_folder_and_its_own_input(self):
        empty = self.root / 'empty'
        empty.mkdir()
        self.assertEqual(gate('siblings', empty, self.workprint, '--out', self.root / 'x.png').returncode, 2)
        self.assertEqual(gate('siblings', self.workprint, self.stills, '--out', self.workprint).returncode, 2)


def scene_film(path, expression, seconds=3.0):
    """A film whose sound is an ffmpeg aevalsrc expression of t, so each scene's level is known."""
    ff('-f', 'lavfi', '-i', f'testsrc2=size=180x320:rate=30:duration={seconds}',
       '-f', 'lavfi', '-i', f"aevalsrc='{expression}':s=48000:d={seconds}",
       '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s16le', str(path))
    return path


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg and ffprobe are needed')
class SoundTest(unittest.TestCase):
    """Per-scene sound: loudness, true peak, clipping and silence in each named range of the film."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.root = pathlib.Path(cls.tmp.name)
        # 0-1.5 s a tone, 1.5-3 s silence
        cls.half = scene_film(cls.root / 'half.mov', 'if(lt(t,1.5),0.3*sin(2*PI*440*t),0)')

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def sound(self, path, *extra):
        report = self.root / (path.stem + '-' + str(len(list(self.root.glob('*.json')))) + '.json')
        result = gate('sound', path, '--json', report, *extra)
        data = json.loads(report.read_text()) if report.exists() else None
        return result, data

    def test_each_scene_gets_its_own_numbers(self):
        result, data = self.sound(self.half, '--scenes', 'tone=0-1.5,quiet=1.5-3')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        tone, quiet = data['scenes']
        self.assertEqual((tone['name'], quiet['name']), ('tone', 'quiet'))
        self.assertGreater(tone['lufs'], -20)
        self.assertLess(tone['true_peak'], 0)
        self.assertFalse(tone['clipping'])
        self.assertEqual(tone['silence'], [])
        self.assertIsNone(quiet['lufs'], 'a silent scene has no loudness to report')
        self.assertTrue(quiet['silence'], 'the silent half is reported')
        self.assertIn('quiet', result.stdout)

    def test_whole_film_is_one_scene_by_default(self):
        result, data = self.sound(self.half)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(len(data['scenes']), 1)
        self.assertAlmostEqual(data['scenes'][0]['end'], 3.0, places=1)

    def test_clipping_fails(self):
        hot = scene_film(self.root / 'hot.mov', 'if(lt(t,1),0.2*sin(2*PI*440*t),sin(2*PI*440*t))')
        result, data = self.sound(hot, '--scenes', '0-1,1-3')
        self.assertEqual(result.returncode, 1)
        self.assertEqual(data['verdict'], 'fail')
        self.assertEqual([s['clipping'] for s in data['scenes']], [False, True])

    def test_a_large_jump_between_scenes_is_a_warning(self):
        jump = scene_film(self.root / 'jump.mov', 'if(lt(t,1.5),0.02*sin(2*PI*440*t),0.5*sin(2*PI*440*t))')
        result, data = self.sound(jump, '--scenes', '0-1.5,1.5-3')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(any(w['check'] == 'jump' for w in data['warnings']))

    def test_waveform_is_written(self):
        picture = self.root / 'wave.png'
        result, _ = self.sound(self.half, '--waveform', picture)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertGreater(picture.stat().st_size, 0)

    def test_a_film_without_sound_fails(self):
        mute = film(self.root / 'mute.mp4', audio=None)
        result, _ = self.sound(mute)
        self.assertEqual(result.returncode, 1)
        self.assertIn('no audio', result.stdout + result.stderr)

    def test_bad_ranges_are_refused(self):
        for bad in ('2-1', 'a-b', '0-9'):
            result, _ = self.sound(self.half, '--scenes', bad)
            self.assertEqual(result.returncode, 2, bad)


if __name__ == '__main__':
    unittest.main()
