# Handover 2026-12-13 (b): style finder (FrameMotion 0.25.0)

## What changed
- `skills/framemotion/assets/style-finder/`: `style_finder.py` (find, frame, still, clip, films, film, doctor, fetch, extract), `cpp-styles.json` (index of the 630 cpp-3d-styles studies and 13 Night Shift films: descriptions, poster frames, SHA-256 and sizes only), README.
- `tools/build_style_index.py` (repository only, outside the archive) rebuilds the index from a checkout at the pin `839fc738a85513fc7bd14fb36076029e3d6ac89f`; pass `--clip-sizes` with "<id> <bytes>" lines from HEAD requests to the viewer's `/clips/<id>.mp4`.
- `references/engine-routing.md`: section "Style finder: one sentence, three directions". `SKILL.md` unchanged (51,988 of 52,000 bytes).
- `integrations/sources.json` entry `cpp-3d-styles` (data, adapted, P20; `tests/sources_test.py` PACKS now reach P20), NOTICE, `integrations/cpp-3d-styles/LICENSE`.
- Tests: `tests/style_finder_test.py` (offline; network calls are patched).

## Why
Owner decision 2026-12-13 (option A): describe the effect in one sentence, get three directions with a control frame, render only after the pick. Owner additions the same day: heavy renders (compiling, the full clip) run on the user's own computer, never as a cloud workaround; the index also lists the finished films so a user can watch one instead of building it.

## Facts found
- Every style film is served one by one at `https://cpp-3d-styles.petergostev.chatgpt.site/clips/<id>.mp4` (630 of 630 answered HEAD, 4.0 GB in total, 0.4 to 27 MB each). The SHA-256 in each upstream recipe matches the served file (checked for styles 503 and 616), so the recipe hash is the pin.
- Night Shift MP4s are release assets of `night-shift-v1.0.0` (27 to 201 MB). Twelve Steps from the Sea has no published MP4 (build only). Parkour is left out (Apple material).
- GitHub's API and release pages for this repository are blocked in the Claude cloud sandbox; release downloads and raw files work.
- The sparse checkout of `skills/code-to-video-cpp` is about 55 MB of files, about 90 MB on disk.

## Evidence
- `python3 tools/check.py` PASS (full, 8.5 min, 11 browser suites skipped as before; archive 4,938 files, 76.9 MB). Sandbox runs listed in CHANGELOG 0.25.0.
- `NOT_RUN`: full `run.sh` of an adapted style, macOS and Windows, Night Shift downloads. Codex and ChatGPT Work untested there by policy.

## Open
- Creative Studio pins FrameMotion 0.24.0; it moves to 0.25.0 in a separate Studio release (no routing change needed there).
- Archive size: 4,938 of 5,000 files after this change.
