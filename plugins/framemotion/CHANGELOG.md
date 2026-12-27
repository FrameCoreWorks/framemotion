# Changelog

## 0.57.1 (2026-12-27)

Trigger: the second half of the owner's 2026-12-27 request, found by editing the ready films with other words, names and formats and by judging short films made with 0.57.0.

**Your words in the ready films**

- Launch, chart, lower-third and particle films keep short, long and Polish words inside the frame and clear of the lines around them, let a long name settle before the cut, and accept an emptied line instead of crashing.
- A moving background in Word Gestures no longer skips or repeats a picture at a half-frame beat, and a film rendered in parts has the same frames as one rendered whole.
- Contact sheets of 70 and more scenes are drawn instead of coming out empty.

**Craft**

- Worked examples: a difference that is visible halfway, a phrase of music taken from the movement of the picture, and a click that is not covered by the cloth or curtain it releases.
- `listen.py sync` tells a held note from silence, so it no longer asks for a hit where the music already carries the cut, and it can inspect a single short contact.

**Review**

- The critique judges the format that will be shown, reads titles over a moving layer, sorts key frames by number, and separates a cropped subject from grain or light at the edge.
- The acceptance examples no longer claim that a person watched or listened. Those answers stay open until someone reports them.
- `menu.py cast` says which scenes found no engine, and its suggested commands run from the caller's folder.

**Not tested:** people have not compared the films; Windows.

## 0.57.0 (2026-12-27)

Trigger: the owner's request to make films less alike, deepen the craft and speed up the engines. An audit rendered real films with 0.56.0, measured them, and fixed what failed or wasted time.

**Ideas and craft**

- The [idea room](skills/framemotion/references/idea-room.md) uses every detail of the brief before it repeats one, and no operation, engine group or rule comes twice in a row. Before, a short draw could leave out the very thing that changed.
- [Motion craft](skills/framemotion/references/motion-craft.md) asks what the viewer must see change instead of prescribing the same devices for every film. New worked pieces in [building an engine](skills/framemotion/references/engine-building.md): a strike with weight, a swipe carried through release, a cut matched on an edge, a change label between two values, movement that plays the accents of a song.
- `critique.py --action FRAME` shows the decisive gesture frame by frame, which an ordinary sheet can miss. The critique no longer asks a logo for a logo, or a single title for line spacing; it reads the longest real hold.
- `menu.py pick` searches by the subject and ignores numbers and units. `menu.py cast` keeps each scene's own colours unless a shared look is given.
- Launch copy advice is kept for scripts that sell or announce.

**Speed, same pictures**

- Measured on this repository's own films, processor time: studio lighting 27 to 33 % less, a lit film cropped to another format about half, a held or trimmed clip 33 % less with a fraction of the disk space, a review sheet of a long clip about half, Animate and liquid type 2 to 5 times less. Scenes of one film share a browser, which takes about a third less memory in a mixed film.

**Fixed**

- Transparent titles were exported on white. Pasted Polish letters (a letter and a separate accent) moved or vanished. The accent of Ś crossed the line above in the Polish launch film. Words after a line break ran off a caption. Long typed lines never finished.
- A missing sound track, picture, font or an overlay outside the film is named before or during the render instead of passing unnoticed. Small and vertical sizes of the clash film keep their hits; ordinary titles fit the particle film.

**Not tested:** people have not judged the new films or advice; macOS, Windows and a graphics chip.

## 0.56.0 (2026-12-26)

Trigger: the owner sent an open Blender skill for review and chose to bring over the parts that are better than ours. Blender scenes had no physics that a single frame could ask for, few ready materials, no estimate before a render of an hour, and no check for one broken frame.

