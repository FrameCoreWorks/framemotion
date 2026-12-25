"""FrameMotion's framecore-task-result/1 emitter (audit 2026-11-29, F-022 / F-07): a motion task's files come back
in an envelope that the shared schema accepts and that a caller can check by hash."""
import hashlib
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

PLUGIN = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion'
SCRIPT = PLUGIN / 'skills/framemotion/assets/motion-render/task_result.py'
sys.path.insert(0, str(PLUGIN / 'skills/framemotion/assets/earshot/scripts'))
import contract  # noqa: E402  the shared offline validator


def run(*args):
    return subprocess.run([sys.executable, '-B', str(SCRIPT), *args], capture_output=True, text=True)


class TaskResultTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.tmp = pathlib.Path(self.dir.name)
        self.film = self.tmp / 'film.mp4'
        self.film.write_bytes(b'not really a film')
        self.brief = self.tmp / 'brief.md'
        self.brief.write_text('a brief')

    def tearDown(self):
        self.dir.cleanup()

    def request(self, operation='render', **change):
        request = {'contract': 'framecore-task-request/1', 'task_id': 'T-1', 'origin': 'studio',
                   'requester': {'plugin': 'framecore-work-creative-studio', 'version': '1.180.13'},
                   'provider': {'plugin': 'framemotion', 'capability': 'framemotion', 'operation': operation},
                   'inputs': [{'path': str(self.brief), 'sha256': hashlib.sha256(b'a brief').hexdigest(), 'role': 'brief'}]}
        request.update(change)
        path = self.tmp / f'request-{len(list(self.tmp.iterdir()))}.json'
        path.write_text(json.dumps(request))
        return path

    def test_a_render_for_studio_validates_and_hashes_its_files(self):
        summary = self.tmp / 'summary.json'
        summary.write_text(json.dumps({'renderer': 'x', 'glyph_check': 'pillow'}) + '\n')
        out = self.tmp / 'result.json'
        done = run('--operation', 'render', '--output', f'{self.film}:master', '--request', str(self.request()),
                   '--summary', str(summary), '--check', 'frame QA every 0.5 s=pass', '--out', str(out))
        self.assertEqual(done.returncode, 0, done.stderr)
        result = json.loads(out.read_text())
        self.assertEqual(contract.validate(result, 'result'), [])
        self.assertEqual((result['status'], result['task_id'], result['origin']), ('succeeded', 'T-1', 'studio'))
        self.assertEqual(result['provider']['plugin'], 'framemotion')
        self.assertEqual(result['outputs'][0]['sha256'], hashlib.sha256(b'not really a film').hexdigest())
        self.assertEqual((result['outputs'][0]['role'], result['outputs'][0]['media_kind']), ('master', 'video'))
        self.assertEqual(result['inputs'][0]['role'], 'brief')
        self.assertIn({'check': 'glyph check', 'result': 'pass', 'scope': 'pillow', 'detail': None}, result['verification_evidence'])

    def test_unchecked_render_is_partial_and_cannot_claim_success(self):
        out = self.tmp / 'r.json'
        args = ('--operation', 'render', '--output', str(self.film))
        self.assertEqual(run(*args, '--status', 'succeeded', '--out', str(out)).returncode, 1)
        self.assertFalse(out.exists())
        self.assertEqual(run(*args, '--out', str(out)).returncode, 0)
        result = json.loads(out.read_text())
        self.assertEqual(contract.validate(result, 'result'), [])
        self.assertEqual(result['status'], 'partial')
        self.assertEqual(result['unexecuted_checks'][0]['check'], 'render verification')
        self.assertEqual(result['verification_evidence'], [])

    def test_a_check_not_run_makes_the_result_partial(self):
        out = self.tmp / 'r.json'
        done = run('--operation', 'render', '--output', str(self.film), '--not-run', 'GPU render on the Mac=Mac is off', '--out', str(out))
        self.assertEqual(done.returncode, 0, done.stderr)
        result = json.loads(out.read_text())
        self.assertEqual((result['status'], result['origin']), ('partial', 'standalone'))
        self.assertEqual(result['unexecuted_checks'], [{'check': 'GPU render on the Mac', 'reason': 'Mac is off'}])

    def test_refuses_a_changed_input_another_provider_and_an_existing_file(self):
        self.brief.write_text('changed')
        done = run('--operation', 'render', '--output', str(self.film), '--request', str(self.request()), '--out', str(self.tmp / 'a.json'))
        self.assertEqual(done.returncode, 1)
        self.assertIn('changed since the request', done.stderr)
        self.brief.write_text('a brief')
        other = self.request(provider={'plugin': 'framecut', 'capability': 'framecut', 'operation': 'render'})
        done = run('--operation', 'render', '--output', str(self.film), '--request', str(other), '--out', str(self.tmp / 'b.json'))
        self.assertIn('another provider', done.stderr)
        done = run('--operation', 'build', '--output', str(self.film), '--request', str(self.request()), '--out', str(self.tmp / 'c.json'))
        self.assertIn("asks for 'render'", done.stderr)
        (self.tmp / 'd.json').write_text('{}')
        done = run('--operation', 'render', '--output', str(self.film), '--out', str(self.tmp / 'd.json'))
        self.assertEqual(done.returncode, 1)
        self.assertEqual((self.tmp / 'd.json').read_text(), '{}', 'an existing result is never overwritten')

    def test_missing_glyphs_fail_the_result(self):
        summary = self.tmp / 's.json'
        summary.write_text(json.dumps({'glyph_check': 'fonttools', 'missing_glyphs': [{'text': 'x', 'missing': 'y', 'font': 'f'}]}))
        out = self.tmp / 'r.json'
        self.assertEqual(run('--operation', 'render', '--output', str(self.film), '--summary', str(summary), '--out', str(out)).returncode, 0)
        result = json.loads(out.read_text())
        self.assertEqual(result['status'], 'failed')
        self.assertEqual(result['errors'][0]['code'], 'CHECK_FAILED')

    def test_a_status_cannot_claim_more_than_the_checks_show(self):
        """K-1 (deep review 2026-12-02): whoever builds does not grade. A failed check or a check not run caps the
        status; an explicit --status may only be equal or worse, never better."""
        cases = [
            (('--check', 'frame QA every 0.5 s=fail'), 'succeeded'),
            (('--check', 'frame QA every 0.5 s=fail'), 'partial'),
            (('--not-run', 'frame QA every 0.5 s=no frames extracted'), 'succeeded'),
        ]
        for n, (evidence, claimed) in enumerate(cases):
            out = self.tmp / f'k1-{n}.json'
            done = run('--operation', 'render', '--output', str(self.film), *evidence, '--status', claimed, '--out', str(out))
            self.assertEqual(done.returncode, 1, (evidence, claimed))
            self.assertIn('checks show', done.stderr)
            self.assertFalse(out.exists(), 'a contradicted status writes no result')
        out = self.tmp / 'k1-empty.json'
        done = run('--operation', 'render', '--status', 'succeeded', '--out', str(out))
        self.assertEqual(done.returncode, 1, 'no delivered file cannot be a success')
        out = self.tmp / 'k1-ok.json'
        done = run('--operation', 'render', '--output', str(self.film), '--check', 'frame QA=fail', '--status', 'blocked', '--out', str(out))
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(json.loads(out.read_text())['status'], 'blocked')
        out = self.tmp / 'k1-fail.json'
        done = run('--operation', 'render', '--output', str(self.film), '--check', 'frame QA=fail', '--out', str(out))
        self.assertEqual(json.loads(out.read_text())['status'], 'failed')


if __name__ == '__main__':
    unittest.main()
