#!/usr/bin/env python3
"""The engine menu, built from engines.json (never from memory).

  python3 menu.py              the groups, numbered, each with one plain sentence
  python3 menu.py 2            the engines in group 2 (or its id, e.g. app-product)
  python3 menu.py --json       the same data as JSON (add a group to narrow it)

One task in, three engines out, each with its settings and a command that renders a check frame:

  python3 menu.py pick "bar chart of quarterly sales" [--format 9:16] [--seconds 8] [--have data,logo] [--json]
  python3 menu.py show launch-charts   every setting of one engine, and the words and colours its film has

The task is a few plain English words: translate the user's sentence first. --have names what the user really
supplied (text, image, screenshots, logo, clip, data).

Text is English; translate it for the user. Engine ids are for FrameMotion, not for the user.
"""
import argparse
import json
import shlex
import sys
from math import gcd
from pathlib import Path

HERE = Path(__file__).resolve().parent
REGISTRY = json.loads((HERE / 'engines.json').read_text(encoding='utf-8'))
SUPPLIED = ('image', 'screenshots', 'logo', 'clip', 'data')   # inputs a film cannot do without when it asks for them
FORMATS = {'16:9': (1920, 1080), '9:16': (1080, 1920), '1:1': (1080, 1080), '4:5': (1080, 1350), '4:3': (1440, 1080)}


