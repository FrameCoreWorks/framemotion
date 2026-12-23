# Collage engine

Paper-collage explainers, one complete workflow from a link, a topic, a script or a song to a finished MP4: cut-out engravings and photos with white or red sticker edges, words cut out of magazines letter by letter, crumpled and torn paper, flat paper shapes, newspaper scraps, maps, label tags and marker doodles, every piece landing on the word that names it. FrameMotion's own engine is built on [prakhar2603/collage-skill](https://github.com/prakhar2603/collage-skill/tree/b818d3d9ac9c481ea5005a791520a801c5aa85cd) (commit `b818d3d`, MIT, Copyright (c) 2026 Prakhar Mehta), bundled unchanged in `upstream/` (its skill text as `upstream/SKILL.source.md`, the full recipe this README follows) and rendered by FrameMotion's engine kit, offline.

```bash
node kit/render-engine.mjs --engine collage --frames 0,150,300,420 --out frames
node kit/render-engine.mjs --engine collage --params '{"folder":"/abs/path/collage-my-topic"}' --frames all --once --out film
```

Two looks, picked before anything else (ask once when it is not clear: "Vertical with a voice or song, or a 16:9 film without one?"):

| Look | Format | When |
| --- | --- | --- |
| **Engraving reel** | 1080x1920, timed to a voice or a song | a reel, a short, a script or voiceover, a lyric video, engravings or ransom letters; example `upstream/examples/sunset/build.mjs` |
| **Vox-style film** | 1920x1080, 12 to 20 s, no voice | a bare topic; black-and-white photo cutouts with red borders, torn paper, maps, tags, an eye dive; example `upstream/examples/dabbawalas/build.mjs`; render with `"width":1920,"height":1080` |

## The demo film

| Film | What happens | Settings |
| --- | --- | --- |
| `time-zones` (default, 14.3 s, 9:16) | "Why noon moves": a pocket watch drops onto a red paper sun, NOON lands in ransom letters, a navy strip brings MIDNIGHT; a blue sheet slides up, a globe turns 15° while a dotted route draws round it, "15°" and EVERY HOUR land; a warm sheet, the globe and the watch side by side, NEW NOON, a 1.3 s hold | `layers_off` |

The demo has no voice: its word times (`films/time-zones/transcript.json`) are written at a natural speaking pace. Its colour shapes go through the `torn` filter in `build.mjs` (a rough edge with the white core of the paper, fibres, a shadow): copy it into your own film, and give it to shapes and strips only, not to thin grids and doodles. Its two pieces are CC0 photographs from The Met (`films/time-zones/CREDITS.txt`). Checked 2026-11-30 in the Claude cloud sandbox: 1080x1920, every frame the same when drawn twice and in any order, frames every 0.5 s looked at, no outside requests, about 2.8 s a frame in software rendering.

## The workflow

Work in a new project folder, `collage-<topic>/`, laid out as upstream's skill says (`src/` originals, `cut/` raw cutouts, `assets/img/` what the film uses, `assets/sfx/`, `build.mjs`, the two kit files copied beside it, `FACTS.md`, `STORYBOARD.md`, `CREDITS.txt`, `renders/`). Follow FrameMotion's [layered work](../../references/layered-work.md): each layer below is checked on frames before the next, and a fix goes back to its own layer.

1. **Story and facts.** The source can be anything the user gives:
   - a link to any page (Wikipedia, a history portal, a museum, a news story): read it with the web tool; for Wikipedia, upstream's no-key API call in `SKILL.source.md` step 1 returns the plain text;
   - a topic: find a reliable page first;
   - the user's own script, a fictional story or a song's lyrics: use the words as given.
   For facts, pick 5 to 7 concrete, checkable ones and write them with their source into `FACTS.md`; never invent a number, quote or date, and leave out disputed claims. Fiction and lyrics need no facts file. Then the script (an engraving reel: 45 to 60 words, one idea per sentence; pick 4 to 6 words to cut out in ransom letters, one per scene).
