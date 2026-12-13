# iart motion skills in FrameMotion

Four skill packs by iart.ai (MIT), bundled byte for byte in [`upstream/`](upstream/): [lower-thirds](upstream/lower-thirds-skills/skills/lower-thirds/SKILL.source.md), [talking-head-b-roll](upstream/b-roll-skills/skills/talking-head-b-roll/SKILL.source.md), [text-message-animation](upstream/text-message-video-skills/skills/text-message-animation/SKILL.source.md) and the YouTube pack ([audiogram](upstream/youtube-video-skills/skills/audiogram/SKILL.source.md), [youtube-intro-outro](upstream/youtube-video-skills/skills/youtube-intro-outro/SKILL.source.md)). Provenance and hashes: [UPSTREAM.md](UPSTREAM.md), [SHA256SUMS](SHA256SUMS). Owner decision 2026-12-13 ("wdrażaj, co najlepsze") after the source review of iart-ai/motion-skills.

## When FrameMotion uses it

| Request | Source to open | What it gives that FrameMotion's own recipes do not |
| --- | --- | --- |
| Lower thirds, name straps, corner bugs, stream overlays with a transparent background | lower-thirds | a page template and `render.mjs` with `--check` (fonts, real alpha in the file, empty first and last frame, title-safe, timing), WebM alpha or ProRes 4444, one file per card |
| B-roll graphics over a talking-head recording | talking-head-b-roll | a line-by-line plan (A speaker, B overlay, C full-frame cover), graphics drawn from the spoken words, checks that no overlay enters the face box, MP4 with the original sound plus the alpha layer on its own |
| A chat or text-message story video (iMessage, WhatsApp, SMS) | text-message-animation | a messages array as the script, typing indicator, read gaps, tapbacks, batch from a CSV |
| A podcast or audio clip as video (waveform, bars, captions) | audiogram | waveform rendering from the real audio and a title card |

The brief, concept, copy locks, motion contract, frame QA, sound and delivery stay FrameMotion's ([library rules](../README.md#rules-for-every-folder)). Open the method here for its steps and references.

## What FrameMotion changes (where this README and the upstream text differ, this README wins)

1. **Pins.** `npm i playwright-core` becomes `npm i playwright-core@1.56.1`, and `npx -y playwright` becomes `npx playwright@1.56.1` (`npx playwright@1.56.1 install chromium` once, as in [first setup](../../../references/first-setup.md)). Nothing here installs globally.
2. **No key, no account.** The b-roll transcript uses local whisper.cpp (`brew install whisper-cpp`, model from the command the script prints) or, better, FrameMotion's own word times: [`motion-sync/ctc_align.py`](../../motion-sync/README.md) on a plain transcript. Do not use the ElevenLabs route. Nothing here needs iart.ai or any API key.
3. **Fonts.** The templates link Google Fonts at render time. Use the bundled [fonts](../../fonts/README.md) (or the pinned `@fontsource` packages in `assets/engines`) so a render does not depend on the network, and list every face in `FONTS` as the upstream pages ask.
4. **Alpha handoff.** For FrameCut give ProRes 4444 in a `.mov`, never WebM ([engine contract](../../../references/engine-contract.md#from-frames-to-a-framecut-motion-request)). WebM alpha is for browsers and OBS only.
5. **Frame QA and sound.** The upstream checks do not replace FrameMotion's frame QA (`motion-quality`) or the sound pass; run them on the encoded file.
6. **Safe area.** Where a skill says title-safe 5 to 6%, a 9:16 piece still follows the project's vertical safe areas.
7. **Voice and likeness.** Nothing here clones a voice or a face. The talking-head pack of the same author is deliberately not bundled.