- **[Blender scene tools](skills/framemotion/assets/blender-scene/README.md)**: falls with bounces, swings, rattles and ripples as functions of time; plaster, oak, cloth, brass and seven more materials with wear, nothing downloaded; `render_plan.py` measures three frames and gives the samples, minutes and disk space before the render.
- **[`lone_frame.py`](skills/framemotion/assets/motion-quality/README.md#lone-frame-check)**: finds a frame unlike both of its neighbours in a film or a folder of frames.
- **[Blender pictures that look photographed](skills/framemotion/references/workshop/blender-realism.md)**: what looks computed and how to fix it, hands that hold, robot joints, the quick engine, time.
- From the Blender motion graphics skill by Seif Hashish (MIT, 59b40dd), credited in NOTICE and SOURCES. Found and fixed on the way: its long pendulums froze in the air after six seconds.
- `NOT_RUN`: EEVEE, a graphics chip, a Mac, use in a finished film.

## 0.55.0 (2026-12-26)

Trigger: ten films for ten brands, made in one batch. The owner: each has some idea, the execution is not perfect, four of six look like the same style. One brief had been used for all of them, and what the brand studies said about movement never reached the storyboards. The owner accepted three rules.

- **[Not the same film again](skills/framemotion/references/not-the-same-film.md)**: `film_gate.py siblings` puts a new film, or its key frames before anything is animated, above the earlier ones in grey. The same hero, framing or build in two of three means another direction, unless a series was asked for.
- **The brand in the movement**: for a named brand the study covers how its own films cut, move, set type, sound and end, goes into the passport and names one trait per shot.
- **Quiet stretches**: `motion_activity.py` lists every stretch of 1.5 s and longer in which almost nothing changes, and each needs a reason. It is a note and never a failure: on 21 films a loved one was as quiet as the criticised ones.
- Trial (a third reel for one client whose two earlier ones had drawn people; Claude Sonnet, Claude Code on Linux, two runs each): with these rules 2 of 2 put the board above the old films and left the drawn people out; before them 0 of 2 made that comparison, one left the people out by itself and one kept the illustrated character story.
- `NOT_RUN`: a finished film made with these rules, a named brand's own films studied this way, a person's judgement of one.

## 0.54.0 (2026-12-25)

Trigger: the owner sent two reels in which phone controls act out one word per scene, with "learn this", "improve it" and "make it a universal base for any reel", and then asked for more gestures, a finer look, a kit that FrameMotion chooses by itself and joins with other engines, and at last a very large base with every gesture finished, in 60 frames a second, a hundred of them, each making sense, and shown on plain white. FrameMotion had phones and single glass effects, but no method for a word performed by a control and no way to build such a film without writing it from scratch.

- **[Gesture kit](skills/framemotion/assets/gesture-kit/README.md)**: a film from one JSON list. 100 acts of our own, each with its picture, its way out and its sound: 25 of a phone in the hand (key, toggle, slide, typed message, chat, notification, heart, stars, basket, card payment, fingerprint, progress, camera…), 15 things on a table or a wall (padlock, knob, plug, magnet, blocks, dominoes, chart, clock, departure board, map pin, stamp, target, shop sign…), 18 that touch the whole picture (lens, cut, card turned over, peeled corner, zip, torn paper, broken glass, wiped frost, spotlight, dust in the wind…), 13 from a home and a table (envelope, gift, doors, bulb, coffee, a toast…), 13 of work and movement (battery, gauge, scales, rocket, puzzle, stairs, coin, barbell…), 13 of people (signature, call, voice, vote, route, camera, a mended heart…), a bare scene, a plain line, and a closing name or logo in glass that is filled with the film's colours. Any order and number; the way out of each act opens the next board. Any brand colour becomes a readable world, photos work as backgrounds, four sizes, own font. The light in a control takes a colour of the film that stands out on each background. Drawn at 60 frames a second by default, or at 24, 25, 30 or 50 to suit the footage. Beat, chords and a sound on every touch are written from the same times as the picture. `plan` checks a film, `frames` shows it before a render, `build` makes a HyperFrames project.
- **Plain style** (`"plain": true`): one white or light ground for the whole film, dark things and type, and a strong colour at the moment of the gesture. Things keep their own colour: the sun is yellow, a plant green.
- **Engine `word-gestures`**: the kit is in the engine menu, so `menu.py pick` and `cast` propose it and `compose.mjs` joins it with any other engine. The other way round, a board's background may be the user's clip or a live scene of another engine, seen through the glass and opened by the gesture. Light pictures get dark type by themselves.
- **[The word does what it says](skills/framemotion/references/word-acts.md)**: how to pair a verb with a control, the order inside one board, the gesture as the transition, the ending, what makes glass look like glass. Nothing from the references is copied.
- `NOT_RUN`: HyperFrames render, a Mac, a human listener.

## 0.53.8 (2026-12-25)

Trigger: a fresh-install test in which FrameMotion did not start for ordinary requests ("a little countdown for quiz night"), and a café reel was built without its opening hour because nobody asked.

- FrameMotion starts for small everyday requests: a countdown, a practice video, something moving for a shop screen, a photo turned into a clip. On a working copy the new skill description was loaded for 4 of 4 such requests (one run each, Claude Sonnet, Claude Code on Linux), against 0 of 4 before.
- Before building it names the one fact the viewer must take away and asks for it when it is missing. The café request led to that question in 3 of 3 runs, against 2 of 3 before.

## 0.53.7 (2026-12-25)

Trigger: the owner's request to put the frame-rate research into the plugins.

- FrameMotion chooses the frame rate of a new film itself and says why in one sentence, with the other option: 30 for graphics that mostly stand, 60 for a hand, cursor, swipe or travelling type, 24 for drawn poses, a recording's own rate or exactly twice it. `menu.py cast` writes it into the draft plan (`--motion`, `--footage`, `--place`); `--fps` still sets it by hand. `motion-sync/frame_rate.py` gives the same answer for any other film.
- Engines that draw from seconds follow the film's rate at 24, 25 and 59.94 too, so a steady move no longer skips or repeats a step there. Length and cuts do not change; `"params": {"fps": 30}` keeps the old pictures of an accepted plan.
- The film report names every scene, layer and clip whose pictures do not match the film one to one, and whether that is even or uneven.
- New reference: how the rate is chosen and what the services publish, read at the source on 2026-12-25.

## 0.53.6 (2026-12-25)

Trigger: hostile post-release review of 0.53.5.

- Ready-made launch scenes keep small text readable under a light brand palette, so more mixed films pass their own check.
- The 2D starter, a solid pixel wipe and a paper style no longer fail the stricter checks without a real fault.
- A layer covering the last shot stays to its last frame, and a bar-long music cut ends with the picture.
- Taste memory deletes only the pictures it saved itself and no longer exports their names.

## 0.53.5 (2026-12-25)

Trigger: the owner's full review of the plugins (Codex GPT-6.3 Astra analysis, reviewed patch by patch).

- A mixed film now stops when a scene fails its own readability or repeat check, as a single scene already did; `--allow-critique` still renders a draft.
- Short scenes and fades now stay in time across a long sequence of cuts.
- The film planner and encoder keep exact rates such as 30000/1001.
- Ten engines can draw extra frames at higher whole-number rates while respecting a chosen frame rate.
- A whole-bar music cut now ends on the same frame as the picture.
- Storyboard stills keep their intended lengths, including at fractional frame rates.
- Every idea changes position between readings, and ballots are checked against the packet each reader saw.
- Approving a revision requires matching pictures and a recorded check of every repair.
- Long recordings can use faster sound analysis when NumPy is available.
- Music grids retain coverage warnings and cue checks distinguish unheard sections from the end of the file.
- Earshot can verify large files without loading the whole recording into memory.
- Repeated choruses reuse word comparisons during lyric alignment.
- Each sound effect is checked in isolation as the mix is made, without rebuilding a full track per cue.
- Replacing the project text keeps the user's locked lines intact unless the user authorizes a change.
- A render delivered without checks is reported as only partly verified.
- Setup lists local rendering tools and says when a render has yet to be tested.
- Installation instructions check for an existing copy before adding another.
- The English and Polish welcomes describe which frames get reviewed, and setup explains the optional renderer.
- Engine search examples keep shot counts and time limits separate from the subject.
- A failed style preview explains what went wrong and when offline browsing is still available.
- External render checks now catch changes in transparency, image size and solid-colour frames.
- Motion blur keeps a brief flash even when the exposure starts and ends in darkness.
- The picture check recognizes silhouettes and colours of equal brightness.
- A faulty engine frame can stop a film before another layer covers up the mistake.
- A shortened revision no longer picks up leftover frames from a longer edit.
- The composer reads timing from the page that draws the shot, saving a separate launch.
- Smaller pixel-art previews keep the original framing at whole-pixel scales.
- Pixel wipes can switch from a flat backdrop into a lit room.
- The menu shows available lighting controls and avoids suggesting frames outside a short clip.
- A duration too short to draw even one frame now gets a clear error.
- Engines check label lengths before rendering, including letters and symbols outside basic Latin.
- Swapping two titles keeps both words in the intended places.
- A filename used as a caption stays on screen as written.
- Styles that cannot use a replacement film explain which input to use.
- Aurora places its ring consistently when an accented letter is typed two different ways.
- New project engines appear in the menu without being recommended while still in draft.
- The big explosion can move forward without replaying the whole effect for each frame.
- A falling graph counts down to zero instead of displaying zero from the start.
- Finance charts keep their line when every value is the same, including zero.
- A one-picture loop holds its only picture.
- Lyrics reject duplicate or invalid beat times and allow a musical pickup before zero.
- The switch animation flags an opening scheduled before the film starts.
- Spark lettering now explains when a word contains only spaces.
- A teardown flags parts with no usable size and ambiguous camera targets.
- Avatars flag invalid voice samples and actions that fall beyond the last frame.
- Fluid effects flag events that start too late and bursts with an empty colour list.
- Swiss titles keep their first letter when the text has no line break.
- Whiteboard drawings follow the whole spoken word even if a similar word comes first.
- Fast captions avoid overlapping and words spoken together share a caption.
- Sprite stacks wait for the model to load and explain a stalled load.
- A doodle reports when its animations fail to settle before capture.
- Insert sound cues follow playback speed and the sound command includes only effects it can use.
- A custom map stops with an explanation if it would ignore the requested language, labels or lighting.
- The engine guide demonstrates a measurable input change and explains how to estimate rendering time.
- The rendering guide explains where revised frames are saved and how to read the checks.

## 0.53.4 (2026-12-24)

Trigger: the owner asked about motion.dev and chose to add its patterns.

- **[Motion for frames](skills/framemotion/references/motion-library-for-frames.md)**: how to drive the MIT library `motion@15.0.3` from `seek(t)`, what not to take from motion.dev (paid and unlicensed example code, the live AI kit), and five patterns: a grid wave from the centre, both ends to the middle, a seeded random order, a segment running along a shape and a curtain between scenes. GSAP stays the default; nothing new is bundled.

## 0.53.3 (2026-12-24)

Trigger: FrameCut's review of the MediaPipe package found that it sends usage statistics to Google with no way to turn them off, and FrameMotion still recommended it for cutting a person out of the background.

- **Cutting out a person** now points to rembg, BiRefNet or SAM 2, and says plainly not to install the `mediapipe` package. No engine used it.

## 0.53.2 (2026-12-24)

Trigger: the second run on the owner's Mac (M4) showed that 0.52.1 had not cured the phone and laptop films.

- **Phone and laptop films** (`kaventro-*`), and the stickman, graph and collage films that share the setting: on a Mac a frame could keep black or old pieces of the screen from another moment. They are now drawn and put together on the processor, also with `--gpu`. Measured there in fresh processes: phone and laptop 12 of 12 runs faulty before, 0 of 12 after; on Linux no pixel changes. A phone or laptop film rendered on a Mac with an earlier version should be rendered again.

## 0.53.1 (2026-12-24)

Trigger: the owner asked whether all 111 engines still point to the original projects after this month's improvements.

- They do: 110 engines name their sources and `meme-inserts` is entirely our own. **[SOURCES.md](SOURCES.md)** now shows it on one page: every engine, a link to each original project at the exact version used, its author and its licence.
- `NOTICE` gained the one missing entry, rust-motion (an optional download, not bundled).
- A test fails when an engine loses its source, or a source its author, licence, version or `NOTICE` entry.

## 0.53.0 (2026-12-24)

Trigger: the owner asked for a memory of a user's taste and for directions with a named wow moment, for everyone who installs the plugins.

- **Taste memory** (`assets/taste`): what a user chose, rejected and already made shapes the next ideas. One file on their own computer, written only after a yes, never sent, and deletable. The tool is Creative Studio's (1.196.0), byte for byte, and both read the same file.
- **Wow moment**: each of the three directions names the one second a viewer would tell a friend about, and the frame shown before the choice is that second. A direction already chosen in Creative Studio is built, not asked again.
- Evidence: two fresh sessions on one brief (a small solar plant) both read the memory before the first idea and named a wow moment in every direction; the one with a stored rejection left that idea out and said so.
- `NOT_RUN`: long use of the memory, a film built from a chosen frame.

## 0.52.1 (2026-12-24)

Trigger: all 111 engines were run on the owner's Mac (M4, macOS); six stopped or failed a check there, and reading the frames found two more faults.

- **`reanimate`** starts again: its page still opened another example than the default announced in the registry.
- **`--gpu` on a Mac** now uses the graphics card. Headless Chromium kept drawing in software until Metal was named. Measured on the M4: a cutaway frame 2.7 s instead of about 10 s.
- **Phone and laptop films** (`kaventro-*`) and every other engine rastered on the processor: a frame drawn twice is the same frame on macOS too.
- **Cutaway films**: each start drew slightly different contact shadows, so parts rendered separately did not match. The noise now has a fixed seed.
- **Art Deco** (`lemo-art-deco`): a long caption ran out over both ends of its gold frame; the letters now shrink to fit.
- **Data globe** (`launch-globe`): small labels and the source line are brighter, at least 5.6:1 where 4.5:1 is needed. **Polish type opener** (`launch-type-pl`): more air between K and A.
- An overlay with a transparent background may be empty between its titles; only one that is empty in every frame asked for is reported.
- Evidence: the Mac run (105 of 111 passed before these fixes; the raster and Metal flags tried there), and frames looked at in the Claude cloud sandbox.
- `NOT_RUN`: the fixed version on the Mac, a person watching whole films, a client's film.

## 0.52.0 (2026-12-24)

Trigger: the owner asked for every engine to be improved. These are the last seven; `fogged-window`, the remaining one of 111, was new in 0.36.0.

- **Liquid, Aurora glass, isometric city, synthwave** (`mg-*`): names of other lengths and Polish letters. Four drops share 3 to 14 letters; the glass ring takes the place of an "o" in any name; the city has a night with lit windows (`time: night`).
- **Japanese street** (`lineart-village`): `season` (spring, winter, rain), `time` (evening, dawn, day, night) and a camera that moves in; `camera: still` keeps the author's view.
- **Paper harbour** (`papercraft`): `time: night` with a turning lighthouse beam and door lamps. A wide film is framed closer: it was using the framing for tall ones.
- **Drawn by hand** (`anidoodle`, style `motif`): `words` draws your own words, one to three lines. Small counters in letters and icons no longer get a stray line across them.
- Fonts added: Sora and Kaushan Script (OFL 1.1).
- Evidence (Claude cloud sandbox): frames of each film looked at, 16:9 and 9:16 for the harbour; the same frames in either order; the engines' own tests.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.51.0 (2026-12-23)

Trigger: the owner asked for every engine to be improved, those rated good included. The 24 films in the Lemo styles, 104 of 111 in the ten engine releases.

- **Your signature on the end card** (all 24 `lemo-*`): `signature` and `line` write the client's name and an address or a date in the style's own lettering. The demos' voice, sample and font credits no longer appear in a film.
- **Polish letters in every style**: six styles had faces without them and the build stopped. The builder now adds the letters, and Whiteboard writes them by hand, stroke by stroke.
- **Glass product** (`look: full`, the default): a lit studio backdrop in place of black, closer cameras, room for the end card. `look: author` is the original.
- **Low-poly island** (`look: full`, the default): clouds and their shadows by day, neighbouring islets with a lamp at night, glinting water, and an end card with the island still in it.
- **Oil painting** (`lemo-impasto`): its end-card lines were missing from the film; the page is now captured whole.
- Evidence (Claude cloud sandbox): the engine's own tests pass; the end card of all 24 styles was looked at with a Polish signature, and frames over the length of the glass and island films.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.50.0 (2026-12-23)

Trigger: the owner asked for every engine to be improved, those rated good included. 9 more engines, 80 of 111 in the nine engine releases.

- **Shape morph** (`mg-morph`, `finish: layered`, the default): a cut-paper world stands behind each shape, with a closer camera and shadows. `finish: flat` is the old look.
- **Hand-drawn sparks** (`mg-cel-boil`): the sparks write your word (A to Z, Polish letters, digits), not only the sample.
- **English by default** (`mg-hud`, `mg-pixel`, `mg-bauhaus`, `mg-flat-vector` and the two above): no Chinese lines are left in the picture.
- **Fire, smoke, sparks, magic** (`quarks-3d-effects`): a night clearing with stars, firs, shadows and bloom; flame tongues, drifting smoke, a spark fountain, a rune ring with ribbons of light.
- **Watercolour drawing** (`p5-brush`): two new drawings, a morning windowsill and a mountain lake, that fill 9:16, 1:1 and 16:9.
- **Robotic piranha** (`cutaway-piranha`, `look: deep`, the default): shot at night under water. `look: page` is the author's white page.
- Evidence (Claude cloud sandbox): the engines' own tests pass and frames over their length were looked at.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.49.0 (2026-12-23)

Trigger: the owner asked for every engine to be improved, those rated good included. 4 more engines (71 in the eight engine releases) and 4 improved again.

- **Low-poly station** (`reels-ps1-low-poly`, `mood: years`, the default): ten years flicker through the passing train's windows, from a warm evening to a winter night with lamp light, moonlight, snow and the dog's breath. `mood: evening` is the old light.
- **Painting styles** (`art-gallery`, `art-speedrun`, `art-style-studies`): whole in 9:16 and 1:1, where the lower half was empty, with a window that follows the scene; the style studies have a museum label.
- **Excalidraw drawing** (`excalidraw-sketch`): the pen now draws every outline, stroke by stroke. A wide drawing in a tall frame gets a camera that stays near the pen and ends on the whole drawing (`camera`: `auto`, `whole`, `close`).
- **Spice rack** (`hairline-spice-rack`): the lid floats up and the spice turns in the gap; the name stands in the safe area; 9:16, 1:1 and 16:9.
- **Other formats**: a full-screen pixel transition covers tall and square frames; the anime moves keep their sound word whole inside the frame.
- 38 of the 42 wide films now have a follow track.
- Evidence (Claude cloud sandbox): the engines' own tests pass and frames over their length were looked at.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.48.0 (2026-12-23)

Trigger: the owner asked for every engine to be improved, those rated good included. 6 engines, 67 in the seven engine releases.

- **Wide films in a tall frame** (`fit: follow`, chosen by `auto` where a film has a track): a window moves with the action, so the picture is drawn larger than with `contain`. 35 of the 39 wide films have a track; the others keep the whole picture over a blurred copy. `track` takes a file for your own film.
- **3D explainer** (`reels-what-if-3d`): people with a sculpted face, a moving jaw, lids and brows, bent fingers and folded sleeves, in place of the ones put together from capsules.
- **Block cottage** (`reels-voxel-build`, `mood: evening`, the default): the day passes into dusk while the house is built, and its windows light the grass. `mood: day` is the old look.
- **8-bit teaser** (`launch-pixel`, `finish: dusk`, the default): a dithered sunset with a low sun, stars, layered hills and pines. `finish: flat` is the old look.
- **Product reel from photos** (`launch-photo`, `finish: lit`, the default): a lit room, a floor that mirrors the cards, light that moves over the photos. `finish: flat` is the old look.
- **Lower third and end card** (`launch-overlays`, `finish: lacquer`, the default): a bar with a shadow, an edge, a gleam and light that travels round its rim; the ground stays transparent. `finish: flat` is the old look.
- **Story told to the viewer** (`launch-story`, `finish: noir`, the default): the plan is a night city in 3D, neon lies in the wet asphalt, lamps light the doors and the hero, with bloom and film grain. `finish: flat` is the old look.
- Changed: a wide film rendered in 9:16 without `fit` is now followed; `fit: contain` gives the earlier framing.
- Fixed: a setting that failed after the browser had started (such as `fit: follow` in a wide frame) left the browser running, so the command never ended.
- Evidence (Claude cloud sandbox): the engines' own tests pass, frames over their length were looked at, and each track was checked on a grid of frames.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.47.0 (2026-12-23)

Trigger: the owner asked for every engine to be improved, those rated good included. 7 engines, 61 in the six engine releases.

- **Photographic room** (`photoreal-room`): a breakfast table by a window in a beam of morning sun, with steam, dust, moving leaves, books and a pear. 5 s.
- **Photographic studio** (`photoreal-studio`): your `logo` on a steel plaque in low evening sun; the window and the leaves outside it move across the wall. 5 s.
- **Still life** (`photoreal-demo`): the steel ball now hits the top, which staggers and settles, and flies off towards the lens. 4 s.
- **New blocks for photographic scenes**: `photoreal/air.mjs` (an exact sunbeam, dust, steam) and `photoreal/still-life.mjs` (cup, branch in a vase, books, pear, lamp).
- **Ink in water** (`fluid-ink`, `water: deep`, the default): a dish of real water with refraction, the ink's body and shadow, and a web of light. `water: flat` is the old look.
- **Launch film with a mascot** (`kaventro-story`, `finish: studio`, the default): daylight on each scene's wall, a mascot in soft clay, panels and a phone that stand in space. `finish: flat` is the old page.
- **Name bar and captions over footage** (`kaventro-overlay`, `finish: glass`, the default): smoked glass and a coloured chip on the word being said; the ground stays transparent. `finish: flat` is the bare text.
- **An object comes apart** (`anatomy-svg`): a gridded mat, a real shadow, shaded faces, the line the parts slide along, and a light on the part being named.
- Changed: the objects of the old room and studio (cube, sphere, plate, table, canister) are gone, and both light files are new. A scene of your own that imports `room/scene.mjs` or `studio/scene.mjs` needs a look.
- Evidence (Claude cloud sandbox): the engines' own tests pass and frames over their length were looked at.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.46.0 (2026-12-23)

Trigger: the owner asked for every engine to be improved, those rated good included. 7 engines, 54 in the five engine releases.

- **App in a phone, app on a laptop** (`kaventro-mobile`, `kaventro-desktop`, `finish: studio`, the default): the device has a body, glass and a shadow, and turns slowly in a room lit through a window. `finish: flat` is the old page; a film of your own stays as you wrote it unless you ask for the studio.
- **Flowing backgrounds** (`paper-shader`, `finish: glass`, the default): fluted glass in front of the shader, with refraction, split colour and highlights. `flutes` and `tilt` set the glass; `finish: plain` is the old look.
- **Effects on a picture** (`pixi-filter`, `effect: blast`, the default): a flash and a wall of glassy air that bends, splits and lights the picture. The camera leans in slowly (`drift`; 0 holds it still). The plain ring stays as `shockwave`.
- **Built-in pictures** (`gl-transition`, `pixi-filter`): a mountain lake at sunrise and a night city by a river, both redrawn with depth, mist and light.
- **Confetti and particles** (`tsparticles`, `stage: lit`, the default): a hall with two spotlights (`lights`) and a floor that mirrors the pieces. `stage: flat` is the bare colour; a pale or transparent background has no hall.
- **Keynote cards** (`art-keynote-ui`): glass cards over a lit horizon in your accent colour. A `theme` in the spec gives flat cards.
- Evidence (Claude cloud sandbox): the engines' own tests pass and frames over their length were looked at in 9:16, 1:1 or 16:9.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.45.0 (2026-12-23)

Trigger: the owner named one film (a phone opened in a single 3D shot, a city inside) as the level the engines should reach, and asked for the engines already rated good to be improved too. 6 engines, 47 in the four engine releases.

- **City map** (`reels-map-route`): cars with lamps, shops on the ground floors, brick and plaster walls, furnished roofs, lamps on the bridges, a river that moves, and bloom. The route keeps its exact colour.
- **3D lettering** (`launch-3d`, `finish: studio`, the default): softboxes, metal, and a polished floor that mirrors the letters, on dark and pale grounds. `finish: flat` is the old look.
- **Data globe** (`launch-globe`, `finish: sunlit`, the default): a sun behind the upper right, bright land, a glint on the sea, a burning edge of air and stars that stay still. `finish: flat` is the old look.
- **Smoke** (`fluid-smoke`): lit by a warm lamp from the left and a cool one from the right, with its own shadow. `light_left` and `light_right` take a colour or `none`; `none` for both gives the grey smoke back.
- **Word or logo from specks** (`launch-particles`, `finish: deep`, the default): twice the specks, some out of focus near the lens, and light that spreads warm and cool into the air. `finish: flat` is the old look. Fixed: in 9:16 a replaced name still showed ACME, and a long name could leave the frame; the name now takes one line that fits.
- **Cut paper** (`animate-starter`, `finish: lit`, the default): the starter is staged as a paper theatre. The lamp comes on as the spark wakes, its drawing on the desk becomes the garden of the morning, hills stand in layers and the camera moves in slowly. It lays itself out in 9:16, 4:5, 1:1 and 16:9. `finish: flat` is the old starter. The engine's hand lettering no longer falls to a plain serif on a computer without a handwriting font.
- **Polish letters** (`launch-cartoon`, and Fredoka in the library engines): Lilita One and Fredoka have no ą ć ę ń ś ź ż, which came out in a serif in the middle of a word. Such text is now lettered in Outfit.
- **One shot, one journey** (`references/one-shot-journey.md`): how to plan and build a film as one camera move with a reason, linked from the skill.
- Evidence (Claude cloud sandbox): the engines' own tests pass and frames over their length were looked at.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.44.0 (2026-12-23)

Trigger: the owner listened to the sounds made in code: strings and harp are natural, poured water and drops sound electronic, and the groove has no depth of a real one.

- **Water no longer sings:** `drop()` and `pour()` are rebuilt against recordings of real water. A bubble now lives a few thousandths of a second, as its size dictates, instead of ringing with a climbing pitch; a drop is two sounds, as in recordings: the low knock of the landing and, a seventh of a second later, the bright bubble of the droplet falling back; every seed is another drop; a pour is a dense, uneven crowd of tiny bubbles. `splash()` and `rain()` use the same bubble. `vessel` is the real height in metres (default now 0.12, a mug).
- **A real recording that follows the picture** (new `recorded.py`): `follow()` lays the texture of a recording (water, rain, fire, a crowd) along the picture's own curve, for any length, choosing strong moments for a strong flow; `events()` cuts out its single sounds. For close-ups, where a recording is the thing itself.
- **A band instead of a drum machine:** the guide says which recorded instruments and which room make a groove sound played, and when the electronic kit is right.
- **A better check:** the local listening model passed the old water, so the guide now asks for a comparison with a real recording for sounds people know by heart.
- Evidence (Claude cloud sandbox): band levels, length of events and unevenness of the new pour lie near or within the spread of five recordings; a new test fails on the old water and passes on the new. The recordings were used for comparison only and are not in the package.
- The owner's ear: the groove played by the band is "as it should be"; the first round of water "much better", with a wish for more realism, which the two-part drop and `recorded.py` answer.
- `NOT_RUN`: the owner's ear on the second round of water, macOS, a client's film.

## 0.43.0 (2026-12-23)

Trigger: the same owner request as 0.41.0. 3 more engines, 43 in the three releases.

- **City map** (`reels-map-route`): the city stands at dusk, with lit windows, street lamps, a low warm sun and a route that lights the walls beside it. The layout, camera and timing are unchanged. `"mood": "day"` in the spec gives the white city back.
- **Teardowns** (`teardown-phone`, `teardown-watch`): the object lies in a pool of light on a polished floor that mirrors its parts. In a tall film it is larger at the start and end, the open stack uses the height of the frame, and the camera makes room before the glass reaches the title. The screen keeps its colours under the lamps.
- **Morphing word** (`torph-text`): `font_file` takes the user's own font. A clean-install trial had to copy the engine to match the film's typeface. Any setting marked `"file": true` in the registry now names a file outside the engines folder.
- `menu.py --help` prints its usage; it answered "no group '--help'".
- Evidence (Claude cloud sandbox): the engines' own tests pass and frames over the whole length were looked at.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.42.0 (2026-12-23)

Trigger: the same owner request as 0.41.0 (bring the engines FrameMotion already has to a finished look, none new). 4 more engines, 40 in the two releases.

- **Meme inserts:** solid block letters with splinters on the hit; a comic card with a clock whose hands race on and brake to a stop; a record dragged back by the needle; veins that swell in from the sides and leave the face free; a marker arrow with an ink edge that reads on any footage; a glint over the pixel shades.
- **Formulas in chalk** (`reanimate`, `finish: board`, the default): the drawing stands on a lit, wiped blackboard. `finish: plain` is Reanimate's own picture, unchanged. The engine now opens with a formula instead of one circle.
- **Neon streams** (`fluid-neon`): two streams cross and curl around each other on a dark ground; before, their colour flooded the frame in flat patches.
- **Paper collage** (`collage`): the colour shapes are torn from thick paper, with a white core at the edge, fibres and a shadow; before, they were flat discs.
- Evidence (Claude cloud sandbox): the engines' own tests pass and frames of every insert were looked at in 9:16, some in 16:9.
- `NOT_RUN`: a person watching whole films, a graphics card, a client's film.

## 0.41.0 (2026-12-23)

Trigger: the owner asked for the engines FrameMotion already has to be brought to master level, without adding new ones. 36 engines, weakest first; the list with what was wrong is in the repository's engine review.

- **Words of liquid metal** (`torph-text`, `finish`): the word that melts into the next one is a rounded mirror body in a studio, tinted by `color`; `gloss` is coloured lacquer, `flat` is the old look.
- **Woven tubes** (`css-doodle`, `doodle: ribbons`): squares turn a quarter at a time and tie the tubes in new ways.
- **Your sketch is drawn by a pen** (`excalidraw-sketch`): grained paper under a lamp, and a pen that takes the ink of what it draws. `ground: plain` gives the flat colour back.
- **The pixel car stands on its street** (`sprite-stack`, `ground`): or on a meadow, in any format; the shadow is see-through and the lamps light the road at night.
- **Engines fill the film's own frame** (`kit/compose.mjs`): a film without a shared look drew each engine at its default size and cropped it, so a square engine lost its sides in a vertical film. It now lays itself out for the film, as films with a look already did.
- **The talking object stands in a studio of its own colour** (`bot-avatar`, `background: studio`); `none` still gives a clear overlay.
- **The spice rack has colour:** only the spice in each jar, brightest in the chosen one.
- **The one-line city stays gold** (`mg-line-art`): the drawn line is thicker and no longer fades to a dim trace.
- **Lyric film** (`lyric-sync`): words set as a poster that fills the frame, a lit stage, an own picture behind the words (`setting`, `picture`).
- **Studio light** for 13 flat launch and art scenes: lamp, spill, haze and grain in one shared pass (`light`, 0 turns it off).
- **The graph is a place** (`reels-graph`): the values stand as a solid wall in a lit room, and a ball of light rolls up its ridge while the number counts. Same spec as before.
- **Two quiet reels redrawn:** a wooden tree that blossoms, and a ball of light on steps that light up backwards.
- **Anime hits on manga pages** (`background: manga`): colour field, halftone and speed lines behind each hit, a torn-in page change, negative impact frames.
- **Pixel effects light their surroundings:** a dungeon hall and a night valley take the place, colour and strength of the lamp from the effect's own pixels; the slash cuts from the hall to the valley.
- **Stick figures stand somewhere** (`place`): a meadow, a city or a night in painted planes with depth, and a shadow under each figure. Your own films stay bare until you ask.
- **The walker walks down a street** of inked houses, and the camera goes with him.
- **An empty frame is still caught under the studio light:** the check now looks at the picture before the light paints it.
- **Fixed:** grey fog over vertical cartoon reels. The film grain of all later scenes was painted over the current one.

## 0.40.0 (2026-12-23)

Owner request 2026-12-23: better sound effects and music everywhere. The written scores had 51 instruments, played every note alone and knew few effects beyond touch, roll and air.

- **103 recorded instruments** (51 before), all CC0 and fetched note by note: harp, upright piano, organs, mallets, solo violin, winds, muted trumpet, timpani, congas, sleigh bells and more. Octaves were measured on the recordings.
- **Voices made in code** (`voices.py`): plucked nylon, steel, muted and koto strings, FM keys and bells, lead, organ, and an electronic drum kit.
- **Playing, not typing:** slurs, strengths that glide through a phrase, swells inside a held note, one shared groove for the band, tempo changes; slow bows and horns start early, so they are heard on the beat.
- **`score.py fit`** finds the tempo at which the film's moments fall on beats. `words()` lowers the music while someone speaks, `split=True` writes music and effects as two files for an editor. The report also names what a phone or a single speaker would lose.
- **Whole events** (`foley.py`): water, breaking, paper, cloth, mechanisms, engines, creaks, sparks, fire, rain on five surfaces, wind, sea, rooms, a layered hit, things that pass the camera.
- Evidence (Claude cloud sandbox): 33 sound tests; each effect was read by Earshot's local models and the weak ones were tuned against them. Rain, wind, sea, fire, pour, paper, breaking, engine, creak, switch and keys are recognised; a big splash, a door lock, cloth and footsteps are not, and the guide says so.
- `NOT_RUN`: the sound judged by a person, macOS, a client's film.

## 0.38.1 (2026-12-23)

Triggers: the plugin stood at 4,882 files with Claude's limit at 5,000, and a fresh-eyes check of the day's work on films from several engines.

- **188 fewer files to install, nothing lost.** The tests moved from the plugin to the repository's own `tests/` folder, as in Toolbox. Every engine, library, font, sound and licence stays where it was; pinned copies are still compared byte for byte.
- **Short music no longer cuts the film.** `kit/compose.mjs` ended the film where its sound ended. The picture now decides the length, and the report says when the sound is shorter than the film.
- **A plain film can use one way of an engine that has several** (for example `launch-shapes` with `way: "mg-flat-vector"`). It stopped with a missing file before.
- The plugin's description says what you get, in the same form as the other FrameCore Works plugins.

## 0.38.0 (2026-12-23)

Triggers: the owner could not open a 39 MB demo film on his phone, and a trial in which a fresh session made a whole reel alone.

- **Phone copy** (`kit/phone-copy.mjs`): a light copy of a finished film for the chat preview, at most 720 pixels on the short side and about 2.5 Mbit/s, ready to play at once. The 39 MB film became 4 MB. The film itself is never touched. `SKILL.md` asks for it with every film over about 8 MB.
- **The project passport starts with the first film**, also when the user approved everything at once; in the trial the session kept none. A second trial on this version kept one, with only its colours, so the rule now names the commands for the idea, the font and the exact words.
- **What was set aside is said with the film**: the obvious idea that was not made and why, and one other direction. In the first trial neither was mentioned. The engines used, or why none, are named too.
- **A third trial** (a bicycle café's year in numbers, 14 s, 10 minutes): one crank drives every scene and becomes the O of the name; 3,210 bikes are 3,210 drawn wheels. It asked the engine list, wrote all scenes itself without saying so, and skipped the passport. Both are now a fixed last step before the answer.
- **The second trial** (a watchmaker, 12 s): one missing screw stops the watch and becomes the full stop of the last line; the set-aside idea and another direction were named. 12 minutes, -14.4 LUFS.
- **The first trial** (a 12 s reel for an invented coffee roaster, only its name, colours and last line given): one 3D shot in which the crease of a coffee bean is the road the parcel travels, with its own music, in 17 minutes. Frames every 0.5 s were looked at and the loudness was measured (-14.3 LUFS).
- `NOT_RUN`: the sound heard by a person, playback on real phones.

## 0.37.0 (2026-12-23)

Owner request 2026-12-23: the plugins work like a whole production company; one agent by default, several agents only as an explicit mode, with its cost known.

- **Team mode** (`assets/production-team`): ten roles from researcher to cold viewer and four crews (ideas, a song, the shots of one reel, a second opinion). It starts only on the user's explicit wish, shows who does what, how many run and the cost, and waits for the yes. The welcome says that it exists. `team.py` is Creative Studio's file byte for byte; the roles are FrameMotion's own.
- **One agent stays the default**, now written in `SKILL.md`; the blind critic and its verifier (owner approval 2026-12-03) are the one named exception.
- **The idea crew works the way that won Studio's blind comparison**: the lead's own ideas first, four short ones from each author, one chooser, and a cold viewer who shows what is unclear but does not pick.
- **README and installation guide** say what FrameMotion does today; the shared `passport.py` and `team.py` are Creative Studio 1.195.1's (`passport.py` also reads `rgb()` colours and escaped text).
- **Ready 3D characters and props** (`references/workshop/3d.md`): where Open Assets now has CC0 GLB models, and how to keep them in the film's look.
- **One trial with a fresh session** (a 15 s café reel, "use team mode"): the crew card with six helpers and the cost came first, a role without work was left out, one agent was offered as enough for 15 s, and nobody was started before the answer.
- `NOT_RUN`: a film made by a whole crew, hosts without a tool that starts helpers.

## 0.36.0 (2026-12-23)

Owner request 2026-12-23: raise the base engines. All 110 contact sheets were looked at again; the weakest were rebuilt or repaired, and one engine was added for a look that was missing.

- **New engine `fogged-window`** (`assets/window-engine`, own code): a finger writes on a fogged pane, water runs from the letters, a hand wipes it clear on a street at night, dusk or dawn, breath closes it for the next line. Any words with Polish letters, doodles, an own picture behind the glass, lines on a song's bars, any format; about a second a frame without a graphics card.
- **Confetti is paper now** (`tsparticles`: `paper-cannons`, the new default, `paper-burst`, `paper-fall`): sheets, discs and curled ribbons turn in space, flash under one lamp and pass out of focus by the lens, in the brand's colours. The flat confetti stays as `preset: confetti`.
- **Words melt into each other** (`torph-text`, `style: liquid`, the new default): every letter's outline flows into a letter of the next word like ink; before, the letters only faded. The quiet version stays as `style: letters`.
- **The science explainer is illustrated** (`art-flat-science`): 31 flat pictures that move a little (`assets/art-engine/framemotion/flat-art.js`), named per subject with `data.art`; larger subjects, and four points no longer cover the centre's name. Tested in 16:9 and 9:16.
- **The teardown fills the frame** (`teardown-phone`, `teardown-watch`): the camera is fitted to the parts themselves, the stack is taller in 9:16, labels have room and never touch, dark parts have an edge of light.
- **The object with eyes is modelled** (`bot-avatar`, `bot-avatar-reel`: `material: clay`, the new default): a round body under a warm lamp, polished eyes and a shadow that stays on the floor when it jumps, from any outline and colour, white included. `flat`, `glass` and `fluffy` stay.
- **The city map speaks the film's language** (`reels-map-route`): `words`, `locale` and `places` in the values, larger cards for a phone, and the travel card leaves when the pin's card comes.
- **Stick figures are drawn in place** (`stickman-*`): limbs no longer move as textures, so edges are the same on every machine and in every order.
- **Speed lines reach the edge** in tall frames (`sakuga-fx-reel`, the `entrance` move).
- **Project passport** (owner request 2026-12-23): `framecore-passport.json`, shared with Creative Studio and FrameCut, is read before the first question and used for colours, fonts, words and the idea; new decisions are written back and locked fields stay the user's (`assets/project-passport`, Studio's `passport.py` byte for byte).
- **With no idea, the user's own world comes first**: `SKILL.md` now sends an open brief through the idea room's cards and the blind test, not only to ready mechanisms; in a trial the model had skipped both.
- **Figures that live** (`kit/craft.mjs`): `flow` carries the speed through a figure's poses instead of stopping at each, `alive` gives a held pose its small breath along the body; described in `references/engine-building.md`.
- **Three tests on paper**: every scene of the plan is marked page or picture, state or event, so a slide deck is caught before the build; the swap test (another client's name on the film); two whole sketches chosen blind for a showpiece.
- **Room for more engines**: the bundled Hairline original no longer carries its website, consumer fixtures and own tests, which nothing used; the archive had reached Claude's 5,000-file limit.
- `NOT_RUN`: a graphics card, the new looks in a delivered client film.

## 0.35.0 (2026-12-23)

Owner requests 2026-12-23. First: when a song or a music video is dropped in, Claude should recognise the artist and the track by itself and study them before it proposes anything. Second: support for someone who finds it hard to invent and easy to combine.

- **The song and the artist** (`references/song-and-artist.md`, a rule in `SKILL.md`): starts unasked. Who it is, their videos, covers, socials, the current era, how fans took the last videos, the genre here and now, this song's words and shape; a twelve-line artist sheet with sources; three concepts at three distances from the artist's own world, each with its evidence.
- **`assets/artist-research/artist.py`:** `identify` reads tags, cover and file name offline; `lookup` gathers genres, releases, official links, stills and cutting pace of the music videos and the covers on two sheets (MusicBrainz and Apple's public search; only the artist and the title are sent); `watch` does it for YouTube links and own files. The song is never uploaded, an unreleased title is never searched, the pictures never enter a film.
- **The idea room** (`references/idea-room.md`): clear the obvious, collect real parts, combine, turn the idea round, step aside at three moments and solve it afresh, test the idea on a reader who does not know what was meant.
- **`assets/idea-room/ideas.py`:** `deal` makes cards from the user's own things, an operation, an engine and a rule; `blind` makes two anonymous packets in opposite orders; `tally` says when a place in the list was chosen instead of an idea.
- **Trials with fresh sessions** (one each, no hint about the new pages): a tagged file and "make a motion graphic for it" led to the research, a warning that the file was not the song, and three concepts with evidence; "I have no idea, a bakery turns ten" led to three stories from the bakery's own things and the question which two to join.
- `NOT_RUN`: an unknown artist, a film made from start to end this way, hosts without a shell.

## 0.34.0 (2026-12-23)

Owner request 2026-12-23: Claude should remember that one reel can use several engines, and the result should hold together. Before: `kit/compose.mjs` joined scenes with cuts and crossfades, each in its own colours, and nothing told a planner when to mix or what to look at.

- **One film from several engines** (`references/mixing-engines.md`, a rule in `SKILL.md`): a reason for each change of medium, one lead with one or two guests, something that crosses every cut, one look, the seams tested first; pairs that worked, seen on frames.
- **`menu.py cast`:** the beats in, an engine per beat out, at most three media, with a draft film plan and a mark where the medium changes.
- **A finishing pass** in `compose.mjs` (`kit/finish.mjs`): engines drawn in the film's own colours or graded towards them, layers of several engines inside one shot, clips and pictures from anywhere as scenes, six seams (`match`, `whip`, `zoom`, `iris`, `ink`, `tear`), shapes that travel across the cuts, one grain, glow and vignette over the whole frame.
- **`--sheet`:** every cut and three moments of every scene on one picture before the film is rendered, with `Cohesion:` lines for a flash on a bare cut, a change of medium that nothing crosses and a ground that is not the film's.
- **Motion blur for every engine:** `blur` in a plan or `render-engine.mjs --blur 8`, averaged in linear light; work drawn on twos stays crisp.
- **Example:** `kit/mixed-film.example.json` (ink, line graph, city map, big type; one red dot goes through all four).
- Old plans render as before. `NOT_RUN`: a graphics card, macOS, a client film.

## 0.33.3 (2026-12-22)

Dependency updates for GitHub's security alerts.

- **Remotion examples** (four): Remotion 4.0.530 to 4.0.551 with refreshed lockfiles; `npm audit` reports no findings.
- **Reels kit:** Playwright 1.49.1 to 1.55.1 (the older installer downloaded browsers without checking the certificate).
- **Reference breakdown:** Pillow 12.3.0 to 13.0.0.
- **Earshot, optional full engine:** `filelock` 4.2.4 to 4.7.0 (copy of Toolbox 1.22.1).
- Not changed: byte-pinned copies of other people's projects, and `torch` and `transformers` of the full engine.

## 0.33.2 (2026-12-22)

Found while checking the final trial films of the Opus 5.6 evaluation: a film captured with `capture-html.mjs` carried no colour tags. FFmpeg turns RGB frames into YUV with BT.601 unless told otherwise, and players read HD video as BT.709, so a green of 200 was shown as 168 and a pure red as (255, 23, 0).

- **Encoders:** page capture, engine films (`kit/compose.mjs`), the animate, art, cutaway, pixel and what-if-3d engines, the film gate, the reel breakdown's redraw and remake now convert with BT.709 and tag the file. In bundled upstream files the change is marked and recorded in their source manifest; the animate exporter stays byte-identical and gets it through `animate-export`. `motion-render` and the launch engines already did.
- **Captions:** `captions.py burn` keeps the colours and tags of a BT.709 film (copy of FrameCut 0.4.3).
- **Documented commands** that turn PNG frames into H.264 or ProRes carry the same filter.
- **Test:** `tests/colour_encode_test.py` compares the colours a player shows with the page's and checks every encoder and documented command.
- Films made before this version keep their file; render again to correct the colours. The vendored library copies are unchanged.

## 0.33.1 (2026-12-22)

Found by the macOS smoke test: with FFmpeg 9.1 the MP4 from `motion-render/render.py` carried no `color_primaries`. The frames now carry the BT.709 tags (`setparams`), not only the output options. A macOS smoke test runs on every pull request. Other exporters were not checked on FFmpeg 9.

## 0.33.0 (2026-12-22)

Owner request 2026-12-22: look at how Claude can make sounds, soundtracks and effects, and improve it. Before: `sound.py` designs music from seeded choices over four chords, played by eight recorded instruments, and its effects do not know what the picture shows. It stays as the quick way.

- **Your own sound for one film** (`references/own-sound.md`): when to write the sound yourself, planning in bars, a melody that develops, arrangement, performance, mix, and judging it by numbers, because the model cannot hear.
- **`assets/motion-sound/score.py`:** a film's score as one short Python file: notes with their strength, patterns, automation, shared spaces, a real silence before a hit, and a report (levels as heard, balance, notes outside the key, copied bars, distance to the picture's moments). `save_events` lets the picture play the music.
- **`orchestra.py`:** 51 recorded CC0 instruments (Steinway, string sections, brass, mallets, drums, cymbals) with dynamics and several takes, fetched one note at a time and checked by hash. Nothing is bundled; offline a designed sound stands in and the report says so.
- **`matter.py`:** strikes, rolls, slides, air and crowds of small sounds from speed, size and material, the same numbers that move the picture.
- **Tried** on three short films: light electronic music whose melody moves a dot, a steel ball on wood, glass, a drum and in a bowl, and an orchestral logo reveal. −14 LUFS (the ball −16), peaks −1.8 to −2 dB in the finished MP4s. The owner listened: `PASS_REPORTED` ("the sounds are very good").
- `NOT_RUN`: macOS, a client film, a blind comparison with the older way.

## 0.32.0 (2026-12-22)

Owner request 2026-12-22, part two of the review: groups C to F. All 110 engines now have a card in `docs/engine-review-2026-12.md` of the repository.

- **Pictures instead of test patterns:** `gl-transitions` moves between a sunrise lake and a city at night when no photos are given (`drawPictureFile` draws yours); `libraries/brush` has a still life and a landscape; `pixi-filters` takes `picture`, `title` and `color`; `torph` takes `font`, `color`, `background` and fits its own size; `tsparticles` mixes sizes; eight bundled fonts with Polish letters for the library pages.
- **Line drawings** (`lineart` films) paint their paper into the frame; it was transparent and turned black in an MP4.
- **Frames independent of the order again:** before a repeat the renderer now also hides scenes that set their own visibility. `stickman-vertical` lost its speed lines when frame 535 was drawn first.
- **Small films at a watchable size:** `torch`, `level-up` and `big-explosion` start enlarged by whole pixels; bigger words in the Excalidraw sample, richer samples for the art engine's interface and science looks.
- `NOT_RUN`: a graphics card, macOS, whole films watched in motion, a new look at the cinetic kit and the Takumi plates.

Owner request of the same day: a mode for users who do not know what they want. The plugin asks what they have in mind and need, and from that talk picks an engine or writes one for their use only.

- **Third start in the welcome** (English and Polish): "Not sure what you want?" opens the [discovery talk](skills/framemotion/references/discovery.md). At most three messages, one to three questions each, always with ready answers in plain words; then five lines of what was understood, three ideas with a picture each, and the choice of a ready, a rebuilt or an own engine. A rebuilt or own engine shows three finished frames before the film. A user who already said what they want is not interviewed.
- **[Quality levels](skills/framemotion/references/quality-levels.md):** sketch, client film (the default) and showpiece set the idea, the picture, the frames to look at and the repair rounds; a table leads from what is wrong on the sheet to the layer that has to be repaired.
- **Tried:** a fresh Claude talked with an invented beekeeper who wanted "something nice, no idea what". Two rounds of questions, three drawn ideas in 2.5 minutes, then an engine of its own for pouring honey, three frames at 1080x1920 and a 15-second trial film. One conversation, frames checked by eye.
- `NOT_RUN` for this part: discovery with a real user, on a host without a shell, macOS.
- **`reels-graph` is rastered on the CPU:** on a busy test machine its first frame came out different after a later one (seen once, on the test server; not reproduced in 96 tries here). The test now says by how much two frames differ.

## 0.31.0 (2026-12-22)

Owner request 2026-12-22: go through every engine, check and refine its code, improve the weakest, leave the good ones alone. Part one: group A (3D) and group B (launch films, reels, app films, line figures, bots). Each engine has a card in `docs/engine-review-2026-12.md` of the repository.

- **3D pictures:** `teardown-phone` and `teardown-watch` show a real screen, board, battery and coil with lit edges instead of grey plates; `photoreal-demo` is a brass top, a steel ball and a bowl on wood; `photoreal-studio` has a landscape in the window instead of a burnt patch, daylight on the masonry that was a black strip, satin copper and a green that reads as green (light baked again); `quarks-3d-effects` is a camp fire among standing stones; `fluid-neon` keeps its colours.
- **`anatomy-svg` makes an explainer from one JSON file:** an object comes apart, names its parts, closes and works, in 16:9, 1:1 and 9:16. The file is checked first and says in words what to change (`assets/anatomy-engine/framemotion/key-switch.json` is the sample).
- **`reels-graph` and `reels-graph-pl` have FrameMotion's own template:** words twice the size, one accent colour, a dot at each value, a line of text at the end, numbers in the language's format. `hairline-spice-rack`: stronger lines and a name inside the safe area.
- **Two code faults:** one broken pixel (NaN) in a sub-frame of the accumulation camera could spread over the picture; the Iso Glow kit drew its first frame before it knew the time, and a zero step in `slits` never ended.
- `NOT_RUN`: a graphics card, macOS, Blender, whole films watched in motion (frames were checked).

## 0.30.0 (2026-12-22)

Owner request 2026-12-22 (full evaluation, package 4: Earshot hears more, one sound map for editing and motion). Before: without the Earshot engine nothing said where a recording holds a voice, whether it is clipped or humming, or how far a finished film's sounds land from the picture.

- **Sound map** (`assets/motion-sync/sound_map.py`, FFmpeg only): voice, music, noise and silence with confidence, hits, faults with a repair to try, the music map, a comparison with a reference track, sync of cues in a finished film and the placing of one effect. A byte-identical copy of Toolbox 1.20.0's file; a test pins its hash. No Toolbox and no download needed.
- **`music_grid.py`** takes a sound map as well as a music map and gives the same grid.
- Measured limits are in Toolbox's `docs/verification.md`: singing reads as voice over music, and quiet music under a voice is often missed.
- `NOT_RUN`: macOS, a listening test, a client film.

## 0.29.0 (2026-12-22)

Owner request 2026-12-22: the plugin must know that it can make engines itself, with deep foundations for it. Before: one page named the three ways to an engine, and everything after "write one" was left to the model.

- **Guide in two pages.** `references/engine-building.md`: a working start in one command, the shape of an engine, several shader passes, time and repeatability, motion, simulation, text, music and sound, speed with measured times, engines outside the browser, checking, 25 mistakes with their sign and cure, licences. `references/engine-picture.md`: light, materials, fog, water, thin films, drops and tears, particles, camera, colour, flat work. `own-engine.md` stays the page that decides between using, rebuilding and writing.
- **Four starters** (`assets/engines/starter/`), each a finished small film to turn into another one: `2d`, `3d` (three.js, studio light, depth of field), `shader` (four passes in float precision) and `path_traced.py` (Mitsuba 3 and Open Image Denoise, installed by the user on request; nothing is bundled). `kit/new-engine.mjs <name> --from 2d|3d|shader` makes and registers one in a workspace copy.
- **Tested parts** (`kit/craft.mjs`, `kit/passes.mjs`): keys over time, springs, answers to beats, seeded noise and curl, particles by formula, a simulation that can be asked for any frame, text fitted with one-letter Polish words kept with the next, safe area, colour mixing by eye, shader passes.
- **Checks:** `kit/check_external.py` runs an engine written in any language twice in opposite order and compares every pixel. `render-engine.mjs` counts NaN pixels after each frame of a page that offers it (exit 6), names frames far whiter than the rest, and prints an engine's named moments as `sound.hits` for the sound tool.
- **Tried on a stranger's terms:** a fresh Claude with only these pages wrote a soap bubble that drifts, bursts and leaves a title, from nothing, in 9 minutes; every frame it checked repeated. Its notes on what was missing or wrong (a NaN blot the check had passed, shutter for small fast things, several passes, thin films, drops, tearing, mirrored words) are in this release.
- `NOT_RUN`: macOS, a graphics card, a whole film from one of the starters.

## 0.28.0 (2026-12-22)

Owner request 2026-12-22 (full evaluation, package 3: one music map for editing and motion). Before: `beats.py` put one tempo on every song, also on a song whose tempo moves, and did not say so.

- **Music map** (`assets/motion-sync/music_map.py`): beats, bars of 3 or 4, tempo steps or a moving tempo, sections with energy and lifts, and warnings where the song gives no evidence. A byte-identical copy of FrameCut 0.2.0's file; a test pins its hash.
- **`music_grid.py`**: the map as the bar grid `music_edit.py` cuts by, plus the options for `sync.mjs`. It asks for `--part` when the tempo changes in steps and refuses a song whose tempo moves all the time.
- The skill and its references start from the map; `beats.py` stays for how full and busy a bar is. `lyric_timing.py` is unchanged (shared with FrameCut).
- `NOT_RUN`: macOS, a listening test, a full film cut to a real song with the new map.

## 0.27.0 (2026-12-22)

Owner request 2026-12-22 (full evaluation, packages 7 and 8). Before: the model chose engines by reading a long list and often built a logo or a chart by hand; most engines had no settings beyond their own film; a different frame format was refused by half of them; the repeat check drew the same frame twice in a row and missed films that remember the frame before.

- **One command for the choice:** `python3 menu.py pick "<task in English>" [--format 9:16] [--seconds 8] [--have logo,data] [--json]` prints three really different engines with why they matched, notes (needs a photo, fixed layout, slow without a graphics card), the words and colours that can be replaced, the settings and a command for check frames; when none fits it says so and points to the guide below. `menu.py show <id>` lists every setting of one engine. Ranking reuses the style finder's word search. 46 tasks in plain English are kept as a test (31 used while tuning, 15 not looked at before).
- **Shared settings** in the registry's new `settings` table: every engine takes `width`, `height`, `speed` and `length`; films with a fixed layout take `fit`, `focus_x`, `focus_y`; bundled films take `replace` (your words for the sample's) and `colors`; engines drawn from a spec take `values` over the sample or a `spec` of your own. A word, colour or key the film does not have stops the render with a plain sentence.
- **Frame format:** the launch films lay themselves out for 1:1, 4:5, 9:16 and 16:9; a fixed layout is shown whole over a blurred copy of itself or cropped. It is a fallback, not a new composition.
- **Repeat check:** frames are drawn once in order and again in the opposite order (up to 24 of a long film). Fixed with it: `stickman-vertical`, `mg-hud`, `mg-synthwave`, `lemo-whiteboard`, `reels-graph` (its first frame showed the finished chart), `reels-graph-pl` and `collage` (its first frame showed bare paper). Bundled upstream files are unchanged; the fixes are made in the build copy. The three Stickman films are now rastered on the CPU (`"raster": "cpu"`, as in the collage engine): on a busy machine two pixels of the first frame came out one level apart, and a 1080x1920 frame now draws several times faster without a graphics card.
- **Three ways to an engine** (`references/own-engine.md`): use a ready one, find and rebuild one, or write one for a single film; hardest parts from tested libraries, the simpler way named with what it loses, a measured time per frame, three finished frames before the film.
- **`SKILL.md` from 51,988 to about 31,300 bytes,** with the budget lowered to 40,000. No link or tool was dropped: step details moved to `references/method-detail.md` and the look routes to `references/look-routes.md`. One section now settles what the file said in two ways: a client reel is a HyperFrames composition and engines draw its scenes, one self-contained piece comes straight from an engine; one approval before the build; two repair rounds of its own per stage, the user's corrections counted apart. The welcome is unchanged.
- **Trial on eight plan requests** (headless Claude Code, medium effort, the old and the new skill side by side): the engine list was asked in 1 of 8 before; after, for 5 (logo, mechanism, story; chart and app film once the storyboard step named it, re-run for four requests only). Plans were of the same quality by reading.
- `kit/compose.mjs` counts `speed` and `length` when it checks a scene's start.
- Evidence: a sweep of all 101 engines that render without a graphics card, each frame drawn in another order, and the test suite. `NOT_RUN`: engines that need a graphics card in that sweep, macOS, Codex and ChatGPT Work (untested there by policy).

## 0.26.0 (2026-12-17)

Owner decision 2026-12-17 (after the source review of rust-motion and a ten-second test render): the fast native 2D renderer is part of the installation, offered in first setup as a pre-selected question, not a hidden extra. Before: FrameMotion drew every film through a browser (HyperFrames, Remotion, canvas) or a coded engine.

- **Rust Motion launcher** (`assets/rust-motion/`): `rust_motion.py check | install --yes | decline | reset | render | frame`. The program (rust-motion-cli 1.3.0, MIT OR Apache-2.0, tag v1.3.0, commit 7277aab) is never bundled; the launcher downloads the release asset for Linux x64, macOS arm64 or x64 or Windows x64 (10 to 14 MB) only after the user's yes and deletes a file whose size and SHA-256 differ from its table. Upstream's `curl | bash` installer is not used. Renders run on the CPU (native backend), 1080x1920 at 30 fps by default, `--crf 20`.
- **Example** `examples/guilloche.rhai` (own work): 180 stroked ellipses that breathe, then a title; props `font`, `line1`, `line2`, `tagline`. Measured here (Claude cloud sandbox, Linux x64, four threads): 300 frames of 1080x1920 in 22 to 24 s (about 12.5 frames per second); the 10 s film was checked on a contact sheet every 0.5 s (text inside the 9:16 safe area, ring centred).
- **First setup step 2a** (`references/first-setup.md`): one plain question, "Install it? Yes is the recommended answer", skipped when installed or declined. **Routing:** a section in `engine-routing.md` says when to choose it (flat 2D, repeated shapes, variants, repeatable renders) and when not (HTML and CSS, web fonts, GSAP, React, three.js). `SKILL.md` unchanged (51,988 of 52,000 bytes).
- **Pitfalls recorded in the README** (found by rendering): functions cannot see top-level variables, `group()` scales its translation and rotates about the origin, long `+` expressions hit Rhai's complexity limit, `circle_stroke` needs a fill, `shader()` needs the GPU.
- `integrations/sources.json` entry `rust-motion` (library, dependency, P21), `tests/rust_motion_test.py` (offline).
- Evidence: `python3 tools/check.py`. `NOT_RUN`: macOS and Windows binaries (hashes pinned from the release, not executed), a same-scene Remotion timing (the 13x figure is upstream's), the GPU backend, Polish text in the example, Codex and ChatGPT Work (untested there by policy).

## 0.25.0 (2026-12-13)

Owner decision 2026-12-13 (option A after the source review of petergpt/cpp-3d-styles). Before: a user who described a look had to pick an engine from the menu, and FrameMotion had no 3D route without Blender or a GPU.

- **Style finder** (`assets/style-finder/`): `style_finder.py find "<words>"` turns one sentence (translated to English) into three directions from two sources, the 630 C++ 3D styles of cpp-3d-styles and every engine in `engines.json` (read live); when both fit, at least one of each. Offline BM25 search over titles, tags, recipe facets and one-line looks.
- **Control frames:** `frame <style or engine>`: a style's reference frame from the pinned commit (about 40 KB, kept only when its SHA-256 matches), or three frames of an engine (30, 60 and 90% of its film) side by side.
- **Watch instead of build:** `clip <style>` downloads its finished six-second film (0.4 to 27 MB, about 6 MB on average) from the author's viewer, checked against the hash in the upstream recipe; `films` and `film <id>` for the 13 Night Shift films (27 to 201 MB, to watch only). Each download states its size and waits for `--yes`.
- **Render on the user's computer:** `doctor` (C++20 compiler, FFmpeg with libx264, ffprobe, git), `fetch` (sparse git checkout of the pinned `skills/code-to-video-cpp`, about 55 MB, no films), `extract` (upstream's own `styles.py extract`, unchanged), then `run.sh --preview` and `run.sh` in the scene folder. Never as a cloud workaround.
- **Index:** `cpp-styles.json` (570 KB, one file) holds descriptions, poster frames, hashes and sizes; built by `tools/build_style_index.py` (repository only, no network) from the pinned checkout. Parkour (Apple keynote material, outside the MIT grant) and Twelve Steps from the Sea (no published film) are not listed. `sources.json` entry `cpp-3d-styles` (data, adapted, pack P20), NOTICE, `integrations/cpp-3d-styles/LICENSE`.
- **Routing:** a section in `engine-routing.md` (no `SKILL.md` change; it stays at 51,988 of 52,000 bytes).
- **Evidence (Claude cloud sandbox, Linux x64, four threads):** `tests/style_finder_test.py`; eight sample queries by hand (style 503 first for a wet neon street, the pixel and glass engines first for theirs); `frame` for style 503 and `launch-particles`; `clip 616` (hash matched); `fetch`, `extract 616` and `run.sh --preview 114` (1.6 s, the frame matches the upstream still); 630 clip sizes by HEAD. `NOT_RUN`: a full `run.sh` of an adapted style (the 2026-12-13 review measured 147 s for style 503 at 1024x576), macOS and Windows, the Night Shift downloads. Codex and ChatGPT Work untested there by policy.

## 0.24.0 (2026-12-13)

Owner decision 2026-12-13 ("wdrażaj, co najlepsze") after the source review of iart-ai/motion-skills (hub, MIT) and its 19 packs: 57 skills, no hooks, no MCP, no telemetry; most topics FrameMotion already covers. Before: no ready tool for transparent lower thirds, no method for b-roll over a talking head, no chat-video or audiogram format, no check of cuts against sound.

- **`assets/library/iart-motion-skills/`:** four iart packs bundled byte for byte (MIT, commits in UPSTREAM.md): lower-thirds (page template and `render.mjs --check`, WebM alpha or ProRes 4444), talking-head-b-roll (line-by-line plan of speaker, overlay and cover on a word-timed transcript), text-message-animation (a messages array as the script) and the YouTube pack (audiogram, intro and outro). The README replaces the upstream steps that do not fit: Playwright pinned to 1.56.1, no ElevenLabs key (whisper.cpp or our `ctc_align.py`), bundled fonts instead of Google Fonts at render time, ProRes 4444 for FrameCut.
- **`iart-explainer-styles` refreshed** from `3c13a1b` to `9daaea4`: adds `repo-launch-video` (facts only from the repo, each string traced to a file) and the "film, not slides" look rules; promotion footers are gone upstream. Pins in `explainer-method-recipes.md`, `sources.json`, NOTICE and `integrations/iart-explainer` follow.
- **`assets/motion-quality/sync_check.py`:** our own check of an encoded film: for every cut, the offset to the nearest audio onset and the loudness jump; fails OFF-BEAT above 100 ms and STARTLE above +6 dB, skips the first and last second, accepts a cut into silence. The idea comes from iart's soundtrack skill; no code copied. `tests/sync_check_test.py` uses synthetic audio.
- **Routing** (no `SKILL.md` change, it stays at its byte budget): pointers in `type-title-and-format-recipes.md`, `youtube-intro-outro.md`, `workshop/editing.md` and `explainer-method-recipes.md`; a row in the library README.
- **Not taken:** iart-ai/talking-head-skills (fal and ElevenLabs keys, voice cloning), `npx iart-motion`, the iart.ai MCP server, web-animation, freelance, motion-design, webgl, ecommerce, ad, tiktok and the rest (covered). Review: `/mnt/project-files/ocena-zrodel/2026-12-13-iart-motion-skills.md` in the project.
- **Evidence:** `python3 tools/check.py --fast` (all Python suites, manifests, links, archive) in the Claude cloud sandbox. No iart script was run (`NOT_RUN`); `sync_check.py` was tested on synthetic audio only, not on real music. The package is 4,926 files of the 5,000-file upload limit: the next change must remove files before adding any. Codex and ChatGPT Work untested there by policy.

## 0.23.0 (2026-12-13)

Owner decision 2026-12-13 ("ok. dodaj" after a Rust-tools research and a sandbox test of Takumi and resvg). Before: a still cover or title plate was a browser screenshot of an HTML scene.

- **Takumi plates** (`assets/takumi-plates/`): `plate.mjs render <spec.json> --out cover.png` draws one still (PNG, WebP or JPEG) from a JSON node tree with fonts and local images, with no browser; `check` validates a spec. The renderer is `@takumi-rs/core` 2.23.2 (Takumi, kane50613, MIT OR Apache-2.0, tag takumi@2.23.2 = d199b24), an exact npm pin in `assets/engines/package.json` (lock adds its nine packages, all from the npm registry), installed with `npm ci --ignore-scripts` and never copied. A spec naming a web address is refused, so nothing is fetched. One example spec (9:16 cover with Polish text).
- **Test (2026-12-13, Claude cloud sandbox, Linux x64, one run):** a 1080x1920 gradient and two lines took 16.6 ms per plate after the first, against 92 ms for a warmed-up Chromium screenshot of the same plate. resvg-js 2.6.2 (npm wrapper MPL-2.0) took 161 ms for an SVG with a large blur and was not added.
- **Routing:** `SKILL.md` sends still plates to the new folder (51,988 bytes, under the 52,000 budget after two small tightenings that drop no rule).
- Evidence: `python3 tools/check.py`. `NOT_RUN`: macOS arm64 and Windows, CSS beyond gradients, text, shadows and images, long runs. Codex and ChatGPT Work untested there by policy.

## 0.22.0 (2026-12-11)

Owner decision 2026-12-11 (decision card "Tak, adaptacja + test" after the WhisperX and librosa review). Before: `lyric_timing.py` took word times from the recogniser, which started sung words about half a second off on test songs.

- **`lyric_timing.py --align-model DIR`:** moves every lyric word onto its sung sound by CTC forced alignment, line by line, with a local wav2vec2 model (Polish or English, Apache-2.0, never bundled). Words keep their lyric spelling; aligned words get `aligned` and `conf`; words the model did not hear keep their placed times; an unheard line joins `check_lines`; the report adds `aligned_words`.
- **`assets/motion-sync/ctc_align.py`:** a byte-identical copy of FrameCut 0.1.25's file, adapted from WhisperX (BSD-2-Clause) without its pyannote dependency, whose telemetry is on by default. `tools/check.py` compares it with the hash recorded in `motion-sync/README.md`.
- **Test (2026-12-11, Claude cloud sandbox, CPU):** two synthetic songs with exact truth (Piper TTS words stretched and pitched over a generated band). Median start error 520 and 583 ms before, 97 and 43 ms with `--align-model`; mean end error 252 and 218 ms before, 174 and 104 ms with it; about 4 s per 40 s song. The smaller English model `facebook/wav2vec2-base-960h` heard nothing over the band, so the large English model is the one documented. Real singing `NOT_RUN`. Scripts and results: project files `framecut/ctc-test-2026-12-11/`.
- **librosa** (reviewed the same day, ISC): not added. Earshot's runtime already installs it, and FrameMotion's own beat finders stay dependency-free.
- Evidence: `python3 tools/check.py` in the Claude cloud sandbox. Fresh-client behaviour `NOT_RUN`. Codex and ChatGPT Work untested there by policy.

## 0.21.0 (2026-12-11)

Owner decision 2026-12-11 (card "Tak, wideo + bot WWW") after a source review of Open Bot Avatar, and the owner's question the same day about Open Bot Kit. Before: FrameMotion had no character engine for an agent's face, a talking object or a site mascot.

- **Bot Avatar engine** (`assets/bot-avatar-engine/`): Dominik Scholz's open-bot-avatar 0.5.2 (MIT, commit e10afe4) renders the faces. It is an exact npm pin in `assets/engines/package.json`, installed with `npm ci --ignore-scripts` and bundled into the page at build time, so no upstream code is copied. FrameMotion's own player renders it frame by frame from a cue film: the six upstream states plus `talking`, `listening` and `nodding`, moods, gaze, head turns, placement and size, colour changes, cues in seconds or on beats, a mouth that follows a WAV voice track or an estimated syllable rhythm (not phoneme lip sync), flat, glass or fluffy material, and a transparent background. Registered as `bot-avatar` (1:1) and `bot-avatar-reel` (9:16).
- **Web bot:** `avatar.mjs widget` writes one self-contained `bot-avatar.js` (MIT banner) and an example page with a corner bot whose state the site sets; `avatar.mjs check` validates an own avatar definition. The 16 upstream gallery avatars and their colours are in `gallery.json`; the upstream prompt for describing a new avatar is `docs/generate.md`.
- **Open Bot Kit** (fredbergwitz/open-bot-kit, MIT, commit cde8ecb): ideas only (syllable rhythm for speech, nodding, listening), written as our own code and credited in NOTICE; no code copied.
- **Routing:** `SKILL.md` sends mascots with eyes to the new engine (51,999 bytes, under the 52,000 budget after small tightenings that drop no rule).
- Tests: `tests/bot_avatar_engine_test.py` (manifest and hashes, exact pin, nothing copied, licence and NOTICE, no network in our code, registry and routing) and `tests/bot-avatar-engine.test.mjs` (film validation, WAV and estimated envelopes, builder errors, frames repeat in any order for the reel, the overlay with a voice and the glass material, the check and widget commands).
- Evidence: `python3 tools/check.py` and contact sheets every 0.5 s of both films (flat and glass) in the Claude cloud sandbox (Chromium with SwiftShader); the widget page in Playwright with no external requests. GPU render, fresh-client behaviour `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.20.1 (2026-12-11)

Owner request 2026-12-11 (Kamil: clean up the duplicates, the archive was at 4,996 of Claude's 5,000-file limit). Before: 280 files in the package were byte-identical copies of another package file; 148 of them were the launch engine's synced copies of `shared/`.

- **Launch engine:** upstream syncs a copy of `shared/` (four scripts, eight references and the `BRIEF.md` template) into each of its twelve style folders. Those 148 copies were byte-identical to `shared/` and are left out; `shared/` stays. The source manifest lists each one under `synced_copies_left_out` with its upstream path, its hash and the `shared/` file it equals, and the engine README says to read `shared/<path>` when a style's `method.md` names a file its folder lacks. The renderer already built every launch film with `shared/scripts/build.mjs`, so no film changes. Package: 4,996 to 4,848 files.
- **Kept on purpose (132 duplicates):** licence and NOTICE texts next to each upstream copy and in `integrations/` (attribution, rule 6); files an upstream copy loads from its own folder (Blender `_bpyx.py`, claude-video `studio.js`, kaventro `device.js`, demo fonts and their OFL texts); upstream demo assets; and test fixtures.
- Tests: `tests/launch_engine_test.py` checks that every left-out copy equals its `shared/` file and has not come back.
- Evidence: `python3 tools/check.py` in the Claude cloud sandbox. Fresh-client behaviour `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.20.0 (2026-12-11)

Owner decision 2026-12-11 (card "Wszystkie 4 (z WebGL Fluid)") after a source review of the 14 repositories in an X post about motion tools, and the owner's follow-up the same day: make Sakuga a general effects engine for motion graphics and reels, not only web interactions. Before: FrameMotion had no anime hit effects (impact stars, slashes, speed lines, sound words), no fluid ink or smoke simulation, no sprite-stacked pixel objects, and its cinetic kit stopped at version 1.

- **Sakuga engine** (`assets/sakuga-engine/`): finktheartist/sakuga-vfx (MIT, commit 7528b25) bundled unchanged (`core.js`, `starter.html`, the method as `docs/method.md`). FrameMotion's own player renders it frame by frame from a cue film: cues in seconds or on beats (`bpm`, `first_beat` or a beat list), eight named moves (`impact`, `slash`, `bolt`, `entrance`, `flash`, `slam`, `dash`, `aura`) with default sound words, positions as parts of the frame, a transparent overlay (`background: none`), any size, a theme, an accent and a palette for brand colours. Registered as `sakuga-fx` (1:1) and `sakuga-fx-reel` (9:16 on a 120 BPM grid).
- **Sprite-stack engine** (`assets/sprite-stack-engine/`): danielwh2/sprite-stacking (MIT, commit 9cdad39) bundled unchanged (viewers, slicing and articulation tools, notes, method). FrameMotion's adapter turns or explodes the stack per frame with time of day, outline and shadow, for the built-in demo or your own slice strip. Registered as `sprite-stack`.
- **Fluid engine** (`assets/fluid-engine/`): PavelDoGreat/WebGL-Fluid-Simulation (MIT, commit a2d2929) adapted as `src/fluid.js` with the analytics call, GUI, promo links, input listeners and self-running loop removed. FrameMotion's driver steps it at a fixed 1/60 s from films of emitters and bursts in three looks (ink on paper, smoke, neon). Registered as `fluid-ink` (1:1), `fluid-smoke` (9:16) and `fluid-neon` (16:9).
- **cinetic 2.0.0** (`assets/cinetic-kit/v2/`): the rewritten Remotion skill (MIT, commit 9525231) bundled unchanged without other companies' logos and the sound, music and footage download scripts; the version 1 material stays at its pin. The kit README says how to run it (`npm ci --ignore-scripts`, Remotion's own licence) and which films need the user's own marks.
- **Routing:** `SKILL.md` sends anime hits and fluid looks to the new engines and a turning pixel object to the Sprite-stack engine (51,995 bytes, under the 52,000 budget after tightening the concept and motion-design steps without dropping a rule).
- Tests: `tests/sakuga_sprite_fluid_test.py` (manifests and hashes, only `fluid.js` changed, licences and NOTICE, no network or analytics in the pages, registry and routing), `tests/sakuga-sprite-fluid.test.mjs` (cue timing, builder errors, frames repeat byte for byte in any order for the reel, the overlay, the sprite stack and the ink film), and `tests/cinetic_kit_test.py` now checks `v2/` against its own manifest.
- Evidence: renders and contact-sheet reviews of every registered film in the Claude cloud sandbox (Chromium with SwiftShader), including the transparent overlay over a colour with an accent; cinetic 2 `npm ci`, `tsc --noEmit` and a `lumen` still in a scratch copy. Fresh-client behaviour `NOT_RUN`. Codex and ChatGPT Work `NOT_RUN`.

