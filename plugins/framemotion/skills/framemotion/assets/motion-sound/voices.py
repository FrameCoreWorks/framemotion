"""Designed instruments for score.py: a plucked string, FM keys and bells, a singing lead, an electric organ and an
electronic drum kit. Each call returns an instrument, f(hz, seconds, velocity, seed), to give to `film.part(...)`:

    film.part('guitar', string('nylon'), level=-4).notes('1', 'E3:.5 B3 E4 G4')
    film.part('kick', kick(tune=48, length=.5), level=-3, human=0).steps('1-4', 'X...x...x...x...')

Drums ignore the length of a step and keep their own tuning unless the step names a note. They are for electronic music
and for drawn worlds; for a band or an orchestra use the recorded ones (`orchestra.py list drum`).
"""
import math

import numpy as np

import synth
from synth import RATE, band, colored_noise, highpass, lowpass, rng, saturate, seconds, shaped

NO_NOTE = synth.midi_hz(60)  # score.py asks for this pitch when a drum step names no note


def _shape(x, gain):
    """One fixed filter: `gain(freqs)`."""
    size = 1 << (len(x) + 2048 - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, size) * gain(np.fft.rfftfreq(size, 1 / RATE)), size)[:len(x)]


def _close(x, ms=4):
    k = min(len(x), int(ms * RATE / 1000))
    x[len(x) - k:] *= np.linspace(1, 0, k)
    return x


# ring: seconds a low E rings; loss: highs lost on every trip along the string; place: where it is plucked; pick: how
# bright the pluck is (Hz); box: how much the body answers.
STRINGS = {
    'nylon': {'ring': 3.2, 'loss': 0.25, 'place': 0.18, 'pick': 4200, 'box': 1.0, 'wood': 3},
    'steel': {'ring': 6.5, 'loss': 0.16, 'place': 0.16, 'pick': 6500, 'box': 0.8, 'wood': 4},
    'muted': {'ring': 0.5, 'loss': 0.60, 'place': 0.12, 'pick': 3200, 'box': 0.6, 'wood': 4},
    'koto': {'ring': 2.0, 'loss': 0.20, 'place': 0.10, 'pick': 9000, 'box': 1.2, 'wood': 9},
}
_BOXES = {}


def _box(kind):
    """The answer of a guitar's body to one knock: the air inside, the top, then many small resonances."""
    if kind not in _BOXES:
        s = STRINGS[kind]
        r, t = rng(s['wood']), seconds(int(0.35 * RATE))
        places = [98, 196, 228, 290, 395, 480] + list(np.exp(r.uniform(math.log(560), math.log(5200), 34)))
        out = np.zeros(len(t))
        for i, f in enumerate(places):
            tau = (14 + f / 90) / (math.pi * f)
            g = (1.0, 0.9, 0.5, 0.5, 0.45, 0.4)[i] if i < 6 else 0.34 * (700 / f) ** 0.55 * r.uniform(0.4, 1)
            out += g * (f / 98) ** 0.25 * np.exp(-t / tau) * np.sin(2 * np.pi * f * t + r.uniform(0, 6))
        _BOXES[kind] = out * s['box'] * 0.05
    return _BOXES[kind]


def string(kind='nylon'):
    """A plucked string: nylon, steel, muted or koto. A burst runs up and down a loop as long as one period, loses highs
    on every trip and shakes a wooden body. Good for lines and arpeggios in the band; a guitar alone in the open wants
    the recorded `harp`, `strumstick` or a real take."""
    s = STRINGS[kind]

    def play(hz, length, velocity, seed):
        n = int(min(length + 0.3, s['ring'] * 1.6) * RATE)
        period = RATE / hz
        whole = int(period - 1.5)
        d = period - whole - 1
        # A smoothing filter and the part of a sample that keeps the string in tune, in one short kernel.
        tune = np.array([-(d - 1) * (d - 2) * (d - 3) / 6, d * (d - 2) * (d - 3) / 2, -d * (d - 1) * (d - 3) / 2, d * (d - 1) * (d - 2) / 6])
        keep = 10 ** (-3 * period / (RATE * s['ring'] * (82.4 / hz) ** 0.5))
        kernel = np.convolve([s['loss'] / 4, 1 - s['loss'] / 2, s['loss'] / 4], tune) * keep
        m = max(8, int(period))
        burst = colored_noise(max(m, 64), seed, -0.35)[:m]
        push = 0.55 * burst / (np.max(np.abs(burst)) + 1e-9) + 0.6 * np.linspace(1, -1, m) * np.hanning(m) ** 0.2
        push = _shape(np.concatenate([push, np.zeros(m)]), lambda f: lowpass(f, s['pick'] * (0.45 + 1.1 * velocity), 1))
        drive = np.zeros(n + 3 * m)
        drive[:2 * m] += push
        at = max(1, int(period * s['place']))
        drive[at:at + 2 * m] -= 0.9 * push
        y = np.zeros(n + 8)
        i = 0
        while i < n:
            j = min(i + whole, n)
            y[8 + i:8 + j] = drive[i:j]
            if i:
                for k, c in enumerate(kernel):
                    y[8 + i:8 + j] += c * y[max(0, 8 + i - whole - k):8 + j - whole - k] if i >= whole else 0
            i = j
        y = y[8:]
        ir = _box(kind)
        size = 1 << (n + len(ir)).bit_length()
        out = 0.55 * y + np.fft.irfft(np.fft.rfft(y, size) * np.fft.rfft(ir, size), size)[:n]
        rest = np.arange(n) / RATE - length
        out *= np.where(rest > 0, np.exp(-np.maximum(rest, 0) / 0.05), 1.0)
        return _close(out / (np.max(np.abs(out)) + 1e-9)) * velocity ** 1.1 * 0.7 * (220 / hz) ** 0.12
    return play


