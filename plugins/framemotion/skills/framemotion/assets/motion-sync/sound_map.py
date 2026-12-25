#!/usr/bin/env python3
"""Sound map of a recording, a comparison with a reference track, and a check of sounds against the picture.

  map <file> [--out map.json] [--music auto|always|never] [--max-seconds 900] [--json]
      What the file holds and when (voice, music, both, noise, silence), loudness, the noise under the voice, hits
      with their times, faults with evidence and a repair, and the music map when there is music.
  compare <file> --ref <reference> [--json]
      Loudness, dynamics, tone balance and stereo width against a track the user chose, with the change each needs.
  cues <film or mix> --cues <cues.json or "1.2,3.4"> [--fps 30] [--max-seconds 900] [--json]
      For every moment in the picture: is there a hit, how far from it, and does it rise above what was playing.
  effect <sound> [--at 3.2] [--next 4.0] [--bed music.wav] [--json]
      One effect before it is placed: where its attack is, whether its tail fits before the next event, and whether
      the bed under it covers it.

Our own FrameCore Works code (Apache-2.0). It needs FFmpeg and Python only: no Earshot runtime, models or network.
Every finding carries "clear", "likely" or "uncertain". These are measurements, not a listening test, and none of
them says whether a sound suits the story; Earshot's `match` (models) or a person's ears do that.
"""
from __future__ import annotations

import argparse
import array
import cmath
import hashlib
import json
import math
from operator import mul
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import music_map as mm  # noqa: E402  FrameCut owns this file; the copy here is byte-identical

SCHEMA = 'framecore-sound-map/1'
RATE, SIZE, HOP = 8000, 1024, 512
STEP = HOP / RATE                       # seconds per spectrum
BLOCK, STRIDE = 47, 15                  # spectra per judged block (3 s) and between blocks (about 1 s)
GRID = 200                              # level steps per second for hits
SHORT = 160                             # samples per level frame (20 ms)
# Logistic weights fitted on real recordings (audiobooks in five languages, Apollo tapes, 1920s discs, netlabel
# releases, rain, sea, traffic), mixes of them, and voices in simulated rooms; the order is that of block_features(), the last one is the constant.
VOICE = (-6.3545, 1.5191, -0.7653, 4.6953, 0.6268, -0.1368, -2.4113, 0.0496, -0.0780, -4.2774)
MUSIC = (4.5405, -0.0005, 0.2645, 4.7330, 0.2785, -1.4642, 6.0958, 0.2052, 0.2201, -1.3441)
BANDS = (('sub', 20, 60), ('bass', 60, 150), ('low_mid', 150, 500), ('mid', 500, 2000), ('presence', 2000, 5000),
         ('treble', 5000, 10000), ('air', 10000, 18000))


TURNED = 'pan=stereo|c0=c0|c1=-1*c1'


class SoundMapError(Exception):
    pass


# ---------------------------------------------------------------- reading
def run(path, *args):
    done = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-nostats', '-i', str(path), *args], capture_output=True)
    log = done.stderr.decode('utf-8', 'replace')
    if 'does not contain any stream' in log or 'matches no streams' in log:
        raise SoundMapError(f'{Path(path).name} has no sound')
    if done.returncode:
        raise SoundMapError(f'FFmpeg could not read {path}: ' + (log.strip().splitlines() or ['no output'])[-1])
    return done.stdout, log


def samples(path, rate, seconds, kind='f', channels=1, chain=None):
    form = {'f': 'f32le', 'h': 's16le'}[kind]
    size = array.array(kind).itemsize
    raw, _ = run(path, '-t', str(seconds), '-vn', '-ac', str(channels), *(['-ar', str(rate)] if rate else []), *(['-af', chain] if chain else []), '-f', form, '-')
    out = array.array(kind)
    out.frombytes(raw[:len(raw) // size * size])
    if sys.byteorder == 'big':
        out.byteswap()
    return out


def probe(path):
    if not Path(path).is_file():
        raise SoundMapError(f'not found: {path}')
    done = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries',
                           'stream=sample_rate,channels,codec_name:format=duration', '-of', 'json', str(path)],
                          capture_output=True, text=True)
    data = json.loads(done.stdout or '{}')
    if not data.get('streams'):
        raise SoundMapError(f'{Path(path).name} has no sound')
    s = data['streams'][0]
    return {'name': Path(path).name, 'duration_s': round(float(data.get('format', {}).get('duration') or 0), 3),
            'sample_rate': int(s['sample_rate']), 'channels': int(s['channels']), 'codec': s.get('codec_name')}


def db(power):
    return 10 * math.log10(max(power, 1e-14))


def middle(values, share=.5):
    values = sorted(values)
    return values[min(len(values) - 1, int(share * len(values)))] if values else 0.0


def finite(value):
    return None if value is None or math.isinf(value) or math.isnan(value) else round(value, 2)


