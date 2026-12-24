# Engine review, December 2026

Owner request 2026-12-22: look at every engine's picture and code, improve the weakest and the most used, leave the good ones alone. One group per release. Times are seconds a frame on four cloud processor cores without a graphics card, at the engine's own size. "Repeats" means the renderer drew the frames twice, the second time in another order, and got the same bytes. Licences and authors are in `NOTICE` and each engine's README.

## Group A: 3D

| Engine | Verdict | What was wrong, what changed | Time | Repeats |
| --- | --- | --- | --- | --- |
| `teardown-phone` | improved | Flat grey plates on black. Now: real screen picture, board, battery and coil, lit edges, a ground of light behind the object | 0.6–1.3 | yes |
| `teardown-watch` | improved | Same engine: screen washed out, parts hard to tell apart | 0.9–1.8 | yes |
| `anatomy-svg` | rebuilt | An empty white tile with a dot. Now an explainer film from one JSON file: an object comes apart, names its parts, closes and works; 16:9, 1:1 and 9:16 | 0.15 | yes |
| `photoreal-demo` | improved | A white ball and a bar with no subject. Now a brass top, a steel ball and a bowl on wood, sharp where it matters | 0.8–3.3 | yes |
| `photoreal-studio` | improved | The window was a clipped white patch, the canister grey. Now a hazy landscape outside, satin copper, a green box that reads as green | 6.9 | yes |
| `photoreal-room` | stays | Calm and believable; a test scene for baked light | 3.2–5.8 | yes |
| `quarks-3d-effects` | improved | Good fire on an empty floor beside a plain pillar. Now logs, a ring of stones, standing stones, fog and moonlight | see README | yes |
| `fluid-neon` | improved | Colours sank into the dark within two seconds. They now stay bright without burning out | 5.5 | yes |
| `fluid-ink`, `fluid-smoke` | stay | Strong | 2.4, 7 | yes (small size) |
| `cutaway-piranha` | stays | One of the best in the set | 7.5–15 | yes |
| Iso Glow kit (HyperFrames) | stays, two fixes | The first frame was drawn before the drawing knew the time; a zero step in `slits` never ended | not measured | not run |
| Blender kit and layers | stays | Guides and scripts; no Blender in this environment | `NOT_RUN` | `NOT_RUN` |

3D films that belong to other families (`reels-*`, `lemo-*`, `launch-3d`, papercraft) are judged with their groups.

### Code

- Accumulation camera: one broken pixel (NaN) in one of the sub-frames stayed in the sum and the bloom could spread it over the picture. It is now dropped.
- `anatomy` builder: takes a film file, checks it first and says in words what to change.
- Read and left alone: fluid driver, lens, film grade, baked-scene page.
- `NOT_RUN` for the whole group: a graphics card, macOS, whole films (frames were checked, not every second of motion).

## Group B: launch films, reels, app films, line figures, bots

| Engine | Verdict | What was wrong, what changed | Time | Repeats |
| --- | --- | --- | --- | --- |
| `reels-graph`, `reels-graph-pl` | new look | Grey 26 px labels and a thin black line on white: hard to read on a phone. FrameMotion's own template: words twice the size, one accent colour, a filled area, a dot at each value, a line of text at the end, Polish number format | 0.3 | yes |
| `hairline-spice-rack` | improved | Hair-thin grey lines and "jar 02" in a corner under the app's buttons. Stronger lines, a clear highlight, the spice's name inside the safe area | 0.2 | yes |
| `launch-*` (14 films) | stay | Clear type, real transitions; `launch-globe` has a nearly empty frame while it flies between countries, short enough to keep | 0.2–1.8 | covered by the suite |
| `kaventro-*` (5) | stay | Clean templates for app films; words are placeholders on purpose | 0.4–0.7 | covered by the suite |
| `reels-map-route`, `-voxel-build`, `-ps1-low-poly`, `-what-if-3d` | stay | Strong | 1.3 (map) | covered by the suite |
| `reels-minimal-line-art`, `reels-hairline-tree` | stay | Quiet by design; thin lines, so not for a noisy feed | 0.4–0.7 | covered by the suite |
| `bot-avatar`, `bot-avatar-reel` | stay | Clear at any size | 0.13 | covered by the suite |
| Takumi plates | stays | Not re-run in this review | `NOT_RUN` | `NOT_RUN` |

