"""Recorded instruments, one note at a time: CC0 recordings with dynamics and several takes, for score.py.

`orchestra.json` lists 51 instruments (a Steinway, strings held, short, plucked and trembling, brass, woodwinds,
mallets, bells, drums, cymbals) from two CC0 libraries, each pinned to one commit. Nothing is bundled: when a score plays a
note, the nearest recording at the nearest dynamic is downloaded (0.1 to 5 MB), checked against its size and git blob hash,
and kept in the cache, so a short film fetches tens of megabytes instead of a whole library. Repeated notes rotate
through the takes. Fine tuning is measured when a note is read and corrected, because old instruments drift.

    python orchestra.py list                 # names, what they are, range
    python orchestra.py list strings         # only the matching ones

Cache: $FRAMEMOTION_SAMPLES, else ~/.cache/framemotion/samples.
"""
import json
import subprocess
import sys
import threading
import urllib.parse
from pathlib import Path

import numpy as np

import samples
from synth import RATE

MANIFEST = Path(__file__).resolve().parent / 'orchestra.json'
_DATA = None
_READ = {}
_SPEAKS = {}
FETCHED = {'files': 0, 'bytes': 0}
MISSING = set()
_LOCKS = {}


def data():
    global _DATA
    if _DATA is None:
        _DATA = json.loads(MANIFEST.read_text(encoding='utf-8'))
    return _DATA


def names():
    return list(data()['instruments'])


def span(name):
    """The instrument's playable range in MIDI notes (a fourth past its recordings), or None for a drum."""
    notes = [z[0] for z in data()['instruments'][name]['zones'] if z[0] is not None]
    return (min(notes) - 5, max(notes) + 5) if notes else None


def local(name, zone):
    spec = data()['instruments'][name]
    target = samples.cache_dir().parent / 'orchestra' / spec['source'] / f'{zone[3][:20]}.wav'
    if target.is_file() and target.stat().st_size == zone[4]:
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    url = data()['sources'][spec['source']]['raw'] + urllib.parse.quote(f"{spec['folder']}/{zone[2]}")
    if not samples.download(url, target, zone[4]):
        return None
    if samples.blob_sha(target.read_bytes()) != zone[3]:
        target.unlink()
        return None
    FETCHED['files'] += 1
    FETCHED['bytes'] += zone[4]
    return target


def cents_off(x, note):
    """How far the recording is from its written pitch, from the strongest peak near it; 0 when it cannot be told."""
    peak = int(np.argmax(np.max(np.abs(x), axis=1)))
    piece = np.mean(x[peak + 1200:peak + 1200 + 48000], axis=1)
    if len(piece) < 9600:
        return 0.0
    size = 1 << 19
    spectrum = np.abs(np.fft.rfft(piece * np.hanning(len(piece)), size))
    freqs = np.fft.rfftfreq(size, 1 / RATE)
    best = None
    for harmonic in (1, 2):
        f = 440 * 2 ** ((note - 69) / 12) * harmonic
        near = np.nonzero((freqs > f * 0.965) & (freqs < f * 1.036))[0]
        if not len(near):
            continue
        k = near[int(np.argmax(spectrum[near]))]
        if best is None or spectrum[k] > 2 * best[0]:
            best = (spectrum[k], 1200 * np.log2(freqs[k] / f))
    if best is None or best[0] < 0.02 * spectrum.max() or abs(best[1]) > 58:
        return 0.0
    return float(best[1])


def read(name, zone):
    """(stereo samples from just before the attack, peak 1, cents off, index of the loudest moment) or None."""
    key = zone[3]
    with _LOCKS.setdefault(key, threading.Lock()):   # parts are played in parallel and may share a recording
        return _read(name, zone, key)


def _read(name, zone, key):
    if key not in _READ:
        path = local(name, zone)
        if path is None:
            MISSING.add(name)
            _READ[key] = None
            return None
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'],
                             check=True, capture_output=True).stdout
        x = np.frombuffer(raw, '<f4').reshape(-1, 2).astype(np.float64)
        level = np.max(np.abs(x), axis=1)
        top = float(level.max()) or 1.0
        onset = int(np.argmax(level > (0.12 if zone[0] is None else 0.05) * top))
        x = x[max(0, onset - int(0.003 * RATE)):] / top
        _READ[key] = (x, cents_off(x, zone[0]) if zone[0] is not None else 0.0, int(np.argmax(np.max(np.abs(x), axis=1))))
    return _READ[key]


