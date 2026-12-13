#!/usr/bin/env python3
"""Rebuild the style finder's index of petergpt/cpp-3d-styles (maintainer tool, outside the plugin archive).

  python3 tools/build_style_index.py --upstream ~/src/cpp-3d-styles [--clip-sizes sizes.txt]

The upstream checkout must sit at the pinned commit. The index holds descriptions, hashes and sizes only, never
upstream code, stills or films. --clip-sizes takes "<id> <bytes>" lines (a HEAD request per clip on the hosted
viewer); without it the sizes already in the index are kept. This tool makes no network requests.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'plugins/framemotion/skills/framemotion/assets/style-finder/cpp-styles.json'
COMMIT = '839fc738a85513fc7bd14fb36076029e3d6ac89f'
NIGHT_SHIFT = 'https://github.com/petergpt/cpp-3d-styles/releases/download/night-shift-v1.0.0/'
# Release asset sizes, measured by HEAD on 2026-12-13 (bytes).
NIGHT_SHIFT_FILES = {
    '01': ('01-borrowed-light.mp4', 27282231), '02': ('02-automatic.mp4', 76496403),
    '03': ('03-second-impression.mp4', 108544287), '04': ('04-a-room-of-ones-own.mp4', 61778401),
    '06': ('06-fifty-seventh.mp4', 82952372), '08': ('08-concerto-for-cellophane.mp4', 26915772),
    '10': ('10-right-of-way.mp4', 59933393), '11': ('11-bread.mp4', 55871006),
    '12': ('12-fetch.mp4', 168658696), '15': ('15-whale-fall.mp4', 129802109),
    '16': ('16-the-trespasser.mp4', 110578519), '19': ('19-the-battle-of-the-ford.mp4', 200939790),
    '21': ('21-the-flying-bellinis.mp4', 47090806),
}


def night_shift(upstream):
    films = []
    for line in (upstream / 'films/night-shift/README.md').read_text(encoding='utf-8').splitlines():
        if not line.startswith('| [<img'):
            continue
        cell = line.split('|')[2]
        number = cell.split('**[')[1].split(' · ')[0]
        title = cell.split(' · ', 1)[1].split('](')[0]
        length = cell.split(')** · ')[1].split('<br>')[0]
        about = cell.split('<br>')[1].split('<br>')[0].strip()
        name, size = NIGHT_SHIFT_FILES[number]
        films.append({'id': f'night-shift-{number}', 'title': title, 'series': 'Night Shift', 'length': length,
                      'about': about, 'url': NIGHT_SHIFT + name, 'bytes': size})
    if sorted(f['id'][-2:] for f in films) != sorted(NIGHT_SHIFT_FILES):
        raise SystemExit('Night Shift table changed upstream: update NIGHT_SHIFT_FILES')
    return films


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--upstream', required=True, type=Path)
    parser.add_argument('--clip-sizes', type=Path)
    args = parser.parse_args()
    up = args.upstream.expanduser().resolve()
    head = subprocess.run(['git', '-C', str(up), 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    if head != COMMIT:
        raise SystemExit(f'Upstream is at {head or "?"}, the pin is {COMMIT}')
    lib = up / 'skills/code-to-video-cpp/library'
    terms = json.loads((up / 'viewer/data/metadata.json').read_text(encoding='utf-8'))
    old = {}
    if OUT.exists():
        old = {s['id']: s.get('clip_bytes') for s in json.loads(OUT.read_text(encoding='utf-8'))['styles']}
    sizes = dict(old)
    if args.clip_sizes:
        sizes.update({i: int(b) for i, b in (l.split() for l in args.clip_sizes.read_text().splitlines() if l.strip())})
    styles = []
    for path in sorted((lib / 'recipes').glob('*.json'), key=lambda p: int(p.stem)):
        x = json.loads(path.read_text(encoding='utf-8'))
        r = x['recipe']
        extra = terms.get(x['id'], {})
        still = lib / 'stills' / f"{x['number']}.webp"
        styles.append({
            'n': x['number'], 'id': x['id'], 'title': x['title'], 'family': r['family'],
            'collection': x['collection'], 'mood': r['mood'], 'scale': r['scale'], 'camera': r['camera'],
            'movement': r['movement'], 'light': r['light'], 'colour': x.get('visual', {}).get('colour', ''),
            'tags': r['tags'],
            'terms': [t for t in dict.fromkeys(extra.get('terms', []) + extra.get('language', [])) if t not in r['tags']],
            'action': x['action'], 'signature': r['signature'], 'poster': x['poster'],
            'clip_sha256': x['sha256'], 'clip_bytes': sizes.get(x['id']),
            'still_sha256': hashlib.sha256(still.read_bytes()).hexdigest(),
        })
    if len(styles) != 630 or len({s['id'] for s in styles}) != 630:
        raise SystemExit(f'Expected 630 unique styles, found {len(styles)}')
    if any(not s['clip_bytes'] for s in styles):
        raise SystemExit('Some clip sizes are missing: pass --clip-sizes')
    index = {
        'schema': 'framemotion-cpp-styles/1',
        'source': {
            'repo': 'petergpt/cpp-3d-styles', 'commit': COMMIT, 'licence': 'MIT',
            'copyright': 'Copyright (c) 2026 petergpt and contributors',
            'still_url': f'https://raw.githubusercontent.com/petergpt/cpp-3d-styles/{COMMIT}'
                         '/skills/code-to-video-cpp/library/stills/{n}.webp',
            'clip_url': 'https://cpp-3d-styles.petergostev.chatgpt.site/clips/{id}.mp4',
            'skill_path': 'skills/code-to-video-cpp',
            'note': 'Descriptions only. Stills, clips and the C++ are fetched on demand and checked against the '
                    'hashes here; the clip host is the author\'s viewer, so the hash (from the upstream recipe) is '
                    'the pin. Parkour (Apple keynote material) is left out.',
        },
        'styles': styles,
        'films': night_shift(up),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'Wrote {OUT.relative_to(ROOT)}: {len(styles)} styles, {len(index["films"])} films, '
          f'{OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
