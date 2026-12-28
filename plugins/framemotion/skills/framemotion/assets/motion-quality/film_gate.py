#!/usr/bin/env python3
"""Film gate: a workprint on the music's clock, a before/after sheet, and the measured check of a delivered file.

  workprint FRAMES_DIR --audio MUSIC --out workprint.mp4 [--size 540x960] [--fps 30] [--duration S]
            Stills (file names start with their time in seconds, e.g. 003.50-hook.png) cut over the
            accepted music on one clock. Each still holds until the next one's time; the film is exactly
            as long as the music (or --duration). Kept unchanged as the baseline for later passes.
  compare   BEFORE.mp4 AFTER.mp4 --out sheet.png [--times 0,1.5,3] [--every 2]
            The same moments of two passes side by side (left before, right after), one row per time.
  siblings  NEW OLDER... --out sheet.png [--columns 8]
            The new film (or its folder of key frames, before anything is animated) above the earlier ones,
            one row each, in grey: without colour it shows when a new film is the last one again.
  deliver   FILM.mp4 [--duration S] [--size WxH] [--fps N] [--no-audio] [--lufs -14] [--lufs-tol 1]
            [--true-peak-max -1] [--av-tol S] [--source-audio MASTER.wav] [--json REPORT.json]
            Measures the delivered file itself: it decodes in full without errors, its length (and size,
            frame rate) is what the plan says, picture and sound start together and end together, and
            the sound has headroom (integrated loudness and true peak, measured after encoding: AAC can
            peak higher than the WAV it came from). Exit 0 when every check passes, 1 when one fails.
  sound     FILM [--scenes hook=0-1.5,turn=1.5-6,end=6-9] [--waveform wave.png] [--json REPORT.json]
            The sound of each scene on its own: integrated loudness, true peak, clipping and silent
            stretches, plus a warning where loudness jumps between neighbouring scenes. A film-wide
            number hides a scene that is too quiet or a hit that clips. Exit 1 on clipping or no sound.

Uses only the Python standard library and an installed ffmpeg/ffprobe. Installs nothing, reads no network.
FrameCore's own code; the working method behind it is adapted in our own words from make-the-film by
James Dimachkie (Apache-2.0, commit 95450e856f78e34f78905f3f156f1a5b7d5d7ed6). The per-scene sound
report follows an idea from fframes by Dmitriy Kovalenko (MIT, commit 8309eb9c90d8fd38e21999422994394cc471cb1b);
no fframes code is used.
"""
import argparse
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction

NOT_CHECKED = [
    'how it sounds (balance, masking, feel): measured here, not heard; say so when you deliver',
    'the picture by eye: decode frames from this same file (critic.py packet FILE) at the first and last '
    'frame, both sides of every cut, the fastest motion at full size and every small text',
]


def fail(message, code=2):
    print(f'film_gate: {message}', file=sys.stderr)
    sys.exit(code)


def tools():
    ffmpeg, ffprobe = shutil.which('ffmpeg'), shutil.which('ffprobe')
    if not ffmpeg or not ffprobe:
        fail('ffmpeg and ffprobe are needed; this tool installs nothing')
    return ffmpeg, ffprobe


def run(args):
    return subprocess.run(args, capture_output=True, text=True)


