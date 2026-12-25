#!/usr/bin/env python3
"""Check frames from an engine that is not a page: a path tracer, Blender, a program of your own.

  python3 kit/check_external.py --cmd ".venv/bin/python film.py --frames {frames} --out {out}" --frames 0,60,119

Runs the command twice, the second time with the frames in the opposite order, and compares the pictures: a frame
must depend on its number only. Also stops on a missing or flat (one colour) frame. The command gets {frames} (numbers
with commas) and {out} (an empty folder) and must save one PNG per frame with the number in its name (00060.png,
shot-60.png). Needs FFmpeg. Exit codes match render-engine: 0 good, 3 not repeatable, 4 flat, 2 the command failed.
"""
import argparse
import json
from pathlib import Path
import re
import shlex
import subprocess
import sys
import tempfile
import time


def pixels(path):
    # A PAM header carries the actual dimensions and channel count in the same decode.
    got = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-frames:v', '1', '-pix_fmt', 'rgba',
                          '-c:v', 'pam', '-f', 'image2pipe', '-'], capture_output=True)
    header, _, rgba = got.stdout.partition(b'ENDHDR\n')
    fields = dict(re.findall(rb'^(WIDTH|HEIGHT|DEPTH|MAXVAL) (\d+)$', header, re.M))
    size = tuple(int(fields.get(k, 0)) for k in (b'WIDTH', b'HEIGHT'))
    if (got.returncode or not rgba or fields.get(b'DEPTH') != b'4' or fields.get(b'MAXVAL') != b'255'
            or len(rgba) != 4 * size[0] * size[1]):
        print(f'{path} is not a readable picture: {got.stderr.decode()[-300:]}', file=sys.stderr)
        raise SystemExit(2)
    # Compare visible colour and coverage. Ignore the paint behind a completely clear pixel.
    alpha = rgba[3::4]
    if alpha.count(255) != len(alpha):
        visible = bytearray(rgba)
        for i, a in enumerate(alpha):
            if a != 255:
                for j in range(4 * i, 4 * i + 3):
                    visible[j] = (rgba[j] * a + 127) // 255
        rgba = bytes(visible)
    return size, rgba


def run(command, frames, out):
    """The pictures by frame number, and the seconds per frame."""
    words = [w.replace('{frames}', ','.join(map(str, frames))).replace('{out}', str(out)) for w in shlex.split(command)]
    began = time.time()
    done = subprocess.run(words, capture_output=True, text=True)
    if done.returncode:
        print(f'The command failed ({done.returncode}):\n{(done.stderr or done.stdout)[-2000:]}', file=sys.stderr)
        raise SystemExit(2)
    found = {}
    for p in sorted(Path(out).rglob('*.png')):
        number = re.findall(r'\d+', p.stem)
        if number:
            frame = int(number[-1])
            if frame in found and frame in frames:
                print(f'Two PNGs for frame {frame}: {found[frame]} and {p}', file=sys.stderr)
                raise SystemExit(2)
            found[frame] = p
    missing = [f for f in frames if f not in found]
    if missing:
        print(f'No PNG for frames {missing}. Saved: {sorted(found)}', file=sys.stderr)
        raise SystemExit(2)
    return found, (time.time() - began) / len(frames)


def compare(a, b):
    """The biggest difference of one colour value (0 to 255) and how many values differ."""
    if len(a) != len(b):
        return 255, max(len(a), len(b))
    if a == b:
        return 0, 0
    worst = count = 0
    for x, y in zip(a, b):
        if x != y:
            count += 1
            worst = max(worst, abs(x - y))
    return worst, count


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('--cmd', required=True, help='the render command with {frames} and {out}')
    p.add_argument('--frames', required=True, help='at least two frame numbers with commas')
    p.add_argument('--tolerance', type=int, default=0, help='premultiplied RGB tolerance, 0 to 255. Size and alpha must match exactly.')
    p.add_argument('--allow-flat', action='store_true')
    o = p.parse_args(argv)
    frames = [int(f) for f in o.frames.split(',')]
    if len(set(frames)) < 2 or '{frames}' not in o.cmd or '{out}' not in o.cmd:
        p.error('give two or more different frames, and a command with {frames} and {out}')
    if not 0 <= o.tolerance <= 255:
        p.error('--tolerance must be in [0, 255]')
    report = []
    with tempfile.TemporaryDirectory() as a, tempfile.TemporaryDirectory() as b:
        first, seconds = run(o.cmd, frames, a)
        second, _ = run(o.cmd, frames[::-1], b)
        expected = None
        for f in frames:
            size, one = pixels(first[f])
            other, two = pixels(second[f])
            expected = expected or size
            same_size = size == other == expected
            same_alpha = one[3::4] == two[3::4]
            worst, count = compare(one, two)
            report.append({'frame': f, 'size': size, 'repeat_size': other, 'same_size': same_size, 'same_alpha': same_alpha,
                           'deterministic': same_size and same_alpha and worst <= o.tolerance,
                           'max_difference': worst, 'different_values': count,
                           'flat': one.count(one[:4]) == len(one) // 4})
    print(json.dumps({'seconds_per_frame': round(seconds, 2), 'frames': report}, indent=2))
    if not all(r['deterministic'] for r in report):
        print('A frame came out differently when the order changed: look for a random number without a seed taken from the frame, '
              'state kept between frames, or a clock.', file=sys.stderr)
        return 3
    if not o.allow_flat and any(r['flat'] for r in report):
        print('A frame is one flat colour. Pass --allow-flat when that is intended.', file=sys.stderr)
        return 4
    return 0


if __name__ == '__main__':
    sys.exit(main())
