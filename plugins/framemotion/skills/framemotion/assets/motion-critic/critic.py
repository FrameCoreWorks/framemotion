#!/usr/bin/env python3
"""Briefed critic and verifier for a rendered motion stage.

A solo review is a self-check. Helpers require explicit team choice and cost approval.

  packet  VIDEO --brief BRIEF --out DIR [--every 0.5] [--findings CRITIC.json (--same-timing | --at ID=SECONDS ...)]
          Cuts its own frames from the rendered file (every 0.5 s plus both sides of every detected cut),
          draws the safe zones on contact sheets and writes the reviewer's instructions. Only the brief and
          the file go in: no builder notes, plans or explanations. With --findings it prepares the verifier's
          packet for the critic's list instead of a fresh critique.
  record  --video VIDEO --stage N --critic CRITIC.json [--verifier VERIFIER.json] --log critic-log.jsonl
          Checks both answers, counts the rounds of that stage (at most two) and appends the round to the
          log (and a readable critic-log.md beside it). Exit 0 pass, 1 not passed yet, 2 invalid input or
          the round limit reached.

Standard library plus ffmpeg and ffprobe. No network.
"""
import argparse
import bisect
import datetime
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import sys

MAX_ROUNDS = 2
PASS_SCORE = 8
VERDICTS = ('fixed', 'partial', 'still_there', 'unverified')
SEVERITIES = ('error', 'warning')
# 9:16 defaults (owner rule 2026-12-02): text keeps out of the top 14 % and the bottom 35 %, 90 px from the sides
# at 1080 px width; elements without text keep out of the top 10 % and the bottom 20 %. They are defaults that a
# plan may change with a reason, so --text-zone overrides them.
VERTICAL_TEXT = (0.14, 0.35)
VERTICAL_ELEMENTS = (0.10, 0.20)
VERTICAL_SIDE_PX_AT_1080 = 90
# Other formats: the usual title-safe (10 %) and action-safe (5 %) margins.
OTHER_TEXT = (0.10, 0.10)
OTHER_ELEMENTS = (0.05, 0.05)
# Smallest readable text: 1/48 of the frame height, the threshold of motion-review's small-text check.
MIN_TEXT_FRACTION = 1 / 48
SHEET_COLUMNS = 4
SHEET_ROWS = 5


def fail(message, code=2):
    print(f'critic: {message}', file=sys.stderr)
    sys.exit(code)


def probe(video):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                          'stream=width,height,r_frame_rate:format=duration', '-of', 'json', str(video)],
                         capture_output=True, text=True)
    if out.returncode != 0:
        fail(f'ffprobe cannot read {video}: {out.stderr.strip()[:200]}')
    data = json.loads(out.stdout)
    stream = (data.get('streams') or [{}])[0]
    if 'width' not in stream:
        fail(f'{video} has no video stream')
    num, _, den = stream.get('r_frame_rate', '30/1').partition('/')
    fps = float(num) / float(den or 1) if float(den or 1) else 30.0
    return int(stream['width']), int(stream['height']), float(data['format']['duration']), fps


def zones(width, height, text_zone=None):
    vertical = height > width * 1.5
    text = text_zone or (VERTICAL_TEXT if vertical else OTHER_TEXT)
    elements = VERTICAL_ELEMENTS if vertical else OTHER_ELEMENTS
    side = round(VERTICAL_SIDE_PX_AT_1080 * width / 1080) if vertical else round(width * 0.05)
    return {
        'format': 'vertical' if vertical else 'other',
        'text': {'top_px': round(height * text[0]), 'bottom_px': round(height * text[1]), 'side_px': side,
                 'top_pct': round(text[0] * 100, 1), 'bottom_pct': round(text[1] * 100, 1)},
        'elements': {'top_px': round(height * elements[0]), 'bottom_px': round(height * elements[1]),
                     'top_pct': round(elements[0] * 100, 1), 'bottom_pct': round(elements[1] * 100, 1)},
        'min_text_px': round(height * MIN_TEXT_FRACTION),
        'overridden': bool(text_zone),
    }


