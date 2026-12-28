# Motion quality helpers

These original, dependency-free adapter functions extend the existing frame contract. They neither install packages nor implement a second renderer. Copy into the authorized project before using them. Run score logic with Node; browser/render integrations need the actual installed runtime.

`python3 inspect-encode.py existing-local-video.mp4 new-review-directory` uses existing FFmpeg/ffprobe to read decoded metadata, sample up to 30 frames including endpoints, and write a contact sheet plus hash-linked evidence. It refuses an existing destination and accepts no remote input. This is an inspection helper, not a downloader or renderer. Supplement uniform samples with the score's boundary/hold frames and full playback. Its report deliberately leaves visual, temporal and listening results `not_run` for the reviewer. Two optional checks are recorded in `evidence.json` and exit 1 when they fail: `--audio required` (an audio stream whose peak is above -80 dB, measured with ffmpeg `volumedetect`) or `--audio silent` (nothing audible), and `--cover-time SECONDS` (that exact frame saved as `cover.png`; a time outside the film is refused before anything is written). They prove presence and position, not that the sound or cover is right.

- `validateScore(score)`: rational FPS, scene coverage, readable holds and finite sound-cue intervals.
- `secondsAtFrame(frame,score)`: master time conversion.
- `reviewFrames(score)`: first/last, uniform samples, neighboring boundary frames, readable holds, cue contacts and the start, middle and end of each caption. Sampling does not certify the entire film.
- `cueTimes(score)`: sound-event seconds from the same master frames.
- `renderPaperFrame(mount,frame,score)`: stop Paper playback, set its time in milliseconds. Await actual renderer completion separately.
- `renderToneCues(Tone,score)`: synthesize sine accents into an offline stereo buffer using injected Tone. Cue duration includes the release tail. No Transport, network, provider or autoplay.

Example score is synthetic and not approved client content. Overlap layer/blend ownership remains in the storyboard. A structurally valid score does not prove design quality or audible sync.

## Film gate

[`film_gate.py`](film_gate.py) holds the checks of a film's own clock (standard library plus an installed ffmpeg; it installs nothing). The working method behind it (a whole-film workprint early, kept as the baseline; the delivered file checked by measurement and by eye) is adapted in our own words from make-the-film by James Dimachkie (Apache-2.0); see [the reel workflow](../../references/reel-workflow.md).

```sh
python3 film_gate.py workprint stills/ --audio music.mp3 --out workprint.mp4 [--size 540x960] [--fps 30]
python3 film_gate.py compare workprint.mp4 preview.mp4 --out sheet.png [--times 0,1.5,3]
python3 film_gate.py siblings new-frames/ older.mp4 other.mp4 --out siblings.png [--columns 8] [--height 240]
python3 film_gate.py deliver film.mp4 --duration 15 --size 1080x1920 --fps 30 \
  [--source-audio master.wav] [--no-audio] [--json report.json]
python3 film_gate.py sound film.mp4 --scenes hook=0-1.5,turn=1.5-6,end=6-9 \
  [--waveform wave.png] [--json sound.json]
```

- **`workprint`** cuts stills over the accepted music on one clock. A still's file name starts with its time in seconds (`003.50-hook.png`); it holds until the next still, on whole frames, and the film is exactly as long as the music (or `--duration`). Stills are letterboxed into the frame, never stretched. It refuses to overwrite a file: the workprint stays as it was.
- **`compare`** decodes the same moments from two passes (left before, right after) into one sheet, every 2 s or at `--times`, to tell whether a pass helped.
- **`siblings`** puts a new film, or its folder of key frames before anything is animated, above earlier ones in grey, one row each. Keep one filename pattern per board. Times and frame numbers sort numerically, including `frame-9.png` before `frame-10.png`. A short row keeps the first and last poses. Movie samples are at the middle of each interval. Compare the hero, framing and order of events. Two of three the same means another direction ([not the same film again](../../references/not-the-same-film.md)). It shows and asks; it does not judge.
- **`deliver`** measures the delivered file itself and exits 1 when a check fails: it decodes from first frame to last without errors (`-xerror`), its length matches `--duration` to one frame, size and frame rate match, sound is present (or absent with `--no-audio`), sound and picture start and end together (tolerance one frame, at least 50 ms, `--av-tol`), integrated loudness is -14 ± 1 LUFS (`--lufs`, `--lufs-tol`) and the true peak after encoding is at or below -1 dBTP (`--true-peak-max`). `--source-audio` reports how far the encoding raised the true peak over the WAV it came from (a warning above 0.5 dB). The report always lists what it did not check: how the sound feels (measured, not heard) and the picture by eye, which comes from frames decoded from the same file (`critic.py packet`).

- **`sound`** measures each scene's sound on its own (ranges in seconds, optionally named; the whole film when `--scenes` is left out): integrated loudness, true peak, sample-peak clipping (at or above -0.1 dBFS, exit 1), silent stretches longer than 0.3 s below -50 dB, and a warning when loudness changes by 8 LU or more between neighbouring scenes. A film-wide number hides a scene that is too quiet or one hit that clips; this finds them before the mix is called done. `--waveform` draws the whole track as one picture. The idea of a per-scene sound report comes from fframes by Dmitriy Kovalenko (MIT); no fframes code is used.

`tests/film_gate_test.py` covers a clean film, wrong length, size and rate, one frame of tolerance, short and late sound, a hot mix, a silent track, a truncated file, a planned silent film, stills landing on their times, the workprint's length and alignment, the refusal to overwrite, the side-by-side sheet, and per-scene sound (numbers per scene, a silent scene, clipping, a loudness jump, the waveform, a film without sound, bad ranges).

