"""Sound listening tools (framemotion/assets/sound-listen): listen.py measures and critiques, place_sfx.py lays samples on frames."""
import importlib.util
import json
import math
import os
import pathlib
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
import wave

PLUGIN = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion'
KIT = PLUGIN / 'skills/framemotion/assets/sound-listen'
SR = 48000
HAVE_FFMPEG = shutil.which('ffmpeg') is not None and shutil.which('ffprobe') is not None


def load(name):
    sys.path.insert(0, str(KIT))
    spec = importlib.util.spec_from_file_location(name, KIT / f'{name}.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def write_wav(path, samples):
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', max(-32767, min(32767, int(s * 32767)))) for s in samples))


def clicks(times, seconds, amp=0.8, hz=1800, decay=0.05):
    """short decaying tones whose attack starts exactly at each time"""
    out = [0.0] * int(seconds * SR)
    for t in times:
        i0 = int(round(t * SR))
        for k in range(int(decay * 5 * SR)):
            if i0 + k < len(out):
                out[i0 + k] += amp * math.exp(-k / (decay * SR)) * math.sin(2 * math.pi * hz * k / SR)
    return out


def cut_video(path, seconds=4.0):
    """a silent 30 fps video with hard colour cuts at 1.0, 2.0 and 3.0 s"""
    cmd = ['ffmpeg', '-v', 'error', '-y']
    for c in ['red', 'blue', 'green', 'yellow']:
        cmd += ['-f', 'lavfi', '-i', f'color=c={c}:s=160x90:r=30:d=1']
    cmd += ['-filter_complex', '[0][1][2][3]concat=n=4:v=1:a=0', '-pix_fmt', 'yuv420p', '-an', str(path)]
    subprocess.run(cmd, check=True, capture_output=True)


@unittest.skipUnless(HAVE_FFMPEG, 'FFmpeg and FFprobe are required')
class ListenTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.listen = load('listen')
        cls.tmp = tempfile.TemporaryDirectory()
        cls.dir = pathlib.Path(cls.tmp.name)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_loudness_of_a_sine_matches_the_standard(self):
        # a 997 Hz sine at -20 dBFS peak is about -23 LUFS mono-in-stereo-less; the tool must land within 1 LU of the K-weighted figure
        p = self.dir / 'sine.wav'
        write_wav(p, [0.1 * math.sin(2 * math.pi * 997 * k / SR) for k in range(SR * 5)])
        lufs = self.listen.integrated_lufs(self.listen.decode(str(p), weighted=True))
        self.assertAlmostEqual(lufs, -23.0 - 0.0, delta=1.5)

    def test_zooming_in_on_one_contact_needs_no_loudness_swell(self):
        audio, cues = self.dir / 'note.wav', self.dir / 'note.json'
        write_wav(audio, clicks([1], 2))
        cues.write_text('[1]')
        run = subprocess.run([sys.executable, str(KIT / 'listen.py'), 'timeline', str(audio),
                              '--from', '0.95', '--to', '1.05', '--cues', str(cues), '--json'],
                             text=True, capture_output=True)
        self.assertEqual(run.returncode, 0, run.stderr)
        window = json.loads(run.stdout)
        self.assertEqual(window['measure']['duration_s'], 0.1)
        self.assertEqual(window['swells'], [])
        self.assertEqual([row['t'] for row in window['sync']['rows']], [0.05])

    def test_onsets_land_on_the_planted_times(self):
        times = [0.5, 1.2, 2.0, 2.6, 3.4]
        p = self.dir / 'clicks.wav'
        write_wav(p, clicks(times, 4.5))
        a = self.listen.analyse(str(p))
        found = [float(t) for t in a['onsets']]
        for t in times:
            self.assertTrue(any(abs(f - t) < 0.01 for f in found), f'no onset near {t}: {found}')

    def test_sync_against_cuts_is_scored(self):
        v = self.dir / 'cuts.mp4'
        cut_video(v)
        good = self.dir / 'good.wav'
        write_wav(good, clicks([1.0, 2.0, 3.0], 4.0))
        late = self.dir / 'late.wav'
        write_wav(late, clicks([1.35, 2.35, 3.35], 4.0))
        sg = self.listen.sync_of(self.listen.analyse(str(good), video=str(v)))
        sl = self.listen.sync_of(self.listen.analyse(str(late), video=str(v)))
        self.assertGreaterEqual(sg['with_onset'], 0.99)
        self.assertLess(sl['with_onset'], 0.5)

    def test_one_frame_uses_the_picture_rate_even_with_explicit_cues(self):
        cues = [0.5, 1.0, 1.5]
        audio = self.dir / 'offset.wav'
        write_wav(audio, clicks([t + 0.027 for t in cues], 2))
        video = self.dir / 'clock.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=s=80x60:r=60:d=2',
                        '-i', str(audio), '-c:a', 'aac', str(video)], check=True)
        for source, picture, window, fraction in ((video, None, 16.7, 0), (audio, video, 16.7, 0), (audio, None, 40, 1)):
            with self.subTest(source=source, picture=picture):
                a = self.listen.analyse(str(source), video=str(picture) if picture else None, cues=cues)
                result = self.listen.sync_of(a)
                self.assertEqual(result['frame_ms'], window)
                self.assertEqual(result['with_onset'], 1)
                self.assertEqual(result['on_frame'], fraction)
                self.assertEqual([r['verdict'] for r in result['rows']], ['OK' if fraction else 'near'] * 3)

    def test_detected_cuts_and_explicit_cues_share_the_first_picture_clock(self):
        video = self.dir / 'two-pictures.mp4'
        source = "color=black:s=96x54:r=60:d=2,drawbox=t=fill:color=white:enable='between(n,31,60)+gte(n,91)'"
        # The second stream is larger and marked default. Its still image is at a different rate.
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', source,
                        '-f', 'lavfi', '-i', 'color=gray:s=160x90:r=24:d=2', '-map', '0:v', '-map', '1:v',
                        '-disposition:v:0', '0', '-disposition:v:1', 'default', str(video)], check=True)
        audio = self.dir / 'one-frame-early.wav'
        write_wav(audio, clicks([0.5, 1, 1.5], 2))
        exact = [n / 60 for n in (31, 61, 91)]
        for cues in (None, exact):
            a = self.listen.analyse(str(audio), video=str(video), cues=cues)
            sync = self.listen.sync_of(a)
            self.assertEqual(a['targets'], exact)
            self.assertEqual(sync['on_frame'], 1)
            self.assertEqual([r['verdict'] for r in sync['rows']], ['OK'] * 3)

    def test_cover_art_cannot_supply_the_picture_rate(self):
        audio, covered = self.dir / 'track.wav', self.dir / 'album.m4a'
        cues = [0.5, 1, 1.5]
        write_wav(audio, clicks([t + 0.026 for t in cues], 2))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(audio), '-f', 'lavfi', '-i',
                        'color=red:s=64x64:r=1:d=1', '-map', '0:a', '-map', '1:v', '-c:a', 'aac', '-c:v', 'png',
                        '-disposition:v', 'attached_pic', str(covered)], check=True)
        disposition = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v',
                                               '-show_entries', 'stream_disposition=attached_pic',
                                               '-of', 'csv=p=0', str(covered)], text=True)
        self.assertEqual(disposition.strip(), '1')
        a = self.listen.analyse(str(covered), cues=cues)
        self.assertFalse(a['info']['has_video'])
        sync = self.listen.sync_of(a)
        self.assertEqual(sync['frame_ms'], 40)
        self.assertEqual(sync['on_frame'], 1)

    def test_a_frame_includes_its_boundary_and_preserves_fractional_rates(self):
        np = self.listen.np
        for fps in (24, 30, 60000/1001):
            targets = [0.5, 1.0, 1.5]
            onsets = np.array(targets) + np.array([-1, 1, 1.01]) / fps
            result = self.listen.sync_of(dict(fps=fps, targets=targets, onsets=onsets, hits=[], swells=[],
                                              tf=[], lf=[], beats=[], duration=2))
            self.assertEqual(result['frame_ms'], round(1000 / fps, 1))
            self.assertEqual(result['on_frame'], 0.67)
            self.assertEqual([r['verdict'] for r in result['rows']], ['OK', 'OK', 'near'])

    def test_check_flags_clipping_and_clears_clean_audio(self):
        loud = self.dir / 'loud.wav'
        write_wav(loud, [max(-1, min(1, 3 * math.sin(2 * math.pi * 440 * k / SR))) for k in range(SR * 3)])
        quiet = self.dir / 'quiet.wav'
        write_wav(quiet, clicks([0.5, 1.5], 3.0, amp=0.3))
        self.assertFalse(self.listen.check_of(str(loud))['clean'])
        self.assertFalse(any('clip' in f['text'].lower() for f in self.listen.check_of(str(quiet))['findings']))

    def test_cli_exit_codes(self):
        p = self.dir / 'cli.wav'
        write_wav(p, clicks([0.5, 1.5], 3.0))
        ok = subprocess.run([sys.executable, str(KIT / 'listen.py'), 'measure', str(p), '--json'], capture_output=True, text=True)
        self.assertEqual(ok.returncode, 0, ok.stderr)
        self.assertIn('lufs_i', json.loads(ok.stdout))
        bad = subprocess.run([sys.executable, str(KIT / 'listen.py'), 'measure', str(self.dir / 'nope.wav')], capture_output=True, text=True)
        self.assertEqual(bad.returncode, 3)

    def test_earshot_commands_are_handed_to_toolbox_and_never_run_an_engine(self):
        # listen.py never resolves or starts an Earshot engine; those readings come from FrameMotion's own Earshot
        # launcher (P11, 2026-11-16; before that, Toolbox's). llm and mcp stay refused.
        env = {'EARSHOT_BIN': str(self.dir / 'earshot'), 'EARSHOT_NATIVE_ROOT': str(self.dir)}
        (self.dir / 'earshot').write_text('#!/bin/sh\nexit 0\n')
        with mock.patch.object(self.listen.subprocess, 'call') as call, \
                mock.patch.object(self.listen.subprocess, 'run') as run, mock.patch.dict(os.environ, env):
            for argv in (['describe', 'a.wav'], ['kit', 'render', 'k.json'], ['doctor', '--fetch'],
                         ['match', 'a.wav', 'x', '--earshot', str(self.dir / 'earshot')]):
                self.assertEqual(self.listen.main(argv), 4, argv)
            self.assertEqual(self.listen.main(['llm', 'a.wav']), 2)
            self.assertEqual(self.listen.main(['mcp']), 2)
        call.assert_not_called()
        run.assert_not_called()
        r = subprocess.run([sys.executable, str(KIT / 'listen.py'), 'describe', 'a.wav'], capture_output=True, text=True)
        self.assertEqual(r.returncode, 4)
        self.assertIn('assets/earshot/scripts/runtime.py', r.stderr)
        source = open(KIT / 'listen.py', encoding='utf-8').read()
        for gone in ('find_earshot', 'EARSHOT_BIN', '.framecore-studio/extensions/earshot', 'earshot-audio', 'EARSHOT_HOME'):
            self.assertNotIn(gone, source)

    def test_critique_reports_partial_without_earshot(self):
        p = self.dir / 'crit.wav'
        write_wav(p, clicks([0.5, 1.0, 1.5, 2.0], 3.0, amp=0.5))
        r = subprocess.run([sys.executable, str(KIT / 'listen.py'), 'critique', str(p)], capture_output=True, text=True)
        self.assertIn(r.returncode, (0, 1), r.stderr)
        self.assertIn('NOT MEASURED HERE', r.stdout)

    def test_sustained_sound_is_not_silence_or_an_attack(self):
        p = self.dir / 'sustain.wav'
        write_wav(p, [0.125 * math.sin(2 * math.pi * 400 * k / SR) for k in range(4 * SR)])
        a = self.listen.analyse(str(p), cues=[1, 2, 3])
        sy = self.listen.sync_of(a)
        self.assertEqual(sy['no_sound'], [])
        self.assertEqual(sy['with_onset'], 0)
        self.assertEqual(sy['no_new_attack'], [1, 2, 3])
        for row in sy['rows']:
            self.assertEqual(row['verdict'], 'signal')
            self.assertIsNone(row['offset_ms'])
            self.assertAlmostEqual(row['rms_dbfs'], -21.1, delta=0.1)
        report = self.listen.critique_of(a, self.listen.measure_of(a), sy)
        self.assertNotIn('no sound at all', ' '.join(report['actions']))
        self.assertIn('no new attack', ' '.join(report['actions']))

    def test_fallback_checks_both_channels_and_only_the_samples_at_the_cue(self):
        np = self.listen.np
        x = np.zeros((SR, 2))
        x[:SR // 20] = (0.01, -0.01)
        x[SR // 2 - SR // 20 - 1] = 0.2
        x[SR // 2 + SR // 20] = 0.2
        x[-SR // 20:] = 0.000001
        tf = np.arange(0.05, 1, 0.02)
        result = self.listen.sync_of(dict(x=x, targets=[0, 0.5, 0.99], onsets=[], hits=[], swells=[],
                                          tf=tf, lf=np.full_like(tf, -40), beats=[], duration=1))
        self.assertEqual([r['verdict'] for r in result['rows']], ['signal', 'no sound', 'signal'])
        self.assertEqual(result['rows'][0]['rms_dbfs'], -40)
        self.assertLess(result['rows'][2]['rms_dbfs'], -115)
        self.assertEqual(result['no_sound'], [0.5])
        self.assertEqual(result['no_new_attack'], [0, 0.5, 0.99])

    def test_mono_amplitude_peak_and_loudness_are_not_attenuated(self):
        p = self.dir / 'mono-reference.wav'
        write_wav(p, [0.5 * math.sin(2 * math.pi * 997 * k / SR) for k in range(SR * 5)])
        x = self.listen.decode(str(p))
        self.assertAlmostEqual(float(abs(x).max()), 0.5, delta=0.0001)
        self.assertAlmostEqual(self.listen.true_peak_dbtp(str(p)), -6.02, delta=0.1)
        # Mono energy must not be doubled merely to represent it with two columns.
        self.assertAlmostEqual(self.listen.integrated_lufs(self.listen.decode(str(p), weighted=True)), -9.03, delta=0.3)
        clipped = self.dir / 'mono-clipped.wav'
        write_wav(clipped, [max(-1, min(1, 3 * math.sin(2 * math.pi * 440 * k / SR))) for k in range(SR)])
        self.assertIn('clipping', [f['kind'] for f in self.listen.check_of(str(clipped))['findings']])

    def test_first_audio_stream_is_used_even_when_second_is_default(self):
        first, second = self.dir / 'first.wav', self.dir / 'second.wav'
        write_wav(first, [0.1 * math.sin(2 * math.pi * 997 * k / SR) for k in range(SR * 3)])
        write_wav(second, [0.8 * math.sin(2 * math.pi * 220 * k / SR) for k in range(SR * 3)])
        p = self.dir / 'two-audio-streams.mka'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(first), '-i', str(second),
                        '-map', '0:a:0', '-map', '1:a:0', '-c:a', 'pcm_s16le',
                        '-disposition:a:0', '0', '-disposition:a:1', 'default', str(p)], check=True, capture_output=True)
        self.assertAlmostEqual(float(abs(self.listen.decode(str(p))).max()), 0.1, delta=0.0001)
        self.assertAlmostEqual(self.listen.true_peak_dbtp(str(p)), -20.0, delta=0.1)
        self.assertAlmostEqual(self.listen.integrated_lufs(self.listen.decode(str(p), weighted=True)), -23.0, delta=0.3)
        m = self.listen.measure_of(self.listen.analyse(str(p)))
        self.assertEqual(m['audio_stream_index'], 0)
        self.assertEqual(m['audio_stream_count'], 2)
        self.assertEqual(m['source_channels'], 1)

    def test_tempo_grid_rounding_stays_inside_flux(self):
        flux = self.listen.np.zeros(1206)
        flux[::100] = 1.0
        bpm, beats = self.listen.tempo_of(flux)
        self.assertEqual(bpm, 120.0)
        self.assertTrue(beats)
        self.assertTrue(all(0 <= t < len(flux) * self.listen.HOP / SR for t in beats))

    def test_custom_profile_does_not_use_launch_loudness_or_labels(self):
        p = self.dir / 'quiet-reference.wav'
        write_wav(p, [0.01 * math.sin(2 * math.pi * 997 * k / SR) for k in range(SR * 5)])
        a = self.listen.analyse(str(p))
        m = self.listen.measure_of(a)
        ref = self.listen.ref_from_profile({'metrics': {'lufs_i': {'min': -44.0, 'median': -43.0, 'max': -42.0}}})
        c = self.listen.critique_of(a, m, None, ref)
        rows = {r['key']: r for r in c['rows']}
        self.assertEqual(rows['lufs_i']['status'], 'ok')
        self.assertEqual(rows['lra']['status'], 'n.a.')
        self.assertNotIn('launch', c['verdict'])
        self.assertEqual(c['tips'], [])
        high = dict(m, lufs_i=-30.0, true_peak=0.5)
        bad = self.listen.critique_of(a, high, None, ref)
        self.assertEqual(next(r for r in bad['rows'] if r['key'] == 'true_peak')['status'], 'high')
        actions = ' '.join(bad['actions'])
        self.assertIn('-43', actions)
        self.assertNotIn('-14 LUFS', actions)
        self.assertNotIn('launch', actions)

    def test_invalid_profiles_are_input_errors(self):
        invalid = [None, {}, {'metrics': {}}, {'metrics': {'unknown': {'min': 0, 'median': 1, 'max': 2}}},
                   {'metrics': {'lufs_i': {'min': -10, 'median': -20, 'max': 0}}},
                   {'metrics': {'lufs_i': {'min': -20, 'median': float('nan'), 'max': 0}}},
                   {'metrics': {'lufs_i': {'min': -20, 'median': -10, 'max': float('inf')}}},
                   {'metrics': {'lufs_i': {'min': -20, 'max': 0}}},
                   {'metrics': {'lufs_i': {'min': False, 'median': 1, 'max': 2}}}]
        for profile in invalid:
            with self.subTest(profile=profile), self.assertRaises(self.listen.InputError):
                self.listen.ref_from_profile(profile)
        with self.assertRaises(self.listen.InputError):
            self.listen.profile_of([])
        p = self.dir / 'invalid-profile.json'
        p.write_text(json.dumps({'metrics': {}}))
        wav = self.dir / 'profile-cli.wav'
        write_wav(wav, clicks([0.5], 1.0))
        result = subprocess.run([sys.executable, str(KIT / 'listen.py'), 'critique', str(wav), '--profile', str(p)], capture_output=True, text=True)
        self.assertEqual(result.returncode, 3, result.stdout + result.stderr)


@unittest.skipUnless(HAVE_FFMPEG, 'FFmpeg and FFprobe are required')
class PlaceSfxTests(unittest.TestCase):
    def test_samples_land_on_the_cue_and_peak_stays_under_ceiling(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = pathlib.Path(tmp)
            v = d / 'v.mp4'
            cut_video(v)
            write_wav(d / 'hit.wav', [0.0] * 2400 + clicks([0.0], 0.6, amp=0.9)[:SR // 2])  # 50 ms of silence before the attack
            cues = [{'t': 1.0, 'file': 'hit.wav', 'align': 'onset', 'label': 'cut1'}, {'frame': 60, 'fps': 30, 'file': 'hit.wav', 'align': 'onset', 'label': 'cut2'}]
            (d / 'cues.json').write_text(json.dumps(cues))
            out = d / 'out.mp4'
            r = subprocess.run([sys.executable, str(KIT / 'place_sfx.py'), '--video', str(v), '--cues', str(d / 'cues.json'), '--out', str(out), '--json'],
                               capture_output=True, text=True, cwd=d)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            res = json.loads(r.stdout)
            self.assertTrue(res['all_on_time'])
            self.assertLessEqual(res['true_peak_dbtp'], -0.9)
            self.assertTrue(out.exists())

    def test_a_loudness_target_is_reached_or_reported(self):
        # 2026-10-31 Codex retest: a -14 LUFS target ended at -16.7 LUFS with exit 0 and no word about it.
        with tempfile.TemporaryDirectory() as tmp:
            d = pathlib.Path(tmp)
            v = d / 'v.mp4'
            cut_video(v)
            write_wav(d / 'hit.wav', clicks([0.0], 0.6, amp=0.9)[:SR // 2])
            (d / 'cues.json').write_text(json.dumps([{'t': t, 'file': 'hit.wav', 'label': f'cut{t}'} for t in (1.0, 2.0, 3.0)]))
            for target, expected in ((-30, 0), (-6, 2)):
                with self.subTest(target=target):
                    r = subprocess.run([sys.executable, str(KIT / 'place_sfx.py'), '--video', str(v), '--cues', str(d / 'cues.json'),
                                        '--out', str(d / f'o{-target}.mp4'), '--target-lufs', str(target), '--json'],
                                       capture_output=True, text=True, cwd=d)
                    res = json.loads(r.stdout)
                    self.assertEqual(res['target_met'], abs(res['lufs_i'] - target) <= 1.0, res)
                    self.assertEqual(r.returncode, expected, r.stdout + r.stderr)
                    self.assertLessEqual(res['true_peak_dbtp'], -0.9)

    def test_missing_sample_is_an_input_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = pathlib.Path(tmp)
            v = d / 'v.mp4'
            cut_video(v)
            (d / 'cues.json').write_text(json.dumps([{'t': 1.0, 'file': 'absent.wav'}]))
            r = subprocess.run([sys.executable, str(KIT / 'place_sfx.py'), '--video', str(v), '--cues', str(d / 'cues.json'), '--out', str(d / 'o.mp4')],
                               capture_output=True, text=True, cwd=d)
            self.assertEqual(r.returncode, 3)


if __name__ == '__main__':
    unittest.main()
