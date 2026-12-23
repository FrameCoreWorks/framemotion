"""Sounds of a world, made by what happens in it: water, breaking, paper, steps, machines, fire, weather, and hits built
in layers. For score.py; matter.py has the single contact, the roll, the slide and the air these build on.

    fx = film.part('fx', level=-6, room=.3)
    fx.sound('3', shatter(force=.9), label='the cup breaks')
    fx.sound('5', hit('steel', weight=.9), align='peak', label='logo lands')
    amb = film.part('rain', level=-24, room=.1).sound(0, rain(12, on='glass'))

A `speed` or `flow` argument is one number per audio sample: `curve(values_per_frame, fps)`. A number of seconds works
where the picture does not say more. Everything is seeded; one object keeps one seed. Mono unless noted.
"""
import math

import numpy as np

import matter
from synth import RATE, band, colored_noise, highpass, lowpass, rng, saturate, seconds, shaped


def _norm(x, percentile=100):
    top = np.max(np.abs(x)) if percentile == 100 else np.percentile(np.abs(x), percentile)
    return (x / (top + 1e-9)).clip(-1, 1)


def _filter(x, gain):
    size = 1 << (len(x) + 2048 - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, size) * gain(np.fft.rfftfreq(size, 1 / RATE)), size)[:len(x)]


def _add(out, at, x, gain=1.0, pan=None):
    a = int(at)
    if a >= len(out) or a < 0:
        return
    m = min(len(x), len(out) - a)
    if out.ndim == 1:
        out[a:a + m] += gain * x[:m]
    else:
        angle = ((pan or 0) + 1) * np.pi / 4
        out[a:a + m, 0] += gain * math.cos(angle) * x[:m]
        out[a:a + m, 1] += gain * math.sin(angle) * x[:m]