def cut_times(video, threshold=0.3):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(video), '-an', '-vf',
                          f"select='gt(scene,{threshold})',showinfo", '-f', 'null', '-'],
                         capture_output=True, text=True)
    return sorted({round(float(t), 3) for t in re.findall(r'pts_time:([0-9.]+)', out.stderr)})


def sample_times(duration, fps, every):
    step = 1.0 / fps
    times = {}
    t = 0.0
    while t < duration - step / 2:
        times.setdefault(round(t, 3), 'grid')
        t += every
    times.setdefault(round(max(0.0, duration - step), 3), 'last frame')
    return times


def extract(video, time, target, last=False):
    # The last frame: seek near the end and keep the final decoded picture, because a seek to its exact time
    # can land past the stream and give nothing.
    seek = ['-sseof', '-0.5'] if last else ['-ss', f'{time:.3f}']
    keep = ['-update', '1'] if last else ['-frames:v', '1']
    out = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', *seek, '-i', str(video), *keep,
                          '-q:v', '3', '-y', str(target)], capture_output=True, text=True)
    return out.returncode == 0 and target.is_file()


def sheets(frames_dir, sheet_dir, z, height):
    sheet_dir.mkdir()
    t, e = z['text'], z['elements']
    # Red: no text above or below; yellow: nothing important above or below; side margins in red too.
    boxes = ','.join([
        f"drawbox=x=0:y=0:w=iw:h=ih*{t['top_px'] / height:.4f}:color=red@0.22:t=fill",
        f"drawbox=x=0:y=ih*{1 - t['bottom_px'] / height:.4f}:w=iw:h=ih*{t['bottom_px'] / height:.4f}:color=red@0.22:t=fill",
        f"drawbox=x=0:y=0:w=iw:h=ih*{e['top_px'] / height:.4f}:color=yellow@0.25:t=fill",
        f"drawbox=x=0:y=ih*{1 - e['bottom_px'] / height:.4f}:w=iw:h=ih*{e['bottom_px'] / height:.4f}:color=yellow@0.25:t=fill",
    ])
    per = SHEET_COLUMNS * SHEET_ROWS
    files = sorted(frames_dir.glob('*.jpg'))
    made = []
    for index in range(0, len(files), per):
        chunk = files[index:index + per]
        listing = sheet_dir / f'.list-{index // per + 1:02d}.txt'
        listing.write_text(''.join(f"file '{f.resolve()}'\nduration 1\n" for f in chunk))
        target = sheet_dir / f'sheet-{index // per + 1:02d}.jpg'
        rows = -(-len(chunk) // SHEET_COLUMNS)
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i',
                        str(listing), '-vf', f'scale=270:-2,{boxes},tile={SHEET_COLUMNS}x{rows}:padding=6:margin=6',
                        '-frames:v', '1', '-q:v', '3', '-y', str(target)], capture_output=True, text=True)
        listing.unlink()
        if target.is_file():
            made.append(target.name)
    return made


def digest(path):
    h = hashlib.sha256()
    try:
        with open(path, 'rb') as handle:
            for block in iter(lambda: handle.read(1024 * 1024), b''):
                h.update(block)
    except OSError as error:
        fail(str(error))
    return h.hexdigest()


