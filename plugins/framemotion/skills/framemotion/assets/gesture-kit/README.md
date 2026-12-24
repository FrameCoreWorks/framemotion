# Gesture kit

A base for any reel made of words: each board has one word, and one glass control does to it what the word means. You write a list; the kit draws the film, joins the boards, writes the beat and puts a sound on every touch. When to use it and how to choose the pairs: [the word does what it says](../../references/word-acts.md).

```json
{
  "size": "9:16",
  "bpm": 120,
  "look": ["#e30613", "#ffffff", "#111318"],
  "boards": [
    {"act": "press", "word": "Order."},
    {"act": "pick", "word": "Choose.", "list": ["Margherita", "Diavola", "Funghi"]},
    {"act": "cut", "word": "-30%"},
    {"act": "sign", "logo": "logo.svg", "sub": "example.com"}
  ]
}
```

```bash
python3 gestures.py plan film.json
python3 gestures.py frames film.json frames                 # every 0.5 s and sheet.png; --at 1.5,3 for exact moments
python3 gestures.py render film.json film.mp4 --size 540    # preview; without --size the full width
python3 gestures.py sound film.json touches.wav --effects   # only the touches, for a client's music
python3 gestures.py build film.json project                 # index.html for HyperFrames
```

Complete films: [nine verbs and a name](examples/verbs.json) (9:16, Polish), [a trip](examples/trip.json) (9:16, Polish, gestures that open onto scenes of three other engines), [a launch](examples/launch.json) (9:16, Polish, the lists, numbers and phone gestures) and [an offer](examples/offer.json) (4:5, English, one brand family).

The kit is also the engine `word-gestures` in the [engine menu](../engines/README.md): `menu.py pick` and `cast` propose it, `render-engine.mjs` and `compose.mjs` play it (settings `film` or `boards`), so one plan can put it before or after any other engine. The engine draws no sound; for that, render here or lay `gestures.py sound` under the film.

## The film

| Setting | Meaning |
| --- | --- |
| `size` | `9:16`, `4:5`, `1:1`, `16:9` or `[width, height]` |
| `bpm` | 96 to 132; all lengths are counted in beats |
| `font` | path to a bold display font (TTF, OTF or WOFF2); default Bricolage Grotesque Bold |
| `look` | worlds that take turns, in order; default nine ready ones |
| `worlds` | your own named worlds, see below |
| `accent` | the light in a control: the chosen bar, ticks, the send button, an opened padlock, a number that has landed |
| `liquid` | up to five colours poured into the name; default the film's own colours that stand out on the last board |
| `logo_colours` | `false` pours the liquid into a logo instead of its own colours |
| `key` | key of the music, such as `D major` or `A minor` |
| `blur` | pictures averaged per frame, default 8 |

A **world** is a ready name (`tomato`, `ink`, `butter`, `blue`, `mint`, `plum`, `paper`, `pink`, `night`, `white`), a colour (`"#e30613"`: tones and readable type are made from it), `{"tones": [four colours], "type": "#ffffff"}` or a picture `{"image": "photo.jpg", "shade": 0.35, "type": "#ffffff"}`. A picture fills the frame and is seen through the glass; `shade` darkens it for the type (below 0: a white veil).

A world may also **move**, behind the glass and through every gesture:

- `{"clip": "shot.mp4", "from": 2}`: your footage from its second 2;
- `{"engine": "reels-map-route", "params": {...}, "from": 2}`: a scene of another FrameMotion engine, with its settings from `menu.py show`. It is drawn once at the film's size and kept in `.gesture-scenes/` beside the film file (delete the folder when the film is done; keep it out of a repository). It needs the engines' packages: `npm ci --ignore-scripts` in `assets/engines`.

A moving world starts half a second before its board, when the gesture opens it. Without `type` and `shade` the kit measures a picture or a moving world: a light one gets dark type and a white veil, a dark one white type and a dark veil; on a `scene` board without a word nothing covers it.

## The boards

Every board: `act`, `word`, and if wanted `world` and `beats` (longer than the act's own length holds the end). Longer words get more beats before the touch by themselves. `at`: `[across, down]`, 0 to 1, is the point where the way out of a `say` or `scene` opens, so that the next world comes out of something in the picture. `gestures.py acts` prints what each act does.

| Act | Its own settings |
| --- | --- |
| `press`, `turn`, `cut`, `multiply`, `level`, `countdown`, `pop`, `swipe`, `unlock` | none |
| `switch`, `zoom` | `then`: the world after the touch |
| `compare` | `to`: the word that takes over; `then`: its world |
| `type` | the word is the whole message, up to about 16 letters |
| `count` | `word` with digits (`1 250 zł`, `-30%`), `sub`; the digits roll, everything else stands |
| `check` | `list`: exactly three lines, ticked one a beat |
| `scene` | no word needed; `beats` from 2; with a word it is a glass caption (`low: true` by default) |
| `join` | `half`: letters in the first drop |
| `pick` | `list`: at least three; the first is the one chosen |
| `say` | lines with `\n`, `sub` for a small line, `glass: true` for a caption, `low: true` to place it lower on a photo |
| `sign` (last board) | `word` with `\n`, or `logo` (SVG or PNG with a transparent background), and `sub` |

## A new act

1. `acts.json`: its length in beats and the beat of each touch.
2. `kit.js`: a function in `draw` with the same name. It gets the time on this board and returns only what it changes: `bodies` (glass: centre, half size, corner), `lens` (a second glass above), `hole` (where the next world opens), `spin`, `blade`, `flood`, and `draw` for the words.
3. `gesture_sound.py`: a function of the same name with its sounds.

It then works with every other act, size and look. `tests/gesture_kit_test.py` in the repository checks that the three agree.

## Evidence

2026-12-24, Linux container, Chromium with software WebGL, 540 wide, 6 pictures per frame. `trip.json` (27.9 s, three other engines) rendered in 6 min 28 s with 3 jobs, their scenes included; every 0.5 s and every gesture looked at; sound -14.1 LUFS, true peak -1.4 dB, touches at 0 ms from their frames by the score. `launch.json` looked at every 0.4 s and at its gestures. A film plan with `fluid-ink`, `word-gestures` and `reels-map-route` was joined by `compose.mjs --sheet`. `verbs.json` and `offer.json` were rendered with the first version of the kit and checked as frames since. HyperFrames `lint` and `render`, 1:1, a full-width render, a Mac, and a human listener: NOT_RUN.
