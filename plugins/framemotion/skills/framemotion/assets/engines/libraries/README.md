# Library engines

Open-source animation libraries on FrameMotion's clock. The libraries are npm packages installed at exact versions in the parent folder (`npm ci` in `assets/engines`), never copied into the plugin; each page here is ours and drives its library so that `seek(t)` alone decides the picture. Credits and pins: `NOTICE` and `integrations/sources.json`.

| Engine | Library | What it gives | Settings |
| --- | --- | --- | --- |
| `paper-shader` | Paper Shaders (Apache-2.0, Paper; Powered by Paper Shaders, shaders.paper.design) | moving backgrounds: mesh gradient, grain gradient, warp, god rays | `shader`, `look` (the library's own preset values, overridable), `speed`, `start` |
| `pixi-filter` | PixiJS filters on PixiJS 8 (MIT) | effects over a picture: shockwave, god rays with bloom, CRT screen, glitch. The picture is yours (`picture`, it covers the frame) or a built-in night city, with an optional title that the effect moves too | `effect`, `picture`, `title`, `color`, `seed` |
| `css-doodle` | css-doodle (MIT, Yuan Chuan) | CSS pattern grids with random values fixed by a seed: turning tiles, breathing rings, or your own rules | `doodle`, `rules`, `seed` |
| `torph-text` | torph (MIT, Lochie Axon) | words that morph into each other letter by letter (shared letters slide, the rest fade) | `words` (a list, up to 50 texts of 60 characters), `hold`, `morph` (at most `hold`), `size` (0: the longest text fits the width), `font` (eight packaged faces), `color`, `background` |
| `tsparticles` | tsParticles slim (MIT, Matteo Bruni) | confetti, drifting dust, a network of linked points, on a colour or as a transparent overlay | `preset`, `options` (tsParticles 4 options, colours under `paint.color`), `seed`, `steps`, `background` |
| `quarks-3d-effects` | three.quarks and quarks.core 0.18.0 (MIT, Forrest Sun) on three.js 0.187.0 | Layered fire (glow, core, flame tongues, embers, smoke), smoke lit warm from below, sparks bursting under gravity and a magic swirl, in a small 3D scene: the camera circles and closes in while a ring of standing stones passes in front, on rough ground in fog and moonlight, and catches the effect's flickering light; or on a colour, or as a transparent overlay placed anywhere in the frame | `preset`, `scale`, `at`, `move`, `stage`, `prewarm`, `seed`, `steps`, `camera`, `background` |
| `p5-brush` (experimental) | p5.brush standalone (MIT, Alejandro Campos Uribe); p5.js is not used or installed | a drawing that builds itself: pencil lines, watercolour fills, hatching, then a hold; two ready drawings, `still-life` and `landscape`, written with three helpers (line, paint, hatch) you can use for your own | `drawing`, `seed` |

## How each stays exact

- **Paper Shaders**: the shader's own loop is off (speed 0); `seek(t)` sets its time to `start + t·1000·speed` ms. The first frame waits until the canvas has its final size.
- **PixiJS**: the ticker never runs; `seek(t)` sets every time-driven value from `t` and renders once. Random glitch slices and CRT noise come from `seed` (`withSeededRandom` in `library-kit.mjs`) and change 12 and 24 times a second, counted from the frame number.
- **css-doodle**: random values come from the `seed` attribute. The page waits until the grid stops rebuilding, then `seek(t)` pauses every CSS animation, in the doodle's shadow root too, and sets it to `t`. The registry marks it `"css_animations": "seeked"`, so the renderer does not jump those animations to their end when it takes the screenshot. Your own `rules` must animate with CSS animations only; css-doodle functions that load fonts or files from the web cannot work offline (the renderer blocks them and fails the render).
- **torph**: one change at a time is rebuilt from scratch on every seek (previous word drawn at once, then the update), its Web Animations paused and set to the time since the change began.
- **tsParticles**: a simulation, so the library's frame loop is replaced by ours and its random numbers come from the seed; `seek(t)` steps it from the start in fixed steps (`steps` per frame) and a backwards seek starts it over. The library draws into our own OffscreenCanvas, which `seek` copies onto the page's canvas over the background it paints, so nothing waits for a page update (checked: frame 61 the same in 16 of 16 parallel renders).
- **three.quarks**: a simulation like tsParticles: nothing runs on its own, `seek(t)` steps the effect from the start in fixed steps with `Math.random` seeded from `seed` (a backwards seek starts it over) and renders once. Looping effects are simulated for a few seconds before frame 0 (`prewarm`), so the first frame is already full. The sprites (a soft dot, a smoke puff lit from above) are drawn by the page; no file is loaded. Rendering frame 300 alone costs 300 frames of simulation.
- **Sizes**: every engine scales its pixel sizes with the frame (shorter side / 540): a 1080×1920 reel looks like the 540×960 preview, with more particles in tsParticles.
- **p5.brush**: every seek clears the paper and draws the whole picture again from the same seed; strokes are revealed by a clip that grows along them, so a stroke's grain never changes while it is drawn.

## Limits

- Measured in a cloud container with software WebGL (2026-11-15): 0.05 to 1.1 s per frame at 540×960, 0.9 to 3.4 s at 1080×1920. On a graphics card: NOT_RUN.
- `p5-brush` is experimental: a new drawing is code in `brush/drawings.mjs`, not a setting.
- css-doodle `rings`: a frame can depend slightly on the frames drawn before it in the same browser (20 to 117 edge pixels of 518,400, up to 2 brightness steps; Chromium rasterisation of transformed borders; rebuilding the doodle did not help). Invisible to the eye, but render a delivery in order from frame 0: then every run gives the same frames. `tiles` has no such limit.
- tsParticles: rendering frame 300 alone costs 300 frames of simulation (frame 599 in 1.7 s); render in order for long films.
- `p5-brush` and css-doodle `tiles` start blank at frame 0 by design (registry `flat_frames`); the renderer does not count that as a failed draw.
- Install with `npm ci --ignore-scripts`: `.npmrc` (`legacy-peer-deps`) keeps p5.js, a peer of p5.brush that the standalone build does not use, out of `node_modules`.
- Fonts: `torph-text` and `pixi-filter` load packaged faces (`loadFont` in `library-kit.mjs`, Latin and Latin Extended), so a word looks the same on every machine.
