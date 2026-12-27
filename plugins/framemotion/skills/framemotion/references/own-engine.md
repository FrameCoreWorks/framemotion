# Three ways to an engine: use, rebuild, write

The engine list is a start, not a limit. Claude can take a ready engine, find another one and rebuild it for the task, or write an engine for a single film. Decide per scene, from what the picture has to do, and say the choice to the user in one plain sentence with its risk. Do not bend the brief to an engine because it is in the list, and do not write an engine for something the list already does well.

| Way | Take it when | What you get and what it costs |
| --- | --- | --- |
| **1. Use** a ready engine | `menu.py pick` names one whose `about` is the scene, with the user's words, picture or data in its settings | fastest and tested; the look is the engine's |
| **2. Rebuild** a ready one | an engine here, or an open project found for the task, does the hard part, but the subject, layout, format or motion is wrong | the hard part is proven; you own the changes and their tests |
| **3. Write** one for this film | the idea rests on something no engine draws well (light in water, a material, a rule that drives the motion) and the user would see the difference | the look is exactly the brief's; more time, and nobody has tested it |

An ordinary scene of the user's own copy, logo and layout needs none of the three: it is a HyperFrames composition, with an engine only for the scenes that need one.

## 2. Find and rebuild

1. Start in the package: `menu.py pick`, then the [style finder](../assets/style-finder/README.md) (630 C++ styles), then GitHub, npm and PyPI. Name the hard part, not the film ("denoise a path-traced frame", "cloth in WebGL"), and look at two or three candidates.
2. Before any code runs, read at the source: licence (MIT, Apache-2.0, BSD or ISC to build in; anything else only as an idea), last change, what install scripts do, whether it needs a network, an account or a graphics card. Pin the exact version or commit.
3. State the download size and get the user's yes, as for every download.
4. Work on a copy in the project's workspace, never in the bundled folder. Keep the licence text and a line saying where the code came from and what changed.
5. Replace its clock first: the [engine contract](engine-contract.md) asks for `seek(t)` with the same picture whatever was drawn before. Then change the subject, the format, the palette and the motion. Remove what the film does not use.

## 3. Write one for the film