def fm(ratio=1.0, index=1.5, decay=2.0, fall=0.45, attack=0.002, sustain=0.0, tine=0.0, tremble=0.0):
    """Frequency modulation. A keyboard: `fm()`; an electric piano with its bell: `fm(tine=.08, tremble=.2)`; a bell:
    `fm(3.5, 3, decay=3, fall=1.2)`; brass that opens: `fm(1, 3, fall=9, attack=.05, sustain=.8)`. A harder note is brighter."""
    def play(hz, length, velocity, seed):
        n = int((length + 0.35) * RATE)
        t = seconds(n)
        out = np.zeros((n, 2))
        for side, drift in ((0, -1.6), (1, 1.6)):
            f = hz * 2 ** (drift / 1200)
            much = index * velocity ** 1.3 * (np.exp(-t / fall) + 0.12) * min(1.0, (900 / hz) ** 0.5)
            x = np.sin(2 * np.pi * f * t + much * np.sin(2 * np.pi * f * ratio * t))
            if tine:
                x += tine * velocity * np.exp(-t / 0.16) * np.sin(2 * np.pi * f * 14 * t) * (hz * 14 < 15000)
            out[:, side] = x
        env = synth.adsr(n, attack, decay * (440 / hz) ** 0.25, sustain, length, 0.07)
        if tremble:
            sway = tremble * np.sin(2 * np.pi * 4.6 * t)
            out *= np.stack([1 - sway, 1 + sway], axis=1)
        env[-200:] *= np.linspace(1, 0, 200)
        return out * env[:, None] * velocity * 0.6
    return play


def lead(wave='saw', cutoff=2600, vibrato=14, glide=0.0, breath=0.0):
    """One singing synthesizer voice: vibrato that arrives after the note has settled, a filter that opens with the note.
    `wave` saw or hollow; `glide` semitones to slide from; `breath` 0-1 adds air."""
    def play(hz, length, velocity, seed):
        n = int((length + 0.3) * RATE)
        t, r = seconds(n), rng(seed)
        late = np.clip((t - 0.22) / 0.35, 0, 1)
        cents = vibrato * late * np.sin(2 * np.pi * r.uniform(5.1, 5.6) * t) - 100 * glide * np.exp(-t / 0.04)
        turn = np.cumsum(hz * 2 ** (cents / 1200)) / RATE
        out = np.zeros(n)
        for k in range(1, int(min(48, 15000 / hz)) + 1, 1 if wave == 'saw' else 2):
            out += np.sin(2 * np.pi * k * turn + 0.3 * k) / k
        if breath:
            out += breath * shaped(colored_noise(n, seed, -0.1), lambda _, f: band(f, 3 * hz, 1.0))
        base = cutoff * (0.5 + 0.9 * velocity)
        out = shaped(out, lambda time, f: lowpass(f, base * (0.55 + 0.6 * min(1, max(0, time) / 0.12)), 2) * (1 + 0.5 * band(f, base, 0.3)), 1024, 256)
        return _close(out * synth.adsr(n, 0.018, 0.6, 0.8, length, 0.06)) * velocity * 0.6
    return play


def organ(bars=(8, 6, 8, 4, 2, 1, 1, 3), spin=0.7):
    """An electric organ with a turning speaker. `bars` are the levels 0-8 of partials 0.5, 1, 1.5, 2, 3, 4, 5, 6 times the note;
    `spin` 0 stands still, 1 is fast and deep."""
    ratios = (0.5, 1, 1.5, 2, 3, 4, 5, 6)

    def play(hz, length, velocity, seed):
        n = int((length + 0.08) * RATE)
        t = seconds(n)
        rate, out = 0.8 + 5.9 * spin, np.zeros((n, 2))
        for side, turn in ((0, 0.0), (1, 2.0)):
            sway = np.sin(2 * np.pi * rate * t + turn)
            for ratio, bar in zip(ratios, bars):
                f = hz * ratio
                if bar and f < 9000:
                    out[:, side] += (bar / 8) ** 1.6 * np.sin(2 * np.pi * f * t + 0.00018 * spin * f * sway) * (1 + 0.22 * spin * sway * (f > 500))
        click = 0.12 * colored_noise(n, seed, 0.0) * np.exp(-t / 0.004)
        return saturate((out + click[:, None]) * 0.35, 1.6) * synth.adsr(n, 0.004, 1, 1, length, 0.015)[:, None] * velocity
    return play