def verification_frames(video, folder, times, findings, args, duration):
    """Use decoded frame indices so fractional-rate seeks cannot skip the target."""
    points = {f['id']: f['time'] for f in findings}
    if not args.same_timing:
        mapped = {}
        for item in args.at:
            name, _, value = item.rpartition('=')
            try:
                second = float(value)
            except ValueError:
                fail('use --at ID=SECONDS for each finding on the new timeline')
            if name in mapped:
                fail(f'duplicate target {name}')
            mapped[name] = second
        if mapped.keys() != points.keys():
            fail('confirm --same-timing or map every finding with --at ID=SECONDS')
        points = mapped
    probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                            'frame=best_effort_timestamp_time,duration_time:stream=duration', '-of', 'json', str(video)],
                           capture_output=True, text=True)
    try:
        info = json.loads(probe.stdout)
        pts = [float(f['best_effort_timestamp_time']) for f in info['frames']]
        duration = float(info['streams'][0].get('duration', duration))
    except (ValueError, KeyError, IndexError):
        fail('missing frame times, leave findings unverified')
    if probe.returncode or not pts or any(a >= b for a, b in zip(pts, pts[1:])):
        fail('cannot establish frame order')
    pts = [round(t - pts[0], 6) for t in pts]
    # A container may report an end before the last decoded picture.
    last_hold = float(info['frames'][-1].get('duration_time', 0))
    if last_hold > 0:
        duration = pts[-1] + last_hold

    def nearest(t):
        right = bisect.bisect_left(pts, t)
        if right == len(pts) or (right and t - pts[right - 1] <= pts[right] - t):
            return right - 1
        return right

    plan = {nearest(t): reason for t, reason in times.items() if reason != 'last frame' and t <= pts[-1]}
    plan.setdefault(len(pts) - 1, 'last frame')
    targets = {}
    for name, second in points.items():
        if not (0 <= second <= pts[-1] or 0 <= second < duration):
            fail(f'{name} is outside this revision')
        center = nearest(second)
        window = list(range(max(center - 1, 0), min(center + 2, len(pts))))
        targets[name] = window
        for i in window:
            plan.setdefault(i, 'finding')
    # Select once in presentation order. Count and check every required image.
    indices = sorted(plan)
    expr = '+'.join(f'eq(n,{i})' for i in indices)
    result = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(video), '-map', '0:v:0', '-vf',
                             f"select='{expr}'", '-fps_mode', 'passthrough', '-q:v', '3', str(folder / '%06d.jpg')])
    if result.returncode or len(list(folder.glob('*.jpg'))) != len(indices):
        fail('incomplete verification frames, leave findings unverified')
    frames = []
    for number, i in enumerate(indices, 1):
        name = f'{number:06d}_t{pts[i]:011.6f}.jpg'
        (folder / f'{number:06d}.jpg').rename(folder / name)
        frames.append({'file': f'frames/{name}', 'time': pts[i], 'index': i, 'why': plan[i]})
    return frames, targets


CRITIC_TEXT = """# Craft review of the render

Use the brief (`brief.md`) and the rules below to check the sampled frames from the render.
Do not ask for or read the builder's plan, notes or explanations. Judge what a viewer sees.

## What to look at

- `sheets/`: every frame in time order ({count} frames, every {every} s plus both sides of every cut), with the
  zones drawn in: red = no text here, yellow (the outer part of red) = nothing important at all.
- `frames/`: the same frames at full size; the file name holds the time. Open them at full size at text entrances
  and exits and at the cuts.

## Rules

- Frame {width}x{height}. Text stays out of the top {t_top} px ({t_top_pct} %) and the bottom {t_bottom} px
  ({t_bottom_pct} %) and at least {side} px from the sides. Elements without text stay out of the top {e_top} px
  and the bottom {e_bottom} px.{override}
- Smallest readable text: letters at least {min_text} px tall (cap height); anything smaller is a finding.
- Text whole and readable long enough, nothing cut, overlapping or passing through anything, no text on text in
  a single frame at a cut, visible motion in every shot, the first second stops the scroll, the brief is met.
- When the brief says the film in two sentences (what happens, what is different at the end), the frames must
  show that change, in an order that could not be shuffled; a film whose scenes could swap places is a finding.

## Answer

Write `critic.json` and nothing else:

```json
{{"packet": "{ticket}", "score": 6, "findings": [
  {{"id": "F1", "time": 1.5, "severity": "error", "what": "Headline cut at the right edge as it enters"}}
]}}
```

`score` 1 to 10 for the whole stage; below {pass_score} name at least the three weakest spots. Each finding has a
unique `id`, the `time` in seconds, `severity` `error` or `warning` and `what`, one plain sentence a builder
can act on.
"""

