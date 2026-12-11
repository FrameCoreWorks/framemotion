# Engines

One folder for every engine FrameMotion renders frame by frame: our own engines and, as they are wired in, adapters for the bundled ones. Each follows [the engine contract](../../references/engine-contract.md), is listed in [`engines.json`](engines.json) and is rendered by the same tool, so engines share one clock, one dependency set and one test path.

| Path | What it is |
| --- | --- |
| `kit/` | [Engine kit](kit/README.md): time, seeded randomness, sub-frames, the GSAP/HyperFrames bridge, the renderer `render-engine.mjs` and `compose.mjs`, which joins scenes from several engines into one film |
| `engines.json` | The registry: id, page, size, sources, reusable blocks |
| `package.json`, `package-lock.json` | The one dependency set of all engines, pinned exactly (three.js 0.187.0) |
| `photoreal/` | [Photoreal three.js blocks](photoreal/README.md): accumulation camera, film grade, baked window light, procedural materials and props, with demo, room and studio scenes |
| `gl-transitions/` | [gl-transitions engine](gl-transitions/README.md): 236 transitions between two pictures (unchanged shaders, our wrapper) |
| `libraries/` | [Library engines](libraries/README.md): Paper Shaders, PixiJS filters, css-doodle, torph, tsParticles and p5.brush on our clock (npm packages, not copied) |

Registered engines:

