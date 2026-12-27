#!/usr/bin/env python3
"""Gesture kit: a reel from a list of words, each acted out by one glass control. The method: references/word-acts.md.

    python3 gestures.py acts                                  what each act does
    python3 gestures.py plan film.json                        check the film, print times on the beat and reading time
    python3 gestures.py render film.json film.mp4 [--size 540] [--jobs 3] [--fps 30] [--silent]
    python3 gestures.py frames film.json folder [--every 0.5] [--at 1.5,3]    pictures and one contact sheet
    python3 gestures.py sound film.json sound.wav [--effects]  the sound alone; --effects leaves the music out
    python3 gestures.py build film.json folder                a HyperFrames project (index.html, kit, font)

`film.json` is described in README.md; `examples/` has films to start from. Needs Python 3 with NumPy for sound, Node 20, FFmpeg, Chrome or Chromium;
a scene of another engine also needs the engines' packages (`npm ci --ignore-scripts` in assets/engines).
"""
import argparse
import base64
import colorsys
import hashlib
import json
import math
import mimetypes
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = pathlib.Path(__file__).resolve().parent
ASSETS = HERE.parent
ACTS = json.loads((HERE / 'acts.json').read_text())['acts']
SIZES = {'9:16': (1080, 1920), '4:5': (1080, 1350), '1:1': (1080, 1080), '16:9': (1920, 1080)}
FONT = ASSETS / 'fonts/bricolagegrotesque/BricolageGrotesque-Bold.ttf'
# Ready worlds: four tones of the background, then the colour of type.
WORLDS = {
    'tomato': ('#ff6a3d', '#fb4a2a', '#e23a20', '#ff8658', '#ffffff'), 'ink': ('#1d2133', '#262b42', '#151826', '#333a58', '#ffffff'),
    'butter': ('#ffcb3d', '#ffd968', '#ffb81c', '#ffe699', '#191b2a'), 'blue': ('#3346f5', '#4a60ff', '#2434cf', '#6880ff', '#ffffff'),
    'mint': ('#0fc3a0', '#2fd8b5', '#04ab8b', '#74ebcf', '#06281f'), 'plum': ('#2c103c', '#3b1850', '#1f0a2c', '#54246b', '#ffffff'),
    'paper': ('#f3ede2', '#fffaf0', '#e6dccb', '#fbf3e4', '#17181f'), 'pink': ('#ff3f80', '#ff6199', '#e52a6a', '#ff8ab3', '#ffffff'),
    'night': ('#0e1132', '#161b48', '#090b22', '#20275e', '#ffffff'), 'white': ('#f6f6f8', '#ffffff', '#e9eaef', '#fbfbfd', '#121318'),
}
LOOK = ['tomato', 'ink', 'butter', 'blue', 'mint', 'plum', 'paper', 'pink', 'night']
NEEDS_TO = {'chat': 'the answer', 'scales': 'the word that is outweighed', 'poll': 'the other choice', 'follow': 'what the button says once it is on'}
PLAIN = ['#3346f5', '#ff2f6e', '#00a37f', '#ff5a1f', '#7a3cf0']   # the light in a plain film: another colour on every board
ENGINES = {e['id']: e for e in json.loads((ASSETS / 'engines/engines.json').read_text(encoding='utf-8'))['engines']}
LIQUID = ['#ff4d2e', '#ffc42e', '#10cfa8', '#4a63ff', '#ff4488']


class FilmError(ValueError):
    pass


