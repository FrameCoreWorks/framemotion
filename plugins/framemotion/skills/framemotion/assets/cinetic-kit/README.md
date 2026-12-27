# cinetic kit: device book, HyperFrames motion kit and the cinetic 2 Remotion kit

Version 1 material from [Leonxlnx/cinetic](https://github.com/Leonxlnx/cinetic) at commit `f4bbfc844877891fe92279d47b7874fb44d485ae`, MIT, Copyright (c) 2026 Leonxlnx ([LICENSE](LICENSE)). Everything in `upstream/` is an unchanged copy. It is merged into FrameMotion's launch films, not a new engine: the launch and kaventro engines stay the films you render, and this kit gives them a device book, copy rules and a timing kit for the HyperFrames path.

| Use | Files |
| --- | --- |
| **Device book**: 466 named devices (openings, type arrivals and exits, swaps, camera moves, cuts, data, product moments, end cards), each with its build, timing, use and avoid notes | [`upstream/references/technique-library.md`](upstream/references/technique-library.md) (the index) and the 27 files in `upstream/references/library/` |
| **Copy before picture** for launch and update films | [`upstream/references/copy-and-type.md`](upstream/references/copy-and-type.md) section 1, [`upstream/references/update-films.md`](upstream/references/update-films.md); FrameMotion's own check is [`../launch-copy/copy_check.py`](../launch-copy/README.md) |
| **Timing**: beat grid, pace, easing tokens and springs | [`upstream/references/timing-grid.md`](upstream/references/timing-grid.md), [`upstream/references/motion-tokens.md`](upstream/references/motion-tokens.md) |
| **HyperFrames path**: one paused timeline on a beat grid, pure functions of time | [`upstream/hyperframes-starter/`](upstream/hyperframes-starter/) (`motion.js`, `timeline.js`, `music.js`, `index.html`) and [`upstream/references/hyperframes-engine.md`](upstream/references/hyperframes-engine.md) |

## How FrameMotion uses it

- **Launch and update scripts** use `copy_check.py` before choosing a style. The check is for the announcement copy only. Keep interface labels and wordmarks as supplied in `launch-*` and `kaventro-*` too. Pick one device per line from the book (the "Build" lines name upstream Remotion components such as `fx/Words`; read them as a description of the motion and build it in the chosen engine's own code). The devices' timing numbers are at 60 fps.
- **HyperFrames compositions** (FrameMotion's HyperFrames route): copy `upstream/hyperframes-starter/` into the project and take the timing kit from `motion.js` (pure functions, usable on its own). The starter page does not run by itself: its `index.html` needs GSAP at `vendor/gsap.min.js` and the Inter display font in `fonts/`, and neither is bundled here (GSAP has its own licence, not MIT, Apache or BSD). Add both in the user's HyperFrames project (its own GSAP and a font from FrameMotion's `fonts/` or `@fontsource`), with the user's consent and pinned versions, before the first preview. The upstream `package.json` and its `setup.mjs` postinstall are not bundled; the references' `npx hyperframes` commands are the user's own HyperFrames tool, run only with their consent and a pinned version.
- Links in the copied references that point to other upstream files (scripts, Remotion sources, other references) lead outside this kit; those files are left out.

## Left out

The Remotion starter, kit and seven templates (Remotion needs a paid company licence for teams over three people), the 23 Remotion type presets, `logos.mjs` and its logo lists (third-party brand marks), the music search and download, the audio pipeline, all other scripts (FrameMotion has its own checks: motion review, motion activity, the visible-text audit, sound), `techniques.json` (the book above is generated from it), docs, evaluations and the upstream `SKILL.md` (FrameMotion keeps one skill).

## cinetic 2 (Remotion kit, `v2/`)

Upstream rewrote cinetic as version 2.0.0 (commit `95252313ff821e8c450455e13bdf013acb557369`, MIT, Copyright (c) 2026 Leonxlnx, [LICENSE](v2/LICENSE.txt)) around Remotion; its HyperFrames starter and the device book above are gone upstream, so they stay here at their old pin. `v2/` is an unchanged copy of the new skill folder, without the files listed below (hashes in `integrations/cinetic-2/source-manifest.json`).

| Use | Files |
| --- | --- |
| **Director's method**: nine rules for a launch film (a story, pace, one world, joins that carry the subject, smooth motion that never stands still, type as an event, the real product, one thing at a time, designed sound) | [`v2/method.md`](v2/method.md) (upstream's `SKILL.md`), [`v2/references/film-grammar.md`](v2/references/film-grammar.md), [`v2/references/taste.md`](v2/references/taste.md), [`v2/references/type.md`](v2/references/type.md), [`v2/references/worlds.md`](v2/references/worlds.md) |
| **Smooth motion**: exponential and log-space curves, tails of 12 to 20 frames, no dead stop or dead hold | [`v2/references/motion/`](v2/references/motion/) and [`v2/references/kit.md`](v2/references/kit.md) |
| **Motion library**: 192 finished pieces picked by job (type, turns, camera, UI, grounds, objects, designs, fx) | [`v2/references/library.md`](v2/references/library.md) and the `library-*.md` files; the code is in `v2/kit/src/kit/library/` |
| **Remotion kit and films**: a project with the kit, four worked films (`forge`, `fieldnote`, `lumen`, `inkwell`), the library reels and a starter | [`v2/kit/`](v2/kit/) |

How FrameMotion uses it:

- **Any route:** read the method and the smooth-motion rules before blocking a launch film; they apply to HyperFrames and the launch engines too (one move a beat, landings with a tail, no hold that stands fully still for more than 15 frames).
- **Remotion route** (FrameMotion's [Remotion route](../../remotion/REMOTION.md)): copy `v2/kit/` into the user's project, then `npm ci --ignore-scripts` (exact versions, Remotion 4.0.545; Remotion's own licence asks companies over three people for a paid licence) and render with `npx remotion still` or `render` and `--browser-executable` when Remotion cannot download its own browser. Checked in the cloud 2026-12-11: `npm ci` and `tsc --noEmit` pass and the `lumen` film renders; `forge`, `inkwell`, `brief` and the hosts and UI library reels show other companies' real logos from `public/logos`, which is not bundled, so they stop on a missing file until the film uses the user's own marks or an inspired stand-in.
- `v2/kit/scripts/frames.mjs` (contact sheets, previews, the final render and its motion `check`) and `new-film.mjs` run local tools only; FrameMotion's own motion review, activity check and film gate still decide.

Left out of `v2/`: `kit/public/logos/`, `kit/scripts/logos.mjs` and `logo-brands.json` (other companies' brand marks; FrameMotion makes inspired versions, never a real logo 1:1), `kit/scripts/sfx.mjs`, `assets.mjs`, `sfx-catalogue.json`, `music-shortlist.json` and `footage-recipes.json` (they download third-party sounds, music and footage; FrameMotion designs its own sound and Open Assets fetches licensed media), and upstream's docs, evaluations and plugin manifest.
