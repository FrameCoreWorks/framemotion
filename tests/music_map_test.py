"""The music map shared with FrameCut, and the bar grid made from it."""
import array
import hashlib
import json
import math
import shutil
import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path

SYNC = Path(__file__).resolve().parents[1] / 'plugins/framemotion' / 'skills/framemotion/assets/motion-sync'
sys.path.insert(0, str(SYNC))
from music_grid import grid  # noqa: E402

# FrameCut owns music_map.py (its 0.2.0). Change it there first, then copy it here and update this hash.
SHARED = '5382a7b818fe0f0a870edc76d854dcf7abdb7ff18cc4a9e02f613eed7e033e4a'
# Toolbox owns sound_map.py (its 1.20.0), the same way.
SOUND = 'e61c131ffeb2f8f01426b32ce254edf165ad3038ea60a8c5b7169c4af3422fb1'


def bars(first, count, length, number=1):
    return [{'bar': number + i, 'start': round(first + i * length, 4), 'end': round(first + (i + 1) * length, 4)} for i in range(count)]


def song(**tempo):
    return {'tempo': tempo, 'meter': {'beats_per_bar': 4, 'confidence': 'clear'}, 'bars': bars(.5, 8, 2), 'warnings': [],
            'sections': [{'bars': [1, 4], 'enters': 'start'}, {'bars': [5, 8], 'enters': 'lift'}]}


