# Blind critic and verifier

Whoever builds does not grade. [`critic.py`](critic.py) prepares what a separate reviewer sees and records what it decided, for the quality loop of the [reel workflow](../../references/reel-workflow.md#blind-critic-and-verifier). Python 3 standard library plus `ffmpeg` and `ffprobe`; no network, nothing installed.

```sh
python3 critic.py packet stage.mp4 --brief brief.md --out critic/stage-4-round-1
python3 critic.py packet fixed.mp4 --brief brief.md --out critic/stage-4-verify-1 --findings critic.json
python3 critic.py record --stage 4 --critic critic.json --verifier verifier.json --log critic/critic-log.jsonl
```

## Packet

- Cuts its own frames from the rendered file: every 0.5 s (`--every`), the last frame, and the frame before and at every detected cut (ffmpeg scene score above 0.3). Frames are named by number and time.
- Draws the safe zones on contact sheets of 20 frames: red where no text may sit, yellow (the outer part of red) where nothing important may sit. 9:16 defaults: text out of the top 14 % and the bottom 35 % and 90 px from the sides at 1080 px width; other elements out of the top 10 % and the bottom 20 %. Other formats: 10 % title-safe and 5 % action-safe. `--text-zone TOP,BOTTOM` (percent) takes a plan's own values for the job.
- States the smallest readable text: letters at least 1/48 of the frame height, the threshold of [motion-review](../motion-review/README.md)'s `small-text` check.
- Copies only the brief. Writes `CRITIC.md` (the critic's instructions and answer format) or, with `--findings`, `VERIFY.md` (the critic's points for a verifier), and `critic-packet.json` (video hash, size, frames, zones, missed times). Refuses a folder that is not empty.

## Answers

- `critic.json`: `{"score": 1-10, "findings": [{"id", "time", "severity": "error"|"warning", "what"}]}`. A score below 8 needs findings.
- `verifier.json`: `{"score": 1-10, "verdicts": [{"id", "verdict": "fixed"|"partial"|"still_there", "note"}]}`, one verdict per finding.

## Record

`record` checks both answers, counts the rounds of the stage in the log and appends one line to `critic-log.jsonl` and one row to `critic-log.md`. Outcome `pass` (every point fixed and a score of 8 or more; exit 0), `fix_again` (exit 1), `show_with_weak_spots` after the second round (exit 1). A missing or unknown verdict, an invalid answer or a third round of the same stage exits 2 and logs nothing.

Tests: `tests/motion_critic_test.py`.