## 0.19.1 (2026-12-10)

Owner request 2026-12-10 (Kamil: fix the launch demos that fail their own live-area check on Linux; prefer a fix over an allowance). Before: on Linux Chromium (the GCP station) the engine gate gave 99 passes and 3 failures: `launch-type` (`SORTED`), `launch-type-pl` and `launch-charts` (`TOTAL`, left 102.8 < 104, right 977.3 > 976). Hinted ink comes out 1.5 to 2.5 px wider than a `fit` expects; macOS does not show it.

- **`launch-type-pl`** (FrameMotion's own sample): after the fit converges, the size steps down until the ink fits the measure.
- **`launch-type` and `launch-charts`** (upstream demos, byte-identical to the pinned source): the registry builds them with `SORTED` and `TOTAL` at `fit: 864`, 8 px inside the measure and centred, through a new `build.edits` field (exact `[from, to]` replacements at build time; an edit that does not match once stops the build). No `critique_allowed` entry is needed. A shift would not help: `TOTAL` is centred and crosses both edges.
- Tests: no launch film carries a critique allowance, both demos pass their own check (`engine-runner.test.mjs`, renders in CI on Ubuntu), every build edit matches its film once. The launch README and `engine-contract.md` describe the field.
- Evidence: `python3 tools/check.py` on macOS (browser tests cannot start Chromium in the local sandbox; they run in CI on Linux). Station gate on the branch with the earlier allowance: 102/102 (2026-12-10); the station gate for this version is `NOT_RUN` until the station is updated from `main`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.19.0 (2026-12-09)

Owner decision 2026-12-09 (card "Kopia 1:1 + wywołanie + test") after a review of michaelheina/threejs-cinematic-skill-for-agents (MIT, commit 036ee2a). Before: FrameMotion had three.js API pages and indoor photoreal blocks, but nothing on outdoor scenes that look filmed (no volumetric clouds, sky or atmosphere model, no trailer-grade post chain or camera language for landscapes).

- **threejs-cinematic in the motion library** (`assets/library/threejs-cinematic/`): the skill, its eleven references and the source of its 64-second reference trailer *Last Autumn on Earth* (three.js r187), byte for byte at the pinned commit (`SKILL.md` stored as `SKILL.source.md`; hashes in `integrations/threejs-cinematic/source-manifest.json`). Left out: the upstream agent instruction files, README screenshots, the built page and the example's ElevenLabs music. FrameMotion's README on top pins the packages, serves three.js locally at render time, keeps sound and delivery in FrameMotion and maps each topic to its page.
- **Routing:** `SKILL.md` sends a filmed-looking outdoor three.js scene or trailer to it, and the description names three.js builds (51,957 bytes, under the 52,000 budget; the photoreal line lost its feature list, which stays in the photoreal README); the motion library table in `motion-toolkit-routing.md` and the library index list it.
- Evidence: `python3 tools/check.py --fast` PASS in the Claude cloud sandbox (the full Node.js engine suites need the engines' packages installed and run in CI). The bundled example was built from `src/` with the pinned packages (`tools/build.mjs`) and rendered headless with its own `tools/cams.mjs` (Chromium with SwiftShader, 1280x720) at 4, 22, 37 and 60 s (about 105 s for four frames); the same four frames from the upstream's own prebuilt `dist/index.html` are pixel-identical (mean and maximum channel difference 0), so the copy is complete and works. Fresh-client behaviour `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.18.0 (2026-12-08)

Owner request 2026-12-08 (Kamil: creators use meme reaction inserts in their edits, and FrameMotion had none; decision card "Vlipsy przez MCP + własne wstawki"). Before: FrameMotion had only the papercut "meme beat" freeze; a request for a reaction insert had no engine and no rule for famous reaction clips.

- **Meme inserts engine** (`assets/engines/meme-inserts`, own code): nine reaction overlays drawn on a canvas, transparent over footage: `slam-text`, `impact-caption`, `time-card`, `focus-lines`, `pixel-shades`, `doom-vignette`, `pointer-label`, `question-marks`, `record-scratch`. Each has its own length (1.6 to 2.6 s, words held at least 1 s), keeps its words in the 9:16 safe area, lists its sound cues for the sound tools and draws Polish letters. Registered in `engines.json`; fonts from the pinned @fontsource packages.
- **`references/meme-inserts.md`:** which insert fits which beat, timing and sound, and the rule for famous reaction clips: Vlipsy through its official MCP (`https://mcp.vlipsy.com/mcp`) or clips the user brings, never downloaded from the website; the user hears about Vlipsy once, at the moment of need, never at installation; a declined offer is not repeated; client and ad work gets one sentence on the missing licence. The same rule is in FrameCut and Creative Studio.
- `SKILL.md` routes a meme or reaction beat to the new reference (52,000 bytes, at its budget); the transition recipes list the engine.
- Evidence: `tests/meme-inserts.test.mjs` (every insert repeats byte for byte in any frame order and is never empty; Polish letters drawn; settings checked) and a contact-sheet review of all nine inserts over a colour in the Claude cloud sandbox. Fresh-client behaviour `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.17.0 (2026-12-08)

Owner decision 2026-12-08 (card "Wzorce QA do FrameMotion") after a review of dmtrKovalenko/fframes (MIT, commit 8309eb9): take the useful checks of its `inspect` and `audio analyze` commands as patterns, in our own code; the Rust engine itself is not adopted.

- **`glyph-missing` (visible-text audit, error):** a loaded web font that lacks a character of the visible text draws it in a fallback font, which a screenshot at phone size hides. Before: `glyph-missing.html` (Inter Bold, "Nowość 漢字") passed; after: one error naming 漢 and 字, while the Polish headline in the same font passes.
- **`media-missing` (visible-text audit, error or warning):** a visible image or video that did not load. Before: `media-missing.html` passed with a broken product picture; after: one error for `#product`, none for a loaded or a hidden image.
- **`film_gate.py sound`:** loudness, true peak, clipping and silent stretches per scene, a warning on a jump of 8 LU or more between neighbouring scenes, and an optional waveform picture. The film-wide `deliver` check stays as it was.
- Evidence: `python3 tools/check.py` and the opt-in browser tests (`MOTION_REVIEW_BROWSER`, Chrome headless shell) in the Claude cloud sandbox; three upstream style compositions with web fonts gave no `glyph-missing` or `media-missing` finding. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.16.2 (2026-12-07)

Same owner request as 0.16.1. A collaboration test in Claude (FrameMotion alone, `claude -p` with every other plugin turned off) asked to put a FrameMotion logo animation into an interview with captions: the answer did not read `SKILL.md`, searched a plugin directory and recommended a third-party cloud editor instead of FrameCut.

- **Skill description:** "Not for prompts to video generators." becomes "Not for generator prompts or editing footage (FrameCut).", so the routing to FrameCut is visible before the skill is read (`SKILL.md` stays under its 52,000-byte budget: 51,966).
- Evidence: the same prompt rerun after the change (see the handover). Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.16.1 (2026-12-07)

Owner request 2026-12-07 ("stwórz prawidłową orkiestrację między głównym pluginem, FrameMotion i FrameCut"): an audit of the Studio, FrameMotion and FrameCut handoffs on main found two gaps on this side.

- **BT.709 export (`assets/motion-render/render.py`):** the H.264 export carried no colour tags and ffmpeg converted RGB with its default BT.601 matrix, so players and FrameCut had to guess the colours (open since the 2026-11-17 collaboration test). It now converts with the BT.709 matrix in limited range and tags primaries, transfer, matrix and range as BT.709. Before: no `color_space` in ffprobe; after: `bt709/bt709/bt709/tv`, and a saturated red decodes back within 4 levels. Test: `motion_acceptance_test.py` `test_export_is_tagged_and_converted_as_bt709`. FrameCut's copy of the renderer is refreshed to these bytes in its own release.
- **One installation route for the other plugins (`references/first-setup.md`, `references/motion-toolkit-routing.md`):** the offer to add FrameCut, Open Assets, Toolbox or Creative Studio always named each plugin's own marketplace and said Studio needed three more marketplaces first, which, next to Studio's single `framecore-works` marketplace, installed a second copy of the same plugin. Now the offer installs from the marketplace FrameMotion came from (`framecore-works` or `framemotion`), Toolbox catalog entries from Toolbox's marketplace, as `INSTALL.md` already said.
- `remotion/REMOTION.md` names FrameMotion instead of the old "Motion Graphics" owner name.
- Evidence: `python3 tools/check.py` in the Claude cloud sandbox. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.16.0 (2026-12-05)

Owner request 2026-12-05 ("wprowadź ten React Three Rapier", after the review of pmndrs/react-three-rapier, MIT, 2.2.0): physics for three.js shots.

- **`remotion/assets/physics-impact-example/`** (new starter): a cube wall and a heavy ball simulated with Rapier and rendered through `@remotion/three`. The simulation is baked once into a table of poses (fixed time step, two steps per frame, fixed body order, CCD), so every frame is a lookup and any frame renders alone. Dependencies pinned: `@dimforge/rapier3d-compat` 0.19.2 (Apache-2.0, the version react-three-rapier 2.2.0 pins) plus the existing Remotion and three versions.
- **Why not `@react-three/rapier` itself:** its `<Physics>` loop follows wall-clock time and a Remotion render goes out of order, so a film built on it would change between renders. The library stays the recommended tool for a live, interactive page; the README and the 3D workshop say so.
- **3D workshop (`references/workshop/3d.md`):** new "Physics" paragraph (bake, fixed step, CCD, friction and restitution for cubes, density for weight; Blender's simulation guides for realistic material close-ups). Pointers added in `REMOTION.md` and `first-setup.md`; NOTICE entry. `SKILL.md` untouched (at its byte budget).
- Evidence: `npm install`, `tsc --noEmit` and six control frames (0, 30, 45, 60, 90, 149) rendered and looked at in the Claude cloud sandbox (software rendering). A full encoded film and a render on a Mac: `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.15.0 (2026-12-05)

Owner request 2026-12-05 ("żeby Opus dopracował te etapy, 8 etapów, 8 warstw, a może nawet to rozbudował"): a lesson seen in a film that built a rainy alley in Blender in eight visible steps, all generated by Python (model, base colour, texture, shading, light, fog, rain, post). Taken as knowledge only: no code or text from the film.

- **`references/workshop/blender-photoreal-layers.md`** (new): the photoreal Blender route as twelve steps, the film's eight plus four that a photoreal shot needs (model with composition, camera and motion on grey, lens, sound, frame and file QC). Each step says what it adds, the Blender settings (real scale, bevels, albedo and roughness values, the wet model with Coat, colour temperatures, fog density from visibility, rain speed and streak length, depth of field and shutter, AgX looks, the 5.x compositor, OIDN, 16-bit output, seeded grain in FFmpeg), typical mistakes and when it passes. The steps map onto the seven work layers, so the check-after-each-layer rule and the 0.5 s frame QA with the 9:16 safe area apply unchanged. Two sourcing modes: scans first (default) or everything in code.
- **`assets/blender-layers/layered_scene.py`** (new, our own): a rainy alley built entirely in code, each of steps 1-10 a function behind a switch (`--upto`, `--off`), seeded, with a JSON note of the layers on next to each render. Linked from `3d.md`, the workshop index and `layered-work.md`; it reuses nothing from the Blender kit and leaves the kit unchanged.
- Before: the Blender route had the "cheap 3D" fixes and the kit's scripts, but no order of work for a photoreal scene and no per-step check. After: a fixed order with a pass condition per step and a template that renders any layer alone. Tests: `tests/blender_layers_test.py` (4; the bpy build test skips where `bpy` is missing).
- Evidence: the template built and rendered with the `bpy` 5.0.1 module (Cycles on CPU) in the Claude cloud sandbox, stills of layers 1, 3-8 and 10 at 540×960; those frames found a lamp hidden inside its bulb, fixed. `NOT_RUN`: EEVEE, GPU, final preset, a full animation, Blender 4.2-4.5. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.14.0 (2026-12-04)

Owner request 2026-12-04 ("Zaadaptuj to do FrameMotion, ale znacznie ulepsz"): the working method of JamesDimachkie/make-the-film (Apache-2.0, commit `95450e8`), restated in our own words and woven into the existing reel workflow and seven layers instead of a second process, with its checks in code where they can be measured.

- **`assets/motion-quality/film_gate.py`** (new, standard library plus ffmpeg): `workprint` cuts the contact-sheet stills over the accepted music on one clock (each still holds to the next one's time on whole frames; exactly as long as the music; never overwritten, so it stays the baseline); `compare` puts the same moments of two passes side by side; `deliver` measures the delivered file itself and exits 1 on a failure: full decode without errors, length to one frame, size, frame rate, sound present or planned silent, picture and sound starting and ending together, -14 ± 1 LUFS and true peak at or below -1 dBTP after encoding, and with `--source-audio` the true-peak rise the encoding added. Every report lists what it did not check (the sound is measured, not heard; the picture is judged by eye on frames decoded from the same file).
- **Reel workflow stage 1:** the film in two sentences ("this happens, so that changes", at the top of the plan and of the critic's brief; scenes that could be shuffled are a list, not a film) and the biggest doubt settled by the smallest test, with one line on what it confirmed or changed; what the user sees of the test is dressed as a key frame (the workshop rule that a raw proof sinks the idea still holds). Stage 3: the optional animatic becomes the workprint. Stage 4: the preview is gated with `film_gate.py deliver` and compared with the workprint. Stage 5: the delivered file is checked by measurement and by eye at the loop's places, with the editable sources and an honest list of what was not checked.
- **Layers:** layer 1 closes with the two sentences and the settled doubt; layers 6 and 7 check with `film_gate.py deliver` on the encoded file. **Critic:** the blind critic checks that the frames show the two-sentence change in an order that could not be shuffled. **Workshop:** bringing in a heavier renderer for one part (print the renderer, proof one shot beside the workprint frame, cost it from the most expensive frames, look at the seams, gate again) and "a sharp still hides motion faults". **Template:** fields for the two sentences, the doubt and its test, and the workprint. `SKILL.md` step 6 points to the gate.
- Not taken: the source's GPU setup notes (FrameMotion's render lessons cover GPU checks for its hosts) and its open-brief stance that the agent alone decides the film (FrameMotion keeps the user's acceptance at every stage).
- Before: a delivered MP4 was measured for loudness with `listen.py`, but nothing failed a file that did not decode in full, ran a few frames long or had a sound track shorter than the picture. After: `film_gate.py deliver` fails each of these (exit 1). Tests: `tests/film_gate_test.py` (15), `tests/reel_workflow_test.py`.
- Evidence: `python3 tools/check.py` in the Claude cloud sandbox. A real reel through the workprint, the compare sheet and the gate: `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.13.0 (2026-12-03)

Owner decision 2026-12-03 (card "Tak, zaadaptuj do FM" on the review of eight repositories): adapt mexicat/pdoom-video (MIT, commit `fa164b7`) as a FrameMotion engine for lyric videos.

- **Lyric-sync engine** (`assets/lyric-sync-engine/`, engine `lyric-sync`, group "Text, titles and logos", status `experimental`): a song's words appear word by word as they are sung, each lyric line on its own page cut on the beat grid (last beat or bar line before the first word, never inside the previous line), under a film look of bloom, halation, chromatic aberration, vignette and grain. Three looks: `plotter` (each word written by a glowing pen in a single-line font, with a bar counter), `pop` (each word pops in on its start) and `karaoke` (the line waits dim, a wipe paints each word); `dark` and `paper` themes, any format, the 9:16 safe area (text out of the top 14 % and bottom 35 %, 90 px sides), balanced rows. Input: the JSON that `motion-sync/lyric_timing.py --out` already writes, so the existing alignment feeds it.
- **Layers** (`page/film.mjs`): background, words, highlight, beat, pen and post, each a function with a switch (`layers_off`) for a layer check.
- **Adapted, with MIT headers** (`page/stroke.mjs`, `lyrics.mjs`, `post.mjs`, `util.mjs`): the single-line font layout with optical kerning, word-timed lyrics, the beat grid and cut rule, and the post-processing. Added here: Polish letters the single-line fonts lack (ą ć ę ł ń ś ź ż and capitals) composed from the font's own acute and dot with a drawn bar and ogonek; fonts read without a DOM; any frame size; grain seeded by the frame number so frames repeat exactly.
- **Bundled unchanged:** five EMS single-line fonts (SIL OFL 1.1, `fonts/stroke/OFL.txt`). **Not bundled:** the song, its lyrics and timing data, the plates, the film's scenes, the analysis tools and the Hershey fonts (their use restriction is outside AGENTS.md rule 6's closed list).
- Builder `lyricsync` (copies the page, the user's timing file and one font; refuses a file without lines or beats), registry entry, engines README row, `SKILL.md` table pointer, NOTICE, `integrations/pdoom-video/` (licence and hashes), `sources.json` (pack P16), test `lyric-sync-engine.test.mjs` (timing checks, beat cuts, composed letters, layout in the safe area, builder refusals, frames in any order, every look in 16:9 and 9:16).
- Evidence: the demo (12.8 s, 9:16) rendered in full and looked at every 0.5 s in the Claude cloud sandbox (software rendering); `pop`, `karaoke` and the paper `plotter` checked on contact sheets in 16:9. A real song through `lyric_timing.py` and this engine: `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.12.0 (2026-12-03)

Owner approval 2026-12-03 (trigger: the motion project's critic handover of 2026-11-30, accepted for FrameMotion): whoever builds does not grade, so the reel workflow's single fresh reviewer becomes a blind critic and a separate verifier.

- **`assets/motion-critic/critic.py`** (new, standard library plus ffmpeg): `packet` cuts the reviewer's frames from the rendered file itself (every 0.5 s, the last frame, both sides of every detected cut), draws the 9:16 safe zones on contact sheets (text out of the top 14 % and the bottom 35 %, 90 px sides; other elements 10 % and 20 %; `--text-zone` for a plan's own values), states the smallest readable text (1/48 of the frame height) and copies only the brief, never builder notes; with `--findings` it prepares the verifier's packet. `record` requires a verdict (`fixed`, `partial`, `still_there`) from the verifier for every point, allows at most two rounds per stage and logs each round to `critic-log.jsonl` and `critic-log.md`.
- **Reel workflow:** the quality loop is at most two rounds per stage (was three passes): automatic checks, brief check, blind critic, fixes, verifier. A clean critique scoring 8 or more needs no verifier; a very short simple job keeps the single craft critique. Cost stated: about 150,000 to 250,000 tokens per reel. `SKILL.md` names the critic and the two rounds; the reel log keeps both scores.
- Not taken from the handover: its loudness target (FrameMotion stays at -14 LUFS), library music and 60 to 70 critic rounds per film.
- Before: a stage could pass on the builder's own reading of the reviewer, with no record of which point was fixed. After: `record` refuses a missing verdict and a third round (exit 2), and `show_with_weak_spots` names what is still open. Tests: `tests/motion_critic_test.py` (7), `tests/reel_workflow_test.py`.
- Evidence: `python3 tools/check.py` in the Claude cloud sandbox; a test contact sheet looked at (zones drawn, text cut at the edge visible). A critic and verifier run on a real reel `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.11.1 (2026-12-02)

- **No false success in the result envelope** (K-1, a deep review assessed 2026-12-02; trigger: defect found in review): `task_result.py` let `--status succeeded` override a failed frame QA check, so a caller such as Creative Studio could receive and place a "succeeded" result whose QA had failed. Whoever builds does not grade: the status now follows the checks (`failed` for a failed check or no delivered file, `partial` for a check not run), and `--status` may only name another state (`blocked`, `needs_input`, ...) or a worse one; a better one is refused and no envelope is written. Before: `--check "frame QA=fail" --status succeeded` wrote `"status": "succeeded"`. After: exit 1, `--status succeeded claims more than the checks show`. New test `test_a_status_cannot_claim_more_than_the_checks_show`.
- Evidence: `python3 tools/check.py --fast` in the Claude cloud sandbox; the full check in CI. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.11.0 (2026-11-30)

Owner request 2026-11-30: rewrite prakhar2603/collage-skill (MIT) for FrameMotion as its own module for paper-collage films, not merged with any engine, working as a complete workflow from any link, topic, story or song.

- **Collage engine** (`assets/collage-engine/`, engine `collage`, group "Explaining how things work"): collage-skill `b818d3d` bundled unchanged in `upstream/` (the collage and ransom kits, the photo search, cutout, map, contact-sheet, sound-effect and mix tools, both examples' build files; `SKILL.md` kept as `SKILL.source.md`). The README is the whole workflow in FrameMotion's layers: facts from any link (not only Wikipedia), a topic, the user's script, a fictional story or a song's lyrics; pieces from Wikimedia Commons, other free portals through Open Assets, the user's own pictures or a generator (paid only after the user's yes); cutouts, maps, word times from a voice or, for a lyric video, from FrameMotion's lyric timing; frames every 0.5 s, safe area, sound and hand-over.
- **Builder `collage`**: copies a film folder and the kit, runs its `build.mjs` with the settings, and makes the page work offline: GSAP from the engines folder and every Google Fonts face from pinned `@fontsource` packages (eight new: Playfair Display, Archivo Narrow, Permanent Marker, Bodoni Moda, Courier Prime, Oswald, Abril Fatface and Anton; Archivo Black was already there). `renderFrame(t)` seeks the film's GSAP timeline with its callbacks, so the stop-motion boil follows t; a wrong frame size and a font that is not bundled are named.
- **Demo film `time-zones`** (9:16, 14.3 s, "Why noon moves"): FrameMotion's own engraving reel with two CC0 cutouts from upstream's example (The Met's globe and pocket watch, resized), layer switches (`type`, `cutouts`, `paper`, `boil`, `sound`).
- Not bundled: upstream's eye close-up (CC BY-SA 3.0) and the examples' photos and sound files (outside the licence list or made on demand). NOTICE, `integrations/collage-skill/`, `sources.json` (pack P15), engines README, `SKILL.md` routing line, tests (`collage_engine_test.py`, `collage-engine.test.mjs`).
- Evidence: frames every 0.5 s of the demo looked at in the Claude cloud sandbox; frames repeat and match in any order. HyperFrames `tts`, `transcribe`, `remove-background`, `preview` and the Mac `lift` tool `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.10.2 (2026-11-29)

- **Licences:** the owner admitted ISC, which is equivalent to MIT, on 2026-11-29 (audit follow-up: d3-scale-chromatic's colour formulas carried by Reanimate, world-atlas installed from npm). AGENTS.md rule 6 and `tests/sources_test.py` name it. Duplicate-file removal (F-011) stays postponed by the owner.
- Evidence: `python3 tools/check.py --fast` in the Claude cloud sandbox; the full check in CI. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.10.1 (2026-11-29)

Owner request 2026-11-29: fix the FrameMotion findings of two independent read-only audits of the five FrameCore Works repositories (one by Claude Fable 5.2, one by Gemini). Each finding was checked at its source first; the handover `docs/handover-2026-11-29b.md` lists what was fixed and what was declined, with reasons.

- **Glyph check without fontTools** (F-012): the check no longer switches off silently. Without fontTools each character's outline is compared with the font's empty-box glyph through Pillow, so the renderer still refuses characters the font cannot draw; the render summary names the method in `glyph_check` (`fonttools`, `pillow`, `no_text`, or `NOT_RUN` with a warning).
- **Licence: no unlicensed data in the Reanimate engine** (Gemini F-02): Reanimate's three wavelength tables are copies of Colour & Vision Research Laboratory data that states no licence, which AGENTS.md rule 6 does not admit. `core/colorspace-data.mjs` is removed; `core/colorspace.mjs` computes the tables from Wyman, Sloan and Shirley's published fit of the CIE 1931 functions (JCGT 2013), their chromaticity and Hunt-Pointer-Estevez cone sensitivities. The curves keep their shape; the numbers differ from Reanimate's by up to 0.40 (XYZ). No ported example uses them. NOTICE, `integrations/sources.json` and the engine README say so.
- **A frame no longer depends on the frames drawn before it in screenshot engines** (F-031): Chromium re-rasterised only the changed region, so an SVG stroke's anti-aliasing could differ (Hairline spice rack: frame 0 after frame 120, 285 pixels, at most 26 of 255; reproduced in the cloud sandbox with Playwright's Chromium, not only on Chrome 158). The runner hides the captured element for one painted frame before each screenshot, so every screenshot is a full raster.
- **A dangling symlink is refused** (Gemini F-05): `resolveInside` returned the path of a symlink whose target is missing; on macOS (no `/etc/hostname`) the test failed. It now refuses it, and the test uses its own temporary target on every system.
- **Result envelope for motion tasks** (F-022, Gemini F-07): `assets/motion-render/task_result.py` writes FrameMotion's `framecore-task-result/1` (delivered files with SHA-256, inputs bound to the caller's request, checks passed, failed and not run, the render summary's glyph and overflow results), validated against the shared schema; `capabilities.json` names it as the `framemotion` capability's envelope.
- **One installation route** (F-001): `INSTALL.md` and the plugin README told Studio users to add FrameMotion's own marketplace, which gives two enabled copies beside Studio's `framecore-works`. Now: with Studio, Studio's marketplace; alone, `framemotion`; never both, and how to move from one to the other.
- **Copies recorded:** `captions.py` refreshed from FrameCut (its source since 1.179.0), without the dead path to Studio's removed `hyperframes-workflow` (Gemini F-09); AGENTS.md rule 10 names FrameCut. The Earshot launcher was already hash-recorded against Toolbox 1.15.1 (`integrations/earshot/source-manifest.json`, `tests/earshot_copy_test.py`); all 28 source files are unchanged in Toolbox 1.18.2, so it has not drifted, and the manifest records that recheck (F-023).
- **Checks** (F-011, F-013, Gemini F-11, F-14): `tools/check.py` fails at 5,000 package files (Claude's limit; warns above 4,750; 4,539 now), keeps `SKILL.md` within 52,000 bytes, and requires the README version, the newest handover link and a root CHANGELOG entry for the release. The README and root CHANGELOG are current again (0.9.1 and 0.9.2 added).
- **Tests and CI:** the Latin Extended font test skips with an `engines:` reason when the engines' npm packages are missing (Gemini F-06; CI still fails on that skip); the Animate engine's `npm ci` runs with `--ignore-scripts` like the engines' (F-030, Gemini F-18).
- Evidence: `python3 tools/check.py` (full) in the Claude cloud sandbox with the engines and Playwright's Chromium installed; CI on the pull request. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.10.0 (2026-11-29)

Owner request 2026-11-29: rewrite four candidate repositories as FrameMotion's own engines, orchestrated from Creative Studio. Verdicts after reading each at its source: papercraft becomes an engine, Excalidraw a way of the whiteboard engine; mg-styles-15 is already in (0.8, only its README changed since); lottie-web gives patterns only (owner 2026-11-19: no new players).

- **Papercraft engine** (`papercraft`, group 3D scenes): a pop-up paper world in three.js that rises from the page on hinges under a tilt-shift macro lens, on the bundled kit of xikhar/papercraft 0.7.0 (commit `30e9aaf`, MIT, unchanged in `papercraft-engine/upstream/`; its gallery images left out). New builder `papercraft`: the kit and one film in a temporary folder, every import map pointed at the engines folder's three.js 0.187.0 and the kit (no CDN), FrameMotion's fonts served; `renderFrame(t)` replays the film on the kit's fixed clock. Own film `harbour` (10 s): a fishing harbour at dawn, the shore rising from the sea inland, the houses, the lighthouse as the money shot, a title card with the user's words (`title`, `subtitle`), one push-in and a 1.5 s hold; it composes itself for 16:9 and 9:16. Any other subject is a world written on the kit (`folder`; the README says how). `tools/paper-audio.mjs` renders the film's paper flaps (and score) to WAV for the sound layer.
- **Fix found on the way:** the kit's world life reset round `H.target` made a frame depend on the frame drawn before it (the harness runs restart hooks before it puts the camera back); the film resets round a fixed point and the README warns film authors.
- **Excalidraw sketch** (`excalidraw-sketch`, a way of `lemo-whiteboard`): the user's own `.excalidraw` drawing drawn on stroke by stroke and held, in Excalidraw's look. FrameMotion's own renderer (`excalidraw-engine/page/sketch.mjs`) follows Excalidraw (commit `a0d99e7`, MIT) for its seeded rough.js options, rounded corners, arrowheads and free-drawing settings; text is written letter by letter in Excalifont (OFL, Latin and Latin Extended-A subsets bundled) or Inter. The drawing fits the frame's safe area with a gentle push-in (9:16 keeps clear of the top bar and captions) and the page reports the smallest text size. New npm dependencies of the engines: rough.js 4.6.4 and perfect-freehand 1.2.0 (MIT).
- Routing: `references/engine-routing.md` says when to offer each.
- Evidence: frame QA every 0.5 s at 1920x1080 and 1080x1920 for `harbour` and the Excalidraw example on the owner's Mac in software WebGL (every frame identical when drawn twice and in any order, no outside requests, text inside the safe area); `python3 tools/check.py --fast` and the new test files on the Mac; the full check in CI. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.9.2 (2026-11-27)

- **A client's reel rebuilt 1:1** (owner's client handover 2026-11-27, together with FrameCut 0.1.14). `references/reference-style-rebuild.md` gains one rule: a reference the client owns or commissions, rebuilt with generated clips on its cut times, is an edit and follows FrameCut's `reference-reel-rebuild.md`; FrameMotion adds only coded titles and caption layers, composited after RIFE. Limits: no real likeness, no copied logos, paid steps after a yes with the cost.
- Evidence: `python3 tools/check.py` in the Claude cloud sandbox. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.9.1 (2026-11-27)

- **Frame interpolation with RIFE** (owner request 2026-11-27, together with Toolbox 1.18.0 and FrameCut 0.1.12). `references/motion-toolkit-routing.md` gains a row in "Toolbox for what is not motion" and the section "Frame interpolation (RIFE)": code-rendered scenes are rendered again at the target rate; Toolbox's `rife-interpolate` is an optional step for a Blender render made at a low frame rate or supplied footage, one shot per run, with a frame strip QC and type composited after it. The first-setup list offers it. Nothing is downloaded without the user's yes.
- **Fix:** the first row of that table had four cells under three headings.
- Evidence: `python3 tools/check.py` in the Claude cloud sandbox. A RIFE run on a Blender render on the Mac `NOT_RUN` at release time; Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.9.0 (2026-11-25)

Owner request 2026-11-23: port the Haskell library Reanimate (public domain) as FrameMotion's own engine, "a 1:1 base that draws the same pictures, adapted to our reels". Five packs; this entry grows with each one.

- Pack 1, the core: a new engine `reanimate` (registry group `explainers`, `experimental`): SVG trees and Reanimate's SVG printer, paths and partial drawing, Bézier arc length, layout, time, signals, effects, transitions, scenes, variables and sprites, and 57 of Reanimate's documentation examples (setting `example`). The page takes `screen` (canvas in units; without it the short side is 9 units, so 1080x1920 gives a [9, 16] reel) and refuses a `screen` whose proportions differ from the frame.
- Ported, with licences and pins in `integrations/`: Reanimate (Unlicense), svg-tree's printer and colour table (BSD-3-Clause), cubicbezier's Bézier code and arc length (BSD-3-Clause), Text.XML.Light's element printer (BSD-3-Clause) and linear's `lerp` order (BSD-3-Clause). AGENTS.md rule 6 names the accepted public-domain dedications as a closed list (Unlicense, CC0-1.0, 0BSD).
- QA, pack 1: the 54 examples with a Reanimate golden file print byte-identical SVG (10 frames each). Against the documentation GIFs at 320x180, frame i at i/25 s, mean grey difference 0.0 to 0.4 on a 0 to 255 scale for all examples but three: `pathify` 3.69 (the GIF predates the current `gridLayout`), `mkText` 1.06 and `queryNow` 1.02 (fonts). Of the three examples without a golden file, `powerS` (0.01) and `spriteScope` (0.04, worst frame 0.18) match their GIFs; `signalS` has neither a golden file nor a GIF and is covered only by its duration and frame checks. `arcLength` is ported from cubicbezier's source; no golden file has an asymmetric curve drawn in part, so its agreement with Reanimate there is read from the code, not measured (a test pins it within 2e-5 of the true length of an asymmetric curve).
- Pack 2, objects, colours and text: objects with position, margins, opacity, scale and easing, their animators (`oDraw`, `oGrow`, `oScaleIn`, `oScaleOut`, `oFadeIn`, `oFadeOut`, staggering) and the camera; colour spaces (sRGB, CIE XYZ, CIE L*a*b*, LCh, HSV, ported from the Haskell package colour 2.3.6, MIT), colour components and 11 colour maps; `latex`, `math` and `latexAlign` drawn as glyph outlines by MathJax 3.2.2 on the engine page (new npm dependency of the engines, Apache-2.0, about 24 MB installed; Reanimate uses LaTeX and dvisvgm). 26 more examples (83 in all). Parula is left out (MathWorks design, unclear licence). Fix found on the way: a scene that moves its clock back (`wait` with a negative time) now lasts to the latest time the clock reached, as in Reanimate.
- QA, pack 2: the 16 colour examples with golden files match Reanimate (SVG byte for byte, embedded PNG pixels identical; the PNG bytes differ because Reanimate's zlib compresses them). Against the documentation GIFs: colour examples 0.0 to 0.34, `cameraAttach` 0.16 and `cameraFocus` 0.25 (mean grey difference, 0 to 255). TeX examples 1.3 to 7.4: the letters are the same Computer Modern shapes from MathJax's fonts, but outlines start elsewhere (so `oDraw` traces a different route), and the 2020 `oDraw` GIF shows a thinner outline than the pinned code draws (see the engine README). `signalO` has no GIF; it is checked for its 3 s length.
- Pack 2 review fixes: TeX problems are reported, never drawn or dropped. A letter MathJax's TeX fonts lack (Polish ą, ę, ł; emoji) stops `latex` with the letters named, as LaTeX stops; ó, ś, ć, ń, ź, ż and other accented Latin letters are written as TeX accents and drawn. TeX errors, undefined commands and equation tags (`\tag`) throw with MathJax's message. Without MathJax on the page, a frame that draws TeX fails with install instructions instead of falling back to plain text. A NaN colour component (an LCh hue of grey) quantizes to 0 as GHC rounds it, and `encodePng` refuses a pixel that is not three bytes. An empty text given to `oDraw` and the other staggered animators says it has no glyphs. turbo, cividis and sinebow are credited in NOTICE to d3-scale-chromatic 3.1.0 (ISC; its licence text is in `integrations/d3-scale-chromatic/`) and turbo's design to Google (Apache-2.0). ISC is not on AGENTS.md rule 6's list; adding it is the owner's decision, so the source has no `sources.json` entry until then. Tests: every one of the 83 examples renders 10 frames at its pinned length with no NaN; the page pins the TeX examples' lengths; new checks for the camera's pan and zoom, `oShrink`, `oStaggerRev`, `interpolateRGBA8` and `signalO`'s 3 s.
- Pack 3, map projections: all 20 projections Reanimate has (August, Bonne, Bottomley, Cassini, Collignon, the equal-area cylinder, Eckert I, III and V, equirectangular, Fahey, Foucaut, Hammer, Lagrange, Lambert, Mercator, Mollweide, the orthographic globe, sinusoidal and Werner), each redrawing Reanimate's built-in Earth image pixel by pixel with Haskell's rounding; blends between two projections (`interpP`, `interpBBP`, `mergeP`) and the projection helpers; GeoJSON outlines bent by a projection (`drawFeatureCollection`, `applyProjection`). 20 more examples (103 in all), each a one-second still; on a reel screen the 16 x 9 picture is fitted whole and centred, keeping Reanimate's proportions. The Earth image's pixels are kept in the engine (about 190 KB); the country and land data of Reanimate's `map-projection` film is not in its repository and comes with that film in pack 5.
- QA, pack 3: Reanimate has no golden files for the projections; against its documentation GIFs the 20 stills differ by 0.7 to 2.0 grey levels of 255 (mean), from the GIF palette and the anti-aliased edge of the map; the pixels of each projected image are pinned in `tests/reanimate-geo.test.mjs`.
- Pack 3 review fixes: on a reel screen the map examples fit Reanimate's 16 x 9 picture whole and centred (a test measures it) instead of showing its middle; `applyProjection` refuses latitudes outside ±π/2 (GeoJSON still in degrees) instead of drawing NaN; `smallEarth()` returns its own copy; MathJax that fails to start makes only TeX frames fail, with the reason; a wrong "undefined command" error for `\color` in text is gone; the NaN check of every example skips embedded image data. The README lists the projection quirks kept from Reanimate and says the pixel hashes are a regression test. The ISC note in AGENTS.md rule 6 was taken back for the owner to decide.
- Pack 4, mathematics: six examples from Reanimate's examples folder. `fourier` (a square wave built from 1 to 100 rotating circles), `fourier_draw` and `tut_glue_fourier` (the letter π drawn by up to 501 Fourier circles, its coefficients from Haskell's `Data.Complex` step by step), `demo_tangent` (the tangent and normal sliding along the letter s, with cubicbezier's Bernstein evaluation), `demo_stars` (1000 stars placed with Haskell's own random numbers: random 1.2.0 over SplitMix, as Reanimate's resolver pins them, with 10 fading trail frames) and `balloon` (shapes inflated from one point). Under them: exact fractions (`Rational` as BigInt), polygons with shortest-path trees, outlines with holes cut in, Bézier clipping and closest points from cubicbezier, `atPartial`, and `nmToColor` with Reanimate's wavelength tables. `tangent_and_normal` is commented out upstream (it needs the diagrams library) and is not ported. The examples that compute with glyph outlines need a TeX renderer; in Node `useMathJaxNode()` plugs in the same MathJax as the page, and without one they stop with a clear message. Ported with pins: random 1.2.0 and splitmix 0.1.0.4 (BSD-3-Clause, Hackage).
- QA, pack 4: `balloon` against Reanimate's documentation GIF: mean grey difference 3.25 of 255 over 150 frames (the TeX outline of the X and the GIF palette; the same corner and pace). The other five have no golden file or GIF; their frames were checked by eye (contact sheet) and three frames of each are pinned as a regression test in `tests/reanimate-math.test.mjs`, with unit checks of the pieces (SplitMix's documented `mkStdGen 137`, Bézier-clipping roots, shortest paths around a corner, ties-to-even rounding of fractions, a hole cut into its outline). Differences on purpose: polygons are triangulated by ear clipping instead of hgeometry (the shortest-path tree is the same on any correct triangulation), zero-width hairs in an outline are dropped, and a path command with no points ends the path data instead of writing invalid SVG.
- Review fixes, pack 4: the ear clipping now handles outlines joined to their holes by a cut (the cut's repeated points, coordinates within 1e-9 made equal, no diagonal across an edge, and an exact check that the triangles cover the polygon); before, "e" and "8" got overlapping triangles and shortest paths that changed with the starting vertex by up to 4.8 units. Tested on 66 letters, digits and signs, and in `tests/reanimate-math.test.mjs`. `demo_stars` keeps only the source frames of the current trail (600 frames: 1.1 GB of memory before, 11 MB now). Fractions round correctly to subnormal doubles. The wavelength tables are named as what they are, CVRL's CIE 2012 and Stockman & Sharpe tables, whose licence CVRL does not state. cubicbezier and linear note the versions Reanimate's resolver pins (0.6.0.6 and 1.21.6, the same ported code).
- Pack 5, morphs, films and reel formats: shape morphing (`morph` with `linear`, `rawLinear` and `rotationalTrajectory`, point and object correspondences, colours blended in L*a*b*, the `Morph` object and `oTransform`) and Reanimate's 11 morphology examples; the 12 remaining examples with golden files (`bug_play1` to `3`, `bug_quad`, `counter`, `goo` with SVG filters (`mkFilter`, `feGaussianBlur`, `feColorMatrix`, `feComposite`), `intro_hello`, `raster`, `intro_canvas`, `intro_canvas_square`, `latex_basic`, `fe_morph`); the map-projection film (`map_projection_gif`, `map_projection_distortion`, 59 s through 17 projections) with Natural Earth's 1:110m borders and land (public domain, 289 KB, `core/natural-earth-data.mjs`); the showcase film (`showcase`: the sphere POV-Ray renders is drawn by FrameMotion's own `core/sphere.mjs`; `showcase_latex`: equations drawn glyph by glyph). Not ported: `sizes.hs` (a Blender globe), the logo examples and scenes (GitHub, Haskell, SVG marks). Reel formats: `R.REEL_FORMATS` (16:9, 9:16, 1:1, 4:5) and the page setting `fit` (`contain`, `cover`, `none`) with `R.fitScreenA`. 136 examples in all.
- QA, pack 5: the 8 new examples with golden files that draw no TeX match Reanimate byte for byte (78 golden files in all; `raster`'s PNG pixel for pixel). `linear`, `rawLinear` and `rotationalTrajectory` against Reanimate's documentation GIFs: mean grey difference about 8 of 255, 6.4 already on the still X (MathJax's X is not LaTeX's). The other morphs, the TeX pictures and the films have no golden file or GIF: checked by eye on contact sheets (the canvas introduction's grid, brackets and dot labels line up with its LaTeX golden file), three frames of each pinned, and the parts tested (sphere drawing, reel fitting, `oTransform` timing). Rendered through the engine kit in 9:16 (`fit: contain`), 4:5 (`cover`) and 1:1. Kept from Reanimate or fixed where it fails, all listed in the engine README: its `linear` serializes unrotated points (so here `linear` applies the closest rotation on purpose); `featLaTeX` fails there on `pause 0` (here it runs); Bottomley's pole line is 0/0 (left out instead of printing NaN). Natural Earth's public-domain map data is admitted by owner decision 2026-11-25 (AGENTS.md rule 6).
- Review fixes, pack 5: a contained reel's bands take the film's own background colour, frame by frame (before, a black film had white bands on 9:16); a new `fit: "safe"` places the 16:9 picture inside the 9:16 safe area (top 10 %, bottom 20 %, `R.SAFE_AREAS`), and the README warns that `cover` on 9:16 keeps only the middle 32 % of the width; the sphere uses POV-Ray's uv mapping (u from +x towards +z; before it was mirrored and turned a quarter), is drawn at 160 pixels per unit like the film's POV-Ray render and averages 2 × 2 samples per pixel (`samples`, POV-Ray's `+A`); `map_projection_distortion` on the engine page redraws Natural Earth II at 1280 × 640 (`data/earth-ne2-1280.jpg`, 139 KB, public domain; page setting `earth`, `small` for Reanimate's 300 × 150 image), about 1.5 s per frame; README and records corrected (`fe_morph` has no golden file, Natural Earth's `NAME` is stored as `name`, rule 6 reworded).
- Evidence: `tools/check.py` passes apart from two failures that also happen on a clean `main` in the cloud container (the font-coverage refusal test and the hairline-spice-rack determinism test). Behaviour in a fresh client `NOT_RUN`; Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.8.3 (2026-11-25)

Lesson from client work (shared knowledge base, 2026-11-19; prepared 2026-11-21 and renumbered from 0.8.2, which the keyframe-type release took): a reel can pass every craft check and still miss the brief.

- Reel workflow, quality loop: a brief check between the automatic checks and the fresh reviewer. It reads only the brief and the stage and compares delivery format and size, length, logo, brand colours, required lines and what the brief forbids; any mismatch is a finding. The order of the three checks is now stated.
- Evidence: `tools/check.py` passes. Behaviour in a fresh client `NOT_RUN`; Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.8.2 (2026-11-22)

Owner request 2026-11-22: adapt keyframe-type knowledge (After Effects interpolation types) to FrameMotion.

- After Effects craft: a new table of the six keyframe types (linear, Easy Ease, Easy Ease In, Easy Ease Out, Toggle Hold, Auto Bezier) with their speed graph, frame spacing, when to use each and the CSS, GSAP and Remotion code form; the Auto Bezier trap in code (a multi-point move split into eased tweens, or a multi-range Remotion `interpolate` with easing, stops at every middle point); the owner's key rules (push-in as one ease-out move then a 1 to 1.5 s hold, no zoom-out mid-push, ease-out entrances and ease-in exits, cuts on hold keys, reading holds from the last key). Written in FrameMotion's own words; no third-party text or graphics copied.
- Evidence: `tools/check.py` passes. Behaviour in a fresh client `NOT_RUN`; Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.8.1 (2026-11-20)

Owner request 2026-11-20: "analyse which styles fall behind and fix them".

- Scenes: a thing whose tone is close to what lies round it now gets the illustrator's figure-ground halo (a glow behind a dark thing, a soft shade behind a light one, measured where it touches each neighbour, strongest for near things), plus a thin rim inside its lit edge. A dark cat on a night roof now reads in stipple, halftone, single-line engraving, scratchboard, charcoal and ballpoint; risograph knocks its inks back in the same halo.
- toy-brick: colours chosen in CIE Lab from a larger table of real brick colours, taken from each thing's own colour (no antialias specks), a sky gradient mixed brick by brick, a thing never in the colour of what it stands against, a finer wall (80 studs wide).
- sumi-e: far and broad masses in one or two broad wet strokes instead of many overlapping ones; the shade-side wash only on large light things and paler.

## 0.8.0 (2026-11-20)

Owner request 2026-11-20: "the engine should draw any scene from a description in each of the 32 styles".

- **A scene from words** (anidoodle setting `scene`): the model writes a layered SVG from the description (back to front, flat colours, one shape per thing; rules in the engine README), and each of the 32 styles draws it with its own film's tools and in its own film's order: the crayon film's wax, the woodcut kit's cut and printed blocks with the key block last, the embroidery kit's stitches in a hoop, the oil film's brush on toned canvas, the sumi-e brush that spends its ink, the scrapbook burin on a torn card with a typed caption, the toy-brick kit building it brick by brick, the isometric kit standing it up as a diorama, the pixel-art draft laying it in cells, and so on for every style. Light from the upper left, lit and shade sides, near things stronger than far ones, hidden outlines left out. Drawn over about 8.9 s with a hold to 10 s (`length` fits a reel), at the frame size asked for; in 9:16 the framed styles stay inside the safe area. No paid service.
- Built as `scene/canvas-core/sceneKit.ts` (the shared reading of the SVG: shapes, layers, raster, light, tone, visible outlines), one look per style in `scene/canvas-core/looks/` (each ports from that style's Apache-2.0 upstream kit, credited in the file) and `sceneDraw.ts` mapping each style to its look. A new style adds a look file or a `scene` entry in its `styles.json` row that picks a generic technique. The 32 showcase films and `motif` are unchanged. Three example scenes in `scene/examples/`.
- The SVG is embedded as data: scripts, links, images, styles and event attributes are removed.
- Tests: the scene setting resolves to the scene film at the asked size and refuses `motif`; five styles render the same frame in two orders, not blank, with the file kept as data; every bundled style has a scene look.
- Evidence: on the Mac, three scenes (a cat on a roof at night, a sailboat at sunset, a cup of coffee by a rainy window) in all 32 styles at 2, 4.5, 7 and 9 s, and the cat in 9:16 in woodblock, crayon, toy-brick and embroidery every 0.5 s with the safe-area lines; low-poly, risograph, oil and stipple were reworked after the first look. Known limits: one technique per style (simpler than the showcase films); stipple and the spiral lose a dark subject on a dark ground; risograph prints muddy on dark scenes. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.7.2 (2026-11-20)

Fixes found by the frame check of the FrameCore logo drawn in all five media on the Mac.

- **A black fill is coloured in.** The motif film read `rgb(0, 0, 0)` as transparent (the check for an empty colour matched any colour ending in `, 0)`), so a black logo was drawn as outlines only. Only `none`, `transparent` and a zero-alpha `rgba()` count as empty now.
- **Chalk shows a dark logo.** The chalk board lifts dark colours toward the chalk, but hex colours (the chalk line `#f1efe6`, a file's `#000000`) were parsed into `NaN`, so the line and black fills vanished on the board. Hex and `rgb()` colours are both read now.
- Test: `anidoodle-engine.test.mjs` renders a black square in marker (filled dark) and in chalk (lifted above the board); it fails on 0.7.0 and 0.7.1.
- Evidence: the FrameCore logo (one black path) rendered in full (240 frames each) in pencil, ink, crayon, chalk and marker on the Mac, contact sheets every 0.5 s looked at before and after the fix; `tools/check.py` on the Mac. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.7.1 (2026-11-20)

- **Real scans first** (`references/workshop/3d.md`): every 3D scene, Blender or three.js and any subject, first checks Poly Haven's CC0 HDRIs, textures and models through Open Assets, and builds in code only what scans cannot give. Owner request 2026-11-20 after a code-only Blender film that used Poly Haven scans.
- Evidence: `tools/check.py` in the Claude cloud sandbox. No render; Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.7.0 (2026-11-20)

Anidoodle improvements the owner approved ("Ok", 2026-11-20) after looking at frames of every style.

- **Your own picture** (style `motif`, FrameMotion's own film): an SVG logo, icon or line art is drawn line by line and coloured in; a PNG or JPG is revealed by hand strokes; in pencil, ink, crayon, chalk or marker (settings `motif` and `medium`). The file is embedded as data with scripts and event attributes removed.
- **No blank opening**: each style opens at its first mark (`start`, measured for all 32 styles); `blank_start` keeps the blank page, `from` skips more.
- **Reel length**: `length` fits the drawing into the given seconds (for example a 6 s reel).
- **Tone**: `brightness` and `contrast`; `oil` is lifted and `ballpoint` and `stipple` are firmer by default, keeping the paper's tone. The peg holes at the top of `rubber-hose` are the drawn animation paper, documented as intended.
- Evidence: `tools/check.py --fast` and the anidoodle Node tests in the Claude cloud sandbox; first-mark sweep of every style (21 frames each); frame sheets of the motif film in five media and of the timing and tone changes looked at. Full renders on the Mac and listening `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.6.0 (2026-11-20)

Seven reviewed candidates from the owner's X list ("Startujemy wszystkie 7", 2026-11-20), with the owner's rule that a candidate duplicating an engine improves it or adds another way of animating inside it, never a second engine.

- **mg-styles-15** (MIT): five new 16:9 style films (cel boil, liquid, morph, synthwave, aurora glass) through a new `mgstyles` builder, and six more as second ways of existing engines (registry field `method_of`, the setting `way`): flat vector, line art, isometric, Bauhaus, pixel and HUD. Their sample words can be replaced (`replace`). Photo-based films are left out (owner card: skip them).
- **Anidoodle** (Apache-2.0): one hand-drawn animation engine, `anidoodle`, in 32 styles chosen with the setting `style` (owner decision 2026-11-20: its own engine, never merged into others). A new style is one film plus one row in `anidoodle-engine/styles.json`, explained in its README; any size renders, a square style fits whole into 9:16 over a blurred copy.
- **three.quarks** (MIT): `quarks-3d-effects`, layered fire, lit smoke, sparks and a magic swirl in a small 3D scene with an orbiting camera and pillars that pass in front; or a transparent overlay placed anywhere (`scale`, `at`, `move`, `stage`, `prewarm`).
- **motionmaxxing** (Apache-2.0): our own gates: `motion_activity.py` finds empty-frame runs and an undeclared end hold over 1.4 s; the visible-text audit warns about page chrome (corner labels, tracked caps, counters, timecodes, header and footer bars). Its review references are bundled unchanged.
- **cinetic** (MIT): merged into the launch films, no new engine: a device book of 466 named devices, copy, update-film and timing references and a HyperFrames timing kit (`cinetic-kit/`), plus our own English and Polish copy check `launch-copy/copy_check.py`.
- **blender-skills** (MIT): `blender-kit/`, 13 Blender 5 guides with their `bpy` scripts for the Blender route; rendering runs only where Blender is installed.
- **reanimate** (MIT, method only) and **LottieFiles motion principles** (MIT, restated): `reference-breakdown/match.py` checks a rebuild against its reference (offset, motion timing within 0.08 s, activity shape, worst frames); section 9 of the motion compendium adds personality, distance and material scaling, choreography, thirds, staggers and overshoot numbers.
- Fixes from the two review passes: synthwave, aurora glass and the scrapbook style now draw the same frame in any order; three.quarks frames repeat after a restart.
- Evidence: `tools/check.py` (full, with the Node suites) in the Claude cloud sandbox: everything passes except `photoreal.test.mjs` hairline-spice-rack frame 0, the pre-existing sandbox failure recorded in 0.4.5 (it fails the same way on unchanged `main`); frame sheets of the new engines looked at; three Fable review passes on the packs, their points fixed (user styles through `FRAMEMOTION_STYLES`, closing-line copy rule, narrower page-chrome rules, 2.5 s end hold). Blender renders, real reference films and GPU renders `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.5.1 (2026-11-19)

- **Text safe zone and product sound** (agreed 3 of 3 in the owner's three-project tuning session, 2026-11-19). `reel-workflow.md`: no text in the top 14% (269 px) or the bottom 35% (672 px) of a 9:16 frame, margins at least 90 px; other content keeps the engine's platform zone (top 240, bottom 420). The Animate engine's checker is a pinned upstream copy and stays unchanged; on that route the piece can pass `review.safe` with the text values. `motion-sound-design.md`: no decorative whooshes or drones when a realistic product is the hero; whooshes stay for graphic motion.
- Evidence: `tools/check.py` on the Mac. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.5.0 (2026-11-19)

- **Reel workflow, version 2** (owner messages 2026-11-19: the stages of a reel and the quality loop). `references/reel-workflow.md` is rewritten as the one source of truth: work as a motion designer, a film editor and a composer at once; five stages, four of them shown for acceptance: (1) idea and look in one package (hook, firm scene times, two or three finished key frames, music direction from the user's music profile, one reference asked for; two or three concepts with a named wow for an ad without an idea, exactly one for a precise brief), (2) the music as an MP3 composed to the plan's times (-14 LUFS, true peak below -1 dBTP, original or CC0, real instrument timbres, effects only sketched), (3) a contact sheet on the music's beats whose acceptance is the picture lock, (4) the 540p preview with full effects and the final mix (music may change its sound on the same grid; a new grid goes back to stage 2), (5) the 1080 render only on explicit request. Correction rules: notes collected per stage, at most two user rounds, a third means back to stage 1, notes become rule corrections in the user's own files and the music profile, process changes from the next project. The quality loop before every stage: each profession's checklist (frame strips at 4 to 5 fps with automatic checks on every frame and close-ups at text and cuts; cuts on the beat; loudness, grid, spectrum and a mono fold-down by measurement), then a fresh reviewer with only the brief, frames and measurements (score below 8 means fix), at most three passes, and one sentence on what the loop fixed and the weakest spot. New `templates/music-profile.md`. Sound sources follow the owner's rulings of the same day in the shared compendium: music is a CC0 recording with real instruments when one fits, otherwise composed in code and played by real CC0 instruments, never a Content ID library, and the stage 2 MP3 is the listening sample before the preview; effects for real objects are recordings of that object, code only for abstract accents. `motion-sound-design.md` (timing first instead of picture first), `layered-work.md` (layers mapped to the new stages) and `SKILL.md` follow it.
- **Real instruments for composed music.** New `assets/motion-sound/samples.py` and `samples-vsco2ce.json`: the composer's parts can be played by recorded instruments from VS Chamber Orchestra: Community Edition (CC0-1.0, pinned commit 4403009): upright piano, harp, marimba, glockenspiel, flute, violin section, cello section and double-bass pizzicato. Set with `sound.py plan --set lead=real-piano --set pad=real-strings --set bass=real-pizz-bass` (`pad` and `bass` are new roles for `--set`). Nothing is bundled: `sound.py mix` fetches only the instruments the recipe uses into `~/.cache/framemotion/samples` (or `$FRAMEMOTION_SAMPLES`), checks size and git blob hash; offline, the same notes are synthesized and the mix says so. Several source folders name files an octave below the sounding pitch; the manifest stores the measured pitch. New `tests/motion_samples_test.py` and `tests/reel_workflow_test.py`.
- Evidence: licence read from the repository (GitHub licence field CC0-1.0, README credits) on 2026-11-19; piano, strings and pizz-bass fetched on the Mac (51 MB) and `samples.py verify` measured the sounding pitch of every zone in the measurable range within 0.12 semitone (one low violin note reads its second harmonic; its spectrum shows the 220 Hz series, so the zone is right); a 12 s test bed rendered with real piano, strings and bass. Nobody has listened to it yet (`NOT_RUN`). No reel was rendered. Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.4.8 (2026-11-19)

- **Ready-made motion assets** (owner request 2026-11-19: are there free libraries of ready transitions, animations and icons for FrameMotion). New `references/ready-made-motion-assets.md`: curated names from the HyperFrames registry (Apache-2.0, 456 items read from `registry/registry.json` on `main`) for transitions, grain, light leaks, vignette, lower thirds, caption styles, text, charts and backgrounds, fetched on demand with `hyperframes add` (nothing copied into the plugin); a source table (gl-transitions already bundled, Generative Icons, lucide-animated as patterns only because its icons are hover-triggered React components, Noto Animated Emoji CC BY not bundled, `.aep` files and why they are not converted); skipped sources (Lottie players as a new dependency by owner decision, Rive, animate.css, Lordicon); who does what between FrameMotion, FrameCut, Creative Studio and Open Assets. One link row each in `motion-toolkit-routing.md` and `hyperframes-skill-map.md`. No new skill, no new dependency, no installed file.
- Evidence: licences read from source on 2026-11-19 (HyperFrames LICENSE Apache-2.0, pqoqubbw/icons LICENSE MIT, registry list and an item manifest); GitHub stars and dates `NOT_RUN` (API blocked in the sandbox). No registry item was installed or rendered (`NOT_RUN`). Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.4.7 (2026-11-18)

- **YouTube intro and outro fixes** (owner review of the day's work, 2026-11-18): the EBU R95 action-safe box on 1920 x 1080 is x 67 to 1853, y 38 to 1042 (1786 x 1004); the old text gave the far corner as the box size. The outro recipe no longer places the speaker in the left two thirds, where the subscribe circle of the same layout sits; the speaker stays clear of every slot box.

## 0.4.6 (2026-11-18)

- **Motion over stills, footage and AI video** (owner request 2026-11-18: refined knowledge on joining motion graphics with generated stills, client footage such as a person talking to camera, and AI-generated video, and how the layers fit together). New `references/mixed-media-compositing.md`, the shared core also used by FrameCut, and one SKILL.md routing bullet: the layer stack inside one shot, a single conform command for standalone use, matte routes by material (chroma key and despill, local segmentation models with their licences, rembg only with an Apache model), ProRes 4444 alpha and how to check it, text contrast and safe areas over moving pictures, stabilise or track, 2.5D parallax from a still with Depth Anything V2 Small, matching generated and real (light wrap, shutter-matched motion blur, one grade, grain last), AI video artifacts and how to hide them, export and frame QC, the map onto the seven work layers, three concepts with a named wow and a list of common mistakes. Every number has a source link; working judgement is marked as inferred. Own wording; nothing copied. FrameCut 0.1.8 adds the footage side.
- Evidence: the ffmpeg commands ran on synthetic clips with ffmpeg 6.1 in the Claude cloud sandbox (key and despill, vid.stab, VFR to CFR with Rec.709 tags, HLG to SDR tone-mapping, ProRes 4444 alpha probe, depth-plane masks, deflicker, sidechain duck). `tools/check.py`: manifests, links and contract pass; all Python suites pass except `motion_acceptance_test.py` "renderer refuses characters the font cannot draw", which fails the same way on the unchanged 0.4.4 and 0.4.5 trees in this sandbox (the glyph check finds a system font here); Node suites 226 pass, 10 skipped, 1 fail (`photoreal.test.mjs`, the pre-existing sandbox failure recorded in 0.4.5); the archive is reproducible and contains the new page. Real client footage and a full render `NOT_RUN`; Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.4.5 (2026-11-18)

- **YouTube intros, outros and channel packaging** (owner request 2026-11-18: research and add refined knowledge about intros and outros for YouTube creators). New `references/youtube-intro-outro.md` and one SKILL.md routing bullet: platform facts with sources and their status (official YouTube Help rules: end screen in the last 5 to 20 s of a video of at least 25 s, up to 4 elements on 16:9, 5 cards, watermark in the last 15 s, the 30 s "Intro" retention card, chapters, Shorts up to 3 min with a Related video link; measured: about -14 LUFS turn-down, end-screen element sizes, Shorts interface margins; standard: EBU R95 action and graphics safe; inferences labelled), default lengths, seven beat-by-beat recipes (cold open into a title sting, logo bumper, series card, stinger, channel lower third, outro with end-screen slot layouts, Shorts opener and loop ending), genre patterns, common mistakes, three intro and two outro concepts with a named wow on the Hairline, Reels and Iso Glow engines and kinetic type, and additions per layer for layered work. Own wording; no third-party text or template copied. FrameCut 0.1.7 adds the editing side.
- Evidence: source checks in the Claude cloud sandbox. `tools/check.py` stops on `tests/photoreal.test.mjs` "bundled engines render deterministic frames" (hairline-spice-rack frame 0); the same test fails on the unchanged 0.4.4 tree in this sandbox, so it is a pre-existing sandbox failure, not caused by this documentation change. All Python suites and the other 226 Node tests pass. No intro or outro was rendered (`NOT_RUN`); Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.4.4 (2026-11-18)

- **Brand names are style references** (tester report 2026-11-18, owner rule): "Minecraft" and "Clawd" were refused first and only then answered with a substitute. New `references/brand-inspired-requests.md` and one SKILL.md bullet: the reply opens with the inspired version (own characters, blocks, textures, palette), no refusal or lecture, one short note at most. Hard limits only for 1:1 logos, faithful redraws of protected characters and fake official material. Clawd is explicitly allowed as a mascot style. Four example replies (Minecraft, Clawd, Pokémon, Mario). Wording that read as a refusal was softened in `generated-motion-assets.md`, `reference-style-rebuild.md` and `stickman-explainer-craft.md`. Test: `tests/brand_inspired_test.py`. FrameCut has no such rule (checked by search).
- Evidence: source checks in the Claude cloud sandbox; Codex and ChatGPT Work `NOT_TESTED (by policy)`. Model behavior with the new wording is `NOT_RUN` until a real prompt is tried.

## 0.4.3 (2026-11-17)

No `v0.4.3` tag exists: this release reached `main` before the release workflow tagged releases (audit 2026-11-29, F-020); its commit stays the record.

- **Rubber hose build patterns** (owner request 2026-11-17, review of finktheartist/rubber-hose-ui, MIT, commit 9608c12): `references/film-style-library.md` gets a short section with three patterns in our own words (time-driven clock, one spring for every landing, painted body with limbs in code and the join rules). Pattern source only: no upstream code or art copied.
- Evidence: source checks in the Claude cloud sandbox; Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.4.2 (2026-11-17)

- **Layered work** (owner rule 2026-11-17, mandatory): a reel or film is built one layer at a time (plan and grey-block blocking, typography and content, base motion without effects, depth and polish, colour and look, sound, detail control and QC of the exported file) with a frame check after each. A fix returns to its own layer and the layers above it are checked again; in code each layer is its own function or file with a switch; only a very short simple job may take one pass, with the reason in the plan. New `references/layered-work.md`, step 5 of `SKILL.md`, a section in `references/reel-workflow.md`, a pointer in the workshop's process note, a "Layer plan" block in the storyboard contract template and `tests/layers_test.py`.
- Evidence: source checks in the Claude cloud sandbox; Codex and ChatGPT Work `NOT_TESTED (by policy)`.

## 0.4.1 (2026-11-17)

- **Three more reel styles in the Reels engine** (owner request 2026-11-17: evaluate the five new skills of artemnovitckii/claude-animation-skills and "Startujemy", then "wydaj"): `voxel-build` (a blocky cottage builds itself block by block; upstream's `/minecraft`), `ps1-low-poly` (a 1990s console-style platform scene with a waiting dog, a passing train and snow; upstream's `/low-poly`) and `hairline-tree` (one dot grows into a hairline tree; upstream's `/dan-koe`), bundled byte for byte from upstream commit `86f70106c9aeae1334184467da5776c533ada3bc` (MIT), under descriptive names, with registry entries `reels-voxel-build`, `reels-ps1-low-poly`, `reels-hairline-tree`, samples, source-manifest hashes, a NOTICE line and Pixelify Sans (OFL) for the voxel captions. Left out: `zach-3d-films` (an alias of the what-if-3d skill) and `kurzgesagt` (covered by the Art engine's `art-flat-science`).
- **Fix: frame 0 of a GSAP reel style that draws in `onUpdate`.** A timeline already at 0 did not redraw, so `hairline-tree` frame 0 showed the finished tree instead of the starting dot. The reels builder now steps through 1 ms first; a test covers it.
- Evidence: source checks and the reels render tests passed in the Claude cloud sandbox; a full mp4 with sound, a Mac GPU render and Codex/ChatGPT Work were not run (`NOT_RUN`). Polish letters in `voxel-build` captions fall back to a system face (Pixelify Sans is Latin only).

## 0.4.0 (2026-11-17)

- **Motion library: every motion source from Toolbox, 1:1** (owner request 2026-11-17: "przeniósł wszystkie skille lub paczki lub repo, które odpowiadają za motion graphics 1 do 1 ... z nadpisanym naszym kodem"). FrameMotion summarised these sources but the full pages, pipelines and presets lived in Toolbox. They are now bundled byte for byte at their reviewed commits in `skills/framemotion/assets/library/`: `gsap-skills`, `threejs-skills`, `manim-skill`, `papercut-explainer` (with its Remotion template and lockfile, kit, backdrops, SFX and beds), `hairline` (the web original), `bang-motion`, and the `varg-motion-styles`, `claude-video-styles` and `iart-explainer-styles` packs, now complete (the Claude Video skill, scripts and examples, the iart verify scripts, varg `footage-effects` and `maps-and-data-motion`). Left out: preview media, host manifests and the clients of paid services (Higgsfield, varg.ai). Upstream `SKILL.md`, `AGENTS.md`, `CLAUDE.md` and `GEMINI.md` are stored as `*.source.md`, so FrameMotion stays one skill. All MIT; NOTICE, `integrations/sources.json` and per-source manifests record pins and hashes, and `tools/check.py` now fails when a library file changes or a `SKILL.md` appears there.
- **FrameMotion's layer on top**: each source has a README that overrides its upstream text: no upstream installer runs (`install.sh`, `npx skills add`, unpinned `playwright-core@1`, `npm i puppeteer`), exact versions instead (Remotion 4.0.530 from the bundled lockfile with `npm ci`, `playwright-core` 1.56.1, `manim` 0.20.1, `gsap` 3.15.0), frames as functions of time, FrameMotion's QA, sound and FrameCut delivery, no paid services, and parallel scene agents only on request.
- **Duplicates merged** (owner request 2026-11-17: duplicates are merged into one improved unit with credit notes): bang-motion's laws (a video, not a slide deck; the style brief; 19 opener concepts; transitions with depth; the background menu; living text; browser traps) are adapted in English into [motion craft](skills/framemotion/references/motion-craft.md), without its After Effects bridge for the paid Higgsfield service. FrameMotion's summaries (GSAP and three.js, coded looks, type and transition recipes, explainer methods, the Manim bridge, the cut-paper method) now link 160 times to the bundled full pages instead of GitHub, so each topic has one entry point.
- **bang-motion renders through FrameMotion**: [`framemotion-bridge.js`](skills/framemotion/assets/library/bang-motion/framemotion-bridge.js) exposes a bang-motion page's timeline as `window.renderFrame(t)`, so `capture-html.mjs` renders it at any fps. Tested in a Claude Code cloud container: the opener starter rendered 50 frames at 25 fps, 1920 x 1080, with frames that change over time.
- **Routing and setup**: the routing table is now the [motion library](skills/framemotion/references/motion-toolkit-routing.md#motion-library); first setup offers only the other FrameCore Works plugins and Toolbox helpers outside motion (Pinterest references, website skills). Stale offers of removed Toolbox entries (`anatomy`, `huashu-art-motion`, `hairline`, `iso-glow`) are gone from `SKILL.md`.

## 0.3.2 (2026-11-17)

- **Toolbox offers follow Toolbox 1.16.0** (owner decision 2026-11-17, "Usuń 12 silników z toolbox"): Toolbox no longer lists the twelve tools FrameMotion bundles as its own engines (`animate`, `anatomy`, `motion-designer`, `gl-transitions`, `brag`, `stickman-kino`, `cutaway`, `motion-launch-videos`, `huashu-art-motion`, `pixelfx`, `rea-video` and the `animation-skills-styles` pack). First setup no longer offers them, the toolkit routing table names FrameMotion's own engine for those rows, and the Remotion route's examples name entries that remain.

## 0.3.1 (2026-11-17)

- **FrameCut handoff formats** (owner approval 2026-11-17 after the FrameMotion, Studio and FrameCut cooperation test of 2026-11-17): a WebM with VP9 alpha was offered for overlays, but FrameCut reads no VP9 alpha, so `attach-motion` refused it. `SKILL.md`, the launch overlays README and the Remotion notes now deliver `alpha: "straight"` to FrameCut as ProRes 4444 in a .mov and `opaque` as H.264, never WebM.
- **From engine frames to a FrameCut request**: the engines render at their own frame rate and size (launch films at 60 FPS) and `compose.mjs` writes whole frame rates and opaque H.264 only, with no route to the request's FPS (including `30000/1001`), frame count and alpha. The [engine contract](skills/framemotion/references/engine-contract.md#from-frames-to-a-framecut-motion-request) now gives the one-step ffmpeg conform (nearest frame, size, held last frame, exact frame count, BT.709 tags) and the ffprobe check. Tested in a Claude Code cloud container: `launch-overlays` frames conformed to 25 and 30000/1001 FPS, bound by FrameCut 0.1.3 `attach-motion` with straight alpha and composited over footage.
- **FrameCut offered when it is missing** (owner request 2026-11-17 to check the dependencies between the plugins): FrameMotion routed a full edit of supplied footage to FrameCut "when it is installed" but said nothing when it was not. The routing table in `SKILL.md` now sends footage editing to `framecut:framecut` when readable and otherwise offers FrameCut once while FrameMotion keeps building the motion pieces.

## 0.3.0 (2026-11-16)

- **Own engines** (owner plan of 2026-11-14, packs P1 to P11, each reviewed and fixed before the next): FrameMotion renders every engine frame by frame on the shared clock of the [engine contract](skills/framemotion/references/engine-contract.md), with the sources pinned in `integrations/sources.json` and credited in `NOTICE`.
  - Photoreal three.js engine (P1, P5, P10): blocks, accumulation camera, film grade, baked light, procedural materials, props and a studio test scene.
  - Light and library engines (P2, P6): Paper Shaders, PixiJS filters, css-doodle, torph, tsParticles and p5.brush.
  - Knowledge (P3, P4): three FrameMotion references rewritten from the knowledge packs, cut-paper rules and `bindToGsap` examples.
  - Stickman (P7a), Cutaway with FrameMotion's teardown (P7b), Launch (P8a), Reels (P8b), Art (P8c), Pixel (P9a), Lemo film styles (P9b), the rea-video shot-by-shot breakdown (P9c) and Line-art (P9d).
- **Earshot bundled** (P11): the local sound engine ships inside FrameMotion (copied from Toolbox 1.15.1, `integrations/earshot/source-manifest.json`); first setup offers the full engine once, remembers "not now" and reuses a runtime Toolbox already installed.
- **Welcome with two starts** and ten engine groups built from the registry (`assets/engines/menu.py`, `references/engine-routing.md`); the approved Polish welcome is embedded in `SKILL.md` next to the English one.
- **Films from several engines** (W4, W5): `kit/compose.mjs` joins scenes from different engines into one film from a `film-plan/1` plan (shared fps and size, fit, xfade transitions, optional audio).
- **Testing:** FrameMotion is tested in Claude only; ChatGPT Work and Codex stay installable but are untested there.

## 0.2.0 (2026-11-14)

- **Engine foundation** (owner decision 2026-11-14, "Startujemy", first pack of the own-engines plan): the [engine contract](skills/framemotion/references/engine-contract.md) every engine follows (a pure function of time, seeded randomness, one HyperFrames timeline, JSON input, sub-frames, local and safe, credited), and the dependency-free [engine kit](skills/framemotion/assets/engines/kit/README.md) (`createRng`, `halton`, `subframeTimes`, `defineEngine`, `bindToGsap`) with `tests/engine-kit.test.mjs`. Per the owner's choice of 2026-11-14, upstream engines enter as 1:1 copies with an adapter, and only the photoreal three.js blocks, stickman-kino and cutaway are rewritten.
- **Source register:** `integrations/sources.json` lists all 34 sources of the plan with a full pinned commit, licence, copyright, pack and conditions (licence files read at each pin on 2026-11-14; lemo-opuscar's code is MIT, its Markdown and prompts CC BY-NC and never bundled). `tests/sources_test.py` refuses an unpinned or non-permitted source and checks that bundled or adapted material is credited in `NOTICE`.
- `tools/check.py` prints the archive's file count and size.

## 0.1.4 (2026-11-14)

- **Fixed welcome on a bare invocation** (owner request and approval 2026-11-14): `skills/framemotion/assets/startup-welcome.en.md` holds the approved English text (what FrameMotion makes, six capabilities, storyboard approval before the build, optional materials, three numbered examples, closing question; no link to another plugin). `SKILL.md` embeds the same text in a "Welcome" section: output it alone, copied exactly in English or translated in full, then ask the first missing standalone-brief question after the answer. `tests/welcome_test.py` checks the embedded copy is byte-identical to the asset.

## 0.1.3 (2026-11-13)

- **Reel workflow checks from the owner's end-to-end test**: the contact sheet adds a frame from the middle of every text entrance and exit and is checked at full size for letters cut by the frame edge; the 540p preview's sound is measured on the encoded MP4 (AAC raised a −1.5 dBTP WAV to −0.8 dBTP), through `sound.py deliver` or `listen.py`, and must already meet the delivery level.

## 0.1.2 (2026-11-13)

- **Reel workflow** (owner decision 2026-11-13): every reel follows [plan, contact sheet, 540p preview, full render](skills/framemotion/references/reel-workflow.md); the plan and the contact sheet are approved before anything renders, corrections to the preview re-render only the changed part, and the full render follows the accepted preview.
- **Sound for reels** (owner decision 2026-11-13): music and effects from code by default, a warning before using someone else's track (platforms mute or claim even CC BY music), about −14 LUFS with the peak below −1 dB. `place_sfx.py` now limits in numpy instead of FFmpeg's `alimiter`.
- **Runtimes without Creative Studio:** first setup has its own [runtime section](skills/framemotion/references/first-setup.md#runtimes) (Animate engine, GSAP and Remotion starters, motion toolkit, copied from this plugin into the shared workspace and installed from their lockfiles); the Animate, HyperFrames and runtime-map references point to it instead of Studio's environment check.
- **First setup** also offers FrameCut, Open Assets and Creative Studio, with their install routes, and Toolbox's `rea-video` (checked against Toolbox 1.15.0).
- **Captions and editing links** point to FrameCut (`skills/framecut/...`) instead of Creative Studio paths that no longer exist; the captions copy names FrameCut as the script's home, and the capability card's captions rows belong to FrameMotion.
- Installation guide: FrameMotion's only marketplace is `framemotion`; how to replace an older `framemotion@framecore-works` copy.
- Repository check prints the end of a failing test's output.

## 0.1.1 (2026-11-12)

- Descriptions present FrameMotion as a complete standalone plugin and no longer as a part taken out of another plugin (owner decision 2026-11-12).
- First setup (owner decision 2026-11-12): after installation, or on "Configure FrameMotion", a route check and one numbered question offering the FrameCore Works Toolbox plugins that extend FrameMotion; only picked items are installed. The manifests name the skill as the onboarding skill.
- Toolbox links work without Creative Studio: skill names by host, install routes for Toolbox and its entries, Earshot through Toolbox, and rows for the four built-in reel style packs and `pinterest-references` (checked against Toolbox 1.14.0).
- Data-led motion and revision-bound feedback is now a FrameMotion reference instead of a link into Creative Studio.
- Two workshop pages from the FrameCore Works Motion knowledge that was not in 0.1.0: [process and render](skills/framemotion/references/workshop/process-and-render.md) (order of work with three pitches and a frame-sheet gate, partial render, self-check list, independent reviewer, lesson log, composition details, render lessons including the GPU check and macOS Chromium with Metal, what did not work) and [delivery, web motion and hooks](skills/framemotion/references/workshop/delivery-web-and-hooks.md) (loudness norms, export settings, web motion and handoff, hooks, readability, current APIs).

## 0.1.0 (2026-11-12)

First release of FrameMotion as a complete standalone plugin, which Creative Studio can also use as its motion companion.

- One skill, `framemotion`, with all references, templates, starters and engines (Animate, Anatomy, motion toolkit, motion review, render, sound, sync, variants and the rest), and a Remotion route under `skills/framemotion/remotion/`.
- Standalone brief, mode rules (standalone or Studio companion) and the motion workshop with its decision table, written as general defaults.
- Bundled fonts (OFL) and its own hashed copy of `captions.py`, so FrameMotion needs no other plugin.
- Shared `framecore-task-result/1` contract schema, byte-identical with Studio, Toolbox and Open Assets.
- Tests: 22 motion test files plus repository checks for manifests, links, the contract hash and the captions copy.
- Links to Studio files read "Creative Studio: `path`" and apply only when Studio is installed.
