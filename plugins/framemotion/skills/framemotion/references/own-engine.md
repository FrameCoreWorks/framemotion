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
5. **Three finished frames first.** Show three control frames at final quality: the hardest picture, the main character or product, and the end. Ask for a yes. If they are weak after two honest attempts, change the way (rebuild, a ready engine, a simpler look) before the film is built, and say so.
6. **Build in [layers](layered-work.md)**, one module per layer with a switch, so a correction touches one of them.

The engine is made for one film: no editor, no plug-in system, no options nobody asked for.

For one continuous 3D take, the shape that carries a launch or a brand film best, start from [one shot, one journey](one-shot-journey.md).

**The know-how is in two pages; read both before writing.** [Building an engine](engine-building.md): a working starter in one command (2D, 3D, shader, path tracing), time and repeatability, motion, simulation, text, music and sound, speed, checking, mistakes and their signs, licences. [The picture of an engine](engine-picture.md): light, materials, fog, water, particles, camera, colour. A rebuild of a ready engine uses the same pages.

## Make it render like the others

`node kit/new-engine.mjs night-harbour --from 2d|3d|shader`, run in the workspace copy of `assets/engines`, makes a working engine with everything below in place. By hand: a browser engine goes into the workspace copy of `assets/engines` as `<name>/index.html`, ends with `window.__framemotion = {engine, canvas, ready: true}` (`defineEngine` and `createRng` from `kit/engine-kit.mjs`) and gets an entry in that copy's `engines.json`:

```json
{"id": "night-harbour", "page": "night-harbour/index.html", "kind": "canvas", "size": {"width": 1080, "height": 1920},
 "params": {"seed": {"type": "integer", "default": 1}}}
```

`node kit/render-engine.mjs --engine night-harbour --frames 0,45,90 --out frames` then checks that every frame repeats, is not blank and reaches no network, and `kit/compose.mjs` can cut it together with other engines.

An engine outside the browser (C++, Rust, Python, Blender) writes numbered PNG frames from `(frame, seed)`. `python3 kit/check_external.py --cmd "... {frames} ... {out}" --frames 0,60,119` checks the same things: it draws the frames twice, the second time in the opposite order, and compares every pixel; then look at a contact sheet. A renderer that samples light at random takes its seed from the frame number, never from the clock. A denoiser works on one frame at a time, so look at ten frames in a row for shimmer and raise the samples if it shows. Compile and run a full render on the user's computer; in a cloud sandbox make control frames only.

## Keep it, or let it go

When the film is delivered, keep the engine's source with the project. If it could serve other films, tell the user once and say what it would need: settings, a second format, a test. Adding it to FrameMotion itself follows the checklist in the [engine contract](engine-contract.md#checklist-for-a-new-engine).
