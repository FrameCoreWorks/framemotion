"""Sounds of things: a strike, a roll, a slide, air and grains, worked out from what the picture does.

A designed effect says "something landed". These say what landed, on what, how hard and how fast, from the same numbers
that draw the picture: a collision's speed sets loudness, contact time and brightness; size sets pitch; a speed curve,
one number per frame, drives a roll, a slide or a gust. Nothing here is a recording: for a close-up of a real object in
a realistic film use one (Open Assets), and use this for drawn, stylised and simulated worlds. Mono float arrays at
synth.RATE, except where noted.
"""
import math

import numpy as np

from synth import RATE, band, colored_noise, highpass, lowpass, rng, shaped

# ratios: partials of the shape; ring: seconds the lowest partial of a hand-sized piece rings; loss: how much faster
# high partials die (1 = in proportion to pitch); contact: milliseconds a medium hit touches; base: Hz at size 1.
MATERIALS = {
    'steel': {'ratios': (1, 2.76, 5.40, 8.93, 13.34, 18.64, 24.8), 'ring': 1.5, 'loss': 0.75, 'contact': 0.12, 'base': 1150, 'thump': 0.05},
    'glass': {'ratios': (1, 2.32, 4.25, 6.63, 9.38, 12.2, 15.6), 'ring': 0.7, 'loss': 0.9, 'contact': 0.10, 'base': 1700, 'thump': 0.04},
    'ceramic': {'ratios': (1, 1.62, 2.71, 3.9, 5.6, 7.4, 9.8), 'ring': 0.22, 'loss': 0.9, 'contact': 0.16, 'base': 1250, 'thump': 0.1},
    'wood': {'ratios': (1, 2.57, 4.95, 7.6, 10.9), 'ring': 0.085, 'loss': 1.1, 'contact': 0.45, 'base': 520, 'thump': 0.35},
    'stone': {'ratios': (1, 1.71, 2.45, 3.62, 5.1, 7.3), 'ring': 0.03, 'loss': 1.0, 'contact': 0.25, 'base': 900, 'thump': 0.5},
    'plastic': {'ratios': (1, 1.9, 3.1, 4.6, 6.6), 'ring': 0.035, 'loss': 1.1, 'contact': 0.45, 'base': 800, 'thump': 0.3},
    'rubber': {'ratios': (1, 1.6, 2.3), 'ring': 0.04, 'loss': 1.6, 'contact': 3.2, 'base': 150, 'thump': 0.9},
    'cardboard': {'ratios': (1, 1.45, 2.1, 3.3, 4.7), 'ring': 0.03, 'loss': 1.3, 'contact': 1.2, 'base': 240, 'thump': 0.8},
    'skin': {'ratios': (1, 1.59, 2.14, 2.30, 2.65, 2.92, 3.5), 'ring': 0.28, 'loss': 1.2, 'contact': 1.4, 'base': 110, 'thump': 0.4},
}


def body(material, size=1.0, seed=1, hz=None, damp=1.0):
    """The object's own notes: [(Hz, seconds, gain)]. `size` 2 is twice as large and an octave lower; `hz` fixes the lowest
    note (tuned bars); `damp` below 1 is held or lying on something soft. One object keeps one seed."""
    m, r = MATERIALS[material], rng(seed)
    base = hz or m['base'] / size
    ring = m['ring'] * damp * max(size, 0.05) ** 0.6
    out = []
    for i, ratio in enumerate(m['ratios']):
        # Real pieces are never perfect: each partial is a close pair, slightly off its ideal place.
        f = base * ratio * (1 if i == 0 else 1 + 0.02 * r.uniform(-1, 1))
        if f > 17000:
            break
        seconds = ring / ratio ** m['loss']
        out.append((f, seconds, 1 / (1 + 0.35 * i)))
        out.append((f * (1 + 0.0035 * r.uniform(0.4, 1)), seconds * 0.8, 0.35 / (1 + 0.35 * i)))
    return out


