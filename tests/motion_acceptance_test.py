"""Regression tests from the reviewed reel (2026-10-09): separate acceptance verdicts, contract-only scores, drift
mistaken for pacing, repeated wipes and photo rectangles. Media tests build small synthetic videos with Pillow and
ffmpeg and skip without them; nothing here needs a browser (the text audit's browser tests are in
motion-toolkit.test.mjs)."""
import copy
import hashlib
import importlib.util
import io
import json
import os
import pathlib
import shlex
import shutil
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from unittest import mock

PLUGIN = pathlib.Path(__file__).resolve().parent.parent / 'plugins/framemotion'
REVIEW = PLUGIN / 'skills/framemotion/assets/motion-review'
PROOF = REVIEW / 'fixtures/search-to-cta.motion.json'


def bound_report(report, contract=PROOF, video=None):
    score = json.loads(pathlib.Path(contract).read_bytes())
    report['evidence_binding'] = {
        'kind': 'encoded_video' if video else 'preview',
        'contract': {'id': score['id'], 'revision': score['revision'],
                     'sha256': hashlib.sha256(pathlib.Path(contract).read_bytes()).hexdigest()},
    }
    if video:
        report['evidence_binding']['video_sha256'] = hashlib.sha256(pathlib.Path(video).read_bytes()).hexdigest()
    return report


