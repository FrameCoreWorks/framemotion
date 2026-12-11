# Handover 2026-12-11b: precise lyric word times (FrameMotion 0.22.0)

## What changed
- `skills/framemotion/assets/motion-sync/lyric_timing.py`: `--align-model DIR` and `--min-score`; `refine()` aligns each placed line with `ctc_align.align`.
- `skills/framemotion/assets/motion-sync/ctc_align.py`: byte-identical copy of FrameCut 0.1.25's file (FrameCut owns it; adapted from WhisperX, BSD-2-Clause). Hash in `motion-sync/README.md`, checked by `tools/check.py`; AGENTS rule 10 names the copy.
- README section, NOTICE, tests in `tests/lyric_timing_test.py`.

## Why
Owner decision 2026-12-11 (card "Tak, adaptacja + test") after a review of WhisperX and librosa: adapt WhisperX's forced alignment, test it, ship it only if word times clearly improve. WhisperX itself is not used: its pyannote dependency has telemetry on by default.

## Evidence
- Synthetic songs with exact truth (scripts and numbers in the project files `framecut/ctc-test-2026-12-11/` and the 0.22.0 changelog entry); `lyric_timing.py` run end to end with faster-whisper 1.2.1 small, torch 2.8.0 CPU and both models in the Claude cloud sandbox.
- `python3 tools/check.py` in the same sandbox. Real singing, fresh-client behaviour, Codex and ChatGPT Work: `NOT_RUN`.

## Open
- Creative Studio pins FrameMotion 0.22.0 and FrameCut 0.1.25.
- A real song with hand-marked word times would confirm the synthetic result.
