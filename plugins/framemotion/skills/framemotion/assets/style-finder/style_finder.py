#!/usr/bin/env python3
"""Style finder: one sentence in, three directions out, from the 630 C++ 3D styles and FrameMotion's own engines.

  python3 style_finder.py find "rain soaked neon street at night" [--n 3] [--source all|cpp|fm] [--json]
  python3 style_finder.py show 503                  one C++ style: recipe summary, sizes, links
  python3 style_finder.py frame KEY --out DIR       control frame of a proposal: a style's reference frame
                                                    (about 40 KB, hash-checked) or three frames of an engine
  python3 style_finder.py still 503 --out DIR       a style's reference frame only
  python3 style_finder.py clip 503 --out DIR [--yes]   its finished 6-second film (size first, hash-checked)
  python3 style_finder.py films                     the 13 longer Night Shift films (to watch only)
  python3 style_finder.py film night-shift-08 --out DIR [--yes]
  python3 style_finder.py doctor                    compiler, FFmpeg and git for a local C++ render
  python3 style_finder.py fetch --dir DIR [--yes]   the pinned C++ library (about 55 MB, no films)
  python3 style_finder.py extract 503 DEST --dir DIR   one style's editable C++ build, from that library

`find` and `show` work offline. Every download names its size first; a clip, a film or the library waits for --yes.
Write the query in English (translate the user's sentence first). Heavy work (compiling and rendering C++) runs on
the user's own computer, never in a cloud sandbox.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request

HERE = Path(__file__).resolve().parent
INDEX = json.loads((HERE / 'cpp-styles.json').read_text(encoding='utf-8'))
ENGINES = json.loads((HERE.parent / 'engines/engines.json').read_text(encoding='utf-8'))
SOURCE = INDEX['source']
REPO_URL = 'https://github.com/' + SOURCE['repo'] + '.git'
STOP = set('a an and the of in on at to for with into over from by as is are be it its this that my our your '
           'some very like look looks looking style video film clip scene shot effect make want one two'.split())


def stem(word):
    for suffix, keep in (('ies', 'y'), ('ing', ''), ('ed', ''), ('es', ''), ('s', '')):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3 and not word.endswith('ss'):
            return word[: len(word) - len(suffix)] + keep
    return word


def tokens(text):
    return [stem(w) for w in re.findall(r'[a-z0-9]+', text.lower()) if w not in STOP]


def mb(size):
    return f'{size / 1e6:.1f} MB'


# ---------- documents ----------

def style_doc(s):
    fields = [(s['title'], 3), (' '.join(s['tags']), 2), (' '.join(s['terms']), 1.5),
              (' '.join([s['family'], s['collection'], s['mood'], s['scale'], s['camera'], s['movement'], s['light'],
                         s['colour']]), 2), (s['signature'], 1), (s['action'], 1)]
    return {'source': 'cpp', 'key': str(s['n']), 'fields': fields, 'item': s}


def engine_doc(e, groups):
    g = groups.get(e['group'], {})
    fields = [(e['title'], 3), (e['about'], 2), (' '.join(e['good_for']), 2),
              (e['id'].replace('-', ' '), 1), (g.get('title', '') + ' ' + g.get('about', ''), 1),
              ('3d' if e['kind'] == 'three' else e['kind'], 1)]
    return {'source': 'fm', 'key': e['id'], 'fields': fields, 'item': e}


def corpus(source):
    docs = []
    if source in ('all', 'cpp'):
        docs += [style_doc(s) for s in INDEX['styles']]
    if source in ('all', 'fm'):
        groups = {g['id']: g for g in ENGINES['groups']}
        # A fresh starter can be shown by id. Rank it only after a real input drives the drawing.
        docs += [engine_doc(e, groups) for e in ENGINES['engines'] if not e.get('provisional')]
    for d in docs:
        tf, length = {}, 0
        for text, weight in d['fields']:
            for t in tokens(text):
                tf[t] = tf.get(t, 0) + weight
                length += weight
        d['tf'], d['len'] = tf, length
    return docs


def rank(query, source='all'):
    """BM25 over weighted fields. Returns docs with score and matched words, best first."""
    docs = corpus(source)
    q = list(dict.fromkeys(tokens(query)))
    if not q:
        raise SystemExit('Describe the effect in a few English words (e.g. "rain soaked neon street at night").')
    n = len(docs)
    avg = sum(d['len'] for d in docs) / n
    df = {t: sum(1 for d in docs if t in d['tf']) for t in q}
    k1, b = 1.2, 0.75
    out = []
    for d in docs:
        score, hits = 0.0, []
        for t in q:
            f = d['tf'].get(t)
            if not f:
                continue
            idf = math.log(1 + (n - df[t] + 0.5) / (df[t] + 0.5))
            score += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * d['len'] / avg))
            hits.append(t)
        if score > 0:
            out.append({**d, 'score': score, 'hits': hits})
    out.sort(key=lambda d: (-d['score'], d['source'], d['key']))
    return out


def pick_three(ranked, n=3):
    """Best first; each source's best joins when it scores at least 40% of the overall best, so the user sees both
    a C++ look and one of FrameMotion's engines whenever both really fit."""
    if not ranked:
        return []
    chosen, top = [], ranked[0]['score']
    for src in ('cpp', 'fm'):
        best = next((d for d in ranked if d['source'] == src), None)
        if best and best['score'] >= 0.4 * top:
            chosen.append(best)
    for d in ranked:
        if len(chosen) >= n:
            break
        if d not in chosen:
            chosen.append(d)
    chosen = chosen[:n]
    chosen.sort(key=lambda d: -d['score'])
    return chosen