class ReportBinding(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.contract = pathlib.Path(self.temp.name, 'current.json')
        self.contract.write_bytes(PROOF.read_bytes())
        self.audit = pathlib.Path(self.temp.name, 'audit.json')
        self.report = bound_report({'verdict': 'pass', 'samples': [{'issues': [], 'texts': [
            {'text': v, 'visible': 'complete'} for v in json.loads(PROOF.read_bytes())['copy'].values()]}]}, self.contract)
        self.audit.write_text(json.dumps(self.report))

    def decide(self, *args):
        return run(acceptance.main, [str(self.contract), '--text-audit', str(self.audit),
                                    '--source-review', 'pass', '--composition-review', 'pass', *args])[1]

    def test_matching_bytes_under_a_different_path_are_accepted_for_fidelity(self):
        renamed = self.contract.with_name('copy # 100%.json')
        renamed.write_bytes(self.contract.read_bytes())
        self.contract = renamed
        self.assertEqual(self.decide()['verdicts']['B_fidelity']['status'], 'pass')

    def test_revision_mismatch_blocks_the_report(self):
        score = json.loads(self.contract.read_bytes())
        score['revision'] += 1
        self.contract.write_text(json.dumps(score))
        result = self.decide()
        self.assertEqual(result['overall'], 'blocked')
        self.assertIn('mismatch', ' '.join(result['verdicts']['B_fidelity']['findings']))

    def test_changed_contract_without_revision_bump_blocks_the_report(self):
        self.contract.write_bytes(self.contract.read_bytes() + b'\n')
        self.assertEqual(self.decide()['overall'], 'blocked')

    def test_legacy_report_cannot_pass_and_human_failure_is_preserved(self):
        self.report.pop('evidence_binding')
        self.audit.write_text(json.dumps(self.report))
        self.assertEqual(self.decide()['verdicts']['B_fidelity']['status'], 'not_verified')
        self.assertEqual(self.decide('--composition-review', 'fail')['verdicts']['C_composition']['status'], 'fail')

    def test_replaced_video_at_the_same_path_is_rejected(self):
        video = pathlib.Path(self.temp.name, 'current.mp4')
        video.write_bytes(b'first synthetic file')
        report = pathlib.Path(self.temp.name, 'critique.json')
        report.write_text(json.dumps(bound_report({'status': 'checked', 'findings': [], 'frames': 'video',
            'pacing': [{'scene': 's1', 'longest_still_s': 0, 'allowed_s': 1}]}, self.contract, video)))
        with mock.patch.object(acceptance, 'technical', return_value=acceptance.verdict('pass')):
            matched = self.decide('--critique', str(report), '--video', str(video), '--playback', 'watched', '--temporal-review', 'pass')
            self.assertEqual(matched['verdicts']['D_temporal']['status'], 'pass')
            video.write_bytes(b'replaced synthetic file')
            stale = self.decide('--critique', str(report), '--video', str(video), '--playback', 'watched', '--temporal-review', 'pass')
        self.assertEqual(stale['overall'], 'blocked')
        self.assertIn('video', ' '.join(stale['verdicts']['D_temporal']['findings']))


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    loaded = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(loaded)
    return loaded


critique = module('critique', REVIEW / 'critique.py')
acceptance = module('acceptance', REVIEW / 'acceptance.py')


def have_media():
    try:
        import PIL  # noqa: F401
    except ImportError:
        return False
    return bool(shutil.which('ffmpeg') and shutil.which('ffprobe'))


def run(main, argv):
    out = io.StringIO()
    with redirect_stdout(out):
        code = main(argv)
    return code, json.loads(out.getvalue())


def small_contract(scenes, total, copy_map, width=270, height=480):
    return {'schema_version': 1, 'id': 'synthetic', 'revision': 1, 'fps': {'num': 30, 'den': 1}, 'totalFrames': total,
            'width': width, 'height': height, 'tokens': {'background': '#F3EFE7', 'foreground': '#151515'},
            'copy': copy_map, 'assets': [], 'scenes': scenes}


def write_video(path, frames, size=(270, 480)):
    """Pipe Pillow frames into ffmpeg as H.264, 30 fps."""
    process = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{size[0]}x{size[1]}', '-r', '30',
                                '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '12', str(path)], stdin=subprocess.PIPE)
    for frame in frames:
        process.stdin.write(frame.tobytes())
    process.stdin.close()
    assert process.wait() == 0


def drift_frames(beats):
    """7 s: a textured 'photo' drifting 4 px over 6 s with a static line of text; with beats, new blocks appear at 2 s and 4 s."""
    from PIL import Image, ImageDraw
    frames = []
    for n in range(210):
        image = Image.new('RGB', (270, 480), (0xF3, 0xEF, 0xE7))
        draw = ImageDraw.Draw(image)
        x = 60 + int(4 * min(n, 180) / 180)
        for i in range(0, 120, 6):
            draw.rectangle([x + i, 140, x + i + 3, 300], fill=(90 + i, 60, 40))
        draw.rectangle([40, 60, 230, 84], fill=(21, 21, 21))
        if beats:
            if n >= 60:
                draw.rectangle([40, 330, 230, 360], fill=(160, 20, 90))
            if n >= 120:
                draw.rectangle([40, 380, 230, 410], fill=(21, 21, 21))
        if n >= 180:
            image = Image.new('RGB', (270, 480), (21, 21, 21))
        frames.append(image)
    return frames


class ContractOnlyScores(unittest.TestCase):
    def test_contract_only_score_is_never_a_visual_verdict(self):
        with tempfile.TemporaryDirectory() as temp:
            code, result = run(critique.main, [str(PROOF), '--no-frames', '--out', os.path.join(temp, 'c')])
            self.assertEqual((code, result['status']), (0, 'contract_only'))
            self.assertEqual(result['score'], 100, 'the contract rules alone pass')
            self.assertEqual(result['verdicts']['layout'], 'not_verified')
            self.assertTrue(result['verdicts']['text_completeness'].startswith('not_checked'))
            args = acceptance.argparse.Namespace(contract=str(PROOF), critique=os.path.join(temp, 'c', 'critique.json'), review=None, text_audit=None, video=None,
                                                  playback='not_watched', source_review=None, temporal_review=None, composition_review=None, note=None)
            decided = acceptance.decide(json.loads(PROOF.read_text()), args)
        self.assertEqual(decided['verdicts']['C_composition']['status'], 'not_verified')
        self.assertIn('contract_only', ' '.join(decided['verdicts']['C_composition']['findings']))
        self.assertNotEqual(decided['overall'], 'accepted')

    def test_clean_checks_do_not_replace_a_persons_judgement_of_the_frames(self):
        audit = {'verdict': 'pass', 'summary': {'textsChecked': 8}, 'samples': [{'t': 1, 'hold': True, 'exceptions': [], 'issues': [],
                 'texts': [{'text': v, 'visible': 'complete'} for v in json.loads(PROOF.read_text())['copy'].values()]}]}
        with tempfile.TemporaryDirectory() as temp:
            path = os.path.join(temp, 'audit.json')
            pathlib.Path(path).write_text(json.dumps(bound_report(audit)))
            base = dict(contract=str(PROOF), critique=None, review=None, text_audit=path, video=None, playback='watched', source_review='pass', temporal_review='pass', note='owner')
            unjudged = acceptance.decide(json.loads(PROOF.read_text()), acceptance.argparse.Namespace(**base, composition_review=None))
            weak = acceptance.decide(json.loads(PROOF.read_text()), acceptance.argparse.Namespace(**base, composition_review='fail'))
        self.assertEqual(unjudged['verdicts']['C_composition']['status'], 'not_verified')
        self.assertEqual(unjudged['verdicts']['B_fidelity']['status'], 'pass', unjudged['verdicts']['B_fidelity'])
        self.assertEqual((weak['verdicts']['C_composition']['status'], weak['overall']), ('fail', 'blocked'))

    def test_text_audit_errors_block_a_technically_valid_export(self):
        audit = {'verdict': 'fail', 'summary': {'textsChecked': 2}, 'samples': [{'t': 1, 'hold': True, 'exceptions': [],
                 'issues': [{'severity': 'error', 'check': 'text-cut', 'element': 'div.floor-word', 'text': 'TWÓJ WYBÓR', 'detail': 'cut: WYBÓR (61.6% visible)'}],
                 'texts': [{'text': 'TWÓJ WYBÓR', 'visible': 'partial'}]}]}
        with tempfile.TemporaryDirectory() as temp:
            path = os.path.join(temp, 'audit.json')
            pathlib.Path(path).write_text(json.dumps(bound_report(audit)))
            args = acceptance.argparse.Namespace(contract=str(PROOF), critique=None, review=None, text_audit=path, video=None, playback='watched',
                                                  source_review='pass', temporal_review='pass', composition_review='pass', note='owner, phone')
            decided = acceptance.decide(json.loads(PROOF.read_text()), args)
        self.assertEqual(decided['verdicts']['C_composition']['status'], 'fail')
        self.assertEqual(decided['overall'], 'blocked')
        self.assertIn('WYBÓR', ' '.join(decided['verdicts']['C_composition']['findings']))


class EncodedLayout(unittest.TestCase):
    def test_the_video_mask_rejects_sparse_grain_but_keeps_thin_edges(self):
        from PIL import Image
        # A faint line meeting the corner is real even if just one pixel thick.
        for run, contrast, visible in [(1, 35, False), (2, 35, False), (3, 35, True), (1, 180, True)]:
            delta = Image.new('L', (24, 32))
            delta.paste(contrast, (0, 0, run, 1))
            mask = critique.video_mask(delta)
            self.assertEqual(mask.getbbox(), (0, 0, run, 1) if visible else None)

    @unittest.skipUnless(have_media(), 'needs Pillow and ffmpeg')
    def test_soft_light_on_one_edge_needs_inspection_but_a_cut_stroke_still_fails(self):
        from PIL import Image
        image = Image.new('RGB', (160, 90), '#F3EFE7')
        for y in range(90):
            shade = max(0, 44 - 2 * abs(y - 45))
            image.paste((243 - shade, 239 - shade, 231 - shade), (80, y, 160, y + 1))
        scene = {'id': 'lamp', 'start': 0, 'end': 30, 'holds': [[0, 30]]}
        with tempfile.TemporaryDirectory() as tmp:
            path, video = pathlib.Path(tmp, 's.json'), pathlib.Path(tmp, 'v.mp4')
            path.write_text(json.dumps(small_contract([scene], 30, {}, width=160, height=90)))
            for stroke, verdict in [(False, 'needs_review'), (True, 'fail')]:
                if stroke:
                    image.paste('#151515', (100, 45, 160, 46))
                write_video(video, [image] * 30, size=image.size)
                _, report = run(critique.main, [str(path), '--video', str(video)])
                self.assertEqual(report['verdicts']['layout'], verdict)
                if not stroke:
                    issues = [f for f in report['findings'] if f['area'] == 'layout']
                    self.assertEqual([f['severity'] for f in issues], ['warning'])
                    self.assertIn('right', issues[0]['message'])

    def layout(self, boxes):
        from PIL import Image, ImageDraw
        image = Image.new('RGB', (90, 160), '#F3EFE7')
        paint = ImageDraw.Draw(image)
        for box in boxes:
            paint.rectangle(box, fill='#151515')
        scene = {'id': 's', 'start': 0, 'end': 30, 'holds': [[0, 30]]}
        with tempfile.TemporaryDirectory() as tmp:
            path, video = pathlib.Path(tmp, 's.json'), pathlib.Path(tmp, 'v.mp4')
            path.write_text(json.dumps(small_contract([scene], 30, {}, width=90, height=160)))
            write_video(video, [image] * 30, size=(90, 160))
            _, report = run(critique.main, [str(path), '--video', str(video)])
        return report['verdicts']['layout'], [f for f in report['findings'] if f['area'] == 'layout']

    @unittest.skipUnless(have_media(), 'needs Pillow and ffmpeg')
    def test_a_shelf_and_a_shelf_with_top_trim_both_need_a_picture_check(self):
        boxes = [(20, 26, 70, 71), (0, 95, 89, 159)]
        for trim in ([], [(0, 0, 89, 2)]):
            with self.subTest(trim=trim):
                verdict, issues = self.layout(boxes + trim)
                self.assertEqual(verdict, 'needs_review')
                self.assertEqual([f['severity'] for f in issues], ['warning'])
                self.assertIn('phone', issues[0]['fix'])

    @unittest.skipUnless(have_media(), 'needs Pillow and ffmpeg')
    def test_a_solid_band_cannot_hide_a_separate_edge_contact(self):
        for band, stroke in [((0, 0, 89, 28), (0, 48, 59, 50)), ((0, 125, 89, 159), (32, 80, 88, 82)),
                             ((0, 0, 22, 159), (40, 0, 42, 100)), ((70, 0, 89, 159), (48, 81, 50, 159))]:
            with self.subTest(band=band, stroke=stroke):
                self.assertEqual(self.layout([band])[0], 'needs_review')
                self.assertEqual(self.layout([band, stroke])[0], 'fail')

    @unittest.skipUnless(have_media(), 'needs Pillow and ffmpeg')
    def test_a_two_pixel_inset_on_one_side_does_not_change_a_full_plate_to_an_error(self):
        verdict, issues = self.layout([(0, 2, 30, 38), (59, 121, 89, 159), (20, 48, 70, 109)])
        self.assertEqual(verdict, 'needs_review')
        self.assertEqual([f['severity'] for f in issues], ['warning'])

    @unittest.skipUnless(have_media(), 'needs Pillow and ffmpeg')
    def test_edge_contacts_without_a_continuous_band_still_fail(self):
        for boxes in ([], [(0, 55, 70, 108)], [(0, 55, 89, 108), (40, 140, 45, 159)]):
            with self.subTest(boxes=boxes):
                verdict, issues = self.layout(boxes)
                self.assertEqual(verdict, 'fail')
                self.assertTrue(any(f['severity'] == 'error' for f in issues))


class SoundListening(unittest.TestCase):
    PACING = {'pacing': [{'scene': 's1', 'longest_still_s': 0.5, 'allowed_s': 1.5}], 'findings': []}

    def test_sound_needs_a_recorded_listening_and_a_judgement(self):
        watched = dict(playback='watched', temporal_review='pass', note='owner, phone')
        silent = acceptance.temporal(self.PACING, sound=False, **watched)
        self.assertEqual(silent['status'], 'pass')
        unheard = acceptance.temporal(self.PACING, sound=True, **watched)
        self.assertEqual(unheard['status'], 'not_verified')
        self.assertIn('nobody listened', ' '.join(unheard['findings']))
        self.assertEqual(acceptance.temporal(self.PACING, sound=True, listening='heard', **watched)['status'], 'not_verified')
        self.assertEqual(acceptance.temporal(self.PACING, sound=True, listening='heard', sound_review='pass', **watched)['status'], 'pass')
        self.assertEqual(acceptance.temporal(self.PACING, sound=True, listening='heard', sound_review='fail', **watched)['status'], 'fail')

    def test_contract_sound_is_in_scope_even_without_a_video(self):
        score = json.loads(PROOF.read_text())
        score['music'] = {'src': 'bed.wav'}
        args = acceptance.argparse.Namespace(contract=str(PROOF), critique=None, review=None, text_audit=None, video=None, playback='watched',
                                              source_review='pass', temporal_review='pass', composition_review='pass', note='owner')
        decided = acceptance.decide(score, args)
        self.assertIn('nobody listened', ' '.join(decided['verdicts']['D_temporal']['findings']))
        self.assertNotIn('audio', decided['verdicts']['A_technical'])

    def test_a_planned_soundtrack_or_cues_expect_sound(self):
        # 2026-10-31 Codex retest: a contract with an audio plan or cues and a silent MP4 passed as a silent contract.
        self.assertFalse(acceptance.expects_sound({'audio': 'intentional silence', 'cues': []}))
        self.assertFalse(acceptance.expects_sound({'audio': 'Silence.'}))
        self.assertTrue(acceptance.expects_sound({'audio': 'Music bed with a hit on the call to action'}))
        self.assertTrue(acceptance.expects_sound({'audio': 'intentional silence', 'cues': [{'id': 'hit', 'frame': 10}]}))
        self.assertTrue(acceptance.expects_sound({'sfx': [{'src': 'a.wav'}]}))
        score = json.loads(PROOF.read_text())
        score['cues'] = [{'id': 'hit', 'frame': 10}]
        args = acceptance.argparse.Namespace(contract=str(PROOF), critique=None, review=None, text_audit=None, video=None, playback='watched',
                                              source_review='pass', temporal_review='pass', composition_review='pass', note='owner')
        self.assertIn('nobody listened', ' '.join(acceptance.decide(score, args)['verdicts']['D_temporal']['findings']))


class QualityGates(unittest.TestCase):
    """Phase 0 of the 2026-10 plan: the gates see cut words, empty vertical frames and every picture error."""

    def test_a_line_delay_needs_two_lines_in_the_same_scene(self):
        scene = {'id': 'one', 'start': 0, 'end': 90, 'copy': ['name']}
        score = small_contract([scene, dict(scene, id='two', start=90, end=180, copy=['date'])],
                               180, {'name': 'A day in print', 'date': 'Tuesday'})
        for gap in (0, 6, 24):
            score['motion'] = {'lineStaggerFrames': gap}
            for lines in ([], ['name'], ['name', 'date'], ['name', 'name']):
                for in_params in (False, True):
                    scene['params'] = {'lines': lines} if in_params else {}
                    scene['copy'] = [] if in_params else lines
                    c = critique.Critique(score)
                    c.timing()
                    notes = [f for f in c.findings if f['area'] == 'motion']
                    self.assertEqual(len(notes), int(len(lines) > 1 and gap != 6), (gap, lines, notes))

    def test_only_scene_kinds_driven_by_line_stagger_get_its_warning(self):
        scene = {'id': 'one', 'start': 0, 'end': 90, 'copy': ['a', 'b']}
        score = small_contract([scene], 90, {'a': 'Sun', 'b': 'Moon'})
        pair = ['a', 'b']
        for kind, params, used in (
            ('line-reveal', {'lines': pair}, True),
            ('line-reveal', {'lines': pair, 'entry': 'words'}, False),
            ('device', {'caption': ['a', 'a']}, True),
            ('photo-hero', {'lines': ['a']}, False),
            ('photo-hero', {'lines': pair}, True),
            ('lower-third', {'name': 'a', 'title': 'b'}, True),
            ('lower-third', {'name': 'a'}, False),
            ('quote', {'quote': 'a', 'attribution': 'b'}, False),
            ('item-stagger', {'items': pair}, False),
            ('bar-chart', {'bars': [{'label': 'a', 'value': 1}, {'label': 'b', 'value': 2}]}, False),
        ):
            scene.update(kind=kind, params=params, copy=[] if kind == 'device' else pair)
            for gap in (0, 6, 24):
                score['motion'] = {'lineStaggerFrames': gap}
                c = critique.Critique(score)
                c.timing()
                self.assertEqual([f['severity'] for f in c.findings if f['area'] == 'motion'],
                                 ['warning'] if gap != 6 and used else [], (kind, params, gap))

    def test_custom_labels_have_no_known_line_timing(self):
        scene = {'id': 'chart', 'start': 0, 'end': 90, 'copy': ['a', 'b']}
        score = small_contract([scene], 90, {'a': 'March', 'b': 'April'})
        score['motion'] = {'lineStaggerFrames': 0}
        c = critique.Critique(score)
        c.timing()
        self.assertEqual([f['severity'] for f in c.findings if f['area'] == 'motion'], ['note'])

    def test_any_critique_picture_error_blocks_composition(self):
        found = {'status': 'issues', 'score': 85, 'frames': 'checked', 'findings': [
            {'severity': 'error', 'area': 'readability', 'where': 'desktop', 'message': '5 words held 2.00 s', 'fix': 'hold longer'}]}
        with tempfile.TemporaryDirectory() as temp:
            path = os.path.join(temp, 'critique.json')
            pathlib.Path(path).write_text(json.dumps(bound_report(found)))
            args = acceptance.argparse.Namespace(contract=str(PROOF), critique=path, review=None, text_audit=None, video=None, playback='watched',
                                                  source_review='pass', temporal_review='pass', composition_review='pass', note='owner')
            decided = acceptance.decide(json.loads(PROOF.read_text()), args)
        self.assertEqual((decided['verdicts']['C_composition']['status'], decided['overall']), ('fail', 'blocked'))

    @unittest.skipUnless(have_media(), 'needs Pillow and ffmpeg')
    def test_renderer_refuses_a_word_wider_than_its_column(self):
        scene = {'id': 'big', 'kind': 'line-reveal', 'start': 0, 'end': 30, 'holds': [[10, 30]], 'params': {'lines': ['w'], 'sizes': [200], 'weights': [700]}}
        contract = small_contract([scene], 30, {'w': 'Najnowocześniejszy'}, width=1080, height=1920)
        with tempfile.TemporaryDirectory() as temp:
            path = os.path.join(temp, 'c.json')
            pathlib.Path(path).write_text(json.dumps(contract, ensure_ascii=False))
            done = subprocess.run([sys.executable, '-B', str(PLUGIN / 'skills/framemotion/assets/motion-render/render.py'), path, os.path.join(temp, 'c.mp4')],
                                  capture_output=True, text=True)
            self.assertEqual(done.returncode, 4, done.stderr)
            self.assertEqual(json.loads(done.stdout)['text_overflow'][0]['text'], 'Najnowocześniejszy')
            self.assertFalse(os.path.exists(os.path.join(temp, 'c.mp4')), 'nothing is rendered')

    def render_line(self, text, temp, bundled_font=False):
        scene = {'id': 's', 'kind': 'line-reveal', 'start': 0, 'end': 30, 'holds': [[10, 30]], 'params': {'lines': ['w'], 'sizes': [40], 'weights': [700]}}
        path = os.path.join(temp, 'c.json')
        contract = small_contract([scene], 30, {'w': text})
        if bundled_font:
            # The plugin's own Inter files: the same font on every machine, whatever the system has installed.
            contract['tokens']['fontFamily'] = 'Inter'
            contract['fonts'] = [{'family': 'Inter', 'weight': w, 'file': f'inter/Inter-{n}.ttf'} for w, n in ((400, 'Regular'), (700, 'Bold'))]
        pathlib.Path(path).write_text(json.dumps(contract, ensure_ascii=False))
        return subprocess.run([sys.executable, '-B', str(PLUGIN / 'skills/framemotion/assets/motion-render/render.py'), path, os.path.join(temp, 'c.mp4')],
                              capture_output=True, text=True)

    def test_renderer_refuses_characters_the_font_cannot_draw(self):
        # Research intake 2026-11-11 (DR-01 P0-3): a missing glyph would render as an empty box; block before rendering.
        with tempfile.TemporaryDirectory() as temp:
            # The bundled Inter has no CJK letters; a system font could have any glyph (Unifont has nearly all).
            done = self.render_line('Cena \u4e2d 49', temp, bundled_font=True)
            self.assertEqual(done.returncode, 4, done.stderr)
            self.assertEqual(json.loads(done.stdout)['missing_glyphs'][0]['missing'], '\u4e2d')
            self.assertFalse(os.path.exists(os.path.join(temp, 'c.mp4')), 'nothing is rendered')

    def test_glyph_check_without_fonttools_compares_with_the_empty_box(self):
        # Audit 2026-11-29 (F-012): without fontTools the gate used to switch off silently; Pillow now compares each
        # character's outline with the font's .notdef glyph, and the summary names the method.
        from PIL import ImageFont
        spec = importlib.util.spec_from_file_location('fm_render_glyphs', PLUGIN / 'skills/framemotion/assets/motion-render/render.py')
        render = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(render)
        font = ImageFont.truetype(str(PLUGIN / 'skills/framemotion/assets/fonts/inter/Inter-Regular.ttf'), 48)
        self.assertEqual(render._pillow_missing(font, set('Zażółć \u4e2d 49')), {'\u4e2d'})
        with tempfile.TemporaryDirectory() as temp:
            done = self.render_line('Cena 49', temp, bundled_font=True)
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertIn(json.loads(done.stdout.splitlines()[-1])['glyph_check'], ('fonttools', 'pillow'))

    def test_export_is_tagged_and_converted_as_bt709(self):
        # Open point since the 2026-11-17 collaboration test: the H.264 export carried no colour tags and used
        # ffmpeg's default BT.601 matrix, so players and FrameCut guessed its colours. Now the pixels are converted
        # with the BT.709 matrix in limited range and the stream says so.
        scene = {'id': 's', 'kind': 'line-reveal', 'start': 0, 'end': 30, 'holds': [[10, 30]], 'params': {'lines': ['w']}}
        with tempfile.TemporaryDirectory() as temp:
            path, video = os.path.join(temp, 'c.json'), os.path.join(temp, 'c.mp4')
            contract = small_contract([scene], 30, {'w': 'Kolor'})
            contract['tokens']['background'] = '#E63A2E'
            pathlib.Path(path).write_text(json.dumps(contract))
            done = subprocess.run([sys.executable, '-B', str(PLUGIN / 'skills/framemotion/assets/motion-render/render.py'), path, video],
                                  capture_output=True, text=True)
            self.assertEqual(done.returncode, 0, done.stderr)
            probe = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                                               'stream=color_space,color_primaries,color_transfer,color_range', '-of', 'json', video],
                                              capture_output=True, text=True, check=True).stdout)['streams'][0]
            self.assertEqual((probe['color_space'], probe['color_primaries'], probe['color_transfer'], probe['color_range']),
                             ('bt709', 'bt709', 'bt709', 'tv'))
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-frames:v', '1', '-vf',
                                  'crop=8:8:0:0,scale=in_color_matrix=bt709:in_range=tv:flags=neighbor,format=rgb24', '-f', 'rawvideo', '-'],
                                 capture_output=True, check=True).stdout
            self.assertTrue(all(abs(a - b) <= 4 for a, b in zip(raw[:3], (0xE6, 0x3A, 0x2E))), list(raw[:3]))

    def test_decomposed_polish_copy_is_drawn_composed(self):
        import unicodedata
        with tempfile.TemporaryDirectory() as temp:
            done = self.render_line(unicodedata.normalize('NFD', 'Zażółć gęślą jaźń.'), temp)
            self.assertNotIn('missing_glyphs', json.loads(done.stdout.splitlines()[-1]) if done.stdout.strip() else {}, done.stderr)
            self.assertEqual(done.returncode, 0, done.stderr)

    def test_typography_keeps_one_letter_words_and_units_together(self):
        render = module('render', PLUGIN / 'skills/framemotion/assets/motion-render/render.py')
        self.assertEqual(render.keep_together('Dostawa w godzinę za 90 zł, a 10 kg i 50 % z rabatem'),
                         'Dostawa w\u00a0godzinę za 90\u00a0zł, a\u00a010\u00a0kg i\u00a050\u00a0% z\u00a0rabatem')
        node = shutil.which('node')
        if node:
            engine = PLUGIN / 'skills/framemotion/assets/motion-scenes/motion-scenes.mjs'
            for text in ('Dostawa w godzinę za 90 zł', 'I am a fan', 'Ż ó ł', '5 mln zł i 3 s.', 'A\nb c', 'Tylko 1 299 zł', '12 000 osób, 1 2345'):
                script = f'import({json.dumps(engine.as_uri())}).then(m => process.stdout.write(JSON.stringify(m.keepTogether(process.argv[1]))))'
                js = subprocess.run([node, '-e', script, text], capture_output=True, text=True, check=True).stdout
                self.assertEqual(json.loads(js), render.keep_together(text), text)

    def test_moving_average_matches_the_direct_convolution(self):
        try:
            import numpy as np
        except ImportError:
            self.skipTest('needs numpy')
        sys.path.insert(0, str(PLUGIN / 'skills/framemotion/assets/motion-sound'))
        try:
            synth = module('synth_ma', PLUGIN / 'skills/framemotion/assets/motion-sound/synth.py')
        finally:
            sys.path.pop(0)
        r = np.random.default_rng(3)
        for n, w in ((1000, 7), (5000, 480), (60000, 48000), (10, 48000), (4800, 4800), (5, 1)):
            x = r.random(n)
            for mode in ('valid', 'same', 'full'):
                self.assertTrue(np.allclose(synth.moving_average(x, w, mode), np.convolve(x, np.ones(w) / w, mode=mode), rtol=1e-9, atol=1e-12), (n, w, mode))

    @unittest.skipUnless(have_media(), 'needs Pillow and ffmpeg')
    def test_critique_flags_an_empty_vertical_frame(self):
        scene = {'id': 'tiny', 'kind': 'line-reveal', 'start': 0, 'end': 90, 'holds': [[20, 90]], 'params': {'lines': ['a'], 'sizes': [60], 'weights': [700]}}
        contract = small_contract([scene], 90, {'a': 'Say it'}, width=540, height=960)
        with tempfile.TemporaryDirectory() as temp:
            path = os.path.join(temp, 'c.json')
            pathlib.Path(path).write_text(json.dumps(contract))
            code, report = run(critique.main, [path])
        errors = [f for f in report['findings'] if f['area'] == 'composition' and f['severity'] == 'error']
        self.assertTrue(errors, report['findings'])
        self.assertEqual(len(errors), 1, 'reported once per scene and format')


