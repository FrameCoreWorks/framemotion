"""The sound of a gesture film, written from the same times as the picture: a beat that follows the boards, and each
gesture heard on the frame where it is felt. Used by gestures.py; a new act needs its entry in EFFECTS."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'motion-sound'))
import numpy as np  # noqa: E402
from foley import boom, clatter, cloth, creak, crumple, drop, fire, hit, mechanism, motor, pour, rain, shatter, spark, tear, wind  # noqa: E402
from matter import air, curve, slide  # noqa: E402
from score import SCALES, Score, analog, bass, clap, fm, kick, midi, riser  # noqa: E402

CHORDS = (1, 6, 4, 5, 2, 3)   # one chord a board: a new scene is a new colour in the ear too
HOLD = 2.6                    # the last chord


def swell(seconds, peak):
    """The speed of a move that starts slowly, is fastest at `peak` (0 to 1) and stops."""
    u = np.linspace(0, 1, max(2, int(seconds * 60)))
    return curve(np.where(u < peak, (u / peak) ** 2, ((1 - u) / (1 - peak)) ** 1.5), 60)


# What each act sounds like. h: seconds of its hits, b: the board, beat: seconds of one beat, fx: where to put a sound.
def press(b, h, beat, fx):
    fx(h['down'], mechanism('button', force=0.9, size=1.4), 'key down')
    fx(h['down'] + 0.16, mechanism('key', force=0.7), 'key up', gain=-3)
    fx(h['down'] + 0.16, air(swell(0.7, 0.45), 1.6), 'ring', gain=-7)


def switch(b, h, beat, fx):
    fx(h['snap'], mechanism('toggle', force=1.0, size=1.3), 'switch')
    fx(h['snap'], air(swell(0.55, 0.4), 1.2), 'light opens', gain=-9)
    n = min(12, len(b['word']))
    for i in range(n):
        fx(h['snap'] + 0.13 + 0.3 / n * i, clatter('plastic', 0.25, 0.5, seed=i), 'letter', gain=-15, pan=-0.3 + 0.6 * i / n)


def zoom(b, h, beat, fx):
    fx(h['glide'], slide(swell(h['fill'] - h['glide'] - 0.18, 0.5), 'glass', rough=0.15), 'lens glides', gain=-13)
    fx(h['fill'], air(swell(0.65, 0.7), 2.4), 'lens opens', gain=-3)


def join(b, h, beat, fx):
    fx(h['meet'] - 0.5, air(swell(0.5, 0.8), 0.9), 'drops come', gain=-9)
    fx(h['meet'], drop(2.2, seed=3), 'drops meet', gain=1)


def turn(b, h, beat, fx):
    fx(h['turn'], air(swell(0.75, 0.3), 2.2), 'world turns', gain=-3)
    for i in range(9):   # the ratchet of a knob, slowing down
        fx(h['turn'] + 0.02 + 0.6 * (i / 9) ** 1.5, clatter('steel', 0.3, 0.45, seed=i), 'knob', gain=-11)


def pick(b, h, beat, fx):
    n, run = len(b['list']), h['land'] - b['start'] - 0.1
    steps = max(1, round(12 / n)) * n                       # the same curve as in kit.js: a tick for each word that passes
    for k in range(1, steps + 1):
        fx(b['start'] + 0.1 + run * (1 - (1 - (k - 0.5) / steps) ** (1 / 2.6)), clatter('wood', 0.3, 0.5, seed=k), 'word passes', gain=-12)
    fx(h['land'], mechanism('latch', force=0.9, size=1.2), 'choice')
    fx(h['land'] + 0.12, drop(1.2, seed=8), 'light', gain=-8)


def cut(b, h, beat, fx):
    fx(h['cut'], slide(swell(0.36, 0.5), 'steel', rough=0.5), 'blade', gain=-3)
    fx(h['cut'], air(swell(0.4, 0.5), 1.0), 'blade air', gain=-3)
    fx(h['cut'] + 0.24, hit('steel', weight=0.3, size=0.6, pull=0, tail=0.7), 'halves part', gain=-9)


def multiply(b, h, beat, fx):
    for i, (at, size) in enumerate(zip(h.values(), (2.0, 1.5, 1.1))):
        for k in range(2 ** i):
            fx(at + 0.018 * k, drop(size, seed=11 * i + k), 'drop splits' if k == 0 else 'drop', gain=-1 - 3 * i * (k > 0), pan=0 if i == 0 else -0.4 + 0.8 * k / (2 ** i - 1))


def level(b, h, beat, fx):
    fx(h['rise'], pour(swell(0.95, 0.3), vessel=0.16, fill=(0.1, 0.8)), 'glass fills')
    if not b['last']:
        fx(b['end'] - 0.5, air(swell(0.5, 0.75), 2.2), 'runs over', gain=-3)


def compare(b, h, beat, fx):
    fx(b['start'] + 0.12, slide(swell(h['half'] - b['start'] - 0.12, 0.45), 'glass', rough=0.3), 'bar comes', gain=-12)
    fx(h['over'], slide(swell(0.52, 0.5), 'glass', rough=0.3), 'bar goes over', gain=-7)
    fx(h['over'], air(swell(0.55, 0.5), 1.8), 'picture changes', gain=-4)


def type(b, h, beat, fx):
    n, first, last = len(b['word']), b['start'] + 0.35, h['send'] - 0.4
    for i, ch in enumerate(b['word']):   # the letter appears when its share of the time has passed
        fx(first + (last - first) * (i + 0.5) / n, mechanism('key', force=0.35 if ch != ' ' else 0.5, size=0.7 if ch != ' ' else 1.1, seed=i % 7 + 1), 'typed', gain=-13)
    fx(h['send'], mechanism('button', force=0.8, size=1.0), 'sent')
    fx(b['end'] - 0.42, air(swell(0.4, 0.5), 0.9), 'message goes', gain=-6)


def count(b, h, beat, fx):
    first, last = b['start'] + 0.1, h['land']
    for k in range(22):                  # the drums slow down together
        fx(first + (last - first) * (1 - (1 - k / 22) ** 0.42), clatter('plastic', 0.3, 0.5, seed=k), 'digit passes', gain=-15)
    n = sum(ch.isdigit() for ch in b['word'])
    for i in range(n - 1):
        fx(last - 0.11 * (n - 1 - i), mechanism('latch', force=0.4, size=0.7, seed=i + 1), 'digit stops', gain=-10)
    fx(last, mechanism('latch', force=0.9, size=1.3), 'number')


def check(b, h, beat, fx):
    for i, at in enumerate(h.values()):
        fx(at, mechanism('button', force=0.7, size=0.9, seed=i + 1), 'tick', gain=-1)
        fx(at + 0.05, drop(0.9 - 0.12 * i, seed=20 + i), 'tick light', gain=-9)


def countdown(b, h, beat, fx):
    for i, name in enumerate(('three', 'two', 'one')):
        fx(h[name], hit('glass', weight=0.3, size=1.0 - 0.15 * i, pull=0, tail=0.6, seed=i), 'count', gain=-5)
    fx(h['go'], air(swell(0.5, 0.35), 2.4), 'ring opens', gain=-2)
    fx(h['go'], boom(weight=0.4, length=0.9, tune=48), 'go', gain=-9)


def pop(b, h, beat, fx):
    for i, name in enumerate(('one', 'two', 'three')):
        fx(h[name] - 0.05, air(swell(0.34, 0.35), 0.5 + 0.25 * i), 'breath', gain=-5 + i)
    fx(h['pop'], drop(0.8, seed=5), 'bubble bursts', gain=2)
    fx(h['pop'], clatter('plastic', 0.8, 0.4, seed=3), 'skin', gain=-6)
    for i in range(6):
        fx(h['pop'] + 0.06 + 0.045 * i, drop(0.5 + 0.1 * (i % 3), seed=30 + i), 'spray', gain=-14, pan=-0.6 + 0.24 * i)


def swipe(b, h, beat, fx):
    fx(h['push'] - 0.5, slide(swell(0.4, 0.6), 'glass', rough=0.2), 'card lifts', gain=-10)
    fx(h['push'], air(swell(0.46, 0.45), 2.0), 'card flies', gain=-1)


def unlock(b, h, beat, fx):
    for i in range(3):
        fx(h['open'] - 0.28 + 0.09 * i, clatter('steel', 0.35, 0.8, seed=i), 'rattle', gain=-10)
    fx(h['open'], mechanism('lock', force=1.0, size=1.3), 'lock opens', gain=1)


def opens(b, fx, gain=-8):
    """The next world opens out of the last point of touch."""
    if not b['last']:
        fx(b['end'] - 0.42, air(swell(0.48, 0.7), 1.7), 'next world opens', gain=gain)


def slide_(b, h, beat, fx):
    fx(h['grab'], mechanism('key', force=0.5, size=1.2), 'knob taken', gain=-6)
    fx(h['grab'], slide(swell(h['go'] - h['grab'], 0.55), 'glass', rough=0.25), 'knob runs', gain=-11)
    fx(h['go'], mechanism('latch', force=0.9, size=1.2), 'end of the track')
    fx(h['go'] + 0.05, drop(1.1, seed=4), 'light', gain=-9)
    opens(b, fx)


def focus(b, h, beat, fx):
    for i in range(4):                   # the lens hunts, then is sure
        fx(h['lock'] - 0.42 + 0.09 * i, clatter('plastic', 0.25, 0.4, seed=i), 'lens hunts', gain=-15)
    for i in range(2):
        fx(h['lock'] + 0.09 * i, hit('glass', weight=0.15, size=0.35, pull=0, tail=0.25, seed=2), 'in focus', gain=-8)
    fx(h['snap'], mechanism('shutter', force=1.0, size=1.2), 'shutter', gain=1)
    fx(h['snap'] + 0.12, air(swell(0.45, 0.4), 1.6), 'photo drops', gain=-7)


def record(b, h, beat, fx):
    fx(h['rec'], mechanism('button', force=0.9, size=1.2), 'record')
    fx(h['rec'] + 0.06, hit('glass', weight=0.2, size=0.6, pull=0, tail=0.4), 'red light', gain=-10)
    for k in range(1, int((b['end'] - h['rec']) / 1.0) + 1):
        fx(h['rec'] + k, clatter('plastic', 0.2, 0.4, seed=k), 'second', gain=-16)
    opens(b, fx)


def play(b, h, beat, fx):
    fx(h['play'], mechanism('button', force=0.8, size=1.0), 'play')
    fx(h['play'] + 0.02, air(swell(0.4, 0.3), 1.0), 'starts', gain=-10)
    opens(b, fx)


def like(b, h, beat, fx):
    for i, name in enumerate(('one', 'two')):
        fx(h[name], mechanism('key', force=0.55 + 0.2 * i, size=1.1, seed=i + 1), 'tap', gain=-4)
        fx(h[name] + 0.02, drop(1.5 - 0.4 * i, seed=6 + i), 'heart', gain=-4)
    for i in range(6):
        fx(h['two'] + 0.10 + 0.07 * i, drop(0.7 - 0.05 * i, seed=40 + i), 'small heart', gain=-15, pan=-0.6 + 0.24 * i)
    opens(b, fx)


def rate(b, h, beat, fx):
    fx(h['first'], slide(swell(h['last'] - h['first'] + 0.1, 0.5), 'glass', rough=0.1), 'finger', gain=-16)
    for i in range(5):                   # a star higher each time
        fx(h['first'] + (h['last'] - h['first']) * i / 4, hit('glass', weight=0.2, size=0.95 - 0.13 * i, pull=0, tail=0.7, seed=3), 'star', gain=-8, pan=-0.4 + 0.2 * i)
    opens(b, fx)


def notify(b, h, beat, fx):
    fx(h['land'] - 0.3, air(swell(0.34, 0.75), 0.9), 'message comes', gain=-9)
    fx(h['land'], hit('wood', weight=0.2, size=0.7, pull=0, tail=0.3), 'message lands', gain=-6)
    for i, size in enumerate((0.8, 0.6)):
        fx(h['land'] + 0.06 + 0.13 * i, hit('glass', weight=0.25, size=size, pull=0, tail=0.9, seed=5), 'bell', gain=-7)
    fx(h['tap'], mechanism('key', force=0.7, size=1.0), 'tap', gain=-3)
    fx(h['tap'] + 0.05, air(swell(0.5, 0.45), 1.7), 'message opens', gain=-8)


def chat(b, h, beat, fx):
    fx(b['start'] + 0.02, drop(1.3, seed=2), 'question', gain=-5, pan=0.25)
    for i in range(3 * max(1, round((h['answer'] - h['wait']) / 0.5))):
        at = h['wait'] + 0.10 + 0.16 * i
        if at < h['answer'] - 0.1:
            fx(at, clatter('plastic', 0.18, 0.4, seed=i % 3), 'dot', gain=-16, pan=-0.25)
    fx(h['answer'], drop(1.7, seed=9), 'answer', gain=-1, pan=-0.2)
    opens(b, fx)


def stretch(b, h, beat, fx):
    fx(h['pull'], slide(swell(h['done'] - h['pull'] + 0.05, 0.6), 'rubber', rough=0.5), 'pulled', gain=-8)
    fx(h['pull'], air(swell(h['done'] - h['pull'] + 0.1, 0.7), 1.5), 'grows', gain=-7)
    fx(h['done'], boom(weight=0.35, length=0.7, tune=52), 'stands large', gain=-9)
    fx(h['done'], hit('wood', weight=0.3, size=1.0, pull=0, tail=0.3), 'stop', gain=-8)
    opens(b, fx)


def drag(b, h, beat, fx):
    fx(h['lift'], mechanism('key', force=0.5, size=0.9), 'picked up', gain=-5)
    fx(h['lift'] + 0.03, air(swell(max(0.3, h['drop'] - h['lift'] - 0.05), 0.6), 0.9), 'carried', gain=-11)
    fx(h['drop'], hit('wood', weight=0.4, size=1.0, pull=0, tail=0.35), 'dropped in', gain=-2)
    fx(h['drop'] + 0.07, drop(1.2, seed=7), 'light', gain=-8)
    opens(b, fx)


def load(b, h, beat, fx):
    for i in range(12):
        fx(b['start'] + 0.2 + (h['done'] - b['start'] - 0.35) * (i / 12) ** 0.9, clatter('plastic', 0.18, 0.45, seed=i), 'loading', gain=-17)
    fx(b['start'] + 0.2, slide(swell(h['done'] - b['start'] - 0.3, 0.8), 'glass', rough=0.1), 'bar runs', gain=-17)
    fx(h['done'], mechanism('latch', force=0.8, size=1.0), 'done')
    for i, size in enumerate((0.8, 0.55)):
        fx(h['done'] + 0.02 + 0.1 * i, hit('glass', weight=0.25, size=size, pull=0, tail=0.8, seed=4), 'tick', gain=-7)
    opens(b, fx)


def add(b, h, beat, fx):
    for i, at in enumerate(h.values()):
        fx(at, mechanism('button', force=0.7 + 0.1 * i, size=1.0, seed=i + 1), 'plus', gain=-1)
        fx(at + 0.03, hit('glass', weight=0.18, size=0.8 - 0.14 * i, pull=0, tail=0.5, seed=7), 'number climbs', gain=-10)
    opens(b, fx)


def tune(b, h, beat, fx):
    for i, at in enumerate(h.values()):
        fx(at - 0.3, slide(swell(0.32, 0.6), 'plastic', rough=0.4, seed=i + 1), 'slider', gain=-9)
        fx(at, mechanism('latch', force=0.6, size=0.8, seed=i + 1), 'slider set', gain=-1)
    fx(h['three'] + 0.05, drop(1.3, seed=12), 'word is right', gain=-7)
    opens(b, fx)


def refresh(b, h, beat, fx):
    fx(b['start'] + 0.15, slide(swell(h['let'] - b['start'] - 0.15, 0.7), 'rubber', rough=0.3), 'pulled down', gain=-13)
    fx(h['let'], mechanism('key', force=0.7, size=1.1), 'let go', gain=-3)
    turns = 3
    for i in range(turns):
        fx(h['let'] + 0.08 + (h['done'] - h['let'] - 0.1) * i / turns, air(swell(0.32, 0.5), 0.9), 'spins', gain=-11, pan=-0.2 + 0.2 * i)
    fx(h['done'], drop(1.6, seed=14), 'fresh', gain=-1)
    fx(h['done'] + 0.05, hit('glass', weight=0.2, size=0.6, pull=0, tail=0.8), 'light', gain=-9)
    opens(b, fx)


def hold(b, h, beat, fx):
    fx(h['down'], mechanism('key', force=0.5, size=1.3), 'finger down', gain=-4)
    run = h['done'] - h['down']
    for i in range(10):                  # read line by line, a little higher each time
        fx(h['down'] + 0.08 + (run - 0.12) * i / 10, hit('glass', weight=0.08, size=0.75 - 0.045 * i, pull=0, tail=0.15, seed=1), 'read', gain=-16)
    fx(h['down'], air(swell(run, 0.9), 1.3), 'charge', gain=-12)
    fx(h['done'], mechanism('lock', force=0.9, size=1.0), 'known')
    fx(h['done'] + 0.03, drop(1.4, seed=15), 'light', gain=-6)
    opens(b, fx)


def tap(b, h, beat, fx):
    for i, at in enumerate(h.values()):
        fx(at, mechanism('button', force=0.8, size=1.1, seed=i + 1), 'touch', pan=0.2 - 0.4 * i)
        fx(at + 0.01, air(swell(0.45, 0.3), 1.4), 'ring', gain=-7)
        fx(at + 0.02, drop(1.8 - 0.4 * i, seed=16 + i), 'word', gain=-8)
    opens(b, fx)


def louder(b, h, beat, fx):
    for i, at in enumerate(h.values()):  # every beat harder than the last
        fx(at, hit('wood', weight=0.35 + 0.15 * i, size=1.0 + 0.5 * i, pull=0, tail=0.4 + 0.2 * i, seed=i + 1), 'pushed' if i < 3 else 'loudest', gain=-8 + 2.5 * i)
        fx(at, boom(weight=0.3 + 0.18 * i, length=0.5 + 0.25 * i, tune=50 - 3 * i), 'low', gain=-12 + 2 * i)
    if not b['last']:
        fx(h['four'], air(swell(max(0.4, b['end'] - h['four']), 0.7), 2.4), 'word leaves', gain=-3)


def pay(b, h, beat, fx):
    fx(h['pay'] - 0.62, air(swell(0.55, 0.45), 0.9), 'card comes', gain=-9)
    for i, size in enumerate((0.62, 0.46)):
        fx(h['pay'] + 0.13 * i, hit('glass', weight=0.3, size=size, pull=0, tail=0.35, seed=2), 'paid', gain=-1)
    fx(h['pay'] + 0.02, mechanism('key', force=0.4, size=0.8), 'reader', gain=-8)
    opens(b, fx)


def plug(b, h, beat, fx):
    fx(h['in'] - 0.22, slide(swell(0.24, 0.7), 'plastic', rough=0.5), 'pins find the holes', gain=-7)
    fx(h['in'], mechanism('lock', force=0.9, size=1.1), 'plugged in', gain=1)
    fx(h['in'] + 0.02, spark(0.35, seed=2), 'spark', gain=-9)
    n = len(b['word'])
    for i in range(min(n, 10)):
        fx(h['in'] + 0.16 + 0.045 * i, hit('glass', weight=0.1, size=0.6, pull=0, tail=0.35, seed=i % 3), 'letter lights', gain=-15, pan=-0.4 + 0.8 * i / max(1, min(n, 10) - 1))
    opens(b, fx)


def magnet(b, h, beat, fx):
    n = len(b['word'])
    fx(h['pull'], air(swell(0.55, 0.75), 1.6), 'pull', gain=-2)
    order = sorted(range(n), key=lambda i: abs(i - (n - 1) / 2))
    for i in order:                      # the same times as in acts/things.js: the middle first
        at = h['pull'] + 0.24 + (0.34 * abs(i - (n - 1) / 2) / ((n - 1) / 2) if n > 1 else 0)
        fx(at, clatter('steel', 0.45, 0.6, seed=i), 'letter sticks', gain=2, pan=-0.4 + 0.8 * i / max(1, n - 1))
    opens(b, fx)


def build(b, h, beat, fx):
    first, n = h['one'], len([c for c in b['word'].rstrip('.') if c != ' '])
    every = (h['three'] - first) / max(1, n - 1)
    for i in range(n):                   # the same times as in acts/things.js: from the first beat to the third
        fx(first + every * i, hit('wood', weight=0.3, size=0.9 - 0.03 * i, pull=0, tail=0.3, seed=i + 1), 'block', gain=-4, pan=-0.4 + 0.8 * i / max(1, n - 1))
        fx(first + every * i, clatter('plastic', 0.4, 0.8, seed=i), 'block lands', gain=-9)
    fx(h['three'] + 0.25, drop(1.4, seed=18), 'light', gain=-7)
    opens(b, fx)


def send(b, h, beat, fx):
    fx(h['send'] - 0.24, crumple(swell(0.24, 0.6), 'paper'), 'plane leans back', gain=-14)
    fx(h['send'], air(swell(0.6, 0.25), 1.2), 'plane goes', gain=1, pan=0.2)
    fx(h['send'], mechanism('key', force=0.5, size=0.8), 'sent', gain=-8)
    opens(b, fx)


def pin(b, h, beat, fx):
    fx(h['land'] - 0.28, air(swell(0.28, 0.85), 0.8), 'pin falls', gain=-8)
    fx(h['land'], hit('wood', weight=0.5, size=0.9, pull=0, tail=0.4), 'pin lands')
    for i in range(3):
        fx(h['land'] + 0.06 + 0.16 * i, drop(1.6 - 0.35 * i, seed=21 + i), 'ring on the ground', gain=-8 - 3 * i)
    opens(b, fx)


def clock(b, h, beat, fx):
    first, run, n = b['start'] + 0.3, h['stop'] - b['start'] - 0.3, 22
    for i in range(n):                   # fast at first, then slower to the hour
        fx(first + run * (1 - (1 - i / n) ** 0.42), clatter('steel', 0.2, 0.4, seed=i % 5 + 1), 'hands race', gain=-16)
    fx(h['stop'], mechanism('latch', force=1.0, size=1.3), 'the hour')
    fx(h['stop'], hit('steel', weight=0.3, size=1.2, pull=0, tail=1.6), 'chime', gain=-9)
    opens(b, fx)


def flap(b, h, beat, fx):
    n = len([c for c in b['word'] if c != ' '])
    r = np.random.default_rng(5)
    for i in range(n):
        last = h['land'] - 0.09 * (n - 1 - i)   # as in acts/things.js
        k, at = 0, b['start'] + 0.1
        while at < last - 0.05:          # the tiles of each place go on turning until its own letter comes
            fx(at + 0.03 * r.random(), clatter('plastic', 0.22, 0.55, seed=(7 * i + k) % 13), 'tile', gain=-20, pan=-0.45 + 0.9 * i / max(1, n - 1))
            at, k = at + 0.11, k + 1
        fx(last, clatter('plastic', 0.55, 0.9, seed=i), 'letter stands' if i == n - 1 else 'tile stops', gain=5 if i == n - 1 else -2, pan=-0.45 + 0.9 * i / max(1, n - 1))
    opens(b, fx)


def chart(b, h, beat, fx):
    for i, name in enumerate(('one', 'two', 'three', 'top')):
        fx(h[name], hit('glass', weight=0.25, size=1.1 - 0.17 * i, pull=0, tail=0.6, seed=3), 'bar' if i < 3 else 'tallest bar', gain=-6 + i)
        fx(h[name], air(swell(0.26, 0.4), 0.7 + 0.25 * i), 'bar rises', gain=-10 + i)
    fx(h['top'] + 0.05, slide(swell(0.4, 0.6), 'glass', rough=0.2), 'arrow', gain=-12)
    opens(b, fx)


def domino(b, h, beat, fx):
    n = len([c for c in b['word'].rstrip('.') if c != ' '])
    fx(h['push'], mechanism('key', force=0.6, size=0.9), 'push', gain=-3)
    for i in range(1, n):                # each is hit by the one before it, 0.075 s apart as in the picture
        fx(h['push'] + 0.075 * i + 0.09, clatter('wood', 0.5, 0.9, seed=i), 'domino', gain=-5, pan=-0.4 + 0.8 * i / max(1, n - 1))
    fx(h['push'] + 0.075 * (n - 1) + 0.26, hit('wood', weight=0.55, size=1.3, pull=0, tail=0.5), 'the last one falls', gain=-3, pan=0.35)
    opens(b, fx)


def stamp(b, h, beat, fx):
    fx(h['hit'] - 0.24, air(swell(0.25, 0.9), 1.4), 'stamp comes down', gain=-7)
    fx(h['hit'], mechanism('stamp', force=1.0, size=1.6), 'stamp', gain=2)
    fx(h['hit'], boom(weight=0.5, length=0.8, tune=46), 'table', gain=-7)
    opens(b, fx)


def target(b, h, beat, fx):
    fx(h['hit'] - 0.16, air(swell(0.17, 0.85), 0.8), 'arrow', gain=-4, pan=-0.3)
    fx(h['hit'], hit('wood', weight=0.7, size=1.2, pull=0, tail=0.6), 'arrow hits', gain=1)
    fx(h['hit'] + 0.01, creak(swell(0.4, 0.2), size=0.4), 'shaft shakes', gain=-15)
    opens(b, fx)


def hang(b, h, beat, fx):
    fx(b['start'] + 0.05, clatter('wood', 0.35, 1.0, seed=2), 'sign on its string', gain=-11)
    fx(h['turn'], cloth(swell(0.5, 0.35), 0.4), 'sign swings round', gain=-5)
    fx(h['turn'], air(swell(0.45, 0.4), 1.2), 'air', gain=-7)
    fx(h['turn'] + 0.42, clatter('wood', 0.6, 1.2, seed=5), 'sign knocks', gain=-5)
    opens(b, fx)


def scan(b, h, beat, fx):
    run = h['done'] - h['go']
    fx(h['go'], slide(swell(run, 0.5), 'glass', rough=0.05), 'light passes', gain=-13)
    for i in range(14):
        fx(h['go'] + run * (i + 0.5) / 14, hit('glass', weight=0.07, size=0.35 + 0.02 * (i % 4), pull=0, tail=0.12, seed=i % 4), 'read', gain=-17)
    for i in range(2):
        fx(h['done'] + 0.09 * i, hit('glass', weight=0.3, size=0.5, pull=0, tail=0.4, seed=2), 'read through', gain=-3)
    opens(b, fx)


def flip(b, h, beat, fx):
    fx(h['turn'], air(swell(0.75, 0.45), 2.3), 'card turns', gain=0)
    fx(h['turn'] + 0.05, crumple(swell(0.45, 0.5), 'card'), 'card bends', gain=-14)
    fx(h['turn'] + 0.72, hit('wood', weight=0.35, size=1.4, pull=0, tail=0.35), 'other side', gain=-6)
    opens(b, fx)


def peel(b, h, beat, fx):
    fx(h['lift'], crumple(swell(0.55, 0.4), 'foil'), 'corner', gain=-13)
    fx(h['lift'], air(swell(0.35, 0.4), 0.7), 'corner lifts', gain=-10)
    fx(h['pull'], crumple(swell(0.55, 0.4), 'paper'), 'sheet', gain=-6)
    fx(h['pull'], air(swell(0.6, 0.45), 2.3), 'sheet pulled off', gain=0)


def shatter_(b, h, beat, fx):
    for i, name in enumerate(('one', 'two')):
        fx(h[name], hit('glass', weight=0.5 + 0.2 * i, size=1.4, pull=0, tail=0.4, seed=i + 1), 'knock', gain=-3)
        for k in range(4 + 3 * i):
            fx(h[name] + 0.02 + 0.03 * k, clatter('glass', 0.3, 0.4, seed=k + 9 * i), 'crack', gain=-14, pan=-0.5 + 0.25 * (k % 5))
    fx(h['go'], shatter('glass', 1.0, 1.8, seed=3), 'glass breaks', gain=1)
    fx(h['go'], boom(weight=0.6, length=1.2, tune=42), 'blow', gain=-6)


def wipe(b, h, beat, fx):
    for i in range(5):                   # five strokes of a hand on a cold pane, 1.15 s together
        fx(h['wipe'] + 0.23 * i, slide(swell(0.25, 0.5), 'glass', rough=0.55, seed=i + 1), 'hand wipes', gain=-5 - i, pan=0.25 if i % 2 == 0 else -0.25)
    fx(h['wipe'] + 1.2, drop(1.0, seed=26), 'a drop runs', gain=-11)
    opens(b, fx)


def spotlight(b, h, beat, fx):
    fx(b['start'] + 0.02, mechanism('toggle', force=0.6, size=1.0), 'lamp on', gain=-7)
    fx(b['start'] + 0.15, motor(swell(max(0.4, h['on'] - b['start'] - 0.3), 0.5), 'electric'), 'lamp turns', gain=-24)
    fx(h['on'], mechanism('toggle', force=1.0, size=1.6), 'light on', gain=1)
    fx(h['on'], boom(weight=0.4, length=1.0, tune=45), 'hall', gain=-9)
    opens(b, fx)


def strike(b, h, beat, fx):
    fx(h['out'], slide(swell(0.26, 0.5), 'wood', rough=0.75), 'crossed out', gain=-5)
    fx(h['out'] + 0.14, slide(swell(0.2, 0.5), 'wood', rough=0.7, seed=3), 'second line', gain=-7)
    fx(h['in'], air(swell(0.35, 0.35), 1.0), 'right word', gain=-7)
    fx(h['in'] + 0.05, drop(1.5, seed=28), 'it stands', gain=-7)
    opens(b, fx)


def mark(b, h, beat, fx):
    fx(h['mark'] - 0.14, clatter('plastic', 0.4, 0.6, seed=4), 'cap', gain=-10)
    fx(h['mark'], slide(swell(0.5, 0.45), 'plastic', rough=0.7), 'marker', gain=-4)
    opens(b, fx)


def zip_(b, h, beat, fx):
    fx(h['pull'] - 0.12, clatter('steel', 0.35, 0.5, seed=3), 'slider', gain=-9)
    run, n = 0.72, 46
    fx(h['pull'], slide(swell(run, 0.6), 'steel', rough=0.8), 'zip runs', gain=-5)
    for i in range(n):                   # teeth, faster and faster
        fx(h['pull'] + run * (i / n) ** 0.62, clatter('steel', 0.22, 0.3, seed=i % 9), 'tooth', gain=-12)
    fx(h['pull'] + 0.1, cloth(swell(max(0.5, b['end'] - h['pull'] - 0.1), 0.6), 0.7), 'cloth falls open', gain=-8)


def blow(b, h, beat, fx):
    fx(h['blow'], air(swell(0.9, 0.3), 1.5), 'breath', gain=1)
    fx(h['blow'], wind(swell(1.0, 0.35), howl=0.15), 'wind', gain=-8)
    for i in range(18):
        fx(h['blow'] + 0.1 + 0.045 * i, clatter('stone', 0.12, 0.25, seed=i), 'dust', gain=-20, pan=-0.6 + 1.2 * i / 17)
    opens(b, fx)


def tear_(b, h, beat, fx):
    fx(h['tear'], tear(0.32, seed=1), 'paper gives', gain=2, pan=-0.2)
    if not b['last']:
        fx(b['end'] - 0.42, tear(0.42, seed=4), 'torn through', gain=0, pan=0.2)
        fx(b['end'] - 0.42, air(swell(0.5, 0.6), 2.0), 'halves fly', gain=-5)


def scene(b, h, beat, fx):
    if b['word']:
        fx(b['start'], air(swell(0.45, 0.35), 1.0), 'line', gain=-12)


def say(b, h, beat, fx):
    fx(b['start'], air(swell(0.45, 0.35), 1.0), 'line', gain=-10)


def sign(b, h, beat, fx):
    n = max(1, len(b['word'].replace('\n', '')) or 7)
    for i in range(n):
        fx(b['start'] + 0.06 + 0.075 * i, hit('glass', weight=0.12, size=0.5, pull=0, tail=0.5, seed=i), 'letter grows', gain=-15, pan=-0.35 + 0.7 * i / n)
    fx(h['pour'], pour(swell(1.2, 0.3), vessel=0.2, fill=(0.05, 0.9)), 'colour pours', gain=-2)
    fx(h['pour'], boom(weight=0.7, length=1.8, tune=40), 'colour lands', gain=-6)


# ------------------------------------------------------------ things from a home and a table: acts/home.js
def ping(fx, at, label, size=0.5, gain=-6, tail=0.8, pan=0.0):
    """A small clear note where something is finished."""
    fx(at, hit('glass', weight=0.25, size=size, pull=0, tail=tail, seed=2), label, gain=gain, pan=pan)


def envelope(b, h, beat, fx):
    fx(b['start'] + 0.04, clatter('wood', 0.2, 0.5, seed=2), 'envelope', gain=-14)
    fx(h['open'], cloth(swell(0.34, 0.5), 0.2), 'flap opens', gain=-5)
    fx(h['out'] - 0.08, slide(swell(0.42, 0.5), 'wood', rough=0.75), 'letter comes out', gain=-10)
    fx(h['out'], air(swell(0.4, 0.4), 0.9), 'paper', gain=-7)
    ping(fx, h['out'] + 0.3, 'read', gain=-12)
    opens(b, fx)


def gift(b, h, beat, fx):
    for i in range(6):
        fx(h['open'] - 0.5 + 0.075 * i, clatter('wood', 0.25 + 0.04 * i, 0.8, seed=i + 1), 'box shakes', gain=-9, pan=0.15 * (-1) ** i)
    fx(h['open'], drop(0.7, seed=4), 'lid pops', gain=1)
    fx(h['open'], air(swell(0.7, 0.2), 1.7), 'lid flies', gain=-3)
    for i in range(12):
        fx(h['open'] + 0.12 + 0.07 * i, clatter('plastic', 0.12, 0.25, seed=i % 6), 'confetti', gain=-19, pan=-0.6 + 0.1 * i)
    opens(b, fx)


def doors(b, h, beat, fx):
    fx(h['open'] - 0.05, mechanism('latch', force=0.8, size=1.6), 'latch', gain=-2)
    fx(h['open'] + 0.03, creak(swell(0.6, 0.45), 0.55, seed=4), 'doors swing', gain=-12)
    fx(h['open'], air(swell(0.7, 0.5), 1.8), 'air from the hall', gain=-6)
    fx(h['open'] + 0.68, clatter('wood', 0.5, 1.8, seed=3), 'doors stop', gain=-10)
    opens(b, fx)


def bulb(b, h, beat, fx):
    fx(b['start'] + 0.06, clatter('glass', 0.2, 0.8, seed=2), 'bulb', gain=-15)
    fx(h['on'], mechanism('toggle', force=0.9, size=1.0), 'light on', gain=0)
    fx(h['on'], spark(0.14, seed=3), 'filament', gain=-9)
    ping(fx, h['on'] + 0.1, 'an idea', size=0.4, gain=-5, tail=1.4)
    opens(b, fx)


def candle(b, h, beat, fx):
    fx(b['start'] + 0.2, fire(max(0.6, h['blow'] - b['start'] - 0.1), size=0.12, seed=2), 'flame', gain=-17)
    fx(h['blow'] - 0.06, air(swell(0.42, 0.35), 1.2), 'breath', gain=1)
    fx(h['blow'] + 0.24, air(swell(0.6, 0.15), 0.3), 'wick', gain=-13)
    opens(b, fx)


def cup(b, h, beat, fx):
    fx(b['start'] + 0.05, clatter('glass', 0.35, 1.0, seed=6), 'cup on its saucer', gain=-10)
    fx(h['pour'], pour(swell(h['full'] - h['pour'], 0.5), vessel=0.09, fill=(0.05, 0.85)), 'coffee runs in', gain=0)
    fx(h['full'], drop(0.6, seed=8), 'last drop', gain=-5)
    fx(h['full'] + 0.1, air(swell(0.8, 0.4), 0.4), 'steam', gain=-13)
    opens(b, fx)


def cloche(b, h, beat, fx):
    fx(h['lift'], hit('steel', weight=0.3, size=1.6, pull=0, tail=1.6, seed=3), 'dome rings', gain=-5)
    fx(h['lift'], air(swell(0.5, 0.4), 1.4), 'dome lifts', gain=-5)
    for i in range(3):
        ping(fx, h['lift'] + 0.2 + 0.09 * i, 'served', size=0.5 - 0.07 * i, gain=-10, pan=-0.3 + 0.3 * i)
    opens(b, fx)


def toast(b, h, beat, fx):
    fx(h['clink'] - 0.22, air(swell(0.22, 0.7), 0.7), 'glasses rise', gain=-10)
    fx(h['clink'], hit('glass', weight=0.35, size=0.8, pull=0, tail=1.8, seed=4), 'clink', gain=0, pan=-0.1)
    fx(h['clink'] + 0.012, hit('glass', weight=0.3, size=0.72, pull=0, tail=1.6, seed=6), 'clink', gain=-3, pan=0.1)
    for i in range(10):
        fx(h['clink'] + 0.1 + 0.08 * i, drop(0.35, seed=40 + i), 'bubble', gain=-19, pan=-0.3 + 0.06 * i)
    opens(b, fx)


def umbrella(b, h, beat, fx):
    fx(b['start'], rain(b['end'] - b['start'], on='street', density=0.45), 'rain', gain=-15)
    fx(h['open'] - 0.05, mechanism('latch', force=0.7, size=0.9), 'catch', gain=-6)
    fx(h['open'], cloth(swell(0.26, 0.4), 0.9), 'umbrella opens', gain=2)
    for i in range(16):
        fx(h['open'] + 0.3 + 0.11 * i, drop(0.5 + 0.1 * (i % 4), seed=50 + i), 'drops on the cloth', gain=-17, pan=-0.5 + (i * 7 % 11) / 11)
    opens(b, fx)


def hourglass(b, h, beat, fx):
    fx(h['turn'] - 0.1, air(swell(0.45, 0.4), 1.2), 'turned over', gain=-4)
    fx(h['turn'] + 0.32, clatter('wood', 0.55, 1.1, seed=3), 'stands', gain=-4)
    n = int(max(0.4, b['end'] - h['turn'] - 0.4) / 0.045)
    for i in range(n):
        fx(h['turn'] + 0.4 + 0.045 * i, clatter('stone', 0.07, 0.15, seed=i % 9), 'sand', gain=-20)
    opens(b, fx)


def calendar(b, h, beat, fx):
    for i, name in enumerate(('one', 'two')):
        fx(h[name] - 0.03, tear(0.2, seed=2 + i), 'page torn off', gain=0, pan=0.2 * (-1) ** i)
        fx(h[name] + 0.1, air(swell(0.35, 0.3), 0.8), 'page falls', gain=-10)
    ping(fx, h['two'] + 0.12, 'the date', gain=-6)
    opens(b, fx)


def ribbon(b, h, beat, fx):
    fx(h['cut'] - 0.3, slide(swell(0.14, 0.6), 'steel', rough=0.4), 'blades open', gain=-9)
    fx(h['cut'] - 0.03, slide(swell(0.09, 0.8), 'steel', rough=0.6, seed=4), 'blades close', gain=-3)
    fx(h['cut'], mechanism('latch', force=1.0, size=0.7), 'cut', gain=1)
    fx(h['cut'] + 0.03, cloth(swell(0.6, 0.35), 0.5), 'ribbon falls', gain=-6)
    opens(b, fx)


def bin_(b, h, beat, fx):
    fx(h['crush'], crumple(swell(0.34, 0.5), 'paper', seed=3), 'word crumpled', gain=1)
    fx(h['crush'] + 0.02, creak(swell(0.22, 0.5), 0.5, seed=2), 'lid', gain=-15)
    fx(h['crush'] + 0.4, air(swell(max(0.2, h['land'] - h['crush'] - 0.4), 0.6), 0.6), 'throw', gain=-10)
    fx(h['land'], clatter('plastic', 0.5, 1.4, seed=4), 'in the bin', gain=-2)
    fx(h['land'] + 0.14, clatter('steel', 0.6, 1.2, seed=6), 'lid falls shut', gain=-3)
    opens(b, fx)


# ------------------------------------------------------------ things that work and move: acts/work.js
def battery(b, h, beat, fx):
    for i, name in enumerate(('one', 'two', 'three', 'four')):
        fx(h[name], mechanism('button', force=0.6, size=1.0 - 0.1 * i), 'cell', gain=-3)
        ping(fx, h[name], 'charged', size=0.8 - 0.12 * i, gain=-9 + i, tail=0.4 + 0.25 * i)
    opens(b, fx)


def gauge(b, h, beat, fx):
    fx(h['max'] - 0.55, motor(swell(0.75, 0.75), 'electric', top=1.4), 'runs up', gain=-7)
    fx(h['max'], clatter('steel', 0.6, 0.6, seed=2), 'end of the dial', gain=-2)
    for i in range(7):
        fx(h['max'] + 0.05 + 0.05 * i, clatter('steel', 0.2, 0.3, seed=i), 'needle trembles', gain=-15 - i)
    opens(b, fx)


def scales(b, h, beat, fx):
    fx(h['one'], hit('wood', weight=0.4, size=0.9, pull=0, tail=0.4, seed=2), 'first weight', gain=-4, pan=0.4)
    fx(h['one'] + 0.03, creak(swell(0.5, 0.3), 0.6), 'beam', gain=-13, pan=0.2)
    fx(h['two'], hit('wood', weight=0.8, size=1.6, pull=0, tail=0.6, seed=4), 'heavier weight', gain=1, pan=-0.4)
    fx(h['two'] + 0.03, creak(swell(0.7, 0.3), 0.8, seed=3), 'beam tips', gain=-10, pan=-0.2)
    opens(b, fx)


def rocket(b, h, beat, fx):
    fx(h['go'] - 0.5, wind(swell(0.6, 0.85), howl=0.05), 'engine starts', gain=-6)
    fx(h['go'], boom(weight=0.7, length=1.8, tune=42), 'lift-off', gain=-2)
    fx(h['go'], air(swell(1.2, 0.25), 2.6), 'rocket goes up', gain=1)
    opens(b, fx)


def balloon(b, h, beat, fx):
    fx(b['start'] + 0.02, air(swell(0.35, 0.6), 0.6), 'balloon fills', gain=-7)
    fx(h['lift'] - 0.02, clatter('plastic', 0.25, 0.5, seed=3), 'string goes tight', gain=-8)
    fx(h['lift'], air(swell(1.0, 0.35), 1.6), 'up it goes', gain=-7)
    opens(b, fx)


def puzzle(b, h, beat, fx):
    fx(h['fit'] - 0.2, slide(swell(0.2, 0.7), 'wood', rough=0.4), 'pieces slide', gain=-9)
    fx(h['fit'], clatter('wood', 0.9, 0.8, seed=4), 'fits', gain=2)
    ping(fx, h['fit'] + 0.03, 'whole', gain=-6)
    opens(b, fx)


def steps(b, h, beat, fx):
    for i, name in enumerate(('one', 'two', 'three', 'four')):
        fx(h[name], hit('wood', weight=0.35, size=1.3 - 0.2 * i, pull=0, tail=0.3, seed=2 + i), 'step', gain=-2 + (i == 3), pan=-0.35 + 0.23 * i)
    for k in (0.35, 0.70):
        fx(h['four'] + k, hit('wood', weight=0.2, size=0.7, pull=0, tail=0.2, seed=5), 'bounce', gain=-10, pan=0.35)
    ping(fx, h['four'], 'at the top', gain=-6, pan=0.3)
    opens(b, fx)


def coin(b, h, beat, fx):
    fx(b['start'] + 0.1, hit('steel', weight=0.12, size=0.35, pull=0, tail=0.8, seed=5), 'coin spins', gain=-9)
    fx(h['drop'] - 0.02, clatter('stone', 0.5, 0.5, seed=3), 'slot of the pig', gain=-3)
    fx(h['drop'] + 0.12, clatter('steel', 0.7, 0.6, seed=7), 'coin lands', gain=-1)
    fx(h['drop'] + 0.2, clatter('steel', 0.4, 0.5, seed=9), 'coins move', gain=-8)
    ping(fx, h['drop'] + 0.14, 'saved', gain=-7)
    opens(b, fx)


def lift(b, h, beat, fx):
    fx(h['take'], hit('steel', weight=0.8, size=2.0, pull=0, tail=0.8, seed=3), 'weight taken', gain=-1)
    for i in range(5):
        fx(h['take'] + 0.12 + 0.13 * i, clatter('steel', 0.2, 1.2, seed=i), 'plates shake', gain=-14)
    fx(h['up'] - 0.2, air(swell(0.45, 0.6), 1.6), 'push', gain=-2)
    fx(h['up'], hit('steel', weight=0.5, size=1.6, pull=0, tail=1.2, seed=5), 'up', gain=-4)
    opens(b, fx)


def sprout(b, h, beat, fx):
    fx(h['grow'], crumple(swell(0.25, 0.4), 'paper', seed=5), 'ground gives', gain=-10)
    fx(h['grow'] + 0.05, creak(swell(0.8, 0.4), 0.35, seed=4), 'stem grows', gain=-17)
    for i, at in enumerate((0.38, 0.49, 0.70, 0.90, 0.92)):
        fx(h['grow'] + at, drop(0.7 + 0.1 * i, seed=20 + i), 'leaf opens', gain=-7, pan=0.25 * (-1) ** i)
    opens(b, fx)


def sunrise(b, h, beat, fx):
    fx(h['rise'], air(swell(1.1, 0.5), 2.2, tone=0.3), 'the sun comes up', gain=-5)
    for i in range(9):
        fx(h['rise'] + 0.35 + 0.05 * i, hit('glass', weight=0.12, size=0.62 - 0.03 * i, pull=0, tail=1.2, seed=i % 4), 'ray', gain=-13, pan=-0.5 + 0.125 * i)
    opens(b, fx)


def gears(b, h, beat, fx):
    fx(h['mesh'], clatter('steel', 0.8, 1.2, seed=3), 'teeth meet', gain=-1)
    at, i = h['mesh'] + 0.12, 0
    while at < b['end'] - 0.1:
        fx(at, clatter('steel', 0.28, 0.6, seed=i % 5), 'tooth', gain=-12)
        at, i = at + max(0.11, 0.2 - 0.02 * i), i + 1
    fx(h['mesh'], motor(swell(max(0.4, b['end'] - h['mesh']), 0.4), 'electric'), 'it runs', gain=-20)
    opens(b, fx)


def traffic(b, h, beat, fx):
    for i, name in enumerate(('red', 'amber', 'go')):
        fx(h[name], mechanism('toggle', force=0.8, size=1.4), 'light', gain=-2)
        ping(fx, h[name], 'signal', size=(0.9, 0.9, 0.55)[i], gain=-7 + 2 * (i == 2), tail=0.5 + 0.6 * (i == 2))
    opens(b, fx)


# ------------------------------------------------------------ people: acts/people.js
def signature(b, h, beat, fx):
    fx(h['sign'] - 0.02, clatter('plastic', 0.25, 0.3, seed=2), 'pen touches', gain=-9)
    run = h['done'] - h['sign']
    for i in range(5):                   # one stroke a loop
        fx(h['sign'] + run * i / 5, slide(swell(run / 5, 0.45), 'wood', rough=0.8, seed=i + 1), 'pen writes', gain=-8, pan=-0.3 + 0.15 * i)
    fx(h['done'] + 0.1, air(swell(0.35, 0.4), 0.8), 'pen lifts', gain=-11)
    opens(b, fx)


def sing(b, h, beat, fx):
    n = len(b['list'])
    for i, name in enumerate(('one', 'two', 'three', 'four')[:n]):
        fx(h[name], drop(1.3 - 0.15 * i, seed=10 + i), 'ball', gain=-2, pan=-0.4 + 0.8 * i / max(1, n - 1))
        ping(fx, h[name], 'sung', size=0.8 - 0.1 * i, gain=-8, tail=0.7, pan=-0.4 + 0.8 * i / max(1, n - 1))
    opens(b, fx)


def paint(b, h, beat, fx):
    fx(h['roll'] - 0.04, drop(1.6, seed=6), 'wet roller', gain=-6, pan=-0.4)
    fx(h['roll'], slide(swell(0.75, 0.5), 'wood', rough=0.55), 'roller runs', gain=-7)
    fx(h['roll'], cloth(swell(0.75, 0.5), 0.6), 'paint goes on', gain=-8)
    for i in range(3):
        fx(h['roll'] + 0.9 + 0.17 * i, drop(0.6, seed=14 + i), 'drip', gain=-12, pan=-0.4 + 0.4 * i)
    opens(b, fx)


def route(b, h, beat, fx):
    run = h['there'] - h['go']
    fx(h['go'], motor(swell(run, 0.5), 'electric'), 'on its way', gain=-17)
    for i in range(12):
        fx(h['go'] + run * (0.5 - np.cos(np.pi * (i + 0.5) / 12) / 2), clatter('wood', 0.14, 0.4, seed=i % 4), 'way lights up', gain=-14, pan=-0.5 + i / 11)
    fx(h['there'], drop(1.6, seed=7), 'arrives', gain=0, pan=0.4)
    ping(fx, h['there'] + 0.03, 'here', gain=-6, pan=0.4)
    opens(b, fx)


def call(b, h, beat, fx):
    at = b['start'] + 0.1
    while at < h['answer'] - 0.25:       # the same bursts in which the button shakes: 0.55 of every 0.9 s
        if (at - b['start']) % 0.9 < 0.5:
            fx(at, hit('glass', weight=0.2, size=0.5 + 0.12 * (round(at * 14) % 2), pull=0, tail=0.12, seed=2), 'phone rings', gain=-6)
        at += 1 / 14
    fx(h['answer'], mechanism('button', force=0.8, size=1.0), 'answered', gain=1)
    ping(fx, h['answer'] + 0.06, 'line opens', size=0.7, gain=-7)
    opens(b, fx)


def voice(b, h, beat, fx):
    fx(h['say'] - 0.05, mechanism('toggle', force=0.6, size=0.8), 'microphone on', gain=-5)
    n = max(1, len(b['word']))
    for i in range(n):                   # soft keys instead of a made-up voice
        fx(h['say'] + (h['said'] - h['say']) * (i + 0.5) / n, clatter('plastic', 0.2, 0.35, seed=i % 6), 'letter', gain=-10, pan=-0.35 + 0.7 * i / n)
    ping(fx, h['said'] + 0.05, 'heard', gain=-7)
    opens(b, fx)


def polaroid(b, h, beat, fx):
    fx(h['shot'], mechanism('button', force=1.0, size=1.2), 'shutter', gain=2)
    fx(h['shot'] + 0.05, clatter('steel', 0.4, 0.5, seed=5), 'mirror', gain=-7)
    fx(h['shot'] + 0.16, motor(swell(0.8, 0.5), 'electric', top=1.2), 'picture comes out', gain=-7)
    fx(h['shot'] + 0.95, clatter('plastic', 0.3, 0.7, seed=2), 'picture swings', gain=-9)
    opens(b, fx)


def poll(b, h, beat, fx):
    fx(h['vote'], drop(1.0, seed=5), 'vote', gain=1)
    fx(h['vote'] + 0.08, slide(swell(0.85, 0.3), 'glass', rough=0.15), 'bars fill', gain=-9)
    for i in range(14):
        fx(h['vote'] + 0.1 + 0.85 * (i / 14) ** 1.7, clatter('plastic', 0.16, 0.3, seed=i % 5), 'percent', gain=-14)
    opens(b, fx)


def follow(b, h, beat, fx):
    fx(h['tap'] - 0.03, mechanism('button', force=0.8, size=1.1), 'button', gain=1)
    for i in range(2):
        ping(fx, h['tap'] + 0.06 + 0.09 * i, 'followed', size=0.62 - 0.14 * i, gain=-6, pan=0.15)
    opens(b, fx)


def mute(b, h, beat, fx):
    fx(b['start'] + 0.05, wind(swell(max(0.4, h['mute'] - b['start'] - 0.05), 0.85), howl=0.0), 'noise', gain=-9)
    for i in range(int((h['mute'] - b['start']) / 0.13)):
        fx(b['start'] + 0.1 + 0.13 * i, clatter(('wood', 'steel', 'plastic')[i % 3], 0.4, 1.0, seed=i), 'clamour', gain=-13, pan=-0.5 + (i * 5 % 9) / 9)
    fx(h['mute'], mechanism('toggle', force=1.0, size=1.2), 'off', gain=0)
    opens(b, fx, gain=-13)


def fireworks(b, h, beat, fx):
    for i, name in enumerate(('one', 'two', 'three')):
        pan = (-0.4, 0.4, 0.0)[i]
        fx(h[name] - 0.42, air(swell(0.42, 0.7), 0.35, tone=0.6), 'rocket whistles', gain=-10, pan=pan)
        fx(h[name], boom(weight=0.5 + 0.12 * i, length=1.2, tune=52 - 5 * i), 'burst', gain=-2, pan=pan)
        for k in range(12):
            fx(h[name] + 0.16 + 0.055 * k, clatter('stone', 0.25, 0.25, seed=k), 'crackle', gain=-15 - 0.4 * k, pan=pan + 0.03 * (k - 6))
    opens(b, fx)


def mend(b, h, beat, fx):
    fx(b['start'] + 0.15, creak(swell(0.25, 0.4), 0.3, seed=2), 'crack', gain=-12)
    fx(h['stick'] - 0.22, air(swell(0.22, 0.7), 0.7), 'plaster comes', gain=-9)
    fx(h['stick'], cloth(swell(0.12, 0.3), 0.8), 'plaster sticks', gain=2)
    for i in range(3):                   # the beats of the heart in acts/people.js
        at = h['stick'] + 0.27 + 0.698 * i
        if at < b['end'] - 0.45:
            fx(at, boom(weight=0.35, length=0.3, tune=58), 'heart', gain=-3 - 2 * i)
    opens(b, fx)


def glasses(b, h, beat, fx):
    fx(h['on'] - 0.12, air(swell(0.2, 0.5), 0.6), 'spectacles come', gain=-9)
    fx(h['on'], clatter('plastic', 0.6, 0.7, seed=4), 'spectacles on', gain=0)
    ping(fx, h['on'] + 0.08, 'sharp', size=0.42, gain=-5, tail=1.2)
    opens(b, fx)


# A name ends in _ where the plain word is taken by a tool.
EFFECTS = {f.__name__.rstrip('_'): f for f in (
    press, switch, zoom, join, turn, pick, cut, multiply, level, compare, type, count, check, countdown, pop, swipe, unlock, scene, say, sign,
    slide_, focus, record, play, like, rate, notify, chat, stretch, drag, load, add, tune, refresh,
    hold, tap, louder, pay, plug, magnet, build, send, pin, clock, flap, chart, domino, stamp,
    target, hang, scan, flip, peel, shatter_, wipe, spotlight, strike, mark, zip_, blow, tear_,
    envelope, gift, doors, bulb, candle, cup, cloche, toast, umbrella, hourglass, calendar, ribbon, bin_,
    battery, gauge, scales, rocket, balloon, puzzle, steps, coin, lift, sprout, sunrise, gears, traffic,
    signature, sing, paint, route, call, voice, polaroid, poll, follow, mute, fireworks, mend, glasses)}


def compose(film, rows, music=True):
    beat, seconds = 60 / film['bpm'], rows[-1]['end']
    root, mode = film['key'].split()
    if mode not in SCALES:
        raise SystemExit(f'key {film["key"]!r}: write a note and one of {", ".join(SCALES)}')
    base, scale = midi(root + '3'), SCALES[mode]
    tone = lambda degree, octave=0: base + scale[(degree - 1) % 7] + 12 * ((degree - 1) // 7 + octave)
    score = Score(seconds=seconds, bpm=film['bpm'], key=film['key'], space='room')
    for i, r in enumerate(rows):
        r['last'] = i == len(rows) - 1

    if music:
        drum = score.part('kick', kick(tune=48, length=0.32, click=0.25), level=-4, room=0.02)
        snap = score.part('clap', clap(), level=-10, room=0.2)
        hats = score.part('hats', 'hat', level=-15, pan=0.25, room=0.08, low=3000)
        low = score.part('bass', bass(growl=0.4, decay=0.35, sustain=0.35), level=-7, room=0.02, high=2400)
        pad = score.part('pad', analog(cutoff=1300, sweep=0.3, attack=0.05, release=0.5), level=-13, room=0.3, low=130)
        bell = score.part('bell', fm(ratio=2.0, index=0.9, decay=1.4), level=-9, room=0.35)
        pad.duck('kick', 7)
        low.duck('kick', 5)
        for i, r in enumerate(rows):
            grade = 1 if r['last'] else CHORDS[i % len(CHORDS)]
            if grade == 1 and i and rows[i - 1].get('grade') == 1:
                grade = 4
            r['grade'] = grade
            finale = r['act'] == 'sign'
            on = r['hit']['pour'] if finale else r['start']                  # the beat waits until the colour lands
            before = rows[i + 1]['act'] == 'sign' if not r['last'] else False  # and leaves a beat before the name
            stop = min(r['end'], seconds - HOLD) if r['last'] else r['end'] - beat * before
            chord = [tone(grade + d) for d in (0, 2, 4)]
            for note in chord + [tone(grade, 1)]:
                pad.hit(on, 0.55, note=note, length=(r['end'] - on) * 0.96)
            for k in range(round((r['end'] - on) / beat)):
                at = on + k * beat
                if at > stop - 0.01:
                    break
                drum.hit(at, 0.9 if k == 0 else 0.75)
                if k % 2:
                    snap.hit(at, 0.7)
                if i or k > 1:
                    hats.hit(at + beat / 2, 0.6)
                    hats.hit(at + beat * 0.75, 0.25)
                for part, force in ((0, 0.8), (0.5, 0.6), (0.75, 0.45)):
                    low.hit(at + beat * part, force, note=tone(grade, -1), length=beat * 0.24)
            for name, at in r['hit'].items():
                if name in ('grow', 'rise', 'glide', 'turn', 'half', 'push', 'grab', 'lift', 'wait', 'let', 'wipe', 'blow', 'tear', 'mute', 'crush', 'pour', 'roll', 'sign', 'say') or finale:
                    continue
                bell.hit(at, 0.65, note=tone(grade + 4, 1), length=beat)
                bell.hit(at + 0.06, 0.5, note=tone(grade + 7, 1), length=beat)
            if finale:
                for k, degree in enumerate((1, 5, 8, 10)):
                    bell.hit(on + k * beat / 2, 0.7, note=tone(degree, 1), length=beat * (1 if k < 3 else 4))

    effects = score.part('effects', level=-8, room=0.12)

    def put(at, audio, label, gain=0.0, pan=0.0):
        effects.sound(at, audio, gain=gain, label=label, pan=pan)
    for r in rows:
        EFFECTS[r['act']](r, r['hit'], beat, put)
        if r['act'] == 'sign':
            effects.sound(r['hit']['pour'], riser(min(1.4, r['hit']['pour'] - r['start']), 300, 7000), gain=-12, label='breath in', align='end')
            score.silence(r['hit']['pour'] - 0.10, r['hit']['pour'])
    contact = {'press': ('down', 'key down'), 'switch': ('snap', 'switch'), 'zoom': ('fill', 'lens opens'), 'join': ('meet', 'drops meet'), 'turn': ('turn', 'world turns'),
               'pick': ('land', 'choice'), 'cut': ('cut', 'blade'), 'multiply': ('one', 'drop splits'), 'level': ('rise', 'glass fills'), 'compare': ('over', 'bar goes over'), 'type': ('send', 'sent'), 'count': ('land', 'number'),
               'check': ('one', 'tick'), 'countdown': ('go', 'ring opens'), 'pop': ('pop', 'bubble bursts'), 'swipe': ('push', 'card flies'), 'unlock': ('open', 'lock opens'), 'sign': ('pour', 'colour lands'),
               'slide': ('go', 'end of the track'), 'focus': ('snap', 'shutter'), 'record': ('rec', 'record'), 'play': ('play', 'play'), 'like': ('one', 'tap'), 'rate': ('first', 'star'),
               'notify': ('land', 'message lands'), 'chat': ('answer', 'answer'), 'stretch': ('done', 'stop'), 'drag': ('drop', 'dropped in'), 'load': ('done', 'done'), 'add': ('one', 'plus'), 'tune': ('one', 'slider set'),
               'refresh': ('done', 'fresh'), 'hold': ('done', 'known'), 'tap': ('one', 'touch'), 'louder': ('four', 'loudest'), 'pay': ('pay', 'paid'), 'plug': ('in', 'plugged in'), 'magnet': ('pull', 'pull'), 'build': ('one', 'block'),
               'send': ('send', 'plane goes'), 'pin': ('land', 'pin lands'), 'clock': ('stop', 'the hour'), 'flap': ('land', 'letter stands'), 'chart': ('top', 'tallest bar'), 'domino': ('push', 'push'), 'stamp': ('hit', 'stamp'),
               'target': ('hit', 'arrow hits'), 'hang': ('turn', 'sign swings round'), 'scan': ('done', 'read through'), 'flip': ('turn', 'card turns'), 'peel': ('pull', 'sheet pulled off'), 'shatter': ('go', 'glass breaks'),
               'wipe': ('wipe', 'hand wipes'), 'spotlight': ('on', 'light on'), 'strike': ('out', 'crossed out'), 'mark': ('mark', 'marker'), 'zip': ('pull', 'zip runs'), 'blow': ('blow', 'breath'), 'tear': ('tear', 'paper gives'),
               'envelope': ('open', 'flap opens'), 'gift': ('open', 'lid pops'), 'doors': ('open', 'latch'), 'bulb': ('on', 'light on'), 'candle': ('blow', 'breath'), 'cup': ('pour', 'coffee runs in'), 'cloche': ('lift', 'dome rings'),
               'toast': ('clink', 'clink'), 'umbrella': ('open', 'umbrella opens'), 'hourglass': ('turn', 'turned over'), 'calendar': ('two', 'page torn off'), 'ribbon': ('cut', 'cut'), 'bin': ('land', 'in the bin'),
               'battery': ('four', 'cell'), 'gauge': ('max', 'end of the dial'), 'scales': ('two', 'heavier weight'), 'rocket': ('go', 'lift-off'), 'balloon': ('lift', 'string goes tight'), 'puzzle': ('fit', 'fits'), 'steps': ('four', 'step'),
               'coin': ('drop', 'slot'), 'lift': ('take', 'weight taken'), 'sprout': ('grow', 'ground gives'), 'sunrise': ('rise', 'the sun comes up'), 'gears': ('mesh', 'teeth meet'), 'traffic': ('go', 'light'),
               'signature': ('sign', 'pen touches'), 'sing': ('one', 'ball'), 'paint': ('roll', 'roller runs'), 'route': ('there', 'arrives'), 'call': ('answer', 'answered'), 'voice': ('say', 'microphone on'), 'polaroid': ('shot', 'shutter'),
               'poll': ('vote', 'vote'), 'follow': ('tap', 'button'), 'mute': ('mute', 'off'), 'fireworks': ('three', 'burst'), 'mend': ('stick', 'plaster sticks'), 'glasses': ('on', 'spectacles on')}
    score.expect([(r['hit'][contact[r['act']][0]], contact[r['act']][1]) for r in rows if r['act'] in contact])
    return score


def write(film, rows, wav, music=True, video=None, out=None):
    score = compose(film, rows, music)
    return score.render(str(wav), video=video and str(video), out=out and str(out), tail=0.8)
