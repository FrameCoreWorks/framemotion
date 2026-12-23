#!/usr/bin/env python3
"""Who made this song, and what has their world looked like so far? Facts and pictures for a concept.

  python3 artist.py identify song.mp3                       artist and title from the file: tags, cover, name. Offline
  python3 artist.py lookup "Artist" "Title" --out research  the artist's record: genres, releases, links, videos, covers
  python3 artist.py watch URL|FILE ... --out research       stills and numbers of videos (YouTube links or your files)

`lookup` asks two public catalogues that need no account: MusicBrainz (who they are, genres, releases, official links)
and Apple's search (music videos with a still and a short public preview, covers). Only the artist's name and the title
are sent, never the file. For an unreleased song pass the artist alone. `watch` takes a YouTube video's public stills;
it downloads no video. Pictures are for study: they stay in the research folder and never go into the film.

What it cannot tell: who the artist is to their listeners, what they post, what the lyrics mean. Read and look for that:
references/song-and-artist.md. Needs Python 3.10+, Pillow and FFmpeg.
"""
import argparse
import io
import json
import re
import subprocess
import sys
import tempfile
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

AGENT = 'framemotion-plugin/1.0 (music research)'
MB = 'https://musicbrainz.org/ws/2/'
APPLE = 'https://itunes.apple.com/'
HOSTS = {'musicbrainz.org', 'itunes.apple.com', 'www.youtube.com', 'i.ytimg.com'}   # and Apple's picture and preview hosts
LINKS = {'youtube': 'youtube', 'social network': 'social', 'official homepage': 'site', 'video channel': 'video', 'wikidata': 'wikidata',
         'bandcamp': 'bandcamp', 'soundcloud': 'soundcloud', 'lyrics': 'lyrics', 'songkick': 'concerts'}
_last = [0.0]


def allowed(url):
    u = urllib.parse.urlsplit(url)
    return u.scheme == 'https' and (u.hostname in HOSTS or (u.hostname or '').endswith(('.mzstatic.com', '.itunes.apple.com')))


def fetch(url, limit=30_000_000):
    """One GET from the hosts above. MusicBrainz asks for at most one request a second."""
    if not allowed(url):
        raise ValueError(f'not a source this tool reads: {url}')
    if 'musicbrainz.org' in url:
        time.sleep(max(0, 1.1 - (time.monotonic() - _last[0])))
        _last[0] = time.monotonic()
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=20) as r:
        data = r.read(limit + 1)
    if len(data) > limit:
        raise ValueError(f'larger than {limit} bytes: {url}')
    return data


def ask(base, path, **query):
    return json.loads(fetch(f'{base}{path}?{urllib.parse.urlencode(query)}'))


def plain(text):
    """Lower case without accents, brackets or 'feat.': for comparing names, never for showing them."""
    text = unicodedata.normalize('NFKD', (text or '').replace('ł', 'l').replace('Ł', 'L'))
    text = ''.join(c for c in text if not unicodedata.combining(c)).casefold()
    text = re.sub(r'[(\[].*?[)\]]|\b(?:feat|ft)\b\.?.*', ' ', text)
    return ' '.join(re.findall(r'\w+', text))


def run(*args):
    return subprocess.run(args, capture_output=True, check=False)


def from_name(stem):
    """Artist and title from a file name such as '03. Artist - Title (Official Video) [320].mp3'."""
    stem = re.sub(r'[_]+', ' ', stem)
    stem = re.sub(r'[(\[][^)\]]*(?:official|video|audio|lyric|visuali[sz]er|hd|4k|\d{3}|master|mix ?down|final)[^)\]]*[)\]]', ' ', stem, flags=re.I)
    stem = re.sub(r'^\s*\d{1,3}\s*[.\-)]\s+', '', stem)
    parts = [p.strip() for p in re.split(r'\s+[-–—]\s+', stem) if p.strip()]
    if len(parts) >= 2:
        return parts[0], ' - '.join(parts[1:])
    return None, stem.strip() or None


