# Sprite-stack engine: pixel art that turns like 3D

[danielwh2/sprite-stacking](https://github.com/danielwh2/sprite-stacking) (commit `9cdad390731c235c1fab6f743f5e1c0d6647e23d`, MIT, Copyright (c) 2026 Daniel White, [LICENSE](LICENSE)), bundled unchanged, with FrameMotion's adapter that renders its viewer frame by frame. Four pixel-art views of an object (top, side, front, back) become a strip of flat slices; drawn bottom to top, each rotated and lifted a pixel, they make a crisp fake-3D sprite that turns.

| File | What it is |
| --- | --- |
| `docs/method.md`, `references/engines.md` | Upstream's method (its `SKILL.md`, renamed so no host loads it as a skill) and its notes for Canvas, Godot, Unity and Phaser |
| `scripts/views_to_slices.py`, `scripts/articulate.py` | Upstream's tools (Python 3, Pillow, NumPy): carve four views into a slice strip, and split an object into moving parts |
| `scripts/viewer.html`, `scripts/rig_viewer.html` | Upstream's viewers (turntable, exploded view, lighting, weather, toys) |
| `framemotion/adapter.js` | FrameMotion's adapter: stops the viewer's clock, sets the angle and the explode phase from the frame's time, draws with the viewer's own renderer and scales the result by whole pixels into the frame |

## Make a sprite

1. Draw or generate four views of the object in pixel art on one sheet (method.md, step 1, says how; with no image generator, draw them in a short Python script).
2. Carve them: `python3 scripts/views_to_slices.py sheet.png strip.png --preview check.png --html viewer.html` (see `--help`; `--slices`, `--colours`, `--shade` and the view order). `--html` writes an interactive viewer to check the sprite in a browser.
3. Render it: the registry entry `sprite-stack` with `"sheet": "path/to/strip.png"`.

```bash
node kit/render-engine.mjs --engine sprite-stack --frames all --out frames
node kit/render-engine.mjs --engine sprite-stack --params '{"sheet":"strip.png","turns":2,"time_of_day":100,"width":1080,"height":1920}' --frames all --out frames
```

Without `sheet` the viewer's own demo car turns. It stands on the viewer's own pixel street; `ground` chooses `street`, `meadow` or `none` (`auto`, the default, puts an object of your own on nothing, so choose a ground for it). The ground fills any format and turns with the object. Settings: `seconds`, `mode` (`turntable` or `exploded`), `turns` (1 loops seamlessly), `explodes`, `start_angle`, `squash` (camera pitch), `time_of_day` (0 day, 50 sunset, 100 night with lit windows and lamps), `sun`, `outline`, `shadow`, `background` (`scene` uses the viewer's sky colour, `none` is transparent, or `#rrggbb`), `scale` (whole pixels, 0 fits `fill` of the frame) and `fill`.

## Limits

- Rain and snow, the diorama scenes and the toys (drive, wind, shatter) run on the viewer's wall clock and are not used in renders; use the viewer itself to try them.
- The sprite is pixel art on purpose: whole-pixel scaling, no smoothing. For a smooth 3D object use a three.js engine.