def probe(path):
    _, ffprobe = tools()
    result = run([ffprobe, '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(path)])
    if result.returncode != 0:
        return None
    return json.loads(result.stdout or '{}')


def frame_rate(text):
    try:
        value = Fraction(text)
        if value <= 0 or max(value.numerator, value.denominator) > 2**31 - 1:
            raise ValueError
        return value
    except (ValueError, ZeroDivisionError):
        raise argparse.ArgumentTypeError('use a positive frame rate such as 30 or 30000/1001')


def rate(text):
    if not text or text in ('0/0', 'N/A'):
        return None
    if '/' in text:
        num, den = text.split('/', 1)
        return float(num) / float(den) if float(den) else None
    return float(text)


def num(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def size_of(text):
    match = re.fullmatch(r'(\d+)x(\d+)', text or '')
    if not match:
        fail(f'size must look like 540x960, got {text!r}')
    return int(match.group(1)), int(match.group(2))


# ---------------------------------------------------------------- loudness

def loudness(path, stream='0:a:0'):
    """Integrated loudness (LUFS) and true peak (dBTP) of one audio stream, from ffmpeg's ebur128 summary."""
    ffmpeg, _ = tools()
    result = run([ffmpeg, '-hide_banner', '-nostats', '-i', str(path), '-map', stream,
                  '-af', 'ebur128=peak=true', '-f', 'null', '-'])
    text = result.stderr
    summary = text[text.rfind('Summary:'):] if 'Summary:' in text else ''
    lufs = re.search(r'I:\s*(-?inf|-?[\d.]+)\s*LUFS', summary)
    peak = re.search(r'True peak:\s*Peak:\s*(-?inf|-?[\d.]+)\s*dBFS', summary)

    def val(m):
        if not m:
            return None
        return float('-inf') if 'inf' in m.group(1) else float(m.group(1))
    return val(lufs), val(peak)


# ---------------------------------------------------------------- deliver

def check(checks, name, ok, text, value=None, expected=None, status=None):
    checks.append({'name': name, 'status': status or ('pass' if ok else 'fail'), 'value': value,
                   'expected': expected, 'text': text})


def deliver(args):
    film = pathlib.Path(args.film)
    if not film.is_file():
        fail(f'no file at {film}')
    ffmpeg, _ = tools()
    checks = []
    info = probe(film)
    if not info:
        check(checks, 'decode', False, 'ffprobe cannot read the file: it is not a playable film')
        return report(args, film, checks)
    streams = info.get('streams', [])
    video = next((s for s in streams if s.get('codec_type') == 'video'), None)
    audio = next((s for s in streams if s.get('codec_type') == 'audio'), None)
    if not video:
        check(checks, 'decode', False, 'no video stream')
        return report(args, film, checks)

    # 1. it decodes in full
    maps = ['-map', '0:v:0'] + (['-map', '0:a:0'] if audio else [])
    result = run([ffmpeg, '-v', 'error', '-xerror', '-i', str(film), *maps, '-f', 'null', '-'])
    errors = [line for line in result.stderr.splitlines() if line.strip()]
    check(checks, 'decode', result.returncode == 0 and not errors,
          'decodes from first frame to last without errors' if result.returncode == 0 and not errors
          else 'decoding reported: ' + '; '.join(errors[:3] or [f'exit code {result.returncode}']),
          value=len(errors))

    fps = rate(video.get('avg_frame_rate')) or rate(video.get('r_frame_rate'))
    frame = 1.0 / fps if fps else 0.04
    vdur = num(video.get('duration')) or num(info.get('format', {}).get('duration'))

    # 2. size, frame rate, length
    if args.size:
        want = size_of(args.size)
        got = (int(video.get('width', 0)), int(video.get('height', 0)))
        check(checks, 'size', got == want, f'frame {got[0]}x{got[1]}', value=f'{got[0]}x{got[1]}', expected=args.size)
    if args.fps:
        expected = args.fps
        if isinstance(expected, Fraction):
            reported = video.get('avg_frame_rate') if rate(video.get('avg_frame_rate')) else video.get('r_frame_rate')
            ok = fps is not None and Fraction(reported) == expected
            expected = str(expected)
        else:
            ok = fps is not None and abs(fps - expected) < 0.01
        check(checks, 'fps', ok, f'{fps:.3f} fps' if fps else 'frame rate unknown', value=fps, expected=expected)
    if args.duration is not None:
        tol = frame + 1e-3
        ok = vdur is not None and abs(vdur - args.duration) <= tol
        check(checks, 'length', ok,
              f'picture lasts {vdur:.3f} s, plan {args.duration:.3f} s (tolerance one frame, {tol:.3f} s)'
              if vdur is not None else 'picture length unknown', value=vdur, expected=args.duration)
    else:
        check(checks, 'length', True, f'picture lasts {vdur:.3f} s (no planned length given)' if vdur else
              'picture length unknown', value=vdur, status='not_run' if vdur is None else 'pass')

    # 3. sound present (or absent on purpose), aligned with the picture
    if args.no_audio:
        check(checks, 'audio', audio is None, 'silent delivery as planned' if audio is None
              else 'the plan says no sound, but the file has an audio stream')
        return report(args, film, checks, fps=fps, vdur=vdur)
    if not audio:
        check(checks, 'audio', False, 'no audio stream; pass --no-audio when the film is silent on purpose')
        return report(args, film, checks, fps=fps, vdur=vdur)
    av_tol = args.av_tol if args.av_tol is not None else max(frame, 0.05)
    vstart, astart = num(video.get('start_time')) or 0.0, num(audio.get('start_time')) or 0.0
    check(checks, 'av start', abs(astart - vstart) <= av_tol,
          f'sound starts {1000 * (astart - vstart):+.0f} ms from the picture (tolerance {1000 * av_tol:.0f} ms)',
          value=round(astart - vstart, 4), expected=0.0)
    adur = num(audio.get('duration'))
    if adur is not None and vdur is not None:
        check(checks, 'av end', abs((astart + adur) - (vstart + vdur)) <= av_tol,
              f'sound ends {1000 * ((astart + adur) - (vstart + vdur)):+.0f} ms from the picture '
              f'(tolerance {1000 * av_tol:.0f} ms)', value=round((astart + adur) - (vstart + vdur), 4), expected=0.0)
    else:
        check(checks, 'av end', False, 'sound or picture length unknown', status='not_run')

    # 4. headroom, measured on the delivered file
    lufs, tp = loudness(film)
    if lufs is None or tp is None:
        check(checks, 'loudness', False, 'ffmpeg ebur128 gave no summary', status='not_run')
    elif lufs == float('-inf') or lufs <= -69.0:
        check(checks, 'loudness', False, 'the sound track is silent', value=lufs, expected=args.lufs)
    else:
        lo, hi = args.lufs - args.lufs_tol, args.lufs + args.lufs_tol
        check(checks, 'loudness', lo <= lufs <= hi, f'{lufs:.1f} LUFS integrated, target {args.lufs:.1f} ± {args.lufs_tol:.1f}',
              value=lufs, expected=args.lufs)
        check(checks, 'true peak', tp <= args.true_peak_max,
              f'{tp:.1f} dBTP after encoding, ceiling {args.true_peak_max:.1f}', value=tp, expected=args.true_peak_max)
    if args.source_audio:
        src = pathlib.Path(args.source_audio)
        if not src.is_file():
            fail(f'no source audio at {src}')
        _, src_tp = loudness(src)
        if src_tp is not None and tp is not None and tp != float('-inf'):
            rise = tp - src_tp
            check(checks, 'encode rise', True, f'true peak {src_tp:.1f} dBTP in the source, {tp:.1f} in the file '
                  f'({rise:+.1f} dB from encoding)', value=round(rise, 2),
                  status='warn' if rise > 0.5 else 'pass')
    return report(args, film, checks, fps=fps, vdur=vdur)


def report(args, film, checks, fps=None, vdur=None):
    failed = [c for c in checks if c['status'] == 'fail']
    verdict = 'fail' if failed else 'pass'
    out = {'tool': 'film_gate deliver', 'file': str(film), 'verdict': verdict, 'fps': fps,
           'duration_s': vdur, 'checks': checks, 'not_checked': NOT_CHECKED}
    for c in checks:
        print(f"[{c['status']:7}] {c['name']}: {c['text']}")
    print(f'verdict: {verdict.upper()}' + (f" ({', '.join(c['name'] for c in failed)})" if failed else ''))
    print('not checked here: ' + ' | '.join(NOT_CHECKED))
    if args.json:
        pathlib.Path(args.json).write_text(json.dumps(out, indent=2) + '\n')
    sys.exit(1 if failed else 0)


# ---------------------------------------------------------------- sound per scene

SILENCE_DB = -50.0   # below this a stretch counts as silent
SILENCE_MIN = 0.3    # seconds; shorter gaps are rhythm, not silence
CLIP_DB = -0.1       # sample peak at or above this is clipping
JUMP_LU = 8.0        # loudness change between neighbouring scenes worth a look


def ranges(text, duration):
    """'hook=0-1.5,1.5-3' -> [(name, start, end)]; the whole film when empty."""
    if not text:
        return [('film', 0.0, duration)]
    out = []
    for index, part in enumerate(text.split(',')):
        name, _, span = part.rpartition('=')
        match = re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*', span)
        if not match:
            fail(f'a scene range looks like name=0-1.5 or 0-1.5, got {part!r}')
        start, end = float(match.group(1)), float(match.group(2))
        if end <= start:
            fail(f'scene {part!r} ends before it starts')
        if end > duration + 0.05:
            fail(f'scene {part!r} ends after the film ({duration:.2f} s)')
        out.append((name.strip() or f'scene {index + 1}', start, min(end, duration)))
    return out


def scene_sound(film, start, end):
    ffmpeg, _ = tools()
    span = ['-ss', f'{start:.3f}', '-t', f'{end - start:.3f}', '-i', str(film), '-map', '0:a:0']
    result = run([ffmpeg, '-hide_banner', '-nostats', *span,
                  '-af', f'astats=measure_overall=Peak_level:measure_perchannel=none,ebur128=peak=true,'
                         f'silencedetect=noise={SILENCE_DB}dB:d={SILENCE_MIN}', '-f', 'null', '-'])
    text = result.stderr
    summary = text[text.rfind('Summary:'):] if 'Summary:' in text else ''
    lufs = re.search(r'I:\s*(-?inf|-?[\d.]+)\s*LUFS', summary)
    peak = re.search(r'True peak:\s*Peak:\s*(-?inf|-?[\d.]+)\s*dBFS', summary)
    sample = re.findall(r'Peak level dB:\s*(-?inf|-?[\d.]+)', text)
    value = lambda m: None if not m or 'inf' in m else float(m)
    loud = value(lufs.group(1) if lufs else None)
    if loud is not None and loud <= -69.0:   # ebur128 reports -70 for gated silence
        loud = None
    sample_peak = value(sample[-1]) if sample else None
    silence, opened = [], None
    for kind, at in re.findall(r'silence_(start|end):\s*(-?[\d.]+)', text):
        at = max(0.0, float(at))
        if kind == 'start':
            opened = at
        elif opened is not None:
            silence.append([round(start + opened, 2), round(start + at, 2)])
            opened = None
    if opened is not None:
        silence.append([round(start + opened, 2), round(end, 2)])
    return {'lufs': loud, 'true_peak': value(peak.group(1) if peak else None), 'sample_peak': sample_peak,
            'clipping': sample_peak is not None and sample_peak >= CLIP_DB, 'silence': silence}


def sound(args):
    film = pathlib.Path(args.film)
    if not film.is_file():
        fail(f'no file at {film}')
    info = probe(film)
    if not info:
        fail(f'ffprobe cannot read {film}')
    if not any(s.get('codec_type') == 'audio' for s in info.get('streams', [])):
        print(f'film_gate sound: {film.name} has no audio stream')
        sys.exit(1)
    duration = num(info.get('format', {}).get('duration')) or 0.0
    scenes, warnings = [], []
    for name, start, end in ranges(args.scenes, duration):
        scenes.append({'name': name, 'start': round(start, 3), 'end': round(end, 3), **scene_sound(film, start, end)})
    previous = None
    for scene in scenes:
        if scene['lufs'] is None:
            continue
        if previous and abs(scene['lufs'] - previous['lufs']) >= JUMP_LU:
            warnings.append({'check': 'jump', 'scene': scene['name'],
                             'text': f"{previous['name']} {previous['lufs']:.1f} LUFS -> {scene['name']} {scene['lufs']:.1f} LUFS: "
                                     'a jump this large is either the point of the cut or a mixing mistake'})
        previous = scene
    for scene in scenes:
        if scene['silence'] and scene['lufs'] is not None:
            spans = ', '.join(f'{a:g}-{b:g} s' for a, b in scene['silence'])
            warnings.append({'check': 'silence', 'scene': scene['name'], 'text': f'silent {spans}: intended?'})
    clipped = [s['name'] for s in scenes if s['clipping']]
    verdict = 'fail' if clipped else 'pass'
    fmt = lambda v, unit: 'silent' if v is None else f'{v:.1f} {unit}'
    for s in scenes:
        print(f"{s['name']:>12} {s['start']:6.2f}-{s['end']:<6.2f} s  loudness {fmt(s['lufs'], 'LUFS'):>11}  "
              f"true peak {fmt(s['true_peak'], 'dBTP'):>11}" + ('  CLIPPING' if s['clipping'] else ''))
    for w in warnings:
        print(f"[warn] {w['check']} {w['scene']}: {w['text']}")
    if args.waveform:
        ffmpeg, _ = tools()
        made = run([ffmpeg, '-v', 'error', '-y', '-i', str(film), '-filter_complex',
                    'showwavespic=s=1600x240:split_channels=0', '-frames:v', '1', str(args.waveform)])
        if made.returncode != 0:
            fail('could not draw the waveform: ' + made.stderr.strip()[-300:], code=1)
        print(f'waveform: {args.waveform}')
    print(f'verdict: {verdict.upper()}' + (f" (clipping in {', '.join(clipped)})" if clipped else ''))
    print('not checked here: how it sounds (balance, masking, feel); measured, not heard')
    if args.json:
        pathlib.Path(args.json).write_text(json.dumps({'tool': 'film_gate sound', 'file': str(film), 'verdict': verdict,
                                                       'scenes': scenes, 'warnings': warnings}, indent=2) + '\n')
    sys.exit(1 if clipped else 0)


# ---------------------------------------------------------------- workprint

STILL = re.compile(r'^(\d+(?:\.\d+)?)')
IMAGES = {'.png', '.jpg', '.jpeg', '.webp'}


def stills(folder):
    items = []
    for path in sorted(pathlib.Path(folder).iterdir()):
        if path.suffix.lower() not in IMAGES:
            continue
        match = STILL.match(path.stem)
        if not match:
            fail(f'{path.name}: a still\'s name starts with its time in seconds, e.g. 003.50-hook.png')
        items.append((float(match.group(1)), path))
    items.sort(key=lambda item: item[0])
    if not items:
        fail(f'no stills in {folder}')
    times = [t for t, _ in items]
    if len(set(times)) != len(times):
        fail('two stills share one time')
    return items


def media_length(path):
    info = probe(path)
    value = num((info or {}).get('format', {}).get('duration'))
    if value is None:
        fail(f'cannot read the length of {path}')
    return value


def workprint(args):
    ffmpeg, _ = tools()
    items = stills(args.frames)
    audio = pathlib.Path(args.audio) if args.audio else None
    if audio and not audio.is_file():
        fail(f'no audio at {audio}')
    total = args.duration if args.duration is not None else (media_length(audio) if audio else None)
    if total is None:
        fail('give --audio (the accepted music) or --duration')
    out = pathlib.Path(args.out)
    if out.exists():
        fail(f'{out} exists: a workprint is kept unchanged, write a new file')
    if items[0][0] > 0:
        fail(f'the first still starts at {items[0][0]} s; the workprint starts at 0')
    if items[-1][0] >= total:
        fail(f'a still starts at {items[-1][0]} s, after the end of the film ({total:.3f} s)')
    w, h = size_of(args.size)
    fps = args.fps
    def boundary(seconds):
        return int(Fraction(str(seconds)) * fps + Fraction(1, 2))

    total_frames = boundary(total)
    with tempfile.TemporaryDirectory() as tmp:
        listing = pathlib.Path(tmp) / 'stills.txt'
        lines = []
        for i, (start, path) in enumerate(items):
            end = items[i + 1][0] if i + 1 < len(items) else total
            # cut on whole frames of the film's clock so the stills land where the plan puts them
            frames = boundary(end) - boundary(start)
            if frames < 1:
                fail(f'{path.name} has no frame at {fps} fps')
            # The concat demuxer otherwise timestamps stills at 25 fps before the fps filter.
            lines.append(f"file '{path.resolve()}'\noption framerate {fps}\nduration {float(frames / fps):.6f}")
        lines.append(f"file '{items[-1][1].resolve()}'\noption framerate {fps}")
        listing.write_text('\n'.join(lines) + '\n')
        vf = (f'scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,'
              f'setsar=1,fps={fps},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,'
              'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv')
        cmd = [ffmpeg, '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(listing)]
        if audio:
            cmd += ['-i', str(audio)]
        cmd += ['-vf', vf, '-frames:v', str(total_frames), '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast',
                '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
        if audio:
            cmd += ['-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k', '-af', f'apad,atrim=0:{total}']
        cmd += ['-movflags', '+faststart', str(out)]
        result = run(cmd)
    if result.returncode != 0 or not out.is_file():
        fail('ffmpeg could not write the workprint: ' + result.stderr.strip()[-400:], code=1)
    print(f'workprint: {out} ({len(items)} stills, {total:.3f} s at {fps} fps, {w}x{h}'
          + (', with sound)' if audio else ', silent)'))
    print('keep it unchanged; compare later passes with: film_gate.py compare workprint.mp4 new.mp4 --out sheet.png')


# ---------------------------------------------------------------- compare

def compare(args):
    ffmpeg, _ = tools()
    before, after = pathlib.Path(args.before), pathlib.Path(args.after)
    for path in (before, after):
        if not path.is_file():
            fail(f'no file at {path}')
    length = min(media_length(before), media_length(after))
    if args.times:
        times = [float(t) for t in args.times.split(',') if t.strip()]
    else:
        times, t = [], 0.0
        while t < length - 1e-6:
            times.append(round(t, 3))
            t += args.every
    times = [t for t in times if 0 <= t < length]
    if not times:
        fail('no time inside both films')
    out = pathlib.Path(args.out)
    with tempfile.TemporaryDirectory() as tmp:
        rows = []
        for i, t in enumerate(times):
            pair = []
            for j, path in enumerate((before, after)):
                target = pathlib.Path(tmp) / f'{i:03d}-{j}.png'
                run([ffmpeg, '-v', 'error', '-ss', f'{t:.3f}', '-i', str(path), '-frames:v', '1',
                     '-vf', f'scale=-2:{args.height}', '-y', str(target)])
                if not target.is_file():
                    fail(f'could not decode {path.name} at {t:.3f} s', code=1)
                pair.append(target)
            row = pathlib.Path(tmp) / f'row-{i:03d}.png'
            run([ffmpeg, '-v', 'error', '-i', str(pair[0]), '-i', str(pair[1]), '-filter_complex',
                 '[0][1]hstack=inputs=2,pad=iw+12:ih+12:6:6:white',
                 '-y', str(row)])
            if not row.is_file():
                fail('could not join the pair', code=1)
            rows.append(row)
        inputs = []
        for row in rows:
            inputs += ['-i', str(row)]
        stack = ''.join(f'[{k}]' for k in range(len(rows))) + f'vstack=inputs={len(rows)}' if len(rows) > 1 else 'null'
        result = run([ffmpeg, '-v', 'error', *inputs, '-filter_complex', stack, '-frames:v', '1', '-y', str(out)])
    if result.returncode != 0 or not out.is_file():
        fail('could not write the sheet: ' + result.stderr.strip()[-300:], code=1)
    print(f'sheet: {out} (left {before.name}, right {after.name}; rows at ' + ', '.join(f'{t:g} s' for t in times) + ')')


STILL_SUFFIXES = ('.png', '.jpg', '.jpeg', '.webp')
SIBLING_QUESTIONS = [
    'who is in it: the same figure (proportions, face, clothes) or the same kind of hero',
    'how it is framed: the same shot size, number of figures and place on the frame',
    'how it is built: the same order of events, turn and ending',
]


def board_order(path):
    """Sort workprint times and numbered poses like frame-9.png before frame-10.png."""
    parts = re.split(r'(\d+(?:\.\d+)?)', path.stem)
    return tuple(Fraction(part) if i % 2 else part for i, part in enumerate(parts)), path.name


def siblings(args):
    ffmpeg, _ = tools()
    if args.columns < 2 or args.height < 40:
        fail('--columns needs at least 2 and --height at least 40')
    out = pathlib.Path(args.out)
    sources = [pathlib.Path(item) for item in [args.new, *args.older]]
    if out.resolve() in [path.resolve() for path in sources]:
        fail('--out would overwrite an input')
    width = max(2, round(args.height * 9 / 16))
    fit = (f'scale={width}:{args.height}:force_original_aspect_ratio=decrease,'
           f'pad={width}:{args.height}:(ow-iw)/2:(oh-ih)/2:gray,format=gray')
    with tempfile.TemporaryDirectory() as tmp:
        rows = []
        for r, path in enumerate(sources):
            if path.is_dir():
                stills = sorted((p for p in path.iterdir() if p.suffix.lower() in STILL_SUFFIXES), key=board_order)
                if not stills:
                    fail(f'no stills (png, jpg, webp) in {path}')
                count = min(args.columns, len(stills))
                # The first and last poses show what changed, even on a board longer than the row.
                step = (len(stills) - 1) / max(1, count - 1)
                picks = [(stills[round(k * step)], None) for k in range(count)]
            elif path.is_file():
                length = media_length(path)
                picks = [(path, length * (k + 0.5) / args.columns) for k in range(args.columns)]
            else:
                fail(f'nothing at {path}')
            cells = []
            for c in range(args.columns):
                cell = pathlib.Path(tmp) / f'{r:02d}-{c:02d}.png'
                if c < len(picks):
                    source, at = picks[c]
                    seek = [] if at is None else ['-ss', f'{at:.3f}']
                    run([ffmpeg, '-v', 'error', *seek, '-i', str(source), '-frames:v', '1', '-vf', fit, '-y', str(cell)])
                    if not cell.is_file():
                        fail(f'could not read a picture from {source}', code=1)
                else:
                    # Set the format in the source. A 4:2:0 blank rounds the default
                    # width from 135 to 134, so rows with different gaps cannot stack.
                    run([ffmpeg, '-v', 'error', '-f', 'lavfi', '-i', f'color=c=gray:s={width}x{args.height},format=yuv444p',
                         '-frames:v', '1', '-vf', 'format=gray', '-y', str(cell)])
                cells.append(cell)
            row = pathlib.Path(tmp) / f'row-{r:02d}.png'
            inputs = [part for cell in cells for part in ('-i', str(cell))]
            stack = ''.join(f'[{k}]' for k in range(len(cells))) + f'hstack=inputs={len(cells)},pad=iw:ih+10:0:0:white'
            run([ffmpeg, '-v', 'error', *inputs, '-filter_complex', stack, '-frames:v', '1', '-y', str(row)])
            if not row.is_file():
                fail('could not join a row', code=1)
            rows.append(row)
        inputs = [part for row in rows for part in ('-i', str(row))]
        stack = ''.join(f'[{k}]' for k in range(len(rows))) + f'vstack=inputs={len(rows)}'
        result = run([ffmpeg, '-v', 'error', *inputs, '-filter_complex', stack, '-frames:v', '1', '-y', str(out)])
    if result.returncode != 0 or not out.is_file():
        fail('could not write the sheet: ' + result.stderr.strip()[-300:], code=1)
    print(f'sheet: {out} (rows from the top: new {sources[0]}, then ' + ', '.join(str(path) for path in sources[1:]) + ')')
    print('Look at it and answer for each earlier film:')
    for question in SIBLING_QUESTIONS:
        print(f'- {question}?')
    print('Two of three the same: change the direction, unless the user asked for a series.')


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest='command', required=True)
    d = sub.add_parser('deliver', help='measure a delivered film')
    d.add_argument('film')
    d.add_argument('--duration', type=float)
    d.add_argument('--size')
    d.add_argument('--fps', type=lambda text: frame_rate(text) if '/' in text else float(frame_rate(text)),
                   help='decimal label or exact fraction such as 30000/1001')
    d.add_argument('--no-audio', action='store_true')
    d.add_argument('--lufs', type=float, default=-14.0)
    d.add_argument('--lufs-tol', type=float, default=1.0)
    d.add_argument('--true-peak-max', type=float, default=-1.0)
    d.add_argument('--av-tol', type=float)
    d.add_argument('--source-audio')
    d.add_argument('--json')
    w = sub.add_parser('workprint', help='stills over the music on one clock')
    w.add_argument('frames')
    w.add_argument('--audio')
    w.add_argument('--out', required=True)
    w.add_argument('--size', default='540x960')
    w.add_argument('--fps', type=frame_rate, default=30, help='frame rate, e.g. 30 or 30000/1001')
    w.add_argument('--duration', type=float)
    c = sub.add_parser('compare', help='the same moments of two passes side by side')
    c.add_argument('before')
    c.add_argument('after')
    c.add_argument('--out', required=True)
    c.add_argument('--times')
    c.add_argument('--every', type=float, default=2.0)
    c.add_argument('--height', type=int, default=360)
    b = sub.add_parser('siblings', help='a new film or board above earlier films, in grey')
    b.add_argument('new', help='a film, or a folder of key frames')
    b.add_argument('older', nargs='+', help='earlier films or folders of key frames')
    b.add_argument('--out', required=True)
    b.add_argument('--columns', type=int, default=8)
    b.add_argument('--height', type=int, default=240)
    so = sub.add_parser('sound', help='loudness, peaks, clipping and silence of each scene')
    so.add_argument('film')
    so.add_argument('--scenes')
    so.add_argument('--waveform')
    so.add_argument('--json')
    args = parser.parse_args(argv)
    {'deliver': deliver, 'sound': sound, 'workprint': workprint, 'compare': compare,
     'siblings': siblings}[args.command](args)


if __name__ == '__main__':
    main()
