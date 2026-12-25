# Blind critic and verifier

Solo passes are self-checks. Helpers require explicit team choice and crew cost approval. [`critic.py`](critic.py) prepares briefed craft checks for the quality loop of the [reel workflow](../../references/reel-workflow.md#blind-critic-and-verifier). Python 3 standard library plus `ffmpeg` and `ffprobe`; no network, nothing installed.

```sh
python3 critic.py packet stage.mp4 --brief brief.md --out review
python3 critic.py packet fixed.mp4 --brief brief.md --out verify --findings review/critic.json --same-timing
python3 critic.py record --stage 4 --video fixed.mp4 --critic review/critic.json --verifier verify/verifier.json --log critic/critic-log.jsonl
```

## Packet

- Cuts its own frames from the rendered file: every 0.5 s (`--every`), the last frame, and the frame before and at every detected cut (ffmpeg scene score above 0.3). Frames are named by number and time.
- Draws the safe zones on contact sheets of 20 frames: red where no text may sit, yellow (the outer part of red) where nothing important may sit. 9:16 defaults: text out of the top 14 % and the bottom 35 % and 90 px from the sides at 1080 px width; other elements out of the top 10 % and the bottom 20 %. Other formats: 10 % title-safe and 5 % action-safe. `--text-zone TOP,BOTTOM` (percent) takes a plan's own values for the job.
- States the smallest readable text: letters at least 1/48 of the frame height, the threshold of [motion-review](../motion-review/README.md)'s `small-text` check.
- Copies only the brief. Writes `CRITIC.md` (the critic's instructions and answer format) or, with `--findings`, `VERIFY.md` (the critic's points for a verifier), and `critic-packet.json` (video hash, size, frames, zones, missed times). Refuses a folder that is not empty.

Use fresh folders per round. For a recut replace `--same-timing` with one `--at F1=3.48` per finding, in seconds from the first picture. Map the event on the new timeline or leave it open. Open the closest decoded frame and available neighbours named in `VERIFY.md`. These samples cannot establish motion or sound.

## Answers

Write each answer beside its packet. Copy the `packet` code from the prompt. With no findings omit `--verifier` and pass the reviewed original as `--video`. Older logs still count toward the round limit. An old answer without packet evidence needs a new check.

- `critic.json`: `{"packet": "...", "score": 1-10, "findings": [{"id", "time", "severity": "error"|"warning", "what"}]}`. A score below 8 needs findings.
- `verifier.json`: `{"packet": "...", "score": 1-10, "verdicts": [{"id", "verdict": "fixed"|"partial"|"still_there"|"unverified", "note": "observed detail"}]}`, one verdict per finding.

## Record

`record` checks both answers, counts the rounds of the stage in the log and appends one line to `critic-log.jsonl` and one row to `critic-log.md`. Outcome `pass` (every point fixed and a score of 8 or more; exit 0), `fix_again` (exit 1), `show_with_weak_spots` after the second round (exit 1). A missing or unknown verdict, an invalid answer or a third round of the same stage exits 2 and logs nothing.

Tests: `tests/motion_critic_test.py`.
