# Engine menu and engine choice per scene

FrameMotion's own engines are listed in [`assets/engines/engines.json`](../assets/engines/engines.json). Each entry names its `group` (one of ten), one plain sentence `about` for the user, `good_for` (logo, title, app, product, data, explainer, story, effect, transition, background) and `inputs` (none, text, image, screenshots, logo, clip, data). Never list engines from memory: run the menu script and translate its text.

## A task in, three engines out

For every scene that an engine might draw, ask the list before building by hand, also for a logo or a chart:

`python3 assets/engines/menu.py pick "<subject and what happens to it in English>"`

Add the options you know. For four supplied app screenshots in a 20 second vertical scene, search for “app from screenshots” with `--have screenshots --seconds 20 --format 9:16`. Keep the count in the shot plan. For a sales chart followed by a logo, search each beat separately. Reject matches based only on numbers or units.

`--have` names input types. It does not attach files. For real screens, check [the launch chooser](../assets/launch-engine/README.md#pick-a-launch-film) and inspect the actual captures on the sheet. Label any style sample and replace all demo text and pictures before approval.

It prints three different engines, each with why it matched, its settings, the words and colours of its film that can be replaced, how it meets the format (its own, laid out again, or fitted) and a command that renders check frames. `menu.py show <id>` lists every setting. Look at the check frames before choosing; the ranking reads words, not pictures.

When none of the three is the scene, do not force one: [use, rebuild or write an engine](own-engine.md) says how to find another engine and rebuild it, or write one for this film; [building an engine](engine-building.md) has the starters and the know-how.

## Picking from the menu

When the user wants to choose a kind of film:

1. Run `python3 assets/engines/menu.py` (from the skill folder) and show the ten groups as a numbered list, each with its sentence, in the user's language. Show no engine ids or technical names.
2. When the user picks a group, run `python3 assets/engines/menu.py <number>` and show its engines the same way: one sentence each and the default format. Mention that a slower render is marked (realistic 3D needs a light bake and a longer render). An engine may list other ways of animating the same look (indented under it, "A second way: ..."); offer them as options of that engine, never as separate engines. The engine renders the chosen way with the setting `way` (`--engine launch-pixel --params '{"way":"mg-pixel"}'`, the same in a film plan scene). `anidoodle` is one hand-drawn engine with 32 styles: offer it once and let the user pick the style (the setting `style`, listed in its README); it is never split into other engines' ways. Style showcase films (`mg-*` and the anidoodle styles) are the author's sample films: offer them as a look, say which words can be changed (the `replace` setting, listed in the engine README) and for the user's own logo, icon or picture use the anidoodle style `motif` (settings `motif`, the SVG/PNG/JPG path, and `medium`: pencil, ink, crayon, chalk, marker); any other subject in a bundled look needs a new style (its README, Make a new style). A reel opens at the style's first mark; `length` fits the drawing into a 5 to 8 s reel. `mg-*` films are laid out for 16:9: in a vertical reel they are fitted whole over a blurred copy or cropped (`fit`), a fallback, not a vertical composition. Anidoodle renders at any size (`width`, `height`): a style of another shape is fitted whole over a blurred copy of itself, a fallback for a square style in a 9:16 reel, not a vertical composition. `papercraft` is a pop-up paper world in 3D that composes itself for any format (16:9, 9:16, square): its demo film `harbour` takes the user's words on its title card (`title`, `subtitle`); any other subject (a product, a city, a brand's world) is a film written for the brief on the bundled kit (the setting `folder`; its README, A world of your own), not a recoloured harbour. Its paper sounds come out as WAV files for the sound layer (`tools/paper-audio.mjs`). A user who has a drawing from Excalidraw (a `.excalidraw` file: a diagram, a flow, a sketch) gets it drawn by hand with the whiteboard engine's second way `excalidraw-sketch` (settings `file`, `length`, `background`); for a 9:16 reel ask for a drawing laid out tall, or the text ends up too small.
3. When the user picks an engine, ask the first missing question of the [standalone brief](standalone-brief.md), then plan the scenes as below.

## Style finder: one sentence, three directions

