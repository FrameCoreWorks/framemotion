#!/usr/bin/env python3
"""Sync check: do the cuts of a rendered film land on the sound, and does any cut startle?

For every cut (given, or detected in the picture) it prints the offset to the nearest strong
audio onset and the loudness jump into the cut. A cut fails when it is more than 100 ms
(about 3 frames) from an onset, or when the sound jumps more than 6 dB against the second
before it. A cut into silence counts as on the beat. The first second and the last second
are skipped: there is no "before" at the start, and a fade-out is not a cut.

    python3 sync_check.py film.mp4 --cuts 1.5,3.0,4.5
    python3 sync_check.py film.mp4 --cues-file cues.json      # [1.5, 3.0] or {"cuts": [1.5, 3.0]}
    python3 sync_check.py film.mp4                            # detect cuts in the picture (scene > 0.4)
    python3 sync_check.py film.mp4 --json

Needs Python 3.8+, numpy and ffmpeg. Declared cuts are preferred: fast camera moves read as
cuts to the detector. The idea of an onset and startle check comes from the soundtrack skill
of iart-ai/javascript-animation-skills (MIT, iart.ai); this is our own code. Exit code 1 when a
cut fails, 2 when the file cannot be read or has no sound.
"""
import argparse
import hashlib
import json
import re
import subprocess
import sys

import numpy as np

RATE = 22050
HOP = 256                 # about 11.6 ms
OFF_BEAT_MS = 100
STARTLE_DB = 6.0
SEARCH_MS = 250           # how far from a cut an onset may be and still be reported
SILENCE_DB = -50.0
AFTER_S = 0.25
BEFORE_S = 1.0
EDGE_S = 1.0


def read_audio(path):
    run = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'],
                         capture_output=True)
    if run.returncode != 0:
        raise ValueError(f'cannot read {path}: ' + (run.stderr.decode(errors='replace').strip().splitlines() or ['no audio'])[-1])
    audio = np.frombuffer(run.stdout, np.float32)
    if audio.size < RATE // 2:
        raise ValueError(f'{path} has no usable sound track')
    return audio


def level_db(audio):
    """RMS level in dBFS per hop."""
    count = audio.size // HOP
    frames = audio[: count * HOP].reshape(count, HOP).astype(np.float64)
    return 20 * np.log10(np.sqrt((frames ** 2).mean(axis=1)) + 1e-9)


def onsets(db):
    """Hop times (s) where the level rises by 4 dB or more within three hops and then peaks."""
    rise = db[3:] - db[:-3]
    times = []
    for index in range(1, rise.size - 1):
        if rise[index] >= 4.0 and rise[index] >= rise[index - 1] and rise[index] > rise[index + 1] and db[index + 3] > SILENCE_DB:
            times.append((index + 1) * HOP / RATE)   # the rise started about here
    return np.array(times)


def window_db(audio, start, end):
    chunk = audio[max(0, int(start * RATE)): int(end * RATE)].astype(np.float64)
    if chunk.size == 0:
        return None
    return 20 * np.log10(np.sqrt((chunk ** 2).mean()) + 1e-9)


def detect_cuts(path, threshold=0.4):
    run = subprocess.run(['ffmpeg', '-v', 'info', '-i', path, '-an', '-vf', f"select='gt(scene,{threshold})',showinfo",
                          '-f', 'null', '-'], capture_output=True)
    return [float(m) for m in re.findall(r'pts_time:([0-9.]+)', run.stderr.decode(errors='replace'))]


def duration(path):
    run = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True)
    return float(run.stdout.decode().strip())


def measure(audio, cuts, total):
    db = level_db(audio)
    marks = onsets(db)
    rows = []
    for cut in sorted(cuts):
        row = {'cut': round(cut, 3)}
        if cut < EDGE_S or cut > total - EDGE_S:
            row['status'] = 'SKIP'
            row['note'] = 'first or last second'
            rows.append(row)
            continue
        after = window_db(audio, cut, cut + AFTER_S)
        before = window_db(audio, cut - BEFORE_S, cut)
        row['jump_db'] = round(after - before, 1)
        near = marks[np.abs(marks - cut) <= SEARCH_MS / 1000] if marks.size else marks
        silence = after < SILENCE_DB
        problems = []
        if near.size:
            nearest = near[np.argmin(np.abs(near - cut))]
            row['offset_ms'] = int(round((nearest - cut) * 1000))
            if abs(row['offset_ms']) > OFF_BEAT_MS:
                problems.append('OFF-BEAT')
        elif silence:
            row['note'] = 'cut into silence'
        else:
            row['offset_ms'] = None
            problems.append('OFF-BEAT')
        if row['jump_db'] > STARTLE_DB:
            problems.append('STARTLE')
        row['status'] = '+'.join(problems) if problems else 'OK'
        rows.append(row)
    return rows


def load_cues(path):
    data = json.load(open(path))
    if isinstance(data, dict):
        data = data.get('cuts', data.get('cues', []))
    return [float(item['t'] if isinstance(item, dict) else item) for item in data]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('media')
    parser.add_argument('--cuts', help='comma-separated cut times in seconds')
    parser.add_argument('--cues-file')
    parser.add_argument('--json', action='store_true')
    args = parser.parse_args(argv)
    try:
        audio = read_audio(args.media)
        total = duration(args.media)
        if args.cuts:
            cuts = [float(x) for x in args.cuts.split(',') if x.strip()]
        elif args.cues_file:
            cuts = load_cues(args.cues_file)
        else:
            cuts = detect_cuts(args.media)
    except (ValueError, OSError, json.JSONDecodeError) as error:
        print(str(error), file=sys.stderr)
        return 2
    rows = measure(audio, cuts, total)
    failed = [r for r in rows if r['status'] not in ('OK', 'SKIP')]
    digest = hashlib.sha256(open(args.media, 'rb').read()).hexdigest()
    report = {'seconds': round(total, 2), 'cuts': rows, 'verdict': 'REVISE' if failed else 'PASS', 'media_sha256': digest,
              'note': 'Onsets are an energy estimate, not frame-exact: listen around every cut that fails.'}
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(f"{report['verdict']}: {len(rows) - len(failed)} of {len(rows)} cuts clean")
        for r in rows:
            print(f"- {r['cut']:>7.3f} s  {r['status']:<18} offset {r.get('offset_ms', '-')} ms  jump {r.get('jump_db', '-')} dB  {r.get('note', '')}".rstrip())
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
