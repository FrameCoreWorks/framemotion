#!/usr/bin/env python3
"""Lone frame check: finds a single broken frame in a finished film or a folder of rendered frames.

A frame unlike both of its neighbours, while those two agree with each other, is a fault that no movement or cut makes:
a shadow missing for one frame, a half-written file, an object back at its start, a frame of the wrong scene.
flash_check.py counts full-screen flicker for safety; this looks for the one bad picture.

    python3 lone_frame.py film.mp4 [--allow 3.2,7.5] [--json]
    python3 lone_frame.py frames/ --fps 24

Reads every frame at the film's own rate. Needs Python 3.8+, numpy and ffmpeg (Pillow for a folder). Exit code 1 when a
frame is found, 2 when the input cannot be read. --allow names seconds where a one-frame flash is planned. A fault that
covers only a small part of the picture can be missed: look at the frames as well.

The rule is adapted from flash_scan.py of the Blender motion graphics skill by Seif Hashish (MIT, see NOTICE).
"""
import argparse
import json
from pathlib import Path
import re
import subprocess
import sys

import numpy as np

WIDTH, HEIGHT = 240, 136
MIN_CHANGE = 1.0        # mean change to both neighbours, in steps of 255
RATIO = 2.5             # how many times more than the neighbours differ from each other


def film_frames(path):
    probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=avg_frame_rate',
                            '-of', 'csv=p=0', str(path)], capture_output=True, text=True)
    match = re.match(r'(\d+)/(\d+)', probe.stdout.strip())
    if probe.returncode or not match or not int(match[1]) or not int(match[2]):
        raise ValueError(f'{path}: no readable picture')

    def read():
        size = WIDTH * HEIGHT
        process = subprocess.Popen(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(path), '-map', '0:v:0', '-fps_mode', 'passthrough',
                                    '-vf', f'scale={WIDTH}:{HEIGHT}:flags=area,format=gray', '-f', 'rawvideo', '-'],
                                   stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        while True:
            raw = process.stdout.read(size)
            if len(raw) < size:
                break
            yield np.frombuffer(raw, np.uint8).astype(np.float32)
        process.stdout.close()
        if process.wait():
            raise ValueError(f'{path}: decoding failed')
    return read(), int(match[1]) / int(match[2])


def folder_frames(path):
    from PIL import Image
    files = sorted((f for f in Path(path).iterdir() if f.suffix.lower() in {'.png', '.jpg', '.jpeg'}),
                   key=lambda f: [int(p) if p.isdigit() else p for p in re.split(r'(\d+)', f.name)])

    def read():
        for file in files:
            try:
                with Image.open(file) as picture:
                    yield np.asarray(picture.convert('L').resize((WIDTH, HEIGHT), Image.BOX), np.float32).ravel()
            except OSError as error:
                raise ValueError(f'{file.name} cannot be read: {error}')
    return read(), [f.name for f in files]


def find(frames, min_change=MIN_CHANGE, ratio=RATIO):
    """Return (count, [(index, change)]) for frames unlike both neighbours that agree with each other."""
    older = previous = None
    count, last_change, found = 0, 0.0, []
    for frame in frames:
        if previous is not None:
            change = float(np.abs(frame - previous).mean())
            if older is not None:
                least, across = min(change, last_change), float(np.abs(frame - older).mean())
                if least > min_change and least > ratio * across:
                    found.append((count - 1, round(least, 1)))
            last_change = change
        older, previous = previous, frame
        count += 1
    return count, found


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('input', help='a film, or a folder of numbered PNG or JPEG frames')
    parser.add_argument('--fps', type=float, default=30, help='frame rate of a folder of frames')
    parser.add_argument('--allow', default='', help='seconds of planned one-frame flashes, separated by commas')
    parser.add_argument('--json', action='store_true')
    args = parser.parse_args(argv)
    try:
        allowed = [float(t) for t in args.allow.split(',') if t.strip()]
        names, fps = None, args.fps
        if fps <= 0:
            raise ValueError('--fps must be above 0')
        if Path(args.input).is_dir():
            frames, names = folder_frames(args.input)
        else:
            frames, fps = film_frames(args.input)
        count, found = find(frames)
        if count < 3:
            raise ValueError(f'{args.input}: fewer than three frames')
    except (OSError, ValueError) as error:
        print(f'cannot check: {error}', file=sys.stderr)
        return 2
    lone = [{'frame': i, 'seconds': round(i / fps, 3), 'change': change, **({'file': names[i]} if names else {})}
            for i, change in found if not any(abs(i / fps - t) <= 1.5 / fps for t in allowed)]
    report = {'verdict': 'REVISE' if lone else 'PASS', 'frames': count, 'fps': round(fps, 3), 'lone_frames': lone}
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(f"{report['verdict']}: {len(lone)} lone frame(s) in {count}")
        for item in lone[:20]:
            print(f"- {item['seconds']} s, frame {item['frame']} (counted from 0){', ' + item['file'] if names else ''}: "
                  'unlike both neighbours; look at it and draw it again, or name it in --allow when it is planned')
    return 1 if lone else 0


if __name__ == '__main__':
    sys.exit(main())