VERIFY_TEXT = """# Verification of the revised render

Open all listed frames at full size. Describe the evidence at each point. For timing or sound that these frames cannot settle, use `unverified`.

## Points to check

{points}

## Rules

The same zones and the same smallest text as the critique: text out of the top {t_top} px and the bottom
{t_bottom} px and {side} px from the sides, letters at least {min_text} px tall. `sheets/` show the zones (red =
no text, yellow = nothing important), `frames/` the full-size frames named by time.

## Answer

Write `verifier.json` and nothing else:

```json
{{"packet": "{ticket}", "score": 8, "verdicts": [{{"id": "F1", "verdict": "fixed", "note": "Headline now whole at 1.5 s"}}]}}
```

One verdict for every point above: `fixed`, `partial`, `still_there` or `unverified`, with a concrete `note`. `score` 1 to 10
for the stage as it is now.
"""


def packet(args):
    video = pathlib.Path(args.video)
    brief = pathlib.Path(args.brief)
    out = pathlib.Path(args.out)
    if not video.is_file():
        fail(f'no video at {video}')
    if not brief.is_file():
        fail(f'no brief at {brief}: the reviewer judges against the brief')
    if out.exists() and any(out.iterdir()):
        fail(f'{out} is not empty; each round gets its own packet')
    findings = load_critic(pathlib.Path(args.findings)) if args.findings else None
    text_zone = None
    if args.text_zone:
        top, _, bottom = args.text_zone.partition(',')
        text_zone = (float(top) / 100, float(bottom) / 100)
    source = digest(video)
    width, height, duration, fps = probe(video)
    z = zones(width, height, text_zone)
    times = sample_times(duration, fps, args.every)
    step = 1.0 / fps
    for cut in cut_times(video):
        times.setdefault(round(max(0.0, cut - step), 3), 'before cut')
        times[round(cut, 3)] = 'cut'
    frames_dir = out / 'frames'
    frames_dir.mkdir(parents=True)
    frames, missed = [], []
    if findings:
        frames, targets = verification_frames(video, frames_dir, times, findings['findings'], args, duration)
    else:
        for i, t in enumerate(sorted(times)):
            target = frames_dir / f'{i + 1:04d}_t{t:08.3f}.jpg'
            if extract(video, t, target, last=times[t] == 'last frame'):
                frames.append({'file': f'frames/{target.name}', 'time': t, 'why': times[t]})
            else:
                missed.append(t)
    if not frames:
        fail('no frame could be cut from the video')
    made = sheets(frames_dir, out / 'sheets', z, height)
    shutil.copyfile(brief, out / 'brief.md')
    role = 'verifier' if findings else 'critic'
    data = {
        'kind': 'framemotion-critic-packet/1', 'role': role,
        'video': {'sha256': source,
                  'width': width, 'height': height, 'duration': round(duration, 3), 'fps': round(fps, 3)},
        'every': args.every, 'zones': z, 'frames': frames, 'sheets': [f'sheets/{n}' for n in made],
        'missed_times': missed, 'max_rounds': MAX_ROUNDS, 'pass_score': PASS_SCORE,
    }
    if findings:
        data.update(findings=findings['findings'], targets=targets)
    data['hashes'] = {name: digest(out / name) for name in ['brief.md', *data['sheets'], *(f['file'] for f in frames)]}
    manifest = out / 'critic-packet.json'
    manifest.write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8')
    fill = dict(ticket=digest(manifest)[:16], count=len(frames), every=args.every, width=width, height=height,
                t_top=z['text']['top_px'], t_top_pct=z['text']['top_pct'], t_bottom=z['text']['bottom_px'],
                t_bottom_pct=z['text']['bottom_pct'], side=z['text']['side_px'], e_top=z['elements']['top_px'],
                e_bottom=z['elements']['bottom_px'], min_text=z['min_text_px'], pass_score=PASS_SCORE,
                override=' (zones set by the plan for this job)' if z['overridden'] else '')
    if findings:
        files = {f['index']: f['file'] for f in frames}
        points = '\n'.join(f"- **{f['id']}** ({f['severity']}): {f['what']} — inspect " +
                           ', '.join(files[i] for i in targets[f['id']]) for f in findings['findings'])
        (out / 'VERIFY.md').write_text(VERIFY_TEXT.format(points=points, **fill), encoding='utf-8')
    else:
        (out / 'CRITIC.md').write_text(CRITIC_TEXT.format(**fill), encoding='utf-8')
    print(json.dumps({'packet': str(out), 'role': role, 'frames': len(frames), 'sheets': len(made),
                      'missed': len(missed), 'cuts': sum(1 for f in frames if f['why'] == 'cut')}))
    return 0


