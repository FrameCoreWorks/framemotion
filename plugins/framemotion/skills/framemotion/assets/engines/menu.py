#!/usr/bin/env python3
"""The engine menu, built from engines.json (never from memory).

  python3 menu.py              the groups, numbered, each with one plain sentence
  python3 menu.py 2            the engines in group 2 (or its id, e.g. app-product)
  python3 menu.py --json       the same data as JSON (add a group to narrow it)

One task in, three engines out, each with its settings and a command that renders a check frame:

  python3 menu.py pick "bar chart of quarterly sales" [--format 9:16] [--seconds 8] [--have data,logo] [--json]
  python3 menu.py show launch-charts   every setting of one engine, and the words and colours its film has

One reel, several engines: a task for every beat in, a cast and a draft film plan out (references/mixing-engines.md):

  python3 menu.py cast "ink spreads in water" "bar chart of cups per day" "logo on the last beat" --format 9:16
                       [--seconds 2.5,3,2] [--fps 60] [--motion fast] [--footage take.mp4] [--place instagram] [--looks 3] [--look "GROUND,INK,ACCENT"] [--have data] [--out plan.json]

cast chooses the film's frame rate and says why: tell the user that sentence and the other option. --fps sets it instead.

The task is a few plain English words: translate the user's sentence first. --have names what the user really
supplied (text, image, screenshots, logo, clip, data).

Text is English; translate it for the user. Engine ids are for FrameMotion, not for the user.
"""
import argparse
import json
import re
import shlex
import sys
from fractions import Fraction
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
    light = {'light': {**table['lit']['light'], 'default': e['light']}} if 'light' in e else {}
    out = {**table.get('all', {}), **light, **(table.get('fitted', {}) if e.get('frame') else {}), **table.get(row, {})}
    if build.get('tool') == 'pixel' and 'enum' in out.get('background', {}):
        rooms = [b[k] for r in REGISTRY['engines'] if (b := r.get('build', {})).get('tool') == 'pixel'
                 for k in ('bg', 'bg2') if b.get(k)]
        out['background'] = {**out['background'], 'enum': list(dict.fromkeys([*out['background']['enum'], *rooms]))}
    if row == 'lemo' and not (HERE / '../lemo-engine/styles' / build['style'] / 'demo/film.js').is_file():
        out.pop('film', None)
    if 'duration' in own:
        out.pop('length', None)
    return {**out, **own}


def sample_spec(e):
    file = e.get('build', {}).get('spec') or e.get('build', {}).get('clip')
    if not file:
        return None
    if not (HERE / file).is_file():
        sys.exit(f"menu: {e['id']} needs the sample {file} relative to {HERE}. Copy the engine folder beside engines.")
    return json.loads((HERE / file).read_text(encoding='utf-8'))


def layout(e, fmt):
    """How an engine meets a format: own (its default), laid out (it recomposes itself) or fitted (a fixed layout)."""
    if not fmt or aspect(e['size']) == fmt:
        return 'own'
    frame = e.get('frame')
    return 'laid out' if not frame or (isinstance(frame, list) and fmt in frame) else 'fitted'


def follows_action(e, fmt):
    """A wide film with a follow track, asked for in a narrower format."""
    wide, tall = map(int, fmt.split(':'))
    tracks = json.loads((HERE / 'kit' / 'follow.json').read_text(encoding='utf-8'))['tracks']
    return e['id'] in tracks and wide / tall < e['size']['width'] / e['size']['height']


def look(e):
    """What makes two entries the same film: one of them is enough among three proposals."""
    b = e.get('build')
    return (b['tool'], b.get('style') or b.get('kind') or b.get('fx') or b.get('film') or '') if b else (e['id'],)


