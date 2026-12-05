# Layered Blender scene template

FrameMotion's own script (no upstream code) for the method in [photoreal scenes in Blender](../../references/workshop/blender-photoreal-layers.md). [`layered_scene.py`](layered_scene.py) builds a rainy night alley entirely in code (no downloaded models, textures or HDRIs), with each step a separate function behind a switch:

| # | Function | Adds |
| --- | --- | --- |
| 1 | `layer1_model` | Grey blocking at real scale, bevels, seeded asymmetry, composition camera, neutral work light |
| 2 | `layer2_camera` | A slow eased push-in and a seeded drift of the aim |
| 3 | `layer3_base` | One flat, plausible colour per surface kind |
| 4 | `layer4_texture` | Colour variation, wall streaks, grime near the ground, cracks |
| 5 | `layer5_shading` | Wet albedo and roughness, a water coat, puddles |
| 6 | `layer6_light` | Warm lamp (about 2700 K), cool window (about 7500 K), backlight; work light off |
| 7 | `layer7_fog` | Volume fog, density from visibility, forward scattering |
| 8 | `layer8_rain` | Geometry-nodes rain as a pure function of time, ripples in puddles |
| 9 | `layer9_lens` | Depth of field f/2.8, 180-degree motion blur |
| 10 | `layer10_post` | AgX with a contrast look, exposure, compositor bloom and lens dispersion |

Sound (step 11) and frame and file QC (step 12) happen outside Blender, as the reference describes. The script writes a JSON note next to each render with the layers on, seed, preset and Blender version.

## Running it

Blender is not part of FrameMotion and is not installed by it. On a machine with Blender (render queue or terminal):

```bash
blender -b --factory-startup --python layered_scene.py -- \
  --upto 10 --preset preview --frames 1-120 --out //render/alley_
```

One still per layer, for the check after each step:

```bash
for n in 1 2 3 4 5 6 7 8 9 10; do
  blender -b --factory-startup --python layered_scene.py -- \
    --upto $n --preset check --still 48 --out //render/steps_
done
```

Options: `--upto N` builds layers 1..N; `--off 7,8` switches single layers off; `--seed`; `--aspect 9:16|16:9|1:1|4:5`; `--preset check|preview|final`; `--engine cycles|eevee` (EEVEE needs a GPU); `--frames A-B`; `--still F`; `--day-to-night`; `--save file.blend`; `--no-render` builds the scene only. It also runs with the `bpy` module from PyPI (`python layered_scene.py -- ...`). Vignette and grain are added afterwards with FFmpeg (see the reference, step 10).

The script makes no network requests and writes only the render and its JSON note where `--out` says.

## Evidence

- Tested 2026-12-05 in the Claude cloud sandbox with the `bpy` 5.0.1 module, Cycles on CPU: every layer built; stills of layers 1, 3, 4, 5, 6, 7, 8 and 10 at the `preview` preset (540×960, 48 samples), from 15 s (layer 1) to 110 s (all layers) per frame. One fix came from those frames: the lamp sat inside its bulb mesh and lit nothing; it now sits below it.
- `NOT_RUN`: EEVEE, a GPU, the `final` preset, a full animation render, Blender 4.2-4.5 (the 4.x fallbacks for actions, materials and the compositor are written but not run).
- The geometry is deliberately simple: it shows the layers, it is not a finished hero set. Build the brief's own scene on the same structure.