def read_json(path, what):
    try:
        return json.loads(pathlib.Path(path).read_text(encoding='utf-8'))
    except (OSError, ValueError) as error:
        fail(f'cannot read the {what} {path}: {error}')


def check_score(data, what):
    score = data.get('score') if isinstance(data, dict) else None
    if not isinstance(score, int) or isinstance(score, bool) or not 1 <= score <= 10:
        fail(f'the {what} needs a whole score from 1 to 10')
    return score


def load_critic(path):
    data = read_json(path, 'critique')
    score = check_score(data, 'critique')
    findings = data.get('findings')
    if not isinstance(findings, list):
        fail('the critique needs a findings list')
    seen = set()
    for f in findings:
        if not isinstance(f, dict) or not isinstance(f.get('id'), str) or not f['id']:
            fail('every finding needs an id')
        if f['id'] in seen:
            fail(f"finding id {f['id']} is used twice")
        seen.add(f['id'])
        if type(f.get('time')) not in (int, float) or not 0 <= f['time'] < float('inf'):
            fail(f"finding {f['id']} needs a time in seconds")
        if f.get('severity') not in SEVERITIES:
            fail(f"finding {f['id']} needs severity error or warning")
        if not isinstance(f.get('what'), str) or not f['what'].strip():
            fail(f"finding {f['id']} needs a plain description")
    if score < PASS_SCORE and not findings:
        fail(f'a score below {PASS_SCORE} must name the weakest spots')
    return data


