# Papercraft engine

A pop-up paper world in 3D: printed cardstock pieces with thin cut edges rise from a printed page on hinges, with a springy overshoot, soft shadows coloured by the world, and a tilt-shift macro lens looking down into it, like a photographed paper model. FrameMotion's own engine is inspired by and built on [xikhar/papercraft](https://github.com/xikhar/papercraft/tree/30e9aaff8aa244e2237f3ea8921952dcd2e8cda8) (commit `30e9aaf`, version 0.7.0, MIT, Copyright (c) 2026 Shikhar), bundled unchanged in `upstream/` and rendered by FrameMotion's engine kit.

```bash
node kit/render-engine.mjs --engine papercraft --frames 0,150,299 --out frames
node kit/render-engine.mjs --engine papercraft --params '{"width":1080,"height":1920,"title":"Dzień dobry","subtitle":"z papieru"}' --frames all --once --out reel
```

One engine, any format: the film composes itself for the frame it is given (`width`, `height`). A frame taller than wide stands further back so the whole subject and the title card stay in it, clear of a platform's captions.

## Films

| Film | What happens | Settings |
| --- | --- | --- |
| `harbour` (default, 10 s) | A fishing harbour at dawn: the flat print, the shore rising in a ripple from the sea inland, the houses, then the red and cream lighthouse; a cream banner folds up in front with your words; one eased push-in, then a 1.5 s hold, the light warming from dusk to golden | `title`, `subtitle` (empty keeps the film's own; Polish letters work, the face is Fraunces from FrameMotion's bundled fonts) |

`time` is `dawn` (default) or `night`: a blue night in which the lighthouse turns its beam over the sea and the houses, with lamps at the doors. Checked at 16:9 and 9:16.

`length` renders a different number of seconds (0 = the film's own). `layers_off` turns layers off for a layer check (FrameMotion's [layered work](../../references/layered-work.md)): `type` (the title card), `motion` (no staggered rises and no camera move), `depth` (life and lens blur), `look` (the dawn light); the film's blocking is the world itself and its sound is `tools/paper-audio.mjs`. A world of your own keeps the same switches. Checked 2026-11-29 on a Mac in software WebGL (no GPU): 1920x1080 and 1080x1920, about 1.5 s a frame, every frame the same when drawn twice and in any order, no outside requests.

## A world of your own

The harbour is a demo, not a template to recolour. For a brief's own subject (a product on a paper stage, a city, a brand's world, a map that folds up), write a film folder on the bundled kit and render it with the setting `folder` (absolute, or relative to the engines folder):

```text
my-world/
  index.html   an import map with "three" and "papercraft/" (the builder points them at the pinned three.js and the kit)
  scene.js     createHarness({ autoOpen: false, roam: true, ... }), your pieces, H.cue rises, a camera controller, H.start()
```

```bash
node kit/render-engine.mjs --engine papercraft --params '{"folder":"/path/to/my-world","width":1080,"height":1920}' --frames 0,90,180
```

Read the method before writing a world: `upstream/skills/papercraft/SKILL.source.md` (the material model, direction from references, the paper spec, the checks) and, by need, its `references/` (structures, look, palettes, motion section 11 for films, formats for 9:16, three-js for the harness API). `films/harbour/scene.js` shows a whole film on this builder: palette, printed ground, structure types, fill, life, choreography, camera and a title card drawn on a canvas. The method's own rules hold here too: every piece is a flat sheet with thickness, dead matte, one low key light with coloured shadows, and each print a small layered paper collage.

The builder's contract for a film page:

- `window.PAPERCRAFT_FILM = { duration }` (seconds) sets the film's length; otherwise 10 s.
- Settings arrive as the page's `?params=` JSON (`title`, `subtitle` and any of your own read from it are free text: validate them in the scene).
- FrameMotion's fonts are served at `/_build/fonts/` (see [Bundled fonts](../fonts/README.md)); load them with `FontFace` before printing text.
- Every frame is `restart()` then the fixed clock stepped to its time at 60 steps a second. Anything a film animates must come from that clock: cues (`H.cue`), step hooks (`H.onStep`) and the camera controller. Reset seeded extras round a fixed point in `H.onRestart`, never round `H.target`: the harness runs restart hooks before it puts the camera back, so `H.target` there still holds the previous frame's camera target and the frame would depend on the frame drawn before it (found in this engine's first test: `paper-life`'s `reset(H.target)` as upstream's template writes it).

## Sound

Every piece that rises logs a paper flap (its time, size, pan and distance). `tools/paper-audio.mjs` plays the film on its fixed clock and renders those flaps with the kit's own paper synthesiser, and the film's score when it sets one (`H.setMusicRenderer`, `paper-music.js`):

```bash
node ../papercraft-engine/tools/paper-audio.mjs --out sound --params '{"title":"..."}'
```

It writes `sound/paper.wav`, `sound/paper-events.json` (each flap's time, for the sound layer) and `sound/music.wav` when there is a score. Mix them in FrameMotion's sound layer like any other effect track and measure the result.

## What is here

- `upstream/`: the papercraft skill unchanged (hashes in `integrations/papercraft/source-manifest.json`): `skills/papercraft/assets/lib/` (paper, cards, layered prints, hinges, light, lens, motion, life, paper sound and music), `examples/`, `templates/` (the popup-3d harness every film runs on, and popup-2d), `lights.json`, `references/`, `scripts/` (upstream's capture and measuring tools, kept as reference: FrameMotion's renderer replaces `capture.py`) and `tests/`. Its `SKILL.md` is `SKILL.source.md`, so FrameMotion keeps one skill.
- `films/harbour/`: FrameMotion's own demo film.
- `tools/paper-audio.mjs`: the paper sounds as WAV files.

The `papercraft` builder in `../engines/kit/builders.mjs` copies the kit and one film into a temporary folder, points every import map at the engines folder's three.js (0.187.0, the version upstream pins, never the CDN) and the bundled kit, serves FrameMotion's fonts, and adds `renderFrame(t)`.

## Left out

Upstream's gallery (21 JPEG stills: five worlds from the game the skill was distilled from and sixteen generated direction frames). They are its quality bar, to look at on GitHub at the pinned commit, not content; the method says never to copy them into a brief.