def speaks(name, note, velocity=0.7, take=0):
    """Seconds until a note has reached half of its strength. A bow or a breath needs time, so a player starts before the
    beat; near 0 for anything struck or plucked."""
    zone = pick(name, note, velocity, take)
    found = read(name, zone)
    if found is None or zone[0] is None or note is None:
        return 0.0
    if zone[3] not in _SPEAKS:
        head = np.mean(found[0][:int(0.7 * RATE)] ** 2, axis=1)
        step = RATE // 200
        level = np.sqrt(head[:len(head) // step * step].reshape(-1, step).mean(axis=1)) if len(head) >= step else np.ones(1)
        _SPEAKS[zone[3]] = float(np.argmax(level >= 0.5 * level.max())) * step / RATE
    return min(0.18, _SPEAKS[zone[3]] / 2 ** ((note - zone[0]) / 12))


def pick(name, note, velocity, take):
    zones = data()['instruments'][name]['zones']
    if note is not None and zones[0][0] is not None:
        nearest = min({z[0] for z in zones}, key=lambda n: (abs(n - note), n))
        zones = [z for z in zones if z[0] == nearest]
    dynamic = min({z[1] for z in zones}, key=lambda v: abs(v - velocity))
    zones = [z for z in zones if z[1] == dynamic]
    return zones[take % len(zones)]


def play(name, note, seconds, velocity=0.7, take=0, release=0.25, skip=0.0):
    """One stereo note (or drum hit when `note` is None or the instrument has no pitch), as long as it is held plus
    its release; softer notes are also darker. Returns None when the recording cannot be fetched.
    `skip` leaves out the first seconds of the recording, its attack: a slurred note."""
    zone = pick(name, note, velocity, take)
    found = read(name, zone)
    if found is None:
        return None
    x, cents, _ = found
    if skip:
        x = x[min(int(skip * RATE), len(x) // 2):]
    pitched = zone[0] is not None and note is not None
    ratio = 2 ** ((note - zone[0] - cents / 100) / 12) if pitched else 1.0
    n = min(int((seconds + release) * RATE) if seconds is not None else 10 ** 9, int((len(x) - 1) / ratio))
    if abs(ratio - 1) < 1e-6:
        out = x[:n].copy()
    else:
        at = np.arange(n) * ratio
        i = at.astype(int)
        f = (at - i)[:, None]
        # Four-point interpolation: a linear one dulls high notes.
        p = [x[np.clip(i + k, 0, len(x) - 1)] for k in (-1, 0, 1, 2)]
        out = p[1] + 0.5 * f * (p[2] - p[0] + f * (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3] + f * (3 * (p[1] - p[2]) + p[3] - p[0])))
    if skip:
        k = min(n, int(0.05 * RATE))
        out[:k] *= np.sin(np.linspace(0, np.pi / 2, k))[:, None]
    if seconds is not None:
        start = int(seconds * RATE)
        if start < n:
            out[start:] *= np.cos(np.linspace(0, np.pi / 2, n - start))[:, None] ** 2
    tail = min(n, 480)
    out[n - tail:] *= np.linspace(1, 0, tail)[:, None]
    softer = max(0.0, zone[1] - velocity)
    if softer > 0.08:
        size = 1 << (n - 1).bit_length()
        freqs = np.fft.rfftfreq(size, 1 / RATE)
        keep = 1 / np.sqrt(1 + (freqs / (15000 * 2 ** (-3.2 * softer))) ** 2)
        for c in range(2):
            out[:, c] = np.fft.irfft(np.fft.rfft(out[:, c], size) * keep, size)[:n]
    return out * velocity ** 1.4


def peak_time(name, velocity=1.0):
    """Seconds from the start to the loudest moment: where a swell has to meet the picture."""
    found = read(name, pick(name, None, velocity, 0))
    return None if found is None else found[2] / RATE


def main(argv=None):
    args = sys.argv[1:] if argv is None else argv
    if not args or args[0] != 'list':
        print(__doc__)
        return 0 if not args else 2
    for name, spec in data()['instruments'].items():
        if len(args) > 1 and args[1].lower() not in f"{name} {spec['about']} {spec['folder']}".lower():
            continue
        reach = span(name)
        print(f"{name:18} {spec['about']}" + (f' (notes {reach[0]}-{reach[1]})' if reach else ''))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
