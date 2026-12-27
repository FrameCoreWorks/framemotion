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
import voices  # noqa: E402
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
        self.assertGreaterEqual(len(data['instruments']), 100)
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


class Performance(unittest.TestCase):
    def test_a_phrase_grows_and_slurs(self):
        p = Score(8, 60).part('p', analog())
        p.notes('1', '@.4~.8 (C4:1 D4 E4) E4 | F4:1@.6 [C4 E4]:3!')
        self.assertEqual([round(e['velocity'], 3) for e in p.events], [0.4, 0.48, 0.56, 0.64, 0.6, round(0.8 * 1.25 * .82, 3), 1.0])
        self.assertEqual([e['slur'] for e in p.events[:4]], [(False, True), (True, True), (True, False), (False, False)])
        p = Score(8, 60).part('p', analog()).notes('1', '(C4:1 C4 _ D4)')
        self.assertEqual([e['slur'][0] for e in p.events], [False, False, False])   # struck again, and after a rest
        with self.assertRaisesRegex(ValueError, "without its"):
            Score(8, 60).part('p', analog()).notes('1', '(C4:1 D4')

    def test_groove_moves_only_the_offbeats_and_every_part_alike(self):
        film = Score(8, 120, groove='shuffle')
        a, b = film.part('a', analog()).steps('1', 'xxxx............', note='C4'), film.part('b', analog(), groove='straight').steps('1', 'xx..............', note='C4')
        n = film.part('n', analog()).notes('1', 'C4:.25 D4 E4 F4 _:3')
        self.assertEqual([round(e['t'], 4) for e in a.events], [0, 0.155, 0.2537, 0.405])
        self.assertEqual([e['t'] for e in a.events], [e['t'] for e in n.events])
        self.assertEqual(b.events[1]['t'], 0.125)

    def test_one_phrase_follows_two_turn_rates_and_a_moved_contact(self):
        guide = (PLUGIN / 'skills/framemotion/references/own-sound.md').read_text(encoding='utf-8')
        code, = (s.split('```')[0] for s in guide.split('```python\n')[1:] if 'def wheel_music(' in s.split('```')[0])
        ns = {}
        exec(code, ns)
        frames = [*range(45, 376, 15), 405]
        for delay in (0, 8):
            film = Score(seconds=9, fps=60)
            moved = frames.copy()
            moved[11] += delay
            ns['wheel_music'](film, moved)
            small, large = film.parts['small'], film.parts['large']
            for part, step in ((small, 3), (large, 6)):
                self.assertEqual([round(e['t'] * film.fps) for e in part.events], moved[step - 1::step])
                start = round(moved[step - 1] * RATE / film.fps)
                samples = part.render()
                self.assertFalse(np.any(samples[:start]))
                self.assertGreater(level(samples[start:start + RATE // 50]), .001)
            self.assertEqual([e['note'] for e in small.events], [e['note'] + 12 for e in large.events] * 2)

    def test_tempo_slows_and_places_follow(self):
        film = Score(20, 60).tempo([('1', 60), ('3', 60), ('4', 30)])
        self.assertAlmostEqual(film.at('3'), 8, places=2)
        self.assertGreater(film.at('4') - film.at('3'), 5)
        self.assertAlmostEqual(film.beats_at(film.at('3.3')), 10, places=3)
        self.assertAlmostEqual(film.lasts(12, 2), 4, places=2)
        p = film.part('p', analog())
        p.notes('4', 'C4:4')
        self.assertAlmostEqual(p.events[0]['seconds'], 8, places=2)
        with self.assertRaisesRegex(ValueError, 'before the first note'):
            film.tempo([('1', 60)])

    def test_fit_finds_the_tempo_of_the_picture(self):
        best = score.fit([1.0, (3.0, 'logo'), (7.0, 'end')], low=100, high=130)[0]
        self.assertEqual((best['bpm'], best['worst_ms']), (120.0, 0))
        self.assertTrue(all(m['place'].endswith('.1') for m in best['moments']))

    def test_a_bowed_note_is_heard_on_the_beat(self):
        slow = np.repeat((np.minimum(1, np.arange(3 * RATE) / (0.16 * RATE)) * np.sin(np.arange(3 * RATE) * 0.0576))[:, None], 2, axis=1)
        with mock.patch.object(orchestra, 'read', return_value=(slow, 0.0, 0)), mock.patch.dict(orchestra._SPEAKS, clear=True):
            film = Score(4, 60)
            x = film.part('v', 'violins', room=0, human=0).notes('2', 'A4:1').render()
        loud = np.sqrt(np.convolve(x[:, 0] ** 2, np.ones(480) / 480, 'same'))
        self.assertAlmostEqual(int(np.argmax(loud > loud.max() / 2)) / RATE, film.at('2'), delta=0.045)


class Voices(unittest.TestCase):
    def test_strings_are_in_tune(self):
        for kind in voices.STRINGS:
            for hz in (82.4, 220.0, 880.0):
                x = voices.string(kind)(hz, 1.2, 0.8, 1)[2400:40000]
                f, s = np.fft.rfftfreq(1 << 19, 1 / RATE), np.abs(np.fft.rfft(x, 1 << 19))
                near = (f > hz * .97) & (f < hz * 1.03)
                self.assertLess(abs(1200 * np.log2(f[near][np.argmax(s[near])] / hz)), 3, (kind, hz))

    def test_every_voice_is_repeatable_and_ends_in_silence(self):
        made = {'string': voices.string(), 'fm': voices.fm(), 'lead': voices.lead(breath=.3, glide=1), 'organ': voices.organ(), 'kick': voices.kick(), 'snare': voices.snare(),
                'clap': voices.clap(), 'hat': voices.hat(), 'tom': voices.tom(), 'rim': voices.rim()}
        for name, voice in made.items():
            x, soft = voice(261.63, .4, .9, 3), voice(261.63, .4, .3, 3)
            self.assertTrue(np.array_equal(x, voice(261.63, .4, .9, 3)), name)
            self.assertTrue(np.all(np.isfinite(x)) and 0.1 < np.abs(x).max() < 1.6, name)
            self.assertGreater(level(x), 1.5 * level(soft), name)
            self.assertLess(np.abs(x[-1]).max(), 0.01, name)

    def test_a_drum_keeps_its_own_tuning(self):
        def low(x):
            return np.fft.rfftfreq(1 << 18, 1 / RATE)[np.argmax(np.abs(np.fft.rfft(x[7200:], 1 << 18)))]
        self.assertAlmostEqual(low(voices.kick(tune=50)(voices.NO_NOTE, 1, .8, 1)), 50, delta=5)
        self.assertAlmostEqual(low(voices.kick(tune=50)(65.4, 1, .8, 1)), 65, delta=6)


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

    def test_lows_go_to_the_middle_and_the_report_names_what_a_phone_loses(self):
        t = np.arange(2 * RATE) / RATE
        wide = np.stack([np.sin(2 * np.pi * 50 * t), -np.sin(2 * np.pi * 50 * t)], axis=1)
        self.assertLess(level(score.low_to_the_middle(wide)), 0.3 * level(wide))
        bright = np.stack([np.sin(2 * np.pi * 2000 * t), -np.sin(2 * np.pi * 2000 * t)], axis=1)
        self.assertGreater(level(score.low_to_the_middle(bright)), 0.98 * level(bright))
        f = Score(3, 120)
        f.part('sub', score.sub(), level=0, room=0).notes('1', 'E1:4')
        f.part('warm', score.sub(), level=0, room=0, drive=.8).notes('1', 'E2:4')
        with tempfile.TemporaryDirectory() as tmp, mock.patch('builtins.print'):
            self.assertIn('sub', f.render(os.path.join(tmp, 'x.wav'))['nearly_gone_on_a_phone_db'])

    def test_words_push_the_music_down_and_leave_the_effects(self):
        def film(speak):
            f = Score(4, 60, space='booth')
            f.part('pad', analog(), level=0, room=0, human=0).notes('1', 'C4:1 D4 E4 F4')
            f.part('fx', room=0).sound(2.2, strike('wood', .8))
            return f.words([(1.5, 3.0)], dip=12) if speak else f
        with tempfile.TemporaryDirectory() as tmp, mock.patch('builtins.print'):
            report = film(True).render(os.path.join(tmp, 'x.wav'), split=True)
            self.assertEqual(sorted(p.name for p in pathlib.Path(tmp).iterdir()), ['x-effects.wav', 'x-music.wav', 'x.wav'])
        self.assertEqual(report['lead_notes_over_words'], {'part': 'pad', 'notes': 1, 'at': [2.0]})
        loud, quiet = film(False).mix()[1], film(True).mix()[1]
        here = slice(int(1.6 * RATE), int(2.9 * RATE))
        self.assertAlmostEqual(20 * np.log10(level(quiet['pad'][here]) / level(loud['pad'][here])), -12, delta=.1)
        self.assertTrue(np.array_equal(quiet['fx'], loud['fx']))
        self.assertTrue(np.array_equal(quiet['pad'][:RATE], loud['pad'][:RATE]))

    def test_force_is_louder_and_brighter(self):
        def held(force):
            f = Score(3, 120)
            return f.part('p', analog(6000), room=0, human=0).notes('1', 'C3:4').move('force', [(0, force), (3, force)])
        self.assertGreater(centre(held(1)._shape(held(1).render())[:, 0]), centre(held(.3)._shape(held(.3).render())[:, 0]))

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

    def test_brush_follows_the_move_and_leaves_the_contact_clear(self):
        guide = (SOUND.parent.parent / 'references/own-sound.md').read_text(encoding='utf-8')
        examples = re.findall(r'```python\n(.*?)\n```', guide, re.S)
        rustle = next((source for source in examples if 'def rustle(' in source), None)
        self.assertIsNotNone(rustle)
        scope = {}
        exec(rustle, scope)
        latch, release = scope['fx'].events
        self.assertEqual(latch['t'], release['t'])
        self.assertEqual(len(release['clip']), 48 * RATE // 60)
        brush = scope['rustle']
        for fps in (30, 60):
            t = np.linspace(0, 1, fps + 1)
            edge = 40 * t ** 2 * (3 - 2 * t)
            sound = brush(edge, fps, full_speed=60)
            self.assertEqual(len(sound), RATE)
            self.assertLess(level(sound[:RATE // 20]), level(sound) / 4)
            self.assertLess(level(sound[-RATE // 20:]), level(sound) / 4)
            self.assertGreater(level(sound[RATE // 4:3 * RATE // 4]), 0.01)
            np.testing.assert_allclose(brush(-edge / 4, fps, 60), sound / 4, atol=1e-6)
            self.assertTrue(np.all(brush(t * 0, fps, 60) == 0))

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
