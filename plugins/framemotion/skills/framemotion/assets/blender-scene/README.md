# Blender scene tools

Three tools for a Blender shot built in code: things that move by real physics, surfaces that look used, and a measurement before the long render. They complete the [Blender kit](../blender-kit/README.md) (guides and `bpy` scripts) and the [layered scene template](../blender-layers/README.md) (the order of work); the craft notes that go with them are in [Blender pictures that look photographed](../../references/workshop/blender-realism.md).

| File | For |
| --- | --- |
| [`physics.py`](physics.py) | Falls with bounces, a plate rattling flat, a hung lamp or sign swinging, a stem swaying, a flap snapping shut, ripples in a cup and on water. Each is a function of time in seconds and metres, so any frame can be drawn alone and gives the same picture. Plain Python: it also drives canvas, three.js data or a sound score |
| [`surfaces.py`](surfaces.py) | Ready materials with wear at three sizes: plaster, linoleum, oak, paper (the cut edge of a block of pages), cloth, stoneware, enamel, brass, alloy, stone, weave (a braided cable cover), and fingerprints on glass (`glassy`). Nothing is downloaded. `Surface` builds your own with ordinary sums |
| [`render_plan.py`](render_plan.py) | Draws three frames lightly and more carefully, says which stretches need the careful drawing, and gives the minutes and disk space before the render starts |
| [`material_board.py`](material_board.py) | Example and test scene: all of the above in one shot |

## Use

```python
import sys; sys.path.insert(0, '<this folder>')
import physics, surfaces

t = frame / fps
ball.location.z = radius + physics.fall(t - 0.3, 1.2, 0.55)     # let go at 0.3 s from 1.2 m, a rubbery bounce
sign.rotation_euler.x = physics.swing(t, 0.6, 0.3)              # 0.6 rad at the start, weight 0.3 m below the hinge
for when, speed in physics.hits(1.2, 0.55): ...                 # the moments of contact, for the sound and the squash
ball.data.materials.append(surfaces.enamel('ball', '#b8322a', '#8e241e'))
```

- Set one key per frame with straight interpolation, as `material_board.py` does. `t` counts from the start of the event; before it nothing has moved.
- `bounce` is the share of speed kept at each contact: about 0.8 a tennis ball on a hard floor, 0.5 a wooden block, 0.2 a full cup. Character motion stays with its own timing; use this for what the character throws, drops or knocks.
- Surfaces are measured in metres: build at true size. On a toy or a miniature enlarge the fine parts (`cloth(..., thread=0.002)`, `paper(leaf=0.0012)`), or they turn into a moiré. Cloth and paper read their pattern along the object's own axes, so they suit flat and boxy things; on a ball they draw rings. `weave` needs a UV map whose first direction runs along the cable. `world=True` (the default of plaster) fixes the pattern in the room: pass `world=False` for a thing that moves.
- A finished board without Blender's window: `blender -b --factory-startup --python material_board.py -- --still 8 --out board.png`.

Measure before a long render. Save the scene, then:

```bash
blender -b film.blend --python render_plan.py -- --frames 1-240 --out plan.json
```

It uses the file's own engine, size and denoiser, never saves the file, and prints something like "16 samples are enough everywhere it looked, about 5 minutes". Tell the user that number before starting. Three frames cannot see everything: a sparkling or watery moment between them needs its own look (`--frames` around it). `--limit` sets how much grain counts as visible. From a scene script use `render_plan.plan((1, 240), before=...)`; `before(frame)` runs ahead of each drawing for meshes rewritten per frame.

After the render, [`lone_frame.py`](../motion-quality/README.md#lone-frame-check) finds a single broken frame.

## Source and changes

`physics.py` and `surfaces.py` come from the [Blender motion graphics skill](https://github.com/Hash-7777/Opus-5.6_blender_motion_graphics_skill) by Seif Hashish at commit `59b40dd2461ab8be1f604b3dc1d5b9af7e0ca843`, MIT ([LICENSE](LICENSE)). Changed here:

- `physics.py`: a swing runs until it rests. Upstream stopped counting after six seconds, so a pendulum a metre long froze in the air at about 3 degrees. A bounce of 1 or more, which never ended, and other impossible numbers now stop with a message.
- `surfaces.py`: works without the rest of upstream's kit.

`render_plan.py` is our own program around upstream's comparison (`fit`, `seen`) and its way of finding the stretches; it works on any saved scene instead of upstream's folder layout. `material_board.py` is ours. Upstream's voice cloning, music, idea method and film folder are not included: FrameMotion has its own, and the voice setup installs unpinned packages.

Blender is not part of FrameMotion and is not installed by it. The scripts make no network requests.

## Evidence

- Run 2026-12-26 in the Claude cloud sandbox (four CPU cores, `bpy` 5.3.1, Cycles): the board's still at 960×720 with 32 samples in 46 s, looked at; its 72-frame film at 640×480 with 16 samples (about 10 s a frame), looked at every 6 frames and free of lone frames; `render_plan.py` on it at 384×288.
- `NOT_RUN`: EEVEE and a graphics chip, a Mac, Blender older than 5.3, `glassy` in a picture.