Read: the graph and hairline code in full; the other builders only where a frame looked wrong.

## Group C: art, lemo, paper, ink

| Engine | Verdict | What was wrong, what changed | Time | Repeats |
| --- | --- | --- | --- | --- |
| `art-keynote-ui` | improved | One lonely card and a caption about code. Now a title, three cards with counting numbers and one big number | 0.14 | yes |
| `art-flat-science` | improved | Few points, long empty moments. Now four points come in one by one and one is singled out | 0.05 | yes |
| `lineart-walker` | bug fixed | The paper colour belonged to the page, not the drawing: every frame was transparent and an MP4 came out black. The paper is now in the frame, for any scene built with this tool | 0.15 | yes |
| `excalidraw-sketch` | improved | Sample drawing with small notes; type about 40% larger | 0.07 | yes |
| `art-gallery`, `-speedrun`, `-style-studies`, `-kinetic-type-pl`, `-finance-chart-pl` | stay | Strong; the chart is plain on purpose | 0.25–3.9 | yes |
| `lemo-*` (22 films) | stay | The best-looking family: each film holds one style from the first frame to the last | 0.2–25 | yes |
| `collage`, papercraft, `anidoodle`, `lineart-village`, `lyric-sync` | stay | Strong | 0.4–8.8 | yes (papercraft: covered by the suite) |

## Group D: characters and drawn effects

| Engine | Verdict | What was wrong, what changed | Time | Repeats |
| --- | --- | --- | --- | --- |
| `stickman-vertical` | bug fixed | The running scene lost its speed lines when a render began inside it, as a render split between browsers does. Fixed in the shared renderer | 0.2–0.4 | yes |
| `stickman-hello`, `stickman-reel` | stay | Clear stories. In `-hello` the day names stand alone for two seconds before the chart grows; upstream's sample, left as it is | 0.4–1.3 | yes |
| `animate-starter` | stays | A starter piece, tidy | 0.65 | yes |
| `sakuga-fx`, `sakuga-fx-reel` | stay | Crisp drawn hits; made to sit over other pictures | 0.2 | yes |
| `sprite-stack` | stays | Clean | 0.15 | yes |

## Group E: old-game look and flat motion

| Engine | Verdict | What was wrong, what changed | Time | Repeats |
| --- | --- | --- | --- | --- |
| `pixel-torch`, `pixel-big-explosion`, `pixel-level-up` | improved | Small in the frame, lost on a phone. Samples now start at scale 8, 4 and 8; `scale` still changes it | 0.05–0.2 | yes |
| `pixel-slash-wipe` | stays | Fills the frame | 0.2 | yes |
| `mg-*` | stay | Strong, each a full piece with its own idea; `mg-isometric` is the slowest at 14 s a frame | 0.3–14 | yes |
| Cinetic kit | stays | Not re-run in this review | `NOT_RUN` | `NOT_RUN` |

## Group F: library pages