def aspect(size):
    w, h = size['width'], size['height']
    named = {(16, 9): '16:9', (9, 16): '9:16', (1, 1): '1:1', (4, 3): '4:3'}
    g = gcd(w, h)
    return named.get((w // g, h // g), f'{w}x{h}')


def groups():
    """Groups with their engines. An entry with method_of is another way of animating that engine's look: it is
    listed under that engine as one of its ways, not as an engine of its own."""
    out = []
    for n, g in enumerate(REGISTRY['groups'], 1):
        engines = [e for e in REGISTRY['engines'] if e['group'] == g['id'] and not e.get('method_of')]
        out.append({'number': n, **g, 'engines': [
            {'number': k, 'id': e['id'], 'about': e['about'], 'format': aspect(e['size']),
             'good_for': e['good_for'], 'inputs': e['inputs'], 'slow': bool(e.get('gpu_recommended')),
             'ways': [{'id': m['id'], 'about': m['about'], 'format': aspect(m['size'])}
                      for m in REGISTRY['engines'] if m.get('method_of') == e['id']]}
            for k, e in enumerate(engines, 1)]})
    return out


def settings(e):
    """Every setting of an engine: the shared ones of the registry's "settings" table and its own, as the
    renderer (kit/render-engine.mjs registry()) puts them together."""
    table, build = REGISTRY.get('settings', {}), e.get('build', {})
    row = build.get('tool', '') + ('/spec' if build.get('spec') or build.get('clip') else '')
    own = e.get('params', {})
    out = {**table.get('all', {}), **(table.get('fitted', {}) if e.get('frame') else {}), **table.get(row, {})}
    if 'duration' in own:
        out.pop('length', None)
    return {**out, **own}


def sample_spec(e):
    file = e.get('build', {}).get('spec') or e.get('build', {}).get('clip')
    return json.loads((HERE / file).read_text(encoding='utf-8')) if file else None


def layout(e, fmt):
    """How an engine meets a format: own (its default), laid out (it recomposes itself) or fitted (a fixed layout)."""
    if not fmt or aspect(e['size']) == fmt:
        return 'own'
    frame = e.get('frame')
    return 'laid out' if not frame or (isinstance(frame, list) and fmt in frame) else 'fitted'


def look(e):
    """What makes two entries the same film: one of them is enough among three proposals."""
    b = e.get('build')
    return (b['tool'], b.get('style') or b.get('kind') or b.get('fx') or b.get('film') or '') if b else (e['id'],)


def choose(task, fmt=None, have=(), n=3):
    """The engines that fit a task best: the style finder's word ranking, then what the user has and the format."""
    finder = HERE.parent / 'style-finder'
    if not finder.is_dir():
        sys.exit(f'menu: pick ranks with {finder}; run it from the FrameMotion skill folder')
    sys.path.insert(0, str(finder))
    sys.dont_write_bytecode = True
    from style_finder import rank, tokens
    if not tokens(task):
        sys.exit('menu: describe the task in a few English words')
    out = []
    for d in rank(task, 'fm'):
        e, score, notes = d['item'], d['score'], []
        needs = [i for i in e['inputs'] if i in SUPPLIED]
        if have and set(have) & set(e['inputs']):
            score *= 1.25
        elif needs and not {'text', 'none'} & set(e['inputs']):
            score *= 0.75 if have else 1
            notes.append('needs from the user: ' + ' or '.join(needs))
        how = layout(e, fmt)
        score *= {'own': 1.15 if fmt else 1, 'laid out': 1.1, 'fitted': 0.8}[how]
        if how == 'fitted':
            notes.append(f"its layout is fixed at {aspect(e['size'])}: shown whole over a blurred copy, or cropped (fit: cover)")
        if 'fixed sample words' in e['about']:
            score *= 0.6
            notes.append('its sample words are part of the drawing: a look to show, not a film with the user\'s words')
        if e.get('gpu_recommended'):
            score *= 0.85
            notes.append('slow without a graphics card')
        if e.get('method_of'):
            score *= 0.9
        out.append({'engine': e, 'score': score, 'words': d['hits'], 'layout': how, 'notes': notes})
    out.sort(key=lambda d: (-d['score'], d['engine']['id']))
    chosen, seen = [], set()
    for d in out:
        if look(d['engine']) not in seen:
            seen.add(look(d['engine']))
            chosen.append(d)
        if len(chosen) == n:
            break
    return chosen


def proposal(d, fmt=None, seconds=None):
    e, own = d['engine'], settings(d['engine'])
    params = {}
    if fmt and d['layout'] != 'own':
        params['width'], params['height'] = FORMATS[fmt]
    clock = next((k for k in ('length', 'duration', 'seconds') if k in own), None)
    if seconds and clock:
        params[clock] = seconds
    command = f"node kit/render-engine.mjs --engine {e['id']} --frames 0,30,60 --out frames"
    if params:
        command += ' --params ' + shlex.quote(json.dumps(params))
    film = {k: e[k] for k in ('words', 'colors') if e.get(k)}
    if sample_spec(e):
        film['spec'] = sample_spec(e)
    return {'id': e['id'], 'about': e['about'], 'score': round(d['score'], 2), 'why': d['words'], 'format': aspect(e['size']),
            'layout': d['layout'], 'inputs': e['inputs'], 'notes': d['notes'],
            'settings': {k: v.get('about', '') for k, v in own.items()}, **film, 'command': command}


ELSE = ('None of them is the film the brief describes? Do not bend the brief to an engine: build the scene as a HyperFrames '
        'composition, rebuild the nearest engine for this task, or write one (references/own-engine.md).')


def cmd_pick(argv):
    p = argparse.ArgumentParser(prog='menu.py pick')
    p.add_argument('task')
    p.add_argument('--format', choices=sorted(FORMATS))
    p.add_argument('--seconds', type=float)
    p.add_argument('--have', default='')
    p.add_argument('--json', action='store_true')
    a = p.parse_args(argv)
    have = [h for h in a.have.replace(' ', '').split(',') if h]
    wrong = sorted(set(have) - {*SUPPLIED, 'text'})
    if wrong:
        p.error(f"--have takes {', '.join(('text', *SUPPLIED))} (got {', '.join(wrong)})")
    found = [proposal(d, a.format, a.seconds) for d in choose(a.task, a.format, have)]
    if a.json:
        print(json.dumps({'task': a.task, 'engines': found, 'otherwise': ELSE}, indent=2, ensure_ascii=False))
        return
    if not found:
        print('No engine matches these words.')
    for k, f in enumerate(found, 1):
        print(f"{k}. {f['about']}  [{f['id']}]")
        print(f"   matched: {', '.join(f['why'])}; format {f['format']}" + (f", {a.format}: {f['layout']}" if a.format else ''))
        for note in f['notes']:
            print(f'   note: {note}')
        if f.get('words'):
            print('   words to replace: ' + ' | '.join(f['words'][:8]))
        if f.get('colors'):
            print('   colours to replace: ' + ' '.join(f['colors']))
        if f.get('spec'):
            print('   values to set: ' + ', '.join(f['spec']))
        print('   settings: ' + ', '.join(f['settings']))
        print(f"   check frames: {f['command']}\n")
    print(ELSE)


def cmd_show(argv):
    e = next((e for e in REGISTRY['engines'] if argv and e['id'] == argv[0]), None)
    if not e:
        sys.exit(f"menu: no engine {argv[0] if argv else ''!r}; `menu.py pick \"...\"` or `menu.py <group>` names them")
    print(f"{e['about']}  [{e['id']}]\nformat {aspect(e['size'])}, frame: {e.get('frame') or 'any size'}, guide: {e['readme']}\n")
    print('width, height: the frame, in pixels')
    for name, spec in settings(e).items():
        limits = ' | '.join(str(v) for v in spec['enum'] if v != '') if 'enum' in spec else \
            f"{spec.get('min', '')}..{spec.get('max', '')}" if 'min' in spec or 'max' in spec else spec['type']
        default = '' if spec['default'] in ('', {}, []) else f", default {json.dumps(spec['default'], ensure_ascii=False)}"
        print(f"{name} ({limits}{default}): {spec.get('about', 'see the guide')}")
    for key in ('words', 'colors'):
        if e.get(key):
            print(f'\n{key} of the film, for `{"replace" if key == "words" else key}`:')
            print('\n'.join(f'  {json.dumps(w, ensure_ascii=False)}' for w in e[key]))
    if sample_spec(e):
        print('\nthe sample spec, for `values`:\n' + json.dumps(sample_spec(e), indent=2, ensure_ascii=False))


def pick(menu, key):
    for g in menu:
        if key in (str(g['number']), g['id']):
            return g
    sys.exit(f'menu: no group {key!r}; groups are 1-{len(menu)} or their ids')


def main(argv):
    if argv[:1] == ['pick']:
        return cmd_pick(argv[1:])
    if argv[:1] == ['show']:
        return cmd_show(argv[1:])
    as_json = '--json' in argv
    args = [a for a in argv if a != '--json']
    menu = groups()
    if args:
        g = pick(menu, args[0])
        if as_json:
            print(json.dumps(g, indent=2, ensure_ascii=False))
            return
        print(f"{g['title']}: {g['about']}\n")
        for e in g['engines']:
            slow = ', slower render' if e['slow'] else ''
            print(f"{e['number']}. {e['about']} ({e['format']}{slow})  [{e['id']}]")
            for w in e['ways']:
                print(f"   - {w['about']} ({w['format']})  [way: {w['id']}]")
        return
    if as_json:
        print(json.dumps(menu, indent=2, ensure_ascii=False))
        return
    for g in menu:
        print(f"{g['number']}. {g['title']}: {g['about']}")


if __name__ == '__main__':
    main(sys.argv[1:])