class ReadingTime(unittest.TestCase):
    def findings(self, holds):
        score = json.loads(PROOF.read_bytes())
        score['scenes'][-1]['holds'] = holds
        c = critique.Critique(score)
        c.timing()
        return {f['area']: f for f in c.findings if f['where'] == 'end'}

    def test_one_readable_interval_is_needed(self):
        # 23 characters, 30 fps, 69 frames. Two glimpses or two records of one glimpse cannot add up.
        for holds in ([[500, 540], [560, 600]], [[520, 560], [520, 560]]):
            self.assertEqual(self.findings(holds)['readability']['severity'], 'error')
        self.assertNotIn('readability', self.findings([[500, 569], [580, 600]]))
        self.assertEqual(self.findings([[532, 600]])['readability']['severity'], 'warning')

    def test_the_read_and_extend_use_the_same_units_as_check_score(self):
        score = json.loads(PROOF.read_bytes())
        score['copy']['end'] = 'A' * 22 + '📙'  # 24 UTF-16 units need 71 frames here.
        score['scenes'][-1]['holds'] = [[531, 600]]
        c = critique.Critique(score)
        c.timing()
        read = next(f for f in c.findings if f['area'] == 'readability' and f['where'] == 'end')
        self.assertIn('--frames 2 ', read['fix'])
        self.assertEqual(critique.words(['A _ B _ C']), 3)

    def test_extend_only_grows_a_hold_that_follows_the_scene_end(self):
        middle = self.findings([[520, 550]])
        for area in ('readability', 'ending'):
            self.assertIn('69', middle[area]['fix'])
            self.assertNotIn('--frames', middle[area]['fix'])
        tail = self.findings([[570, 600]])
        for area in ('readability', 'ending'):
            self.assertIn('extend <contract> --scene end --frames 39', tail[area]['fix'])
        self.assertEqual(self.findings([[531, 600]]), {})


