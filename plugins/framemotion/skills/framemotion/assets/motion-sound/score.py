"""Write the sound of one film: a score in Python, played by recorded instruments and designed sounds, then mixed.

`sound.py` designs a track by rule. This is for the film whose music and effects are written by hand: you decide every
note, the arrangement, the performance and the mix. The score is a small Python file in the user's project:

    import sys; sys.path.insert(0, '<skill>/assets/motion-sound')
    from score import *

    film = Score(seconds=16, bpm=120, key='D major')
    piano = film.part('piano', 'grand-piano', level=0, room=0.3)
    piano.notes('1', 'D5:1 F#5:.5 A5:.5 B5:1.5 A5:.5 | [D4 A4 F#5]:4@.5')
    drums = film.part('hat', 'hat', level=-15)
    drums.steps('3-6', 'x.o.x.o.x.o.x.oo')
    fx = film.part('fx', level=-10)
    fx.sound(film.at('5'), strike('glass', force=0.8), label='glass lands')
    film.render('sound.mp3', video='film.mp4', out='film-sound.mp4')

Places are 'bar', 'bar.beat' or 'bar.beat.part' counted from 1 ('3.2.5' = bar 3, half way through beat 2), or seconds
as a number. `python score.py fit 2.4 5.2:logo 8` names tempos whose bars fall on the picture's moments. Everything is seeded: the same file gives the same track. The method is in references/own-sound.md.
"""
import json
import math
import os
import re
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

import numpy as np

import matter
import music
import orchestra
import sound
import synth
from matter import air, curve, far, grains, roll, slide, strike  # noqa: F401 - for score files
from voices import clap, fm, hat, kick, lead, organ, rim, snare, string, tom  # noqa: F401
from synth import RATE, band, colored_noise, fades, highpass, lowpass, midi_hz, rng, saturate, seconds, shaped  # noqa: F401

NOTE = re.compile(r'^([A-Ga-g])([#b]?)(-?\d)$')
LEAD = -20.0  # the loudness of a part at level 0
# Where each sixteenth of a beat falls, as (late, in parts of a sixteenth; how strong). The whole band shares one groove.
GROOVES = {
    'straight': ((0, 1), (0, 1), (0, 1), (0, 1)),
    'shuffle': ((0, 1), (0.24, 0.8), (0.03, 0.92), (0.24, 0.8)),
    'lazy': ((0, 1), (0.16, 0.82), (0.12, 0.95), (0.18, 0.85)),
    'pushed': ((0, 1), (-0.05, 0.85), (-0.09, 1.0), (-0.05, 0.9)),
    'broken': ((0, 1), (0.30, 0.7), (-0.06, 0.95), (0.14, 0.8)),
}
SCALES = {'major': (0, 2, 4, 5, 7, 9, 11), 'minor': (0, 2, 3, 5, 7, 8, 10), 'dorian': (0, 2, 3, 5, 7, 9, 10), 'mixolydian': (0, 2, 4, 5, 7, 9, 10), 'lydian': (0, 2, 4, 6, 7, 9, 11)}


