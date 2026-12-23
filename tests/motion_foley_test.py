"""Sounds of a world (motion-sound/foley.py): repeatable, bounded, and led by what the picture says."""
import pathlib
import re
import sys
import unittest

import numpy as np

PLUGIN = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion'
sys.path.insert(0, str(PLUGIN / 'skills/framemotion/assets/motion-sound'))
import foley  # noqa: E402
from foley import RATE  # noqa: E402

EVERY = {
    'drop': lambda s: foley.drop(1, s), 'pour': lambda s: foley.pour(1.5, seed=s), 'splash': lambda s: foley.splash(.6, seed=s), 'shatter': lambda s: foley.shatter(seed=s, force=.5), 'plate': lambda s: foley.shatter('ceramic', .5, seed=s),
    'crumple': lambda s: foley.crumple(1.0, seed=s), 'tear': lambda s: foley.tear(.4, s), 'cloth': lambda s: foley.cloth(1.0, seed=s), 'walk': lambda s: foley.walk([.1, .6], seed=s), 'creak': lambda s: foley.creak(1.0, seed=s),
    'spark': lambda s: foley.spark(.5, s), 'fire': lambda s: foley.fire(2, seed=s), 'wind': lambda s: foley.wind(2.0, seed=s), 'sea': lambda s: foley.sea(4, 3, s), 'room': lambda s: foley.room(2, seed=s), 'boom': lambda s: foley.boom(seed=s), 'hit': lambda s: foley.hit(seed=s, tail=1),
    **{f'mechanism {k}': (lambda s, k=k: foley.mechanism(k, seed=s)) for k in foley.MECHANISMS}, **{f'step {g}': (lambda s, g=g: foley.step(g, seed=s)) for g in foley.GROUNDS},
    **{f'rain {k}': (lambda s, k=k: foley.rain(1.5, k, seed=s)) for k in ('street', 'leaves', 'roof', 'glass', 'umbrella')}, **{f'motor {k}': (lambda s, k=k: foley.motor(1.0, k, s)) for k in ('electric', 'engine', 'car', 'fan')},
    **{f'clatter {k}': (lambda s, k=k: foley.clatter(k, .6, seed=s)) for k in foley.CLATTER},
}


def centre(x):
    x = x.mean(axis=1) if x.ndim == 2 else x
    f, s = np.fft.rfftfreq(len(x), 1 / RATE), np.abs(np.fft.rfft(x)) ** 2
    return float((f * s).sum() / s.sum())


def top_tone(x, low, high):
    f, s = np.fft.rfftfreq(1 << 17, 1 / RATE), np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 17))
    near = (f > low) & (f < high)
    return float(f[near][np.argmax(s[near])])


