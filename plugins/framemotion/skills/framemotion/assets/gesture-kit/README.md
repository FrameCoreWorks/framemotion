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

Complete films: [nine verbs and a name](examples/verbs.json) (9:16, Polish, every act but `say`) and [an offer](examples/offer.json) (4:5, English, one brand family).

## The film

| Setting | Meaning |
| --- | --- |
| `size` | `9:16`, `4:5`, `1:1` or `16:9` |
| `bpm` | 96 to 132; all lengths are counted in beats |
| `font` | path to a bold display font (TTF, OTF or WOFF2); default Bricolage Grotesque Bold |
| `look` | worlds that take turns, in order; default nine ready ones |
| `worlds` | your own named worlds, see below |
| `accent` | light in the chosen bar of `pick` |
| `liquid` | up to five colours poured into the name; default the film's own colours that stand out on the last board |
| `logo_colours` | `false` pours the liquid into a logo instead of its own colours |
| `key` | key of the music, such as `D major` or `A minor` |
| `blur` | pictures averaged per frame, default 8 |

A **world** is a ready name (`tomato`, `ink`, `butter`, `blue`, `mint`, `plum`, `paper`, `pink`, `night`, `white`), a colour (`"#e30613"`: tones and readable type are made from it), `{"tones": [four colours], "type": "#ffffff"}` or a picture `{"image": "photo.jpg", "shade": 0.35, "type": "#ffffff"}`. A picture fills the frame and is seen through the glass; `shade` darkens it for the type.

## The boards

Every board: `act`, `word`, and if wanted `world` and `beats` (longer than the act's own length holds the end). Longer words get more beats before the touch by themselves. `gestures.py acts` prints what each act does.

| Act | Its own settings |
| --- | --- |
| `press`, `turn`, `cut`, `multiply`, `level` | none |
| `switch`, `zoom` | `then`: the world after the touch |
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

2026-12-24, Linux container, Chromium with software WebGL. Both examples rendered at 540 wide with 6 pictures per frame and 2 jobs: 33.5 s in 5 min 9 s, 24.2 s in 2 min 56 s; frames looked at every 0.5 s, motion activity PASS (0 % still), sound -13.9 and -13.8 LUFS with true peak -1.6 and -1.5 dB, touches at 0 ms from their frames by the score. A third film (16:9, photo background, another font, an SVG logo) was looked at as frames only. HyperFrames `lint` and `render`, 1:1, a full-width render, a Mac, and a human listener: NOT_RUN.
