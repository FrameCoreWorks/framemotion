# Copyright (c) 2026 Seif Hashish. MIT License. Changed for FrameMotion (see README.md): swings run until they are at rest, impossible inputs stop with a message.
"""How real things move, solved from the equations and read back at any moment.

Everything is in seconds, meters, kilograms and radians, with t counted from the start of the event;
before it nothing has happened yet. Each answer is a pure function of t, so a frame always draws the
same picture, and the timing of every impact is known, for the sound to land on.

  fall(t, h, bounce)          height above the resting place of a thing let go at height h
  hits(h, bounce)             when it lands, and lands again: [(t, speed), ...]
  rattle(t, tilt, radius)     the tilt left in a disc or a foot that lands on one edge and rocks flat
  swing(t, angle, reach)      a thing hung from a point (a shade on its stem, a sign), swaying to rest
  sway(t, angle, hz, damp)    a tall thin thing bending in a gust and coming back
  snap(t, seconds, bounce)    0 to 1 for a flap or tile pulled shut by a magnet or its own weight
  cup_waves(t, radius, taps)  the first two standing waves of a drink, struck at the given moments
  ring(t, r, start, ...)      the height of a circular wave on water, r from where it began
Check a scene against a ruler and a clock: a drop of 20 cm takes a fifth of a second.
"""
import bisect, math
from functools import lru_cache
G = 9.81

@lru_cache(None)
def hits(h, bounce=0.2, g=G):
    if h < 0 or not 0 <= bounce < 1: raise ValueError('hits: height must be 0 or more, bounce from 0 up to (not including) 1')
    t, v = math.sqrt(2 * h / g), math.sqrt(2 * h * g); out = [(t, v)]
    while v * bounce > 0.012 * math.sqrt(g / G): v *= bounce; t += 2 * v / g; out.append((t, v))
    return out
def fall(t, h, bounce=0.2, g=G):
    if t <= 0: return h
    H = hits(h, bounce, g)
    if t < H[0][0]: return h - 0.5 * g * t * t
    i = bisect.bisect_right([q[0] for q in H], t) - 1
    if i >= len(H) - 1: return 0.0
    s = t - H[i][0]; return max(0.0, H[i][1] * bounce * s - 0.5 * g * s * s)

@lru_cache(None)
def _table(kind, *a):
    """Small steps of an equation of motion, kept as a list 1/2000 of a second apart."""
    dt, out = 1 / 2000, []
    if kind == 'rattle':                                   # a disc rocking on its rim: gravity pulls it flat, each knock costs speed
        tilt, radius, keep = a; x, v = tilt, 0.0; k = 4 * G / (5 * radius)
        for _ in range(2000 * 60):
            out.append(x); v -= k * math.cos(x) * (1 if x > 0 else -1) * dt; y = x + v * dt
            if x * y < 0: v *= keep
            x = y
            if abs(x) < 2e-4 and abs(v) < 0.05: break
        out.append(0.0)
    if kind == 'swing':                                    # a body hung from a point, its weight 'reach' below it
        angle, reach, damp = a; x, v = angle, 0.0; w2 = G * reach / (reach * reach * 1.33)
        rest = max(abs(angle) / 500, 1e-5)                 # upstream stopped after six seconds, which froze a long pendulum in the air
        for _ in range(2000 * 120):                        # two minutes at the most
            out.append(x); v += (-w2 * math.sin(x) - 2 * damp * math.sqrt(w2) * v) * dt; x += v * dt
            if abs(x) < rest and abs(v) < rest * math.sqrt(w2): break
        out.append(0.0)
    return out
def _read(T, t):
    if t <= 0: return T[0]
    i = t * 2000; k = int(i); return T[-1] if k >= len(T) - 1 else T[k] + (T[k + 1] - T[k]) * (i - k)
def rattle(t, tilt, radius, keep=0.72): return _read(_table('rattle', tilt, radius, keep), t)
def swing(t, angle, reach, damp=0.13):
    if reach <= 0 or not 0 < damp < 1: raise ValueError('swing: reach must be above 0 and damp between 0 and 1')
    return _read(_table('swing', angle, reach, damp), t)
def sway(t, angle, hz, damp=0.08):
    if t <= 0: return angle
    w = 2 * math.pi * hz; return angle * math.exp(-damp * w * t) * math.cos(w * math.sqrt(1 - damp * damp) * t)
def snap(t, seconds=0.3, bounce=0.25): return 1 - fall(t, 1.0, bounce, 2 / seconds ** 2)

def cup_waves(t, radius, taps, size=0.0006, depth=0.05):
    """Heights of the first two round waves in a cup, each (wave number, height now). taps: [(when, how hard 0-1)]."""
    out = []
    for root, share, damp in ((3.8317, 1.0, 2.6), (7.0156, 0.55, 4.8)):
        k = root / radius; w = math.sqrt((G * k + 7.2e-5 * k ** 3) * math.tanh(k * depth))
        out.append((k, size * share * sum(p * math.exp(-damp * (t - a)) * math.sin(w * (t - a)) for a, p in taps if t > a)))
    return out
def ring(t, r, start=0.0, length=0.16, size=1.0, fade=1.6):
    k = 2 * math.pi / length; w = math.sqrt(G * k + 7.2e-5 * k ** 3); s = t - start - r * 2 * k / (w if w else 1) * 0.5
    return 0.0 if s <= 0 else size * math.exp(-s / fade) * math.cos(k * r - w * (t - start)) / math.sqrt(1 + r / length)
def j0(x):
    """The shape of a round standing wave."""
    s = term = 1.0
    for n in range(1, 30): term *= -(x * x / 4) / (n * n); s += term
    return s
