# threejs-cinematic in FrameMotion

The three.js cinematic scenes skill by Michael Heina ([source](https://github.com/michaelheina/threejs-cinematic-skill-for-agents/tree/036ee2a878f27991a8a3116c3a365f62e2813811)), bundled in full in [`upstream/`](upstream/) at commit `036ee2a878f27991a8a3116c3a365f62e2813811` (Copyright (c) 2026 Michael Heina, MIT, [licence](upstream/LICENSE)). It turns a reference image into an outdoor scene or trailer that reads as filmed through a cine lens. Its reference production, the 64-second trailer *Last Autumn on Earth* (12 shots, three.js r187), ships as source in [`upstream/example/last-autumn-on-earth/`](upstream/example/last-autumn-on-earth/README.md). Live: https://www.michaelheina.com/lab/last-autumn-on-earth/

## When FrameMotion reads it

A three.js shot or film that must look filmed, not game-rendered, especially outdoors: a landscape with a hero structure, sky and clouds, golden hour, haze, weather, a vehicle or flock, a slow push-in or a trailer cut to music. Indoor photographic shots (a product on a table, window light) stay with the [photoreal blocks](../../engines/photoreal/README.md); the API basics stay with [threejs-skills](../threejs-skills/README.md).

Start with [the skill](upstream/skills/threejs-cinematic-scenes/SKILL.source.md) (agent rules, order of work, reading the reference, camera language, defaults cheat-sheet), then open only the page you need:

| Topic | Page |
| --- | --- |
| MSAA, AO, volumetrics, DOF, depth-aware motion blur, bloom, streaks, god rays, film pass, grade, grain | [post-chain](upstream/skills/threejs-cinematic-scenes/references/post-chain.md) |
| atmosphere, volumetric clouds, cloud decks, cirrus, storm, cloud shadows | [sky-clouds-atmosphere](upstream/skills/threejs-cinematic-scenes/references/sky-clouds-atmosphere.md) |
| terrain, baked light, strata, snow, scrub, trees, leaves | [terrain-vegetation](upstream/skills/threejs-cinematic-scenes/references/terrain-vegetation.md) |
| hero structure, weathering, rust, metal without glare | [hero-materials](upstream/skills/threejs-cinematic-scenes/references/hero-materials.md) |
| vehicles, characters, cloth, flames, dust, birds | [vehicles-life](upstream/skills/threejs-cinematic-scenes/references/vehicles-life.md) |
| shot table, end card, music clock, ambience | [trailer-music-sound](upstream/skills/threejs-cinematic-scenes/references/trailer-music-sound.md) |
| headless check frames, stepped sequences, flicker maps, A/B | [testing](upstream/skills/threejs-cinematic-scenes/references/testing.md) |
| image model as art director | [ai-reference-loop](upstream/skills/threejs-cinematic-scenes/references/ai-reference-loop.md) |
| frame-by-frame 4K render and encode | [offline-render](upstream/skills/threejs-cinematic-scenes/references/offline-render.md) |
| bug catalogue: symptom, cause, fix (read before delivery) | [lessons](upstream/skills/threejs-cinematic-scenes/references/lessons.md) |
| loader, controls, mobile, publishing a web page | [page-ui-delivery](upstream/skills/threejs-cinematic-scenes/references/page-ui-delivery.md) |

Lift modules from the example rather than starting from three.js defaults: `post.js` (the full post chain), `sky.js` (clouds), `glsl.js` and `core.js` (atmosphere, `patch()`, sun colour from transmittance), `terrain.js`, `flora.js`, `trailer.js` (shot table) and `tools/cams.mjs`, `seq.mjs`, `flick.mjs` (check frames, motion sequences, flicker maps).

## What FrameMotion changes

1. **FrameMotion leads.** Brief, concept, storyboard, motion contract, frame QA, sound and delivery stay FrameMotion's; this skill does the scene, look and camera. Its "reply in the user's language" and "show the final video before publishing" rules match FrameMotion's.
2. **Pinned packages, no CDN at render time.** Install exactly `three@0.187.0`, `@dgreenheck/ez-tree@1.1.0`, `webm-muxer@5.1.4`, `esbuild@0.28.2`, `sharp@0.34.5` (the example's `package.json` gives ranges; these are the versions FrameMotion tested), after the user's yes. The page's import map points to jsDelivr; for frames, serve `three` from `node_modules` as `tools/cams.mjs` does (it intercepts the CDN URL), so no request leaves the machine.
3. **Frames, not the live page.** The example already drives every value from trailer time `T` (`window.__seek`, `window.__step`), which matches the [engine contract](../../../references/engine-contract.md). Render video through `tools/cams.mjs` and `seq.mjs` frames or the WebCodecs route in [offline-render](upstream/skills/threejs-cinematic-scenes/references/offline-render.md), then encode and check with FrameMotion's export and QA.
4. **No music or sound from the example.** Its trailer music (ElevenLabs) and Pixabay effects are not bundled and are never reused. Sound follows FrameMotion: Earshot or `sound.py`, CC0 or the user's own audio.
5. **Versions.** The upstream "never overwrite a version" rule (`versions/vN/`) applies inside the user's project folder, next to FrameMotion's contract revisions.
6. **Credit.** A delivered piece that uses example code names the source in the project notes and keeps the MIT notice with copied code; the example's own credits (gokayfem/glsl-studies MIT, ez-tree MIT, Poly Haven CC0) travel with those modules.

## Verified in FrameMotion

See the 0.19.0 entry in the [changelog](../../../../../CHANGELOG.md): the bundled example was built from `src/` with the pinned packages and rendered headless (Chromium with SwiftShader) to check frames.
