# Frame rate: choose it, say why, keep it changeable

A film file has one frame rate. FrameMotion chooses it from the job; the user does not have to know the number. Say the choice in one plain sentence with the reason and the other option, for example: "60 frames a second, because the hand and the cards move fast; 30 would render in half the time." Do not stop to ask; go on with it, and change it when the user says so.

`menu.py cast` does this for a film from several engines and writes `fps` and `fps_why` into the draft plan. It takes `--motion`, `--footage` (a file, or a rate with seconds such as `25:40`) and `--place`; `--fps` sets the user's own rate or that of an accepted film. For any other film, ask the script before building and put the number into the HyperFrames, Remotion or engine project:

```bash
python3 assets/motion-sync/frame_rate.py --motion fast --place instagram
python3 assets/motion-sync/frame_rate.py interview.mp4 --motion fast
python3 assets/engines/menu.py cast "a finger swipes the card" "the logo" --footage take.mp4
```

## The rule

| The film | Rate | Why |
|---|---|---|
| Cut from recordings | The rate of the recording seen longest | Every picture is shown once |
| Recordings with fast graphics or interface animation over them (`--motion fast`) | Exactly double: 25 → 50, 30 → 60, 24 → 48, 29.97 → 59.94 | The graphics move smoothly and every camera picture is shown exactly twice |
| Recordings at 24 or 25 for Instagram (`--place instagram`) | 48 or 50 | Instagram asks for at least 30 |
| Graphics, lyrics and titles that mostly stand | 30; 25 when they join material made at 25 | More pictures would only double the rendering |
| A hand, a cursor, a swipe, scrolling or travelling type, no recording | 60; 50 when they join material made at 25 | The movement is continuous, and steps show at its edges |
| Drawn poses, cut paper, stop motion (`--motion poses`) | 24; 30 for Instagram | Drawings held for two frames |
| Television, or an order that names a rate | What the specification says, with its scan and field order | Take it from the station's own sheet |
| A film already accepted | Its own rate | Another rate moves the cuts by up to half a frame and changes the feel |

The user's own words win over all of this. When their choice shows recordings unevenly, do it and say what it costs: 25 in a 60 file shows pictures two or three times in turn, so slow pans pulse, while 50 is even. Never say that 60 is better as such: more pictures do not add detail to a recording, and a file at twice the rate takes about twice the rendering.

A new rate for an accepted film is a new version, never a change in place: keep the `fps` in its plan.

## What stays the same in seconds

Plan holds, entrances and beats in seconds, so a film lasts the same at every rate. Ranges written in frames in these guides are for 30 a second; double them at 60. A step that is meant to be seen (typing, drawn poses, a boiling line) stays at its own number of changes a second.

## Engines with their own rate

- Most engines draw 30 pictures a second, some 60 and two 24. In a film at 60 an engine at 30 shows each picture for two frames: even, but no smoother than at 30.
- Engines marked `"clock": "film"` in [the registry](../assets/engines/README.md) draw at the film's own rate, also at 24, 25, 50 and 59.94, without being told. A rate in the scene's `params` wins.
- A plan accepted before FrameMotion 0.53.7 at 24, 25 or 59.94 had these engines drawn at 30. To render it again with exactly the old pictures, add `"params": {"fps": 30}` to those scenes. Length and cuts are the same either way.
- `compose.mjs` names in its report (`cadence`) every scene, layer and clip whose pictures do not match the film one to one. "Evenly" is safe. "Uneven" means looking at the slow movement: choose the film's rate again, give the engine an `fps` where it has that setting, or use the scene for a short beat.
- A scene drawn from code is rendered again at the new rate, which is exact. RIFE is only for footage and very slow renders ([motion toolkit](motion-toolkit-routing.md)).

## Recordings

A recording keeps its own rate, and the graphics over it may run at exactly twice that. 23.976, 29.97 and 59.94 are the fractions 24000/1001, 30000/1001 and 60000/1001; do not round them. The script names every recording that does not fall evenly on the film.

## What the services publish

Read on 2026-12-25; check again when a delivery depends on it. These are limits of the upload. How a service plays the film afterwards was not measured.

| Place | Frame rate | Source |
|---|---|---|
| Instagram reels | At least 30 | [Instagram Help](https://help.instagram.com/1038071743007909) |
| Facebook reels (publishing API) | 24 to 60 | [Meta for Developers](https://developers.facebook.com/docs/video-api/guides/reels-publishing) |
| TikTok (posting API) | 23 to 60 | [TikTok for Developers](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) |
| YouTube | The rate it was recorded at; 24, 25, 30, 48, 50 and 60 are common | [YouTube Help](https://support.google.com/youtube/answer/1722171) |
| Television | No common rate | The station's own sheet |
