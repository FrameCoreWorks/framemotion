#!/usr/bin/env python3
"""Gesture kit: a reel from a list of words, each acted out by one glass control. The method: references/word-acts.md.

    python3 gestures.py acts                                  what each act does
    python3 gestures.py plan film.json                        check the film, print times on the beat and reading time
    python3 gestures.py render film.json film.mp4 [--size 540] [--jobs 3] [--blur 8] [--silent]
    python3 gestures.py frames film.json folder [--every 0.5] [--at 1.5,3]    pictures and one contact sheet
    python3 gestures.py sound film.json sound.wav [--effects]  the sound alone; --effects leaves the music out
    python3 gestures.py build film.json folder                a HyperFrames project (index.html, kit, font)

`film.json` is described in README.md; `examples/` has three. Needs Python 3 with NumPy for sound, Node 20, FFmpeg, Chrome or Chromium.
"""
import argparse
import base64
import colorsys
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


def load(path):
    """The film with every choice made: this is what the page and the sound read."""
    path = pathlib.Path(path).resolve()
    raw = json.loads(path.read_text(encoding='utf-8'))
    unknown = set(raw) - {'size', 'bpm', 'font', 'look', 'worlds', 'accent', 'liquid', 'logo_colours', 'key', 'boards', 'blur', 'about'}
    if unknown:
        raise FilmError(f'unknown setting: {", ".join(sorted(unknown))}')
    size = raw.get('size', '9:16')
    if size not in SIZES:
        raise FilmError(f'size {size!r}: use one of {", ".join(SIZES)}')
    bpm = float(raw.get('bpm', 120))
    if not 96 <= bpm <= 132:
        raise FilmError(f'bpm {bpm:g}: the gestures need 96 to 132; count a slower or faster track in double or half time')
    file = lambda name: name if pathlib.Path(name).is_absolute() else str(path.parent / name)

    worlds, seen = {}, []

    def world(spec):
        if isinstance(spec, dict):
            name = f'w{len(worlds)}'
        elif spec in raw.get('worlds', {}):
            name, spec = spec, raw['worlds'][spec]
        else:
            name = spec
        if name in worlds:
            return name
        if isinstance(spec, dict) and 'image' in spec:
            image = file(spec['image'])
            if not os.path.isfile(image):
                raise FilmError(f'picture not found: {image}')
            worlds[name] = {'tones': ['#000000'] * 4, 'type': spec.get('type', '#ffffff'), 'image': image, 'shade': float(spec.get('shade', 0.35))}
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
    if not raw.get('boards'):
        raise FilmError('no boards')
    for i, b in enumerate(raw['boards']):
        act, where = b.get('act'), f'board {i + 1}'
        if act not in ACTS:
            raise FilmError(f'{where}: act {act!r} does not exist; use one of {", ".join(ACTS)}')
        strange = set(b) - {'act', 'word', 'world', 'then', 'beats', 'list', 'half', 'sub', 'logo', 'glass', 'low'}
        if strange:
            raise FilmError(f'{where}: unknown {", ".join(sorted(strange))}')
        word = b.get('word', '')
        if not word and not b.get('logo'):
            raise FilmError(f'{where}: no word')
        if '\n' in word and act not in ('say', 'sign'):
            raise FilmError(f'{where}: only say and sign take more than one line')
        if act == 'sign' and i != len(raw['boards']) - 1:
            raise FilmError(f'{where}: sign is the last board')
        if act == 'join' and len(word) < 3:
            raise FilmError(f'{where}: join needs a word that can be split')
        if act == 'pick' and len(b.get('list', [])) < 3:
            raise FilmError(f'{where}: pick needs a list of at least three; the first one is chosen')
        if b.get('logo') and not os.path.isfile(file(b['logo'])):
            raise FilmError(f'{where}: logo not found: {file(b["logo"])}')

        def next_world():
            nonlocal turn
            turn += 1
            return look[(turn - 1) % len(look)]
        first = world(b['world']) if 'world' in b else world(next_world())
        if seen and first == seen[-1]:
            if 'world' in b:
                raise FilmError(f'{where}: the same world as the board before; the way out would open on nothing')
            first = world(next_world())
        then = None
        if act in ('switch', 'zoom'):   # these two change the light inside the board
            then = world(b['then']) if 'then' in b else world(next_world())
            if then == first:
                then = world(next_world())
        seen.append(then or first)
        # Longer text is held longer: about 14 letters a second after the first look, in whole beats, before the gesture.
        text = word.replace('\n', ' ') + ' ' + b.get('sub', '')
        spec = ACTS[act]
        have = min((v for v in spec['hits'].values() if v), default=0) if act != 'say' else spec['beats'] - 1.4
        extra = 0 if act == 'sign' else max(0, math.ceil((0.35 + len(text.strip()) / 14) * bpm / 60 - have - 0.4))
        length = spec['beats'] + extra
        if 'beats' in b:
            if b['beats'] < spec['beats']:
                raise FilmError(f'{where}: {act} needs at least {spec["beats"]} beats')
            length, extra = b['beats'], min(extra, b['beats'] - spec['beats'])
        board = {'act': act, 'word': word, 'world': first, 'then': then, 'length': length, 'extra': 0 if act in ('sign', 'say') else extra,
                 'accent': raw.get('accent', '#ff3f80')}
        for key in ('list', 'half', 'sub', 'glass', 'low'):
            if key in b:
                board[key] = b[key]
        if b.get('logo'):
            board['logo'] = file(b['logo'])
        boards.append(board)
    liquid = raw.get('liquid')
    if not liquid and 'look' not in raw and 'worlds' not in raw:
        liquid = LIQUID
    if not liquid:   # the film's own colours, those that stand out on the last board
        ground = worlds[boards[-1]['world']]['tones'][0]
        shades = [t for n in dict.fromkeys(seen) if 'image' not in worlds[n] for t in (worlds[n]['tones'][0], worlds[n]['tones'][3])]
        liquid = [t for t in dict.fromkeys(shades) if contrast(t, ground) >= 2.2 and (luminance(ground) > 0.3 or luminance(t) > luminance(ground))] or [worlds[boards[-1]['world']]['type'], raw.get('accent', '#ff3f80')]
    for t in liquid:
        from_colour(t)
    liquid = (list(liquid) * 5)[:5]
    font = file(raw['font']) if raw.get('font') else str(FONT)
    if not os.path.isfile(font):
        raise FilmError(f'font not found: {font}')
    return {'size': list(SIZES[size]), 'bpm': bpm, 'font': font, 'worlds': worlds, 'liquid': liquid, 'own': raw.get('logo_colours', True) and 'logo' in boards[-1], 'key': raw.get('key', 'D major'),
            'blur': raw.get('blur', 8), 'boards': boards}


