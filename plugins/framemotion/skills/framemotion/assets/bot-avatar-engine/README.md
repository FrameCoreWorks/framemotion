# Bot Avatar engine

A small object character with eyes (a lightbulb, a chat bubble, a mug, a cat, or the shape of the user's own logo) that idles, thinks, works, waits, gets blocked, celebrates, talks to a voice-over, listens and nods, on a timeline. It renders to MP4 like every engine, on a colour or as a transparent overlay, and the same character can live on a website as a bot that follows the pointer.

The renderer is [open-bot-avatar](https://github.com/DominikScholz/open-bot-avatar) 0.5.2 (MIT, Dominik Scholz, commit `e10afe49d46da8ffcc6545f5d6e8ba1de4ea8c5d`), installed unchanged by `npm ci` in `assets/engines` and never copied into this folder. Its pose is a pure function of time (no clock, no `Math.random`), so any frame can be drawn alone. Everything in `framemotion/` and `web/` is FrameCore Works' own: the film of cues, the player, the talking, listening and nodding states, the mouth, the voice envelope, the web export. `gallery.json` gathers upstream's 16 gallery definitions and their colours unchanged; `docs/generate.md` is upstream's avatar design prompt, unchanged.

| Engine | Size | Film | What it shows |
| --- | --- | --- | --- |
| `bot-avatar` | 1080×1080 | `agent-status` (lightbulb) | an agent's day in ten seconds: looks up, thinks, works, waits, is blocked, celebrates |
| `bot-avatar-reel` | 1080×1920 | `talk-reel` (chat) | rises into frame, says its line, listens, nods, ends happy |

```bash
node kit/render-engine.mjs --engine bot-avatar-reel --params '{"avatar":"cat","voice":"../voice.wav","film":"../my-film.json"}' --out frames
```

## Settings

| Setting | Default | |
| --- | --- | --- |
| `film` | per engine | a film in `framemotion/films` or the path to your own (below) |
| `avatar` | per engine | built in: controller, barbell, mug, lightbulb, chat, sprout, watering-can; gallery: book, brain, bull, bunny, camera, cat, cloud, egg, ghost, magnifier, paint-brush, palette, rocket, shield, star, witch-hat; or the path to a definition JSON |
| `color`, `eye_color` | the avatar's own, `#151515` | brand colours as `#rrggbb` |
| `material` | `clay` | `clay` (a soft modelled body under a warm lamp, polished eyes, a shadow that stays on the floor when it jumps; [our own](framemotion/clay.js), no WebGL), `flat` (solid colour, for a brand's flat mark), `glass` (tinted glass with reflections) or `fluffy` (fur); glass and fluffy need WebGL2 and take longer per frame |
| `background` | `studio` | `studio` (a lit wall and floor in the bot's own colour, by our player), a colour, or `none` for a transparent overlay (lay it over footage in FrameCut or over another engine's scene) |
| `voice` | none | a WAV voice-over (or an envelope JSON `{rate, values}`): the talking state follows its loudness |
| `mouth` | `auto` | the mouth FrameMotion draws under the eyes: `auto` (only while talking), `always` or `none` |
| `depth` | 6 | volume of the outline, 0 (flat) to 14 |
| `blend` | 0.35 | seconds a change of state or mood eases in |
| `place` | centre, 0.6 | where the bot stands before any place cue: `{x, y, size}` (frame parts; size of the shorter side) |
| `seconds` | the film's | the film's length |

Settings in the film file (`avatar`, `color`, `place`, `voice` and the rest) apply when the command does not give them.

## A film of cues

```json
{
  "avatar": "lightbulb",
  "seconds": 10,
  "bpm": 120, "first_beat": 0.5,
  "cues": [
    {"at": 0, "state": "idle", "place": {"x": 0.5, "y": 0.45, "size": 0.5}},
    {"at": 1, "look": [0.6, -0.2]},
    {"beat": 4, "state": "thinking", "look": null},
    {"at": 4, "state": "talking", "say": "Here is what I found."},
    {"at": 7, "state": "done", "mood": "happy", "place": {"size": 0.62}, "ease": 0.8}
  ]
}
```

A cue happens at `at` seconds or on `beat` (with the film's `bpm` and `first_beat`), and sets any of:

- `state`: the upstream six, `idle`, `thinking` (the body gives way to three dots), `working` (ribbons sweep round it), `waiting` (slit eyes), `blocked` (an exclamation mark), `done` (turns with ribbons flying); and three of ours: `talking` (body and mouth follow the voice), `listening` (leans in, eyes narrowed), `nodding` (nods twice, then rests).
- `mood`: `neutral` or `happy` (arched eyes; a happy idle bot hops).
- `look`: `[x, y]` from -1 to 1 (x right, y down): eyes and body turn there; `null` lets the eyes wander again.
- `turn`: `{"yaw", "pitch"}` in degrees, an extra turn of the whole body.
- `place`: `{x, y, size}`: a move or a push-in.
- `color`, `eye_color`: a colour change.
- `ease`: seconds the look, turn, place or colour change takes (defaults 0.3, 0.6, 0.8, 0.5); a state or mood change eases over `blend`.
- `say` (talking cues only): the words, for an estimated rhythm when there is no voice file.

## Talking and the voice

With `voice`, the loudness of the WAV (30 ms windows, 120 per second, scaled to its loud parts) drives the talking state: the body stretches and rises a little on each syllable and the mouth opens with it. Without a voice, a talking cue that carries `say` gets an estimated rhythm (one pulse per syllable, pauses at commas and full stops, the pulse shape after the listening ripple of Open Bot Kit, MIT, Fred Bergwitz, written anew). Report an estimated rhythm as estimated. This is talking animation, not phoneme lip-sync: the mouth opens and closes with the loudness. Upstream characters have no mouth; the one drawn here sits under the eyes in their own projection, so it turns with the face.

## Layers

Build a bot film in FrameMotion's seven layers, each checked on its contact sheet before the next:

1. Plan and blocking: the film of cues (states and places on the script's beats), the bot inside the safe area (9:16 default: text 14 % top, 35 % bottom).
2. Typography: titles and captions are not this engine's; compose the bot with a type engine's scene, or add captions in FrameCut.
3. Base motion: states, moods, looks.
4. Depth: `depth`, `turn`, `material`.
5. Colour: `color`, `eye_color`, `background` from the brand kit.
6. Sound: the voice (`voice`) and any effect cues, mixed as usual.
7. QC: frames every 0.5 s, the talking frames against the voice, the transparent overlay over a test colour.

## Your own character

- **From a description:** follow [`docs/generate.md`](docs/generate.md) (upstream's design prompt, unchanged) and write the definition: one SVG path in a `0 0 100 100` box and where the eyes sit. Check it: `node framemotion/avatar.mjs check bot.json --svg bot.svg`, and look at the SVG.
- **From a logo:** trace the mark's outer silhouette into one path in the same box (holes wind the other way), put the eyes on its biggest part, check it the same way. Only with the logo owner's consent; never another company's mark ([brand-inspired requests](../../references/brand-inspired-requests.md)).

## A bot on a website

```bash
node framemotion/avatar.mjs widget --out site-bot --avatar cat --material glass
```

writes `site-bot/bot-avatar.js` (the package and a small helper in one file, about 85 to 115 KB, no network, no other file) and `site-bot/index.html`, a page with the bot in a corner that follows the pointer and buttons for its states. On a real site: include `bot-avatar.js`, then `const bot = FrameMotionBot.mount(element, config)` and `bot.state('thinking')`, `bot.state('done', 'happy')` from the site's own events. The page template is [`web/widget.html`](web/widget.html). The live bot respects the visitor's reduced-motion setting.

## Limits

- `talking`, `listening`, `nodding` and the colour, look, turn and place tracks are ours; upstream marks its interface for own states experimental, so a package update is tested here before the pin moves.
- `glass` and `fluffy` in a film use the package's canvas painter (`dist/dom/paint.js`), which is not a public entry point; the pin is exact and the engine test renders both, so an update that moves it fails the test, not a delivery.
- Measured in the Claude cloud sandbox (Chromium, software WebGL): clay about 0.4 s, flat about 0.1 s and glass about 0.3 s per 1080×1920 frame. On a graphics card: `NOT_RUN`.
- One bot per film; for two, render each as an overlay and compose them.