def record(args):
    critic = load_critic(args.critic)
    log = pathlib.Path(args.log)
    entries = [json.loads(line) for line in log.read_text(encoding='utf-8').splitlines() if line.strip()] if log.is_file() else []
    done = sum(1 for e in entries if e.get('stage') == args.stage)
    if done >= MAX_ROUNDS:
        fail(f'stage {args.stage} already had {MAX_ROUNDS} rounds: show it and name the weak spots, '
             'or go back to the plan')
    ids = [f['id'] for f in critic['findings']]
    verdicts = {}
    verifier_score = None
    if ids:
        if not args.verifier:
            fail('the critique has findings: a separate verifier pass must check each one after the fixes')
        data = read_json(args.verifier, 'verification')
        verifier_score = check_score(data, 'verification')
        if not isinstance(data.get('verdicts'), list):
            fail('verification requires a list of verdicts')
        for v in data['verdicts']:
            if not isinstance(v, dict) or v.get('id') not in ids:
                fail(f"verdict for an unknown finding: {v.get('id') if isinstance(v, dict) else v}")
            if v['id'] in verdicts:
                fail(f"finding {v['id']} has two verdicts")
            if v.get('verdict') not in VERDICTS:
                fail(f"finding {v['id']} needs a verdict: fixed, partial, still_there or unverified")
            if not isinstance(v.get('note'), str) or not v['note'].strip():
                fail(f"finding {v['id']} needs an observation")
            verdicts[v['id']] = v['verdict']
        missing = [i for i in ids if i not in verdicts]
        if missing:
            fail(f"no verdict for {', '.join(missing)}")
    # Bind the final answer to its own packet, including the original findings and the mapped targets.
    manifest = pathlib.Path(args.verifier if ids else args.critic).with_name('critic-packet.json')
    evidence = read_json(manifest, 'final packet')
    answer = data if ids else critic
    if answer.get('packet') != digest(manifest)[:16] or evidence['video']['sha256'] != digest(args.video):
        fail('provide --video and the answer from its current packet')
    if evidence['role'] != ('verifier' if ids else 'critic') or evidence.get('findings', []) != critic['findings']:
        fail('the packet does not match this critique')
    if evidence['missed_times'] or not evidence.get('hashes') or any(
            digest(manifest.parent / name) != sha for name, sha in evidence['hashes'].items()):
        fail('incomplete or changed evidence')
    indices = {f.get('index') for f in evidence['frames'] if f['file'] in evidence['hashes']}
    for i in ids:
        window = evidence.get('targets', {}).get(i)
        if not window or not set(window) <= indices:
            fail(f'missing samples for {i}')
    final_score = verifier_score if verifier_score is not None else critic['score']
    still_open = [i for i in ids if verdicts.get(i) != 'fixed']
    round_no = done + 1
    if not still_open and final_score >= PASS_SCORE:
        outcome = 'pass'
    elif round_no < MAX_ROUNDS:
        outcome = 'fix_again'
    else:
        outcome = 'show_with_weak_spots'
    entry = {
        'when': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'stage': args.stage, 'round': round_no, 'critic_score': critic['score'], 'verifier_score': verifier_score,
        'findings': len(ids), 'fixed': sum(1 for v in verdicts.values() if v == 'fixed'),
        'partial': [i for i in ids if verdicts.get(i) == 'partial'],
        'still_there': [i for i in ids if verdicts.get(i) == 'still_there'],
        'outcome': outcome, 'video_sha256': evidence['video']['sha256'], 'packet': answer['packet'],
        'unverified': [i for i in ids if verdicts.get(i) == 'unverified'],
    }
    log.parent.mkdir(parents=True, exist_ok=True)
    with log.open('a', encoding='utf-8') as handle:
        handle.write(json.dumps(entry) + '\n')
    readable = log.with_suffix('.md')
    if not readable.is_file():
        readable.write_text('# Critic rounds\n\n| When | Stage | Round | Critic | Verifier | Fixed | Partial | Still there | Outcome |\n'
                            '| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n', encoding='utf-8')
    with readable.open('a', encoding='utf-8') as handle:
        handle.write(f"| {entry['when']} | {args.stage} | {round_no} | {critic['score']} | "
                     f"{verifier_score if verifier_score is not None else '-'} | {entry['fixed']}/{len(ids)} | "
                     f"{', '.join(entry['partial']) or '-'} | {', '.join(entry['still_there'] + [i + ' (unverified)' for i in entry['unverified']]) or '-'} | {outcome} |\n")
    print(json.dumps(entry))
    return 0 if outcome == 'pass' else 1


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    sub = parser.add_subparsers(dest='command', required=True)
    p = sub.add_parser('packet', help='cut frames and write the reviewer packet')
    p.add_argument('video')
    p.add_argument('--brief', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--every', type=float, default=0.5, help='seconds between frames (default 0.5)')
    p.add_argument('--findings', help="the critic's critic.json: prepare the verifier's packet")
    mapping = p.add_mutually_exclusive_group()
    mapping.add_argument('--same-timing', action='store_true', help='confirm all finding times are unchanged')
    mapping.add_argument('--at', action='append', default=[], help='ID=SECONDS on this render, once per finding')
    p.add_argument('--text-zone', help='TOP,BOTTOM text zone in percent when the plan sets other values')
    r = sub.add_parser('record', help='check the answers and log the round')
    r.add_argument('--stage', type=int, required=True)
    r.add_argument('--critic', required=True)
    r.add_argument('--verifier')
    r.add_argument('--video', required=True, help='current render for the final packet, required to log a round')
    r.add_argument('--log', required=True)
    args = parser.parse_args(argv)
    if args.command == 'packet' and not 0.04 <= args.every <= 5:
        fail('--every must be between 0.04 and 5 seconds')
    for tool in ('ffmpeg', 'ffprobe') if args.command == 'packet' else ():
        if not shutil.which(tool):
            fail(f'{tool} is needed to cut frames')
    return packet(args) if args.command == 'packet' else record(args)


if __name__ == '__main__':
    sys.exit(main())
