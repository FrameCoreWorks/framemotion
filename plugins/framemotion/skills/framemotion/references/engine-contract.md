# Engine contract

Every engine in FrameMotion, whether a bundled copy or our own code, follows this contract so HyperFrames can render it frame-exactly. The helpers are in [the engine kit](../assets/engines/kit/README.md).

## Rules

1. **A pure function of time.** `seek(t)` draws the state at `t` seconds, for any `t` in `[0, duration]`. No wall clock, no `requestAnimationFrame` loop that carries state, no state from the previous frame. Forward, backward and direct seeks give the same picture, byte for byte, whatever frames were drawn before: a state the timeline sets at `t = 0` is already the page's starting state, and nothing keeps a layer rasterised at an earlier scale (no `will-change` on text). Test it by drawing a frame after a later one, as the Stickman test does. Frames are `0 … totalFrames − 1` and frame `f` shows `t = f / fps`, so `t = duration` is the end state but never a frame of its own; a motion-blur sample may still land on it.
2. **Seeded randomness.** Use `createRng(seed)`; never `Math.random`. Simulations are precomputed or rebuilt deterministically before seeking.
3. **One clock.** In HyperFrames, register the timeline from `bindToGsap(engine, gsap)`; never run a second clock.
4. **Input as JSON.** Copy, colours, fonts, assets and timing come in one JSON object the brief fills; no brand is built in.
5. **Sub-frames.** Motion blur, anti-aliasing and depth of field average `subframeTimes(...)`: the open shutter is centred on the frame time and split into equal strata, one sample in the middle of each. The shutter is a setting, not a hard-coded value. The photoreal lens plan uses exactly these times.
6. **Local and safe.** No network at render time, no account or key, and no server that runs commands sent from a browser page. Frames are written by the renderer (Playwright or a Node process).
7. **Credited.** Every third-party source is listed in `integrations/sources.json` with its full commit and licence; material in the package also has its `integrations/<name>/` folder (licence text, source manifest) and a line in `NOTICE`. Only MIT, Apache-2.0, BSD and ISC code; OFL fonts with their licence text.

## Where engines live and how they fit together

