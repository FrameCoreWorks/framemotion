# Fluid engine: ink, smoke and glowing colour

A real fluid simulation (curl, vorticity, pressure, advection on the GPU) from [WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) (commit `a2d292931f19d9b3b9f564e23e6c32729d2121c3`, MIT, Copyright (c) 2017 Pavel Dobryakov, [LICENSE](LICENSE)), driven from a film instead of the mouse, so ink that spreads in water, rising smoke and glowing streams can be rendered frame-exactly.

| File | What it is |
| --- | --- |
| `src/fluid.js` | Upstream's `script.js`, adapted: the promo section, the settings panel and every Google Analytics call removed, and the page does not start its own loop, random splats or pointer input. The header lists every change; the shaders and the simulation are unchanged. `integrations/webgl-fluid/source-manifest.json` records both hashes |
| `src/LDR_LLL1_0.png` | Upstream's dithering texture, unchanged |
| `framemotion/driver.js`, `player.html` | FrameMotion's driver: splats from the film's emitters and bursts and steps the simulation in fixed 1/60 s steps from 0; the looks |
| `framemotion/dish.js` | The dish of water around the ink: refraction, relief, the ink's shadow on the paper, a web of light |
| `framemotion/films/` | `ink-drop` (1:1), `one-drop` (one drop, the opening of the mixed-engine example), `smoke-rise` (9:16), `neon-swirl` (16:9) |

## Render

Registered as `fluid-ink`, `fluid-smoke` and `fluid-neon`. Any size works with `width` and `height`.

```bash
node kit/render-engine.mjs --engine fluid-ink --frames all --out frames --once
node kit/render-engine.mjs --engine fluid-smoke --params '{"film":"my-smoke.json"}' --frames all --out frames --once
```

A frame continues the simulation from the frame before it, so render forwards (`--frames all`); a frame before the last one drawn starts again from 0 and gives the same picture. Without a GPU it renders in software (SwiftShader); add `--gpu` where there is one. `sim` (the grid) and `dye` (the colour resolution) trade detail for speed.

## Looks

- `ink`: ink spreading in still water on paper. The simulation runs on black with the complementary colour and the frame is inverted and multiplied by `paper`, so dark ink stays dark. `water: deep` (the default) puts it in a dish of real water: ripples bend the paper and the ink, the ink has a body and a shadow, and a web of light moves over the ground. `water: flat` is the ink alone on even paper.
- `smoke`: smoke on a dark `background`, lit by a lamp on each side (`light_left`, `light_right`; `none` turns one off, both off leave plain grey smoke); light shafts when `SUNRAYS` is on.
- `neon`: upstream's glowing colours with bloom and light shafts, on a dark `background`.

## A film

```json
{
  "look": "ink", "seconds": 6,
  "config": {"VELOCITY_DISSIPATION": 2.2, "CURL": 12},
  "emitters": [
    {"from": 0.2, "to": 0.5, "at": [0.42, 0.05], "to_at": [0.44, 0.38], "angle": -90, "force": 300, "colour": "#16244a", "strength": 0.5, "radius": 0.1}
  ],
  "bursts": [{"t": 1, "at": [0.5, 0.5], "count": 10, "force": 2200, "colours": ["#ffb300", "#00e5a0"], "strength": 0.5, "radius": 0.2}]
}
```

- An **emitter** splats every step from `from` to `to` (seconds): at `at` ([x, y] in parts of the frame, y down), moving to `to_at`, pushing along `angle` (degrees, 0 right, 90 up) with `force`, its direction swaying `sway` degrees `sway_hz` times a second. `strength` is how much dye (0 pushes the water without colour: a current), `radius` its size.
- A **burst** is `count` splats at once around `at`, in seeded random directions.
- `config` overrides upstream's settings: `DENSITY_DISSIPATION` (how fast the colour fades), `VELOCITY_DISSIPATION` (how fast the motion calms), `CURL` (how much it curls), `PRESSURE`, `SPLAT_RADIUS`, `SHADING`, `BLOOM`, `SUNRAYS` and their strengths.

## Craft

- Ink: few, slow drops and a gentle current read better than many fast ones; strong forces fill the frame with grey in a second.
- As a transition, let an ink bloom cover the frame on the cut and use its frames as a matte in the edit.
- Text over fluid needs contrast: a plate or a darker paper behind the words, checked on the encoded file.
