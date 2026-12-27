# Building an engine of your own

How to write a small engine for one film, from an empty folder to checked frames. First decide that you need one: [use, rebuild or write](own-engine.md). The picture itself (light, materials, particles, water, camera, colour) has its own page: [the picture of an engine](engine-picture.md).

An engine here is one function: **time in, finished picture out**. Everything below protects that.

Contents: [Start](#start-in-five-minutes) · [Shape](#the-shape-of-an-engine) · [Time](#time-and-repeatability) · [Motion](#motion) · [Simulation](#things-that-must-be-simulated) · [Text](#text) · [Music and sound](#music-and-sound) · [Speed](#speed) · [Outside the browser](#an-engine-outside-the-browser) · [Checking](#checking) · [Mistakes](#mistakes-and-their-signs) · [Licences](#licences-and-keeping-it)

## Start in five minutes

Work in a copy, never in the installed plugin. `<skill>` is the folder of this skill.

```bash
cp -R <skill>/assets/engines engines && cd engines && npm ci --ignore-scripts
node kit/new-engine.mjs night-harbour --from shader --size 1080x1920 --seconds 6
node kit/render-engine.mjs --engine night-harbour --frames 0,54,107,179 --out frames
```

(`npm ci` downloads the shared libraries, so it needs the same yes as every download.) The first command after it makes `night-harbour/scene.mjs`, a working scene, and registers it. Then replace the subject and keep the shape. An engine "from nothing" may keep the starter's skeleton (settings, layers, `seek`, text on top); its picture, motion and light must be new.

| `--from` | Take it for | It already has |
| --- | --- | --- |
| `2d` | type, shapes, charts, paper, particles | fitted text, springs, sparks, motion blur, grain |
| `3d` | solid objects, products, rooms | three.js, studio light, real materials, soft shadows, depth of field, film grade |
| `shader` | anything worked out per pixel: water, fog, glow, abstract matter | camera rays, waves with true reflections, haze, four passes in float precision (scene, glow, finish), a count of broken pixels |
| [`starter/path_traced.py`](../assets/engines/starter/path_traced.py) (copied by hand) | glass, caustics, metal, light that bounces | Mitsuba 3 and Intel Open Image Denoise on a plain processor |

Which one: take the simplest that can draw the film's hardest picture. Flat design never needs 3D. A shader draws thousands of soft lights cheaply but is a poor place for a detailed product. three.js draws a product well but fakes glass and bounced light. A path tracer gets those right and costs seconds to minutes a frame. Two scenes of one film may use two engines; `kit/compose.mjs` joins them.

## The shape of an engine

```js
export async function createScene({canvas, width, height, fps, duration, seed, title, hits, layers_off}) {
  // 1. once: load fonts and pictures, measure text, roll all random numbers, build geometry
  // 2. layers: small functions of t, lowest first, each with its switch
  // 3. return defineEngine({id, width, height, fps, duration, events, seek(t) { /* draw everything for t */ }});
}
```

- **Settings come in, nothing is typed twice.** Words, colours, seed and beats are arguments with defaults, and each one the film changes is listed under `params` in the workspace's `engines.json`: an unlisted setting is refused. `render-engine --params '{"title": "Port się budzi", "hits": [0.5, 1.02]}'` passes them.
- **Layers are functions with a switch** (`layers_off`), so a correction touches one place and you can look at a layer alone. Order and checks: [layered work](layered-work.md).
- **Sizes come from the frame.** Take `u = Math.min(width, height) / 1080` as the unit; never write 540 for "the middle".
- **Two canvases for GPU work:** the 3D or shader view is drawn on its own canvas, then copied onto the final 2D canvas, where the text goes on top at full sharpness.
- Keep it to one or two files. No editor, no plug-in system, no option nobody asked for.

Helpers, all tested and without dependencies. Read the comment above each before use:

| From | Use |
| --- | --- |
| `kit/engine-kit.mjs` | `defineEngine`, `createRng(seed)`, `halton`, `subframeTimes` |
| `kit/craft.mjs` | `track` (keys over time), `spring`, `ease`, `span`, `smoothstep`, `stagger`, `pulse` (answer to beats), `createNoise` (n1, n2, n3, fbm, curl), `createParticles`, `createStepper` (simulation), `fitDistance`, `createShake`, `safeBox`, `fitText`, `mixColor` |
| `kit/passes.mjs` | `createPasses(gl)`: `program`, `target` (float pictures), `draw`, `broken` (counts NaN pixels) |
| `photoreal/` | `createAccumCamera` (depth of field, shutter, smooth edges), `createFilmGrade`, baked light, procedural wood, steel, plaster, props |

### Several passes

One shader is enough until a layer needs the picture of another one: glow, a map worked out once and read many times, drops that bend what is behind them. Then draw into targets and read them in the next pass, as the shader starter does:

- Order: maps (height, thickness, masks) → the scene in linear light → things laid on top (drops, sparks) → glow at a quarter of the size → finish (tone curve, grain) → text on the 2D canvas.
- Targets are 16-bit float, or bright lamps are cut at white before the glow and dark gradients get bands. 32-bit only for data such as positions.
- A pass never reads the target it draws into: two targets, swapped.
- What does not change with `t` is drawn once in setup.
- `checks: {brokenPixels: () => passes.broken(scene)}` makes the renderer look for NaN after every frame (exit 6).

## Time and repeatability

A film is rendered in pieces, out of order, on several machines, and corrected later. So frame 90 must be the same picture whether frame 89, 5 or nothing came before it.

- Everything is a formula of `t`. Never `position += speed`; write `position = start + speed * t`.
- No `Math.random`, `Date.now`, `performance.now`, `requestAnimationFrame`, CSS transitions or GSAP playing by itself. A GSAP timeline is fine when paused and moved with `timeline.time(t)`.
- Random numbers are rolled once from the seed, in setup. For noise that changes every frame (grain) the seed is the frame number: `Math.round(t * fps)`.
- Give every object its own random generator (`createRng(rng.int(0, 0xfffffffe))`): adding one lamp then does not move all the others.
- `seek` sets everything it uses: a canvas state it changed is restored, a uniform is set each time, visibility is written both ways (`mesh.visible = t > start`, not only `= true`).
- A frame shows `t = frame / fps`. The end of the film, `t = duration`, is never drawn; the last frame is one step earlier. For a loop, make frame `totalFrames` equal frame 0 by building on whole turns: `sin(2πt / duration · n)`; for noise, walk a circle: `n2(r·cos a, r·sin a)` with `a = 2πt / duration`.

### From touch to result

If one flick commits the change, carry the edge through release. A pause over an exposed button can imply a second input. Show the instruction first. Try one sweep of sound for the drag and give the result time to read. If the user really must choose, hold there and show the next touch. See [Apple on continuing a gesture](https://developer.apple.com/videos/play/wwdc2018/803/).

```js
import {flow} from '../kit/craft.mjs';

export function handoff(start, up, finish, dragged, width) {
  const edge = flow([[start, 0], [up, dragged], [finish, width]]);
  return frame => ({
    finger: edge(Math.min(frame, up)),
    edge: edge(frame)
  });
}
```

In a starter scene, set `const swipe = handoff(0, 18, 30, 90, 240)` once. For a left swipe subtract `swipe(frame).finger` and `swipe(frame).edge` from the respective starting x positions in pixels. Fade the touch at frame 18. Step through 17–19 and check that the row keeps going.

## Motion

- **Place the decisive frame first.** Work back to the preparation and forward to what gives way. Inspect the last two gaps before contact. A careful placement closes those gaps. A falling object widens them until the support takes its weight. Small throw, long recovery and little rebound can suggest a heavy load. See [Lasseter on timing, anticipation and overlapping action](https://users.cs.northwestern.edu/~animation/Lasseter_1987.pdf).
- **One focus can contain several motions.** Let a hand lead a sleeve, then stop the hand while the cloth passes it. Try `flow([[0, 0], [0.4, 60], [0.9, 80], [1.4, 0]])` to pass through poses. Two equal keys hold. The default `track` brakes at each key. Give a key its own incoming curve when speed must carry through.
- For a flexible settle try `spring(t, {hz, damping})`. Start near 2 Hz for slow, 4 Hz for quick. Damping 0.5 overshoots from rest, 1 settles directly. Use `alive(t, {seed, link})` for a living figure in small doses: 1 to 2 % of the height on the chest, 1 to 2 degrees on the head (`link` 2 follows the hip), a blink of 3 frames every 2 to 5 s from the seed, another seed for each figure. Hold it still only for a decision.
- **Motion blur** is an average of moments inside the open shutter: 8 samples for flat work, 16 to 32 in 3D, half a frame long (`shutter: 0.5`). Fast things without it stutter at 30 fps. The exception is what is small **and** fast (drops of a burst, sparks, the edge of a tear): half a frame turns drops into pills and an edge into grain. Give those a shutter of 0.05 to 0.15, or draw them as streaks on purpose. If the copies are visible as separate ghosts, raise the samples; do not lengthen the shutter.
- Repeated things (leaves, lamps, letters) get different phases and slightly different speeds from the seed. The same movement twice in one picture reads as a machine.

### A struck bar

Use the [bar score](own-sound.md#a-bar-the-picture-can-play) for this exercise. Save as `stroke.mjs` beside your engine's `scene.mjs`. The striker starts at 0 and touches the bar at 1. The note sets the lift and the instant of contact. The slope of the quadratic fall gives the speed in units of the rest-to-bar distance per second. Send a fraction into the bar as the tip lifts away.

```js
import {track, spring, ease} from '../kit/craft.mjs';

export function stroke({t: hit, velocity}) {
  const lift = 0.32 * velocity, drop = 0.18;
  const tip = track([[hit - 0.38, 0], [hit - drop, -lift],
    [hit, 1, k => k * k], [hit + 0.23, 0, ease.outCubic]]);
  const speed = 2 * (1 + lift) / drop;
  return t => ({
    tip: tip(t),
    bend: spring(t - hit, {from: 0, to: 0, velocity: 0.21 * speed, hz: 4, damping: 0.23}),
  });
}

export function strikes({events, fps}, note) {
  return events.filter(e => e.part === 'Bars' && e.note === note)
    .map(e => stroke({...e, t: Math.round(e.t * fps) / fps}));
}
```

Call `const taps = strikes(song, 62)` once with the exported JSON and film rate. Sample `taps[0](frame / song.fps)` for the first D4. Multiply both offsets by the rest-to-bar distance. At 30 fps the tip reaches the bar on frame 18. On 19 the tip retreats and the bar bends. For repeated notes sum the bends, and give the same tip 0.61 s between hits or alternate hands. For a soft placement try easing to rest with no bend and listen again.

## Things that must be simulated

Order of choice:

1. **A formula**, whenever one exists: springs, falling, orbits, waves, `createParticles` (launch, gravity, drag). Instant at any frame.
2. **A flow field**: move points along `noise.curl` for smoke, dust and schools of fish. It has to be stepped for long paths, but short ones (under a second) can be summed inside the frame.
3. **`createStepper`** for what has no formula: cloth, flocks, stacking, reaction-diffusion on a small grid. It replays fixed steps from a stored checkpoint, so any frame can be asked for. `init()` returns plain data, `step(state, t, dt)` changes it. Use a fixed step (120 Hz), a fixed order of objects, and no clock. Frame 900 the first time costs all steps before it.
4. **Baked**: rigid bodies or fluid run once with a tested solver (Rapier, Blender), saved per frame as numbers, then only played back. The Remotion physics starter in this skill works this way.

## Cut on an edge

Does the first view show what matters? A close-up can show a mechanism and hide its size. Try a familiar object beside it in the same plane. Cut closer on the click that puts it to work. Keep the eye on an edge of the object through the change of view. [Walter Murch on changes of scale and sound](https://www.filmsound.org/murch/interview-with-walter-murch.htm).

The [composer's match](mixing-engines.md#the-plan) takes centres and sizes. For a straight cut between drawings in your own engine, match the **direction** too. Take the same two points in the same order. The first pair is local to the drawing, the second is where those points land in the shot across the cut, in canvas units.

```js
export function matchLine([x,y], [u,v], [X,Y], [U,V]) {
  const dx=u-x, dy=v-y, ex=U-X, ey=V-Y, d=dx*dx+dy*dy;
  if (!d || (!ex && !ey)) throw new Error('Choose two distinct points in each picture');
  const a=(ex*dx+ey*dy)/d, b=(ey*dx-ex*dy)/d;
  return [a,b,-b,a, X-a*x+b*y, Y-b*x-a*y];
}
```

For example, `g.save(); g.transform(...matchLine([0,0], [100,0], [20,40], [80,60])); draw(g); g.restore();` places the drawing's first 100 horizontal units along the sloping edge. For a moving mark, project it **one frame back** for the outgoing drawing. Freezing both sides at the same coordinates costs a step. Inspect the last two positions and the next two. Only the chosen line matches. Let the rest of the view change.

## Text

- Load the font before measuring: `await document.fonts.load(FONT(100), title)`. The starter page brings Inter Variable, which has Polish letters. For another face change two places: the stylesheet link in the engine's `index.html` (`../node_modules/@fontsource/lora/600.css`, one file per weight, Polish letters included; or an `@font-face` with a local OFL file) and `FONT` in `scene.mjs`, with the same family and weight. Check a frame with "ąćęłńóśźż ĄĆĘŁŃÓŚŹŻ": a fallback face shows as letters of another weight.
- `fitText` picks the largest size that fits, balances the lines and keeps one-letter Polish words with the next word. Fit once in setup. Text that is fitted per frame jitters.
- `safeBox(width, height)` gives the default area for text: in 9:16, 14 % free at the top, 35 % at the bottom, 90 of 1080 px at the sides. It is a default to adapt, not a law.
- Minimum sizes for a phone: a headline about 90 px of 1080, supporting text 44 px. Give the full line [one continuous read](motion-craft.md#readable-holds).
- Text sits on the final 2D canvas, above the grade. Text inside the 3D world (on a wall, a product) is a texture: draw it on a canvas at twice the size it appears, set `colorSpace = SRGBColorSpace` and `anisotropy` to the maximum.
- **Words that are mirrored in the scene** (in water, in glass) are two layers: the sharp ones on the 2D canvas and a copy only the reflected ray may see. If the camera ray sees that copy too, the letters get a false glow.
- Contrast first: over a busy picture, darken or calm the picture behind the words instead of adding an outline.

### Where does the change belong?

Try covering the second value. Does the change now look like a fact about the first? Keep the marks to scale, bring the two counts to a common reading line with guides back to the marks, then draw from old to new. Place the change over the connection. See [ONS on placing annotations](https://service-manual.ons.gov.uk/data-visualisation/guidance/annotations).

Measure each settled count as `[centreX, width]`. Reserve the widest point of the moving label, border and overshoot included. Find its x once so the text stays put.

```js
export function changeX(a, b, widest, gap) {
  const [left, right] = a[0] <= b[0] ? [a, b] : [b, a];
  const min = left[0] + left[1] / 2 + gap + widest / 2;
  const max = right[0] - right[1] / 2 - gap - widest / 2;
  const middle = (left[0] + right[0]) / 2;
  return min > max ? null : Math.max(min, Math.min(max, middle));
}
```

For `40 h → 32 h`, try `changeX([140, 120], [380, 100], 96, 8)` for the `−20%` label. If the answer is `null`, give the comparison its own line at a readable size. Check the first visible frame and the hold at phone size.

## Music and sound

- Beats come in as `hits` in seconds. `python3 <skill>/assets/motion-sync/music_map.py` measures them in a song, or the user gives a list. Choose the sound the eye follows. A bass pulse can continue under a held pose until a single high note releases it.
- The engine answers with `events: [{t, sound, label}]`, the moments that need a sound, taken from the same variables as the picture. The renderer's report repeats them as `sound.hits`, ready to paste:

```bash
python3 <skill>/assets/motion-sound/footage.py contract film.mp4 --out sound.json \
  --hit "1.2:impact:door lands" --hit "2.4:tick:lamp lights"
```

  For a film carried by its sound, write the sound too: [your own sound](own-sound.md) takes the same contacts and speeds the picture uses, or lets the picture read the notes. Otherwise plan and mix as in [motion sound design](motion-sound-design.md). Sounds: whoosh, landing, click, release, tick, impact, boom, riser, shimmer. When the timing changes, the events change with it.
- Picture that follows loudness (a pulsing light) reads numbers analysed beforehand, one per frame, passed as a setting. An engine never listens to live audio.

### Play the rhythm in the lead

If the main shape drifts evenly while tiny details keep the beat, try changing just its travel. Take a few accents from one audible part. Keep the same poses on those notes and borrow time from either side for a burst of speed. See [Su on speed and perceived timing](https://pubmed.ncbi.nlm.nih.gov/24632323/) and [Davis and Agrawala on visual rhythm](https://www.abedavis.com/files/papers/VisualRhythm_Davis18.pdf).

```js
import {flow} from '../kit/craft.mjs';

export function phrase(end, accents, radius) {
  const keys = [[-1, -1], [0, 0], [1, 1]];
  for (const f of accents) {
    const span = 2 * radius;
    if (!(radius > 0 && f - span > keys.at(-1)[1] && f + span < end - 1))
      throw new RangeError('Space accents farther apart or reduce the radius');
    keys.push([f - radius, f - span], [f, f], [f + radius, f + span]);
  }
  return flow([...keys, [end - 1, end - 1], [end, end], [end + 1, end + 1]]);
}
```

For five seconds at 60 fps set `const lead = phrase(300, [43, 109, 184], 5)`. Use `lead(frame) / 60` in the path and its shadow. Keep the song and background on real time. In the ten frames around each accent the path now covers twenty frames of its own time. Check the largest step at playback size. If it jerks, compare with the unaltered glide.

## Speed

Measure cold setup, an early and a difficult late sequence, repeat checks, saving and final encoding on the delivery machine. Time the same frames with one worker and two workers, three times in alternating order. Compare pixels, memory and median elapsed time including setup. Keep one worker unless splitting wins within the memory budget. A six-second film at 30 fps costs 15 minutes of drawing at a steady five seconds per frame, before setup and encoding. Simulations may cost more at the end. For a working input test and fallback, see the [project proof](own-engine.md#worked-project-proof).

- Work at a small size (`--params '{"width": 540, "height": 960, "samples": 4}'` when the engine lists them) and check only a few frames; judge light, grain and small text at final size.
- Setup is paid once, `seek` every frame. Move everything constant into setup: noise tiles, text layout, geometry, gradients, a still background drawn on its own canvas.
- Shader: cost = pixels × samples × loops inside. Halve the loop first, then the samples. Leave a loop early when its contribution is below a visible step.
- three.js: many equal objects are one `InstancedMesh`; one shadow lamp; shadow map 1024 to 2048 fitted tightly round the subject.
- `getImageData` and `ctx.filter = 'blur()'` on a full frame are slow. Blur a quarter-size copy and scale it up.
- Without a graphics card, WebGL runs on the processor. Measured in a cloud container with four cores at 1080×1920: starter `2d` 0.3 s, `3d` with 16 samples 4 s, `shader` with 12 samples 4 s; the path-traced starter at 540×960 and 48 samples 4.5 s. With a graphics card pass `--gpu`: much faster, and possibly one level different in places, so render the whole film in one way.

## An engine outside the browser

C++, Rust, Python or Blender is right when a tested library there does the hard part. The contract stays: a command that takes frame numbers and a folder and writes one PNG per frame.

- The renderer's random seed is the frame number. Noise with a fixed seed looks like dirt on the lens.
- Check it with `kit/check_external.py`, which runs the command twice in opposite order and compares every pixel:

```bash
python3 kit/check_external.py --frames 0,60,119 \
  --cmd ".venv/bin/python film.py --frames {frames} --out {out}"
```

- Expect surprises from libraries. Mitsuba 3.9.1 reorders the lamps on each load, and the grain with them, until `load_dict(..., parallel=False, optimize=False)`; the check found it, no eye would have.
- **Path tracing** (Mitsuba 3 or Embree with your own code): few samples (32 to 96) and a denoiser that also gets clean colour (albedo) and surface direction (normal) pictures. Glass and mirrors stay noisy longest. Denoise the linear light before the tone curve; add grain afterwards. Low samples make the cleaned picture crawl between frames: look at five neighbouring frames, and raise the samples until flat areas stand still.
- **From nothing, in C or another fast language**, pays when the surprise comes out of a calculation nobody sells: light bent by a computed water surface into a chosen picture, growth, an inverse problem. What worked in such a trial (450 lines of C, no libraries):
  - Ask first what the viewer sees for the first time. If a ready engine can give that look, use it.
  - **One field of numbers drives every layer.** The same grid gave the height of the water, its slope, the light on the floor and the shafts in the haze, so nothing can drift apart. Blending two such fields, not two pictures, gives a morph in which the light itself flows.
  - **Test numbers before looking at pictures:** a case with a known answer, energy in equals energy out, a flat surface gives even light. A pretty picture hides a wrong formula.
  - Split the files by reason to change: mathematics, type, light and image, and one file for this film (target, timing, camera).
  - Work each frame out from nothing, not from the one before. With several threads, add their parts up in a fixed number of portions and a fixed order: sums of fractions depend on order, and only then is the picture the same on any number of cores.
  - Write deliberate departures from physics (stronger haze, wider colour split) in the code as such.
- Pin versions, give the download size, get a yes. Write the exact install line in the engine's README.

## Checking

1. `render-engine.mjs` (or `check_external.py`): every frame repeats, none is blank, no page error, no network, no broken numbers when the page has `checks.brokenPixels`. It also names frames with far more pure white than the others: a flash is fine, a blot is a NaN.
2. **Look at the pictures**, at full size, not only at the report. Frames worth asking for: the first, each arrival, the middle of the fastest move, each hold, the last.
3. **Five neighbours** (for example 60 to 64) side by side: things that pop, crawl or flicker show only there. `assets/motion-quality/flash_check.py` finds flashes in the encoded film.
4. Compare with the brief as a stranger: what is the first thing I see? Can I read it on a phone? Does anything touch, cut into or hide the text? Would I notice the hardest picture?
5. Switch layers off one at a time. A layer nobody misses goes.
6. Test the settings the user will change: a long title, Polish letters, another colour, 16:9 if it is needed, another seed.
7. Encode, then check the MP4 (banding in dark gradients appears only here), then sound. The commands are in [the engine contract](engine-contract.md#from-frames-to-an-mp4-with-sound).

Show three finished frames before building the whole film. When the user asked not to be stopped, or asked only for frames, look at them yourself as the user would and go on. Two honest attempts at the **same way** without a good picture mean another way, not a third coat of effects; correcting a picture that already works is not an attempt.

## Mistakes and their signs

| Sign | Cause | Cure |
| --- | --- | --- |
| "does not repeat", exit 3 | state from the previous frame, a clock, an unseeded random number | write every value in `seek`; seeds from setup or the frame number |
| Repeats alone, differs by 1 level now and then | the browser changes its raster method under load | registry `"raster": "cpu"` for a 2D canvas or element page |
| A white or black blot in one frame, the frame "repeats" all the same | NaN: root or power of a negative number, division by zero, `normalize` of a zero vector, `acos` just above 1; glow then spreads one pixel over half the picture | `max(x, 0.0)` before `sqrt` and `pow`, `clamp` before `acos`; count with `passes.broken` |
| Black or empty frame | shader did not compile, or the subject is behind the camera or outside near and far | check compile status and throw; draw a plain bright material first |
| `Unexpected identifier` in a shader file | a backtick inside the shader's comment ends the JavaScript string | no backticks in shader text |
| First frame has other letters | text drawn before the font loaded | `await document.fonts.load` with the same weight and the real text |
| `Unknown setting` | setting not listed in `engines.json` | add it under `params` with type, default and `about` |
| Bright specks | one ray hit a tiny strong lamp | cap one sample's brightness; make the lamp bigger |
| Moiré stripes in stretched light or points | samples from a regular pattern pulled apart | let each sample's spot grow with the local stretch, or jitter the pattern |
| The calculation grid shows in light | linear interpolation has jumps in its slope, and light shows the slope | interpolate smoothly (quadratic or cubic), or a finer grid |
| More iterations do not improve an edge | the grid is too coarse or the target too sharp | soften the target by 2 or 3 cells, double the grid |
| Sparkling water, grids, far detail | detail smaller than a pixel | fade detail with distance; more samples |
| Stripes on lit surfaces | shadow bias too small | `normalBias` 0.01 to 0.03, tighter shadow camera |
| Flickering faces | two surfaces in the same place | leave a gap of a few thousandths; raise `near` |
| Bands in a dark gradient | 8-bit steps | grain of about 0.01 to 0.02 after the tone curve |
| Everything grey and flat | colour textures not marked sRGB, or the tone curve applied twice | mark colour textures sRGB, data textures linear; one tone curve at the very end |
| White patches without detail | light too strong before the curve | lower the exposure or the lamp until only lamps are white |
| Plastic look | every material equally smooth, one lamp, sharp edges | [the picture page](engine-picture.md) |
| Object slides on the floor | shadow or contact missing | contact shadow, reflection, a knock on landing |
| Works at 9:16, broken at 16:9 | numbers in pixels, camera fitted to one side | unit `u`, `fitDistance` |
| Slower with every frame | objects made inside `seek` and never freed | make them in setup; `dispose()` what must be remade |

## Licences and keeping it

- Build in only MIT, Apache-2.0, BSD or ISC code, public-domain dedications, and OFL fonts. Read the licence file at the pinned version, not the badge. Shaders on Shadertoy are non-commercial unless their author says otherwise: learn the idea, write your own. "Free" models, textures and HDRIs have their own licences: note source and terms.
- A formula or a published method is free to use; someone's code for it is not. Name the paper or author in a comment.
- Write at the top of the scene file what it is, what is taken from where, at which version and under which licence.
- The engine stays in the user's project with a short README: what it draws, the command, the settings, seconds per frame, what was not tested. With the seed and the settings the film can be rendered again next year.
- Worth keeping for later films only if its subject was not the point. The rules for adding one to FrameMotion are in [the engine contract](engine-contract.md).
