"""The sound of a gesture film, written from the same times as the picture: a beat that follows the boards, and each
gesture heard on the frame where it is felt. Used by gestures.py; a new act needs its entry in EFFECTS."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'motion-sound'))
import numpy as np  # noqa: E402
from foley import boom, clatter, drop, hit, mechanism, pour  # noqa: E402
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


EFFECTS = {f.__name__: f for f in (press, switch, zoom, join, turn, pick, cut, multiply, level, compare, type, count, check, countdown, pop, swipe, unlock, scene, say, sign)}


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
                if name in ('grow', 'rise', 'glide', 'turn', 'half', 'push') or finale:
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
               'check': ('one', 'tick'), 'countdown': ('go', 'ring opens'), 'pop': ('pop', 'bubble bursts'), 'swipe': ('push', 'card flies'), 'unlock': ('open', 'lock opens'), 'sign': ('pour', 'colour lands')}
    score.expect([(r['hit'][contact[r['act']][0]], contact[r['act']][1]) for r in rows if r['act'] in contact])
    return score


def write(film, rows, wav, music=True, video=None, out=None):
    score = compose(film, rows, music)
    return score.render(str(wav), video=video and str(video), out=out and str(out), tail=0.8)
