"""Films keep the colours of the page: RGB frames are encoded with the BT.709 matrix and say so.

FFmpeg turns RGB into YUV with BT.601 unless told otherwise, and players read untagged HD video as BT.709, so an
encoder without the filter shows a green of 200 as 168.
"""
import importlib.util
import json
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

PLUGIN = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
SKILL = PLUGIN / 'skills/framemotion'
ASSETS = SKILL / 'assets'
COLOURS = [(255, 0, 0), (0, 200, 0), (0, 0, 255), (255, 200, 30)]
MATRIX = 'out_color_matrix=bt709'
# These encode RGB frames (pages, canvases, arrays) to H.264.
ENCODERS = ['motion-export/capture-html.mjs', 'engines/kit/compose.mjs', 'animate-export/export.mjs',
            'art-engine/scripts/engine/render.py', 'cutaway-engine/sims/capture.mjs', 'pixel-engine/tools/lib/fxlib.mjs',
            'reels-engine/styles/what-if-3d/engine/render.mjs', 'launch-engine/shared/scripts/render.mjs',
            'motion-render/render.py', 'motion-quality/film_gate.py', 'reference-breakdown/rea-video/rea_video/redraw.py',
            'reference-breakdown/rea-video/rea_video/remake.py', 'captions/captions.py']


def run(cmd, **kw):
    return subprocess.run(cmd, check=True, capture_output=True, **kw).stdout


def bars(path, *extra):
    raw = b''.join(bytes(c) * 320 for c in COLOURS) * 720
    run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1280x720', '-r', '10', '-i', '-', *extra, str(path)], input=raw)


def seen(path):
    """The colours a player shows for HD video: BT.709."""
    raw = run(['ffmpeg', '-v', 'error', '-i', str(path), '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24',
               '-frames:v', '1', '-f', 'rawvideo', '-'])
    row = 300 * 1280 * 3
    return [tuple(raw[row + (160 + 320 * k) * 3:][:3]) for k in range(4)]


def tags(path):
    s = json.loads(run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', str(path)]))['streams'][0]
    return [s.get(k) for k in ('color_space', 'color_primaries', 'color_transfer', 'color_range')]


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe') and shutil.which('node'), 'ffmpeg, ffprobe and node are needed')
class ColourEncode(unittest.TestCase):
    def close(self, path, tolerance=4):
        for got, want in zip(seen(path), COLOURS):
            self.assertLessEqual(max(abs(a - b) for a, b in zip(got, want)), tolerance, f'{path.name}: shows {got}, the page has {want}')

    def test_captured_page_shows_its_own_colours(self):
        with tempfile.TemporaryDirectory() as d:
            png, out = Path(d, 'c.png'), Path(d, 'film.mp4')
            bars(png, '-frames:v', '1')
            js = ("const {encoderArgs, parseFps} = await import(process.argv[1]);"
                  "console.log(JSON.stringify(encoderArgs({out: process.argv[2], rate: parseFps('10'), total: 1})))")
            args = json.loads(run(['node', '--input-type=module', '-e', js, (ASSETS / 'motion-export/capture-html.mjs').as_uri(), str(out)]))
            run(['ffmpeg', *args], input=png.read_bytes())
            self.close(out)
            self.assertEqual(tags(out), ['bt709', 'bt709', 'bt709', 'tv'])

    def test_burning_captions_keeps_the_colours_of_a_tagged_film(self):
        spec = importlib.util.spec_from_file_location('captions_colour', ASSETS / 'captions/captions.py')
        captions = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(captions)
        with tempfile.TemporaryDirectory() as d:
            film, out, srt = Path(d, 'film.mp4'), Path(d, 'out.mp4'), Path(d, 'c.srt')
            t = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
            bars(film, '-vf', 'loop=9:1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,'
                 'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv', '-c:v', 'libx264', '-crf', '12', *t)
            srt.write_text('1\n00:00:00,100 --> 00:00:00,800\nHello\n')
            captions.burn(str(film), captions.read_cues(str(srt)), str(out))
            self.close(out, 6)  # two 8-bit conversions
            self.assertEqual(tags(out), ['bt709', 'bt709', 'bt709', 'tv'])

    def test_every_encoder_of_rgb_frames_names_the_matrix(self):
        missing = [p for p in ENCODERS if MATRIX not in (ASSETS / p).read_text(encoding='utf-8')]
        self.assertEqual(missing, [])

    def test_every_documented_png_to_film_command_names_the_matrix(self):
        bad = []
        for doc in SKILL.rglob('*.md'):
            if 'upstream' in doc.parts or 'library' in doc.parts:
                continue
            text = doc.read_text(encoding='utf-8').replace('\\\n', ' ')
            for line in text.splitlines():
                if re.search(r'ffmpeg .*%0\dd\.png.*-c:v (libx264|prores_ks)', line) and MATRIX not in line:
                    bad.append(f'{doc.relative_to(SKILL)}: {line.strip()[:80]}')
        self.assertEqual(bad, [])


if __name__ == '__main__':
    unittest.main()