def subject(task):
    """Keep sample sizes, durations and counts out of the word match. Preserve years and terms like 8-bit and 2.5D."""
    task = re.sub(r"(?<=\w)['’]s\b", '', task, flags=re.I)
    rate = r'fps|frames?(?:\s+per\s+|\s*/\s*)(?:s|sec|second)'
    task = re.sub(rf'\b\d+(?:[.,]\d+)?(?:\s*[:x×]\s*\d+|[\s-]*(?:{rate}|ms|seconds?|secs?)|[\s-]+s)\b', ' ', task, flags=re.I)
    task = re.sub(r'\b\d{1,3}\b(?![ -]?(?:bit|bpm)\b|\.\d+d\b)', ' ', task, flags=re.I)
    # "Animate a logo" is a request. "Animate starter" names a particular engine.
    return re.sub(r'\banimate\s+(?=(?:a|an|the|my|our|this|these)\b)', ' ', task, flags=re.I)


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
    query = subject(task)
    if not tokens(query):
        return []
    out = []
    for d in rank(query, 'fm'):
        e, score, notes = d['item'], d['score'], []
        needs = [i for i in e['inputs'] if i in SUPPLIED]
        if have and set(have) & set(e['inputs']):
            score *= 1.25
        elif needs and not {'text', 'none'} & set(e['inputs']):
            score *= 0.75 if have else 1
            notes.append('needs from the user: ' + ' or '.join(needs))
        how = layout(e, fmt)
        follows = how == 'fitted' and follows_action(e, fmt)
        score *= {'own': 1.15 if fmt else 1, 'laid out': 1.1, 'fitted': 0.95 if follows else 0.8}[how]
        if follows:
            notes.append(f"drawn for {aspect(e['size'])}: a window follows its action (fit: follow); a format of its own is still sharper")
        elif how == 'fitted':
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


def kit_script(name):
    # A copied command runs where the user called menu.py. Keep output paths there too.
    script = HERE / 'kit' / name
    return shlex.quote(str(script.relative_to(Path.cwd()) if script.is_relative_to(Path.cwd()) else script))


def proposal(d, fmt=None, seconds=None):
    e, own = d['engine'], settings(d['engine'])
    params = {}
    if fmt and d['layout'] != 'own':
        params['width'], params['height'] = FORMATS[fmt]
    clock = next((k for k in ('length', 'duration', 'seconds') if k in own), None)
    if seconds and clock:
        params[clock] = seconds
    command = f"node {kit_script('render-engine.mjs')} --engine {e['id']} --out frames"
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


def supplied_inputs(parser, value):
    have = [h for h in value.replace(' ', '').split(',') if h]
    wrong = sorted(set(have) - {*SUPPLIED, 'text'})
    if wrong:
        parser.error(f"--have takes {', '.join(('text', *SUPPLIED))} (got {', '.join(wrong)})")
    return have


def cmd_pick(argv):
    p = argparse.ArgumentParser(prog='menu.py pick')
    p.add_argument('task')
    p.add_argument('--format', choices=sorted(FORMATS))
    p.add_argument('--seconds', type=float)
    p.add_argument('--have', default='')
    p.add_argument('--json', action='store_true')
    a = p.parse_args(argv)
    have = supplied_inputs(p, a.have)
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


def family(e):
    """Engines of one family are drawn by one hand (the launch films, the hairline drawings): one medium for a viewer."""
    return Path(e['id'] if e['readme'].startswith('libraries/') else e['readme']).parts[-2:][0].removesuffix('-engine')


def cast(beats, fmt, have=(), looks=3, depth=6, *, unmatched=None):
    """One engine per beat for a film of at most `looks` media. The best engine of each beat alone gives a showreel, so a
    family already in the film gains a little, one more family costs a little, and engines that take the film's colours
    and its frame come before the ones that cannot."""
    states = [(0.0, frozenset(), ())]
    for beat in beats:
        found = choose(beat, fmt, have, depth)
        if not found:
            if unmatched is not None:
                unmatched.add(beat)
            states = [(s, media, (*row, None)) for s, media, row in states]
            continue
        top, grown = found[0]['score'], {}
        for total, media, row in states:
            for d in found:
                e = d['engine']
                fit = d['score'] / top + (0.1 if e.get('colors') or {'background', 'accent', 'ink'} & set(e.get('params') or {}) else 0)
                fit += 0.15 if family(e) in media else -0.1 if media else 0
                now = media | {family(e)}
                if len(now) > looks:
                    continue
                key = (now, tuple(r and r['engine']['id'] for r in row), e['id'])
                grown[key] = (total + fit, now, (*row, d))
        if not grown:   # every engine for this beat is a new medium: the beat is left open rather than the limit broken
            grown = {n: (s, media, (*row, None)) for n, (s, media, row) in enumerate(states)}
        states = sorted(grown.values(), key=lambda s: -s[0])[:200]
    return list(states[0][2])


