"""Hand-written scores (motion-sound/score.py, orchestra.py, matter.py): notation, timing, repeatability, physics, offline."""
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

import numpy as np

PLUGIN = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion'
SOUND = PLUGIN / 'skills/framemotion/assets/motion-sound'
sys.path.insert(0, str(SOUND))
import matter  # noqa: E402
import orchestra  # noqa: E402
import score  # noqa: E402
from score import RATE, Score, analog, strike  # noqa: E402


def centre(x):
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    s = np.abs(np.fft.rfft(x)) ** 2
    return float((f * s).sum() / s.sum())


def level(x):
    return float(np.sqrt(np.mean(x ** 2)))


class Manifest(unittest.TestCase):
    def test_pinned_cc0_and_not_bundled(self):
        data = orchestra.data()
        for source in data['sources'].values():
            self.assertEqual(source['licence'], 'CC0-1.0')
            self.assertRegex(source['raw'], r'/[0-9a-f]{40}/$')
        self.assertGreaterEqual(len(data['instruments']), 50)
        for name, spec in data['instruments'].items():
            self.assertIn(spec['source'], data['sources'], name)
            for note, dynamic, path, sha, size in spec['zones']:
                self.assertTrue(note is None or 0 < note < 128, name)
                self.assertTrue(0 < dynamic <= 1, name)
                self.assertRegex(sha, r'^[0-9a-f]{40}$')
                self.assertTrue(path.lower().endswith('.wav') and size > 0, name)
        self.assertEqual([p.name for p in SOUND.rglob('*.wav')], [])

    def test_guide_names_only_what_exists(self):
        text = (PLUGIN / 'skills/framemotion/references/own-sound.md').read_text(encoding='utf-8')
        for name in ('strike', 'roll', 'slide', 'air', 'grains', 'far', 'riser', 'backwards', 'curve'):
            self.assertIn(name + '(', text)
            self.assertTrue(callable(getattr(score, name)))
        listed = re.search(r'Materials: ([a-z, ]+)\.', text)[1].split(', ')
        self.assertEqual(sorted(listed), sorted(matter.MATERIALS))


class Notation(unittest.TestCase):
    def setUp(self):
        self.film = Score(seconds=8, bpm=120)

    def test_notes_chords_rests_and_velocity(self):
        p = self.film.part('p', analog())
        p.notes('2', 'D4:.5@.6 F#4 _:1 [D3 A3]:2!@.5 | Bb3:4')
        self.assertEqual([round(e['t'], 3) for e in p.events], [2.0, 2.25, 3.0, 3.0, 4.0])
        self.assertEqual([e['note'] for e in p.events], [62, 66, 50, 57, 58])
        self.assertAlmostEqual(p.events[1]['velocity'], 0.7)
        self.assertAlmostEqual(p.events[3]['velocity'], 0.625)

    def test_a_bar_that_does_not_add_up_is_named(self):
        with self.assertRaisesRegex(ValueError, 'bar 1'):
            self.film.part('p', analog()).notes('1', 'D4:1 E4:1 F4:1 | G4:1')
        with self.assertRaisesRegex(ValueError, 'cannot read'):
            self.film.part('q', analog()).notes('1', 'D4:x')

    def test_unknown_instrument(self):
        with self.assertRaisesRegex(ValueError, 'no instrument'):
            self.film.part('p', 'kazoo')

    def test_places_steps_and_swing(self):
        self.assertAlmostEqual(self.film.at('3.2.5'), 4.75)
        self.assertEqual(self.film.at(1.25), 1.25)
        self.assertEqual(Score(8, 120, fps=25).frame('2'), 50)
        p = self.film.part('p', analog()).steps('1-2', 'X.o. ..x.', note='C2')
        self.assertEqual([round(e['t'], 3) for e in p.events], [0.0, 1.0, 3.0])
        loose = Score(8, 120, swing=0.2)
        self.assertAlmostEqual(loose.at('1.1.5'), 0.3)
        self.assertAlmostEqual(loose.at('1.2'), 0.5)


