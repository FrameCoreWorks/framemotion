# Engine review, December 2026

Owner request 2026-12-22: look at every engine's picture and code, improve the weakest and the most used, leave the good ones alone. One group per release. Times are seconds a frame on four cloud processor cores without a graphics card, at the engine's own size. "Repeats" means the renderer drew the frames twice, the second time in another order, and got the same bytes. Licences and authors are in `NOTICE` and each engine's README.

## Group A: 3D

| Engine | Verdict | What was wrong, what changed | Time | Repeats |
| --- | --- | --- | --- | --- |
| `teardown-phone` | improved | Flat grey plates on black. Now: real screen picture, board, battery and coil, lit edges, a ground of light behind the object | 0.6–1.3 | yes |
| `teardown-watch` | improved | Same engine: screen washed out, parts hard to tell apart | 0.9–1.8 | yes |
| `anatomy-svg` | rebuilt | An empty white tile with a dot. Now an explainer film from one JSON file: an object comes apart, names its parts, closes and works; 16:9, 1:1 and 9:16 | 0.15 | yes |
| `photoreal-demo` | improved | A white ball and a bar with no subject. Now a brass top, a steel ball and a bowl on wood, sharp where it matters | 0.8–3.3 | yes |
| `photoreal-studio` | improved | The window was a clipped white patch, the canister grey. Now a hazy landscape outside, satin copper, a green box that reads as green | 6.9 | yes |
| `photoreal-room` | stays | Calm and believable; a test scene for baked light | 3.2–5.8 | yes |
| `quarks-3d-effects` | improved | Good fire on an empty floor beside a plain pillar. Now logs, a ring of stones, standing stones, fog and moonlight | see README | yes |
| `fluid-neon` | improved | Colours sank into the dark within two seconds. They now stay bright without burning out | 5.5 | yes |
| `fluid-ink`, `fluid-smoke` | stay | Strong | 2.4, 7 | yes (small size) |
| `cutaway-piranha` | stays | One of the best in the set | 7.5–15 | yes |
| Iso Glow kit (HyperFrames) | stays, two fixes | The first frame was drawn before the drawing knew the time; a zero step in `slits` never ended | not measured | not run |
| Blender kit and layers | stays | Guides and scripts; no Blender in this environment | `NOT_RUN` | `NOT_RUN` |

3D films that belong to other families (`reels-*`, `lemo-*`, `launch-3d`, papercraft) are judged with their groups.

### Code

- Accumulation camera: one broken pixel (NaN) in one of the sub-frames stayed in the sum and the bloom could spread it over the picture. It is now dropped.
- `anatomy` builder: takes a film file, checks it first and says in words what to change.
- Read and left alone: fluid driver, lens, film grade, baked-scene page.
- `NOT_RUN` for the whole group: a graphics card, macOS, whole films (frames were checked, not every second of motion).

## Group B: launch films, reels, app films, line figures, bots

| Engine | Verdict | What was wrong, what changed | Time | Repeats |
| --- | --- | --- | --- | --- |
| `reels-graph`, `reels-graph-pl` | new look | Grey 26 px labels and a thin black line on white: hard to read on a phone. FrameMotion's own template: words twice the size, one accent colour, a filled area, a dot at each value, a line of text at the end, Polish number format | 0.3 | yes |
| `hairline-spice-rack` | improved | Hair-thin grey lines and "jar 02" in a corner under the app's buttons. Stronger lines, a clear highlight, the spice's name inside the safe area | 0.2 | yes |
| `launch-*` (14 films) | stay | Clear type, real transitions; `launch-globe` has a nearly empty frame while it flies between countries, short enough to keep | 0.2–1.8 | covered by the suite |
| `kaventro-*` (5) | stay | Clean templates for app films; words are placeholders on purpose | 0.4–0.7 | covered by the suite |
| `reels-map-route`, `-voxel-build`, `-ps1-low-poly`, `-what-if-3d` | stay | Strong | 1.3 (map) | covered by the suite |
| `reels-minimal-line-art`, `reels-hairline-tree` | stay | Quiet by design; thin lines, so not for a noisy feed | 0.4–0.7 | covered by the suite |
| `bot-avatar`, `bot-avatar-reel` | stay | Clear at any size | 0.13 | covered by the suite |
| Takumi plates | stays | Not re-run in this review | `NOT_RUN` | `NOT_RUN` |

Read: the graph and hairline code in full; the other builders only where a frame looked wrong.