class MusicMapTest(unittest.TestCase):
    def test_the_map_is_frame_cuts_own_file(self):
        self.assertEqual(hashlib.sha256((SYNC / 'music_map.py').read_bytes()).hexdigest(), SHARED)

    def test_the_sound_map_is_toolbox_s_own_file(self):
        self.assertEqual(hashlib.sha256((SYNC / 'sound_map.py').read_bytes()).hexdigest(), SOUND)

    def test_a_sound_map_gives_the_same_grid(self):
        found = song(kind='steady', segments=[{'start': .5, 'bpm': 120, 'period': .5}])
        self.assertEqual(grid({'schema': 'framecore-sound-map/1', 'warnings': [], 'music': found}), grid(found))
        with self.assertRaisesRegex(ValueError, 'holds no music'):
            grid({'schema': 'framecore-sound-map/1', 'warnings': [], 'music': None})

    def test_partial_coverage_reaches_the_saved_grid(self):
        found = song(kind='steady', segments=[{'start': .5, 'bpm': 120, 'period': .5}])
        warnings = ['partial: only the first minute', 'music_under_voice: check']
        self.assertEqual(grid({'schema': 'framecore-sound-map/1', 'warnings': warnings, 'music': found})['warnings'], warnings)

    def test_steady_song(self):
        made = grid(song(kind='steady', segments=[{'start': .5, 'bpm': 120, 'period': .5}]))
        self.assertEqual((made['bpm'], made['bar1'], len(made['bars'])), (120, .5, 8))
        self.assertEqual([b['bar'] for b in made['bars'] if b['mark'] == 'drop'], [5])

    def test_a_part_of_a_song_that_changes_tempo(self):
        found = song(kind='steps', segments=[{'start': .5, 'bpm': 120, 'period': .5}, {'start': 9.5, 'bpm': 60, 'period': 1.0}])
        # Bar 5 crosses the change, so neither part has it.
        found['bars'] = bars(.5, 4, 2) + [{'bar': 5, 'start': 8.5, 'end': 11.5}] + bars(11.5, 3, 4, 6)
        with self.assertRaisesRegex(ValueError, r'--part \(1: 120 BPM from 0.50 s; 2: 60 BPM from 9.50 s\)'):
            grid(found)
        self.assertEqual([b['song_bar'] for b in grid(found, 1)['bars']], [1, 2, 3, 4])
        second = grid(found, 2)
        self.assertEqual((second['bpm'], second['bar1'], [b['song_bar'] for b in second['bars']]), (60, 11.5, [6, 7, 8]))
        with self.assertRaisesRegex(ValueError, '1 to 2'):
            grid(found, 3)

    def test_no_grid_for_a_moving_tempo_or_no_bars(self):
        with self.assertRaisesRegex(ValueError, 'would drift'):
            grid(song(kind='varying', range_bpm=[100, 120], segments=[]))
        with self.assertRaisesRegex(ValueError, 'no bars'):
            grid({'tempo': {'kind': 'none', 'segments': []}, 'meter': None, 'bars': []})

    @unittest.skipUnless(shutil.which('ffmpeg'), 'needs ffmpeg')
    def test_bar_cut_matches_the_fractional_film_and_half_frame_ties(self):
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            (folder / 'grid.json').write_text(json.dumps({'bpm': 96, 'bar1': 0, 'beats_per_bar': 4, 'bars': bars(0, 1, 2.5)}))
            with wave.open(str(folder / 'song.wav'), 'wb') as track:
                track.setparams((1, 2, 44100, 0, 'NONE', ''))
                track.writeframes(bytes(3 * 44100 * 2))
            for fps, samples in (('30000/1001', 110360), ('25', 111132)):
                with self.subTest(fps=fps):
                    subprocess.run([sys.executable, str(SYNC / 'music_edit.py'), 'song.wav', 'grid.json', '--from-bar', '1',
                                    '--bars', '1', '--fps', fps, '--out', 'cut'], cwd=folder, capture_output=True, check=True)
                    with wave.open(str(folder / 'cut.wav')) as cut:
                        self.assertEqual(cut.getnframes(), samples)

    @unittest.skipUnless(shutil.which('ffmpeg'), 'needs ffmpeg')
    def test_period_round_trip_through_grid_keeps_half_frames(self):
        # A 2.25 s bar at 30 fps ends at 67.5. Serialising 60 / .5625 as
        # 106.66666666666667 used to cut one frame before the picture.
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            with wave.open(str(folder / 'song.wav'), 'wb') as track:
                track.setparams((1, 2, 44100, 0, 'NONE', ''))
                track.writeframes(bytes(4 * 44100 * 2))
            for period, frames in ((.5625, 68), (.562499, 67), (.562501, 68), (.5125, 62), (.7625, 92)):
                with self.subTest(period=period):
                    found = song(kind='steady', segments=[{'start': 0, 'period': period, 'bpm': 60 / period}])
                    found['bars'] = bars(0, 1, period * 4)
                    (folder / 'grid.json').write_text(json.dumps(grid(found)))
                    subprocess.run([sys.executable, str(SYNC / 'music_edit.py'), 'song.wav', 'grid.json', '--from-bar', '1',
                                    '--bars', '1', '--fps', '30', '--out', 'cut'], cwd=folder, capture_output=True, check=True)
                    with wave.open(str(folder / 'cut.wav')) as cut:
                        self.assertEqual(cut.getnframes(), frames * 1470)

    @unittest.skipUnless(shutil.which('ffmpeg'), 'needs ffmpeg')
    def test_from_song_to_cut(self):
        rate, period = 11025, 60 / 96
        track = array.array('f', [0]) * (30 * rate)
        for k in range(int(29 / period)):
            first, tone, size = int((.4 + k * period) * rate), (58 if k % 4 == 0 else 190), (.8 if k % 4 == 0 else .35)
            for i in range(1500):
                track[first + i] += size * math.sin(2 * math.pi * tone * i / rate) * math.exp(-18 * i / rate)
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            with wave.open(str(folder / 'song.wav'), 'wb') as w:
                w.setnchannels(1), w.setsampwidth(2), w.setframerate(rate)
                w.writeframes(array.array('h', (int(26000 * v) for v in track)).tobytes())
            run = lambda name, *args: subprocess.run([sys.executable, str(SYNC / name), *map(str, args)], cwd=folder, capture_output=True, text=True, check=True).stdout
            run('music_map.py', 'song.wav', '--json', 'map.json')
            self.assertIn('--bpm 96.0', run('music_grid.py', 'map.json', '--out', 'grid.json'))
            made = json.loads((folder / 'grid.json').read_text())
            run('sound_map.py', 'map', 'song.wav', '--music', 'always', '--out', 'sound.json')
            run('music_grid.py', 'sound.json', '--out', 'grid2.json')
            self.assertEqual(json.loads((folder / 'grid2.json').read_text()), made)
            self.assertAlmostEqual(made['bpm'], 96, delta=.05)
            self.assertAlmostEqual(made['bar1'], .4, delta=.03)
            run('music_edit.py', 'song.wav', 'grid.json', '--from-bar', 3, '--bars', 4, '--fps', 30, '--out', 'cut')
            with wave.open(str(folder / 'cut.wav')) as w:
                self.assertAlmostEqual(w.getnframes() / w.getframerate(), 10, places=3)


if __name__ == '__main__':
    unittest.main()
