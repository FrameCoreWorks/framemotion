#!/usr/bin/env python3
"""A path-traced scene: light that bounces, bends through glass and settles on brushed metal. No graphics card needed.

  python3 -m venv .venv && .venv/bin/pip install mitsuba==3.9.1 pyoidn==2.5.1.0 numpy pillow     (about 460 MB)
  .venv/bin/python path_traced.py --frames 0,60,119 --out frames [--size 540x960] [--spp 48] [--seconds 5]
  .venv/bin/python path_traced.py --frames all --size 1080x1920 --spp 96 --out frames

The hard parts are ready-made: Mitsuba 3 (BSD-3-Clause) follows the light, Intel Open Image Denoise (Apache-2.0, through
pyoidn, MIT) cleans the grain. This file holds only what belongs to the film: objects, materials, light, camera, motion.
Original FrameCore Works starter (Apache-2.0). Guide: references/engine-building.md.
Check it like every engine: python3 kit/check_external.py --cmd "<this command with {frames} and {out}>" --frames 0,60,119
"""
import argparse
import json
import math
from pathlib import Path
import sys
import time

import mitsuba as mi
import numpy as np
import pyoidn
from PIL import Image

FPS = 30


def variant():
    """The fast CPU mode needs an LLVM library (Linux: llvm; macOS: brew install llvm); the plain mode always works."""
    for name in ('llvm_ad_rgb', 'scalar_rgb'):
        try:
            mi.set_variant(name)
            mi.load_dict({'type': 'sphere'})
            return name
        except Exception:      # noqa: BLE001 - a missing LLVM shows up as different errors on different systems
            continue
    sys.exit('Mitsuba found no working CPU mode.')


ease = lambda k: 1 - (1 - min(1.0, max(0.0, k))) ** 3     # noqa: E731


def spring(t, hz=1.6, damping=0.5):
    if t <= 0:
        return 0.0
    w, wd = 2 * math.pi * hz, 2 * math.pi * hz * math.sqrt(1 - damping ** 2)
    return 1 - math.exp(-damping * w * t) * (math.cos(wd * t) + damping * w / wd * math.sin(wd * t))


def scene(t, seconds, width, height, spp):
    """The whole scene at time t. Everything is placed from t; nothing is kept from the frame before."""
    T = mi.ScalarTransform4f
    rgb = lambda *c: {'type': 'rgb', 'value': list(c)}                                                    # noqa: E731
    panel = lambda power, at, size, look: {                                                              # noqa: E731
        'type': 'rectangle', 'to_world': T().look_at(origin=at, target=look, up=[0, 1, 0.01]) @ T().scale([*size, 1]),
        'emitter': {'type': 'area', 'radiance': rgb(*power)}}
    turn, rise = 35 + 40 * ease(t / seconds), spring(t - 0.4)
    angle = math.radians(18 - 14 * ease(t / seconds))
    distance = 5.6 if height > width else 4.6
    objects = {
        'floor': {'type': 'rectangle', 'to_world': T().rotate([1, 0, 0], -90) @ T().scale(30),
                  'bsdf': {'type': 'roughplastic', 'diffuse_reflectance': rgb(0.018, 0.02, 0.026), 'alpha': 0.12}},
        'glass': {'type': 'cube', 'to_world': T().translate([0, 0.62, 0]) @ T().rotate([0, 1, 0], turn) @ T().scale([0.5, 0.6, 0.5]),
                  'bsdf': {'type': 'dielectric', 'int_ior': 1.5}},
        'core': {'type': 'sphere', 'center': [0, 0.3 + 0.36 * rise, 0], 'radius': 0.27,
                 'bsdf': {'type': 'roughconductor', 'material': 'Au', 'alpha': 0.16}},
        'pearl': {'type': 'sphere', 'center': [0.98, 0.17, 0.45], 'radius': 0.17,
                  'bsdf': {'type': 'plastic', 'diffuse_reflectance': rgb(0.75, 0.2, 0.09)}},
        'top': panel((7, 6.4, 5.6), [0.4, 3.6, 0.6], (1.2, 1.2), [0, 0.4, 0]),
        'strip': panel((15, 11.5, 8), [-2.9, 1.5, 0.6], (0.22, 1.5), [0, 0.7, 0]),
        'rim': panel((4, 6.4, 11), [2.95, 1.7, -2.4], (0.3, 1.5), [0, 0.6, 0]),
        'air': {'type': 'constant', 'radiance': rgb(0.012, 0.016, 0.026)},
    }
    # Loaded in the order written: with the two shortcuts on, the lamps change places from load to load and the grain with them.
    return mi.load_dict({
        'type': 'scene', **objects, 'integrator': {'type': 'aov', 'aovs': 'albedo:albedo,normal:sh_normal', 'image': {'type': 'path', 'max_depth': 14}},
        'sensor': {'type': 'thinlens', 'fov': 30, 'fov_axis': 'x' if height > width else 'y', 'aperture_radius': 0.028, 'focus_distance': distance - 0.55,
                   'to_world': T().look_at(origin=[math.sin(angle) * distance, 1.45, math.cos(angle) * distance], target=[0.08, 0.62, 0], up=[0, 1, 0]),
                   'film': {'type': 'hdrfilm', 'width': width, 'height': height, 'pixel_format': 'rgb', 'component_format': 'float32', 'rfilter': {'type': 'box'}},
                   'sampler': {'type': 'independent', 'sample_count': spp}},
    }, parallel=False, optimize=False)


def finish(light, frame):
    """Glow of the bright parts, a film curve, sRGB and grain that follows the frame number."""
    height, width, _ = light.shape
    y, x = np.mgrid[0:height, 0:width]
    light = light * (1 - 0.35 * (((x / width - 0.5) ** 2 + (y / height - 0.5) ** 2) * 2))[..., None] * 1.15
    c = np.clip((light * (2.51 * light + 0.03)) / (light * (2.43 * light + 0.59) + 0.14), 0, 1)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)
    c += np.random.default_rng(frame).normal(0, 0.006, (height, width, 1))
    return Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8))


def main():
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('--frames', default='0', help='all, or numbers with commas')
    p.add_argument('--out', required=True)
    p.add_argument('--size', default='540x960')
    p.add_argument('--spp', type=int, default=48, help='light samples per pixel before cleaning')
    p.add_argument('--seconds', type=float, default=5)
    o = p.parse_args()
    width, height = map(int, o.size.split('x'))
    total, mode = round(o.seconds * FPS), variant()
    frames = range(total) if o.frames == 'all' else [int(f) for f in o.frames.split(',')]
    if any(not 0 <= f < total for f in frames):
        p.error(f'frames are 0 to {total - 1}')
    out = Path(o.out)
    out.mkdir(parents=True, exist_ok=True)
    for frame in frames:
        began = time.time()
        picture = np.array(mi.render(scene(frame / FPS, o.seconds, width, height, o.spp), seed=frame, spp=o.spp), dtype=np.float32)
        colour, albedo, normal = (np.ascontiguousarray(picture[..., i:i + 3]) for i in (0, 3, 6))
        finish(pyoidn.denoise(np.nan_to_num(colour), albedo, normal, hdr=True), frame).save(out / f'{frame:05d}.png')
        print(json.dumps({'frame': frame, 'seconds': round(time.time() - began, 2), 'mode': mode}), flush=True)


if __name__ == '__main__':
    main()