def identify(path, out=None):
    probe = run('ffprobe', '-v', 'error', '-show_format', '-show_streams', '-of', 'json', str(path))
    if probe.returncode:
        raise SystemExit(f'artist: {path} is not a sound or video file FFmpeg can read')
    info = json.loads(probe.stdout)
    tags = {k.lower(): v for k, v in (info.get('format', {}).get('tags') or {}).items()}
    for s in info.get('streams', []):
        for k, v in (s.get('tags') or {}).items():
            tags.setdefault(k.lower(), v)
    named = from_name(Path(path).stem)
    keep = {k: tags[k] for k in ('artist', 'album_artist', 'title', 'album', 'date', 'genre', 'isrc', 'tsrc', 'composer', 'language') if tags.get(k)}
    lyrics = next((v for k, v in tags.items() if k.startswith(('lyrics', 'unsyncedlyrics'))), None)
    artist, title = keep.get('artist') or keep.get('album_artist') or named[0], keep.get('title') or named[1]
    video = next((s for s in info.get('streams', []) if s.get('codec_type') == 'video' and not (s.get('disposition') or {}).get('attached_pic')), None)
    cover = next((s for s in info.get('streams', []) if (s.get('disposition') or {}).get('attached_pic')), None)
    result = {'file': str(path), 'seconds': round(float(info.get('format', {}).get('duration', 0)), 2), 'kind': 'video' if video else 'audio',
              'artist': artist, 'title': title, 'from': {'artist': 'tags' if keep.get('artist') or keep.get('album_artist') else 'file name' if artist else None,
                                                       'title': 'tags' if keep.get('title') else 'file name' if title else None},
              'tags': keep, 'lyrics_in_file': bool(lyrics)}
    if out:
        Path(out).mkdir(parents=True, exist_ok=True)
        if cover:
            file = Path(out) / 'cover.png'
            if run('ffmpeg', '-v', 'error', '-y', '-i', str(path), '-map', f"0:{cover['index']}", '-frames:v', '1', str(file)).returncode == 0:
                result['cover'] = str(file)
        if lyrics:
            (Path(out) / 'lyrics-from-file.txt').write_text(lyrics, encoding='utf-8')
    result['next'] = ('Known enough: run lookup.' if artist and title and result['from']['artist'] == 'tags' else
                      'A guess: check it against the words on screen, the voice and the lyrics, or ask the user in one line, then run lookup.'
                      if artist else 'The file does not say who it is. Ask the user for the artist; do not guess from the sound.')
    return result


def candidates(artist, title=None):
    """The artists of that name, the surest first. A namesake is the classic mistake, so they are listed, not hidden."""
    q = '"{}"'.format(artist.replace('"', ' '))
    found = ask(MB, 'artist', query=f'artist:{q} OR alias:{q}', fmt='json', limit=8).get('artists', [])
    made = Counter()
    if title:
        rec = ask(MB, 'recording', query='recording:"{}" AND artist:{}'.format(title.replace('"', ' '), q), fmt='json', limit=25).get('recordings', [])
        for r in rec:
            if plain(r.get('title')) == plain(title):
                made.update({c['artist']['id'] for c in r.get('artist-credit', []) if isinstance(c, dict) and 'artist' in c})
    rows = [{'id': a['id'], 'name': a['name'], 'what': a.get('disambiguation') or '', 'type': a.get('type') or '', 'from': (a.get('area') or {}).get('name') or a.get('country') or '',
             'begin': (a.get('life-span') or {}).get('begin') or '', 'tags': [t['name'] for t in sorted(a.get('tags') or [], key=lambda t: -t.get('count', 0))[:5]],
             'score': a.get('score', 0), 'has_the_song': made[a['id']] > 0} for a in found]
    same = [r for r in rows if plain(r['name']) == plain(artist)] or rows
    same.sort(key=lambda r: (-r['has_the_song'], -r['score']))
    return same