class ContractRules(unittest.TestCase):
    def scenes(self):
        return [{'id': f's{i}', 'start': i * 60, 'end': (i + 1) * 60, 'holds': [[i * 60 + 10, i * 60 + 50]], 'copy': ['line'],
                 'transition': 'full-screen wipe to the next card'} for i in range(4)]

    def timing_findings(self, score, area):
        c = critique.Critique(score)
        c.timing()
        return [f for f in c.findings if f['area'] == area]

    def test_a_late_visual_hold_does_not_require_an_earlier_line(self):
        scene = {'id': 'sail', 'start': 0, 'end': 150, 'holds': [[90, 150]], 'copy': ['mark']}
        score = small_contract([scene], 150, {'mark': 'Wind'}, width=480, height=480)
        score['viewing'] = 'cinema showreel'
        self.assertFalse(self.timing_findings(score, 'hook'))
        self.assertFalse(self.timing_findings(score, 'ending'))
        score['viewing'] = 'social feed'
        self.assertEqual(self.timing_findings(score, 'hook')[0]['severity'], 'warning')
        del scene['copy']
        self.assertFalse(self.timing_findings(score, 'hook'))
        score['scenes'].append({'id': 'end', 'start': 150, 'end': 240, 'holds': [[160, 240]], 'copy': ['mark']})
        score['totalFrames'] = 240
        self.assertFalse(self.timing_findings(score, 'hook'))

    def test_overlapping_text_holds_use_time_not_layer_order(self):
        chart = {'id': 'chart', 'start': 0, 'end': 240, 'holds': [[72, 240]], 'copy': ['number']}
        for at, expected in ((0, []), (45, []), (60, ['heading']), (None, ['chart'])):
            heading = {'id': 'heading', 'start': 0, 'end': 165, 'holds': [[at or 0, 165]], 'copy': ['title'] if at is not None else []}
            for layers in ([chart, heading], [heading, chart]):
                score = small_contract(layers, 240, {'title': 'Library', 'number': '180'})
                hooks = self.timing_findings(score, 'hook')
                self.assertEqual([f['where'] for f in hooks], expected)
                if at == 60:
                    self.assertIn('2.0 s', hooks[0]['message'])

    def test_check_the_promised_action_wherever_it_is_shown(self):
        score = json.loads(PROOF.read_bytes())
        last = score['scenes'][-1]
        last.update(copy=[], params={})
        missing = self.timing_findings(score, 'ending')
        self.assertEqual([f['severity'] for f in missing], ['warning'])
        self.assertIn('call to action "end"', missing[0]['message'])
        del last['kind']
        score['copy']['button'] = score['copy']['end']
        last['params'] = {'labels': ['button']}
        self.assertFalse(self.timing_findings(score, 'ending'))
        del last['params']
        for layer in ('captions', 'persistent'):
            score[layer] = [{'id': 'prompt', 'copy': 'end', 'start': 520, 'end': 600}]
            self.assertFalse(self.timing_findings(score, 'ending'))
            del score[layer]
        last.update(kind='end-card', copy=['end'], holds=[[580, 600]])
        self.assertIn('holds', self.timing_findings(score, 'ending')[0]['message'])

    def test_repeated_full_frame_wipes_are_flagged(self):
        c = critique.Critique(small_contract(self.scenes(), 240, {'line': 'Jeden zapach'}))
        c.timing()
        self.assertTrue(any(f['area'] == 'transitions' and 'wipe' in f['message'] for f in c.findings))

    def test_varied_carrier_transitions_are_not_flagged(self):
        scenes = self.scenes()
        for scene, transition in zip(scenes, ['bottle carries into the search field', 'search result grows into the product', 'cut on the price', 'end']):
            scene['transition'] = transition
        c = critique.Critique(small_contract(scenes, 240, {'line': 'Jeden zapach'}))
        c.timing()
        self.assertFalse(any(f['area'] == 'transitions' for f in c.findings))

    def test_opaque_photo_on_another_background_is_flagged(self):
        score = small_contract(self.scenes()[:1], 60, {'line': 'Jeden zapach'})
        score['assets'] = [{'id': 'bottle', 'file': 'bottle.jpg', 'background': '#FFFFFF', 'authority': 'client'}]
        score['scenes'][0]['assets'] = ['bottle']
        c = critique.Critique(score)
        c.timing()
        self.assertTrue(any(f['area'] == 'integration' and 'rectangle' in f['message'] for f in c.findings))
        score['scenes'][0]['params'] = {'background': '#FFFFFF'}
        c = critique.Critique(score)
        c.timing()
        self.assertFalse(any(f['area'] == 'integration' for f in c.findings))