def luminance(colour):
    parts = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return sum(k * (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for k, c in zip((0.2126, 0.7152, 0.0722), parts))


def contrast(a, b):
    x, y = sorted((luminance(a), luminance(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)


def from_colour(colour):
    """Four tones round one brand colour, and white or near-black type, whichever reads better on the tones."""
    if not re.fullmatch(r'#[0-9a-fA-F]{6}', str(colour)):
        raise FilmError(f'not a colour: {colour!r} (write #e30613)')
    h, l, s = colorsys.rgb_to_hls(*(int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    step = 0.055 if 0.12 < l < 0.9 else 0.035
    tone = lambda d: '#' + ''.join(f'{round(255 * c):02x}' for c in colorsys.hls_to_rgb(h, min(1, max(0, l + d)), s))
    tones = [colour.lower(), tone(step), tone(-step), tone(2 * step)]
    worst = lambda ink: min(contrast(ink, t) for t in tones)
    return tones, '#ffffff' if worst('#ffffff') >= 3 or worst('#ffffff') >= worst('#15161c') else '#15161c'


def apart(a, b):
    """How different two colours look, 0 to about 765: the usual quick measure that weighs red and blue by how red the pair is."""
    (r1, g1, b1), (r2, g2, b2) = ([int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in (a, b))
    mean = (r1 + r2) / 2
    return ((2 + mean / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - mean) / 256) * (b1 - b2) ** 2) ** 0.5


def light_for(world, wanted, others):
    """The colour of the light in the controls on this world: the wanted one, unless it would drown in the ground or hide the type;
    then the liveliest of the film's own colours, then a deep or a pale shade of the ground."""
    fits = lambda c: min(apart(c, t) for t in world['tones']) >= 160 and contrast(c, world['type']) >= 3
    if wanted and (media(world) or fits(wanted)):
        return wanted
    lively = lambda c: colorsys.rgb_to_hsv(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    good = [] if media(world) else [c for c in others if fits(c) and lively(c)[1] >= 0.5 and lively(c)[2] >= 0.5]
    if good:
        return max(good, key=lambda c: lively(c)[1] * lively(c)[2] * min(apart(c, t) for t in world['tones']))
    if media(world):
        return others[0] if others else '#ff3f80'
    h, l, sat = colorsys.rgb_to_hls(*(int(world['tones'][0][i:i + 2], 16) / 255 for i in (1, 3, 5)))
    pale = luminance(world['type']) < 0.3
    for step in range(1, 9):
        c = '#' + ''.join(f'{round(255 * v):02x}' for v in colorsys.hls_to_rgb(h, min(0.97, max(0.05, l + (0.08 if pale else -0.08) * step)), sat))
        if fits(c):
            return c
    return wanted or world['type']


def natural(act, world):
    """The own colour of a thing (coffee, a leaf, the sun), paler or deeper where it would drown in this world. None: it does not suit."""
    own, bare = act.get('light'), act.get('bare')   # bare: no word stands on the lit part
    if not own or media(world):
        return None
    tone = lambda to, k: '#' + ''.join(f'{round(int(own[i:i + 2], 16) * (1 - k) + to * k):02x}' for i in (1, 3, 5))
    for c in [own, *([tone(255, 0.3), tone(255, 0.55), tone(0, 0.25), tone(0, 0.45)] if bare else [])]:
        if min(apart(c, t) for t in world['tones']) >= (130 if bare else 160) and (bare or contrast(c, world['type']) >= 3):
            return c
    return None


def media(world):
    return any(k in world for k in ('image', 'clip', 'engine'))


def load(path):
    """The film with every choice made: this is what the page and the sound read."""
    path = pathlib.Path(path).resolve()
    raw = json.loads(path.read_text(encoding='utf-8'))
    unknown = set(raw) - {'size', 'bpm', 'font', 'look', 'plain', 'worlds', 'accent', 'liquid', 'logo_colours', 'key', 'boards', 'blur', 'fps', 'about'}
    if unknown:
        raise FilmError(f'unknown setting: {", ".join(sorted(unknown))}')
    size = raw.get('size', '9:16')
    if isinstance(size, list) and len(size) == 2 and all(isinstance(v, int) and 240 <= v <= 4096 and v % 2 == 0 for v in size):
        shape = tuple(size)
    elif isinstance(size, str) and size in SIZES:
        shape = SIZES[size]
    else:
        raise FilmError(f'size {size!r}: use one of {", ".join(SIZES)}, or [width, height] in even pixels')
    bpm = float(raw.get('bpm', 120))
    if not 96 <= bpm <= 132:
        raise FilmError(f'bpm {bpm:g}: the gestures need 96 to 132; count a slower or faster track in double or half time')
    fps = raw.get('fps', 60)
    if not isinstance(fps, int) or not 24 <= fps <= 60:
        raise FilmError(f'fps {fps!r}: 60 for the gestures alone; a whole number from 24 to 60 to match the footage they are cut with')
    blur = raw.get('blur', 8 if fps <= 30 else 6)
    if type(blur) is not int or blur < 1:
        raise FilmError(f'blur {blur!r}: use a whole number of pictures per frame, at least 1')
    file = lambda name: name if pathlib.Path(name).is_absolute() else str(path.parent / name)

    worlds, seen = {}, []
    bare = {json.dumps(b.get('world')) for b in raw.get('boards', []) if b.get('act') == 'scene'}

    def world(spec):
        key = json.dumps(spec)
        if isinstance(spec, dict):
            name = f'w{len(worlds)}'
        elif spec in raw.get('worlds', {}):
            name, spec = spec, raw['worlds'][spec]
        else:
            name = spec
        if name == 'plain' and 'plain' not in worlds:
            raise FilmError('world "plain" belongs to a film with "plain": true or a colour')
        if name in worlds:
            return name
        if isinstance(spec, dict) and ('clip' in spec or 'engine' in spec):
            odd = set(spec) - {'clip', 'engine', 'params', 'from', 'shade', 'type'}
            if odd:
                raise FilmError(f'world {name}: unknown {", ".join(sorted(odd))}')
            shade = spec.get('shade', 0.0 if key in bare else 0.35)
            worlds[name] = {'tones': ['#000000'] * 4, 'type': spec.get('type', '#ffffff'), 'shade': float(shade), 'from': float(spec.get('from', 0)), 'auto': not {'type', 'shade'} & set(spec)}
            if 'clip' in spec:
                if not os.path.isfile(file(spec['clip'])):
                    raise FilmError(f'clip not found: {file(spec["clip"])}')
                worlds[name]['clip'] = file(spec['clip'])
            else:
                if spec['engine'] not in ENGINES:
                    raise FilmError(f'no engine {spec["engine"]!r}; assets/engines/menu.py lists them')
                worlds[name].update(engine=spec['engine'], params=spec.get('params', {}))
        elif isinstance(spec, dict) and 'image' in spec:
            image = file(spec['image'])
            if not os.path.isfile(image):
                raise FilmError(f'picture not found: {image}')
            worlds[name] = {'tones': ['#000000'] * 4, 'type': spec.get('type', '#ffffff'), 'image': image, 'shade': float(spec.get('shade', 0.0 if key in bare else 0.35)), 'auto': not {'type', 'shade'} & set(spec)}
        elif isinstance(spec, dict) and 'tones' in spec:
            if len(spec['tones']) != 4:
                raise FilmError(f'world {name}: four tones, got {len(spec["tones"])}')
            worlds[name] = {'tones': spec['tones'], 'type': spec.get('type', '#ffffff')}
        elif isinstance(spec, dict) or str(spec).startswith('#'):
            tones, ink = from_colour(spec['color'] if isinstance(spec, dict) else spec)
            worlds[name] = {'tones': tones, 'type': spec.get('type', ink) if isinstance(spec, dict) else ink}
        elif spec in WORLDS:
            worlds[name] = {'tones': list(WORLDS[spec][:4]), 'type': WORLDS[spec][4]}
        else:
            raise FilmError(f'unknown world {spec!r}: a name ({", ".join(WORLDS)}), a colour, or one from "worlds"')
        return name

    look, turn, boards = raw.get('look', LOOK), 0, []
    plain = raw.get('plain')   # one flat ground for the whole film, white or any colour
    if plain:
        plain = '#ffffff' if plain is True else plain
        from_colour(plain)
        pale = luminance(plain) > 0.3
        worlds['plain'] = {'tones': [plain] * 4, 'type': '#14161f' if pale else '#ffffff'}
        look = ['plain']
    if not raw.get('boards'):
        raise FilmError('no boards')
    for i, b in enumerate(raw['boards']):
        act, where = b.get('act'), f'board {i + 1}'
        if act not in ACTS:
            raise FilmError(f'{where}: act {act!r} does not exist; use one of {", ".join(ACTS)}')
        strange = set(b) - {'act', 'word', 'world', 'then', 'beats', 'list', 'half', 'sub', 'logo', 'glass', 'low', 'to', 'at', 'first'}
        if strange:
            raise FilmError(f'{where}: unknown {", ".join(sorted(strange))}')
        word = b.get('word', '')
        if not word and not b.get('logo') and act != 'scene':
            raise FilmError(f'{where}: no word')
        if '\n' in word and act not in ('say', 'sign', 'swipe', 'scene'):
            raise FilmError(f'{where}: only say, sign, swipe and scene take more than one line')
        if act == 'sign' and i != len(raw['boards']) - 1:
            raise FilmError(f'{where}: sign is the last board')
        if act == 'join' and len(word) < 3:
            raise FilmError(f'{where}: join needs a word that can be split')
        if act == 'pick' and len(b.get('list', [])) < 3:
            raise FilmError(f'{where}: pick needs a list of at least three; the first one is chosen')
        if act == 'check' and len(b.get('list', [])) != 3:
            raise FilmError(f'{where}: check needs a list of exactly three')
        if act in ('compare', 'flip', 'chat', 'strike', 'hang', 'scales', 'poll', 'follow') and not b.get('to'):
            raise FilmError(f'{where}: {act} needs "to", {NEEDS_TO.get(act, "the word that takes over")}')
        if act == 'tap' and len(b.get('list', [])) != 2:
            raise FilmError(f'{where}: tap needs a list of exactly two, the words that follow the first')
        if act == 'calendar' and len(b.get('list', [])) != 2:
            raise FilmError(f'{where}: calendar needs a list of exactly two, the pages that are torn off before the word')
        if act == 'sing' and not (2 <= len(b.get('list', [])) <= 4 and ''.join(b['list']).replace(' ', '') in ''.join(c for c in word if c.isalnum() or c in ''.join(b['list'])).replace(' ', '')):
            raise FilmError(f'{where}: sing needs a list of two to four parts of its line, in order')
        if act == 'puzzle' and len(word) < 3:
            raise FilmError(f'{where}: puzzle needs a word that can be split')
        if act in ('build', 'flap', 'domino') and len(word) > 10:
            raise FilmError(f'{where}: {act} gives every letter its own piece of glass; ten letters at most')
        if act == 'count' and not any(c.isdigit() for c in word):
            raise FilmError(f'{where}: count needs a number')
        if 'at' in b and not (isinstance(b['at'], list) and len(b['at']) == 2 and all(0 <= v <= 1 for v in b['at'])):
            raise FilmError(f'{where}: "at" is a place in the frame, [across, down] from 0 to 1')
        if b.get('logo') and not os.path.isfile(file(b['logo'])):
            raise FilmError(f'{where}: logo not found: {file(b["logo"])}')

        def next_world():
            nonlocal turn
            turn += 1
            return look[(turn - 1) % len(look)]
        first = world(b['world']) if 'world' in b else world(next_world())
        if seen and first == seen[-1] and first != 'plain':
            if 'world' in b:
                raise FilmError(f'{where}: the same world as the board before; the way out would open on nothing')
            first = world(next_world())
        then = None
        if act in ('switch', 'zoom', 'compare', 'flip'):   # these change the light inside the board
            then = world(b['then']) if 'then' in b else world(next_world())
            if then == first and then != 'plain':
                then = world(next_world())
        seen.append(then or first)
        # Longer text is held longer: about 14 letters a second after the first look, in whole beats, before the gesture.
        text = ' '.join([word.replace('\n', ' '), b.get('sub', ''), *(b.get('list', []) if act == 'check' else [])])
        spec = ACTS[act]
        have = (max if act in ('check', 'pop', 'countdown') else min)((v for v in spec['hits'].values() if v), default=0) if act not in ('say', 'scene') else spec['beats'] - 1.4
        come = spec.get('arrives')   # these hits bring the word on, so longer text waits after them, never before
        if come:
            last = max(spec['hits'][k] for k in come)
            have = min((v for k, v in spec['hits'].items() if k not in come), default=spec['beats'] - 0.6) - last
        extra = 0 if act == 'sign' else max(0, math.ceil((0.35 + len(text.strip()) / 14) * bpm / 60 - have - 0.4))
        length = spec['beats'] + extra
        if 'beats' in b:
            if b['beats'] < (2 if act == 'scene' else spec['beats']):
                raise FilmError(f'{where}: {act} needs at least {spec["beats"]} beats')
            length, extra = b['beats'], max(0, min(extra, b['beats'] - spec['beats']))
        board = {'act': act, 'word': word, 'world': first, 'then': then, 'length': length, 'extra': 0 if act in ('sign', 'say', 'scene') else extra}
        for key in ('list', 'half', 'sub', 'glass', 'low', 'to', 'at', 'first'):
            if key in b:
                board[key] = b[key]
        if b.get('logo'):
            board['logo'] = file(b['logo'])
        boards.append(board)
    shown = list(dict.fromkeys(w for b in boards for w in (b['world'], b['then']) if w and not media(worlds[w])))
    others = [worlds[n]['tones'][0] for n in shown]
    if 'look' not in raw and 'worlds' not in raw:   # a short film in the kit's own look still has all its colours to choose from
        others += [w[0] for w in WORLDS.values() if w[0] not in others]
    wanted = raw.get('accent', None if 'look' in raw or 'worlds' in raw else '#ff3f80')
    if wanted:
        from_colour(wanted)
    colours = [c for c in ([raw['accent']] if raw.get('accent') else PLAIN) if not plain or contrast(c, plain) >= 1.8] or [worlds[boards[0]['world']]['type']]
    for i, b in enumerate(boards):
        own = ACTS[b['act']].get('light')   # the sun is warm and a plant is green, unless the film has its own accent
        b['accent'] = (own if own and not raw.get('accent') and contrast(own, plain) >= 1.8 else colours[i % len(colours)]) if b['world'] == 'plain' else ((natural(ACTS[b['act']], worlds[b['world']]) if wanted and not raw.get('accent') else None) or light_for(worlds[b['world']], wanted, others))
        ground = [plain] if b['world'] == 'plain' else worlds[b['world']].get('tones', [])   # two more colours that stand out here
        more = sorted((c for c in dict.fromkeys([*PLAIN, *LIQUID] if not raw.get('look') and not raw.get('accent') else [*others, worlds[b['world']]['type']]) if c != b['accent'] and min((apart(c, t) for t in [*ground, b['accent']]), default=999) >= 130), key=lambda c: -min(apart(c, t) for t in [*ground, b['accent']]))
        second = next(iter(more), b['accent'])   # and from each other
        third = max(more, key=lambda c: min(apart(c, second), apart(c, b['accent'])), default=second)
        b['more'] = [second, third]
    liquid = raw.get('liquid')
    if not liquid and plain:
        liquid = [*colours, '#1d2130'] if raw.get('accent') else colours
    if not liquid and 'look' not in raw and 'worlds' not in raw:
        liquid = LIQUID
    if not liquid:   # the film's own colours, those that stand out on the last board
        ground = worlds[boards[-1]['world']]['tones'][0]
        shades = [t for n in dict.fromkeys(seen) if not media(worlds[n]) for t in (worlds[n]['tones'][0], worlds[n]['tones'][3])]
        liquid = [t for t in dict.fromkeys(shades) if contrast(t, ground) >= 2.2 and (luminance(ground) > 0.3 or luminance(t) > luminance(ground))] or [worlds[boards[-1]['world']]['type'], boards[-1]['accent']]
    for t in liquid:
        from_colour(t)
    liquid = (list(liquid) * 5)[:5]
    font = file(raw['font']) if raw.get('font') else str(FONT)
    if not os.path.isfile(font):
        raise FilmError(f'font not found: {font}')
    flat = plain and {'rest': '#1d2130' if pale else '#f2f3f7', 'face': '#ffffff' if pale else '#14161f', 'lit': {b['accent']: '#ffffff' if contrast(b['accent'], '#ffffff') >= 2.4 else '#14161f' for b in boards}}
    return {'size': list(shape), 'plain': flat or None, 'bpm': bpm, 'font': font, 'worlds': worlds, 'liquid': liquid, 'own': raw.get('logo_colours', True) and 'logo' in boards[-1], 'key': raw.get('key', 'D major'),
            'blur': blur, 'fps': fps, 'boards': boards, 'cache': str(path.parent / '.gesture-scenes')}


def times(film):
    """Start, end and hits of every board, in seconds."""
    beat, clock, rows = 60 / film['bpm'], 0.0, []
    for b in film['boards']:
        rows.append({**b, 'start': clock, 'end': clock + b['length'] * beat, 'hit': {k: clock + (v + (0 if k in ACTS[b['act']].get('arrives', ()) else b['extra'])) * beat for k, v in ACTS[b['act']]['hits'].items()}})
        clock = rows[-1]['end']
    return rows


def warnings(film):
    out = []
    for i, b in enumerate(film['boards'], 1):
        for name in filter(None, (b['world'], b['then'])):
            w = film['worlds'][name]
            if not media(w) and min(contrast(w['type'], t) for t in w['tones']) < 1.9:
                out.append(f'board {i}: type is hard to read on {name}')
        if len(b['word'].replace('\n', '')) > (18 if b['act'] == 'type' else 14) and b['act'] not in ('say', 'sing', 'sign'):
            out.append(f'board {i}: "{b["word"]}" is long and will be small; one verb is stronger')
        if i > 1 and film['boards'][i - 2]['act'] == b['act'] and b['act'] != 'say':
            out.append(f'board {i}: {b["act"]} twice in a row')
    return out


def seconds_seen(film, name):
    """How long a moving world is on screen: from half a second before its board, when it opens, to the end of that board."""
    return max(r['end'] - r['start'] for r in times(film) if name in (r['world'], r['then'])) + 0.5


def scene_cache(cache, world, request):
    """A path is not the content of a user's file. Redraw scenes that can read one, including nested film inputs."""
    params = world['params']
    build = ENGINES[world['engine']].get('build', {})
    files = {'film', 'spec', 'folder', 'file', 'picture', 'font_file', 'track', 'motif', 'timing', 'sheet',
             'voice', 'avatar', 'boards', 'worlds', 'from', 'to', 'rules'}
    if world['engine'] == 'word-gestures':
        files.add('font')
    if build.get('tool') == 'anidoodle':
        files.add('scene')
    if 'clip' in build:  # art clips can name images anywhere inside the spec
        files.add('values')
    if not isinstance(params, dict) or files.intersection(params) or os.environ.get('FRAMEMOTION_STYLES'):
        return None
    values = params.get('values', {})
    if not isinstance(values, dict) or 'template' in values:
        return None
    # A new release can draw the very same plan differently. In a standalone
    # copy of the assets there may be no manifest, so use the registry.
    manifest = ASSETS.parent.parent.parent / 'plugin.json'
    stamp = manifest if manifest.is_file() else ASSETS / 'engines/engines.json'
    key = hashlib.sha256(stamp.read_bytes() + request.encode()).hexdigest()[:16]
    return cache / f"{world['engine']}-{key}.mp4"


def clip_frames(film, name, width, cache):
    """Pictures of a moving world at the film's size and rate."""
    w, long = film['worlds'][name], seconds_seen(film, name)
    wide, tall = width, round(width * film['size'][1] / film['size'][0] / 2) * 2
    source, start = w.get('clip'), w['from']
    if 'engine' in w:
        cache.mkdir(parents=True, exist_ok=True)
    # Keep the private plan, intermediate frames and unfinished movie together.
    # A completed entry can then move into the cache on the same filesystem.
    with tempfile.TemporaryDirectory(dir=cache if 'engine' in w else None) as tmp:
        work = pathlib.Path(tmp)
        publish = None
        if 'engine' in w:
            request = json.dumps({'schema': 'film-plan/1', 'fps': film['fps'], 'size': {'width': wide, 'height': tall},
                                  'scenes': [{'engine': w['engine'], 'params': w['params'], 'start': start, 'duration': round(long, 3)}]})
            saved = scene_cache(cache, w, request)
            source, start = saved, 0
            if not saved or not saved.is_file() or not saved.stat().st_size:
                if not (ASSETS / 'engines/node_modules').is_dir():
                    raise SystemExit(f'A scene of the engine {w["engine"]} needs its packages once: npm ci --ignore-scripts in {ASSETS / "engines"}')
                print(f'drawing {long:.1f} s of {w["engine"]}', file=sys.stderr)
                source, publish = work / 'scene.mp4', saved
                (work / 'plan.json').write_text(request)
                run(['node', ASSETS / 'engines/kit/compose.mjs', work / 'plan.json', '--out', source, '--work', work / 'render'])
        run(['ffmpeg', '-v', 'error', '-ss', start, '-t', f'{long:.3f}', '-i', source, '-vf', f'fps={film["fps"]},scale={wide}:{tall}:force_original_aspect_ratio=increase,crop={wide}:{tall}', '-q:v', 2, work / '%05d.jpg'])
        pictures = [f'data:image/jpeg;base64,{base64.b64encode(f.read_bytes()).decode()}' for f in sorted(work.glob('*.jpg'))]
        if not pictures:
            raise SystemExit(f'nothing to show in {source} from {start} s')
        if publish:
            source.replace(publish)
    return pictures


def brightness(data):
    """How light the part of a picture behind the words is, 0 to 1."""
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-vf', 'scale=20:20:flags=area,crop=16:8:2:5,scale=1:1:flags=area,format=gray', '-frames:v', '1', '-f', 'rawvideo', '-'], input=data, capture_output=True, check=True).stdout
    return out[0] / 255


def build(film, folder, width=None, cache=None):
    folder = pathlib.Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    page = json.loads(json.dumps(film))
    ext = pathlib.Path(film['font']).suffix
    shutil.copyfile(film['font'], folder / f'font{ext}')
    shutil.copyfile(HERE / 'kit.js', folder / 'kit.js')
    (folder / 'acts.js').write_text('\n'.join(f.read_text(encoding='utf-8') for f in sorted((HERE / 'acts').glob('*.js'))), encoding='utf-8')
    for thing, key in [(w, 'image') for w in page['worlds'].values()] + [(b, 'logo') for b in page['boards']]:
        if key in thing:   # inside the page: WebGL may not read a picture from a file:// address
            file = pathlib.Path(thing[key])
            thing[key] = f'data:{mimetypes.guess_type(file.name)[0] or "image/png"};base64,{base64.b64encode(file.read_bytes()).decode()}'
    page.pop('font')
    moving = {n: clip_frames(film, n, width or film['size'][0], pathlib.Path(cache or film['cache'])) for n, w in film['worlds'].items() if 'clip' in w or 'engine' in w}
    (folder / 'clips.js').write_text(f'window.GESTURE_CLIPS = {json.dumps(moving)};\n')
    page.pop('cache')
    for name, w in page['worlds'].items():   # a light picture gets dark type and a white veil, a dark one light type and a dark veil
        if w.pop('auto', False):
            shown = [moving[name][0], moving[name][-1]] if name in moving else [w['image']] if not w['image'].startswith('data:image/svg') else []
            if shown and sum(brightness(base64.b64decode(p.split(',')[1])) for p in shown) / len(shown) > 0.55:
                w['type'], w['shade'] = '#14151c', -w['shade']
    for w in page['worlds'].values():
        for k in ('clip', 'engine', 'params', 'from'):
            w.pop(k, None)
    safe = lambda x: json.dumps(x, ensure_ascii=False).replace('</', '<\\/')
    text = (HERE / 'page.html').read_text()
    for key, value in {'W': film['size'][0], 'H': film['size'][1], 'EXT': ext, 'SECONDS': f'{times(film)[-1]["end"]:g}', 'ACTS': safe({'acts': ACTS}), 'FILM': safe(page)}.items():
        text = text.replace(f'__{key}__', str(value))
    (folder / 'index.html').write_text(text, encoding='utf-8')
    return folder / 'index.html'


def run(cmd):
    done = subprocess.run([str(c) for c in cmd], capture_output=True, text=True)
    if done.returncode:
        raise SystemExit(done.stderr[-3000:] or done.stdout[-3000:])
    return done.stdout


def capture(page, out, film, width, start, seconds, blur):
    height = round(width * film['size'][1] / film['size'][0] / 2) * 2
    fps = film['fps']
    return run(['node', ASSETS / 'motion-export/capture-html.mjs', page, '--out', out, '--width', width, '--height', height,
                '--frames', round(seconds * fps), '--fps', fps, '--query', f'blur={blur}&first={round(start * fps)}&export=1'])


def render(film, out, width, jobs, blur, silent):
    out = pathlib.Path(out).resolve()
    if out.exists():
        raise SystemExit(f'{out} exists; choose a new name')
    fps = film['fps']
    # Match Math.round in the page and capture-html even at exactly half a frame.
    frames = math.floor(times(film)[-1]['end'] * fps + 0.5)
    jobs = min(jobs, frames)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        page = build(film, tmp / 'page', width)
        edges = [round(frames * i / jobs) for i in range(jobs + 1)]
        parts = [tmp / f'part{i}.mp4' for i in range(jobs)]
        with ThreadPoolExecutor(jobs) as pool:
            list(pool.map(lambda i: capture(page, parts[i], film, width, edges[i] / fps, (edges[i + 1] - edges[i]) / fps, blur), range(jobs)))
        (tmp / 'list.txt').write_text(''.join(f"file '{p}'\n" for p in parts))
        picture = tmp / 'picture.mp4'
        run(['ffmpeg', '-v', 'error', '-f', 'concat', '-safe', 0, '-i', tmp / 'list.txt', '-c', 'copy', '-movflags', '+faststart', picture])
        if silent:
            shutil.copyfile(picture, out)
        else:
            import gesture_sound
            gesture_sound.write(film, times(film), tmp / 'sound.wav', video=picture, out=out)
    print(f'{out}: {frames} frames at {fps} fps, {width} wide')


def sample_times(end, every, at):
    """Seconds to show on a sheet. Keep the order of explicitly requested shots."""
    if at is not None:
        try:
            moments = [float(x) for x in at.split(',')]
        except ValueError:
            raise FilmError('--at needs times in seconds, for example --at 0,1.5') from None
        if not all(0 <= t <= end for t in moments):
            raise FilmError(f'--at needs times between 0 and {end:g} seconds')
        return moments
    if not math.isfinite(every) or every <= 0:
        raise FilmError('--every needs a positive interval in seconds')
    if end < every:
        return [end / 2]
    count = end / every
    # FFmpeg cannot tile even 200 x 2 thumbnails beyond the signed image size limit.
    if count * 200 * 2 >= 2**31:
        raise FilmError('--every puts too many pictures on a sheet, use a longer interval')
    return [every * (i + 0.5) for i in range(int(count))]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('do', choices=['acts', 'plan', 'render', 'frames', 'sound', 'build'])
    p.add_argument('film', nargs='?')
    p.add_argument('out', nargs='?')
    p.add_argument('--size', type=int, help='width of the picture; default the full width')
    p.add_argument('--jobs', type=int, default=min(3, os.cpu_count() or 1))
    p.add_argument('--blur', type=int)
    p.add_argument('--fps', type=int, choices=[24, 25, 30, 50, 60], help='instead of the film\'s own, for a quick preview at 30')
    p.add_argument('--every', type=float, default=0.5)
    p.add_argument('--at')
    p.add_argument('--frame', help='WIDTHxHEIGHT instead of the size of the film (the engine renderer uses it)')
    p.add_argument('--cache', help='folder for scenes of other engines; default .gesture-scenes beside the film')
    p.add_argument('--silent', action='store_true')
    p.add_argument('--effects', action='store_true')
    a = p.parse_args()
    if a.do == 'acts':
        for name, x in ACTS.items():
            print(f'{name:9} {x["beats"]:>2} beats  for: {x["says"]}\n{"":20} {x["does"]}')
        return
    if not a.film or (a.do != 'plan' and not a.out):
        p.error('give the film and where to write')
    if a.blur is not None and a.blur < 1:
        raise FilmError('--blur needs at least 1 picture per frame')
    film = load(a.film)
    if a.frame:
        film['size'] = [int(v) for v in a.frame.split('x')]
    if a.fps:
        film['fps'] = a.fps
    if a.cache:
        film['cache'] = a.cache
    for w in warnings(film):
        print('CHECK', w)
    rows = times(film)
    if a.do == 'plan':
        for r in rows:
            word = r['word'].replace('\n', ' / ') or pathlib.Path(r.get('logo', '')).name
            print(f'{r["start"]:6.2f} to {r["end"]:6.2f}  {r["act"]:9} {word:24} {r["world"]}{" > " + r["then"] if r["then"] else ""}   ' + ', '.join(f'{k} {v:.2f}' for k, v in r['hit'].items()))
        print(f'{rows[-1]["end"]:.2f} s, {film["bpm"]:g} bpm, {film["size"][0]} x {film["size"][1]}')
    elif a.do == 'build':
        print(build(film, a.out))
    elif a.do == 'sound':
        import gesture_sound
        gesture_sound.write(film, rows, a.out, music=not a.effects)
    elif a.do == 'render':
        render(film, a.out, a.size or film['size'][0], max(1, a.jobs), a.blur or film['blur'], a.silent)
    else:
        moments = sample_times(rows[-1]['end'], a.every, a.at)
        folder = pathlib.Path(a.out)
        folder.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as tmp:
            page = build(film, pathlib.Path(tmp) / 'page', a.size or 540)
            text = page.read_text().replace('</body>', f'<script>const moments = {json.dumps(moments)}; {{ const f = window.renderFrame; window.renderFrame = t => f(moments[Math.round(t * {film["fps"]})]); }}</script></body>')
            page.write_text(text)
            clip = pathlib.Path(tmp) / 'clip.mp4'
            capture(page, clip, film, a.size or 540, 0, len(moments) / film['fps'], a.blur or 3)
            for old in folder.glob('frame-*.png'):
                old.unlink()
            run(['ffmpeg', '-v', 'error', '-i', clip, '-fps_mode', 'passthrough', folder / 'frame-%03d.png'])
            across = min(len(moments), 12 if film['size'][1] > film['size'][0] else 6)
            run(['ffmpeg', '-v', 'error', '-y', '-i', clip, '-vf', f'scale={200 if across == 12 else 360}:-2,tile={across}x{math.ceil(len(moments) / across)}', '-frames:v', 1, folder / 'sheet.png'])
        print(f'{len(moments)} frames and sheet.png in {folder}')


if __name__ == '__main__':
    try:
        main()
    except FilmError as error:
        raise SystemExit(f'The film cannot be made yet: {error}')