class Foley(unittest.TestCase):
    def test_every_sound_is_repeatable_bounded_and_new_with_a_new_seed(self):
        for name, make in EVERY.items():
            a, b, c = make(3), make(3), make(4)
            self.assertTrue(np.array_equal(a, b), name)
            self.assertTrue(np.all(np.isfinite(a)) and 0.05 < np.abs(a).max() <= 1.0001, (name, np.abs(a).max()))
            self.assertFalse(len(a) == len(c) and np.allclose(a, c), name)

    def test_the_guide_names_every_sound(self):
        text = (PLUGIN / 'skills/framemotion/references/own-sound.md').read_text(encoding='utf-8')
        for name in ('drop', 'pour', 'splash', 'shatter', 'tear', 'crumple', 'cloth', 'mechanism', 'clatter', 'motor', 'creak', 'spark', 'passing', 'rain', 'wind', 'sea', 'fire', 'room', 'walk', 'step', 'hit'):
            self.assertRegex(text, rf'`{re.escape(name)}\(')
            self.assertTrue(callable(getattr(foley, name)))
        for kind in foley.MECHANISMS:
            self.assertIn(kind, text)

    def test_the_picture_leads(self):
        loud, quiet = np.ones(RATE), np.full(RATE, 1e-6)
        speed = np.concatenate([quiet, loud])
        for make in (foley.crumple, foley.cloth, foley.creak, foley.motor, foley.pour):
            x = make(speed)
            self.assertEqual(len(x), 2 * RATE)
            self.assertGreater(np.mean(x[RATE:] ** 2), 20 * np.mean(x[:RATE - 2400] ** 2), make.__name__)

    def test_something_that_passes_falls_in_pitch_and_crosses_over(self):
        tone = np.sin(2 * np.pi * 600 * np.arange(3 * RATE) / RATE)
        x = foley.passing(tone, 2.0, speed=34, near=2)
        a, b = x[int(.2 * RATE):int(.7 * RATE)], x[int(1.3 * RATE):int(1.8 * RATE)]
        self.assertGreater(top_tone(a.mean(axis=1), 400, 900), 640)
        self.assertLess(top_tone(b.mean(axis=1), 400, 900), 560)
        self.assertGreater(np.sum(a[:, 0] ** 2), 5 * np.sum(a[:, 1] ** 2))
        self.assertGreater(np.sum(b[:, 1] ** 2), 5 * np.sum(b[:, 0] ** 2))
        self.assertAlmostEqual(int(np.argmax(np.convolve(np.abs(x).sum(axis=1), np.ones(2400), 'same'))) / RATE, 1.0, delta=.12)

    def test_water_ticks_and_does_not_sing(self):
        """In recordings a drop falls by 20 dB within some 30 to 70 ms and a poured glass is a crowd of events a few ms long.
        A bubble that rings longer is heard as electronic."""
        def level(x, frame):
            n = len(x) // frame
            return np.sqrt((x[:n * frame].reshape(n, frame) ** 2).mean(axis=1)) + 1e-9
        for seed in range(12):
            e = level(foley.drop(1, seed), 480)
            e = e / e.max()
            landing = int(np.argmax(e > .3))
            self.assertLess(e[landing + 7:landing + 11].max(), .15, seed)       # the landing is over before the droplet falls back
            self.assertLess(e[landing + 32:].max(), .1, seed)
        x = foley.pour(2, seed=3)
        e = level(x, 96)
        e = e - e.mean()
        self.assertLess(np.sum(e[8:] * e[:-8]), .5 * np.sum(e * e))
        spectrum, f = np.abs(np.fft.rfft(x)) ** 2, np.fft.rfftfreq(len(x), 1 / RATE)
        self.assertLess(spectrum[f < 350].sum(), .05 * spectrum.sum())

    def test_a_recording_follows_the_picture(self):
        """follow() keeps the curve's length and silences, events() finds each separate sound once."""
        import recorded
        water = foley.pour(4, seed=5)
        t = np.arange(int(3 * RATE)) / RATE
        flow = np.interp(t, [0, .2, 1.2, 1.3, 1.9, 2.0, 3], [0, 1, 1, 0, 0, .5, .5])
        x = recorded.follow(water, flow, seed=1)
        self.assertEqual(len(x), len(flow))
        self.assertLessEqual(np.abs(x).max(), 1.0001)
        self.assertTrue(np.array_equal(x, recorded.follow(water, flow, seed=1)))
        self.assertFalse(np.array_equal(x, recorded.follow(water, flow, seed=2)))
        rms = lambda a, b: np.sqrt(np.mean(x[int(a * RATE):int(b * RATE)] ** 2))
        self.assertLess(rms(1.35, 1.85), .001)
        self.assertGreater(rms(.3, 1.1), 1.3 * rms(2.1, 2.9))
        tap = .0005 * np.random.default_rng(1).standard_normal(int(5 * RATE))
        for i in range(5):
            d = foley.drop(1, i, .3)
            tap[int((.3 + .9 * i) * RATE):][:len(d)] += d
        found = recorded.events(tap)
        self.assertEqual(len(found), 5)
        self.assertTrue(all(len(f) < .5 * RATE and f[0] == 0 for f in found))
        with self.assertRaises(ValueError):
            recorded.follow(water[:RATE // 2], flow)

    def test_material_size_and_the_one_moment_of_a_hit(self):
        self.assertGreater(centre(foley.shatter('glass', .7)), centre(foley.shatter('wood', .7)))
        self.assertGreater(centre(foley.clatter('steel', .6, .5)), centre(foley.clatter('steel', .6, 2)))
        self.assertGreater(centre(foley.drop(.5)), centre(foley.drop(2)))
        x = foley.hit('steel', pull=.4)
        self.assertAlmostEqual(int(np.argmax(np.abs(x).max(axis=1))) / RATE, .4, delta=.03)
        self.assertLess(np.abs(x[int(.392 * RATE):int(.399 * RATE)]).max(), .05)


if __name__ == '__main__':
    unittest.main()