@unittest.skipUnless(have_media(), 'needs Pillow, ffmpeg and ffprobe')
class Pacing(unittest.TestCase):
    def test_a_short_overlay_does_not_decide_which_scene_ends_the_film(self):
        from PIL import Image
        stamp = {'id': 'printing', 'start': 0, 'end': 24}
        mark = {'id': 'stamp', 'start': 0, 'end': 90, 'kind': 'logo-reveal', 'holds': [[75, 90]]}
        frames = {n: Image.new('L', (24, 24), 120 if n else 0) for n in range(0, 90, 8)}
        for layers in ([mark, stamp], [stamp, mark]):
            score = small_contract(layers, 90, {})
            c = critique.Critique(score)
            c.timing()
            self.assertEqual([f['where'] for f in c.findings if f['area'] == 'ending'], ['stamp'])
            c.pacing(score, frames)
            self.assertEqual({p['scene']: p['allowed_s'] for p in c.pacing_report}, {'stamp': 3.5, 'printing': 2})

    def test_a_long_take_can_have_several_beats_but_an_actual_freeze_still_warns(self):
        from PIL import Image
        score = small_contract([{'id': 'take', 'start': 0, 'end': 240}], 240, {})
        for frozen in (True, False):
            c = critique.Critique(score)
            c.timing()
            self.assertEqual([f['severity'] for f in c.findings if f['area'] == 'pace'], ['note'])
            frames = {n: Image.new('L', (20, 20), 0 if frozen else 120 * (n // 60 % 2))
                      for n in range(0, 240, 8)}
            c.pacing(score, frames)
            warnings = [f for f in c.findings if f['area'] == 'pace' and f['severity'] == 'warning']
            self.assertEqual(len(warnings), int(frozen))
            if frozen:
                self.assertIn('picture does not change', warnings[0]['message'])
                self.assertNotIn('copy', warnings[0]['message'])
            self.assertEqual(c.report()['score'], 95 if frozen else 100)

    def check(self, beats):
        score = small_contract([{'id': 'shelf', 'kind': 'line-reveal', 'params': {'lines': ['line']}, 'start': 0, 'end': 180, 'holds': [[10, 175]], 'copy': ['line']},
                                {'id': 'end', 'kind': 'end-card', 'params': {'text': 'end'}, 'start': 180, 'end': 210, 'holds': [[185, 210]], 'copy': ['end']}],
                               210, {'line': 'Jeden zapach?', 'end': 'Sklep'})
        with tempfile.TemporaryDirectory() as temp:
            video, contract = os.path.join(temp, 'v.mp4'), os.path.join(temp, 'v.motion.json')
            write_video(video, drift_frames(beats))
            pathlib.Path(contract).write_text(json.dumps(score))
            _, result = run(critique.main, [contract, '--video', video, '--out', os.path.join(temp, 'c')])
        return result

    def test_tiny_drift_is_not_counted_as_a_beat(self):
        result = self.check(beats=False)
        pace = [f for f in result['findings'] if f['area'] == 'pace' and f['where'] == 'shelf']
        self.assertTrue(pace and 'drift is not a new beat' in pace[0]['message'], result['findings'])
        shelf = next(p for p in result['pacing'] if p['scene'] == 'shelf')
        self.assertGreater(shelf['longest_still_s'], shelf['allowed_s'])
        self.assertGreater(shelf['largest_change_in_it'], 0, 'pixels did move: it is drift, not a frozen frame')

    def test_new_information_breaks_the_still_stretch(self):
        result = self.check(beats=True)
        self.assertFalse([f for f in result['findings'] if f['area'] == 'pace' and f['where'] == 'shelf'], result['findings'])

    def test_keyframes_are_saved_at_full_size_and_phone_scale(self):
        result = self.check(beats=True)
        labels = {k['label'] for k in result['keyframes']}
        self.assertTrue({'opening', 'densest', 'ending'} <= labels)
        self.assertTrue(all(k['phone'].endswith('-phone.png') for k in result['keyframes']))


class OverlappingReads(unittest.TestCase):
    def test_the_first_read_can_follow_a_wordless_hold(self):
        ground = {'id': 'cloth', 'start': 0, 'end': 240, 'holds': [[0, 45]]}
        title = {'id': 'name', 'start': 150, 'end': 240, 'holds': [[170, 240]], 'copy': ['product']}
        for ids, first in [(['product'], 170), ([], 0)]:
            score = small_contract([ground, dict(title, copy=ids)], 240, {'product': 'Foldlight'})
            self.assertEqual(critique.Critique(score).key_frames(score)['first-read'], first)

    @unittest.skipUnless(have_media(), 'needs Pillow and ffmpeg')
    def test_the_held_title_uses_the_active_ground_even_beside_a_photo(self):
        from PIL import Image
        title = {'id': 'title', 'start': 0, 'end': 60, 'holds': [[0, 60]], 'copy': ['line']}
        ground = {'id': 'ground', 'start': 0, 'end': 60}
        with tempfile.TemporaryDirectory() as tmp:
            video = os.path.join(tmp, 'two.mp4')
            for colour, ink, layer in [('#2222AA', 'white', {'params': {'background': '#2222AA'}}),
                                       ('#F3EFE7', '#151515', {'kind': 'photo-hero'})]:
                frame = Image.new('RGB', (192, 108), colour)
                frame.paste(ink, (0, 48, 60, 51))
                write_video(video, [frame] * 60, frame.size)
                for holds in ([], [[0, 60]]):
                    other = dict(ground, holds=holds, **layer)
                    for layers in ([other, title], [title, other]):
                        c = critique.Critique(small_contract(layers, 60, {'line': 'Title'}, *frame.size))
                        c.pictures(None, ['base'], video)
                        self.assertIn('title frame 0', [f['where'] for f in c.findings if f['severity'] == 'error'])

    def test_count_each_held_layer_once_in_the_densest_picture(self):
        chart = {'id': 'chart', 'start': 0, 'end': 60, 'holds': [[30, 55], [0, 13], [0, 15]], 'copy': ['counts']}
        title = {'id': 'title', 'start': 0, 'end': 60, 'holds': [[15, 31]], 'copy': ['gain']}
        for layers in ([chart, title], [title, chart]):
            score = small_contract(layers, 60, {'counts': '120 and 180', 'gain': '+50%'})
            keys = critique.Critique(score).key_frames(score)
            self.assertEqual(keys, {'opening': 0, 'ending': 59, 'first-read': 0, 'densest': 30})

    @unittest.skipUnless(have_media(), 'needs Pillow and ffmpeg')
    def test_a_title_is_held_while_the_chart_is_still_entering(self):
        from PIL import Image
        chart = {'id': 'chart', 'start': 0, 'end': 60, 'holds': [[32, 60]]}
        title = {'id': 'title', 'start': 0, 'end': 30, 'holds': [[5, 25]], 'copy': ['line']}
        frame = Image.new('RGB', (90, 90), '#F3EFE7')
        frame.paste('#151515', (20, 30, 70, 65))
        cropped = frame.copy()
        cropped.paste('#151515', (0, 10, 65, 20))
        with tempfile.TemporaryDirectory() as temp:
            video = os.path.join(temp, 'v.mp4')
            write_video(video, [frame] * 5 + [cropped] * 20 + [frame] * 35, (90, 90))
            for layers in ([chart, title], [title, chart]):
                c = critique.Critique(small_contract(layers, 60, {'line': 'Library'}, 90, 90))
                c.pictures(None, ['base'], video)
                errors = [f['where'] for f in c.findings if f['area'] == 'layout' and f['severity'] == 'error']
                self.assertIn('title frame 5', errors)
                self.assertTrue(all(e.startswith('title frame ') for e in errors))


@unittest.skipUnless(have_media(), 'needs Pillow, ffmpeg and ffprobe')
class Technical(unittest.TestCase):
    def test_export_is_checked_against_the_contract(self):
        score = json.loads(PROOF.read_text())
        with tempfile.TemporaryDirectory() as temp:
            video = os.path.join(temp, 'v.mp4')
            subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=0xF3EFE7:s=1080x1920:r=30:d=20', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video], check=True)
            good = acceptance.technical(score, video)
            other = copy.deepcopy(score)
            other['width'], other['height'] = 1920, 1080
            wrong = acceptance.technical(other, video)
        self.assertEqual(good['status'], 'pass', good)
        self.assertEqual(wrong['status'], 'fail')

    @unittest.skipUnless(have_media(), 'ffmpeg and ffprobe are needed')
    def test_a_long_audio_tail_fails_the_length_check(self):
        score = {'width': 64, 'height': 64, 'fps': {'num': 30, 'den': 1}, 'totalFrames': 30, 'music': {'src': 'm.wav'}}
        with tempfile.TemporaryDirectory() as temp:
            video = os.path.join(temp, 'tail.mp4')
            subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=30:d=1', '-f', 'lavfi', '-i', 'sine=d=5',
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', video], check=True)
            tail = acceptance.technical(score, video)
            exact = os.path.join(temp, 'exact.mp4')
            subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=30:d=1', '-f', 'lavfi', '-i', 'sine=d=1',
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', exact], check=True)
            same = acceptance.technical(score, exact)
        self.assertEqual(tail['status'], 'fail')
        self.assertTrue(any('plays' in f for f in tail['findings']), tail)
        self.assertEqual(same['status'], 'pass', same)

    @unittest.skipUnless(have_media(), 'ffmpeg and ffprobe are needed')
    def test_cues_with_a_silent_file_fail_the_technical_check(self):
        score = {'width': 64, 'height': 64, 'fps': {'num': 30, 'den': 1}, 'totalFrames': 30, 'audio': 'intentional silence',
                 'cues': [{'id': 'hit', 'frame': 10}]}
        with tempfile.TemporaryDirectory() as temp:
            video = os.path.join(temp, 'silent.mp4')
            subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=30:d=1',
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video], check=True)
            result = acceptance.technical(score, video)
        self.assertEqual(result['status'], 'fail', result)
        self.assertTrue(any('no audio stream' in f for f in result['findings']), result)