def record(mbid):
    d = ask(MB, f'artist/{mbid}', inc='url-rels+genres+tags+release-groups', fmt='json')
    links = {}
    for r in d.get('relations', []):
        kind, url = LINKS.get(r.get('type')), (r.get('url') or {}).get('resource')
        if kind and url and not r.get('ended'):
            links.setdefault(kind, []).append(url)
    names = d.get('genres') or d.get('tags') or []
    releases = sorted(({'title': g['title'], 'date': g.get('first-release-date') or '', 'type': ' '.join([g.get('primary-type') or '', *(g.get('secondary-types') or [])]).strip()}
                       for g in d.get('release-groups', [])), key=lambda g: g['date'], reverse=True)
    return {'name': d['name'], 'type': d.get('type'), 'from': (d.get('area') or {}).get('name'), 'begin': (d.get('life-span') or {}).get('begin'),
            'genres': [g['name'] for g in sorted(names, key=lambda g: -g.get('count', 0))[:8]], 'links': links, 'releases': releases[:25],
            'source': f'https://musicbrainz.org/artist/{mbid}'}


def apple(artist, entity, limit, country):
    """Apple's music videos or albums of this artist, newest first, without other people of a similar name."""
    rows = ask(APPLE, 'search', term=artist, entity=entity, attribute='artistTerm', limit=100, country=country).get('results', [])
    rows = [r for r in rows if re.search(rf'\b{re.escape(plain(artist))}\b', plain(r.get('artistName')) or '-')]
    seen, out = set(), []
    for r in sorted(rows, key=lambda r: r.get('releaseDate', ''), reverse=True):
        name = r.get('trackName') or r.get('collectionName') or ''
        if plain(name) in seen:
            continue
        seen.add(plain(name))
        out.append({'title': name, 'artist': r.get('artistName'), 'date': r.get('releaseDate', '')[:10], 'genre': r.get('primaryGenreName'),
                    'picture': re.sub(r'/\d+x\d+bb', '/600x600bb', r.get('artworkUrl100', '')), 'preview': r.get('previewUrl') if entity == 'musicVideo' else None,
                    'page': r.get('trackViewUrl') or r.get('collectionViewUrl')})
    return out[:limit]


def bare(image):
    """The picture without black bars at its sides or above and below: they are the player's, not the artist's."""
    image = image.convert('RGB')
    box = image.convert('L').point(lambda v: 255 if v > 18 else 0).getbbox()
    if not box:
        return image
    left, top, right, bottom = box
    w, h = image.size
    wide = left > w * 0.04 and w - right > w * 0.04 and abs(left - (w - right)) < w * 0.03
    tall = top > h * 0.04 and h - bottom > h * 0.04 and abs(top - (h - bottom)) < h * 0.03
    return image.crop((left if wide else 0, top if tall else 0, right if wide else w, bottom if tall else h))