def proposal(d):
    item = d['item']
    if d['source'] == 'cpp':
        return {
            'source': 'cpp', 'style': item['n'], 'id': item['id'], 'title': item['title'],
            'look': item['signature'], 'action': item['action'],
            'facets': {k: item[k] for k in ('family', 'mood', 'scale', 'camera', 'movement', 'light', 'colour')},
            'matched': d['hits'], 'score': round(d['score'], 2),
            'control_frame': f'python3 style_finder.py frame {item["n"]} --out <dir>  (about 40 KB download)',
            'watch': f'python3 style_finder.py clip {item["n"]} --out <dir>  ({mb(item["clip_bytes"])}, 6 s)',
            'render': 'local C++ on the user\'s computer: doctor, fetch (about 55 MB), extract, run.sh --preview, run.sh',
        }
    return {
        'source': 'fm', 'engine': item['id'], 'title': item['title'], 'look': item['about'],
        'good_for': item['good_for'], 'status': item['status'], 'slow': bool(item.get('gpu_recommended')),
        'way_of': item.get('method_of'), 'matched': d['hits'], 'score': round(d['score'], 2),
        'control_frame': f'python3 style_finder.py frame {item["id"]} --out <dir>  (three frames, needs '
                         'npm ci in assets/engines once)',
        'render': 'film plan and kit/compose.mjs (engine-routing.md)',
    }


# ---------- network (only for still, clip, film, fetch) ----------