class ExactCopy(unittest.TestCase):
    def audit(self, *frames):
        return {'samples': [{'texts': [{'text': t} for t in frame]} for frame in frames]}

    def test_copy_must_appear_whole_and_in_order_in_one_frame(self):
        def status(copy_text, *frames):
            return acceptance.fidelity({'copy': {'line': copy_text}}, self.audit(*frames), 'pass')['status']
        self.assertEqual(status('Pay only 10', ['Pay only 10']), 'pass')
        self.assertEqual(status('Pay only 10', ['Pay', 'only', '10']), 'pass')          # split into elements in one frame
        self.assertEqual(status('Pay only 10', ['Pay only 100']), 'fail')
        self.assertEqual(status('Do not buy', ['Do buy not']), 'fail')
        self.assertEqual(status('Do not buy', ['Do not'], ['buy']), 'fail')             # words from different frames

    def test_copy_preserves_currency_case_punctuation_and_complete_numbers(self):
        for locked, changed in (
            ('Price €49', 'Price $49'), ('PLN', 'pln'),
            ('hello@example.com', 'hello example com'), ('Buy now!', 'Buy now'),
            ('+10%', '10%'), ('€49', '€49.99'), ('49', '49€'),
            ('99,99', '99,990'), ('10%', '10'), ('-', ''),
        ):
            with self.subTest(locked=locked, changed=changed):
                result = acceptance.fidelity({'copy': {'line': locked}}, self.audit([changed]), 'pass')
                self.assertEqual(result['status'], 'fail', result)

    def test_copy_accepts_line_wraps_and_canonically_equivalent_unicode(self):
        result = acceptance.fidelity({'copy': {'line': 'Cena €49\nŻółć'}},
                                     self.audit(['Cena\t€49', 'Z\u0307o\u0301łc\u0301']), 'pass')
        self.assertEqual(result['status'], 'pass', result)



