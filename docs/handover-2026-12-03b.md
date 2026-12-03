# Handover 2026-12-03 (b): lyric-sync engine (FrameMotion 0.13.0)

Owner decision 2026-12-03, card "Tak, zaadaptuj do FM" on the review of eight repositories (project file `framemotion/ocena-8-repo-opus-2026-12-03.md`): adapt mexicat/pdoom-video (MIT, `fa164b74fd0b26a99375715b619c55b4a0fb3d05`) as a FrameMotion engine.

## What was built

- `skills/framemotion/assets/lyric-sync-engine/`: README (workflow from song to MP4, looks, layers, timing rules, limits), `page/` (index.html; film.mjs FrameCore's own; stroke.mjs, lyrics.mjs, post.mjs, util.mjs adapted with MIT headers), `fonts/stroke/` (five EMS fonts, OFL), `demo/timing.json` (own four-line lyric, 120 BPM, one Polish line).
- Builder `lyricsync` in `assets/engines/kit/builders.mjs`, registry entry `lyric-sync` (`experimental`).
- Input is the JSON of `motion-sync/lyric_timing.py --out`; no new analysis tool was added.

## Decisions taken in the thread

- Hershey fonts left out: their "use restriction" licence is not on AGENTS.md rule 6's closed list. EMS fonts (OFL) kept.
- The upstream's analysis (Demucs, MMS_FA, mlx-whisper) not taken: weights with research or non-commercial terms and Apple-only tools. A note for FrameCut on singing alignment (CTC plus Whisper) is in the project files, `framecut/2026-12-03-dopasowanie-spiewu-ctc-whisper.md`; nothing was implemented in FrameCut.
- `SKILL.md` got only a pointer in the routing table (budget 52,000 bytes).

## Open

- A real song end to end (`lyric_timing.py` then this engine, sound muxed): `NOT_RUN`; then status `ready`.
- Possible next looks: per-word scale on the downbeat, a scrolling line history. Only on the owner's request.

## Checks

- `node --test tests/lyric-sync-engine.test.mjs` 7/7; `python3 tools/check.py` in the Claude cloud sandbox; CI on the pull request.
- Codex and ChatGPT Work: `NOT_TESTED (by policy)`. Claude apps: `NOT_RUN`.
