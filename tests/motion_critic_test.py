"""Blind critic and verifier (owner approval 2026-12-03): the reviewer cuts its own frames from the render, sees the
safe zones and the smallest text size, every point of the critique gets a verifier's verdict, and a stage has at
most two rounds, each logged."""
import hashlib
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest

PLUGIN = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion'
SCRIPT = PLUGIN / 'skills/framemotion/assets/motion-critic/critic.py'
FFMPEG = shutil.which('ffmpeg') and shutil.which('ffprobe')


def run(*args):
    return subprocess.run([sys.executable, '-B', str(SCRIPT), *map(str, args)], capture_output=True, text=True)


class CriticTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.tmp = pathlib.Path(self.dir.name)
        self.brief = self.tmp / 'brief.md'
        self.brief.write_text('9:16 reel, 3 s, red then blue')
        self.video = self.tmp / 'render.mp4'
        self.video.write_bytes(b'render')
        self.log = self.tmp / 'log' / 'critic-log.jsonl'

    def tearDown(self):
        self.dir.cleanup()

    def write(self, name, data):
        path = self.tmp / name
        path.write_text(json.dumps(data))
        return path

    def critique(self, score=6, ids=('F1', 'F2', 'F3')):
        # A small packet fixture for log tests. The integration test below decodes real frames.
        findings = [{'id': i, 'time': 1.0, 'severity': 'error', 'what': 'Headline cut at the edge'} for i in ids]
        frame = self.tmp / 'sample.jpg'
        frame.write_bytes(b'frame')
        manifest = self.write('critic-packet.json', {
            'role': 'verifier' if ids else 'critic', 'video': {'sha256': hashlib.sha256(self.video.read_bytes()).hexdigest()},
            'findings': findings, 'targets': {i: [0] for i in ids}, 'missed_times': [],
            'frames': [{'file': frame.name, 'index': 0}], 'hashes': {frame.name: hashlib.sha256(frame.read_bytes()).hexdigest()}})
        self.ticket = hashlib.sha256(manifest.read_bytes()).hexdigest()[:16]
        return self.write('critic.json', {'packet': self.ticket, 'score': score, 'findings': findings})

    def verdicts(self, score=8, **verdicts):
        return self.write('verifier.json', {'packet': self.ticket, 'score': score, 'verdicts': [
            {'id': i, 'verdict': v, 'note': 'Checked the right edge at 1 s'} for i, v in verdicts.items()]})

    def record(self, *args):
        return run('record', '--video', self.video, *args)

    # Recording rounds

    def test_all_fixed_with_a_good_score_passes(self):
        out = self.record('--stage', 3, '--critic', self.critique(), '--verifier',
                  self.verdicts(F1='fixed', F2='fixed', F3='fixed'), '--log', self.log)
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(json.loads(out.stdout)['outcome'], 'pass')
        self.assertIn('| 3 | 1 | 6 | 8 | 3/3 |', self.log.with_suffix('.md').read_text())

    def test_a_partial_fix_needs_another_round_then_stops(self):
        critic = self.critique()
        first = self.record('--stage', 3, '--critic', critic, '--verifier',
                    self.verdicts(F1='fixed', F2='partial', F3='still_there'), '--log', self.log)
        self.assertEqual(first.returncode, 1)
        entry = json.loads(first.stdout)
        self.assertEqual((entry['outcome'], entry['partial'], entry['still_there']), ('fix_again', ['F2'], ['F3']))
        second = self.record('--stage', 3, '--critic', critic, '--verifier',
                     self.verdicts(F1='fixed', F2='fixed', F3='still_there'), '--log', self.log)
        self.assertEqual(json.loads(second.stdout)['outcome'], 'show_with_weak_spots')
        third = self.record('--stage', 3, '--critic', critic, '--verifier',
                    self.verdicts(F1='fixed', F2='fixed', F3='fixed'), '--log', self.log)
        self.assertEqual(third.returncode, 2)
        self.assertIn('already had 2 rounds', third.stderr)
        # Another stage has its own two rounds.
        other = self.record('--stage', 4, '--critic', critic, '--verifier',
                    self.verdicts(F1='fixed', F2='fixed', F3='fixed'), '--log', self.log)
        self.assertEqual(other.returncode, 0, other.stderr)

    def test_every_point_needs_a_verdict_from_a_verifier(self):
        missing = self.record('--stage', 1, '--critic', self.critique(), '--log', self.log)
        self.assertEqual(missing.returncode, 2)
        self.assertIn('separate verifier', missing.stderr)
        partial = self.record('--stage', 1, '--critic', self.critique(), '--verifier',
                      self.verdicts(F1='fixed', F2='fixed'), '--log', self.log)
        self.assertEqual(partial.returncode, 2)
        self.assertIn('no verdict for F3', partial.stderr)
        wrong = self.record('--stage', 1, '--critic', self.critique(), '--verifier',
                    self.verdicts(F1='fixed', F2='fixed', F3='looks fine'), '--log', self.log)
        self.assertEqual(wrong.returncode, 2)
        self.assertFalse(self.log.exists(), 'an invalid round is not logged')

    def test_a_low_score_must_name_the_weak_spots(self):
        out = self.record('--stage', 1, '--critic', self.critique(score=5, ids=()), '--log', self.log)
        self.assertEqual(out.returncode, 2)
        clean = self.record('--stage', 1, '--critic', self.critique(score=9, ids=()), '--log', self.log)
        self.assertEqual(json.loads(clean.stdout)['outcome'], 'pass')

    def test_all_fixed_but_a_low_score_does_not_pass(self):
        out = self.record('--stage', 2, '--critic', self.critique(), '--verifier',
                  self.verdicts(score=6, F1='fixed', F2='fixed', F3='fixed'), '--log', self.log)
        self.assertEqual(json.loads(out.stdout)['outcome'], 'fix_again')

    def test_no_pass_for_stale_or_unobserved_repairs(self):
        critic = self.critique(8, ('F1',))
        answer = self.verdicts(F1='fixed')
        args = ('--stage', 3, '--critic', critic, '--verifier', answer, '--log', self.log)
        original = json.loads(answer.read_text())
        for bad in (dict(original, packet='old'), dict(original, verdicts=[{'id': 'F1', 'verdict': 'fixed', 'note': ' '}])):
            self.write(answer.name, bad)
            self.assertEqual(self.record(*args).returncode, 2)
        self.write(answer.name, original)
        for source in (self.video, self.tmp / 'sample.jpg'):
            before = source.read_bytes()
            source.write_bytes(b'changed')
            self.assertEqual(self.record(*args).returncode, 2)
            source.write_bytes(before)
        self.assertFalse(self.log.exists())
        self.verdicts(F1='unverified')
        self.assertEqual(json.loads(self.record(*args).stdout)['unverified'], ['F1'])

    @unittest.skipUnless(FFMPEG, 'ffmpeg and ffprobe are needed')
    def test_partial_moved_and_clean_flash(self):
        critic = self.write('finding.json', {'score': 8, 'findings': [
            {'id': 'F1', 'time': 3.24, 'severity': 'error', 'what': 'white flash'}]})
        for frame, flash, mapping in [(81, True, ['--same-timing']), (87, True, ['--at', 'F1=3.48']), (87, False, ['--at', 'F1=3.48'])]:
            folder = self.tmp / f'check-{frame}-{flash}'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=black:s=320x180:r=25:d=6', '-vf',
                            f"drawbox=x=144:y=81:w=32:h=18:color=white:t=fill:enable='eq(n,{frame if flash else 999})'",
                            str(self.video)], check=True)
            args = ('packet', self.video, '--brief', self.brief, '--findings', critic)
            if frame == 81:
                for n, flags in enumerate(([], ['--at', 'F1=7'], ['--at', 'F2=1'])):
                    bad = run(*args, '--out', self.tmp / f'bad-{n}', *flags)
                    self.assertEqual(bad.returncode, 2)
                    self.assertIn('outside' if n == 1 else 'map every', bad.stderr)
            result = run(*args, '--out', folder, *mapping)
            self.assertEqual(result.returncode, 0, result.stderr)
            manifest = folder / 'critic-packet.json'
            data = json.loads(manifest.read_text())
            self.assertEqual(data['targets']['F1'], [frame - 1, frame, frame + 1])
            paths = [folder / f['file'] for f in data['frames'] if f['index'] in data['targets']['F1']]
            pixels = [subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-vf', 'crop=2:2:160:90,format=gray',
                                               '-f', 'rawvideo', '-'])[0] for path in paths]
            self.assertEqual([v > 128 for v in pixels], [False, flash, False])
            ticket = hashlib.sha256(manifest.read_bytes()).hexdigest()[:16]
            self.assertIn(ticket, (folder / 'VERIFY.md').read_text())
            answer = self.write(folder / 'verifier.json', {'packet': ticket, 'score': 8, 'verdicts': [
                {'id': 'F1', 'verdict': 'partial' if flash else 'fixed', 'note': f'Centre pixels {pixels}'}]})
            result = self.record('--stage', 4, '--critic', critic, '--verifier', answer, '--log', folder / 'round.jsonl')
            self.assertEqual(result.returncode, int(flash), result.stderr)
            self.assertEqual(json.loads(result.stdout)['outcome'], 'fix_again' if flash else 'pass')

    @unittest.skipUnless(FFMPEG, 'ffmpeg and ffprobe are needed')
    def test_variable_rate_last_finding_uses_decoded_time(self):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=black:s=160x90:r=25:d=4',
                        '-vf', "setpts='if(lt(N,48),N,48+(N-48)*2)'", '-fps_mode', 'vfr', str(self.video)], check=True)
        folder = self.tmp / 'vfr'
        result = run('packet', self.video, '--brief', self.brief, '--out', folder, '--findings',
                     self.critique(8, ('F1',)), '--at', 'F1=6')
        self.assertEqual(result.returncode, 0, result.stderr)
        data = json.loads((folder / 'critic-packet.json').read_text())
        self.assertEqual(data['targets']['F1'], [98, 99])
        self.assertEqual(data['frames'][-1]['time'], 6.0)

    # Packets

    @unittest.skipUnless(FFMPEG, 'ffmpeg and ffprobe are needed')
    def test_packet_cuts_its_own_frames_with_zones_and_no_builder_notes(self):
        video = self.tmp / 'reel.mp4'
        made = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i',
                               'color=c=red:s=180x320:r=10:d=1.5', '-f', 'lavfi', '-i',
                               'color=c=blue:s=180x320:r=10:d=1.5', '-filter_complex', '[0][1]concat=n=2:v=1',
                               '-pix_fmt', 'yuv420p', str(video)], capture_output=True, text=True)
        self.assertEqual(made.returncode, 0, made.stderr)
        out = self.tmp / 'round-1'
        result = run('packet', video, '--brief', self.brief, '--out', out)
        self.assertEqual(result.returncode, 0, result.stderr)
        data = json.loads((out / 'critic-packet.json').read_text())
        self.assertEqual(data['role'], 'critic')
        times = [f['time'] for f in data['frames']]
        for t in (0.0, 0.5, 1.0, 2.0, 2.5):
            self.assertIn(t, times)
        whys = {f['time']: f['why'] for f in data['frames']}
        self.assertEqual(whys.get(1.5), 'cut')
        self.assertEqual(whys.get(1.4), 'before cut')
        self.assertEqual(whys.get(2.9), 'last frame')
        self.assertEqual(data['missed_times'], [])
        z = data['zones']
        self.assertEqual((z['format'], z['text']['top_px'], z['text']['bottom_px'], z['text']['side_px']),
                         ('vertical', 45, 112, 15))
        self.assertEqual((z['elements']['top_px'], z['elements']['bottom_px'], z['min_text_px']), (32, 64, 7))
        self.assertTrue(all((out / f['file']).is_file() for f in data['frames']))
        self.assertTrue(data['sheets'] and (out / data['sheets'][0]).is_file())
        self.assertEqual(sorted(p.name for p in out.iterdir()),
                         ['CRITIC.md', 'brief.md', 'critic-packet.json', 'frames', 'sheets'])
        self.assertNotIn('reel.mp4', (out / 'CRITIC.md').read_text() + json.dumps(data))
        # A used folder is never reused.
        again = run('packet', video, '--brief', self.brief, '--out', out)
        self.assertEqual(again.returncode, 2)
        # The verifier's packet lists the critic's points.
        verify = run('packet', video, '--brief', self.brief, '--out', self.tmp / 'verify-1',
                     '--findings', self.critique(), '--same-timing')
        self.assertEqual(verify.returncode, 0, verify.stderr)
        text = (self.tmp / 'verify-1' / 'VERIFY.md').read_text()
        self.assertIn('**F3**', text)
        self.assertIn('unverified', text)
        self.assertNotIn('are fixed', text)

    @unittest.skipUnless(FFMPEG, 'ffmpeg and ffprobe are needed')
    def test_plan_may_set_other_text_zones(self):
        video = self.tmp / 'wide.mp4'
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i',
                        'color=c=gray:s=320x180:r=10:d=1', '-pix_fmt', 'yuv420p', str(video)], check=True)
        result = run('packet', video, '--brief', self.brief, '--out', self.tmp / 'w', '--text-zone', '20,20')
        self.assertEqual(result.returncode, 0, result.stderr)
        z = json.loads((self.tmp / 'w' / 'critic-packet.json').read_text())['zones']
        self.assertEqual((z['format'], z['text']['top_px'], z['overridden']), ('other', 36, True))


if __name__ == '__main__':
    unittest.main()