When the user describes the look or effect in a sentence and has not picked an engine, or asks what is possible, run the [style finder](../assets/style-finder/README.md) first: `python3 assets/style-finder/style_finder.py find "<English words>" --json` searches the 630 C++ 3D styles of cpp-3d-styles and every engine here, and returns three directions. Show each with its control frame (`frame`), wait for the pick, and only then plan and render. A chosen engine continues below; a chosen C++ style follows the finder's README (code fetched on request, compiled and rendered on the user's own computer, never in a cloud sandbox). Every download states its size and needs the user's yes.

## Fast 2D renderer (Rust Motion)

For flat 2D scenes made of vectors, text, gradients and many repeated shapes (generative line art, data cards, typographic films, endless variants of one template, repeatable pipeline renders) the [Rust Motion launcher](../assets/rust-motion/README.md) draws on the CPU without a browser: a 10 s 1080x1920 film took about 24 s on four cores. It is not for HTML or CSS layout, web fonts, GSAP, React or three.js scenes; those stay on the HyperFrames, Remotion and engine routes. Run `python3 assets/rust-motion/rust_motion.py check` first; when it is not installed, say once that first setup offers it (about 12 MB, the user's yes), never download it without that yes.

## Engine choice from materials or a description

When the user brings material (screenshots, photos, a logo, a clip, data) or describes the effect:

1. Name the change that proves the idea and the image it leaves behind. Keep one shot when the viewer needs to follow the whole action. Split where a new view or a new question earns a cut. Follow the user's order when given.
2. For each scene, run `menu.py pick` and choose the engine whose `good_for` matches the scene's job and whose `inputs` the user actually supplied: screenshots to `app`, product photos to `product`, numbers to `data`, a logo to `logo`, words only to `title` or `story`. Prefer the engine whose `about` matches the requested look; when two fit, take the one whose default format matches the deliverable.
3. Show the plan before any render: per scene its job, the engine in plain words (its `about`, never the id), its length, and one line on why. Ask for approval; the user may swap any engine for another from the same group.
4. Realistic 3D (`gpu_recommended`) only when there is time for its light bake and slower render: say so in the plan.
5. A film may use several engines: when a beat would be stronger in another medium, cast the film with `menu.py cast` and follow [one film from several engines](mixing-engines.md) (a reason for every change, a shared look, something that crosses each cut, the seams tested first).
6. Between scenes, a straight cut is the default; a transition (an engine whose `good_for` has `transition`, in any group) only where it suits the style.

## Rendering the film

Write the approved plan as a `film-plan/1` file ([example](../assets/engines/kit/film-plan.example.json)): `fps` ([chosen for the film](frame-rate.md)) and `size` for the whole film, an optional `background` (#rrggbb, for padding), and `scenes`, each with `engine`, `duration` in seconds, optional `start` (seconds into the engine's own film), `params`, `fit` (`cover` crops to fill, the default; `contain` pads; left out, a wide bundled film in a tall frame follows its action) and `transition_in` (`{"type": "fade", "duration": 0.3}`, an ffmpeg crossfade; leave it out for a straight cut). An optional `audio` (`{"file": "mix.wav"}`, relative to the plan) is laid under the whole film.

Run `node kit/compose.mjs plan.json --out film.mp4` from `assets/engines` (Node, Playwright and ffmpeg; `npm ci` there first). It checks the plan and stops with plain sentences when something is wrong, renders each scene with its own engine at the engine's own size and frame rate (engines with `"clock": "film"` draw at the film's), retimes it to the film's frame rate (nearest engine frame), fits it to the film's size, joins the scenes and prints a report (per scene: engine frame rate and size, frames, flat frames, and `cadence` where the pictures do not match the film one to one). A crossfade overlaps two scenes, so the film is shorter than the sum of the scenes by its length. With a `look`, `layers`, `carriers`, `blur`, a `clip` or `image` scene or a seam such as `match`, the film goes through the finishing pass instead: one palette and lens over all engines, and `--sheet seams.png` shows every cut before the film is rendered ([one film from several engines](mixing-engines.md)). Choose engines whose format matches the film: pass `"width"` and `"height"` in the scene's `params` to an engine that lays itself out again (`menu.py pick` says so); `cover` crops a 16:9 engine heavily in a 9:16 film. Review the film like any other render before delivery. Make the sound for the finished film with [Earshot in FrameMotion](motion-toolkit-routing.md#earshot-in-framemotion) or `sound.py`, then pass it as `audio` or mix it in afterwards.
