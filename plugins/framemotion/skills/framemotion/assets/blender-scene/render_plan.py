#!/usr/bin/env python3
"""Measure a Blender film before the long render: how many samples it needs here, and how long it will take.

    blender -b film.blend --python render_plan.py -- --frames 1-240 [--light 16] [--careful 48] [--limit 3] [--out plan.json]

A few frames (start, middle, end) are drawn lightly and then more carefully with the file's own engine, size and
denoiser. Where an eye would not see the difference, the light drawing is enough; stretches where grain or stair-steps
show keep the careful one. Prints the plan with minutes and disk space and writes it as JSON with --out.
Nothing else is written, and the .blend file is never saved. From a scene script: render_plan.plan((1, 240)).

The comparison and the fit are adapted from bl_kit.py and plan_render.py of the Blender motion graphics skill by
Seif Hashish (MIT, LICENSE beside this file). No network requests.
"""
import argparse
import json
import os
import sys
import tempfile
import time

LIMIT = 3.0     # grain, in steps of 255, that upstream's author could still see on enlarged crops


def grain(a, b, block=24):
    """Fine false texture (grain, steps, stripes) in one picture and not in the other. Soft shifts of light are left
    out, because nobody sees them. The worst hundredth of the blocks decides, so a small noisy patch counts."""
    import numpy as np

    def blur(d, k):
        edge = (k // 2 + 1, k // 2)
        c = np.cumsum(np.cumsum(np.pad(d, (edge, edge), 'edge'), 0, dtype='f8'), 1)
        return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / k / k

    d = (np.asarray(a, 'f8') - np.asarray(b, 'f8')).mean(2) * 255
    d = blur(d, 3) - blur(d, 11)
    block = min(block, *d.shape)
    h, w = d.shape[0] // block, d.shape[1] // block
    cells = (d[:h * block, :w * block] ** 2).reshape(h, block, w, block).mean((1, 3))
    return float(np.percentile(np.sqrt(cells), 99))


def stretches(gaps, limit, first, last):
    """Frame ranges that need the careful drawing: from the last clean measured frame to the next clean one."""
    points, out = sorted(gaps.items()), []
    for i, (frame, gap) in enumerate(points):
        if gap <= limit:
            continue
        start = points[i - 1][0] + 1 if i else first
        end = points[i + 1][0] - 1 if i + 1 < len(points) else last
        if out and start <= out[-1][1] + 1:
            out[-1][1] = max(end, out[-1][1])
        else:
            out.append([start, end])
    return out


def summary(costs, gaps, limit, first, last, light, careful):
    """costs: [(seconds light, seconds careful)], gaps: {frame: grain}. Pure arithmetic, so it is tested without Blender."""
    middle = [sorted(c[i] for c in costs)[len(costs) // 2] for i in (0, 1)]
    middle[1] = max(middle)
    hard = stretches(gaps, limit, first, last)
    count = last - first + 1
    slow = sum(b - a + 1 for a, b in hard)
    return {
        'frames': [first, last], 'light_samples': light, 'careful_samples': careful,
        'seconds_a_frame': {'light': round(middle[0], 2), 'careful': round(middle[1], 2)},
        'careful_frames': hard,
        'minutes': round((middle[1] * slow + middle[0] * (count - slow)) / 60, 1),
        'minutes_all_careful': round(middle[1] * count / 60, 1),
        'grain': {str(k): round(v, 2) for k, v in sorted(gaps.items())}, 'limit': limit,
    }


def plan(frames, light=None, careful=None, limit=LIMIT, before=None):
    """Measure the open scene. before(frame) runs ahead of every drawing, for scenes that rewrite their meshes."""
    import bpy
    import numpy as np
    scene = bpy.context.scene
    first, last = frames
    cycles = scene.render.engine == 'CYCLES'
    if not cycles and 'EEVEE' not in scene.render.engine:
        raise SystemExit(f'render_plan: the scene uses {scene.render.engine}; it measures Cycles and EEVEE')
    light, careful = light or (16 if cycles else 4), careful or (48 if cycles else 8)
    if not 0 < light < careful:
        raise SystemExit('render_plan: --light must be above 0 and below --careful')
    owner, key = (scene.cycles, 'samples') if cycles else (scene.eevee, 'taa_render_samples')
    r, image = scene.render, scene.render.image_settings
    kept = getattr(owner, key), r.filepath, scene.frame_current
    count = last - first + 1
    at = sorted({first + round((count - 1) * k) for k in (0.15, 0.5, 0.88)})
    at.sort(key=lambda f: abs(f - (first + last) / 2))
    costs, gaps, size = [], {}, 0

    def draw(frame, samples, folder):
        nonlocal size
        setattr(owner, key, samples)
        r.filepath = os.path.join(folder, 'frame')
        began = time.time()
        if before:
            before(frame)
        scene.frame_set(frame)
        bpy.ops.render.render(write_still=True)
        took = time.time() - began
        path = r.frame_path(frame=frame) if not os.path.exists(r.filepath + r.file_extension) else r.filepath + r.file_extension
        size = max(size, os.path.getsize(path))
        picture = bpy.data.images.load(path, check_existing=False)
        pixels = np.empty(len(picture.pixels), 'f4')
        picture.pixels.foreach_get(pixels)
        pixels = pixels.reshape(picture.size[1], picture.size[0], -1)[..., :3].clip(0, 1)
        bpy.data.images.remove(picture)
        os.remove(path)
        return pixels, took

    if image.file_format in {'FFMPEG', 'AVI_JPEG', 'AVI_RAW'}:
        raise SystemExit('render_plan: set the output to PNG frames first; a film file cannot be measured or resumed')
    try:
        with tempfile.TemporaryDirectory() as folder:
            draw(at[0], 1, folder)                       # the first drawing also prepares materials and the graphics chip
            for frame in at:
                a, quick = draw(frame, light, folder)
                b, slow = draw(frame, careful, folder)
                costs.append((quick, slow))
                gaps[frame] = grain(a, b)
    finally:
        setattr(owner, key, kept[0])
        r.filepath = kept[1]
        scene.frame_set(kept[2])
    result = summary(costs, gaps, limit, first, last, light, careful)
    scale = r.resolution_percentage / 100
    result.update(engine=r.engine, size=[round(r.resolution_x * scale), round(r.resolution_y * scale)],
                  disk_mb=round(size * count / 1e6), blender=bpy.app.version_string)
    return result


def text(p):
    lines = [f"{p['engine']} {p['size'][0]}x{p['size'][1]}, frames {p['frames'][0]}-{p['frames'][1]}",
             f"{p['light_samples']} samples: {p['seconds_a_frame']['light']} s a frame; "
             f"{p['careful_samples']} samples: {p['seconds_a_frame']['careful']} s a frame"]
    if p['careful_frames']:
        ranges = ', '.join(f'{a}-{b}' for a, b in p['careful_frames'])
        lines.append(f"use {p['careful_samples']} samples for frames {ranges} and {p['light_samples']} elsewhere")
    else:
        lines.append(f"{p['light_samples']} samples are enough everywhere it looked")
    lines.append(f"about {p['minutes']} minutes and {p['disk_mb']} MB of frames (all careful: {p['minutes_all_careful']} minutes)")
    return '\n'.join(lines)


def main(argv):
    parser = argparse.ArgumentParser(prog='render_plan.py', description='Measure samples and render time of the open Blender file.')
    parser.add_argument('--frames', help='first-last; the scene range when left out')
    parser.add_argument('--light', type=int)
    parser.add_argument('--careful', type=int)
    parser.add_argument('--limit', type=float, default=LIMIT, help='visible grain in steps of 255')
    parser.add_argument('--out')
    args = parser.parse_args(argv)
    import bpy
    scene = bpy.context.scene
    try:
        first, last = map(int, args.frames.split('-')) if args.frames else (scene.frame_start, scene.frame_end)
    except ValueError:
        parser.error('--frames needs first-last, for example 1-240')
    if last < first:
        parser.error('--frames: the last frame comes before the first')
    result = plan((first, last), args.light, args.careful, args.limit)
    print(text(result), flush=True)
    if args.out:
        with open(args.out, 'w', encoding='utf-8') as handle:
            json.dump(result, handle, indent=1)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