def times(film):
    """Start, end and hits of every board, in seconds."""
    beat, clock, rows = 60 / film['bpm'], 0.0, []
    for b in film['boards']:
        rows.append({**b, 'start': clock, 'end': clock + b['length'] * beat, 'hit': {k: clock + (v + b['extra']) * beat for k, v in ACTS[b['act']]['hits'].items()}})
        clock = rows[-1]['end']
    return rows


def warnings(film):
    out = []
    for i, b in enumerate(film['boards'], 1):
        for name in filter(None, (b['world'], b['then'])):
            w = film['worlds'][name]
            if 'image' not in w and min(contrast(w['type'], t) for t in w['tones']) < 1.9:
                out.append(f'board {i}: type is hard to read on {name}')
        if len(b['word'].replace('\n', '')) > 14 and b['act'] not in ('say', 'sign'):
            out.append(f'board {i}: "{b["word"]}" is long and will be small; one verb is stronger')
        if i > 1 and film['boards'][i - 2]['act'] == b['act'] and b['act'] != 'say':
            out.append(f'board {i}: {b["act"]} twice in a row')
    return out


def build(film, folder):
    folder = pathlib.Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    page = json.loads(json.dumps(film))
    ext = pathlib.Path(film['font']).suffix
    shutil.copyfile(film['font'], folder / f'font{ext}')
    shutil.copyfile(HERE / 'kit.js', folder / 'kit.js')
    for thing, key in [(w, 'image') for w in page['worlds'].values()] + [(b, 'logo') for b in page['boards']]:
        if key in thing:   # inside the page: WebGL may not read a picture from a file:// address
            file = pathlib.Path(thing[key])
            thing[key] = f'data:{mimetypes.guess_type(file.name)[0] or "image/png"};base64,{base64.b64encode(file.read_bytes()).decode()}'
    page.pop('font')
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
    return run(['node', ASSETS / 'motion-export/capture-html.mjs', page, '--out', out, '--width', width, '--height', height, '--seconds', f'{seconds:.6f}', '--query', f'blur={blur}&from={start:.6f}'])