1. **Name the one thing the engine is for.** One sentence: the picture the story rests on. Everything else stays as simple as it can be.
2. **Take the hardest parts ready-made** from tested libraries, and write only what is particular to this film. Example: a night film that rests on hundreds of lamps reflected in waves. Intel Embree finds what each ray of light hits and Intel Open Image Denoise cleans the grain (both Apache-2.0, both run on a processor without a graphics card); the water, fog, rain, lamps, materials, camera, characters and animation are written for that one film. It is an example of the split, not a recipe: another film may need a text shaper, a physics solver, or nothing but a canvas.
3. **Name the simpler way too**, with what it would lose: here three.js, less risk, but weaker reflections. If the loss would not be seen at the delivery size, take the simpler way.
4. **Measure before promising.** Render a tiny test scene, then give seconds per frame times the number of frames, on the machine that will do the final render. Say what is not known yet.
5. **Three finished frames first.** Show three control frames at final quality: the hardest picture, the main character or product, and the end. Hide the labels. If scale matters and the size is unclear, show a familiar neighbour and [carry an edge across the cut](engine-building.md#cut-on-an-edge). Use existing approval or ask for the decision still needed. If they are weak after two honest attempts, change the way (rebuild, a ready engine, a simpler look) before the film is built, and say so.
6. **Build in [layers](layered-work.md)**, one module per layer with a switch, so a correction touches one of them.

The engine is made for one film: no editor, no plug-in system, no options nobody asked for.

For one continuous 3D take, the shape that carries a launch or a brand film best, start from [one shot, one journey](one-shot-journey.md).

**The know-how is in two pages; read both before writing.** [Building an engine](engine-building.md): a working starter in one command (2D, 3D, shader, path tracing), time and repeatability, motion, simulation, text, music and sound, speed, checking, mistakes and their signs, licences. [The picture of an engine](engine-picture.md): light, materials, fog, water, particles, camera, colour. A rebuild of a ready engine uses the same pages.

## Make it render like the others

In the project copy of `assets/engines`, start with `node kit/new-engine.mjs night-harbour --from 2d`. Use `3d` or `shader` for other starting points. Keep the generated menu fields. A hand-built browser page must also publish `window.__framemotion = {engine, canvas, ready: true}` after loading its resources. See [engine building](engine-building.md) for the clock and page contract.

## Prove the missing behaviour

Before writing code, complete this sentence in the project notes. “After one viewing, someone should be able to say ___. When I change ___ from ___ to ___, frame ___ should show ___, and the sound should ___.” Record the locked copy and facts, units, source, format, safe area, timing, end hold, approved music grid and available render time. Name the hardest second and one observation that would rule the idea out.

Run `python3 menu.py pick "hourly solar energy building a total" --format 9:16 --seconds 6` from the engines folder with its sibling style finder available. Replace the example words with what the picture must do. Inspect three matches with `python3 menu.py show <id>`. Use the same questions for each.

| Evidence to get | How to decide |
| --- | --- |
| Change one real input. Can you see the cause, read the result on a phone and hear the intended contact? | Use the simplest treatment that passes. Ordinary layout can stay in the composition. |
| Which part already works? What single input or layer would complete it? | Adapt a working mechanism when the missing part can be isolated. |
| What would a viewer lose with the nearest working alternative? Can the new scene repeat and fit the measured budget? | Write a project scene only for a visible loss worth that cost. Record the closest alternative and the reason in one sentence. |

Compare the hardest picture, subject and end with the simpler treatment at identical times and final quality. Turn off finish for a second look at the mechanism. Inspect the smallest type, trajectories, holds and contacts at delivery size. If the simpler version communicates as well, keep it. Carry existing approvals forward. Apply the two-attempt limit above to the weakest picture.

## Worked project proof

Suppose a single thread must show how six hours of solar generation add up. One square of cloth stands for one whole kWh. Compare with six bars and a total. If a viewer remembers sewing but misses the total or peak hour, use the bars. Require energy per interval. Power readings alone need an interval and an agreed integration rule.

Use a project copy of `assets/engines` with its pinned dependencies, sibling `style-finder` and any sibling engine folders the chosen shots use. Follow the [setup and licence checks](engine-building.md#start-in-five-minutes). Use existing download permissions. Work from the project engines folder.

```sh
node kit/new-engine.mjs sun-stitch --from 2d --size 1080x1920 --seconds 6
python3 menu.py --json
python3 menu.py show sun-stitch
```

Keep the starter provisional in the project until it draws the intended input. Replace the starter's demo settings in the generated project entry with this `params` object. Keep the other metadata and update the title, group, about, inputs, good_for and README to describe the actual drawing. Use settings only for things the film can change.

```json
{"kWh":{"type":"array","items":"number","minItems":6,"maxItems":6,"default":[0,2,4,3,1,0],"about":"Six hourly energy totals, each 0 to 6 whole kWh"}}
```

Replace `sun-stitch/scene.mjs` with this diagnostic scene. It uses coloured squares as a measurable stand-in for stitches. A bin starts at frame 30 + 18 times its zero-based index. Its last unit lands on the last frame of that bin. Both the picture and ticks read the same contacts.

```js
import {defineEngine} from '../kit/engine-kit.mjs';

export async function createScene({canvas, width = 1080, height = 1920, kWh = [0, 2, 4, 3, 1, 0]}) {
  if (width * 16 !== height * 9) throw new RangeError('Use a 9:16 canvas');
  if (!Array.isArray(kWh) || kWh.length !== 6 || kWh.some(v => !Number.isInteger(v) || v < 0 || v > 6))
    throw new RangeError('Expected six hourly totals of 0 to 6 whole kWh');
  const fps = 30, scale = width / 540;
  const contacts = kWh.flatMap((v, i) => Array.from({length: v}, (_, j) => ({
    i, j, frame: 30 + 18 * i + Math.ceil(18 * (j + 1) / v) - 1
  })));
  const events = contacts.map(c => ({t: c.frame / fps, sound: 'tick', label: 'stitch'}));
  const stateAt = frame => contacts.filter(c => c.frame <= frame);
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  function draw(cells) {
    g.save();
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.fillStyle = '#102b37';
    g.fillRect(0, 0, 540, 960);
    g.fillStyle = '#ffb646';
    for (const {i, j} of cells) g.fillRect(78 + 64 * i, 510 - 64 * (j + 1), 64, 64);
    g.fillStyle = '#fff5dd';
    g.font = 'bold 36px sans-serif';
    g.fillText(cells.length + ' kWh', 78, 575);
    g.restore();
  }
  return defineEngine({id: 'sun-stitch', width, height, fps, duration: 6, events,
    seek(t) { draw(stateAt(Math.floor(t * fps + 1e-8))); }});
}
```

```sh
node kit/render-engine.mjs --engine sun-stitch --frames 0,29,56,65,82,83,84,119,138,179 \
  --params '{"width":540,"height":960,"kWh":[0,2,4,3,1,0]}' --out proof
```

Count the filled cell centres independently of the displayed number. At 540×960 the centres are at `(110 + 64i, 478 − 64j)`. Double both coordinates at 1080×1920. Check every contact and its neighbours. The original tick frames are 56, 65, 70, 74, 79, 83, 89, 95, 101 and 119.

| Test input | Frame 83 | Frame 179 and tick count |
| --- | ---: | ---: |
| `[0,2,4,3,1,0]` | 6 | 10 |
| Move a unit to hour four, `[0,2,3,4,1,0]` | 5 | 10, with a different silhouette |
| Add one in hour five, `[0,2,4,3,2,0]` | 6 | 11 |
| Six zeros | 0 | 0 |
| `[0,2,-1,3,1,0]`, a fraction or a missing bin | reject | no film |

Replace the blocks with thread only after this passes. Check filled area and gaps in a separate mask and watch the tip travel. Changing the thread colour must leave the amounts and contact times intact. Preload real type and pictures. Make bad files, blank copy and unsupported letters fail early. Try the longest approved label and Polish diacritics. Compare cold, forward, shuffled, reversed and split results against the same serial frames on the same backend. Check alpha on dark and light backgrounds. Keep the plain drawing as an independent control.

## From proof to delivery

Follow the [reel workflow](reel-workflow.md). Place at least three frames per scene on the agreed beat grid and show every text transition. Include first, last, peak, holds and cut neighbours. Add a workprint with sound. Revisit the grid and sheet if the music changes. For an independent review, show the pictures before the intended answer and record what reads first, the inferred fact and the weakest frame. Work alone unless the user explicitly chose helpers.

After picture lock, test a complete 540p MP4 at the delivery rate with the real mix. For this example save the following as `plan.json` beside the approved six-second `mix.wav`. Mix the events into that file first. The seam sheet supplements the beat sheet. Set `SKILL_DIR` to the absolute FrameMotion skill folder.

```json
{"schema":"film-plan/1","size":{"width":540,"height":960},"fps":30,"audio":{"file":"mix.wav"},"scenes":[{"engine":"sun-stitch","duration":6,"params":{"kWh":[0,2,4,3,1,0]}}]}
```

```sh
node kit/compose.mjs plan.json --sheet seams.png
node kit/compose.mjs plan.json --out preview.mp4
python3 "$SKILL_DIR/assets/motion-quality/film_gate.py" deliver preview.mp4 --duration 6 --size 540x960 --fps 30
```

Watch the encoded film and listen through the last frame. Check text, pace, holds, sync, levels, headroom and both edges of each repair. Render the master on explicit request, including one already given. Keep the editable scene, input and units, commands, expected frames, credits, seed if used, timings, fallback and outstanding limits. In Studio return the requested evidence and outputs under `framecore-task-result/1` and leave stage decisions and delivery with Studio. In standalone work deliver directly.

## Outside the browser

An engine outside the browser (C++, Rust, Python, Blender) writes numbered PNG frames from `(frame, seed)`. `python3 kit/check_external.py --cmd "... {frames} ... {out}" --frames 0,60,119` draws twice in opposite orders and checks dimensions, opacity and visible colour. Inspect a contact sheet and check offline behaviour separately. A renderer that samples light at random takes its seed from the frame number, never from the clock. A denoiser works on one frame at a time, so look at ten frames in a row for shimmer and raise the samples if it shows. Compile and run a full render on the user's computer; in a cloud sandbox make control frames only.

## Keep it, or let it go

When the film is delivered, keep the engine's source with the project. If it could serve other films, tell the user once and say what it would need: settings, a second format, a test. Adding it to FrameMotion itself follows the checklist in the [engine contract](engine-contract.md#checklist-for-a-new-engine).