def strike(material, force=0.6, size=1.0, seed=1, hz=None, damp=1.0, on=None, on_size=6.0, seconds=None, hit=0):
    """One contact. `force` 0-1 (take it from the impact speed): a harder hit is louder and brighter. `on` is the
    surface it lands on, which answers too. `hit` numbers the contacts of one object, so each touches another point."""
    m = MATERIALS[material]
    force = float(np.clip(force, 0.01, 1.0))
    parts = [(body(material, size, seed, hz, damp), m, 1.0)]
    softest = m['contact']
    if on:
        s = MATERIALS[on]
        softest = max(softest, s['contact'])
        parts.append((body(on, on_size, seed + 77, damp=0.6), s, 0.8 * min(1.0, 1.2 * size ** 0.5)))
    longest = max(t for modes, _, _ in parts for _, t, _ in modes)
    n = int((seconds or min(6.0, 7 * longest + 0.05)) * RATE)
    t = np.arange(n) / RATE
    # Contact lasts longer for soft, large and gentle hits, and nothing above about 1/contact is excited.
    contact = softest * 1e-3 * size ** 0.5 * (0.5 / force) ** 0.4
    top = 0.55 / contact
    r = rng(seed * 1009 + hit)
    out = np.zeros(n)
    for modes, spec, gain in parts:
        for f, tau, g in modes:
            where = 0.45 + 0.55 * abs(math.sin(r.uniform(0, math.pi)))
            out += gain * g * where / (1 + (f / top) ** 2) * np.exp(-t / tau) * np.sin(2 * np.pi * f * t + r.uniform(0, 0.6))
        k = min(n, int(0.12 * RATE))
        thump = colored_noise(k, seed * 31 + hit, -0.6)
        thump = shaped(thump, lambda _, q, top=top: lowpass(q, min(top, 9000), 2), 512, 128)
        out[:k] += gain * spec['thump'] * 0.5 * thump * np.exp(-t[:k] / max(0.004, contact * 5))
    ramp = max(2, int(min(contact, 0.004) * RATE))
    out[:ramp] *= np.sin(np.linspace(0, np.pi / 2, ramp)) ** 2
    fade = min(n, int(0.02 * RATE))
    out[-fade:] *= np.linspace(1, 0, fade)
    return out / (np.max(np.abs(out)) + 1e-9) * force ** 1.3


def curve(values, fps, seconds=None):
    """A value per picture frame as a smooth curve per audio sample."""
    v = np.asarray(values, float)
    n = int((seconds if seconds is not None else len(v) / fps) * RATE)
    return np.interp(np.arange(n) / RATE, (np.arange(len(v)) + 0.5) / fps, v)


def unit(speed):
    top = np.max(np.abs(speed))
    return np.abs(speed) / top if top > 0 else np.abs(speed)


def _resonate(x, modes):
    n = int(min(1.2, 6 * max(t for _, t, _ in modes)) * RATE)
    t = np.arange(n) / RATE
    ir = sum(g * np.exp(-t / tau) * np.sin(2 * np.pi * f * t) for f, tau, g in modes)
    size = 1 << (len(x) + n - 2).bit_length()
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[:len(x)]


def roll(speed, material='steel', on='wood', size=1.0, on_size=5.0, seed=1, turns=None):
    """A ball or wheel rolling: `speed` per audio sample (see `curve`). It rattles on the surface's own notes, louder and
    brighter as it goes faster, and pulses once a turn; `turns` is the rotation in turns, when the picture knows it."""
    v = unit(speed)
    n = len(v)
    r = rng(seed)
    if turns is None:
        turns = np.cumsum(v) / RATE * 6 / size
    grain = colored_noise(n, seed, -0.25)
    # The bumps come denser with speed: sparse clicks when slow, a hiss when fast.
    bumps = np.where(r.uniform(size=n) < (60 + 2400 * v) / RATE, r.standard_normal(n) * 6, 0.0)
    drive = (0.35 * grain + bumps) * v ** 1.2
    drive = shaped(drive, lambda t, f: lowpass(f, 500 + 7000 * v[min(n - 1, max(0, int(t * RATE)))], 1), 1024, 256)
    out = 0.75 * _resonate(drive, body(on, on_size, seed + 77, damp=0.5)) + 0.25 * _resonate(drive, body(material, size, seed, damp=0.12))
    out *= 1 + 0.35 * np.sin(2 * np.pi * turns) + 0.15 * np.sin(4 * np.pi * turns + 1)
    return out / (np.percentile(np.abs(out), 99.7) + 1e-9)


