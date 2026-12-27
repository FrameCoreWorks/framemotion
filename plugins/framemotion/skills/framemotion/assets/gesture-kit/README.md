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

Complete films on plain white, all 9:16 and Polish: [an invitation](examples/celebration.json), [things that work](examples/workshop.json), [people](examples/people.json), [an order from a phone](examples/cafe.json), [a shop opens](examples/opening.json), [what a film can do to a word](examples/film-crew.json), [nine verbs and a name](examples/verbs.json) and [a launch](examples/launch.json) with lists and numbers. In colour: [a trip](examples/trip.json) (9:16, Polish, gestures that open onto scenes of three other engines) and [an offer](examples/offer.json) (4:5, English, one brand family).

The kit is also the engine `word-gestures` in the [engine menu](../engines/README.md): `menu.py pick` and `cast` propose it, `render-engine.mjs` and `compose.mjs` play it (settings `film` or `boards`), so one plan can put it before or after any other engine. The engine draws no sound; for that, render here or lay `gestures.py sound` under the film.

## The film

| Setting | Meaning |
| --- | --- |
| `size` | `9:16`, `4:5`, `1:1`, `16:9` or `[width, height]` |
| `bpm` | 96 to 132; all lengths are counted in beats |
| `font` | path to a bold display font (TTF, OTF or WOFF2); default Bricolage Grotesque Bold |
| `look` | worlds that take turns, in order; default nine ready ones |
| `plain` | `true`: every board on one white ground, things and type dark, a strong colour at the moment of the gesture, a coloured ring where the next board opens. A light colour (`"#f4efe6"`) gives that ground instead. Set it instead of `look` and `worlds` |
| `worlds` | your own named worlds, see below |
| `accent` | the light in a control: the chosen bar, ticks, the send button, an opened padlock, a number that has landed. Default pink, or the liveliest colour of your own `look`. Where it would drown in the background or hide the type, that board takes another colour of the film. In a plain film without `accent` five colours take turns, and things keep their own: the sun is yellow, a plant green |
| `liquid` | up to five colours poured into the name; default the film's own colours that stand out on the last board |
| `logo_colours` | `false` pours the liquid into a logo instead of its own colours |
| `key` | key of the music, such as `D major` or `A minor` |
| `fps` | 60 by default, because a control, a finger and moving type look smooth there; 24, 25, 30 and 50 are possible. See [the frame rate](#the-frame-rate) |
| `blur` | pictures averaged per frame, default 6, and 8 at 30 fps and below |

A **world** is a ready name (`tomato`, `ink`, `butter`, `blue`, `mint`, `plum`, `paper`, `pink`, `night`, `white`), a colour (`"#e30613"`: tones and readable type are made from it), `{"tones": [four colours], "type": "#ffffff"}` or a picture `{"image": "photo.jpg", "shade": 0.35, "type": "#ffffff"}`. A picture fills the frame and is seen through the glass; `shade` darkens it for the type (below 0: a white veil).

A world may also **move**, behind the glass and through every gesture:

- `{"clip": "shot.mp4", "from": 2}`: your footage from its second 2;
- `{"engine": "reels-map-route", "params": {...}, "from": 2}` uses a scene of another FrameMotion engine with its settings from `menu.py show`. Self-contained scenes are drawn once at the film's size and kept in `.gesture-scenes/` beside the film file. Settings that can read local assets, such as a font file or another film, trigger a fresh draw so edits to the same file show up. Keep the cache out of the repository and delete it when the film is done. Install the engines' packages with `npm ci --ignore-scripts` in `assets/engines`.

A moving world starts half a second before its board, when the gesture opens it. Without `type` and `shade` the kit measures a picture or a moving world: a light one gets dark type and a white veil, a dark one white type and a dark veil; on a `scene` board without a word nothing covers it.

## The boards

Every board: `act`, `word`, and if wanted `world` and `beats` (longer than the act's own length holds the end). Longer words get more beats before the touch by themselves. `at`: `[across, down]`, 0 to 1, is the point where the way out of a `say` or `scene` opens, so that the next world comes out of something in the picture. `gestures.py acts` prints what each act does.

The acts by what they are made of:

- **a phone in the hand**: `press`, `switch`, `slide`, `type`, `chat`, `notify`, `like`, `rate`, `add`, `tune`, `drag`, `stretch`, `tap`, `hold`, `refresh`, `load`, `pay`, `send`, `play`, `record`, `focus`, `louder`, `check`, `pick`, `countdown`;
- **a thing on a table or a wall**: `turn`, `unlock`, `plug`, `magnet`, `build`, `domino`, `chart`, `clock`, `flap`, `pin`, `stamp`, `target`, `hang`, `count`, `level`;
- **a home and a table**: `envelope`, `gift`, `doors`, `bulb`, `candle`, `cup`, `cloche`, `toast`, `umbrella`, `hourglass`, `calendar`, `ribbon`, `bin`;
- **work and movement**: `battery`, `gauge`, `scales`, `rocket`, `balloon`, `puzzle`, `steps`, `coin`, `lift`, `sprout`, `sunrise`, `gears`, `traffic`;
- **people**: `signature`, `sing`, `paint`, `route`, `call`, `voice`, `polaroid`, `poll`, `follow`, `mute`, `fireworks`, `mend`, `glasses`;
- **the picture itself**: `zoom`, `join`, `cut`, `multiply`, `compare`, `pop`, `swipe`, `scan`, `flip`, `peel`, `zip`, `tear`, `shatter`, `wipe`, `spotlight`, `blow`, `strike`, `mark`;
- **no gesture**: `scene`, `say`, `sign`.

| Act | Its own settings |
| --- | --- |
| every act not named below | none; `peel`, `tear`, `pin`, `stamp`, `build`, `chart` and `rate` take a short `sub` |
| `switch`, `zoom` | `then`: the world after the touch |
| `compare`, `flip` | `to`: the word that takes over; `then`: its world |
| `chat`, `strike`, `hang` | `to`: the answer, the right word, the other side of the sign |
| `scales`, `poll`, `follow` | `to`: the word that is outweighed, the other answer, what the button says afterwards |
| `calendar` | `list`: exactly two, the pages torn off before the word |
| `sing` | `word`: the line; `list`: two to four parts of it, in order, one a beat |
| `puzzle` | a word of at least three letters |
| `tap` | `list`: exactly two more words |
| `build`, `flap`, `domino` | one word of up to 10 letters: each letter is a piece |
| `add` | `first`: the number it starts from |
| `drag`, `pay`, `notify` | `sub`: the name of the place, the price, the second line of the message |
| `type` | the word is the whole message, up to about 16 letters |
| `count` | `word` with digits (`1 250 zł`, `-30%`), `sub`; the digits roll, everything else stands |
| `check` | `list`: exactly three lines, ticked one a beat |
| `scene` | no word needed; `beats` from 2; with a word it is a glass caption (`low: true` by default) |
| `join` | `half`: letters in the first drop |
| `pick` | `list`: at least three; the first is the one chosen |
| `say` | lines with `\n`, `sub` for a small line, `glass: true` for a caption, `low: true` to place it lower on a photo |
| `sign` (last board) | `word` with `\n`, or `logo` (SVG or PNG with a transparent background), and `sub` |

## The frame rate

One file has one frame rate, and it decides how smooth the gestures are: controls, fingers and moving type are drawn for every frame of the file.

- **Only gestures, type and interface**: 60.
- **With footage in 30**: 60. Every picture of the camera is shown exactly twice, so the footage keeps its own look and the gestures move in 60.
- **With footage in 25**: 50, which is even for the same reason; 60 only where the delivery asks for it, because 25 pictures then last two or three frames in turn and a camera pan may pulse.
- **A platform or a client asks for 24, 25 or 30**: that number. The gestures are drawn for it, with more blur per frame.

A clip or an engine's scene as a world is read at the film's rate, so its own movement is not changed.

## A new act

1. `acts.json`: its length in beats and the beat of each touch. Name in `arrives` the touches that bring the word on, so that longer text waits after them and never on an empty picture.
2. A file in `acts/` (or `kit.js` for the first twenty): a function with the same name. Copy the shape of [the phone acts](acts/phone.js): `(window.GESTURE_MORE ??= []).push(tools => { const {...} = tools; return { name(c) {...} }; })`; `tools` has the glass bodies (`box`, `disc`, `hollow`, `heart`), the pen (`line`, `tick`, `arc`, `letters`, `written`), the moves (`spring`, `ring`, `seg`) and the way out (`leave`). It gets the time on this board and returns only what it changes: `bodies` (glass: centre, half size, corner), `lens` (a second glass above), `hole` (where the next world opens), `spin`, `blade`, `flood`, and `draw` for the words.
3. `gesture_sound.py`: a function of the same name with its sounds.

What keeps an act clean:

- Things that lie on each other: `glass: [1, ...]`, the lowest body first. The next one covers it, with its own rim. Things that flow into each other: 1.5 or more, the softness of the neck in stage units.
- A body's light is its last number: 1.9 is a full colour. `TIP` is a white fingertip one sees through, `SOLID` a solid white knob; print on it in `LIT`. `ON` is type on a lit or painted colour. `cap` is a disc or an ellipse cut by a level line (a sun, a cup, a dome).
- A thing with a colour of its own names it in `acts.json` (`light`); a film with `accent` overrules it. Look at the act on a plain ground too: what is clear glass there needs `glow`, or nothing marks the moment.
- Words are never bent as far as the ground, so letters stay whole at a rim. A body that must hide the word under it needs the word erased there (black fill); see `stamp` and `zip`.
- Print that belongs to a body (a dial, a ring, a face) takes the body's own `x, y`, which move while it arrives.
- `bubble` is a speech bubble with its tail, `heart` one outline: do not build either from boxes and discs.
- Look at it four times near its touches, at full width, before calling it done.

It then works with every other act, size and look. `tests/gesture_kit_test.py` in the repository checks that the three agree.

- Two more colours are at hand for the few acts that want a feast: `LIT2` and `LIT3` (fireworks, confetti). `jigsaw(x, y, half, corner, [right, below, left, above], light, turn)` is a piece of a jigsaw (0 socket, 1 straight, 2 knob), `wheel(x, y, radius, tooth, hole, teeth, light, turn)` a toothed wheel. `"bare": true` in `acts.json` says that no word stands on the lit part, so its own colour may stay as it is.
- Ask for the shapes in one place of the shader only (`bodies` in `lower`). Every further place is compiled again in full: thirteen of them took a minute to start on a software renderer, two take about five seconds.

## Evidence

2026-12-25, later: the kit grew to 100 acts and got the plain style. Every act was looked at on plain white in 9:16 at 1080 wide, four moments or more each; about thirty were redrawn after that and looked at again; the 39 newest also once in a coloured film. The redrawn ones were not looked at again in 16:9 and 1:1.

2026-12-25, Linux container, Chromium with software WebGL, 540 wide, 60 frames a second, 4 pictures per frame, 4 jobs. `cafe.json`, `opening.json` and `film-crew.json` (145 s together, the 41 newer acts) took about 10 to 14 minutes each; every 0.5 s looked at; loudness -14.0 LUFS or within 0.1 of it, peak at most -1.3 dB. Every act was looked at as frames in 9:16, nearly all in 16:9 and thirty in 1:1. 4:5 and a full-width render of the new acts: NOT_RUN.

The same day, after the glass was redrawn: all 61 acts there were then were looked at in 9:16 at 1080 wide, four moments each around their touches, and the eight changed last also in 16:9 and 1:1.

2026-12-24, the same machine: `trip.json` (27.9 s, three other engines) rendered with their scenes; `launch.json` looked at every 0.4 s; a film plan with `fluid-ink`, `word-gestures` and `reels-map-route` was joined by `compose.mjs --sheet`. `verbs.json` and `offer.json` were rendered with the first version of the kit and checked as frames since. HyperFrames `lint` and `render`, a Mac, and a human listener: NOT_RUN.