def film_rate(text):
    if re.fullmatch(r'[0-9]{1,10}(/[0-9]{1,10})?', text):
        try:
            rate = Fraction(text)
            if 1 <= rate <= 120 and max(rate.numerator, rate.denominator) <= 2**31 - 1:
                return int(rate) if rate.denominator == 1 else str(rate)
        except ZeroDivisionError:
            pass
    raise argparse.ArgumentTypeError('use 1 to 120 fps as an integer or a fraction such as 30000/1001')


def film_footage(text):
    """A recording that will be in the film: a file, or its rate with the seconds used, such as 25 or 25:40."""
    from frame_rate import probe, rate
    try:
        if Path(text).is_file():
            return probe(text)[:2]
        value, _, seconds = text.partition(':')
        return rate(value), float(seconds or 1)
    except (ValueError, OSError) as error:
        raise argparse.ArgumentTypeError(f'{error}; use a video file or its rate, such as 25 or 25:40')


# Movement without a rest, where the steps between two pictures show at the edges.
FAST = re.compile(r'\b(swip(e|es|ing)|scroll(s|ing)?|drag(s|ging)?|cursors?|pointer|mouse|fingers?|hands?(?![- ](drawn|made|written|lettered|painted|cut))|gestures?|taps?|tapping|marquee|ticker'
                  r'|whip|whoosh|fast|quick(ly)?|rapid|travel(s|ling|ing)?|fl(y|ies|ying)|rac(es|ing)|interface|ui)\b', re.I)


def film_motion(beats, chosen):
    if any(FAST.search(b) for b in beats) or any(d and d['engine']['group'] == 'app-product' for d in chosen):
        return 'fast'
    return 'calm'