def midi(name):
    """'C4' is 60; numbers pass through."""
    if isinstance(name, (int, float)):
        return name
    m = NOTE.match(name)
    if not m:
        raise ValueError(f'not a note: {name!r} (write C4, F#3, Bb2)')
    return 12 * (int(m[3]) + 1) + {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[m[1].upper()] + {'': 0, '#': 1, 'b': -1}[m[2]]


def db(x):
    return 10 ** (x / 20)


def heard(x):
    """How loud a part plays while it plays, in dB with the ear's weighting: the mean of its 50 ms blocks, silence and
    faint tails left out. Two parts with the same number are about equally loud, whatever their pitch."""
    size = 1 << (len(x) - 1).bit_length()
    f = np.fft.rfftfreq(size, 1 / RATE)
    ear = highpass(f, 45, 2) * (1 + 0.585 * highpass(f, 1600, 1))
    power = sum(np.fft.irfft(np.fft.rfft(x[:, c], size) * ear, size)[:len(x)] ** 2 for c in range(2))
    step = RATE // 20
    blocks = power[:len(power) // step * step].reshape(-1, step).mean(axis=1)
    top = blocks.max() if len(blocks) else 0
    return 10 * math.log10(float(blocks[blocks > top / 40].mean())) if top > 0 else -120.0


# ---------------------------------------------------------------- designed instruments: f(hz, seconds, velocity, seed)

def _saw(n, hz, phase=0.0):
    """A clean saw: the step is rounded over two samples, so it does not fold back into false tones."""
    step = hz / RATE
    p = (phase + np.arange(n) * step) % 1.0
    out = 2 * p - 1
    a, b = p < step, p > 1 - step
    u = p[a] / step
    out[a] -= u + u - u * u - 1
    u = (p[b] - 1) / step
    out[b] -= u * u + u + u + 1
    return out


def analog(cutoff=2200, sweep=0.0, settle=0.3, resonance=0.0, voices=5, detune=9, attack=0.01, decay=1.5, sustain=0.7, release=0.3, sub=0.0, drive=1.0):
    """A classic synthesizer: several saws slightly apart, through a low-pass that opens by `sweep` octaves and settles.
    Short decay and a sweep make a pluck, slow attack a pad, one voice with `sub` a bass."""
    def play(hz, length, velocity, seed):
        n = int((length + release * 4) * RATE)
        r, t = rng(seed), seconds(n)
        out = np.zeros((n, 2))
        for v in range(voices):
            spread = 0 if voices == 1 else 2 * v / (voices - 1) - 1
            x = _saw(n, hz * 2 ** (detune * spread / 1200), r.uniform())
            angle = (0.8 * spread + 1) * np.pi / 4
            out[:, 0] += x * math.cos(angle)
            out[:, 1] += x * math.sin(angle)
        out /= math.sqrt(voices)
        base = min(cutoff * (0.6 + 0.7 * velocity), 18000)

        def response(time, f):
            c = base * 2 ** (sweep * math.exp(-max(time, 0) / settle))
            return lowpass(f, c, 2) * (1 + resonance * band(f, c, 0.22))
        size = 1024 if settle < 0.2 else 2048
        out = np.stack([shaped(out[:, c], response, size, size // 4) for c in range(2)], axis=1)
        if sub:
            out += (sub * np.sin(2 * np.pi * hz * t))[:, None]
        env = synth.adsr(n, attack, decay, sustain, length, release)
        return saturate(out * env[:, None] * velocity * 0.5, drive) if drive > 1 else out * env[:, None] * velocity * 0.5
    return play


def bass(growl=0.5, decay=0.9, sustain=0.5):
    """A round electric bass: a strong first partial with enough upper ones to be heard on a phone."""
    def play(hz, length, velocity, seed):
        n = int((length + 0.12) * RATE)
        t = seconds(n)
        x = sum(g * np.exp(-t * h * 0.9) * np.sin(2 * np.pi * hz * h * t) for h, g in ((1, 1.0), (2, 0.55 * growl + 0.2), (3, 0.5 * growl), (4, 0.3 * growl), (5, 0.2 * growl), (7, 0.1 * growl)))
        x += 0.15 * growl * shaped(colored_noise(n, seed, -0.3), lambda _, f: band(f, 1400, 0.8), 512, 128) * np.exp(-t / 0.012)
        return saturate(x * synth.adsr(n, 0.004, decay, sustain, length, 0.03) * velocity, 1.5)
    return play


def sub(fall=0.0, settle=0.08):
    """A pure low tone; with `fall` octaves it drops into its note, which makes a boom."""
    def play(hz, length, velocity, seed):
        n = int((length + 0.25) * RATE)
        t = seconds(n)
        f = hz * 2 ** (fall * np.exp(-t / settle))
        x = np.sin(2 * np.pi * np.cumsum(f) / RATE)
        return saturate(x * synth.adsr(n, 0.006, max(length, 0.1), 0.35, length, 0.09) * velocity, 1.8)
    return play


def choir(vowel='ah', attack=0.6):
    """A wordless, breathy choir pad: many unsteady voices through the resonances of a mouth."""
    formants = {'ah': ((750, 1.0), (1150, 0.6), (2700, 0.25)), 'oo': ((320, 1.0), (780, 0.3), (2400, 0.06)), 'ee': ((300, 1.0), (2200, 0.35), (3000, 0.3))}[vowel]

    def play(hz, length, velocity, seed):
        n = int((length + 1.2) * RATE)
        r, t = rng(seed), seconds(n)
        out = np.zeros((n, 2))
        for _ in range(8):
            wobble = np.interp(t, np.arange(0, t[-1] + 0.3, 0.17), r.normal(0, 7, int((t[-1] + 0.3) / 0.17) + 1)[:len(np.arange(0, t[-1] + 0.3, 0.17))])
            f = hz * 2 ** ((r.normal(0, 8) + wobble + 14 * np.sin(2 * np.pi * r.uniform(4.6, 5.8) * t + r.uniform(0, 6))) / 1200)
            p = (r.uniform() + np.cumsum(f) / RATE) % 1.0
            angle = (r.uniform(-0.9, 0.9) + 1) * np.pi / 4
            pulse = np.exp(-p * 5) - 0.2
            out += np.stack([pulse * math.cos(angle), pulse * math.sin(angle)], axis=1)
        out += 0.12 * np.stack([colored_noise(n, seed + 1, -0.2), colored_noise(n, seed + 2, -0.2)], axis=1)

        def mouth(_, f):
            return sum(g * band(f, c, 0.22) for c, g in formants) + 0.12 * lowpass(f, 600)
        out = np.stack([shaped(out[:, c], mouth) for c in range(2)], axis=1)
        return out * synth.adsr(n, attack, 5, 0.9, length, 0.35)[:, None] * velocity
    return play


def riser(length, low=200, high=6000, tone=None, seed=1):
    """Tension that ends exactly at its end: noise and, with `tone` in Hz, a climbing chord. Place with align='end'."""
    n = int(length * RATE)
    t = seconds(n) / length
    noise = shaped(colored_noise(n, seed, -0.4), lambda time, f: band(f, low * (high / low) ** min(1, max(0, time / length)) ** 1.4, 0.8))
    out = noise * t ** 2.2
    if tone:
        f = tone * 2 ** (t ** 2)
        out = out + 0.35 * t ** 2.5 * sum(_wave(f * k) for k in (1, 1.5, 2.005))
    out[-int(0.004 * RATE):] *= np.linspace(1, 0, int(0.004 * RATE))
    return synth.stereo(out / np.max(np.abs(out)), 0, 0.35, seed)


def _wave(f):
    return np.sin(2 * np.pi * np.cumsum(f) / RATE)


def backwards(x, length=None):
    """A sound turned round so it swells into its end (a reversed cymbal or piano chord)."""
    x = x[::-1].copy()
    if length:
        x = x[-int(length * RATE):]
        x *= (np.linspace(0, 1, len(x)) ** 1.5)[:, None] if x.ndim == 2 else np.linspace(0, 1, len(x)) ** 1.5
    k = int(0.004 * RATE)
    x[-k:] *= np.linspace(1, 0, k)[:, None] if x.ndim == 2 else np.linspace(1, 0, k)
    return x


# ---------------------------------------------------------------- spaces

SPACES = {'booth': (0.25, 0.004, 9000), 'room': (0.6, 0.010, 7000), 'plate': (1.5, 0.015, 9000), 'hall': (2.6, 0.028, 5200), 'cathedral': (5.5, 0.045, 3800)}


def space_ir(name, seed=9):
    """The answer of a place to one clap: separate early reflections, then a tail whose highs die first."""
    length, gap, bright = SPACES[name]
    n = int(length * 1.25 * RATE)
    t, r = seconds(n), rng(seed)
    out = np.zeros((n, 2))
    for c in range(2):
        for low, high in ((90, 300), (300, 1200), (1200, 4000), (4000, 12000)):
            middle = math.sqrt(low * high)
            keep = length * (1.15 if middle < 300 else 1.0) / (1 + (middle / bright) ** 1.3)
            noise = colored_noise(n, seed * 7 + c + int(low), 0.0)
            size = 1 << (n - 1).bit_length()
            f = np.fft.rfftfreq(size, 1 / RATE)
            noise = np.fft.irfft(np.fft.rfft(noise, size) * highpass(f, low, 2) * lowpass(f, high, 2), size)[:n]
            out[:, c] += noise * np.exp(-6.9 * t / keep) * (0.6 if low == 90 else 1.0)
        out[:, c] *= np.minimum(1, t / max(0.002, gap * 0.8))
        for _ in range(9):
            at = int(r.uniform(0.3, 2.6) * gap * RATE)
            if at < n:
                out[at, c] += r.choice([-1, 1]) * r.uniform(2, 6) * (0.6 if length > 2 else 1.0)
    out = np.concatenate([np.zeros((int(gap * RATE), 2)), out])
    return out / np.sqrt(np.sum(out ** 2, axis=0, keepdims=True))


# ---------------------------------------------------------------- the score

class Part:
    def __init__(self, film, name, instrument, level, pan, width, room, space, low, high, echo, human, octave, groove, drive):
        self.groove, self.drive = GROOVES[groove or 'straight'] if isinstance(groove, (str, type(None))) else groove, drive
        self.film, self.name, self.instrument = film, name, instrument
        self.level, self.pan, self.width, self.room, self.space = level, pan, width, room, space
        self.low, self.high, self.echo, self.human, self.octave = low, high, echo, human, octave
        self.events, self.moves, self.ducks = [], {}, []
        self.takes = 0

    def _add(self, at, length, note, velocity, label=None, clip=None, align='start', pan=0.0, exact=False, slur=(False, False)):
        self.events.append({'t': at, 'seconds': length, 'note': note, 'velocity': velocity, 'label': label, 'clip': clip,
                            'align': align, 'pan': pan, 'exact': exact, 'slur': slur})

    def _felt(self, beat):
        """(seconds, strength) of a place as this part's groove plays it."""
        step = beat * 4
        near = round(step)
        late, strong = self.groove[near % len(self.groove)] if abs(step - near) < 1e-3 else (0, 1)
        return self.film.seconds_at(beat) + late * self.film.beat / 4, strong

    def notes(self, start, text, velocity=0.7, hold=1.0):
        """Write notes: `F#4:1.5` (length in beats, default the previous one), `[D3 A3 F4]:2` a chord, `_:1` a rest,
        `@.9` sets the velocity from here on and `@.4~.9` (alone or on a note) lets it grow from .4 to .9 until the next one, `!` after a note
        is an accent, `^` ties a chord into a quick roll, `(D4 E4 F4)` is slurred: one bow or one breath. A `|` must fall
        on a bar line, which catches counting mistakes. `hold` above 1 overlaps notes, below 1 detaches."""
        beat, length, v, rows, glide, slurred = self.film.beats_at(start), 1.0, (velocity, velocity), [], 0, False
        for token in re.findall(r'\(?\[[^\]]*\][^\s|]*|\||[^\s|]+', text):
            if token == '|':
                off = (beat / self.film.meter) % 1.0
                if min(off, 1 - off) > 1e-3:
                    raise ValueError(f"{self.name}: '|' after {beat % self.film.meter:g} beats of bar {int(beat // self.film.meter) + 1}, not on a bar line")
                continue
            swell = re.search(r'@([\d.]+)~([\d.]+)', token)
            if swell or token.startswith('@'):
                ends = swell.groups() if swell else (token[1:],) * 2
                v, glide = (float(ends[0]), float(ends[1])), glide + 1
                if token.startswith('@'):
                    continue
                token = token.replace(swell[0], '')
            opens, closes = token.startswith('('), token.endswith(')')
            m = re.match(r'^(\[[^\]]*\]|_|[^:@!^]+)(?::([\d.]+))?(!?)(\^?)(?:@([\d.]+))?$', token.strip('()'))
            if not m:
                raise ValueError(f'{self.name}: cannot read {token!r}')
            length = float(m[2]) if m[2] else length
            tied = slurred and rows and rows[-1]['names'] and m[1] != '_'
            slurred = (slurred or opens) and not closes
            names = [] if m[1] == '_' else m[1][1:-1].split() if m[1].startswith('[') else [m[1]]
            if tied and names == rows[-1]['names']:
                tied = False   # the same note again has to be struck again
            if tied:
                rows[-1]['out'] = True
            rows.append({'beat': beat, 'length': length, 'names': names, 'accent': bool(m[3]), 'rolled': bool(m[4]), 'own': m[5] and float(m[5]),
                         'v': v, 'glide': glide, 'in': bool(tied), 'out': False})
            beat += length
        if slurred:
            raise ValueError(f"{self.name}: a '(' without its ')'")
        for row in rows:
            same = [q['beat'] for q in rows if q['glide'] == row['glide'] and q['names']]
            way = (row['beat'] - same[0]) / (same[-1] - same[0]) if len(same) > 1 else 0.0
            v = row['own'] or row['v'][0] + (row['v'][1] - row['v'][0]) * way
            at, strong = self._felt(row['beat'])
            strength = min(1.0, v * strong * (1.25 if row['accent'] else 1))
            for i, name in enumerate(row['names']):
                # The top note of a chord sings, the inner ones sit back, as under a pianist's hand.
                weight = 1.0 if i == len(row['names']) - 1 else 0.82
                self._add(at + (0.028 * i if row['rolled'] else 0), self.film.lasts(row['beat'], row['length']) * hold, midi(name) + 12 * self.octave,
                          strength * weight, slur=(row['in'], row['out']))
        return self

    def steps(self, bars, pattern, velocity=0.75, note=None, gain=None):
        """A repeating pattern for a drum or a pulse, one character per equal step of a bar: `X` accent, `x` normal,
        `o` soft, `.` nothing. `bars` is '3' or '3-6'. Several patterns split by spaces take turns, bar by bar."""
        first, _, last = str(bars).partition('-')
        patterns = pattern.split()
        for k, bar in enumerate(range(int(first), int(last or first) + 1)):
            row = patterns[k % len(patterns)]
            for i, c in enumerate(row):
                if c == '.':
                    continue
                beat = (bar - 1) * self.film.meter + i * self.film.meter / len(row)
                at, strong = self._felt(beat)
                self._add(at, self.film.lasts(beat, self.film.meter / len(row)), midi(note) if note is not None else None,
                          velocity * {'X': 1.25, 'x': 1.0, 'o': 0.55}[c] * strong * (1 if gain is None else gain))
        return self

    def hit(self, at, velocity=0.8, label=None, note=None, align='start', length=None):
        """One stroke of this part's instrument on a place; `align='peak'` puts a swell's loudest moment there."""
        self._add(self.film.at(at), length, midi(note) if note is not None else None, velocity, label, align=align, exact=True)
        return self

    def sound(self, at, audio, gain=0.0, label=None, align='start', pan=0.0):
        """Any audio array (strike, roll, riser, your own) placed on a moment: align 'start', 'peak' or 'end'. `pan` is
        -1 to 1, or an array that moves it."""
        self._add(self.film.at(at), None, None, db(gain), label, clip=np.asarray(audio, float), align=align, pan=pan, exact=True)
        return self

    def move(self, what, points):
        """Change over time: `what` is 'level' (dB), 'high' (low-pass in Hz), 'low' (high-pass in Hz) or 'force' (0-1: held
        strings or winds that swell, louder and brighter together); `points` are (place, value), joined smoothly."""
        self.moves[what] = sorted((self.film.at(p), float(v)) for p, v in points)
        return self

    def duck(self, under, depth=6, release=0.18):
        """Step back under each event of another part (a pad under the kick, music under an impact)."""
        self.ducks.append((under, depth, release))
        return self

    def _swept(self, what, n):
        points = self.moves[what]
        return np.interp(np.arange(n) / RATE, [p[0] for p in points], [p[1] for p in points])

    def render(self):
        n = self.film.n
        out = np.zeros((n, 2))
        r = rng(self.film.seed * 131 + sum(ord(c) for c in self.name))
        for i, e in enumerate(sorted(self.events, key=lambda e: e['t'])):
            t, velocity = e['t'], e['velocity']
            if not e['exact'] and self.human:
                t += float(np.clip(r.normal(0, self.human / 2000), -self.human / 1000, self.human / 1000))
                velocity *= float(np.clip(r.normal(1, 0.05), 0.85, 1.12))
            velocity = min(1.0, velocity)
            lead = 0.0
            if e['clip'] is not None:
                x = e['clip'] * e['velocity']
                level = np.abs(x) if x.ndim == 1 else np.max(np.abs(x), axis=1)
                lead = {'start': 0, 'peak': int(np.argmax(level)) / RATE, 'end': len(x) / RATE}[e['align']]
            elif callable(self.instrument):
                x = self.instrument(midi_hz(e['note'] if e['note'] is not None else 60), e['seconds'] or 1.0, velocity, self.film.seed * 977 + i)
            else:
                drum = orchestra.span(self.instrument) is None
                early, skip, after = 0.0, 0.0, 0.25
                if not drum and not e['exact'] and e['note'] is not None:
                    speaks = orchestra.speaks(self.instrument, e['note'], velocity, i)
                    if e['slur'][0]:
                        early, skip = 0.03, speaks + 0.03
                    else:
                        early = max(0.0, speaks - 0.01)   # started early, so it is heard on the beat
                    if e['slur'][1]:
                        after = 0.08
                x = orchestra.play(self.instrument, e['note'], None if drum else (e['seconds'] or 2.0) + early, velocity, i, after, skip)
                lead = early
                if x is None:
                    x = self._stand_in(e, velocity, i, drum)
                elif e['align'] != 'start':
                    lead = int(np.argmax(np.max(np.abs(x), axis=1))) / RATE
            if x.ndim == 1:
                pan = np.clip(self.pan + e['pan'], -1, 1)
                if np.ndim(pan):
                    pan = np.interp(np.linspace(0, 1, len(x)), np.linspace(0, 1, len(pan)), pan)
                angle = (pan + 1) * np.pi / 4
                x = np.stack([x * np.cos(angle), x * np.sin(angle)], axis=1) * math.sqrt(2)
            else:
                middle, side = x.mean(axis=1), (x[:, 0] - x[:, 1]) / 2 * self.width
                angle = (np.clip(self.pan + (e['pan'] if not np.ndim(e['pan']) else 0), -1, 1) + 1) * np.pi / 4
                x = np.stack([(middle + side) * np.cos(angle), (middle - side) * np.sin(angle)], axis=1) * math.sqrt(2)
            a = int(round((t - lead) * RATE))
            if a < 0:
                x, a = x[-a:].copy(), 0
                k = min(len(x), 192)
                x[:k] *= np.linspace(0, 1, k)[:, None]
            m = min(len(x), n - a)
            if m > 0:
                out[a:a + m] += x[:m]
        return self._shape(out)

    def _stand_in(self, e, velocity, i, drum):
        """Offline: the note is still there, in the nearest designed sound, and the report says so."""
        if drum:
            return strike('skin' if 'drum' in self.instrument or self.instrument in ('kick', 'tom', 'cajon-low') else 'steel', velocity, 0.8, i)
        return analog(1800, 1.0, 0.2, decay=0.8, sustain=0.4)(midi_hz(e['note']), e['seconds'] or 1.0, velocity, i)

    def _shape(self, out):
        n = len(out)
        if self.drive:
            # Warmth: the wave's tops are rounded, which adds overtones a small speaker can play.
            top = np.percentile(np.max(np.abs(out), axis=1), 99.9) + 1e-9
            out = saturate(out / top, 1 + 5 * self.drive) * top
        if 'force' in self.moves:
            much = np.clip(self._swept('force', n), 0, 1)
            out = np.stack([shaped(out[:, c], lambda t, f: lowpass(f, 700 * 26 ** much[min(n - 1, max(0, int(t * RATE)))], 1)) for c in range(2)], axis=1)
            out *= (10 ** (-26 * (1 - much) / 20))[:, None]
        if self.low or self.high or 'low' in self.moves or 'high' in self.moves:
            low = self._swept('low', n) if 'low' in self.moves else None
            high = self._swept('high', n) if 'high' in self.moves else None

            def response(t, f):
                k = min(n - 1, max(0, int(t * RATE)))
                g = np.ones_like(f)
                if low is not None or self.low:
                    g = g * highpass(f, low[k] if low is not None else self.low, 2)
                if high is not None or self.high:
                    g = g * lowpass(f, high[k] if high is not None else self.high, 2)
                return g
            out = np.stack([shaped(out[:, c], response) for c in range(2)], axis=1)
        if self.echo:
            beats, feedback, amount = self.echo
            step, wet = int(beats * self.film.beat * RATE), np.zeros_like(out)
            for k in range(1, 7):
                if k * step >= n or feedback ** k < 0.03:
                    break
                tap = out[:n - k * step] * feedback ** (k - 1)
                wet[k * step:] += tap if k % 2 else tap[:, ::-1]
            out = out + amount * np.stack([shaped(wet[:, c], lambda t, f: lowpass(f, 4500, 1) * highpass(f, 250, 1)) for c in range(2)], axis=1)
        # An instrument part is first brought to one common loudness, so `level` means what is heard, not what is in the file.
        gain = np.full(n, float(self.level) + (LEAD - heard(out) if self.instrument is not None and self.events else 0.0))
        if 'level' in self.moves:
            gain += self._swept('level', n)
        for under, depth, release in self.ducks:
            dip = np.zeros(n)
            other = self.film.parts[under]
            for e in other.events:
                a = max(0, int(e['t'] * RATE) - 240)
                m = min(n - a, int(release * 5 * RATE))
                if m > 0:
                    shape = np.exp(-np.maximum(seconds(m) - 0.03, 0) / release) * np.minimum(1, seconds(m) / 0.004)
                    dip[a:a + m] = np.maximum(dip[a:a + m], shape * min(1, e['velocity'] * 1.2))
            gain -= depth * dip
        return out * (10 ** (gain / 20))[:, None]


BANDS = {'sub 20-60': (20, 60), 'bass 60-250': (60, 250), 'body 250-1000': (250, 1000), 'voice 1-4k': (1000, 4000), 'air 4k+': (4000, 20000)}


def balance(x):
    """Where the energy lies. A rough guide, not a target: 15 / 45 / 25 / 10 / 3 percent."""
    spectrum = np.abs(np.fft.rfft(x.mean(axis=1))) ** 2
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    total = spectrum.sum() or 1
    return {name: round(100 * float(spectrum[(f >= a) & (f < b)].sum() / total), 1) for name, (a, b) in BANDS.items()}


def one_filter(x, gain):
    size = 1 << (len(x) + 4096 - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, size) * gain(np.fft.rfftfreq(size, 1 / RATE)), size)[:len(x)]


def low_to_the_middle(x, below=110):
    """Everything under `below` Hz equally on both sides: wide lows are weak on speakers and vanish in mono."""
    middle, side = x.mean(axis=1), (x[:, 0] - x[:, 1]) / 2
    side = one_filter(side, lambda f: highpass(f, below, 2))
    return np.stack([middle + side, middle - side], axis=1)


def fit(moments, low=76, high=140, meter=4, count=5):
    """Tempos on which the picture's moments fall in strong places by themselves. `moments`: seconds, (seconds, label) or
    (seconds, label, weight). Returns the best: [{bpm, offset, worst_ms, moments: [{label, t, place, off_ms}]}], where
    a place on a bar line beats one on beat 3, and that one beats 2 and 4. Use bpm and offset in Score(...)."""
    rows = [(float(m), f'{m:g}s', 1.0) if isinstance(m, (int, float)) else (float(m[0]), m[1], float(m[2]) if len(m) > 2 else 1.0) for m in moments]
    t, w = np.array([r[0] for r in rows]), np.array([r[2] for r in rows])
    found = []
    for bpm in np.arange(low * 2, high * 2 + 1) / 2:
        beat = 60 / bpm
        shift = np.arange(0, beat * meter, 0.005)
        at = (t[None, :] - shift[:, None]) / beat
        near = np.round(at)
        off = np.abs(at - near) * beat * 1000
        place = near % meter
        weak = np.where(place == 0, 0.0, np.where((meter == 4) & (place == 2), 0.5, 1.0))
        cost = ((np.minimum(off, 200) / 25) ** 2 + weak) @ w / w.sum()
        k = int(np.argmin(cost + 0.02 * (shift > 0)))
        found.append((float(cost[k]), float(bpm), float(shift[k]), near[k], (at[k] - near[k]) * beat * 1000))
    best = []
    for cost, bpm, shift, near, off in sorted(found, key=lambda f: f[0]):
        if all(abs(bpm - b['bpm']) >= 3 for b in best):
            best.append({'bpm': bpm, 'offset': round(shift, 3), 'worst_ms': round(float(np.max(np.abs(off)))),
                         'moments': [{'label': r[1], 't': r[0], 'place': f'{int(n // meter) + 1}.{int(n % meter) + 1}', 'off_ms': round(float(o))} for r, n, o in zip(rows, near, off)]})
        if len(best) == count:
            break
    return best


class Score:
    def __init__(self, seconds, bpm=120, key='C major', meter=4, swing=0.0, offset=0.0, seed=1, space='hall', fps=30, groove=None):
        """`offset` is the time of bar 1; `swing` 0-0.3 delays every second eighth; `space` is the shared place, `groove` the
        feel of the sixteenths for every part (GROOVES: shuffle, lazy, pushed, broken, or your own list)."""
        self.seconds, self.bpm, self.key, self.meter = seconds, bpm, key, meter
        self.swing, self.offset, self.seed, self.space, self.fps = swing, offset, seed, space, fps
        self.beat = 60 / bpm
        self.n = int(round(seconds * RATE))
        self.parts, self.targets, self.gaps = {}, [], []
        self.groove, self._map, self.spoken = groove, None, []

    def tempo(self, points):
        """Let the tempo breathe: [(place, bpm), ...], joined smoothly, e.g. [('1', 96), ('7', 96), ('8', 70)] slows into bar 8.
        Two points on one place are a jump. Call it before writing notes; places in bars then mean the new times."""
        if any(p.events for p in self.parts.values()):
            raise ValueError('tempo() comes before the first note')
        marks = [(self.beats_at(p), float(b)) for p, b in points]
        grid = np.arange(-64 * 32, int((self.seconds * max(b for _, b in marks) / 60 + 64) * 32)) / 32
        rate = np.interp(grid, [b + k * 1e-6 for k, (b, _) in enumerate(marks)], [b for _, b in marks])
        times = np.concatenate([[0], np.cumsum((60 / rate[1:] + 60 / rate[:-1]) / 2 / 32)])
        self._map = (grid, times - np.interp(0, grid, times) + self.offset)
        return self

    def lasts(self, beat, length):
        """Seconds that `length` beats take from `beat` on."""
        if self._map is None:
            return length * self.beat
        return float(np.interp(beat + length, *self._map) - np.interp(beat, *self._map))

    # places
    def beats_at(self, place):
        if isinstance(place, (int, float)):
            return (place - self.offset) / self.beat if self._map is None else float(np.interp(place, self._map[1], self._map[0]))
        bits = str(place).split('.')
        bar, beat = int(bits[0]), (int(bits[1]) if len(bits) > 1 else 1)
        return (bar - 1) * self.meter + beat - 1 + (float('0.' + bits[2]) if len(bits) > 2 else 0.0)

    def seconds_at(self, beats):
        if self.swing:
            half = beats * 2
            whole = math.floor(half + 1e-6)
            if whole % 2 and abs(half - whole) < 1e-3:
                beats += self.swing / 2
        return self.offset + beats * self.beat if self._map is None else float(np.interp(beats, *self._map))

    def at(self, place):
        """Seconds of a place in the music (a number is already seconds)."""
        return float(place) if isinstance(place, (int, float)) else self.seconds_at(self.beats_at(place))

    def frame(self, place):
        return round(self.at(place) * self.fps)

    def part(self, name, instrument=None, level=-6, pan=0.0, width=1.0, room=0.15, space=None, low=None, high=None, echo=None, human=8, octave=0, groove=None, drive=0.0):
        """One line of the score. `instrument`: a name from `orchestra.py list`, a designed instrument, or None for a part
        that only places sounds. level: dB against the lead (0), as heard while it plays; for placed sounds it is the peak. pan -1..1, room 0..1 (how much goes to the space), low/high cut in Hz, echo
        (beats, feedback, amount), human (milliseconds of natural unevenness), groove
        (instead of the film's), drive 0..1 (warm distortion: a bass a phone can play)."""
        if isinstance(instrument, str) and instrument not in orchestra.data()['instruments']:
            raise ValueError(f'no instrument {instrument!r}; see: python orchestra.py list')
        self.parts[name] = Part(self, name, instrument, level, pan, width, room, space, low, high, echo, human, octave, groove or self.groove, drive)
        return self.parts[name]

    def expect(self, moments):
        """The picture's moments that need a sound: [(seconds, label)]; the report says how close the nearest one is."""
        self.targets += [(float(t), label) for t, label in moments]
        return self

    def words(self, spans, dip=5):
        """When someone speaks or a line has to be read: [(from, to)] in seconds. Every part with an instrument steps back by
        `dip` dB there (effects stay), and the report counts the notes of the lead that still talk over the words. In a
        FrameCut edit take them from `sound-cues` and set the music's `duck_db` to 0, or it is lowered twice."""
        self.spoken = [(float(a), float(b), float(dip)) for a, b in spans]
        return self

    def silence(self, start, end, floor=-60):
        """Nothing at all sounds between two places, reverb included: the held breath before a hit."""
        self.gaps.append((self.at(start), self.at(end), floor))
        return self

    # output
    def mix(self, only=None):
        stems, sends = {}, {}
        parts = {k: p for k, p in self.parts.items() if only is None or only(p)}
        with ThreadPoolExecutor(min(4, os.cpu_count() or 1)) as pool:
            played = list(pool.map(lambda part: part.render(), parts.values()))
        cut = np.ones(self.n)
        for start, end, floor in self.gaps:
            t = np.arange(self.n) / RATE
            cut *= 10 ** (np.interp(t, [start - 0.05, start + 0.01, end - 0.006, end - 0.001], [0, floor, floor, 0]) / 20)
        for (name, part), x in zip(parts.items(), played):
            stems[name] = x
            if part.instrument is not None:
                for a, b, dip in self.spoken:
                    k = slice(max(0, int((a - 0.3) * RATE)), min(self.n, int((b + 0.4) * RATE)))
                    t = np.arange(k.start, k.stop) / RATE
                    x[k] *= (10 ** (-dip * np.interp(t, [a - 0.25, a, b, b + 0.4], [0, 1, 1, 0]) / 20))[:, None]
            if part.room:
                sends.setdefault(part.space or self.space, np.zeros((self.n, 2)))[:] += stems[name] * part.room
        dry = sum(stems.values(), np.zeros((self.n, 2)))
        for place, send in sends.items():
            wet = synth.convolve(send, space_ir(place))[:self.n]
            stems[f'~{place}'] = wet
            dry = dry + wet
        if self.gaps:
            dry = dry * cut[:, None]
            stems = {name: x * cut[:, None] for name, x in stems.items()}
        return dry, stems

    def events(self):
        """Every sounded moment for the picture: [{part, t, note, velocity, seconds, label}] in time order."""
        rows = [{'part': name, 't': round(e['t'], 4), 'note': e['note'], 'velocity': round(e['velocity'], 3), 'seconds': e['seconds'] and round(e['seconds'], 3), 'label': e['label']}
                for name, p in self.parts.items() for e in p.events]
        return sorted(rows, key=lambda e: e['t'])

    def save_events(self, path):
        with open(path, 'w', encoding='utf-8') as f:
            json.dump({'bpm': self.bpm, 'meter': self.meter, 'offset': self.offset, 'fps': self.fps, 'seconds': self.seconds,
                       'beats': [round(self.seconds_at(b), 4) for b in range(int(self.beats_at(float(self.seconds))) + 1)], 'events': self.events()}, f)

    def render(self, path, video=None, out=None, lufs=-14, ceiling=-1.5, stems=None, tail=0.0, split=False):
        """Mix, master, write `path` (WAV or MP3), and with `video` also `out`, the film with this sound. Prints the report
        and returns it. `tail` fades the last seconds. `split` also writes `<name>-music.wav` and `<name>-effects.wav` (the
        parts without an instrument) in one balance, unmastered, for an editor's two tracks."""
        mixed, parts = self.mix()
        mixed = low_to_the_middle(mixed)
        if tail:
            k = int(tail * RATE)
            mixed[-k:] *= (np.cos(np.linspace(0, np.pi / 2, k)) ** 2)[:, None]
        mastered, notes = sound.master(mixed.copy(), lufs, ceiling)
        report = self.report(mixed, parts, notes)
        if path.endswith('.wav'):
            sound.write_wav(mastered, path)
        else:
            with tempfile.TemporaryDirectory() as tmp:
                wav = os.path.join(tmp, 'm.wav')
                sound.write_wav(mastered, wav)
                sound.subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-b:a', '256k', path], check=True)
        if split:
            groups = {kind: low_to_the_middle(self.mix(lambda p, kind=kind: (p.instrument is None) == (kind == 'effects'))[0]) for kind in ('music', 'effects')}
            top = max(np.max(np.abs(x)) for x in groups.values()) or 1.0
            report['split'] = {}
            for kind, x in groups.items():
                name = os.path.splitext(path)[0] + f'-{kind}.wav'
                sound.write_wav(x * db(-3) / top, name)
                report['split'][kind] = name
        if stems:
            os.makedirs(stems, exist_ok=True)
            for name, x in parts.items():
                sound.write_wav(x, os.path.join(stems, name.strip('~') + ('-space' if name.startswith('~') else '') + '.wav'))
        if video:
            with tempfile.TemporaryDirectory() as tmp:
                wav = os.path.join(tmp, 'm.wav')
                sound.write_wav(mastered, wav)
                clock = {'totalFrames': round(self.seconds * self.fps), 'fps': {'num': self.fps, 'den': 1}}
                report['delivered'] = sound.deliver(video, wav, out, clock, mastered, tmp, -1.0)
        print(json.dumps(report, indent=1, ensure_ascii=False))
        return report

    def report(self, mixed, stems, notes):
        """What can be known without ears: the balance of the parts, notes outside the key, bars that repeat without
        change, sound that starts from nothing, and how far each picture moment is from its sound."""
        loud = {k: heard(v) for k, v in stems.items() if np.any(v)}
        top = max(loud.values(), default=0)
        report = {'master': notes, 'heard_db_under_the_loudest': {k: round(v - top, 1) for k, v in sorted(loud.items(), key=lambda x: -x[1])},
                  'balance_percent': balance(mixed)}
        root, _ = synth.key_root(self.key)
        scale = {(root + s) % 12 for s in SCALES.get(self.key.split()[-1].lower(), SCALES['major'])}
        names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
        outside = [f"{name} {names[e['note'] % 12]}{e['note'] // 12 - 1} at {e['t']:.2f}s" for name, p in self.parts.items() for e in p.events
                   if e['note'] is not None and round(e['note']) % 12 not in scale]
        report['outside_the_key'] = outside[:12]
        reach = []
        for name, p in self.parts.items():
            span = orchestra.span(p.instrument) if isinstance(p.instrument, str) else None
            reach += [f"{name}: {e['note']} is outside {p.instrument} {span}" for e in p.events if span and e['note'] is not None and not span[0] <= e['note'] <= span[1]][:2]
        if reach:
            report['outside_the_range'] = reach
        prints = {b + 1: [] for b in range(int(self.beats_at(float(self.seconds)) / self.meter + 1e-6))}
        for name, p in self.parts.items():
            for e in p.events:
                beat = self.beats_at(float(e['t'])) + 1e-3
                if e['clip'] is None and int(beat // self.meter) + 1 in prints:
                    prints[int(beat // self.meter) + 1].append((name, round(beat % self.meter, 1), e['note'] or -1))
        prints = {b: sorted(row) for b, row in prints.items()}
        report['same_as_the_bar_before'] = [b for b in prints if b > 1 and prints[b] and prints[b] == prints[b - 1]]
        level = [round(20 * math.log10(float(np.sqrt(np.mean(mixed[i:i + RATE // 2] ** 2))) + 1e-9), 1) for i in range(0, self.n, RATE // 2)]
        report['level_each_half_second_db'] = level
        # What a phone and a one-speaker box keep of each part.
        lost = {}
        for k, v in stems.items():
            if np.any(v) and loud.get(k, -99) > top - 25:
                small = heard(np.stack([one_filter(v[:, c], lambda f: highpass(f, 300, 4)) for c in range(2)], axis=1))
                if loud[k] - small > 12:
                    lost[k] = round(small - loud[k], 1)
        report['nearly_gone_on_a_phone_db'] = lost
        middle = np.repeat(mixed.mean(axis=1)[:, None], 2, axis=1)
        report['mono_changes_level_db'] = round(heard(middle) - heard(mixed), 1)
        starts = [(e['t'], name) for name, p in self.parts.items() for e in p.events]
        if self.targets:
            report['picture'] = []
            for t, label in self.targets:
                near = min(starts, key=lambda s: abs(s[0] - t), default=None)
                report['picture'].append({'moment': label, 't': round(t, 3), 'off_ms': None if near is None else round(1000 * (near[0] - t), 1), 'part': near and near[1]})
        if self.spoken:
            lead_part = max((k for k, p in self.parts.items() if p.instrument is not None and any(e['note'] is not None for e in p.events)), key=lambda k: self.parts[k].level, default=None)
            over = [e for e in self.parts[lead_part].events if any(a <= e['t'] < b for a, b, _ in self.spoken)] if lead_part else []
            report['lead_notes_over_words'] = {'part': lead_part, 'notes': len(over), 'at': [round(e['t'], 2) for e in over[:8]]}
        if orchestra.MISSING:
            report['played_by_a_stand_in'] = sorted(orchestra.MISSING)
        if orchestra.FETCHED['files']:
            report['downloaded'] = f"{orchestra.FETCHED['files']} recordings, {orchestra.FETCHED['bytes'] / 1e6:.0f} MB (CC0)"
        return report


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'fit':
        asked = [a.partition(':') for a in sys.argv[2:]]
        for way in fit([(float(a), c or a) for a, _, c in asked]):
            print(f"bpm {way['bpm']:g}, offset {way['offset']:g}, worst {way['worst_ms']} ms: " + ', '.join(f"{m['label']} at {m['place']} ({m['off_ms']:+d} ms)" for m in way['moments']))
    else:
        print(__doc__)