def slide(speed, material='wood', rough=0.5, seed=1, size=3.0):
    """Something dragged or drawn (paper, a drawer, a pen): friction noise that follows the speed."""
    v = unit(speed)
    n = len(v)
    noise = colored_noise(n, seed, -0.1 - 0.5 * (1 - rough))
    flutter = 1 + 0.5 * rough * np.interp(np.arange(n), np.arange(0, n + 480, 480), rng(seed).uniform(-1, 1, n // 480 + 2)[:len(np.arange(0, n + 480, 480))])
    centre = MATERIALS[material]['base'] * 3 / size ** 0.3
    out = shaped(noise * flutter * v ** 0.8, lambda t, f: band(f, centre * (0.6 + 1.2 * v[min(n - 1, max(0, int(t * RATE)))]), 1.1), 1024, 256)
    out += 0.3 * _resonate(out, body(material, size, seed, damp=0.4)) / 20
    return out / (np.percentile(np.abs(out), 99.7) + 1e-9)


def air(speed, size=1.0, seed=1, tone=0.0):
    """Air moved by an object passing: level and pitch follow its speed, so the peak sits on the fastest frame by itself.
    `tone` 0-1 adds the whistle of a thin edge."""
    v = unit(speed)
    n = len(v)
    centre = 900 / size ** 0.7

    def follow(t):
        return v[min(n - 1, max(0, int(t * RATE)))]
    noise = colored_noise(n, seed, -0.4)
    out = shaped(noise, lambda t, f: band(f, centre * (0.25 + 1.5 * follow(t)), 0.85) + 0.25 * band(f, 4 * centre * (0.3 + 1.2 * follow(t)), 0.7) * follow(t))
    if tone:
        out = out + tone * 0.6 * np.sin(2 * np.pi * np.cumsum(centre * (0.6 + 1.1 * v)) / RATE)
    out = out * v ** 1.8
    return out / (np.max(np.abs(out)) + 1e-9)


def grains(rate, make, seed=1, spread=0.8, level=(0.3, 1.0)):
    """A crowd of small sounds (rain, sparks, beads, keys): `rate` is grains per second, per audio sample; `make(i)`
    returns the i-th small mono sound. Stereo."""
    r = rng(seed)
    n = len(rate)
    starts = np.nonzero(r.uniform(size=n) < np.asarray(rate) / RATE)[0]
    kinds = [make(i) for i in range(min(24, max(1, len(starts))))]
    out = np.zeros((n, 2))
    for s in starts:
        k = kinds[int(r.integers(len(kinds)))]
        m = min(len(k), n - s)
        g, pan = r.uniform(*level) ** 1.5, r.uniform(-spread, spread)
        angle = (pan + 1) * np.pi / 4
        out[s:s + m, 0] += k[:m] * g * math.cos(angle)
        out[s:s + m, 1] += k[:m] * g * math.sin(angle)
    return out


def far(x, distance):
    """The same sound further away: quieter and duller. 1 is close, 10 is across a hall. Send more of it to the room."""
    n = len(x)
    size = 1 << max(1, (n - 1).bit_length())
    keep = lowpass(np.fft.rfftfreq(size, 1 / RATE), 18000 / max(1.0, distance) ** 0.7, 1) * highpass(np.fft.rfftfreq(size, 1 / RATE), 30)
    if x.ndim == 1:
        return np.fft.irfft(np.fft.rfft(x, size) * keep, size)[:n] / max(1.0, distance)
    return np.stack([far(x[:, c], distance) for c in range(2)], axis=1)