def cmd_cast(argv):
    p = argparse.ArgumentParser(prog='menu.py cast')
    p.add_argument('beats', nargs='+', help='what each beat shows, in a few English words')
    p.add_argument('--format', choices=sorted(FORMATS), default='9:16')
    p.add_argument('--seconds', default='2.5')
    p.add_argument('--looks', type=int, default=3)
    p.add_argument('--look', help='shared #rrggbb colours (ground,ink,accent[,second]). Omit to keep each scene’s colours')
    p.add_argument('--have', default='')
    sys.path.insert(0, str(HERE.parent / 'motion-sync'))
    sys.dont_write_bytecode = True
    from frame_rate import MOTIONS, PLACES, choose as choose_rate
    p.add_argument('--fps', type=film_rate, help='the user\'s own rate, or that of a film already accepted; left out, it is chosen')
    p.add_argument('--motion', choices=MOTIONS, help='how the graphics move; left out, read from the beats')
    p.add_argument('--footage', type=film_footage, action='append', default=[], help='a recording in the film: file, or rate[:seconds]')
    p.add_argument('--place', choices=tuple(PLACES), default='web')
    p.add_argument('--out', type=Path)
    p.add_argument('--json', action='store_true')
    a = p.parse_args(argv)
    try:
        seconds = [float(v) for v in a.seconds.split(',')]
    except ValueError:
        p.error('--seconds takes one number, or one per beat separated by commas')
    if len(seconds) == 1:
        seconds *= len(a.beats)
    if len(seconds) != len(a.beats) or min(seconds) <= 0:
        p.error(f'--seconds needs one number or {len(a.beats)}, each more than 0')
    if a.looks < 1:
        p.error('--looks must be 1 or more')
    colours = [c.strip() for c in a.look.split(',')] if a.look is not None else []
    if colours and (len(colours) not in (3, 4) or not all(re.fullmatch('#[0-9a-fA-F]{6}', c) for c in colours)):
        p.error('--look takes three or four colours: ground, ink, accent and an optional second accent, as #rrggbb')
    width, height = FORMATS[a.format]
    unmatched = set()
    have = supplied_inputs(p, a.have)
    chosen = cast(a.beats, a.format, have, a.looks, unmatched=unmatched)
    motion = a.motion or film_motion(a.beats, chosen)
    rate = choose_rate(motion, a.footage, a.place, wanted=a.fps)
    fps = rate['num'] if rate['den'] == 1 else rate['fps']
    scenes, rows, before = [], [], None
    for beat, length, d in zip(a.beats, seconds, chosen):
        e = d and d['engine']
        change = bool(e and before and family(e) != before)
        if d:
            notes = d['notes']
        elif beat in unmatched:
            notes = ['no engine matched these words. Try menu.py pick with the visible action or build this beat (references/own-engine.md)']
        else:
            notes = ['no engine fits within the limit: build this beat (references/own-engine.md) or raise --looks']
        rows.append({'beat': beat, 'seconds': length, 'engine': e and e['id'], 'about': e and e['about'], 'medium': e and family(e),
                     'medium_changes': change, 'notes': notes})
        scenes.append({'beat': beat, 'engine': e and e['id'], 'duration': length, 'params': {}})
        before = family(e) if e else before
    plan = {'schema': 'film-plan/1', 'fps': fps, 'fps_why': rate['why'], 'size': {'width': width, 'height': height},
            'blur': 8, 'scenes': scenes}
    if colours:
        plan['look'] = dict(zip(('ground', 'ink', 'accent', 'second'), colours))
    if a.out:
        a.out.write_text(json.dumps(plan, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    if a.json:
        print(json.dumps({'cast': rows, 'frame_rate': {k: rate[k] for k in ('fps', 'motion', 'sentence', 'alternatives', 'warnings')}, 'plan': plan}, indent=2, ensure_ascii=False))
        return
    for n, r in enumerate(rows, 1):
        if r['medium_changes']:
            print('   -- the medium changes here: what does the change say, and what crosses the cut? (transition_in or carriers)')
        print(f"{n}. {r['beat']} ({r['seconds']:g} s): {r['about'] or 'open'}" + (f"  [{r['engine']}]" if r['engine'] else ''))
        for note in r['notes']:
            print(f'   note: {note}')
    media = sorted({r['medium'] for r in rows if r['medium']})
    print(f"\n{len(media)} {'medium' if len(media) == 1 else 'media'} in one film: {', '.join(media)}.")
    print(rate['sentence'])
    for option in rate['alternatives']:
        print(f"   or --fps {option['fps']}: {option['when']}")
    for warning in rate['warnings']:
        print(f'   note: {warning}')
    if 'clip' in have and not a.footage:
        print('   note: name the recording (--footage FILE), so that its own rate decides.')
    if not colours:
        print('Scenes keep their own colours. Check the cut sheet for continuity or give --look the film’s ground, ink and accent.')
    if a.out:
        missing = [str(i) for i, r in enumerate(rows, 1) if not r['engine']]
        if missing:
            print(f'Draft plan: {a.out}. Open scenes: {", ".join(missing)}. Set an engine before checking the cuts. '
                  'For a finished shot, remove "engine" and "params" and add "clip": "beat.mp4" or "image": "still.png".')
        else:
            print(f'Draft plan: {a.out}. Fill in params (menu.py show <id>), then look at the cuts first: node {kit_script("compose.mjs")} {shlex.quote(str(a.out))} --sheet seams.png')
    print('The ranking reads words, not pictures: look at every scene on the sheet and swap what does not belong.')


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
    if argv[:1] in (['-h'], ['--help'], ['help']):
        return print(__doc__.strip())
    if argv[:1] == ['pick']:
        return cmd_pick(argv[1:])
    if argv[:1] == ['show']:
        return cmd_show(argv[1:])
    if argv[:1] == ['cast']:
        return cmd_cast(argv[1:])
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