- All engines live in `assets/engines/` ([overview](../assets/engines/README.md)): one folder per engine, the shared [kit](../assets/engines/kit/README.md), and one `package.json` with exact versions for every engine. A new engine adds its dependency there, never its own `package.json`, so all three.js engines run the same three.js.
- [`engines.json`](../assets/engines/engines.json) registers each engine: id (the same as in `defineEngine`), page, size, sources (names from `integrations/sources.json`) and reusable blocks.
- Each engine has a page that sets `window.__framemotion = {engine, canvas, ready: true, checks}`; `render-engine.mjs` renders any registered engine the same way and fails a frame that does not repeat exactly.
- Engines reuse each other's blocks by relative import (a stickman scene can use the photoreal film grade). A block is a module with no global state, created per renderer.
- Settings an engine accepts are declared under `params` in its registry entry (type `integer`, `number`, `boolean`, `string`, `object` or `array`; default, min, max, `enum` for a fixed list of names, `items`, `minItems`, `maxItems` and `maxLength` for a list; `timing: true` when the setting changes the film's length); the renderer refuses unknown or out-of-range settings before a browser starts, and an error the page throws while starting ends the render at once.
- Settings several engines share are written once, in the registry's `settings` table: `all` (`speed`, `length`), `fitted` (`fit`, `focus_x`, `focus_y`, `track`) and one row per builder (`replace`, `colors`, `film`, or `spec` and `values`). An engine's own `params` add to them and win over them. `words` and `colors` in an entry list what `replace` and `colors` can change in its film.
- `"light": 1` on an entry sets its flat picture in a lit room (`kit/light.mjs`): one slow lamp, colour spilling onto the ground, soft shadows, air, fine grain. The engine gets the setting `light` (0 to 1.5; 0 keeps the picture as drawn). Give it to an engine that draws flat colours; leave it off where the engine has its own light, a printed or pixel look, or a clear ground.
- `width` and `height` work for every engine. `frame` says how: absent, the engine draws any size itself; a list of ratios, it lays itself out for those and is fitted into others; `"fitted"`, its layout is fixed, so the renderer follows its action, shows it whole over a blurred copy of itself or crops it (`fit`).
- **A wide film in a tall frame** (`fit: "follow"`, the default where the film has a track). A 16:9 picture shown whole in 9:16 is a band a third of the frame high, and a plain crop cuts the subject. A track says second by second which part of the picture matters: `[[second, centre, width], ...]`, the last two as parts of the picture's width. The window holds, eases to the next key, and jumps where two keys share a second. The bundled films have theirs in `kit/follow.json`. For your own film, or a bundled one whose words you moved, write one and pass it as `track`: render the film small every half second, put the frames on a contact sheet with a ruler from 0 to 1, and note per shot the narrowest window that keeps the subject and every word being read (0.5 to 0.7 for one figure, 0.9 and more for a wide title). Jump on the film's own cuts only, start a move half a second before the subject leaves, and look at the framed film once more: no half words at the edges. Words too small even then belong in a film laid out for 9:16.
- The renderer draws every requested frame, then draws them again in the opposite order (at most 24, spread over the film) and fails a frame that differs: a frame never depends on the one before it.
- Other registry fields a page may need: `"css_animations": "seeked"` when its seek pauses and places CSS animations itself (otherwise the screenshot jumps them to their end); `"transparent": true` for an overlay captured with alpha (screenshot pages; a canvas keeps its own alpha); `"critique"` naming a page function that checks the film itself (its FAILs stop the command line, exit 5, unless `--allow-critique`; `critique_allowed` lists known ones); `build.edits` for a launch film, a list of exact `[from, to]` replacements made at build time so a bundled upstream film stays byte-identical (each `from` must occur once, or the build stops); `flat_frames` for frames that are one colour by design (a drawing that starts on blank paper); `optional` files that may be missing; `allowed_blocked` outside requests an unchanged bundled page makes that are refused without failing.
- Engine code never reaches the network or starts a process; a test scans `.mjs`, `.js` and `.html` for it. At render time the renderer also blocks every request outside the engines origin, every WebSocket and every host name, so a slip in engine code fails instead of reaching out.

## From frames to an MP4 with sound

1. Render every frame: `node kit/render-engine.mjs --engine <id> --frames all --out frames/` (add `--once` for a long final render after a checked preview; add `--gpu` on a machine with a GPU). The command fails on a page error, a frame that does not repeat, or a flat frame.
2. Encode the PNG sequence with the same frame rate, and add the designed sound in the same step:

   ```bash
   ffmpeg -framerate 30 -i frames/<id>-%05d.png -i sound.wav \
     -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv" \
     -c:v libx264 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
     -crf 16 -c:a aac -b:a 192k -shortest out.mp4
   ```

   Keep the `-vf` line in every encode of PNG or canvas frames: without it FFmpeg uses BT.601, players read HD as BT.709, and the film shows other colours than the page (a green of 200 becomes 168).

3. Review the encoded MP4, not the PNGs: the usual frame QA, and loudness measured on the encoded file as [the sound reference](motion-sound-design.md) says (−14 LUFS for social, true peak at most −1 dBTP).

## From frames to a FrameCut motion request

An engine renders at its own frame rate and size (the launch films at 60 FPS, 1920×1080), and `kit/compose.mjs` takes whole frame rates only and writes opaque H.264. A FrameCut `motion-request` instead fixes `fps` (possibly `30000/1001`), `width`, `height`, `duration_frames` and `alpha`, and `attach-motion` refuses anything else. Conform the rendered PNG frames to the request in one ffmpeg step; the `fps` filter takes the engine frame nearest to each request frame, as `compose.mjs` does:

```bash
# alpha "straight": ProRes 4444 in a .mov (keeps the PNG alpha)
ffmpeg -framerate <engine fps> -i frames/<id>-%05d.png \
  -vf "fps=<num>/<den>,scale=<width>:<height>,tpad=stop_mode=clone:stop=-1,scale=out_color_matrix=bt709:out_range=tv" \
  -frames:v <duration_frames> -r <num>/<den> \
  -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 lower.mov

# alpha "opaque": H.264 in an .mp4
ffmpeg -framerate <engine fps> -i frames/<id>-%05d.png \
  -vf "fps=<num>/<den>,scale=<width>:<height>,tpad=stop_mode=clone:stop=-1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv" \
  -frames:v <duration_frames> -r <num>/<den> -c:v libx264 -crf 16 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 title.mp4
```

- `tpad` holds the last frame when the engine film is shorter than the request; when it is longer, `-frames:v` cuts it, so choose engine settings (or a `timing` param) that end the motion inside the requested length instead of cutting it off.
- When the engine's aspect ratio differs from the request, render the engine at the request's `width` and `height` (`--params`) rather than letting `scale` distort it.
- Never hand FrameCut a WebM for an alpha request: FrameCut does not read VP9 alpha, and `attach-motion` refuses the media as having no alpha. Never encode an overlay to H.264, which drops the alpha.
- Leave the sound out of the returned media: FrameCut owns the mix, so designed sound goes back as a separate WAV with its frame positions.
- Check the result before handing it over: `ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames,r_frame_rate,pix_fmt -of compact <file>` must report the requested frame count and rate (and a `yuva` pixel format for alpha). Review frames from the encoded file, not the PNGs.

## How an engine enters the package

- **Copy 1:1 (default).** The upstream files stay byte-identical at the pinned commit, with a `source-manifest.json` of hashes and a test that checks them (as the Animate and Anatomy engines do). Our adapter maps the engine's own clock to `seek(t)`: an engine that exposes `renderFrame(seconds)` needs only a builder in `kit/builders.mjs` and a registry entry with `adapter: "renderFrame"`; nothing in the copy changes.
- **Rewrite (only where needed).** When the code has to change deeply (the photoreal three.js blocks), we write our own code on the engine kit and keep the upstream's licence text and credit. Stickman Kino and Cutaway already followed this contract, so they are bundled 1:1 and FrameMotion's own code sits next to them (the vertical reel, the teardown).

## Checklist for a new engine

1. Recheck the licence at the commit pinned in `sources.json`.
2. Copy or write the engine in `assets/engines/<id>/`; add its adapter on the engine kit and its page.
3. Add its dependencies, pinned exactly, to `assets/engines/package.json` and refresh the lockfile.
4. Register it in `engines.json`.
5. Add a test that renders it through `render-engine.mjs` (frames repeat exactly, frames are not blank) and look at a contact sheet of the frames.
6. Add the credit (`integrations/<name>/`, `NOTICE`) and set its status in `sources.json`.
7. Run `python3 tools/check.py`; it prints the archive size.