def _wander(n, r, every=0.15, low=0.0, high=1.0):
    """A slow random line."""
    step = int(every * RATE)
    points = r.uniform(low, high, n // step + 3)
    x = np.arange(n) / step
    i = x.astype(int)
    f = (1 - np.cos(np.pi * (x - i))) / 2
    return points[i] * (1 - f) + points[i + 1] * f


def _length(what):
    return np.ones(int(what * RATE)) if isinstance(what, (int, float)) else np.asarray(what, float)


def _crowd(rate, kernels, r, low=0.15, power=2.0):
    """Thousands of small events: every kind of sound gets its own random train, `rate` events per second per sample."""
    n = len(rate)
    size = 1 << (n + max(len(k) for k in kernels)).bit_length()
    total = np.zeros(size // 2 + 1, complex)
    for k in kernels:
        train = np.where(r.uniform(size=n) < rate / RATE / len(kernels), r.uniform(low, 1, n) ** power, 0.0)
        total += np.fft.rfft(train, size) * np.fft.rfft(k, size)
    return np.fft.irfft(total, size)[:n]


# Small hard things have so many notes of their own, so close and so short, that no pitch is left: (lowest Hz, highest Hz,
# how many, seconds the 1 kHz ones ring, how much faster high ones die, tilt towards the lows).
CLATTER = {
    'glass': (2300, 13500, 22, 0.16, 0.5, 0.2), 'ceramic': (900, 9000, 26, 0.035, 0.6, 0.5), 'stone': (700, 7500, 26, 0.006, 0.5, 0.4),
    'steel': (1300, 12000, 26, 0.020, 0.6, 0.3), 'plastic': (900, 9500, 30, 0.0035, 0.5, 0.35), 'cap': (971, 7510, 29, 0.0016, 0.47, 0.67), 'wood': (120, 3600, 34, 0.013, 0.7, 0.9),
    'floor': (85, 2600, 46, 0.011, 0.7, 0.7), 'slab': (90, 4200, 40, 0.005, 0.5, 0.7), 'grate': (240, 7000, 44, 0.09, 0.6, 0.5), 'pane': (500, 6000, 30, 0.012, 0.5, 0.6),
}


def clatter(material='steel', force=0.6, size=1.0, seed=1, soft=0.0):
    """A contact without a pitch: a shard, a pebble, a floor board, a small part of a machine. `soft` 0-1 spreads the touch over
    time (a shoe instead of a nail). For things that sing, use strike()."""
    low, high, count, ring, loss, tilt = CLATTER[material]
    r = rng(seed)
    hz = np.exp(r.uniform(math.log(low), math.log(high), count)) / size ** 0.8
    tau = ring * (1000 / hz) ** loss * size ** 0.4 * r.uniform(0.6, 1.4, count)
    n = int((min(1.6, 7 * tau.max()) + 0.02 + 0.08 * soft) * RATE)
    t = seconds(n)
    top = 2500 + 14000 * force
    x = np.zeros(n)
    for f, d, g in zip(hz, tau, (low / size ** 0.8 / hz) ** tilt * r.uniform(0.3, 1, count) / (1 + (hz / top) ** 2)):
        if f < 18000:
            x += g * np.exp(-t / d) * np.sin(2 * np.pi * f * t + r.uniform(0, 6.28))
    # The touch itself: a grain of noise as long as the contact, which every note answers.
    k = max(12, int((0.0004 + 0.022 * soft ** 1.5) * RATE))
    touch = colored_noise(max(k, 64), seed + 1, -0.2)[:k] * np.hanning(k + 2)[1:-1] ** 0.5
    m = 1 << (n + k).bit_length()
    x = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(touch, m), m)[:n]
    x[-100:] *= np.linspace(1, 0, 100)
    return _norm(x) * force ** 1.2


# ---------------------------------------------------------------- water

def _bubble(hz, rise=0.05, phase=0.0, live=1.0):
    """A bubble closing in water. Its size sets both the pitch and how fast it dies: a few thousandths of a second, which is
    why water ticks and never sings. `rise` is how far the pitch climbs, `live` stretches the life of a well-formed one."""
    r = 3 / hz
    tau = live / (0.13 / r + 0.0072 * r ** -1.5)
    n = max(96, int(7 * tau * RATE))
    t, a = seconds(n), int(min(0.0006 * RATE, n / 4)) + 2
    x = np.sin(2 * np.pi * hz * (t + rise * t * t / (2 * tau)) + phase) * np.exp(-t / tau)
    x[:a] *= np.hanning(2 * a)[:a]
    return x


def drop(size=1.0, seed=1, depth=0.6):
    """One drop into water, as recordings show it: the landing with the low knock of the hollow it makes, then, about a seventh
    of a second later, the droplet thrown up falls back with a bright bubble. `size` 2 is lower, `depth` 0 a puddle (landing
    only), 1 a deep tank with more room. Every seed is another drop; one tap keeps to seeds close in pitch by its `size`."""
    r = rng(seed)
    big = size ** 0.7
    out = np.zeros(int((0.42 + 0.4 * depth) * RATE))

    def wet(at, centre, gain, k=int(0.02 * RATE)):
        noise = r.standard_normal(k) * (np.exp(-np.arange(k) / (r.uniform(0.0005, 0.0012) * RATE)) + 0.08 * np.exp(-np.arange(k) / (0.005 * RATE)))
        noise[:12] *= np.linspace(0, 1, 12)
        _add(out, at * RATE, _norm(_filter(noise, lambda f: band(f, centre, 1.2) * highpass(f, 500 / big, 2))), gain)

    def small(at, around, count, gain):
        for _ in range(count):
            _add(out, (at + r.exponential(0.008)) * RATE, _bubble(around * math.exp(r.uniform(-0.7, 1.0)), r.uniform(0, 0.08), r.uniform(0, 6.28), r.uniform(0.6, 1.3)), gain * r.uniform(0.15, 1) ** 2)
    knock = r.uniform(880, 1080) / big
    wet(0, r.uniform(2200, 4500) / big, r.uniform(0.35, 0.65))
    _add(out, 0.002 * RATE, _bubble(knock, r.uniform(-0.02, 0.02), r.uniform(0, 6.28), r.uniform(0.9, 1.5)), 1.0)
    _add(out, 0.004 * RATE, _bubble(knock * r.uniform(1.7, 2.3), 0.02, r.uniform(0, 6.28), 1.0), r.uniform(0.15, 0.4))
    small(0.003, knock * 2, int(r.integers(2, 5)), 0.3)
    if r.uniform() < 0.25 + depth:
        at = r.uniform(0.115, 0.165) * size ** 0.3
        bright = r.uniform(1900, 3100) / big
        wet(at, r.uniform(3500, 7000) / big, r.uniform(0.12, 0.3))
        # Now and then the bubble closes while it still rises: the "plink" everybody knows.
        _add(out, at * RATE, _bubble(bright, r.choice((0.02, 0.05, 0.25), p=(0.45, 0.35, 0.2)), r.uniform(0, 6.28), r.uniform(1.6, 3.0)), r.uniform(0.35, 0.95))
        small(at, bright, int(r.integers(1, 4)), 0.25)
    # What stands around the water answers: a few close reflections, then a soft tail. Without it a drop sounds like a beep.
    walls = np.zeros(int((0.05 + 0.4 * depth) * RATE))
    for _ in range(9):
        walls[int(r.uniform(0.003, 0.03) * RATE)] += r.choice((-1, 1)) * r.uniform(0.04, 0.12)
    tail = r.standard_normal(len(walls)) * np.exp(-np.arange(len(walls)) / ((0.012 + 0.06 * depth) * RATE)) * (0.003 + 0.005 * depth)
    walls += _filter(tail, lambda f: lowpass(f, 3800, 1) * highpass(f, 350, 1))
    space = 1 << (len(out) + len(walls)).bit_length()
    out += np.fft.irfft(np.fft.rfft(out, space) * np.fft.rfft(walls, space), space)[:len(out)]
    out[-960:] *= np.linspace(1, 0, 960)
    return _norm(out)


def pour(flow, vessel=0.12, fill=(0.1, 0.8), seed=1):
    """Liquid running into a vessel: `flow` seconds or a curve, `vessel` its height in metres (0 none), `fill` how full at the
    start and the end; the air above the surface and the walls colour it as it fills. Shaped against recordings of water in a
    mug: a crowd of tiny bubbles, uneven in time, nearly all of them quiet."""
    v = matter.unit(_length(flow))
    n, r = len(v), rng(seed)
    uneven = _wander(n, r, 0.045, 0.29, 1) * _wander(n, r, 0.4, 0.6, 1) * (v > 0.02)
    out = np.zeros(n)
    for low, high, rate, loud in ((554, 2728, 1300, 1.0), (2728, 7000, 2600, 0.5), (7000, 15000, 3500, 0.75)):
        kinds = [_bubble(low * (high / low) ** ((i + r.uniform()) / 56), r.uniform(0, 0.08), r.uniform(0, 6.28)) * r.uniform(0.6, 1.2) for i in range(56)]
        out += loud * _crowd(rate * v * uneven, kinds, r, 0.02, 4.5)
    spray = [np.diff(r.standard_normal(k + 1)) * np.exp(-np.arange(k) / (k / 5)) for k in r.integers(40, 260, 20)]
    out += 1.1 * _crowd(260 * v * uneven, spray, r, 0.02, 5.7)
    if vessel:
        wall = 2050 * (0.12 / vessel) ** 0.5
        walls = [(wall * m * r.uniform(0.97, 1.03), q) for m, q in ((1, 0.09), (2.32, 0.05), (4.1, 0.04))]

        def ring(t, f):
            full = fill[0] + (fill[1] - fill[0]) * min(1, max(0, t * RATE / n))
            air = 343 / (4 * (vessel * (1 - full) + 0.022))
            glass = 1 - 0.35 * full ** 2          # a fuller glass rings lower
            return 0.5 * highpass(f, 300, 2) + 0.6 * band(f, air, 0.16) + 0.95 * highpass(f, 4000, 1) + 1.0 * sum(band(f, h * glass, q) for h, q in walls)
        out = shaped(out, ring, 1024, 256)
    return _norm(out * np.minimum(1, v * 4))


def splash(force=0.7, size=1.0, seed=1):
    """Something falls into water: the slap, the body of water thrown up, the bubbles under it, drops coming back. Stereo."""
    r = rng(seed)
    n = int((0.9 + 1.2 * force) * RATE)
    t, out = seconds(n), np.zeros((n, 2))
    for c in range(2):
        slap = shaped(colored_noise(n, seed * 3 + c, -0.4), lambda time, f: lowpass(f, 700 + 7000 * force * math.exp(-max(0, time) / 0.09) + 1500 / size, 1) * highpass(f, 120 / size, 1), 1024, 256)
        out[:, c] = slap * (np.exp(-t / 0.035) + 0.5 * force * np.minimum(1, t / 0.05) * np.exp(-t / (0.16 + 0.2 * force)))
    out /= np.max(np.abs(out)) + 1e-9
    for _ in range(int(60 + 260 * force)):
        at = 0.02 + r.exponential(0.12 + 0.12 * force)
        _add(out, at * RATE, _bubble(math.exp(r.uniform(math.log(260), math.log(2600))) / size ** 0.7, r.uniform(0.02, 0.12), r.uniform(0, 6.28), 1.3), 0.17 * r.uniform(0.1, 1) ** 1.5 * math.exp(-at), r.uniform(-0.7, 0.7))
    for _ in range(int(12 + 40 * force)):
        at = 0.25 + r.uniform(0, 0.5 + 0.9 * force)
        _add(out, at * RATE, drop(r.uniform(0.25, 0.8), int(r.integers(9999)), 0.1), 0.16 * r.uniform(0.2, 1) ** 2, r.uniform(-1, 1))
    return _norm(out)


# ---------------------------------------------------------------- breaking, paper, cloth

def shatter(material='glass', force=0.8, size=1.0, pieces=None, seed=1, on='stone'):
    """A thing breaks: the crack, the burst, then every piece lands and bounces, the small ones last. Stereo."""
    r = rng(seed)
    pieces = pieces or int(14 + 46 * force)
    n = int((1.0 + 1.1 * force) * RATE)
    out = np.zeros((n, 2))
    kind = material if material in CLATTER else 'plastic'
    k = int(0.16 * RATE)
    crack = _filter(colored_noise(k, seed, 0.1), lambda f: highpass(f, 700 if material in ('glass', 'ceramic', 'steel') else 160, 1)) * (np.exp(-np.arange(k) / (0.006 * RATE)) + 0.25 * np.exp(-np.arange(k) / (0.035 * RATE)))
    _add(out, 0, _norm(crack), 1.0 * force)
    _add(out, 0, clatter(kind, force, 2.4 * size, seed), 0.6)
    _add(out, 0, clatter('slab', force, 1.6, seed + 5, 0.3), 0.5)
    for i in range(pieces * 2):
        part = size * float(np.clip(r.lognormal(-0.5, 0.45), 0.25, 2.2))
        at, speed, pan = 0.002 + r.exponential(0.03) if i < pieces else 0.06 + r.gamma(2.0, 0.10 + 0.08 * force), force * r.uniform(0.25, 0.9), r.uniform(-0.9, 0.9)
        for bounce in range(1 + int(r.integers(0, 4))):
            _add(out, at * RATE, clatter(kind, max(0.05, speed), part, int(r.integers(1 << 30))), 0.5 * part ** 0.35, pan)
            at += 0.15 * speed * r.uniform(0.6, 1.1)
            speed *= r.uniform(0.35, 0.6)
    return _norm(out)


# click: seconds one crackle lasts; low, high: where it sounds; per second at full speed; steady rustle under it
SHEETS = {
    'paper': {'click': 0.0035, 'low': 1100, 'high': 6500, 'rate': 420, 'rustle': 0.22},
    'card': {'click': 0.006, 'low': 350, 'high': 2600, 'rate': 120, 'rustle': 0.12},
    'foil': {'click': 0.0022, 'low': 2600, 'high': 11000, 'rate': 700, 'rustle': 0.15},
    'plastic': {'click': 0.0045, 'low': 1500, 'high': 8000, 'rate': 260, 'rustle': 0.10},
    'leaves': {'click': 0.005, 'low': 1800, 'high': 7500, 'rate': 300, 'rustle': 0.35},
}


def crumple(speed, sheet='paper', seed=1):
    """A sheet is crushed, folded or stepped on: `speed` seconds or a curve. Folds give way in few loud and many quiet cracks."""
    s, v = SHEETS[sheet], matter.unit(_length(speed))
    n, r = len(v), rng(seed)
    if isinstance(speed, (int, float)):
        v = v * np.sin(np.pi * np.arange(n) / n) ** 0.5 * (0.35 + 0.65 * _wander(n, r, 0.09))
    out = np.zeros(n)
    kinds = []
    for i in range(48):
        m = int(s['click'] * r.uniform(0.6, 2.2) * 7 * RATE)
        c = math.exp(r.uniform(math.log(s['low']), math.log(s['high'])))
        kinds.append(_norm(_filter(colored_noise(max(m, 64), seed + i, 0.0), lambda f, c=c: band(f, c, 0.7)) * np.exp(-np.arange(max(m, 64)) / (s['click'] * r.uniform(0.5, 1.4) * RATE))))
    for at in np.nonzero(r.uniform(size=n) < s['rate'] * v ** 1.3 / RATE)[0]:
        _add(out, at, kinds[int(r.integers(48))], min(1.0, 0.06 * (1 - r.uniform()) ** -0.75) * (0.4 + 0.6 * v[at]))
    middle = math.sqrt(s['low'] * s['high'])
    out += s['rustle'] * _filter(colored_noise(n, seed + 99, -0.1), lambda f: band(f, middle, 1.0)) * v ** 1.5 * _wander(n, r, 0.03, 0.3, 1.0)
    return _norm(out, 99.95)


def tear(seconds_=0.5, seed=1):
    """Paper torn in one pull: fibres let go faster and faster."""
    n = int(seconds_ * RATE)
    t = np.arange(n) / n
    r = rng(seed)
    v = (0.35 + 0.65 * t) * np.minimum(1, (1 - t) * 14) * np.minimum(1, t * 30) * _wander(n, r, 0.02, 0.6, 1)
    kinds = [_norm(_filter(colored_noise(256, seed + i, 0.0), lambda f, c=math.exp(r.uniform(math.log(1400), math.log(8000))): band(f, c, 0.8)) * np.exp(-np.arange(256) / r.uniform(14, 60))) for i in range(30)]
    x = _norm(_crowd(v * (1500 + 2500 * t), kinds, r, 0.05, 3.0), 99.9) + 0.5 * _norm(_filter(colored_noise(n, seed + 1, -0.1), lambda f: band(f, 3200, 1.2)) * v, 99.9)
    x *= np.minimum(1, (1 - t) * 14)
    return _norm(x)


def cloth(speed, weight=0.5, seed=1):
    """A flag, a coat, a curtain: soft broad air with folds that flap. `weight` 0 silk, 1 a heavy curtain."""
    v = matter.unit(_length(speed))
    n, r = len(v), rng(seed)
    flap = _wander(n, r, 0.045 + 0.06 * weight, 0.0, 1.0) ** 2.5
    x = shaped(colored_noise(n, seed, -0.45) * v ** 1.4, lambda t, f: lowpass(f, (2400 - 1700 * weight) * (0.35 + 0.65 * v[min(n - 1, max(0, int(t * RATE)))]), 1) * highpass(f, 110, 1), 1024, 256)
    return _norm(x * (0.25 + flap), 99.9)


# ---------------------------------------------------------------- feet

GROUNDS = ('wood', 'stone', 'metal', 'gravel', 'snow', 'grass', 'carpet')


def step(ground='wood', force=0.5, shoe='hard', seed=1):
    """One step, heel then toe. `shoe` hard, soft or heel; a new `seed` for each step, as no two are alike."""
    r = rng(seed * 31 + 7)
    out = np.zeros(int(0.7 * RATE))
    roll_ = r.uniform(0.07, 0.11)
    loose = {'gravel': ('card', 1500, 6000), 'snow': ('paper', 700, 3800), 'grass': ('leaves', 1500, 6000)}.get(ground)
    if loose:
        n = int(0.34 * RATE)
        t = seconds(n)
        press = np.exp(-((t - 0.05) / 0.03) ** 2) + 0.8 * np.exp(-((t - 0.05 - roll_) / 0.055) ** 2)
        x = crumple(np.maximum(press, 1e-4), loose[0], seed)
        if ground == 'gravel':
            for _ in range(60):
                at = float(r.choice([0.05, 0.05 + roll_])) + r.normal(0, 0.03)
                _add(x, max(0, at) * RATE, clatter('stone', r.uniform(0.2, 0.7), r.uniform(0.6, 1.6), int(r.integers(9999))), 0.7 * r.uniform(0.2, 1))
        _add(out, 0, _filter(x, lambda f: band(f, math.sqrt(loose[1] * loose[2]), 1.5)), 0.9)
        _add(out, 0.04 * RATE, clatter('slab', force, 1.6, seed, 0.9), 0.4)
        return _norm(out) * force ** 0.8
    if ground == 'carpet':
        _add(out, 0, clatter('floor', 0.4 * force, 1.3, seed, 1.0), 1.0)
        _add(out, roll_ * RATE, _filter(colored_noise(6000, seed, -0.4) * np.hanning(6000), lambda f: band(f, 700, 1)), 0.25)
        return _norm(out) * force
    floor, bright = {'wood': ('floor', 900), 'stone': ('slab', 2400), 'metal': ('grate', 2200)}[ground]
    hardness = {'hard': 0.7, 'soft': 1.0, 'heel': 0.12}[shoe]
    for at, much, spread in ((0.0, 1.0, hardness), (roll_, 0.5, min(1, hardness + 0.3))):
        _add(out, at * RATE, clatter(floor, max(0.05, force * much), r.uniform(0.92, 1.08) * (0.7 if shoe == 'heel' else 1.0), seed * 7 + (at > 0), spread), much)
        if shoe != 'soft':
            _add(out, at * RATE, clatter('wood' if shoe == 'hard' else 'plastic', force * much, 0.9, seed + 2, 0.15), (0.25 if shoe == 'hard' else 0.6) * much)
    # The sole rubs as the foot rolls.
    drag = int(0.13 * RATE)
    grit = _norm(_filter(colored_noise(drag, seed + 3, -0.1), lambda f: band(f, bright, 1.2))) * np.hanning(drag) * _wander(drag, r, 0.008, 0.2, 1)
    _add(out, roll_ * 0.35 * RATE, grit, 0.3 if shoe != 'heel' else 0.05)
    return _norm(out) * force ** 0.8


def walk(times, ground='wood', force=0.5, shoe='hard', seed=1, seconds_=None):
    """Steps at `times` (seconds): left and right differ a little. Stereo."""
    r = rng(seed)
    out = np.zeros((int((seconds_ or max(times) + 0.8) * RATE), 2))
    for i, t in enumerate(times):
        _add(out, t * RATE, step(ground, force * r.uniform(0.85, 1.1), shoe, seed * 100 + i), 1.0, 0.14 * (-1) ** i)
    return out


# ---------------------------------------------------------------- machines

def creak(speed, size=1.0, seed=1):
    """A door, a rope, an old floor: it sticks and slips, so slow movement gives single cracks and faster a groan."""
    v = matter.unit(_length(speed))
    n, r = len(v), rng(seed * 81)
    if isinstance(speed, (int, float)):
        v = np.sin(np.pi * np.arange(n) / n) ** 0.6 * _wander(n, r, 0.59, 0.11, 1.0)
    pulses, at = np.zeros(n), 0.0
    while at < n:
        k = int(at)
        if v[k] > 0.05:
            pulses[k] = r.uniform(0.6, 1) * v[k] ** 0.5
        at += RATE / (9.8 + 187 * v[k] ** 2.26) * r.uniform(0.72, 1.28)
    hz = np.exp(r.uniform(math.log(250), math.log(5000), 6)) * 0.75 / size ** 0.6
    modes = [(f, 0.0028 * (1000 / f) ** 0.6, (f / 1000) ** 0.74 * r.uniform(0.4, 1)) for f in hz]
    return _norm(matter._resonate(pulses, modes), 99.95)


def motor(speed, kind='electric', seed=1, top=None):
    """A machine that runs: `speed` seconds or a curve 0-1. kind: electric (a toy, a servo), engine (pistons), car (tyres and engine from
    outside) or fan. `top` is
    the turns per second at full speed."""
    v = np.clip(_length(speed), 0, None)
    v = v / max(1e-9, v.max())
    n, r = len(v), rng(seed)
    if isinstance(speed, (int, float)):
        v = np.minimum(1, np.minimum(np.arange(n), np.arange(n)[::-1]) / (0.12 * RATE))
    turns = top or {'electric': 95, 'engine': 42, 'car': 48, 'fan': 24}[kind]
    phase = np.cumsum(turns * (0.12 + 0.88 * v) * (1 + 0.012 * _wander(n, r, 0.06, -1, 1))) / RATE
    noise = colored_noise(n, seed, -0.3)
    if kind in ('engine', 'car'):
        fire = np.zeros(n)
        cycle = np.floor(phase * 2).astype(int)
        for at in np.nonzero(np.diff(cycle))[0]:
            fire[at] = r.uniform(0.7, 1.0)
        x = matter._resonate(fire, [(72, 0.03, 1.0), (118, 0.022, 0.9), (190, 0.014, 0.7), (420, 0.007, 0.5), (900, 0.004, 0.25)])
        x = saturate(_norm(x) * 1.2, 2.2) + 0.10 * _filter(noise, lambda f: band(f, 1500, 1.2)) * (0.4 + 0.6 * np.sin(2 * np.pi * phase * 2) ** 2)
        if kind == 'car':
            x = 0.3 * _norm(x, 99.9) + 0.9 * _norm(_filter(colored_noise(n, seed + 1, -0.2), lambda f: band(f, 900, 1.1) + 0.3 * band(f, 3500, 1)), 99.9)
    elif kind == 'electric':
        x = sum(g * np.sin(2 * np.pi * phase * h + r.uniform(0, 6)) for h, g in ((1, 0.5), (2, 0.35), (5, 0.4), (7, 0.25), (10, 0.5), (11, 0.3), (20, 0.3), (31, 0.16), (42, 0.1)))
        x *= 1 + 0.25 * np.sin(2 * np.pi * phase)
        x += 0.35 * shaped(noise, lambda t, f: band(f, 2600 * (0.4 + 0.6 * v[min(n - 1, max(0, int(t * RATE)))]), 0.6), 1024, 256)
    else:
        p = phase * 5   # five blades
        x = 0.4 * sum(np.sin(2 * np.pi * p * h + r.uniform(0, 6)) / h ** 1.6 for h in range(1, 9))
        x += 1.5 * _filter(noise, lambda f: band(f, 700, 1.5)) * (0.7 + 0.3 * np.sin(2 * np.pi * p))
    return _norm(x * v ** 0.8, 99.9)


# Small mechanisms: (when, material, force, size) of every contact, as a hand works them.
MECHANISMS = {
    'button': ((0, 'plastic', 0.55, 0.55), (0.075, 'plastic', 0.35, 0.42)),
    'key': ((0, 'cap', 0.3, 0.47), (0.010, 'cap', 0.7, 0.67), (0.010, 'floor', 0.25, 0.4), (0.078, 'cap', 0.5, 0.54)),
    'toggle': ((0, 'plastic', 0.35, 0.4), (0.022, 'plastic', 0.95, 0.9), (0.026, 'steel', 0.25, 0.35)),
    'latch': ((0, 'steel', 0.35, 0.8), (0.05, 'steel', 0.4, 0.55), (0.085, 'steel', 0.9, 1.5), (0.092, 'wood', 0.8, 1.6)),
    'lock': ((0, 'steel', 0.3, 0.5), (0.11, 'steel', 0.35, 0.45), (0.19, 'steel', 0.8, 1.1), (0.2, 'wood', 0.5, 1.8)),
    'shutter': ((0, 'steel', 0.5, 0.4), (0.006, 'plastic', 0.8, 0.8), (0.062, 'plastic', 0.6, 0.6), (0.068, 'steel', 0.4, 0.35)),
    'stamp': ((0, 'wood', 1.0, 2.2), (0.002, 'floor', 0.9, 1.4), (0.16, 'wood', 0.2, 1.2)),
    'ratchet': tuple((0.042 * i, 'steel', 0.45 + 0.1 * (i % 2), 0.45) for i in range(9)),
}


def mechanism(kind='button', force=0.7, size=1.0, seed=1):
    """A button, key, toggle, latch, lock, camera shutter, stamp or ratchet: several small contacts in a hand's timing."""
    r = rng(seed * 13 + 5)
    rows = MECHANISMS[kind]
    out = np.zeros(int((rows[-1][0] + 0.5) * RATE))
    for i, (at, material, much, scale) in enumerate(rows):
        _add(out, at * r.uniform(0.93, 1.07) * RATE, clatter(material, max(0.05, much * force * r.uniform(0.9, 1.1)), 1.5 * scale * size, seed * 100 + i, 0.05), 1.0)
    return _norm(out) * force ** 0.7


def spark(seconds_=0.6, seed=1, hum=100):
    """An electric arc: it strikes with every half-wave of the mains, tears and jumps. Short for a zap, long for a bad neon."""
    n = int(seconds_ * RATE)
    t, r = seconds(n), rng(seed)
    alive = (_wander(n, r, 0.028) > 0.3) * np.minimum(1, (seconds_ - t) / 0.03)
    beat = np.maximum(0, np.sin(2 * np.pi * hum / 2 * t + 0.8 * _wander(n, r, 0.05))) ** 8 + 0.12
    x = _filter(np.sign(colored_noise(n, seed, 0.0)) * r.uniform(size=n) ** 3, lambda f: highpass(f, 1600, 1) * lowpass(f, 11000, 1)) * beat * alive
    x = _norm(x) + 0.35 * np.tanh(4 * np.sin(2 * np.pi * hum * t)) * alive * 0.4
    return _norm(x)


# ---------------------------------------------------------------- fire and weather (stereo beds)

def fire(seconds_=8, size=0.5, seed=1):
    """Burning wood: a low breath that sways and cracks that come in bursts. `size` 0 a candle, 1 a bonfire. Stereo."""
    n, r = int(seconds_ * RATE), rng(seed)
    out = np.zeros((n, 2))
    sway = _wander(n, r, 0.38, 0.35, 1.0)
    for c in range(2):
        out[:, c] = (0.05 + 0.3 * size) * _norm(_filter(colored_noise(n, seed * 5 + c, -0.7), lambda f: lowpass(f, 168 + 120 * size, 1) * highpass(f, 40, 1) + 0.27 * band(f, 1995, 1.2)), 99.9) * sway
    burst = _wander(n, r, 0.3) ** 4.7
    for at in np.nonzero(r.uniform(size=n) < (2 + (20 + 122 * size) * burst) / RATE)[0]:
        m = int(0.0062 * r.uniform(0.5, 2) * RATE)
        c = math.exp(r.uniform(math.log(483), math.log(3203)))
        pop = _norm(_filter(colored_noise(m, int(r.integers(1 << 30)), 0.0), lambda f, c=c: band(f, c, 0.8)) * np.exp(-np.arange(m) / (m / 6)))
        _add(out, at, pop, min(1.0, 0.09 * (1 - r.uniform()) ** -0.81), r.uniform(-0.6, 0.6))
    return _norm(out, 99.99)


def rain(seconds_=8, on='street', density=0.6, seed=1):
    """Rain heard from inside it: near drops on what they hit (`street`, `leaves`, `roof`, `glass`, `umbrella`) over the far wash. Stereo."""
    n, r = int(seconds_ * RATE), rng(seed)
    out = np.zeros((n, 2))
    middle, width, touch, what = {'street': (900, 1.4, (900, 7000), None), 'leaves': (1500, 1.3, (700, 4500), None), 'roof': (800, 1.3, (600, 5000), 'grate'), 'glass': (1150, 1.3, (1200, 7000), 'pane'), 'umbrella': (560, 1.2, (300, 2400), 'floor')}[on]
    kinds = [0.18 * _norm(_bubble(math.exp(r.uniform(math.log(1424), math.log(3390))), 0.05, r.uniform(0, 6.28), 1.3)) for i in range(20 if what is None else 4)]
    kinds += [0.82 * _norm(_filter(colored_noise(600, seed * 90 + i, 0.0) * np.exp(-np.arange(600) / r.uniform(20, 140)), lambda f, c=math.exp(r.uniform(math.log(touch[0]), math.log(touch[1]))): band(f, c, 0.8))) for i in range(20)]
    if what:
        hits = [clatter(what, 0.4 * r.uniform(0.6, 1.4), r.uniform(0.7, 1.4), seed * 50 + i, 0.12) for i in range(14)]
        kinds = kinds if on != 'roof' else []          # tin answers every drop, there is no soft patter on it
        kinds += [_norm(h * np.exp(-np.arange(len(h)) / 1500)) for h in hits]
    for c in range(2):
        far = _norm(_filter(colored_noise(n, seed * 5 + c, -0.19), lambda f: band(f, middle, width)), 99.9) * _wander(n, r, 0.8, 0.87, 1.0)
        near = _crowd(np.full(n, 12 + 87 * density), kinds, r, 0.05, 1.56)
        wet = 0.25 if on != 'roof' else 0.7
        out[:, c] = (1 - wet) * far + wet * near / (np.percentile(np.abs(near), 99.9) + 1e-9)
    return _norm(out, 99.98)


def wind(strength, howl=0.6, seed=1):
    """Wind: `strength` seconds or a curve. It gusts by itself; `howl` 0-1 lets it sing in a gap or over a roof. Stereo."""
    v = _length(strength)
    n, r = len(v), rng(seed)
    v = matter.unit(v) * (0.3 + 0.7 * _wander(n, r, 1.27) * _wander(n, r, 0.33, 0.5, 1))
    out = np.zeros((n, 2))
    for c in range(2):
        late = np.roll(v, int(c * 0.05 * RATE))

        def body_(t, f, late=late):
            g = late[min(n - 1, max(0, int(t * RATE)))]
            sing = 231 + 300 * g
            return lowpass(f, 221 + 513 * g, 1) * highpass(f, 148, 1) + 9.5 * howl * g * (band(f, sing, 0.137) + 0.6 * band(f, 1.7 * sing, 0.137))
        out[:, c] = shaped(colored_noise(n, seed * 5 + c, -0.86), body_, 4096, 1024) * late ** 1.26
    return _norm(out, 99.98)


def sea(seconds_=12, every=6.0, seed=1):
    """Waves on a beach: each swells low, breaks bright and hisses back over the sand. Stereo."""
    n, r = int(seconds_ * RATE), rng(seed)
    t, out = seconds(n), np.zeros((n, 2))
    noise = [colored_noise(n, seed * 5 + c, -0.35) for c in range(2)]
    out += 0.10 * np.stack([_filter(x, lambda f: lowpass(f, 500, 1)) for x in noise], axis=1)
    at = -every * 0.5
    while at < seconds_:
        crest, much, pan = at + every * 0.45, r.uniform(0.6, 1), r.uniform(-0.35, 0.35)
        up, back = np.exp(-(np.minimum(t - crest, 0) / (0.24 * every)) ** 2), np.exp(-np.maximum(t - crest, 0) / (0.20 * every))
        for c in range(2):
            wave = shaped(noise[c], lambda time, f: lowpass(f, 350 + 5200 * math.exp(-((time - crest - 0.35) / 0.9) ** 2) + 1800 * (time > crest), 1) * highpass(f, 60 + 500 * min(1, max(0, time - crest) / 2.5), 1), 2048, 512)
            out[:, c] += much * wave * up * back * (1 + pan * (1 if c else -1))
        at += every * r.uniform(0.85, 1.2)
    return _norm(out, 99.98)


def room(seconds_=8, hum=0.3, bright=0.3, seed=1):
    """The sound of a quiet place, so silence is not a hole in the file: air, and with `hum` a mains tone. Very low in the mix. Stereo."""
    n, r = int(seconds_ * RATE), rng(seed)
    t = seconds(n)
    out = np.stack([_norm(_filter(colored_noise(n, seed * 5 + c, -0.7), lambda f: lowpass(f, 300 + 2500 * bright, 1) * highpass(f, 40, 1)), 99.9) for c in range(2)], axis=1)
    out *= _wander(n, r, 1.7, 0.85, 1.0)[:, None]
    return _norm(out + hum * sum(g * np.sin(2 * np.pi * 50 * k * t) for k, g in ((1, 0.5), (2, 0.6), (3, 0.2), (4, 0.15)))[:, None])


# ---------------------------------------------------------------- hits built in layers, things that pass

def boom(weight=0.8, length=2.4, tune=38, seed=1, grit=0.4):
    """A cinema boom: a low tone that falls into `tune` Hz, a skin of noise over it and overtones a phone can play."""
    n = int(length * RATE)
    t = seconds(n)
    f = tune * (1 + 1.6 * np.exp(-t / 0.05) + 0.12 * np.exp(-t / 0.5))
    p = np.cumsum(f) / RATE
    x = np.sin(2 * np.pi * p) * np.exp(-t / (length * 0.30))
    x = saturate(x, 1.5 + 3 * grit) + 0.35 * grit * np.sin(2 * np.pi * p * 3) * np.exp(-t / 0.35) + 0.25 * grit * np.sin(2 * np.pi * p * 5.03) * np.exp(-t / 0.22)
    skin = shaped(colored_noise(n, seed, -0.6), lambda time, q: lowpass(q, 160 + 2600 * weight * math.exp(-max(0, time) / 0.12), 1) * highpass(q, 45, 1), 1024, 256)
    x += 0.8 * _norm(skin) * (np.exp(-t / 0.07) + 0.25 * np.exp(-t / (length * 0.22)))
    x[:30] *= np.linspace(0, 1, 30)
    x[-2000:] *= np.linspace(1, 0, 2000)
    return _norm(x) * weight ** 0.7


def hit(material='steel', weight=0.8, size=2.0, pull=0.35, tail=2.6, seed=1, hz=None, on='wood'):
    """The big landing in one piece: air pulled in for `pull` seconds, one instant with a click, the material itself, a body and a
    boom, then a wide tail. Place it with align='peak'. `hz` tunes the material to the music. Stereo."""
    lead, n = int(pull * RATE), int((pull + tail) * RATE)
    out = np.zeros((n, 2))
    r = rng(seed)
    if pull:
        t = np.arange(lead) / lead
        for c in range(2):
            air_ = shaped(colored_noise(lead, seed * 3 + c, -0.3), lambda time, f: band(f, 300 * 12 ** min(1, max(0, time / pull)), 0.9), 1024, 256)
            out[:lead, c] += 0.30 * _norm(air_) * t ** 3.2
        out[max(0, lead - int(0.012 * RATE)):lead] *= 0.05   # a breath of nothing makes the instant larger
    click = _norm(_filter(colored_noise(700, seed, 0.1) * np.exp(-np.arange(700) / 60), lambda f: highpass(f, 1500, 1)))
    _add(out, lead, click, 0.5)
    _add(out, lead, _norm(matter.strike(material, 0.5 + 0.5 * weight, size, seed, hz, on=on, on_size=7)), 0.75)
    thud = matter.strike('skin', weight, 1.5, seed + 3, damp=0.6)
    _add(out, lead, _norm(thud), 0.65 * weight)
    _add(out, lead, boom(weight, min(tail, 2.4), seed=seed), 0.95 * weight)
    k = n - lead
    t = seconds(k)
    for c in range(2):
        wash = shaped(colored_noise(k, seed * 7 + c, -0.35), lambda time, f: lowpass(f, 500 + 7000 * math.exp(-max(0, time) / 0.35), 1) * highpass(f, 180, 1), 2048, 512)
        out[lead:, c] += 0.20 * _norm(wash) * np.exp(-t / (0.28 * tail)) * r.uniform(0.9, 1.1)
    fade = min(k, int(0.2 * RATE))
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return _norm(out)


def passing(source, seconds_=1.4, closest=0.5, speed=22.0, near=1.5, side=1):
    """Any steady sound flown past the listener: louder, brighter and higher as it comes, lower as it leaves, from one side to
    the other. `source` mono (a motor, `wind`, a voice of your own), `closest` 0-1 when it is nearest, `speed` m/s, `near`
    metres, `side` 1 left to right, -1 right to left. Stereo."""
    n = int(seconds_ * RATE)
    x = (np.arange(n) / n - closest) * seconds_ * speed
    away = np.sqrt(x ** 2 + near ** 2)
    heard = np.arange(n) - away / 343 * RATE
    heard = heard - heard[0]
    source = np.asarray(source, float)
    source = source.mean(axis=1) if source.ndim == 2 else source
    y = np.interp(heard % (len(source) - 1), np.arange(len(source)), source)
    y = shaped(y, lambda t, f: lowpass(f, 16000 / (1 + (away[min(n - 1, max(0, int(t * RATE)))] / near - 1) * 0.45), 1), 1024, 256) * near / away
    angle = (side * x / away * 0.92 + 1) * np.pi / 4
    out = np.stack([y * np.cos(angle), y * np.sin(angle)], axis=1)
    k = min(n // 4, int(0.08 * RATE))
    out[:k] *= np.linspace(0, 1, k)[:, None]
    out[-k:] *= np.linspace(1, 0, k)[:, None]
    return _norm(out)