def numbers(images):
    """How light and how colourful a set of pictures is, and the colours that fill them."""
    from PIL import Image, ImageStat
    small = [im.convert('RGB').resize((64, 64), Image.BOX) for im in images]
    strip = Image.new('RGB', (64, 64 * len(small)))
    for n, im in enumerate(small):
        strip.paste(im, (0, 64 * n))
    hsv = strip.convert('HSV').tobytes()
    q = strip.quantize(6, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal, count = q.getpalette(), sorted(q.getcolors(), reverse=True)
    return {'light': round(ImageStat.Stat(strip.convert('L')).mean[0] / 255, 2), 'colourful': round(sum(s * v for s, v in zip(hsv[1::3], hsv[2::3])) / (len(hsv) // 3) / 65025, 2),
            'colours': ['#%02x%02x%02x' % tuple(pal[i * 3:i * 3 + 3]) for _, i in count]}


def film(path, frames=6):
    """Frames across a video and how often it cuts."""
    from PIL import Image
    probe = run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path))
    try:
        length = float(probe.stdout)
    except ValueError:
        raise ValueError(f'{path} is not a video FFmpeg can read') from None
    pictures = []
    for n in range(frames):
        raw = run('ffmpeg', '-v', 'error', '-ss', f'{length * (n + 0.5) / frames:.2f}', '-i', str(path), '-frames:v', '1', '-vf', 'scale=640:-2', '-f', 'image2pipe', '-c:v', 'png', '-').stdout
        if raw:
            pictures.append(Image.open(io.BytesIO(raw)).convert('RGB'))
    log = run('ffmpeg', '-hide_banner', '-i', str(path), '-vf', "scale=320:-2,select='gt(scene,0.3)',metadata=print:file=-", '-an', '-f', 'null', '-').stdout.decode(errors='replace')
    cuts = len(re.findall(r'pts_time:', log))
    return pictures, {'seconds': round(length, 1), 'cuts': cuts, 'seconds_per_shot': round(length / (cuts + 1), 1)}


def youtube_id(url):
    u = urllib.parse.urlsplit(url)
    host = (u.hostname or '').removeprefix('www.').removeprefix('m.').removeprefix('music.')
    found = u.path.strip('/').split('/')[0] if host == 'youtu.be' else urllib.parse.parse_qs(u.query).get('v', [''])[0] or \
        (re.findall(r'^/(?:shorts|embed|live)/([\w-]+)', u.path) or [''])[0] if host == 'youtube.com' else ''
    return found if re.fullmatch(r'[\w-]{11}', found) else None


def stills(video):
    """The cover and the three moments (about 25, 50 and 75%) YouTube shows publicly for a video, and its title."""
    from PIL import Image
    about = json.loads(fetch('https://www.youtube.com/oembed?format=json&url=' + urllib.parse.quote(f'https://www.youtube.com/watch?v={video}', safe='')))
    pictures = []
    for name in ('0', '1', '2', '3'):
        for size in ('maxres', 'hq'):
            file = {'0': 'maxresdefault', '1': 'maxres1', '2': 'maxres2', '3': 'maxres3'}[name] if size == 'maxres' else 'hqdefault' if name == '0' else f'hq{name}'
            try:
                pictures.append(Image.open(io.BytesIO(fetch(f'https://i.ytimg.com/vi/{video}/{file}.jpg'))).convert('RGB'))
                break
            except urllib.error.HTTPError:
                continue
    return pictures, {'title': about.get('title'), 'channel': about.get('author_name')}


def sheet(rows, file):
    """One row per release or video: its name, its pictures, its main colours."""
    from PIL import Image, ImageDraw, ImageFont
    h, gap, names = 170, 8, 24
    try:
        font = ImageFont.truetype(str(next((Path(__file__).resolve().parents[1] / 'fonts').rglob('*.ttf'))), 15)
    except (StopIteration, OSError):
        font = ImageFont.load_default()
    drawn = [[im.resize((max(1, round(im.width * h / im.height)), h)) for im in r['pictures']] for r in rows]
    width = max(sum(im.width + gap for im in d) for d in drawn) + gap + 60
    page = Image.new('RGB', (max(width, 700), (h + names + gap) * len(rows) + gap), '#1d1e22')
    pen, y = ImageDraw.Draw(page), gap
    for r, d in zip(rows, drawn):
        pen.text((gap, y + 2), r['label'], fill='#ffffff', font=font)
        x = gap
        for im in d:
            page.paste(im, (x, y + names))
            x += im.width + gap
        for n, c in enumerate(r['numbers']['colours']):
            pen.rectangle((x, y + names + n * h // 6, x + 40, y + names + (n + 1) * h // 6), fill=c)
        y += h + names + gap
    page.save(file, quality=88)


def lookup(artist, title, out, mbid=None, country='US', videos=8, covers=6, previews=4):
    from PIL import Image
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    notes, who = [], [{'id': mbid}] if mbid else []
    try:
        who = who or candidates(artist, title)
        about = record(who[0]['id']) if who else None
    except (OSError, ValueError, KeyError) as e:
        about = None
        notes.append(f'MusicBrainz did not answer ({e}); find the genres, releases and links by searching the web')
    sure = bool(mbid or (who and (who[0]['has_the_song'] or len(who) == 1)))
    name = about['name'] if about else artist
    if who and not sure:
        notes.append('several artists have this name and none was matched by the song: check which one it is, then run again with --id')
    if not who and not notes:
        notes.append('no artist of this name in the catalogue: new, very small or misspelt. Search the web, then ask the user')
    lists = {}
    for key, entity, n in (('videos', 'musicVideo', videos), ('covers', 'album', covers)):
        try:
            lists[key] = apple(name, entity, n, country)
        except (OSError, ValueError) as e:
            lists[key] = []
            notes.append(f'Apple did not answer for {key} ({e})')
    rows = []
    # Studio videos say more about a world than concerts do: they get the previews first.
    live = re.compile(r'live|żywo|zywo|acoustic|akustycznie|session|tour|unplugged')
    moving = {id(v) for v in sorted((v for v in lists['videos'] if v['preview']), key=lambda v: bool(live.search(plain(v['title']) + ' ' + v['title'].casefold())))[:max(0, previews)]}
    for v in lists['videos']:
        pictures, more = [], {}
        try:
            pictures.append(Image.open(io.BytesIO(fetch(v['picture']))).convert('RGB'))
            if id(v) in moving:
                with tempfile.NamedTemporaryFile(suffix='.m4v') as f:   # a public preview of about 30 s, watched and thrown away
                    f.write(fetch(v['preview'], 80_000_000))
                    f.flush()
                    extra, more = film(f.name, 5)
                pictures += extra
            pictures = [bare(p) for p in pictures]
        except (OSError, ValueError) as e:
            notes.append(f"{v['title']}: no picture ({e})")
        if pictures:
            v['numbers'] = {**numbers(pictures), **({'preview': more} if more else {})}
            rows.append({'label': f"{v['date'][:4]}  {v['title']}" + (f"   {more['seconds_per_shot']} s per shot in the preview" if more else ''), 'pictures': pictures, 'numbers': v['numbers']})
    if rows:
        sheet(rows, out / 'videos.jpg')
    art = []
    for c in lists['covers']:
        try:
            pic = Image.open(io.BytesIO(fetch(c['picture']))).convert('RGB')
        except (OSError, ValueError):
            continue
        c['numbers'] = numbers([pic])
        art.append({'label': f"{c['date'][:4]}  {c['title']}", 'pictures': [pic], 'numbers': c['numbers']})
    if art:
        sheet(art, out / 'covers.jpg')
    result = {'asked': {'artist': artist, 'title': title, 'on': time.strftime('%Y-%m-%d')}, 'sure_who_it_is': sure, 'artist': about, 'same_name': who[:6] if not mbid else [],
              'videos': lists['videos'], 'covers': lists['covers'], 'sheets': [str(out / f) for f, r in (('videos.jpg', rows), ('covers.jpg', art)) if r], 'notes': notes}
    (out / 'artist.json').write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    return result


def watch(sources, out):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    rows, table = [], []
    for s in sources:
        video = youtube_id(s) if s.startswith('http') else None
        try:
            if video:
                pictures, about = stills(video)
            elif s.startswith('http'):
                raise ValueError('only YouTube links and your own files; look at other pages in the browser')
            else:
                pictures, about = film(s, 8)
                about['title'] = Path(s).name
        except (OSError, ValueError) as e:
            table.append({'source': s, 'problem': str(e)})
            continue
        pictures = [bare(p) for p in pictures]
        row = {'source': s, **about, **numbers(pictures)}
        table.append(row)
        rows.append({'label': row['title'] + (f"   {row['seconds_per_shot']} s per shot" if 'seconds_per_shot' in row else ''), 'pictures': pictures, 'numbers': row})
    if rows:
        sheet(rows, out / 'watched.jpg')
    (out / 'watched.json').write_text(json.dumps(table, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    return {'sheet': str(out / 'watched.jpg') if rows else None, 'videos': table}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='do', required=True)
    a = sub.add_parser('identify')
    a.add_argument('file', type=Path)
    a.add_argument('--out', type=Path)
    a = sub.add_parser('lookup')
    a.add_argument('artist')
    a.add_argument('title', nargs='?')
    a.add_argument('--out', type=Path, required=True)
    a.add_argument('--id', help='the MusicBrainz id, when several artists share the name')
    a.add_argument('--country', default='US', help="two letters: the artist's own country often has more of their videos")
    a.add_argument('--previews', type=int, default=4, help='how many public previews to look at in motion (0: stills only)')
    a = sub.add_parser('watch')
    a.add_argument('source', nargs='+')
    a.add_argument('--out', type=Path, required=True)
    a = p.parse_args(argv)
    if a.do == 'identify':
        result = identify(a.file, a.out)
    elif a.do == 'lookup':
        if not re.fullmatch('[A-Za-z]{2}', a.country):
            p.error('--country takes two letters, such as PL')
        result = lookup(a.artist, a.title, a.out, a.id, a.country.upper(), previews=a.previews)
    else:
        result = watch(a.source, a.out)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main())