# ---------------------------------------------------------------- electronic drums

def kick(tune=50, length=0.42, punch=0.7, click=0.35, drive=1.6):
    """A drum machine's kick: a sine falling into `tune` Hz. Long and clean is hip-hop, short with punch and drive is house."""
    def play(hz, _, velocity, seed):
        base = tune if abs(hz - NO_NOTE) < 1e-6 else hz
        n = int((length * 2.2 + 0.05) * RATE)
        t = seconds(n)
        f = base * (1 + (1.5 + 5 * punch) * np.exp(-t / 0.011) + 0.9 * punch * np.exp(-t / 0.05))
        x = np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.exp(-(t / length) ** 1.35 * 2.2)
        x += click * velocity * shaped(colored_noise(n, seed, 0.0), lambda _, q: band(q, 3200, 0.9), 512, 128) * np.exp(-t / 0.0035)
        x[:20] *= np.linspace(0, 1, 20)
        return _close(saturate(x, drive)) * velocity ** 1.2
    return play


def snare(tune=185, length=0.16, snap=0.7, bright=5200):
    """Two tones of the skin and the rattle of the wires."""
    def play(hz, _, velocity, seed):
        base = tune if abs(hz - NO_NOTE) < 1e-6 else hz
        n = int((length * 4 + 0.05) * RATE)
        t = seconds(n)
        fall = 1 + 0.35 * np.exp(-t / 0.012)
        x = sum(g * np.exp(-t / tau) * np.sin(2 * np.pi * np.cumsum(base * k * fall) / RATE) for k, g, tau in ((1, 0.8, 0.075), (1.78, 0.45, 0.045)))
        wires = shaped(colored_noise(n, seed, 0.0), lambda _, q: highpass(q, 1300, 2) * lowpass(q, bright * (0.7 + 0.8 * velocity), 1), 512, 128)
        x += snap * wires * (0.55 * np.exp(-t / length) + 0.7 * np.exp(-t / 0.012))
        return _close(saturate(x, 1.4)) * velocity ** 1.2
    return play


def clap(length=0.14, hands=4):
    """Several hands, not quite together, then the room's answer."""
    def play(hz, _, velocity, seed):
        n, r = int((length * 4 + 0.08) * RATE), rng(seed)
        t, out = seconds(n), np.zeros((n, 2))
        for side in range(2):
            env = np.zeros(n)
            for k in range(hands):
                at = 0 if k == 0 else 0.0095 * k + r.uniform(-0.0015, 0.0015)
                env += np.where(t >= at, np.exp(-(t - at) / (0.0045 if k < hands - 1 else length * 0.75)), 0) * (0.8 if k < hands - 1 else 0.75)
            out[:, side] = shaped(colored_noise(n, seed * 3 + side, 0.0), lambda _, q: band(q, 1250, 0.55) + 0.45 * band(q, 3400, 0.9), 512, 128) * env
            _close(out[:, side])
        return out * velocity ** 1.2 * 0.8
    return play


def hat(length=0.045, metal=0.6, bright=7000):
    """Six square tones that do not agree, plus noise. 0.04 closed, 0.3 open."""
    def play(hz, _, velocity, seed):
        n = int((length * 5 + 0.02) * RATE)
        t, r = seconds(n), rng(seed)
        tones = sum(np.sign(np.sin(2 * np.pi * f * 1.62 * t + r.uniform(0, 6))) for f in (205.3, 304.4, 369.6, 522.7, 540.0, 800.0)) / 6
        x = metal * tones + (1 - metal) * 0.8 * colored_noise(n, seed, 0.2)
        x = shaped(x, lambda _, q: highpass(q, bright * (1.1 - 0.35 * velocity), 3) * lowpass(q, 11500, 2) + 0.25 * band(q, 5200, 0.4), 512, 128)
        x = x / (np.max(np.abs(x)) + 1e-9) * np.exp(-t / length)
        return _close(x) * velocity ** 1.2
    return play


def tom(tune=110, length=0.3):
    """A tuned electronic tom; give steps a `note` to play a fill downwards."""
    def play(hz, _, velocity, seed):
        base = tune if abs(hz - NO_NOTE) < 1e-6 else hz
        n = int(length * 4 * RATE)
        t = seconds(n)
        x = np.sin(2 * np.pi * np.cumsum(base * (1 + 0.7 * np.exp(-t / 0.03))) / RATE) * np.exp(-t / length)
        x += 0.2 * shaped(colored_noise(n, seed, -0.3), lambda _, q: band(q, 900, 1), 512, 128) * np.exp(-t / 0.02)
        return _close(saturate(x, 1.5)) * velocity ** 1.2
    return play


def rim(tune=1720):
    """A dry stick on the edge."""
    def play(hz, _, velocity, seed):
        n = int(0.12 * RATE)
        t = seconds(n)
        x = sum(g * np.exp(-t / tau) * np.sin(2 * np.pi * tune * k * t) for k, g, tau in ((1, 1, 0.011), (0.29, 0.7, 0.018), (2.3, 0.4, 0.005)))
        return _close(saturate(x, 2.0)) * velocity ** 1.2
    return play
