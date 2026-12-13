# iart-motion-skills

Four packs from the iart-ai GitHub organisation, copied byte for byte into `upstream/<pack>/` at the commits below (owner decision 2026-12-13, after the review in the Claude project thread "Oceń repo iart.ai z motion skills"). Each upstream `SKILL.md` is stored as `SKILL.source.md` so that no host registers these copies as extra skills of the FrameMotion plugin (links inside the copies that say `SKILL.md` mean that file). `SHA256SUMS` lists every copied file.

| Pack | Upstream | Commit | Skills |
| --- | --- | --- | --- |
| lower-thirds-skills | https://github.com/iart-ai/lower-thirds-skills | 58d3623 (2026-11-11) | lower-thirds |
| b-roll-skills | https://github.com/iart-ai/b-roll-skills | bcd5674 (2026-11-11) | talking-head-b-roll |
| text-message-video-skills | https://github.com/iart-ai/text-message-video-skills | f19d6d8 (2026-12-08) | text-message-animation |
| youtube-video-skills | https://github.com/iart-ai/youtube-video-skills | 56115b5 (2026-12-08) | audiogram, youtube-intro-outro |

- Author: iart.ai. Licence: MIT (`upstream/<pack>/LICENSE`; keep it with any copy). Full commit hashes: `git -C <clone> rev-parse HEAD`; the short hashes above were read from shallow clones on 2026-12-13.
- Left out: `showcase.gif`, the example contact-sheet `.jpg` files and the `.claude-plugin/` manifests.
- Not copied on purpose: iart-ai/talking-head-skills (needs fal and ElevenLabs keys, clones a voice from a sample), the `iart-motion` local studio and the iart.ai MCP server (account, paid plans), and every pack whose topic FrameMotion already covers.
- Run status: no upstream script was run in the review or in this change (`NOT_RUN`). The scripts need Playwright with Chromium and ffmpeg.

## Attribution

When a delivered piece uses a template from these packs, keep the MIT notice with the copied code and credit "iart.ai, iart-ai/<pack>" in the project notes.