2. **Plan and blocking (layer 1).** `STORYBOARD.md`: 4 or 5 scenes of about 3.5 s (upstream's scene palette: collage opener, map, eye dive, object and callouts, back in time; for a reel, one scene per sentence or two, each a new sheet with its own paper colour, so the story has a colour arc). Show the user the facts and the scenes, then carry on unless they asked to approve the plan. A length that does not fit the script: propose a longer one before building.
3. **Word times.** A voice: the user's recording, or a free local voice (`npx -y hyperframes@0.8.33 tts`, upstream step 2); then `npx -y hyperframes@0.8.33 transcribe voice.wav` writes `transcript.json` (`[{text, start, end}]`). A song (a **lyric video**): FrameMotion's [lyric timing](../motion-sync/README.md#lyric-timing) gives each lyric word its sung time with the user's lyrics as the truth; flatten its words into the same file:
   `python3 -c "import json,sys; d=json.load(open(sys.argv[1])); json.dump([{'text':w['text'],'start':w['start'],'end':w['end']} for l in d['lines'] for w in l['words']], open('transcript.json','w'))" song.timing.json`.
   In a lyric video, one or two words of each line are cut out in ransom letters on the sung word, and the pieces follow the song's images; check the lines `needs_check` lists by ear. The user supplies the track and confirms the right to use it.
4. **Pieces.** 6 to 9 for a reel, about 8 for a Vox-style film (subjects to cut out, a map or texture for the ground, an archive photo, a portrait for the eye dive). Any of these sources, each piece with its line in `CREDITS.txt`:
   - **Wikimedia Commons**: `node upstream/tools/photos.mjs search "<thing> engraving" --limit 15`, then `get` (it downloads only reusable licences and writes the credit line). Engravings, woodcuts, botanical plates and museum objects suit the look.
   - **Other free portals** (museum open-access collections and other public-domain or CC0 sources) through the Open Assets companion when it is installed; take only pieces whose licence allows reuse and keep its credit line.
   - **The user's own photos and drawings.**
   - **Generated pieces** for a fictional or impossible story: images from an image generator, prompted for a single object or figure on a plain white or flat background in the film's look (vintage engraving, hand-coloured print, halftone photo), so they cut out cleanly. Generators cost money: name the generator and its price and wait for the user's yes before any paid call. With Creative Studio, its Image Prompt skill writes the prompts (Creative Studio: `skills/image-prompt-architect/SKILL.md`).
   Never use a picture from a site whose licence does not allow it, and say so when a topic has no free pictures. Look at a contact sheet before using anything: `sh upstream/tools/sheet.sh src sheet-src.jpg`.
5. **Cut out.** macOS: `swiftc -O upstream/tools/lift.swift -o lift`, then `./lift src/x.jpg cut/x.png` (the Mac's own "lift subject"). Prints and generated pieces on white or a flat background, anywhere: `node upstream/tools/cutout.mjs src/x.jpg cut/x.png --tol 30` (ffmpeg only). People on Linux or Windows: `npx -y hyperframes@0.8.33 remove-background`. Check every cutout on red (`sh upstream/tools/sheet.sh cut sheet-cut.jpg red`); `lift` says "ok" even for part of a subject. Resize what you keep into `assets/img/`.
6. **Maps.** `node upstream/tools/map.mjs` draws flat yellow land on blue sea from Natural Earth data and prints the pins' pixel positions (upstream's map recipe in `SKILL.source.md`). Install its three packages once in a copy of `upstream/tools` with `npm ci --ignore-scripts` (exact versions from upstream's lockfile; d3-geo, topojson-client and world-atlas are ISC). No country borders unless the user asks and the result is checked for where it will be posted.
7. **Build (layers 2 to 5).** Copy `upstream/examples/sunset/build.mjs` (reel) or `upstream/examples/dabbawalas/build.mjs` (Vox-style) and the two kit files into the project, fix the imports to `./`, read the whole example, then rewrite the scenes. Typography: the ransom words and tags (one short line each, nothing wraps). Base motion: entrances timed with `T("word", n)`, something new at least every 0.4 s, nothing still longer than 0.6 s except the final hold (1 to 1.5 s). Depth: sheets sliding over sheets, a slow push-in per sheet, never a zoom out mid-shot. Colour: one paper colour per scene. Upstream's rules for a correct timeline hold (one paused GSAP timeline as `window.__timelines["main"]`, no `Math.random()` or `Date`, `fromTo` start states, absolute values, an id for every piece). Give each layer a switch, as `films/time-zones/build.mjs` does with `layers_off` read from `FRAMEMOTION_PARAMS`.
8. **Safe area.** 9:16: words and heroes inside x 60 to 1020 and y 230 to 1450 (inside FrameMotion's top 10 % and bottom 20 %); 16:9: keep 5 % from each edge.
9. **Frames (QC).** Render frames every 0.5 s through FrameMotion (`--frames` every 15th frame at 30 fps, `--out`) and look at them as a contact sheet: nothing cropped, nothing unreadable or covered, every tag on screen at least 1 s, no empty half of the frame. Render the full film only when the user asks for it.
10. **Render and sound (layer 6).** The builder makes the page work offline (GSAP and the kit's fonts from the engines folder) and renders it frame-exact. For the MP4, a one-scene `film-plan/1` (`{"schema":"film-plan/1","fps":30,"size":{"width":1080,"height":1920},"scenes":[{"engine":"collage","duration":<seconds>,"params":{"folder":"<project>"}}]}`) and `node kit/compose.mjs plan.json --out renders/video.mp4`. Sound: `sh upstream/tools/sfx.sh assets/sfx` synthesises the paper sounds with ffmpeg (no downloads), and from the project folder `node <path>/upstream/tools/mix.mjs renders/video.mp4 renders/<topic>.mp4 <seconds> [music.mp3] [--voice voice.wav]` adds the cues from `sfx.json` (and the voice or song) at -14 LUFS. For a lyric video the song goes in as the music argument at full level, or as `--voice`.
11. **Hand over.** Tidy `CREDITS.txt` (only the pieces used; the map line `map | Natural Earth via world-atlas | Public domain | naturalearthdata.com` when a map is used), then tell the user where the MP4 is, the facts and their source, the credits to paste into the caption, and that the project opens in HyperFrames Studio for timeline edits (`npx -y hyperframes@0.8.33 preview .`).

## Not bundled

`kit/eye.jpg` (the eye-dive close-up, CC BY-SA 3.0) and the examples' photos and sound files are left out: FrameMotion bundles only material under its closed licence list, and its sounds are made on demand by `sfx.sh`. For an eye dive, take a close-up eye photo with a reusable licence through `photos.mjs` (upstream uses "File:Iris of the Human Eye.jpg") and measure its pupil centre and radius for `EYE`. The examples' `CREDITS.txt` files are kept so their builds can be followed; their photos come back with `photos.mjs get`.

## Honest limits

- Pictures must carry a licence that allows reuse; a topic without free pictures gets a neighbouring topic or generated pieces (with the user's yes for a paid generator).
- Real people: respectfully, and never words put in their mouths. Generated pieces never imitate a real person's likeness or an official document.
- Maps are borderless by default; never draw a border from memory.
- Music is not included; the user brings the track.
- The HyperFrames commands (`tts`, `transcribe`, `remove-background`, `preview`) are upstream's pinned version and were not run here (`NOT_RUN`); `lift` needs macOS.