| Id | Engine | How it is wired |
| --- | --- | --- |
| `photoreal-demo` | Our [photoreal blocks](photoreal/README.md) on a demo scene | own page |
| `photoreal-room` | Baked window light on a plain room (test scene) | own page |
| `photoreal-studio` | Procedural materials and props in the baked room (test scene) | own page |
| `gl-transition` | [gl-transitions](gl-transitions/README.md), any of 236 shaders | own page, unchanged shaders |
| `animate-starter` | The bundled [Animate engine](../animate-engine/ENGINE.md), its starter piece | builder `animate`, adapter `renderFrame` |
| `anatomy-svg` | The bundled [Anatomy engine](../anatomy-engine/README.md), its SVG fixture | builder `anatomy`, adapter `renderFrame` |
| `kaventro-blank`, `-overlay`, `-mobile`, `-desktop`, `-story` | The bundled [kaventro film templates](../kaventro-engine/README.md) | builder `kaventro`, adapter `seek` |
| `hairline-spice-rack` | The [Hairline](../hairline/README.md) example | builder `folder`, adapter `renderFrame` |
| `paper-shader`, `pixi-filter`, `css-doodle`, `torph-text`, `tsparticles`, `p5-brush` | [Library engines](libraries/README.md) | own page, library from `node_modules` |
| `stickman-hello`, `stickman-vertical`, `stickman-reel` | The bundled [Stickman engine](../stickman-engine/README.md): two of its sample films and FrameMotion's vertical cartoon reel | builder `stickman` (the engine's own `compose`), adapter `seek`; `"duration": "page"` takes the film's length from its voice lines |
| `launch-type`, `-shapes`, `-cartoon`, `-3d`, `-charts`, `-pixel`, `-particles`, `-ui`, `-ui-vertical`, `-photo`, `-overlays`, `-globe`, `-story` | The bundled [Launch engine](../launch-engine/README.md): twelve launch-film styles on one core, any format from one film (its chooser also covers the kaventro templates) | builder `launch` (fonts from `@fontsource`, the engine's own `build.mjs`), adapter `renderFrameAt`, `"duration": "page"`, its own check `"critique"` |
| `art-gallery`, `-speedrun`, `-style-studies`, `-kinetic-type-pl`, `-finance-chart-pl`, `-flat-science`, `-keynote-ui` | The bundled [Art engine](../art-engine/README.md): art-style films drawn in code and parameterized explainer clips from a spec | builder `art` (font stand-ins for the faces that are not bundled, the clip spec, the engine's own `prepare` and `renderFrame`), adapter `renderFrameAt`, `"duration": "page"` |
| `pixel-torch`, `-big-explosion`, `-level-up`, `-slash-wipe` | The bundled [Pixel engine](../pixel-engine/README.md): one pixelfx effect, scaled up with whole pixels | builder `pixel` (FrameMotion's player steps a fresh effect from 0 to each frame), adapter `renderFrameAt`, `"duration": "page"` |
| `lemo-art-deco`, `-ascii-crt`, `-backrooms`, `-blueprint`, `-crayon-book`, `-engraving`, `-glass-product`, `-hologram-hud`, `-impasto`, `-iso-infographic`, `-lowpoly-island`, `-midcentury-toon`, `-one-line`, `-papercut-red`, `-risograph`, `-rubber-hose`, `-shadow-puppet`, `-spy-titles`, `-stained-glass`, `-swiss-motion`, `-tilt-shift`, `-ukiyoe`, `-urban-sketch`, `-whiteboard` | The bundled [Lemo engine](../lemo-engine/README.md): one Lemo-Opuscar style's demo film, or a film written for that style | builder `lemo` (copies the core and one style, bridges `window.render(t)` to the clock) |
| `reels-graph`, `-graph-pl`, `-map-route`, `-minimal-line-art`, `-hairline-tree`, `-voxel-build`, `-ps1-low-poly`, `-what-if-3d` | The bundled [Reels engine](../reels-engine/README.md): seven 9:16 reel beats from a small spec and a 3D cartoon explainer from a film folder | builder `reels` (the style's own `build.py` checks the spec; GSAP, three.js and fonts from this folder), adapter `seek`, `"duration": "page"` |
| `teardown-phone`, `teardown-watch`, `cutaway-piranha` | The [Cutaway engine](../cutaway-engine/README.md): FrameMotion's labelled exploded views from a spec (fast, software is fine) and the bundled piranha film (60 fps, a GPU) | builder `cutaway` (the engine's own `sims/build.mjs`), adapter `renderFrame` |
| `mg-cel-boil`, `mg-liquid`, `mg-morph`, `mg-synthwave`, `mg-aurora-glass` | The bundled [MG styles engine](../mg-styles-engine/README.md): five style films from mg-styles-15 that draw any moment with `renderAt(t)` | builder `mgstyles` (the film in its upstream layout, open fonts and stand-ins, our grain plate), adapter `renderFrame` |
| `anidoodle` (one engine, 32 styles, the setting `style`; new styles in `styles.json`) | The bundled [anidoodle engine](../anidoodle-engine/README.md): hand-drawn animation in 32 styles (embroidery, sumi-e, halftone, chalkboard, crayon, woodblock and more), many showing the drawing being made | builder `anidoodle` (FrameMotion's esbuild bundles the film with the upstream page host), adapter `renderFrame` |
| `reanimate` (one engine, 109 examples, the setting `example`) | FrameMotion's own [Reanimate engine](reanimate/README.md), a JavaScript port of the Haskell library Reanimate: self-drawing vector lines, shapes and sprites on easing curves, colour maps, TeX text, map projections and mathematics (Fourier circles, tangents, a star field, balloon), printing the same SVG as Reanimate | own page, adapter none (the page's `seek`), `"duration"` from the example |
| `papercraft` (one engine, the setting `film`, or `folder` for a world of your own) | FrameMotion's own [papercraft engine](../papercraft-engine/README.md) on the bundled papercraft kit: a pop-up paper diorama in three.js that rises on hinges under a tilt-shift lens, in any format; its demo film `harbour` takes your words on its title card | builder `papercraft` (the kit and one film, import maps pointed at the pinned three.js), adapter `renderFrame`, `"duration": "page"` |
| `collage` (one engine, the setting `film`, or `folder` for a project of your own) | FrameMotion's own [collage engine](../collage-engine/README.md) on the bundled collage-skill kit: a paper-collage explainer of cut-out engravings and photos, ransom-letter words, torn paper and maps, every piece timed to a word of the voice or song; 9:16 engraving reel or 16:9 Vox-style film; demo `time-zones` | builder `collage` (the kit and one film; runs its build.mjs, GSAP and fonts from this folder), adapter `renderFrame` (seeks the film's GSAP timeline), `"duration": "page"` |
| `lyric-sync` (one engine, the setting `timing` for your song, `look` plotter, pop or karaoke) | FrameMotion's own [lyric-sync engine](../lyric-sync-engine/README.md), adapted from pdoom-video: a song's words appear word by word as they are sung (or are written by a glowing pen in a single-line font), each line's page cut on the beat grid, under a film look of bloom, halation and grain; any format | builder `lyricsync` (the page, your timing file and one font), adapter `renderFrame`, `"duration": "page"` |
| `excalidraw-sketch` (a way of `lemo-whiteboard`, the setting `way`) | FrameMotion's own [Excalidraw sketch](../excalidraw-engine/README.md): your own `.excalidraw` drawing drawn on stroke by stroke in its sketchy look (rough.js and perfect-freehand from `npm ci`, Excalifont), any format | builder `excalidraw` (the page and your file), adapter `renderFrame`, `"duration": "page"` |
| `sakuga-fx`, `sakuga-fx-reel` (the setting `film`, `background` `none` for an overlay) | The bundled [Sakuga engine](../sakuga-engine/README.md): anime hits (impact stars, slashes, bolts, speed lines, sound words) from a cue film timed in seconds or on beats, any format, palette and accent settings | builder `sakuga`, adapter `renderFrameAt`, `"duration": "page"` |
| `sprite-stack` (the setting `sheet` for your own slice strip) | The bundled [Sprite-stack engine](../sprite-stack-engine/README.md): a pixel object of stacked slices that turns or explodes like 3D, with time of day, outline and shadow | builder `spritestack`, adapter `renderFrameAt` |
| `fluid-ink`, `fluid-smoke`, `fluid-neon` (the settings `film` and `look`) | FrameMotion's own [Fluid engine](../fluid-engine/README.md) on the adapted WebGL fluid simulation: ink in water, rising smoke, glowing colour from emitters and bursts, stepped frame by frame | builder `fluid`, adapter `renderFrameAt`, `"duration": "page"` |

Launch film or kaventro? A designed short loop with motion blur and several formats from one film is a `launch-*` style; the user's own screenshots or screen recording in a device, or a film edited as HTML and CSS, is a `kaventro-*` template ([chooser](../launch-engine/README.md#pick-a-launch-film)).

Bundled engines stay byte-identical in their own folders (a test checks their hashes); a builder in `kit/builders.mjs` makes their page in a temporary folder and an adapter wraps the page's own clock (`window.renderFrame(seconds)` or `window.seek(t)`). Any Animate piece, Anatomy page, kaventro film, Stickman film folder, cutaway sim folder, launch film folder, reel spec or art clip spec renders the same way: add an entry with its piece folder, page options or template kind. A page may list files that are allowed to be missing in `optional` (a film's music in a silent render); any other missing file fails the render, and outside requests are blocked and listed in the report.

## Run

Copy this folder to the workspace as `engines` (see [first setup](../../references/first-setup.md#runtimes)), then:

```bash
npm ci --ignore-scripts   # .npmrc keeps unused peer packages (p5.js) out
node kit/render-engine.mjs --engine photoreal-demo --frames 0,30,59 --out frames
```

Add `--gpu` on a machine with a graphics card; without it Chromium renders in software (slow but identical in method). `--params '{"samples":32}'` passes settings to the engine page. The tool needs Playwright with Chromium (it also finds the Animate engine's pinned copy). GSAP 3.15.0 is installed by `npm ci` and never bundled: the Stickman films load it from `node_modules`, and the engine tests use it too. esbuild 0.28.1 and the Inter and JetBrains Mono font packages are there for the cutaway builder, which bundles a sim folder with three.js into one page. From frames to an MP4 with sound: [engine contract](../../references/engine-contract.md#from-frames-to-an-mp4-with-sound).