## Motion activity

[`motion_activity.py`](motion_activity.py) samples a rendered video at 6 frames per second and reports the share of still time and the longest still stretch outside declared holds. It fails (REVISE, exit code 1) above 40 % undeclared still time or with an undeclared still longer than 2.5 s. It also reads every frame: more than 3 frames in a row of one flat field (an empty frame) fail, and so does a picture that stands still for more than 2.5 s at the end without a declared hold (FrameMotion's end card holds 1.5 to 2.5 s; under 0.6 s is a note: the film ends mid-motion). These two adapt motionmaxxing's gates G2 and G3 ([review references](../motionmaxxing-qa/README.md)). The ending has to stay close to both the next frame and the last picture. This catches a stroke that grows little by little. A very small or faint movement can still count as a hold. `--hold START-END` declares an intended still such as the end card, `--json` prints the report, with the video's `video_sha256` so `acceptance.py --motion-activity` can bind it to the delivered file. It also lists `quiet_stretches`, 1.5 s or longer with less than 3 % of the picture changing, as a note and never as a failure: give each a reason or shorten it. It measures pixels, not meaning: a slow drift counts as motion. Needs Python 3.8+, numpy and ffmpeg.

```sh
python3 motion_activity.py film.mp4 --hold 27-30
```

On 2026-10-12 it returned REVISE for the 6-second film reviewed on 2026-10-11 (83 % still, a 4.7 s still), PASS for a reference client reel (20 % still) and PASS for a HyperFrames example render (35 % still); `tests/motion_activity_test.py` covers moving, still and mixed videos and declared holds.

[`flash_check.py`](flash_check.py) screens a rendered video for photosensitivity risk. It samples at 30 frames per second (`--fps` 24 to 30; the 6 fps of the activity check is too slow for flicker), converts each frame to relative luminance and counts flashes: pairs of opposing changes of at least 0.10 whose darker side is below 0.80, over at least a quarter of the frame. More than 3 flashes in any one-second window fails (REVISE, exit code 1) and the report names that second; `--json` adds `video_sha256`. It is screening, not WCAG, Harding or broadcast conformance: it does not judge saturated red flashes or patterns. Run it on any render with beat-driven brightness, strobes or flash cuts. `tests/flash_check_test.py` covers fast and slow flicker, a fade, a small area and bright-only flicker.

```sh
python3 flash_check.py film.mp4 --json
```

## Lone frame check

[`lone_frame.py`](lone_frame.py) finds a single broken frame: one unlike both of its neighbours while those two agree with each other (a shadow missing for one frame, a half-written file, an object back at its start). It reads every frame at the film's own rate, or a folder of rendered frames, which is best checked before encoding. It exits 1 when it finds one; `--allow 3.2` names a planned one-frame flash. A fault in a small part of the picture can be missed, and so can two bad frames in a row.

```sh
python3 lone_frame.py film.mp4 --json
python3 lone_frame.py frames/ --fps 24
```

The rule comes from the [Blender motion graphics skill](https://github.com/Hash-7777/Opus-5.6_blender_motion_graphics_skill) by Seif Hashish (MIT, commit `59b40dd2461ab8be1f604b3dc1d5b9af7e0ca843`); the program is ours.

## Optional libraries

Paper Shaders 0.0.81: use the installed package's real ShaderMount setup and verified API. Versions from 0.0.77 use Apache-2.0; preserve LICENSE/NOTICE if shipping library code. The adapter vendors no library code. Set dimensions, seed and all uniforms explicitly. A feedback simulation may require fixed prerendering, not arbitrary seeking.

Tone.js 15.1.22: MIT. Inject an already authorized installation. Offline returns a ToneAudioBuffer; use its actual channel data with the project's existing WAV/container writer and muxer. This helper supplies sound accents for sync tests, not a composed score, and its tones are never delivered as a project's sound. Check clipping from overlapping voices and listen to the actual mix.

No Paper/Tone installation or live runtime test is implied by helper unit tests. Mocks verify unit conversion/scheduling, not GPU drawing or audio quality. Record current API/version, initialization, direct/backward seeks and encoded sync in the existing QA record.

## Sync check

[`sync_check.py`](sync_check.py) checks the encoded film against its own sound: for every cut it reports the offset to the nearest strong audio onset and the loudness jump into the cut, and fails a cut that is more than 100 ms (about 3 frames) off an onset (OFF-BEAT) or more than 6 dB louder than the second before (STARTLE). A cut into silence counts as on the beat; the first and last second are skipped. Standard library plus numpy and an installed ffmpeg; it installs nothing.

```sh
python3 sync_check.py film.mp4 --cuts 1.5,3.0,4.5     # declared cuts (preferred)
python3 sync_check.py film.mp4 --cues-file cues.json   # [1.5, 3.0] or {"cuts": [1.5, 3.0]}
python3 sync_check.py film.mp4                         # cuts detected in the picture (scene > 0.4)
```

Onsets are an energy estimate, not frame-exact: listen around every cut that fails. The idea comes from the soundtrack skill of iart-ai/javascript-animation-skills (MIT); the code is our own. `tests/sync_check_test.py` covers cuts on hits, a cut between hits, a late hit, a jump scare, skipped edges, a cues file and an unreadable file on synthetic audio. Not yet run on real music or a real FrameMotion film (`NOT_RUN`).