class OutsideTheContract(unittest.TestCase):
    """A HyperFrames reel (owner's test reel, 2026-10-16) has no copy in its contract and its pacing comes from
    motion_activity.py. Evidence counts only when bound to the exact composition bytes and the exact encoded file."""

    def setUp(self):
        if not have_media():
            self.skipTest('Pillow, ffmpeg and ffprobe are needed')
        from PIL import Image
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = pathlib.Path(self.tmp.name)
        self.video = self.dir / 'reel.mp4'
        write_video(self.video, [Image.new('RGB', (270, 480), (20, 30, 40)) for _ in range(30)])
        (self.dir / 'reel.json').write_text(json.dumps({'id': 'reel', 'revision': 1, 'fps': {'num': 30, 'den': 1}, 'totalFrames': 30,
                                                        'width': 270, 'height': 480}), encoding='utf-8')
        self.composition = self.dir / 'index.html'
        self.composition.write_text('<html><body>Fleki w 20 minut</body></html>', encoding='utf-8')
        digest = lambda p: __import__('hashlib').sha256(p.read_bytes()).hexdigest()
        audit = {'evidence_binding': {'kind': 'composition', 'contract': None, 'composition': {'name': 'index.html', 'sha256': digest(self.composition)}},
                 'samples': [{'texts': [{'text': 'Fleki w 20 minut'}]}, {'texts': [{'text': 'Zostaw buty.'}, {'text': 'Weź kwit.'}]}]}
        (self.dir / 'audit.json').write_text(json.dumps(audit), encoding='utf-8')
        activity = {'verdict': 'PASS', 'still_share': 0.1, 'longest_still_seconds': 1.17, 'problems': [], 'video_sha256': digest(self.video)}
        (self.dir / 'activity.json').write_text(json.dumps(activity), encoding='utf-8')

    def tearDown(self):
        self.tmp.cleanup()

    def argv(self, *lines, composition=True):
        (self.dir / 'copy.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
        argv = [str(self.dir / 'reel.json'), '--video', str(self.video), '--text-audit', str(self.dir / 'audit.json'), '--source-review', 'pass',
                '--copy', str(self.dir / 'copy.txt'), '--motion-activity', str(self.dir / 'activity.json')]
        return argv + (['--composition', str(self.composition)] if composition else [])

    def test_locked_copy_is_checked_in_an_audit_bound_to_the_composition(self):
        _, ok = run(acceptance.main, self.argv('Fleki w 20 minut', 'Zostaw buty. Weź kwit.'))
        self.assertEqual(ok['verdicts']['B_fidelity']['status'], 'pass', ok['verdicts']['B_fidelity'])
        self.assertIn('all 2 copy entries', ok['verdicts']['B_fidelity']['evidence'][0])
        _, wrong = run(acceptance.main, self.argv('Fleki w 30 minut'))
        self.assertEqual(wrong['verdicts']['B_fidelity']['status'], 'fail')

    def test_an_audit_of_other_bytes_or_without_a_composition_does_not_count(self):
        _, unbound = run(acceptance.main, self.argv('Fleki w 20 minut', composition=False))
        self.assertEqual(unbound['verdicts']['B_fidelity']['status'], 'not_verified')
        self.composition.write_text('<html><body>Fleki w 25 minut</body></html>', encoding='utf-8')
        _, changed = run(acceptance.main, self.argv('Fleki w 20 minut'))
        self.assertEqual(changed['verdicts']['B_fidelity']['status'], 'fail')

    def test_motion_activity_of_this_file_is_pacing_evidence_but_not_a_viewing(self):
        _, result = run(acceptance.main, self.argv('Fleki w 20 minut'))
        temporal = result['verdicts']['D_temporal']
        self.assertTrue(any('motion activity on the encoded file: PASS' in e for e in temporal['evidence']), temporal)
        self.assertNotIn('no pacing samples from frames', temporal['findings'])
        self.assertEqual(temporal['status'], 'not_verified')
        activity = json.loads((self.dir / 'activity.json').read_text(encoding='utf-8'))
        activity['video_sha256'] = '0' * 64
        (self.dir / 'activity.json').write_text(json.dumps(activity), encoding='utf-8')
        _, other = run(acceptance.main, self.argv('Fleki w 20 minut'))
        self.assertFalse(any('motion activity on the encoded file' in e for e in other['verdicts']['D_temporal']['evidence']))

class SelectedFormat(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.score = {'id': 'formats', 'revision': 1, 'width': 160, 'height': 90, 'fps': {'num': 30, 'den': 1},
                      'totalFrames': 30, 'copy': {'line': 'Hello'}, 'scenes': [
                          {'id': 's', 'kind': 'line-reveal', 'start': 0, 'end': 30, 'holds': [[5, 25]], 'params': {'lines': ['line'], 'sizes': [20]}}],
                      'formats': [{'id': 'portrait', 'width': 90, 'height': 160},
                                  {'id': 'square', 'width': 96, 'height': 96},
                                  {'id': 'same-size', 'width': 90, 'height': 160, 'params': {'s': {'sizes': [40]}}}]}
        self.contract = self.root/'c.json'
        self.contract.write_text(json.dumps(self.score))

    def test_timing_uses_the_selected_dimensions_and_params(self):
        self.score.update(totalFrames=180, width=960, height=540, motion={'lineStaggerFrames': 0},
                          copy={'one': 'June', 'two': 'July', 'long': 'One two three four five six seven eight nine ten eleven'})
        self.score['scenes'][0].update(end=180, holds=[[60, 170]])
        variant = self.score['formats'][0]
        variant.update(width=540, height=960)
        short = {'lines': ['one', 'two'], 'entry': 'words'}
        long = {'lines': ['long', 'two'], 'entry': 'lines'}
        for wide, tall in ((short, long), (long, short)):
            self.score['scenes'][0]['params'] = wide
            variant['params'] = {'s': tall}
            self.contract.write_text(json.dumps(self.score))
            for fmt in ('portrait', 'base', None):
                args = ['--format', fmt] if fmt else []
                _, report = run(critique.main, [str(self.contract), '--no-frames', *args])
                portrait = fmt == 'portrait'
                chosen = tall if portrait else wide
                own = small_contract([dict(self.score['scenes'][0], params=chosen)], 180, self.score['copy'],
                                     540 if portrait else 960, 960 if portrait else 540)
                expected = critique.Critique(dict(own, motion=self.score['motion']))
                expected.timing()
                for area in ('hook', 'motion'):
                    self.assertEqual([f for f in report['findings'] if f['area'] == area],
                                     [f for f in expected.findings if f['area'] == area])
                self.assertEqual('text amount' in report['by_area'], portrait and chosen == long)
                self.assertEqual('readability' in report['by_area'], chosen == long)
                self.assertEqual(report['timing_format'], fmt or 'base')

    def test_actual_encoded_sizes_follow_explicit_format(self):
        if not have_media(): self.skipTest('FFmpeg required')
        for fmt, width, height in [('base', 160, 90), ('portrait', 90, 160), ('square', 96, 96)]:
            video = self.root/f'{fmt}.mp4'
            subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', f'color=s={width}x{height}:r=30:d=1',
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', str(video)], check=True)
            code, report = run(acceptance.main, [str(self.contract), '--video', str(video), '--format', fmt])
            self.assertEqual(report['verdicts']['A_technical']['status'], 'pass', report)
            self.assertEqual(report['format'], fmt)
        wrong = run(acceptance.main, [str(self.contract), '--video', str(video), '--format', 'portrait'])[1]
        self.assertEqual(wrong['verdicts']['A_technical']['status'], 'fail')

    def test_format_identity_and_aggregate_frames_are_respected(self):
        review = bound_report({'formats': ['base', 'portrait'], 'frames': [
            {'format': 'base', 'checked': True, 'issues': [{'severity': 'error', 'check': 'cut'}]},
            {'format': 'portrait', 'checked': True, 'issues': []}]}, self.contract)
        path = self.root/'review.json'; path.write_text(json.dumps(review))
        argv = [str(self.contract), '--review', str(path), '--composition-review', 'pass']
        portrait = run(acceptance.main, [*argv, '--format', 'portrait'])[1]
        self.assertEqual(portrait['verdicts']['C_composition']['status'], 'pass', portrait)
        self.assertEqual(run(acceptance.main, [*argv, '--format', 'base'])[1]['overall'], 'blocked')
        self.assertEqual(run(acceptance.main, [*argv, '--format', 'same-size'])[1]['verdicts']['C_composition']['status'], 'not_verified')

    def test_nonbase_audit_needs_its_own_id_even_for_equal_dimensions(self):
        audit = bound_report({'samples': [{'texts': [{'text': 'Hello'}]}]}, self.contract)
        path = self.root/'audit.json'
        argv = [str(self.contract), '--text-audit', str(path), '--source-review', 'pass', '--format', 'portrait']
        path.write_text(json.dumps(audit))
        self.assertEqual(run(acceptance.main, argv)[1]['verdicts']['B_fidelity']['status'], 'not_verified')
        audit['evidence_binding']['format'] = 'same-size'
        path.write_text(json.dumps(audit))
        self.assertEqual(run(acceptance.main, argv)[1]['overall'], 'blocked')
        audit['evidence_binding']['format'] = 'portrait'
        path.write_text(json.dumps(audit))
        self.assertEqual(run(acceptance.main, argv)[1]['verdicts']['B_fidelity']['status'], 'pass')
        self.contract.write_bytes(self.contract.read_bytes() + b' ')
        self.assertEqual(run(acceptance.main, argv)[1]['overall'], 'blocked')

    def test_unknown_format_is_a_controlled_input_error(self):
        done = subprocess.run([sys.executable, str(REVIEW/'acceptance.py'), str(self.contract), '--format', 'missing'],
                              capture_output=True, text=True)
        self.assertEqual(done.returncode, 2)
        self.assertIn('Unknown format', done.stderr)
        self.assertNotIn('Traceback', done.stderr)

    def test_portrait_video_critique_binds_original_bytes_and_samples_pacing(self):
        if not have_media(): self.skipTest('FFmpeg required')
        video = self.root/'v.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=s=90x160:r=30:d=1',
                        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', str(video)], check=True)
        code, report = run(critique.main, [str(self.contract), '--video', str(video), '--format', 'portrait'])
        self.assertIn(report['status'], ('checked', 'issues'), report)
        self.assertEqual(report['evidence_binding']['format'], 'portrait')
        self.assertEqual(report['evidence_binding']['contract']['sha256'], hashlib.sha256(self.contract.read_bytes()).hexdigest())
        self.assertTrue(report['pacing'])
        self.assertEqual(report['evidence_binding']['video_sha256'], hashlib.sha256(video.read_bytes()).hexdigest())

    def test_action_strip_uses_the_requested_video_frames_without_scoring_them(self):
        if not have_media(): self.skipTest('FFmpeg required')
        from PIL import Image
        video = self.root/'ramp.mp4'
        write_video(video, [Image.new('RGB', (90, 160), (8*n,)*3) for n in range(30)], (90, 160))
        args = [str(self.contract), '--video', str(video), '--format', 'portrait']
        out = self.root/'detail'
        code, plain = run(critique.main, [*args, '--out', str(self.root/'plain')])
        status, result = run(critique.main, [*args, '--action', '13', '--out', str(out)])
        self.assertIn(status, (0, 1))
        self.assertEqual(code, status)
        self.assertNotIn('actions', plain)
        for key in ('evidence_binding', 'findings', 'pacing', 'score', 'verdicts', 'keyframes'):
            self.assertEqual(result[key], plain[key])
        self.assertEqual(pathlib.Path(plain['contact_sheet']).read_bytes(), pathlib.Path(result['contact_sheet']).read_bytes())
        frames = [8, 12, 13, 14, 18]
        self.assertEqual(result['actions'], [{'format': 'portrait', 'target': 13, 'frames': frames, 'file': 'action-1.png'}])
        with Image.open(out/'action-1.png') as strip:
            for i, n in enumerate(frames):
                pixel = strip.getpixel((round((i + .5) * strip.width / len(frames)), strip.height // 2))
                self.assertAlmostEqual(pixel[0], 8*n, delta=3)

    def test_preview_action_keeps_each_format_and_clamps_at_the_start(self):
        if not have_media(): self.skipTest('Pillow required')
        out = self.root/'preview'
        code, report = run(critique.main, [str(self.contract), '--action', '0', '--out', str(out)])
        self.assertIn(code, (0, 1), report.get('frames'))
        self.assertEqual([a['format'] for a in report['actions']], report['formats'])
        for i, a in enumerate(report['actions'], 1):
            self.assertEqual(a['frames'], [0, 1, 5])
            self.assertTrue((out/f'action-{i}.png').is_file())

    def test_action_cannot_label_a_missing_video_frame(self):
        if not have_media(): self.skipTest('FFmpeg required')
        from PIL import Image
        video = self.root/'short.mp4'
        write_video(video, [Image.new('RGB', (160, 90), 'white')] * 29, (160, 90))
        args = [str(self.contract), '--video', str(video), '--action']
        code, report = run(critique.main, [*args, '28', '--out', str(self.root/'last')])
        self.assertIn(code, (0, 1))
        self.assertEqual(report['actions'][0]['frames'], [23, 27, 28])
        code, report = run(critique.main, [*args, '29', '--out', str(self.root/'missing')])
        self.assertEqual(code, 3)
        self.assertEqual(report['status'], 'incomplete')
        self.assertNotIn('actions', report)

    def test_invalid_action_fails_before_creating_output(self):
        out = self.root/'invalid'
        for option in (['0'], ['-1', '--out', str(out)], ['30', '--out', str(out)], ['0', '--out', str(out), '--no-frames']):
            done = subprocess.run([sys.executable, str(REVIEW/'critique.py'), str(self.contract), '--action', *option],
                                  capture_output=True, text=True)
            self.assertEqual(done.returncode, 2, done.stdout)
            self.assertIn('--action', done.stderr)
            self.assertFalse(out.exists())


class DeliveryPackage(unittest.TestCase):
    """Ideas from social-motion-agent (MIT), rewritten: package only the exact file the evidence judged."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = pathlib.Path(self.temp.name)
        self.contract = root / 'reel.motion.json'
        self.contract.write_bytes(PROOF.read_bytes())
        self.video = root / 'reel.mp4'
        self.video.write_bytes(b'synthetic encoded file')
        self.script = root / 'reel.render.py'
        self.script.write_text('# render script\n')
        self.audit = root / 'audit.json'
        self.audit.write_text(json.dumps(bound_report({'verdict': 'pass', 'samples': [{'issues': [], 'texts': [
            {'text': v, 'visible': 'complete'} for v in json.loads(PROOF.read_bytes())['copy'].values()]}]}, self.contract)))
        self.pack = root / 'delivery'
        patcher = mock.patch.object(acceptance, 'technical', return_value=acceptance.verdict('pass', ['synthetic probe']))
        patcher.start()
        self.addCleanup(patcher.stop)

    def decide(self, *args):
        return run(acceptance.main, [str(self.contract), '--video', str(self.video), '--text-audit', str(self.audit),
                                    '--source-review', 'pass', '--composition-review', 'pass', '--pack', str(self.pack),
                                    '--include', str(self.script), *args])

    def test_the_review_and_delivery_examples_do_not_invent_a_viewing(self):
        guide = (REVIEW / 'README.md').read_text(encoding='utf-8').replace('\\' + '\n', ' ')
        commands = [shlex.split(line)[2:] for line in guide.splitlines() if line.startswith('python acceptance.py ')]
        self.assertEqual({'--pack' in args for args in commands}, {False, True})
        development = (REVIEW.parents[1] / 'references/motion-development-review.md').read_text(encoding='utf-8')
        check = [shlex.split(line)[2:] for line in development.splitlines()
                 if line.startswith('python3 assets/motion-review/acceptance.py ')]
        self.assertEqual(len(check), 1)
        commands.extend(check)

        review = self.contract.with_name('review.json')
        review.write_text(json.dumps(bound_report({'frames': [{'checked': True}]}, self.contract)))
        report = self.contract.with_name('critique.json')
        report.write_text(json.dumps(bound_report({'status': 'checked', 'score': 100, 'findings': [],
            'pacing': [{'scene': 's', 'longest_still_s': 1, 'allowed_s': 2}]}, self.contract, self.video)))
        paths = {'video.motion.json': self.contract, 'video.mp4': self.video, 'video.render.py': self.script,
                 'critique-r2/critique.json': report, 'review-r2/review.json': review,
                 'audit-r2/text-audit.json': self.audit, 'delivery-r2': self.pack}
        for command in commands:
            with self.subTest(command=command):
                code, result = run(acceptance.main, [str(paths.get(word, word)) for word in command])
                self.assertEqual((code, result['overall']), (3, 'deliverable_with_limits'))
                verdicts = result['verdicts']
                self.assertEqual(verdicts['A_technical']['status'], 'pass')
                for key in ('B_fidelity', 'C_composition', 'D_temporal'):
                    self.assertEqual(verdicts[key]['status'], 'not_verified')
                self.assertIn('nobody watched', ' '.join(verdicts['D_temporal']['findings']))
        self.assertIn('nobody watched', (self.pack / 'HANDOFF.md').read_text())

    def test_blocked_film_is_never_packaged(self):
        code, result = self.decide('--source-review', 'fail')
        self.assertEqual((code, result['overall']), (1, 'blocked'))
        self.assertFalse(self.pack.exists())

    def test_package_holds_the_judged_file_its_evidence_and_a_handoff(self):
        code, result = self.decide()
        self.assertEqual(result['overall'], 'deliverable_with_limits')
        self.assertEqual(code, 3)
        video_hash = hashlib.sha256(self.video.read_bytes()).hexdigest()
        self.assertEqual(result['evidence_binding']['video_sha256'], video_hash)
        manifest = json.loads((self.pack / 'manifest.json').read_text())
        files = {entry['path']: entry for entry in manifest['files']}
        self.assertEqual(files['reel.mp4']['sha256'], video_hash)
        for path in ('reel.motion.json', 'source/reel.render.py', 'evidence/text-audit.json', 'acceptance.json'):
            self.assertIn(path, files)
            self.assertEqual(files[path]['sha256'], hashlib.sha256((self.pack / path).read_bytes()).hexdigest())
        handoff = (self.pack / 'HANDOFF.md').read_text()
        self.assertIn(video_hash, handoff)
        self.assertIn('deliverable_with_limits', handoff)
        self.assertIn('nobody watched the encoded file at normal speed', handoff)

    def test_package_keeps_the_folders_of_included_sources(self):
        # 2026-10-31 Codex retest: fonts/ and textures/ named by the contract were flattened into source/.
        root = pathlib.Path(self.temp.name)
        (root / 'fonts').mkdir()
        font = root / 'fonts' / 'Oxanium.woff2'
        font.write_bytes(b'font')
        code, result = self.decide('--include', str(font))
        self.assertEqual(code, 3)
        files = {entry['path'] for entry in json.loads((self.pack / 'manifest.json').read_text())['files']}
        self.assertIn('source/fonts/Oxanium.woff2', files)
        self.assertIn('source/reel.render.py', files)
        self.assertEqual((self.pack / 'source/fonts/Oxanium.woff2').read_bytes(), b'font')

    def test_existing_folder_or_missing_video_is_refused(self):
        self.pack.mkdir()
        with redirect_stdout(io.StringIO()):
            self.assertEqual(acceptance.main([str(self.contract), '--video', str(self.video), '--pack', str(self.pack)]), 2)
            self.assertEqual(acceptance.main([str(self.contract), '--pack', str(self.temp.name) + '/other']), 2)
        self.assertEqual(list(self.pack.iterdir()), [])


if __name__ == '__main__':
    unittest.main()