# ---------------------------------------------------------------- spectra
TURN = {n: [cmath.exp(-2j * math.pi * k / n) for k in range(n // 2)] for n in (2 ** i for i in range(3, 11))}
WINDOW = [.5 - .5 * math.cos(2 * math.pi * i / SIZE) for i in range(SIZE)]


def fft(x):
    n = len(x)
    if n == 4:
        a, b, c, d = x[0] + x[2], x[0] - x[2], x[1] + x[3], (x[1] - x[3]) * -1j
        return [a + c, b + d, a - c, b - d]
    even, odd = fft(x[::2]), [w * b for w, b in zip(TURN[n], fft(x[1::2]))]
    return [a + b for a, b in zip(even, odd)] + [a - b for a, b in zip(even, odd)]


def spectra(x):
    """Power spectra in pairs. Keep the same window, final partial pair rule and excluded Nyquist bin."""
    starts = range(0, len(x) - SIZE, HOP)
    if len(starts) < 2:
        return []
    try:
        import numpy as np
    except ImportError:
        return _paired_spectra(x, starts)
    out = []
    # Bound temporary storage even when the recording runs for many minutes.
    for k in range(0, len(starts) - 1, 128):
        batch = starts[k:min(k + 128, len(starts) // 2 * 2)]
        frames = np.asarray([x[i:i + SIZE] for i in batch], dtype=np.float64)
        bins = np.fft.rfft(frames * WINDOW, axis=1)[:, :SIZE // 2]
        out.extend((bins.real ** 2 + bins.imag ** 2).tolist())
    return out


def _paired_spectra(x, starts):
    out = []
    for k in range(0, len(starts) - 1, 2):
        i, j = starts[k], starts[k + 1]
        full = fft([complex(u * w, v * w) for u, v, w in zip(x[i:i + SIZE], x[j:j + SIZE], WINDOW)])
        first, second = [], []
        for u, r in zip(full[:SIZE // 2], full[:1] + full[:SIZE // 2 - 1:-1]):
            s, t = u + r.conjugate(), u - r.conjugate()
            first.append((s.real * s.real + s.imag * s.imag) / 4)
            second.append((t.real * t.real + t.imag * t.imag) / 4)
        out += [first, second]
    return out


def tones(power):
    """Spectral lines between 150 and 3500 Hz that stand clear of their surroundings."""
    out = {}
    for k in range(19, 450):
        v = power[k]
        if v > power[k - 1] and v >= power[k + 1] and v > (power[k - 6] + power[k - 5] + power[k - 4] + power[k + 4] + power[k + 5] + power[k + 6]):
            out[k] = v
    return out


def frame_features(frames):
    """Per spectrum: energy, how much of its tone is held (notes hold, a voice glides), tone share, flatness."""
    energy, held, tonal, flat = [], [], [], []
    lines = [tones(p) for p in frames]
    for i, (power, found) in enumerate(zip(frames, lines)):
        energy.append(sum(power[10:]) + 1e-9)
        total = sum(found.values())
        tonal.append(total * 2.5 / (sum(power[19:450]) + 1e-12))
        before = lines[i - 4], lines[i - 2]
        kept = sum(v for k, v in found.items() if all(k in b or k - 1 in b or k + 1 in b for b in before)) if i >= 4 else 0
        held.append(kept / (total + 1e-12))
        part = power[38:450]
        flat.append(math.exp(sum(math.log(v + 1e-15) for v in part) / len(part)) / (sum(part) / len(part) + 1e-15))
    return energy, held, tonal, flat


def block_features(energy, held, tonal, flat, i, n=BLOCK):
    e = energy[i:i + n]
    level, total, mean = [10 * math.log10(v) for v in e], sum(e), sum(e) / n
    order = sorted(range(n), key=e.__getitem__)
    quiet = order[:n // 3]                                  # what is left between the words tells music from room noise

    def loud(v):
        return sum(a * b for a, b in zip(v[i:i + n], e)) / total

    def gaps(v):
        return sum(v[i + k] for k in quiet) / len(quiet)
    # Flatness and range stop where the recordings the weights were fitted on stop, or a pure tone would run off the scale.
    return (loud(held), loud(tonal), max(-5.0, math.log(loud(flat))), sum(v < .3 * mean for v in e) / n,
            sum(abs(a - b) for a, b in zip(level, level[1:])) / (n - 1), gaps(held), gaps(tonal), max(-5.0, math.log(gaps(flat))),
            max(-50.0, level[order[n // 10]] - level[order[-(n // 10)]]))


def chance(weights, features):
    s = sum(w * f for w, f in zip(weights, features)) + weights[-1]
    return 1 / (1 + math.exp(-max(-30.0, min(30.0, s))))


def sure(p):
    distance = abs(p - .5)
    return 'clear' if distance >= .4 else 'likely' if distance >= .2 else 'uncertain'


WORDS = ('clear', 'likely', 'uncertain')


def find_kinds(frames, levels, seconds):
    """[(start, end, kind, voice chance, music chance)] over the whole file, silence cut out exactly."""
    if len(frames) < BLOCK:
        return []
    slots, quiet = int(math.ceil(seconds)), silences(levels)
    kept = [i for i in range(len(frames)) if not any(a - .05 < i * STEP < b for a, b in quiet)]      # silence is no evidence
    if len(kept) < BLOCK:
        return [(a, min(b, seconds), 'silence', None, None) for a, b in quiet]
    features = frame_features([frames[i] for i in kept])
    votes = [[] for _ in range(slots)]
    for i in sorted({*range(0, len(kept) - BLOCK + 1, STRIDE), len(kept) - BLOCK}):
        f = block_features(*features, i)
        pair = chance(VOICE, f), chance(MUSIC, f)
        for s in {min(slots - 1, int(k * STEP)) for k in kept[i:i + BLOCK]}:
            votes[s].append(pair)
    last, marks = (.5, .5), []
    for v in votes:
        last = tuple(sum(p[k] for p in v) / len(v) for k in (0, 1)) if v else last
        marks.append(last)
    names = {(True, True): 'voice_over_music', (True, False): 'voice', (False, True): 'music', (False, False): 'noise'}
    labels = [names[p[0] >= .5, p[1] >= (.6 if p[0] >= .5 else .5)] for p in marks]
    for k in range(1, slots - 1):                           # one odd second inside a stretch is a misreading
        if labels[k - 1] == labels[k + 1] != labels[k]:
            labels[k] = labels[k - 1]
    parts = []
    for k, label in enumerate(labels):
        if parts and parts[-1][2] == label:
            parts[-1][1] = min(seconds, k + 1)
            parts[-1][3].append(marks[k])
        else:
            parts.append([k, min(seconds, k + 1), label, [marks[k]]])
    out = []
    for a, b, label, p in parts:
        voice, music = (sum(q[k] for q in p) / len(p) for k in (0, 1))
        at = a
        for s, e in quiet:
            if e <= at or s >= b:
                continue
            if s > at:
                out.append((at, s, label, voice, music))
            at = max(at, min(e, b))
        if at < b:
            out.append((at, b, label, voice, music))
    out += [(s, min(e, seconds), 'silence', None, None) for s, e in quiet]
    return [k for k in sorted(out, key=lambda k: k[0]) if k[1] - k[0] > .05]


def silences(levels, limit=-65.0, least=.7):
    out, start = [], None
    for k, v in enumerate([*levels, 0.0]):
        if v < limit:
            start = k if start is None else start
        elif start is not None:
            if (k - start) * SHORT / RATE >= least:
                out.append((start * SHORT / RATE, k * SHORT / RATE))
            start = None
    return out


# ---------------------------------------------------------------- loudness, noise, hits
def loudness(path, seconds):
    _, log = run(path, '-t', str(seconds), '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-')
    end = log[log.rfind('Summary:'):]

    def last(pattern):
        found = re.search(pattern, end, re.S)
        return None if not found or 'inf' in found[1] or 'nan' in found[1] else float(found[1])
    curve = {}
    for t, short in re.findall(r't:\s*([\d.]+)\s.*?S:\s*(-?[\d.]+|-?inf|nan)', log[:log.rfind('Summary:')]):
        if float(t) >= 3 and short[-1].isdigit() and float(short) > -70:
            curve[int(float(t))] = float(short)
    return {'integrated_lufs': last(r'I:\s*(\S+) LUFS'), 'range_lu': last(r'LRA:\s*(\S+) LU'),
            'true_peak_db': last(r'True peak:\s*Peak:\s*(\S+)'),
            'short_term': [[t, v] for t, v in sorted(curve.items())]}


def inside(kinds, wanted, step, count):
    """True for every level frame that falls in one of the wanted kinds."""
    out = [False] * count
    for a, b, kind, *_ in kinds:
        if kind in wanted:
            for k in range(int(a / step), min(count, int(b / step))):
                out[k] = True
    return out


def noise_under_voice(levels, kinds):
    """Room noise in the pauses against the voice; None where there is no plain voice to measure."""
    use = inside(kinds, ('voice',), SHORT / RATE, len(levels))
    spoken = [v for v, ok in zip(levels, use) if ok]
    if len(spoken) < max(150, .5 * len(levels) * (1 - sum(b - a for a, b, k, *_ in kinds if k == 'silence') * RATE / SHORT / max(1, len(levels)))):
        return None                                         # a few spoken seconds in a song are no measure of its noise
    # Two neighbouring quiet frames, so one zero crossing or the edge of a word is not taken for the room.
    floor = middle([max(a, b, c) for a, b, c in zip(spoken, spoken[1:], spoken[2:])], .05)
    voice = middle(spoken, .8)
    gap = voice - floor
    pauses = sum(v < floor + 6 for v in spoken) / len(spoken)
    return {'voice_db': round(voice, 1), 'floor_db': round(floor, 1), 'voice_over_noise_db': round(gap, 1),
            'pause_share': round(pauses, 2), 'confidence': 'clear' if pauses >= .1 else 'likely' if pauses >= .06 else 'uncertain',
            'measured': 'below 4 kHz, in the pauses of the voice'}


def band_levels(path, seconds):
    """Energy under 150 Hz, up to 2500 Hz and above it, every 5 ms. Plain sums: nothing smears a hit into the quiet before it."""
    graph = ('[0:a:0]aformat=sample_fmts=fltp:channel_layouts=mono,aresample=16000,asplit=3[a][b][c];[a]lowpass=f=150,lowpass=f=150[x];'
             '[b]highpass=f=150,lowpass=f=2500[y];[c]highpass=f=2500,highpass=f=2500[z];[x][y][z]join=inputs=3:channel_layout=2.1[out]')
    raw, _ = run(path, '-t', str(seconds), '-vn', '-filter_complex', graph, '-map', '[out]', '-f', 'f32le', '-')
    data = array.array('f')
    data.frombytes(raw[:len(raw) // 12 * 12])
    size = 16000 // GRID
    out = []
    for c in range(3):
        x = data[c::3]
        out.append([sum(map(mul, part, part)) / size for part in (x[i:i + size] for i in range(0, len(x) - size + 1, size))])
    return out


def find_hits(energy):
    """Attacks: time, strength (its loudness against the loud ones of the file) and the band that carries each."""
    curves = [mm.rises(e) for e in energy]
    onset, total = [0.0] * len(curves[0]), [sum(v) for v in zip(*energy)]
    if not onset:
        return []
    for curve, weight in zip(curves, (1.0, 1.0, .45)):      # each band against its own usual attack, hats counted least
        usual = middle([v for v in curve if v > .12], .9)
        for k, v in enumerate(curve):
            onset[k] += weight * min(2.0, v / usual) if usual else 0.0
    top = middle([v for v in onset if v > .12], .97)
    if not top:
        return []
    reach, out = int(.05 * GRID), []
    for k in range(1, len(onset) - 1):
        v = onset[k]
        if v < max(.15 * top, .12) or v < onset[k - 1] or v <= onset[k + 1] or v < max(onset[max(0, k - reach):k + reach + 1]):
            continue
        first = k
        while first and onset[first - 1] > .5 * v:          # the attack starts where the rise does, not at its peak
            first -= 1
        first = min(range(first, k + 2), key=lambda i: abs(onset[i] - .5 * v)) if first == k else first
        t = first / GRID
        if out and t - out[-1]['t'] < .05:
            continue
        band = max(range(3), key=lambda b: curves[b][k] * sum(energy[b][k:k + 20]))
        out.append({'t': round(t, 3), 'strength': max(total[k:k + reach]), 'band': ('low', 'mid', 'high')[band]})
    loud = middle([h['strength'] for h in out], .9)
    for h in out:
        h['strength'] = round(min(1.0, math.sqrt(h['strength'] / (loud or 1))), 2)
    return [h for h in out if h['strength'] >= .03]


# ---------------------------------------------------------------- faults
def fault(name, severity, confidence, evidence, advice, repair=None, where=None):
    return {'id': name, 'severity': severity, 'confidence': confidence, 'evidence': evidence, 'advice': advice,
            **({'ffmpeg': repair} if repair else {}), **({'where': where} if where else {})}


def flat_tops(path, info, seconds):
    """Share of the loud 20 ms windows whose wave is cut flat, and when.

    A natural peak is narrow at the top: its width at 93% of the peak is about half its width at 75%. A clipped one is
    as wide at the top as below it. This also finds clipping that was turned down or encoded later."""
    rate, channels = info['sample_rate'], min(2, info['channels'])
    data = samples(path, 0, seconds, 'h', channels)
    size, loud, flat, when = rate // 50, 0, 0, {}
    ceiling = max(max(data, default=0), -min(data, default=0))
    for c in range(channels):
        x = data[c::channels]
        for i in range(size, len(x) - 2 * size, size):
            part = x[i:i + size]
            top, bottom = max(part), min(part)
            sign, peak = (1, top) if top >= -bottom else (-1, -bottom)
            if peak < .6 * ceiling or peak < 1000:
                continue
            at = i + part.index(top if sign > 0 else bottom)
            width = []
            for limit in (.93 * peak, .75 * peak):
                a = b = at
                while a > i - size and sign * x[a - 1] >= limit:
                    a -= 1
                while b < i + 2 * size - 1 and sign * x[b + 1] >= limit:
                    b += 1
                width.append(b - a + 1)
            if width[1] < 8:
                continue
            loud += 1
            if width[0] >= .78 * width[1]:
                flat += 1
                when[int(i / rate)] = when.get(int(i / rate), 0) + 1
    return (flat / loud if loud > 20 else 0.0), loud, sorted(k for k, v in when.items() if v >= 2)


def stretches(seconds):
    out = []
    for s in seconds:
        if out and s <= out[-1][1] + 1:
            out[-1][1] = s + 1
        else:
            out.append([s, s + 1])
    return out[:40]


def find_hum(path, seconds):
    """Mains hum: 50 or 60 Hz and its multiples as lines that never stop.

    Each frequency keeps the level it has in its quietest fifth of the file. A voice or a tune leaves every frequency
    alone some of the time; the mains does not."""
    rate, size = 1000, 1024
    x = samples(path, rate, seconds, chain='aresample=1000')
    starts = range(0, len(x) - size + 1, size)
    if len(starts) < 5:
        return None
    window = [.5 - .5 * math.cos(2 * math.pi * i / size) for i in range(size)]
    spectra_low = []
    for i in starts[::max(1, len(starts) // 60)]:
        part = [complex(u * w) for u, w in zip(x[i:i + size], window)]
        spectra_low.append([(v.real * v.real + v.imag * v.imag) * 2 / (size * size * .375) for v in fft(part)[:size // 2]])
    floor = [middle(level, .2) for level in zip(*spectra_low)]
    best = None
    for base in (50, 60):
        lines = []
        for n in range(1, 7):
            k = round(base * n * size / rate)
            line = max(floor[k - 1:k + 2])
            around = middle([*floor[k - 9:k - 3], *floor[k + 4:k + 10]], .6)
            if db(line) - db(around) >= 10 and db(line) > -95:
                lines.append((base * n, round(db(line) - db(around), 1), round(db(line), 1)))
        if (len(lines) >= 2 and lines[0][0] <= 2 * base or lines and lines[0][0] == base and lines[0][1] >= 20) and (best is None or len(lines) > len(best[1])):
            best = base, lines
    return best


def notches(hum, every=False):
    """The lines that were found, or every multiple they could have (for judging only: it costs a voice nothing there)."""
    lines = [] if not hum else [hum[0] * n for n in range(1, 7)] if every else [f for f, _, _ in hum[1]]
    return ','.join(f'bandreject=f={f}:width_type=h:w=4' for f in lines) or None


def decay_time(levels, kinds):
    """How fast the voice dies away after words, as seconds per 60 dB. A room cannot stop faster than its own echo."""
    use = inside(kinds, ('voice', 'voice_over_music'), SHORT / RATE, len(levels))
    if sum(use) < 400:
        return None
    floor = middle([v for v, ok in zip(levels, use) if ok], .05)
    found, k, n = [], 1, len(levels)
    while k < n - 8:
        if not use[k] or levels[k] < floor + 20 or levels[k + 1] >= levels[k]:
            k += 1
            continue
        end = k
        while end + 1 < n and end - k < 80 and levels[end + 1] < levels[end] + 1.0 and levels[end + 1] > floor + 6:
            end += 1
        drop = levels[k] - levels[end]
        if end - k >= 3 and drop >= 12:
            line = mm.line([(i, levels[i]) for i in range(k, end + 1)])
            if line[1] < -.2:
                found.append(-60 / line[1] * SHORT / RATE)
        k = max(end, k + 1)
    if len(found) < 6:
        return None
    return middle(found, .3), len(found)


def find_dropouts(x):
    """Holes of 4 to 200 ms with nothing in them inside running sound."""
    out, start, n = [], None, len(x)
    quiet = [k for k in range(0, n - 8, 8) if max(x[k:k + 8]) < 6e-5 and min(x[k:k + 8]) > -6e-5]
    runs = []
    for k in quiet:
        if runs and k == runs[-1][1]:
            runs[-1][1] = k + 8
        else:
            runs.append([k, k + 8])
    for a, b in runs:
        length = (b - a) / RATE
        if not .004 <= length <= .2:
            continue
        # Lost samples stop at full level (then the resampler rings for a moment); a gate or the end of a word fades first.
        while a > 0 and abs(x[a - 1]) < .01:
            a -= 1
        while b < n and abs(x[b]) < .01:
            b += 1
        if a < 144 or b > n - 144 or (b - a) / RATE > length + .012:
            continue
        near, far, soon, later = (sum(map(mul, p, p)) / len(p) for p in (x[a - 48:a], x[a - 144:a - 48], x[b:b + 48], x[b + 48:b + 144]))
        if min(far, later) > 1e-4 and near > .2 * far and soon > .2 * later:
            out.append(round(a / RATE, 3))
    return out


def channel_levels(path, seconds):
    graph = 'pan=4c|c0=c0|c1=c1|c2=0.5*c0+0.5*c1|c3=0.5*c0-0.5*c1,astats=measure_overall=none:measure_perchannel=RMS_level'
    _, log = run(path, '-t', str(seconds), '-vn', '-ac', '2', '-af', graph, '-f', 'null', '-')
    values = [float(v) if v[-1].isdigit() else -120.0 for v in re.findall(r'RMS level dB:\s*(\S+)', log)]
    return dict(zip(('left', 'right', 'mid', 'side'), values)) if len(values) == 4 else None


def find_faults(path, info, seconds, x, levels, kinds, noise, loud, c, hum):
    out = []
    share, count, when = flat_tops(path, info, seconds)
    voice = any(k[2].startswith('voice') for k in kinds)
    tune = sum((b - a) * (2 if k == 'music' else 1) for a, b, k, *_ in kinds if k.endswith('music')) > .6 * seconds
    if share >= (.02 if voice and not tune else .04):
        out.append(fault('clipping', 'high' if share >= .2 else 'medium', 'clear' if share >= .15 and voice else 'likely',
                         f'{share:.0%} of {count} loud moments have a flat-topped wave',
                         'Use another take or the original file if there is one; the repair only softens it. In music this can be the wanted distortion.',
                         'adeclip', stretches(when)))
    if hum and (len(hum[1]) >= 3 or not tune):              # in music two steady lines are more often a drone
        base, lines = hum
        level = db(sum(10 ** (v / 10) for _, _, v in lines))
        gap = None if not noise else noise['voice_db'] - level
        out.append(fault('hum', 'medium' if gap is None or gap < 45 else 'low', 'clear' if len(lines) >= 3 else 'likely',
                         f'steady lines at {", ".join(str(f) for f, _, _ in lines)} Hz, {level:.0f} dBFS together' + (f', {gap:.0f} dB under the voice' if gap is not None else ''),
                         f'Mains hum ({base} Hz). Cut the lines, then listen for thinness in low voices.', notches(hum)))
    if noise and noise['voice_over_noise_db'] < 30:
        gap = noise['voice_over_noise_db']
        cut = max(12, min(18, round(34 - gap)))
        out.append(fault('noise', 'high' if gap < 15 else 'medium' if gap < 22 else 'low', noise['confidence'],
                         f'the voice is {gap:.0f} dB above the noise in its pauses',
                         'Reduce it before cutting, keep some room tone, and lay the same room tone under every edit. Map the repaired file: if this distance has not grown, the noise is not steady and this filter is the wrong tool.',
                         f'afftdn=nr={cut}:nf={max(-80, min(-20, round(noise["floor_db"] + 10)))}'))
    if voice and noise:
        low, _ = run_level(path, seconds, 'lowpass=f=70,lowpass=f=70')
        if noise['voice_db'] - low < 18 and low > noise['floor_db'] - 3:
            out.append(fault('rumble', 'medium' if noise['voice_db'] - low < 14 else 'low', 'likely',
                             f'sound under 70 Hz is only {noise["voice_db"] - low:.0f} dB under the voice',
                             'Wind, handling or traffic. A voice has nothing there, so it can go.', 'highpass=f=80'))
    decay = decay_time(levels, kinds)
    if decay and not tune and decay[0] >= .45 and noise and noise['voice_over_noise_db'] >= 20:
        out.append(fault('echo', 'high' if decay[0] >= .9 else 'medium', 'likely' if decay[1] >= 20 else 'uncertain',
                         f'after words the sound needs about {decay[0]:.1f} s to fall 60 dB ({decay[1]} word ends)',
                         'A live room. FFmpeg has no real repair: prefer the closest microphone, keep music or room tone under it, and do not compress hard.'))
    holes = find_dropouts(samples(path, RATE, seconds))
    if holes:
        out.append(fault('dropouts', 'high' if len(holes) > 3 else 'medium', 'clear' if len(holes) > 1 else 'likely',
                         f'{len(holes)} holes of pure silence inside running sound', 'Lost samples. Cover each with room tone or cut there.',
                         None, [[t, round(t + .2, 3)] for t in holes[:40]]))
    if c and max(c.values()) > -70:
        tilt = c['left'] - c['right']
        if abs(tilt) >= 12:
            keep = 0 if tilt > 0 else 1
            out.append(fault('one_sided', 'medium', 'clear', f'{"left" if tilt > 0 else "right"} is {abs(tilt):.0f} dB louder than the other side',
                             'Often one microphone on a stereo track: use that side for both.', f'pan=stereo|c0=c{keep}|c1=c{keep}'))
        elif c['side'] > c['mid'] + 3:
            out.append(fault('out_of_phase', 'high', 'clear', f'the difference of the two sides is {c["side"] - c["mid"]:.0f} dB louder than their sum',
                             'It nearly vanishes on a phone speaker. Turn one side over.', TURNED))
    if loud['true_peak_db'] is not None and loud['true_peak_db'] > 0:
        out.append(fault('over_full_scale', 'medium', 'clear', f'true peak {loud["true_peak_db"]:+.1f} dBTP', 'Lower it before any other step.',
                         f'volume={-1 - loud["true_peak_db"]:.1f}dB'))
    rank = {'high': 0, 'medium': 1, 'low': 2}
    return sorted(out, key=lambda f: rank[f['severity']])


def run_level(path, seconds, chain):
    _, log = run(path, '-t', str(seconds), '-vn', '-ac', '1', '-af', chain + ',astats=measure_perchannel=none', '-f', 'null', '-')

    def read(name):
        found = re.findall(name + r' dB:\s*(\S+)', log)
        return float(found[-1]) if found and found[-1][-1].isdigit() else -120.0
    return read('RMS level'), read('Peak level')


# ---------------------------------------------------------------- the map
def frame_levels(x):
    return [db(sum(map(mul, x[i:i + SHORT], x[i:i + SHORT])) / SHORT) for i in range(0, len(x) - SHORT + 1, SHORT)]


def sound_map(path, music='auto', max_seconds=900):
    """The map as a dictionary. Sides that cancel each other are turned right first, or a mono reading would hear nothing."""
    info = probe(path)
    sides = channel_levels(path, max_seconds) if info['channels'] == 2 else None
    if sides and sides['side'] > sides['mid'] + 3 and max(sides.values()) > -70:
        with tempfile.TemporaryDirectory() as folder:
            turned = Path(folder) / 'turned.wav'
            run(path, '-t', str(max_seconds), '-vn', '-af', TURNED, str(turned))
            return read_map(path, info, sides, turned, music, max_seconds)
    return read_map(path, info, sides, path, music, max_seconds)


def read_map(original, info, sides, path, music, max_seconds):
    hum = find_hum(path, max_seconds)
    x = samples(path, RATE, max_seconds, chain=notches(hum, True))  # or the hum would pass for a held note
    seconds = len(x) / RATE
    if not x:
        raise SoundMapError(f'{info["name"]} has no sound to measure')
    digest = hashlib.sha256()
    with open(original, 'rb') as f:
        for piece in iter(lambda: f.read(1 << 20), b''):
            digest.update(piece)
    result = {'schema': SCHEMA, 'file': {**info, 'sha256': digest.hexdigest()}, 'analyzed_seconds': round(seconds, 3), 'warnings': [],
              'limitations': ['Singing without a band and rap can read as voice; a drone, birds or a machine with a steady pitch can read as music.',
                              'A song with singing reads as voice over music. Music more than about 15 dB under a voice is often missed, and a voice in a hall can read as voice over music.',
                              'Nothing here says what was said, who speaks or whether a sound suits the picture.']}
    if info['duration_s'] > seconds + 1 or (seconds >= max_seconds - .001 and info['duration_s'] > seconds + .05):
        result['warnings'].append(f'partial: only the first {seconds:g} of {info["duration_s"]:g} s were read. Raise --max-seconds for the rest.')
    result['loudness'] = loud = loudness(original, max_seconds)
    levels = frame_levels(samples(path, RATE, max_seconds, chain=','.join(filter(None, (notches(hum, True), 'highpass=f=100,highpass=f=100')))))    # rumble is judged on its own
    if max(levels, default=-140) < -65:
        result.update(kinds=[], summary={}, noise=None, events=[], problems=[], music=None)
        result['warnings'].append('silent: nothing in this file is louder than -65 dBFS.')
        return result
    kinds = find_kinds(spectra(x), levels, seconds)
    if not kinds:
        result['warnings'].append('too_short: under about 3 s the kind of sound is not judged; use `effect` for one sound.')
    result['kinds'] = [{'start': round(a, 2), 'end': round(b, 2), 'kind': kind,
                        **({} if v is None else {'voice': round(v, 2), 'music': round(m, 2), 'confidence': max(sure(v), sure(m), key=WORDS.index)})}
                       for a, b, kind, v, m in kinds]
    totals = {}
    for a, b, kind, *_ in kinds:
        totals[kind] = totals.get(kind, 0) + b - a
    result['summary'] = {k: round(v / seconds, 2) for k, v in sorted(totals.items(), key=lambda t: -t[1])}
    doubt = sum(k['end'] - k['start'] for k in result['kinds'] if k.get('confidence') == 'uncertain')
    if doubt > .25 * seconds:
        result['warnings'].append(f'kinds_uncertain: {doubt:.0f} s could be read either way; listen before relying on them.')
    result['noise'] = noise = noise_under_voice(levels, kinds)
    result['events'] = find_hits(band_levels(path, max_seconds))
    result['problems'] = find_faults(path, info, seconds, x, levels, kinds, noise, loud, sides, hum)
    result['music'] = None
    if music == 'always' or music == 'auto' and totals.get('music', 0) + totals.get('voice_over_music', 0) >= max(8, .3 * seconds):
        result['music'] = mm.music_map(path, max_seconds=max_seconds)
        if totals.get('voice_over_music', 0) > totals.get('music', 0):
            result['warnings'].append('music_under_voice: the beat was read through the voice; use the clean music file for cutting if there is one.')
    return result


# ---------------------------------------------------------------- reference
def balance(path, seconds):
    """Level of each band against the whole file, so two tracks of different loudness can be compared."""
    whole, _ = run_level(path, seconds, 'anull')
    rate = probe(path)['sample_rate']
    out = {}
    for name, low, high in BANDS:
        if high <= rate / 2 * 1.02:
            out[name] = round(run_level(path, seconds, f'highpass=f={low},highpass=f={low},lowpass=f={high},lowpass=f={high}')[0] - whole, 1)
    return out


def compare(path, reference, max_seconds=900):
    sides = []
    for p in (path, reference):
        info, loud = probe(p), loudness(p, max_seconds)
        if loud['integrated_lufs'] is None:
            raise SoundMapError(f'{info["name"]} is silent')
        c = channel_levels(p, max_seconds) if info['channels'] == 2 else None
        peak_room = None if loud['true_peak_db'] is None else round(loud['true_peak_db'] - loud['integrated_lufs'], 1)
        sides.append({'name': info['name'], 'integrated_lufs': loud['integrated_lufs'], 'range_lu': loud['range_lu'], 'true_peak_db': loud['true_peak_db'],
                      'peak_over_loudness_db': peak_room, 'side_under_mid_db': None if not c else round(c['mid'] - max(c['side'], -90.0), 1),
                      'tone': balance(p, max_seconds)})
    mine, ref = sides
    tone = {b: round(mine['tone'][b] - ref['tone'][b], 1) for b in mine['tone'] if b in ref['tone'] and max(mine['tone'][b], ref['tone'][b]) > -45}
    centre = middle(list(tone.values()))
    tone = {b: round(v - centre, 1) for b, v in tone.items()}
    advice = []
    gap = mine['integrated_lufs'] - ref['integrated_lufs']
    if abs(gap) >= 1:
        advice.append(f'{"louder" if gap > 0 else "quieter"} than the reference by {abs(gap):.1f} LU; match by ear first, and keep the delivery loudness the platform asks for')
    where = {name: (low, high) for name, low, high in BANDS}
    chain = []
    for b, v in tone.items():
        if abs(v) >= 2.5:
            low, high = where[b]
            step = -round(max(-6.0, min(6.0, v * .7)), 1)
            advice.append(f'{b} ({low}-{high} Hz) is {abs(v):.1f} dB {"stronger" if v > 0 else "weaker"} than in the reference')
            chain.append(f'equalizer=f={round(math.sqrt(low * high))}:width_type=o:w={math.log2(high / low):.1f}:g={step}')
    squeeze = None if None in (mine['peak_over_loudness_db'], ref['peak_over_loudness_db']) else mine['peak_over_loudness_db'] - ref['peak_over_loudness_db']
    if squeeze is not None and abs(squeeze) >= 3:
        advice.append('more dynamic than the reference: its peaks stand higher, so it will sound quieter at the same peak level' if squeeze > 0
                      else 'more compressed than the reference: ease the limiter before copying its loudness')
    if None not in (mine['side_under_mid_db'], ref['side_under_mid_db']) and abs(mine['side_under_mid_db'] - ref['side_under_mid_db']) >= 4:
        advice.append(('narrower' if mine['side_under_mid_db'] > ref['side_under_mid_db'] else 'wider') + ' stereo than the reference')
    return {'schema': 'framecore-sound-compare/1', 'file': mine, 'reference': ref, 'tone_difference_db': tone, 'advice': advice,
            'ffmpeg_start': ','.join(chain) or None,
            'note': 'A range to listen towards, not a target: another arrangement has another balance. The filter covers 70% of each difference.'}


# ---------------------------------------------------------------- picture
def read_cues(text, fps=None):
    """Earshot's cue forms: a JSON file or text ({fps, events: [{t|f, kind, id}]} or a list), or seconds with commas."""
    if Path(text).is_file():
        text = Path(text).read_text(encoding='utf-8')
    try:
        data = json.loads(text) if text.strip()[:1] in '[{' else [float(v) for v in text.split(',') if v.strip()]
        if isinstance(data, dict):
            fps, data = data.get('fps') or fps, data.get('events') or data.get('cues') or []
        out = []
        for c in data:
            c = {'t': c} if isinstance(c, (int, float)) else c
            at = next((float(c[k]) for k in ('t', 'time', 'sec', 'seconds') if k in c), None)
            if at is None:
                frame = c.get('f', c.get('frame'))
                if frame is None or not fps:
                    raise SoundMapError('every cue needs "t" in seconds, or "f" with "fps"')
                at = float(frame) / float(fps)
            out.append({'t': round(at, 4), 'kind': c.get('kind', 'cue'), 'id': c.get('id')})
    except (ValueError, TypeError, AttributeError) as error:
        raise SoundMapError(f'could not read the cues: {error}') from None
    if not out:
        raise SoundMapError('there are no cues to check')
    return sorted(out, key=lambda c: c['t']), fps


def check_cues(path, cues, fps=None, max_seconds=900):
    frame = 1 / float(fps or 30)
    energy = band_levels(path, max_seconds)
    hits, total = find_hits(energy), [sum(v) for v in zip(*energy)]
    seconds, rows = len(total) / GRID, []
    duration = probe(path)['duration_s'] if any(c['t'] >= seconds for c in cues) else None
    strong = [h for h in hits if h['strength'] >= .3]

    def level(a, b):
        part = total[max(0, int(a * GRID)):max(1, int(b * GRID))]
        return db(sum(part) / len(part)) if part else -140.0
    for cue in cues:
        t = cue['t']
        if t >= seconds:
            status = 'unknown_duration' if not duration else 'outside_coverage' if t < duration else 'after_the_end'
            rows.append({**cue, 'status': status})
            continue
        near = [h for h in hits if abs(h['t'] - t) <= max(frame, .035)] or [h for h in strong if abs(h['t'] - t) <= .15]
        best = min(near, key=lambda h: abs(h['t'] - t) - .02 * h['strength'], default=None)
        at = best['t'] if best else t
        lift = level(at, at + .1) - level(at - .12, at - .02)
        row = {**cue, 'offset_ms': round((best['t'] - t) * 1000) if best else None, 'rises_db': round(max(-60, min(60, lift)), 1)}
        off = abs(best['t'] - t) if best else None
        row['status'] = 'no_hit' if off is None else 'on' if off <= frame * 1.05 else 'late' if best['t'] > t else 'early'
        if row['status'] == 'on' and lift < 3:
            row['status'] = 'buried'
        rows.append(row)
    # The share of random moments that would also land within a frame of some hit: many hits make agreement cheap.
    luck = min(1.0, sum(2 * max(frame, .035) for _ in hits) / seconds) if seconds else 0
    good = sum(r['status'] == 'on' for r in rows)
    return {'schema': 'framecore-sound-cues/1', 'file': Path(path).name, 'frame_ms': round(frame * 1000, 1), 'cues': rows, 'on': good, 'total': len(rows),
            'analyzed_seconds': seconds, 'by_chance': round(luck, 2), 'confidence': 'clear' if good / len(rows) > luck + .3 else 'likely' if good / len(rows) > luck + .1 else 'uncertain',
            'note': 'offset_ms is sound minus picture. "buried" means the hit adds under 3 dB to what was playing. A swell or a whoosh has no hit: judge its peak.'}


def check_effect(path, at=None, following=None, bed=None):
    info = probe(path)
    energy = band_levels(path, 60)
    total = [sum(v) for v in zip(*energy)]
    peak = max(total, default=0)
    if peak < 1e-10:
        raise SoundMapError(f'{info["name"]} is silent')
    heard = [k for k, v in enumerate(total) if v > peak * 1e-4]
    hits = find_hits(energy)
    top = total.index(peak)
    attack = hits[0]['t'] if hits and hits[0]['strength'] >= .3 else heard[0] / GRID
    end = (heard[-1] + 1) / GRID
    swell = top / GRID - attack > .15 and total[top] > 8 * (total[min(len(total) - 1, int((attack + .03) * GRID))] or 1e-12)
    anchor = top / GRID if swell else attack
    out = {'schema': 'framecore-sound-effect/1', 'file': info['name'], 'attack_s': round(attack, 3), 'peak_s': round(top / GRID, 3), 'end_s': round(end, 3),
           'shape': 'swell' if swell else 'hit', 'anchor_s': round(anchor, 3), 'hits_per_second': round(len(hits) / max(.25, end - attack), 1),
           'bands': {n: round(db(sum(e)) - db(sum(total)), 1) for n, e in zip(('low', 'mid', 'high'), energy)}, 'findings': []}
    if out['hits_per_second'] >= 8:
        out['findings'].append('rattles: 8 or more attacks a second, so it does not read as one event')
    if out['bands']['mid'] < -15 and out['bands']['high'] < -15:
        out['findings'].append('sub_only: almost nothing above 150 Hz, so phones and laptops will not play it; layer something with body')
    if at is not None:
        out['place_at_s'] = round(at - anchor, 4)
        if at < anchor:
            out['findings'].append(f'starts_too_early: its {"peak" if swell else "attack"} is {anchor:.2f} s in, so it cannot sit on {at:.2f} s without trimming the head')
        if following is not None:
            if following <= at:
                raise SoundMapError('--next must come after --at')
            spill = at + end - anchor - following
            out['tail_over_next_s'] = round(max(0.0, spill), 3)
            if spill > .08:
                out['findings'].append(f'tail_too_long: it still sounds {spill:.2f} s into the next event; fade it out by {following:.2f} s')
    if bed is not None and at is not None:
        under = band_levels(bed, at + 2)
        i = int(at * GRID)
        rows = {}
        for name, a, b in zip(('low', 'mid', 'high'), energy, under):
            k = int(anchor * GRID)
            loudest, playing = max(a[max(0, k - 4):k + 30] or [0]), sum(b[max(0, i - 40):i + 40]) / max(1, len(b[max(0, i - 40):i + 40]))
            rows[name] = round(db(loudest) - db(playing), 1)
        out['over_bed_db'] = rows
        best = max(rows.values())
        if best < 3:
            out['findings'].append(f'covered: no band of it rises above the bed there (best {best:+.0f} dB); raise it about {6 - best:.0f} dB or pull the bed down')
    out['verdict'] = 'check' if out['findings'] else 'fits'
    out['note'] = 'Fits means timing, length and level only. What it sounds like needs Earshot `match` or a person.'
    return out


# ---------------------------------------------------------------- output
def describe(m):
    loud = m['loudness']
    lines = [f'{m["file"]["name"]}: {m["analyzed_seconds"]:.1f} s, {loud["integrated_lufs"]} LUFS, true peak {loud["true_peak_db"]} dBTP, range {loud["range_lu"]} LU',
             'holds ' + (', '.join(f'{k.replace("_", " ")} {v:.0%}' for k, v in m['summary'].items()) or 'nothing it could judge')]
    lines += [f'  {k["start"]:8.2f}-{k["end"]:8.2f} s  {k["kind"].replace("_", " ")}' + (f' ({k["confidence"]})' if 'confidence' in k else '') for k in m['kinds'][:30]]
    if len(m['kinds']) > 30:
        lines.append(f'  and {len(m["kinds"]) - 30} more in the JSON')
    if m['noise']:
        lines.append(f'voice {m["noise"]["voice_over_noise_db"]:.0f} dB above the noise in its pauses ({m["noise"]["confidence"]})')
    lines.append(f'{len(m["events"])} hits')
    for f in m['problems']:
        lines.append(f'{f["severity"]} {f["id"]} ({f["confidence"]}): {f["evidence"]}. {f["advice"]}' + (f' [{f["ffmpeg"]}]' if 'ffmpeg' in f else ''))
    if not m['problems']:
        lines.append('no faults found by these measurements')
    if m['music']:
        lines += ['music:', mm.report(m['music'])]
    return '\n'.join(lines + m['warnings'])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest='command', required=True)
    p = sub.add_parser('map')
    p.add_argument('file')
    p.add_argument('--out', help='write the whole map here')
    p.add_argument('--music', choices=('auto', 'always', 'never'), default='auto')
    p.add_argument('--max-seconds', type=float, default=900)
    p = sub.add_parser('compare')
    p.add_argument('file')
    p.add_argument('--ref', required=True)
    p = sub.add_parser('cues')
    p.add_argument('file')
    p.add_argument('--cues', required=True)
    p.add_argument('--fps', type=float)
    p.add_argument('--max-seconds', type=float, default=900)
    p = sub.add_parser('effect')
    p.add_argument('file')
    p.add_argument('--at', type=float)
    p.add_argument('--next', type=float, dest='following')
    p.add_argument('--bed')
    for q in sub.choices.values():
        q.add_argument('--json', action='store_true', help='print the result as JSON')
    args = parser.parse_args(argv)
    if not shutil.which('ffmpeg') or not shutil.which('ffprobe'):
        print('sound_map: FFmpeg is not installed here', file=sys.stderr)
        return 1
    try:
        if args.command == 'map':
            result = sound_map(args.file, args.music, args.max_seconds)
            if args.out:
                Path(args.out).write_text(json.dumps(result, indent=1) + '\n', encoding='utf-8')
            text = describe(result)
        elif args.command == 'compare':
            result = compare(args.file, args.ref)
            text = '\n'.join(result['advice'] or ['close to the reference in loudness, tone, dynamics and width']) + (f'\nstart from: {result["ffmpeg_start"]}' if result['ffmpeg_start'] else '') + '\n' + result['note']
        elif args.command == 'cues':
            result = check_cues(args.file, *read_cues(args.cues, args.fps), max_seconds=args.max_seconds)
            text = f'{result["on"]} of {result["total"]} on the picture ({result["confidence"]}; chance alone gives {result["by_chance"]:.0%})\n' + '\n'.join(
                f'  {r["t"]:8.3f} s {r["id"] or r["kind"]}: {r["status"]}' + (f', {r["offset_ms"]:+d} ms' if r.get('offset_ms') is not None else '') for r in result['cues']) + '\n' + result['note']
        else:
            result = check_effect(args.file, args.at, args.following, args.bed)
            text = f'{result["verdict"]}: {result["shape"]}, anchor {result["anchor_s"]} s, ends {result["end_s"]} s' + (f', start it at {result["place_at_s"]} s' if 'place_at_s' in result else '') + ''.join(f'\n  {f}' for f in result['findings']) + '\n' + result['note']
    except (SoundMapError, mm.MusicMapError, OSError) as error:
        print(f'sound_map: {error}', file=sys.stderr)
        return 1
    print(json.dumps(result, indent=1) if args.json else text)
    return 0


if __name__ == '__main__':
    sys.exit(main())