def render(film, out, width, jobs, blur, silent):
    out = pathlib.Path(out).resolve()
    if out.exists():
        raise SystemExit(f'{out} exists; choose a new name')
    frames = round(times(film)[-1]['end'] * 30)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        page = build(film, tmp / 'page')
        edges = [round(frames * i / jobs) for i in range(jobs + 1)]
        parts = [tmp / f'part{i}.mp4' for i in range(jobs)]
        with ThreadPoolExecutor(jobs) as pool:
            list(pool.map(lambda i: capture(page, parts[i], film, width, edges[i] / 30, (edges[i + 1] - edges[i]) / 30, blur), range(jobs)))
        (tmp / 'list.txt').write_text(''.join(f"file '{p}'\n" for p in parts))
        picture = tmp / 'picture.mp4'
        run(['ffmpeg', '-v', 'error', '-f', 'concat', '-safe', 0, '-i', tmp / 'list.txt', '-c', 'copy', '-movflags', '+faststart', picture])
        if silent:
            shutil.copyfile(picture, out)
        else:
            import gesture_sound
            gesture_sound.write(film, times(film), tmp / 'sound.wav', video=picture, out=out)
    print(f'{out}: {frames} frames, {width} wide')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('do', choices=['acts', 'plan', 'render', 'frames', 'sound', 'build'])
    p.add_argument('film', nargs='?')
    p.add_argument('out', nargs='?')
    p.add_argument('--size', type=int, help='width of the picture; default the full width')
    p.add_argument('--jobs', type=int, default=min(3, os.cpu_count() or 1))
    p.add_argument('--blur', type=int)
    p.add_argument('--every', type=float, default=0.5)
    p.add_argument('--at')
    p.add_argument('--silent', action='store_true')
    p.add_argument('--effects', action='store_true')
    a = p.parse_args()
    if a.do == 'acts':
        for name, x in ACTS.items():
            print(f'{name:9} {x["beats"]:>2} beats  for: {x["says"]}\n{"":20} {x["does"]}')
        return
    if not a.film or (a.do != 'plan' and not a.out):
        p.error('give the film and where to write')
    film = load(a.film)
    for w in warnings(film):
        print('CHECK', w)
    rows = times(film)
    if a.do == 'plan':
        for r in rows:
            word = r['word'].replace('\n', ' / ') or pathlib.Path(r['logo']).name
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
        folder = pathlib.Path(a.out)
        folder.mkdir(parents=True, exist_ok=True)
        moments = [float(x) for x in a.at.split(',')] if a.at else [a.every * (i + 0.5) for i in range(int(rows[-1]['end'] / a.every))]
        with tempfile.TemporaryDirectory() as tmp:
            page = build(film, pathlib.Path(tmp) / 'page')
            text = page.read_text().replace('</body>', f'<script>const moments = {json.dumps(moments)}; {{ const f = window.renderFrame; window.renderFrame = t => f(moments[Math.round(t * 30)]); }}</script></body>')
            page.write_text(text)
            clip = pathlib.Path(tmp) / 'clip.mp4'
            capture(page, clip, film, a.size or 540, 0, len(moments) / 30, a.blur or 3)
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