def head_size(url):
    req = urllib.request.Request(url, method='HEAD', headers={'User-Agent': 'framemotion-style-finder'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return int(r.headers.get('Content-Length') or 0)


def download(url, dest, sha256=None, size=None):
    dest = Path(dest)
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={'User-Agent': 'framemotion-style-finder'})
    digest = hashlib.sha256()
    fd, tmp = tempfile.mkstemp(dir=dest.parent, suffix='.part')
    try:
        with urllib.request.urlopen(req, timeout=60) as r, os.fdopen(fd, 'wb') as out:
            while chunk := r.read(1 << 20):
                digest.update(chunk)
                out.write(chunk)
        got = Path(tmp).stat().st_size
        if sha256 and digest.hexdigest() != sha256:
            raise SystemExit(f'Hash mismatch for {url}: the file differs from the pinned one, nothing was kept.')
        if size and got != size:
            raise SystemExit(f'Size mismatch for {url}: {got} bytes, expected {size}; nothing was kept.')
        os.replace(tmp, dest)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
    return dest


def style(key):
    key = str(key).lstrip('#')
    for s in INDEX['styles']:
        if str(s['n']) == key or s['id'] == key:
            return s
    raise SystemExit(f'No C++ style {key!r}: use a number 1-630 or an id such as 126c.')


# ---------- commands ----------

def cmd_find(a):
    ranked = rank(a.query, a.source)
    picks = [proposal(d) for d in pick_three(ranked, a.n)]
    if a.json:
        print(json.dumps({'query': a.query, 'proposals': picks}, ensure_ascii=False, indent=1))
        return
    if not picks:
        print('Nothing matched. Try other words: a material, a light, a place, a movement or a mood.')
        return
    for i, p in enumerate(picks, 1):
        if p['source'] == 'cpp':
            print(f"{i}. C++ style #{p['style']} {p['title']} - {p['look']}")
            print(f"   {p['action']}")
        else:
            print(f"{i}. FrameMotion engine {p['engine']} - {p['look']}" + (' (slower 3D)' if p['slow'] else ''))
        print(f"   matched: {', '.join(p['matched'])}; control frame: {p['control_frame']}")


def cmd_show(a):
    s = style(a.key)
    print(json.dumps({**s, 'still_url': SOURCE['still_url'].format(n=s['n']),
                      'clip_url': SOURCE['clip_url'].format(id=s['id']), 'commit': SOURCE['commit']},
                     ensure_ascii=False, indent=1))


def cmd_still(a):
    s = style(a.key)
    dest = download(SOURCE['still_url'].format(n=s['n']), Path(a.out) / f"style-{s['n']}.webp", s['still_sha256'])
    print(f'{dest} (reference frame of style #{s["n"]}, frame {s["poster"]}; hash checked)')


def engine(key):
    for e in ENGINES['engines']:
        if e['id'] == key:
            return e
    return None


def render_engine(eid, frames, out):
    tool = HERE.parent / 'engines/kit/render-engine.mjs'
    try:
        r = subprocess.run(['node', str(tool), '--engine', eid, '--frames', frames, '--out', str(out)],
                           cwd=tool.parent.parent, capture_output=True, text=True)
    except OSError as exc:
        raise SystemExit(f'Cannot launch Node.js for {eid} ({exc}). Check Node.js 20+ and the engines folder. '
                         'Use find or show offline to compare descriptions.') from None
    if r.returncode != 0:
        detail = r.stderr.strip() or r.stdout.strip()
        reason = next((line for line in detail.splitlines() if 'Cannot find' in line), detail[-400:])
        if 'ERR_MODULE_NOT_FOUND' in detail and ('Cannot find package' in reason or 'node_modules/' in reason.replace('\\', '/')):
            raise SystemExit(f'No control frame for {eid}. An engine dependency is missing. With permission, '
                             f'set up the engines workspace from its lockfile. Use find or show offline meanwhile. {reason[:240]}')
        raise SystemExit(f'No control frame for {eid}. {reason}')
    return json.loads(r.stdout)


def cmd_frame(a):
    """Control frame: a C++ style's reference frame, or three frames of an engine (30, 60 and 90% of its film)
    side by side, so a build-up or a scattered middle does not hide the look."""
    out = Path(a.out).expanduser().resolve()
    e = engine(a.key)
    if not e:
        a.key = a.key.lstrip('#')
        return cmd_still(a)
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        total = render_engine(e['id'], '0', tmp)['engine']['totalFrames']
    picks = sorted({min(total - 1, int(total * f)) for f in (0.3, 0.6, 0.9)})
    report = render_engine(e['id'], ','.join(map(str, picks)), out)
    files = sorted(out.glob(f"{e['id']}-*.png"))
    files = [f for f in files if int(f.stem.rsplit('-', 1)[1]) in picks]
    strip = out / f"{e['id']}-control.png"
    if shutil.which('ffmpeg') and len(files) > 1:
        inputs = sum((['-i', str(f)] for f in files), [])
        chain = ''.join(f'[{i}]scale=-2:540[s{i}];' for i in range(len(files)))
        chain += ''.join(f'[s{i}]' for i in range(len(files))) + f'hstack=inputs={len(files)}'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', chain, str(strip)], check=True)
        print(f'{strip} (frames {picks} of {total}; flat frames: '
              f'{[f["frame"] for f in report["frames"] if f["flat"]]})')
    else:
        print('\n'.join(map(str, files)))


def confirm(what, size, yes):
    print(f'{what}: {mb(size)}.')
    if not yes:
        print('Nothing downloaded. Repeat with --yes after the user agrees to this download.')
        sys.exit(2)


def cmd_clip(a):
    s = style(a.key)
    url = SOURCE['clip_url'].format(id=s['id'])
    confirm(f'Style #{s["n"]} film (6 s, 1024x576, silent)', s['clip_bytes'], a.yes)
    dest = download(url, Path(a.out) / f"style-{s['n']}.mp4", s['clip_sha256'])
    print(f'{dest} (hash checked against the upstream recipe)')


def cmd_films(a):
    for f in INDEX['films']:
        print(f"{f['id']}: {f['title']} ({f['length']}, {mb(f['bytes'])}) - {f['about']}")
    print('To watch only. Rebuilding these films needs an Apple Silicon Mac (Metal, CoreText); Parkour is left out.')


def cmd_film(a):
    film = next((f for f in INDEX['films'] if f['id'] == a.key), None)
    if not film:
        raise SystemExit(f'No film {a.key!r}: see `films`.')
    confirm(f"{film['title']} ({film['length']})", film['bytes'], a.yes)
    dest = download(film['url'], Path(a.out) / film['url'].rsplit('/', 1)[1], size=film['bytes'])
    print(f'{dest} (size checked)')


def compiler():
    for cxx in (os.environ.get('CXX'), 'clang++', 'g++'):
        if cxx and shutil.which(cxx):
            with tempfile.TemporaryDirectory() as tmp:
                src = Path(tmp) / 't.cpp'
                src.write_text('#include <span>\nint main(){int a[2]{};std::span s(a);return (int)s.size()-2;}\n')
                if subprocess.run([cxx, '-std=c++20', str(src), '-o', str(Path(tmp) / 't')],
                                  capture_output=True).returncode == 0:
                    return cxx
    return None


def cmd_doctor(a):
    checks = {
        'C++20 compiler': compiler(),
        'ffmpeg with libx264': shutil.which('ffmpeg') and 'libx264' in subprocess.run(
            ['ffmpeg', '-hide_banner', '-encoders'], capture_output=True, text=True).stdout and 'ffmpeg',
        'ffprobe': shutil.which('ffprobe'),
        'git': shutil.which('git'),
        'python 3.9+': sys.version_info >= (3, 9) and sys.executable,
    }
    fixes = {'C++20 compiler': 'macOS: xcode-select --install; Linux: apt install g++',
             'ffmpeg with libx264': 'macOS: brew install ffmpeg; Linux: apt install ffmpeg',
             'ffprobe': 'comes with ffmpeg', 'git': 'macOS: xcode-select --install', 'python 3.9+': ''}
    ok = True
    for name, found in checks.items():
        ok &= bool(found)
        print(f"{'ok  ' if found else 'MISSING'} {name}" + ('' if found else f'  ({fixes[name]})'))
    print(f'{platform.system()} {platform.machine()}, {os.cpu_count()} CPU threads. Measured on 4 Linux threads: '
          'a control frame about 15 s with the build, a 6 s film at 1024x576 about 150 s.')
    sys.exit(0 if ok else 1)


def library_dir(d):
    return Path(d).expanduser().resolve()


def cmd_fetch(a):
    root = library_dir(a.dir)
    if (root / '.git').exists():
        head = subprocess.run(['git', '-C', str(root), 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout
        if head.strip() == SOURCE['commit']:
            print(f'{root} already holds the pinned library ({SOURCE["commit"][:7]}).')
            return
        raise SystemExit(f'{root} holds another checkout; choose an empty folder.')
    confirm(f'The C++ library of {SOURCE["repo"]} at {SOURCE["commit"][:7]} '
            '(code, recipes, stills; no films) via git, about 90 MB on disk', 55_000_000, a.yes)
    if root.exists() and any(root.iterdir()):
        raise SystemExit(f'{root} is not empty; choose an empty folder.')
    run = lambda *cmd: subprocess.run(cmd, check=True)
    run('git', 'clone', '--quiet', '--filter=blob:none', '--no-checkout', '--sparse', REPO_URL, str(root))
    run('git', '-C', str(root), 'sparse-checkout', 'set', SOURCE['skill_path'])
    run('git', '-C', str(root), 'checkout', '--quiet', SOURCE['commit'])
    head = subprocess.run(['git', '-C', str(root), 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout
    if head.strip() != SOURCE['commit']:
        raise SystemExit('The checkout is not at the pinned commit; do not use it.')
    print(f'{root} at {SOURCE["commit"][:7]} (MIT, {SOURCE["copyright"]}; keep its LICENSE with any copy).')


def cmd_extract(a):
    s = style(a.key)
    root = library_dir(a.dir)
    tool = root / SOURCE['skill_path'] / 'scripts/styles.py'
    if not tool.exists():
        raise SystemExit(f'No library in {root}: run `fetch --dir {a.dir}` first.')
    dest = Path(a.dest).expanduser().resolve()
    subprocess.run([sys.executable, '-I', str(tool), 'extract', str(s['n']), str(dest)], check=True)
    print(f'{dest}: read its README.md, then on the user\'s computer:\n'
          f'  bash run.sh --preview {s["poster"]}   control frame of the scene (about 15 s with the build)\n'
          f'  bash run.sh                     the whole 6 s film, silent (minutes; only after the frame is approved)')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='cmd', required=True)
    f = sub.add_parser('find')
    f.add_argument('query')
    f.add_argument('--n', type=int, default=3)
    f.add_argument('--source', choices=('all', 'cpp', 'fm'), default='all')
    f.add_argument('--json', action='store_true')
    sub.add_parser('show').add_argument('key')
    for name in ('still', 'clip'):
        c = sub.add_parser(name)
        c.add_argument('key')
        c.add_argument('--out', default='.')
        c.add_argument('--yes', action='store_true')
    c = sub.add_parser('frame')
    c.add_argument('key', help='a C++ style number or an engine id from find')
    c.add_argument('--out', default='.')
    sub.add_parser('films')
    c = sub.add_parser('film')
    c.add_argument('key')
    c.add_argument('--out', default='.')
    c.add_argument('--yes', action='store_true')
    sub.add_parser('doctor')
    c = sub.add_parser('fetch')
    c.add_argument('--dir', required=True)
    c.add_argument('--yes', action='store_true')
    c = sub.add_parser('extract')
    c.add_argument('key')
    c.add_argument('dest')
    c.add_argument('--dir', required=True)
    a = p.parse_args()
    globals()['cmd_' + a.cmd](a)


if __name__ == '__main__':
    main()
