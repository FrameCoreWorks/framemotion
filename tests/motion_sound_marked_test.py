"""A moment the user marks on supplied footage must sound (motion-sound/generate.py, sound.py).

Found in the 2026-10-16 test reel: two of three sound designs chose a silent landing, so the landing the user marked
on the hook rendered nothing and the mix failed its timing check as missing."""
import pathlib
import sys
import unittest
from unittest import mock

SOUND = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion' / 'skills/framemotion/assets/motion-sound'
sys.path.insert(0, str(SOUND))
import generate  # noqa: E402

EDITORIAL = {'moods': {'editorial': 1.0, 'calm': 0.45, 'technical': 0.3}, 'pace': 'medium'}


def landing_kinds(audible, seeds=range(60)):
    return {generate.design_effects(EDITORIAL, seed, 'A major', None, None, audible)[0]['landing']['kind'] for seed in seeds}


class SoloTiming(unittest.TestCase):
    def test_solo_windows_keep_absolute_hits_failures_and_the_mix(self):
        import numpy as np
        import sound
        cues = [{'frame': at, 'sound': kind, 'gain': gain, 'pan': .4}
                for at, kind, gain in [(0, 'whoosh', -5), (7, 'click', -3), (7, 'pop', -90),
                                       (25, 'impact', -2), (27, 'riser', -3), (49, 'whoosh', -6)]]
        score = {'fps': {'num': 25, 'den': 1}, 'totalFrames': 50, 'sfx': cues, 'soundDesign': {'seed': 312}}
        expected = []
        for index, cue in enumerate(cues):
            dry, _, hits = sound.render_effects(score, [cue], [index])
            expected.extend(sound.check_hits(dry, hits))
        self.assertTrue(expected[2]['missing'])
        plain = sound.full_mix(score, '.')
        actual = []
        with mock.patch.object(sound, 'render_cue', wraps=sound.render_cue) as rendered:
            checked = sound.full_mix(score, '.', solo_checks=actual)
            self.assertEqual(rendered.call_count, len(cues))
        self.assertEqual(plain[2], checked[2])
        for i in (0, 1, 3):
            np.testing.assert_array_equal(plain[i], checked[i])
        self.assertEqual(expected, actual)
        self.assertEqual(sound.timing_check(score), sound.summarize(expected))
        self.assertFalse(sound.summarize(actual)['all_ok'])


class MarkedLanding(unittest.TestCase):
    def test_an_editorial_video_can_choose_a_silent_landing(self):
        self.assertIn('none', landing_kinds(()))

    def test_a_marked_landing_is_never_designed_silent(self):
        kinds = landing_kinds({'landing'})
        self.assertNotIn('none', kinds)
        self.assertTrue(kinds)


if __name__ == '__main__':
    unittest.main()