| Engine | Verdict | What was wrong, what changed | Time | Repeats |
| --- | --- | --- | --- | --- |
| `pixi-filter` | rebuilt | Promised effects on a picture and had no way to give it one; the sample was coloured bars. Now `picture`, `title` and `color`, and a night city drawn in code when no picture is given | 0.05–0.2 | yes |
| `gl-transition` | improved | Circles and bars as sample pictures. Now a sunrise over a lake and a city at night | 0.1 | yes |
| `torph-text` | improved | The system's font, one colour, small. Now eight packaged faces with Polish letters, colours, and a size that fits the longest text | 0.2 | yes |
| `p5-brush` | rebuilt | One rectangle and one circle. Now a cup and pears, a mountain lake, and three helpers for a new drawing | 0.7–2.5 | yes (not on GitHub's runner, known) |
| `tsparticles` | improved | Confetti all of one small size; now near and far pieces | 0.2 | yes |
| `paper-shader`, `css-doodle`, `meme-inserts` | stay | Do their one job | 0.1–0.3 | yes |
| `reanimate` | stays | A faithful port of Reanimate's examples: a source of methods, not of finished looks | 0.3–5 | yes |
| Library folders, Rust Motion, Style finder, atlas, scenes, starters | stay | Not engines with a sample film; not re-run in this review | `NOT_RUN` | `NOT_RUN` |

### Code, groups C to F

- Shared renderer: the step that forces a full repaint hid the frame's element, and a scene that sets its own visibility stayed painted. It now fades the element as well.
- Every engine in these groups was drawn at two frames in the order later, earlier, then again: all repeat, `stickman-vertical` after its fix. Papercraft was left to the suite.
- Read in full: the library pages, the gl-transitions page, the line-art and pixel builders, the Stickman seek. The rest only where a frame looked wrong.
- `NOT_RUN`: a graphics card, macOS, whole films watched at speed.

## Second round: every engine to a finished look (2026-12-23)

Trigger: the owner asked for the engines that exist to be brought to master level, without new ones. The frames of all of them were looked at again and ordered from the weakest. Where the words above say "stay", this table is newer.

| Engine | Verdict | What was wrong, what changed |
| --- | --- | --- |
| `lyric-sync` | improved | Even lines on an empty page. Now a poster setting (rows fill the measure), a lit stage with dust and paper, a line that rises as the next one comes, and an own picture behind the words |
| `launch-type`, `launch-type-pl`, `launch-charts`, `launch-shapes`, `launch-particles`, `launch-ui`, `launch-ui-vertical`, `launch-cartoon`, `launch-3d`, `art-kinetic-type-pl`, `art-finance-chart-pl` | improved | Flat colour to the edges. One shared studio light (`light`) |
| `reels-hairline-tree` | redrawn | Hairlines. Now a wooden tree with roots that blossoms on the payoff |
| `reels-minimal-line-art` | redrawn | A dot on thin lines. Now a ball of light on solid steps that light up backwards on the payoff |
| `sakuga-fx`, `sakuga-fx-reel` | improved | Small effects on empty cream. A printed manga page behind every hit (`background: manga`), larger moves; `paper` and `none` stay |
| `pixel-torch`, `pixel-level-up`, `pixel-big-explosion` | improved | Alone in the dark. Now in a hall or over a valley lit by the effect itself |
| `stickman-hello`, `stickman-vertical`, `stickman-reel` | improved | A line on one flat colour. Painted places with depth (`place`), contact shadows. A bug: the grain of every later scene of a `reelLook` film lay over the picture as grey fog, because a filter paints inside a hidden scene |
| `lineart-walker` | improved | One lamp, and empty paper when the man had walked out. Now a street, and the camera goes with him |
| `torph-text` | improved | One flat white word on black. The melting word is now a rounded body of liquid metal or gloss in a studio (`finish`); `flat` stays |
| `css-doodle` | improved | Scattered flat tiles. A new default pattern: woven tubes on turning squares that always meet (`doodle: ribbons`); `tiles` and `rings` stay |
| `hairline-spice-rack` | improved | Dim outlines. Each jar holds its spice, the only colour in the picture; the chosen one and its name light up |
| `excalidraw-sketch` | improved | Lines that appeared by themselves on flat white. A pen draws them on grained paper under a lamp (`ground: board`); `plain` stays |
| `sprite-stack` | improved | A car on empty pale grey. It stands on the viewer's own street or meadow, which turns with it, with a see-through shadow and lamps that light the ground (`ground`) |
| `bot-avatar`, `bot-avatar-reel` | improved | An object on pure white. A lit studio in its own colour (`background: studio`) |
| `kaventro-blank`, `art-flat-science` | improved | Flat colour to the edges. The shared studio light |
| `mg-line-art` | improved | The drawn city faded to a dim 3-pixel trace. The line is 4.5 pixels, the width the author uses for reels, and stays gold |
| `meme-inserts` (0.42.0) | redrawn | Flat outlined words and small shapes. Now solid letters, a clock that races and stops, a scratched record, veins, an inked arrow |
| `reanimate` (0.42.0) | new finish | Thin black lines on white. Now chalk on a lit blackboard; `finish: plain` keeps the clean picture |
| `collage` (0.42.0) | improved | Flat colour discs under the pictures. Now torn from thick paper, with fibres and a shadow |
| `fluid-neon` (0.42.0) | new film | Two mirrored jets flooded the frame with flat colour. Now the streams cross, curl and fade into the dark |
| `reels-map-route` (0.43.0) | new light | A flat white city. Now dusk with lit windows, lamps and a glowing route; `mood: day` keeps the white one |
| `teardown-phone`, `teardown-watch` (0.43.0) | improved | A small object on an empty dark ground. Now a lit, mirroring floor, a larger object and a stack as tall as the frame |
| `reels-graph`, `reels-graph-pl` | redrawn | A small thin line alone on a page. Now a solid wall in a lit room whose ridge is the graph, with a ball of light rolling up it |
| `pixel-slash-wipe` | improved | A cut from nothing to a starry nothing. It now cuts from a lit hall to a night town, so it shows what a transition does |
| `reels-map-route` (0.45.0) | improved | Flat purple roofs and empty streets. Now traffic, shops, brick and plaster, furnished roofs, lamps on the bridges, a river that moves, and bloom |
| `launch-3d` (0.45.0) | improved | Matte solids on one colour. Now a studio: softboxes, metal, a polished floor that mirrors the letters (`finish: studio`); `flat` stays |
| `launch-globe` (0.45.0) | improved | Land that could hardly be seen on a dark ball. Now a sun behind the upper right, bright land, a glint on the sea, a burning edge and fixed stars (`finish: sunlit`); `flat` stays |
| `launch-particles` (0.45.0) | improved | One flat layer of sparse dots. Now twice as dense, with specks near the lens and light in the air (`finish: deep`); a replaced name now shows in 9:16 and fits |
| `animate-starter` (0.45.0) | improved | Few flat props and a serif caption. Now a lit paper theatre with depth, a story from the drawing to the garden, and its own font (`finish: lit`) |
| `fluid-smoke` (0.45.0) | improved | Grey smoke. Now lit by a warm and a cool lamp, with its own shadow (`light_left`, `light_right`); `none` for both gives the grey back |
| `kaventro-mobile`, `kaventro-desktop` (0.46.0) | improved | A flat phone and a flat window on an empty pale page. Now a device with a body, glass and a shadow that turns in a daylit room (`finish: studio`); `flat` stays |
| `paper-shader` (0.46.0) | improved | A soft gradient, as any site has. Now seen through fluted glass with refraction and highlights, in deeper colours (`finish: glass`); `plain` stays |
| `pixi-filter` (0.46.0) | improved | A faint ripple over a dim picture. Now a flash and a wall of glassy air that splits the light (`effect: blast`), and a camera that leans in; the plain ring stays as `shockwave` |
| `gl-transition` (0.46.0) | improved | Two simple built-in pictures. Now a lake at sunrise with mist and pines, and a night city with haze, signs and a river that reflects it |
| `tsparticles` (0.46.0) | improved | Paper on plain black. Now in a hall with two spotlights and a polished floor (`stage: lit`); `flat` stays |
| `art-keynote-ui` (0.46.0) | improved | Flat navy cards. Now glass cards over a lit horizon; naming a `theme` in the spec gives flat cards |
| `photoreal-room` (0.47.0) | new scene | A cube, a sphere and a plate in a room. Now a breakfast table in a beam of morning sun: steam, dust, leaves, books, a pear |
| `photoreal-studio` (0.47.0) | new scene | Props on a table. Now a logo plaque in low evening sun, with the window and moving leaves thrown across the wall |
| `photoreal-demo` (0.47.0) | improved | A ball that only rolled past. Now it hits the top, which staggers and settles |
| `fluid-ink` (0.47.0) | improved | Ink on even paper. Now in a dish of water, with body, shadow, refraction and a web of light (`water: deep`); `flat` stays |
| `kaventro-story` (0.47.0) | improved | Flat panels and a flat mascot. Now a daylit set, a clay mascot, panels and a phone in space (`finish: studio`); `flat` stays |
| `kaventro-overlay` (0.47.0) | improved | Bare text over the footage. Now smoked glass and a chip on the word being said (`finish: glass`); `flat` stays |
| `anatomy-svg` (0.47.0) | improved | An object on an empty ground. Now on a gridded mat with a real shadow, shaded faces, an assembly line and a light on the part being named |
| `reels-what-if-3d` (0.48.0) | improved | People put together from capsules, with loose hands. Now sculpted faces that move, hands with bent fingers, sleeves with folds |
| `reels-voxel-build` (0.48.0) | improved | Flat noon light. Now the day passes into dusk and the windows light the grass (`mood: evening`); `day` stays |
| `launch-pixel` (0.48.0) | improved | Plain blue sky and round hills. Now a dithered sunset with stars, layered hills and pines (`finish: dusk`); `flat` stays |
| `launch-photo` (0.48.0) | improved | Photo cards on a bare ground. Now a lit room with a mirroring floor (`finish: lit`); `flat` stays |
| `launch-overlays` (0.48.0) | improved | A flat bar. Now lacquer with shadow, edge, gleam and a travelling light (`finish: lacquer`); `flat` stays |
| `launch-story` (0.48.0) | improved | Flat sets and a flat map. Now a 3D night city, wet asphalt with neon, lamp light, grain (`finish: noir`); `flat` stays |
| 35 wide films of the `lemo-*`, `mg-*` and other groups (0.48.0) | framing only | A small picture between two blurred bands in 9:16. Now a window follows the action (`fit: follow`) |
| `reels-ps1-low-poly` (0.49.0) | improved | One evening light, and the ten years only in the caption. Now they flicker through the train's windows and end in a winter night with lamp light, snow and breath (`mood: years`); `evening` stays |
| `art-gallery`, `art-speedrun`, `art-style-studies` (0.49.0) | improved | In 9:16 the lower half was empty and the sides cut. Now whole, with a window that follows the scene; the style studies have a museum label in place of a tiny grey strip |
| `excalidraw-sketch` (0.49.0) | improved again | A small strip in 9:16, and outlines that appeared while the pen was elsewhere. The camera stays near the pen, which draws every stroke |
| `hairline-spice-rack` (0.49.0) | improved again | Jars that only lifted, a name under the app's buttons, one format. The lid floats and the spice turns in the air; name in the safe area; 9:16, 1:1, 16:9 |
| `pixel-slash-wipe`, `sakuga-fx-reel` (0.49.0) | other formats | The cut covered a band of a tall frame; sound words left a wide one. Both fixed |
| `mg-morph` (0.50.0) | improved | One shape on an empty ground. Now a cut-paper world stands behind each shape, with depth and shadow (`finish: layered`); `flat` stays |
| `mg-cel-boil` (0.50.0) | improved | The sparks could only write one Chinese word. Now a stroke alphabet writes any word, Polish letters included |
| `mg-hud`, `mg-pixel`, `mg-bauhaus`, `mg-flat-vector` (0.50.0) | words | Chinese lines left in the picture. Now English by default, whole dialogue in the pixel level, your own tagline in the flat city |
| `quarks-3d-effects` (0.50.0) | improved | A grey blob of smoke, one burst of sparks, blurry dots for magic, under an empty black sky. Now a night clearing with stars, firs, shadows and bloom; flame tongues, a spark fountain, a rune ring with ribbons |
| `p5-brush` (0.50.0) | two new drawings | Small sketches in the middle of the page with lines through one another. Now a windowsill and a mountain lake that fill any format, with hidden lines |
| `cutaway-piranha` (0.50.0) | improved | A white dashboard. Now the machine at night under water, with beams, plankton and a rim light (`look: deep`); `page` stays |
| 24 `lemo-*` films (0.51.0) | improved | The end card could not carry the client's name and kept the demo's credits; six styles stopped on Polish words. Now `signature` and `line` in the style's lettering, and Polish letters everywhere |
| `lemo-glass-product`, `lemo-lowpoly-island` (0.51.0) | improved | Mostly empty frame: a product on black, an island on a flat sea. Now a lit backdrop and closer cameras; clouds, islets, glinting water (`look: full`); `author` stays |
| `lemo-impasto` (0.51.0) | fixed | The end-card lines sat outside the captured canvas and never reached the film |
| `mg-aurora-glass` (0.52.0) | improved | The name was fixed and a Chinese line stayed. Now any name, with the ring in place of its "o", and your own chat lines |
| `mg-liquid` (0.52.0) | improved | Only four-letter names. Now 3 to 14 letters, shared among the drops |
| `mg-isometric` (0.52.0) | improved | One flat daylight and one name. Now a night with lit windows (`time: night`) and names of any length; `day` stays |
| `mg-synthwave` (0.52.0) | improved | The script line lost Polish letters. Now it is written whole |
| `lineart-village` (0.52.0) | improved | One evening from one fixed view. Now spring, snow or rain, four times of day, and a camera that moves in (`camera: still` keeps the author's view) |
| `papercraft` (0.52.0) | improved | One dawn; a wide film was framed as a tall one, far away. Now closer, and a night with the lighthouse beam (`time: night`) |
| `anidoodle` (0.52.0) | improved | The hand could draw only a file. Now also your own words (`words`); a stray line across small counters is gone |

`fogged-window` was built in 0.36.0, on the day this round began, and was not changed again.

Tried and dropped: the general studio light (`light: studio`) on `art-keynote-ui`, `kaventro-desktop`, `kaventro-mobile`, `kaventro-story`, `mg-flat-vector`, `mg-cel-boil` and `mg-morph`. They have a ground of their own, and clean product screens only got greyer.

After 0.52.0 every engine in the registry has been improved in this round or, for `fogged-window`, newly built in it.

## Run on a Mac (2026-12-24, 0.52.0; fixes in 0.52.1)

All 111 engines, two frames each, on an M4 with macOS and Chromium 151: 105 passed, none took over 180 s, the whole run about 14 minutes. The other six: `reanimate` (did not start), `kaventro-mobile` and `kaventro-desktop` (a repeated frame differed in 3 of 6 runs; none of 6 with `--disable-partial-raster`, with the same picture), `kaventro-overlay` (empty between titles, which is right for an overlay), `launch-type-pl` (K and A a hair too close with macOS lettering), `launch-globe` (two labels under 4.5:1). `--gpu` drew in software there; with `--use-angle=metal` WebGL reports the M4 and a cutaway frame takes 2.7 s instead of about 10 s.

Second run the same day, on 0.52.1: `reanimate`, `kaventro-overlay`, `launch-type-pl`, `launch-globe`, `lemo-art-deco` and `cutaway-piranha` pass, but `kaventro-mobile` and `kaventro-desktop` do not. The first run had made its repeats inside one process, which hid the fault. In fresh processes a repeated frame kept black or old tiles (4.6 to 17.2 % of the pixels) in 12 of 12 runs, and on the laptop in 5 of 6 with `--gpu`. `--num-raster-threads=1` alone cured these two (0 of 24) but put noisy tiles into `stickman-reel` (5 of 6). Putting the page together on the processor as well (`--disable-gpu-compositing`) left 0 of 6 faulty in each of the four engines tried, and on Linux no pixel changed in nine engines, so 0.53.2 does that for every engine rastered on the processor, with or without `--gpu`.