class Mixing(unittest.TestCase):
    def film(self):
        f = Score(seconds=3, bpm=120, key='D minor', space='room', seed=3)
        f.part('a', analog(900), level=0, room=.3).notes('1', 'D4:1 F4:1 A4:1.5')
        f.part('fx', level=-6, room=.4).sound(2.0, strike('glass', .8), label='lands')
        return f

    def test_the_same_file_gives_the_same_track(self):
        self.assertTrue(np.array_equal(self.film().mix()[0], self.film().mix()[0]))

    def test_silence_stops_everything_and_the_hit_stays(self):
        x, stems = self.film().silence(1.6, 2.0).mix()
        self.assertLess(20 * np.log10(level(x[int(1.63 * RATE):int(1.98 * RATE)]) + 1e-12), -65)
        self.assertGreater(level(x[int(2.0 * RATE):int(2.1 * RATE)]), 0.01)
        self.assertTrue(np.allclose(sum(stems.values()), x))

    def test_ends_and_peaks_meet_the_moment(self):
        f = Score(seconds=3, bpm=120)
        ramp = np.linspace(0, 1, RATE)
        f.part('end', room=0).sound(2.0, ramp, align='end')
        x = f.mix()[0]
        self.assertAlmostEqual(int(np.argmax(x[:, 0])) / RATE, 2.0, places=3)

    def test_report(self):
        f = self.film().expect([(2.01, 'lands')])
        with tempfile.TemporaryDirectory() as tmp, mock.patch('builtins.print'):
            report = f.render(os.path.join(tmp, 'x.wav'), lufs=-16)
            f.save_events(os.path.join(tmp, 'x.json'))
            events = json.loads(pathlib.Path(tmp, 'x.json').read_text())['events']
        self.assertEqual(report['outside_the_key'], [])
        self.assertAlmostEqual(report['picture'][0]['off_ms'], -10, delta=0.5)
        self.assertAlmostEqual(report['master']['lufs'], -16, delta=0.6)
        self.assertEqual([e['label'] for e in events if e['label']], ['lands'])

    def test_offline_a_stand_in_plays_and_is_reported(self):
        with tempfile.TemporaryDirectory() as tmp, mock.patch.dict(os.environ, {'FRAMEMOTION_SAMPLES': tmp}), \
                mock.patch.object(orchestra.samples, 'download', return_value=False), mock.patch('builtins.print'), \
                mock.patch.dict(orchestra._READ, clear=True):
            orchestra.MISSING.clear()
            f = Score(seconds=2, bpm=120, space='booth')
            f.part('p', 'grand-piano').notes('1', 'C4:2')
            f.part('k', 'kick').hit('1.3')
            report = f.render(os.path.join(tmp, 'x.wav'))
            self.assertEqual(report['played_by_a_stand_in'], ['grand-piano', 'kick'])
            self.assertGreater(level(f.mix()[0]), 0.001)
        orchestra.MISSING.clear()


class Matter(unittest.TestCase):
    def test_harder_is_louder_and_brighter_larger_is_lower(self):
        for material in matter.MATERIALS:
            soft, hard = strike(material, .2), strike(material, .9)
            self.assertGreater(np.abs(hard).max(), 2 * np.abs(soft).max(), material)
            self.assertGreater(centre(hard), centre(soft), material)
            self.assertLess(centre(strike(material, .6, size=2.5)), centre(strike(material, .6)), material)
            self.assertTrue(np.array_equal(strike(material, .5, seed=4), strike(material, .5, seed=4)))

    def test_steel_rings_longer_than_wood(self):
        self.assertGreater(len(strike('steel', .6)), 5 * len(strike('wood', .6)))

    def test_motion_drives_the_sound(self):
        fps, frames = 30, np.arange(60)
        speed = matter.curve(np.exp(-((frames - 40) / 6) ** 2), fps)
        for x in (matter.air(speed), matter.roll(speed), matter.slide(speed)):
            self.assertEqual(len(x), 2 * RATE)
            loud = np.convolve(x ** 2, np.ones(4800), 'same')
            self.assertAlmostEqual(int(np.argmax(loud)) / RATE, 40.5 / fps, delta=0.2)
            self.assertLess(level(x[:RATE // 2]), 0.05 * level(x))

    def test_a_still_object_is_silent(self):
        still = np.zeros(RATE)
        for x in (matter.air(still), matter.roll(still), matter.slide(still)):
            self.assertTrue(np.all(np.isfinite(x)))
            self.assertLess(np.abs(x).max(), 1e-6)

    def test_grains_stereo_and_distance(self):
        x = matter.grains(np.full(RATE, 40.0), lambda i: strike('plastic', .4, .4, i))
        self.assertEqual(x.shape, (RATE, 2))
        self.assertLess(centre(matter.far(strike('glass', .8), 10)), centre(strike('glass', .8)))


class Tools(unittest.TestCase):
    def test_list(self):
        run = subprocess.run([sys.executable, str(SOUND / 'orchestra.py'), 'list', 'piano'], capture_output=True, text=True, check=True)
        self.assertIn('grand-piano', run.stdout)


if __name__ == '__main__':
    unittest.main()
