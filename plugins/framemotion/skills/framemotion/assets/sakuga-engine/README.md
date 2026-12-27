# Sakuga engine: anime effects for films and reels

FrameMotion's player for the [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx) core (commit `7528b254aad27dbb60273ad37961457139da6680`, MIT, Copyright (c) 2026 Justin Finkelman, [LICENSE](LICENSE)). Upstream made the core for web controls that react like an anime cut; FrameMotion takes only the core and plays its effects from a timeline, frame by frame, so they work in reels, ads and titles: impact stars, smoke, slashes, lightning, speed lines, splashes and brushed katakana sound words, drawn in two tones and a line.

| File | What it is |
| --- | --- |
| `core.js`, `starter.html`, `docs/method.md` | Upstream, unchanged (`docs/method.md` is upstream's `SKILL.md`, renamed so no host loads it as a skill). Its rules on beats, effects that leave by shrinking, and one sound word a hit hold here too. Its `look.mjs`, `tools/` and the web controls are not bundled: the steps in method.md that use them are for web pages |
| `framemotion/player.js`, `player.html` | FrameMotion's player: loads the unchanged core into a fresh frame for every frame, seeds its random numbers, pauses its clock and steps it from 0 to the frame's time, firing the cues on the way |
| `framemotion/cues.mjs` | The cue sheet: seconds or beats, lengths in stage pixels or parts of the frame, and the ready-made moves |
| `framemotion/films/` | `clash` (1:1, single effects) and `reel-hits` (9:16, the moves on a 120 BPM grid) |

## Render

Registered as `sakuga-fx` (1080 x 1080, the film `clash`) and `sakuga-fx-reel` (1080 x 1920, `reel-hits`). Pass `width` and `height` with the settings. In the bundled `clash`, hit positions follow the frame and `zoom` scales with the shorter side so the same effects fit a small preview.

```bash
node kit/render-engine.mjs --engine sakuga-fx-reel --frames all --out frames
node kit/render-engine.mjs --engine sakuga-fx --params '{"film":"my-film.json","width":1920,"height":1080,"background":"none"}' --frames all --out frames
```

Settings: `film`, `zoom` (1 to 2.5, how much larger every effect is drawn), `background` (`manga`: behind every hit its own printed page, with a colour field, halftone, speed lines that run with the move, a torn-in page change and two negative impact frames; `paper`, `none` for a transparent overlay, or `#rrggbb`), `theme` (`Classic Paper` lavender and ink, or `Manga Ink`), `accent` (wedges, needles and sparks), `palette` (a brand's `fill`, `shade`, `shadeDeep`, `line` and `ink`), `seed` and `on_twos` (stepped effects on twos, as drawn anime is). A film may set `zoom`, `background`, `theme`, `accent` and `palette` itself; the settings win.

An overlay (`"background": "none"`) keeps its alpha in the PNG frames: encode it as ProRes 4444 for FrameCut or composite it over another engine's frames (see the engine contract).

## A film

```json
{
  "seconds": 6, "bpm": 120, "first_beat": 0.25,
  "cues": [
    {"beat": 0, "move": "entrance", "at": ["50%w", "30%h"], "word": "shu"},
    {"beat": 2, "move": "impact", "at": ["50%w", "48%h"]},
    {"t": 2.1, "fx": "shards", "args": ["50%w", "48%h"], "opts": {"n": 14, "size": "2%m"}},
    {"beat": 6, "move": "bolt", "at": ["12%w", "18%h"], "to": ["82%w", "62%h"], "word": null}
  ]
}
```

- **When:** `t` in seconds, or `beat` on the film's grid: `bpm` and `first_beat` (as `motion-sync/lyric_timing.py` writes them), or a `beats` list of measured times. `offset` shifts a cue by seconds.
- **Where and how big:** a number is a stage pixel (the stage is `width / zoom` by `height / zoom`, 432 x 432 for 1080 x 1080 at zoom 2.5); `"N%w"`, `"N%h"` and `"N%m"` are N % of the stage's width, height or shorter side, so one film fits 1:1, 9:16 and 16:9.
- **A move** is a few effects in a tested order, sized to the frame (`scale` makes it larger): `impact` (flash, star, rays, chips, smoke, ドン), `slash` (Z slash, seam, ink burst, シャキン), `bolt` (lightning from `at` to `to`, バチ), `entrance` (focus lines, wind spear, afterimages and a glint where a title lands), `flash` (star nova and glints, キラーン), `slam` (smoke wall, rays, chips, ズドン), `dash` (afterimages, wind spear, brake dust, シュン) and `aura` (a swirl with glints). `word` picks another sound word or `null` for none.
- **An effect** is any core function with its own arguments: `burst`, `puff`, `donut`, `shards`, `slash`, `lines`, `ticks`, `ring`, `splash`, `kira`, `wob`, `yutaponCubes`, `smokePlume`, `impactRays`, `kutsunaBolt`, `focusLines`, `windRibbon`, `smearTrail`, `splashCrown`, `liquidBurst`, `pebble`, `impactFlash`, `afterimageDash`, `capeVortex`, `windSpear`, `brakeDust`, `ignitionFlare`, `beamJet`, `smokeRingWisp`, `groundSlamSmoke`, `zipTail`, `inkBurst`, `animeBolt`, `auraSwirl`, `seamSlash`, `dryBrushFangs`, `suctionLines`, `zSlash`, `starNova`, `mechaExhaust`, `dialBackfire` (their arguments are in `core.js`). A sound word is `{"fx": "sfx", "args": ["don", x, y], "opts": {"size": 150, "style": "hollow"}}`; the words are `don`, `gogo`, `kachi`, `pon`, `shu`, `zuza`, `dogon`, `bashi`, `supa`, `bachi`, `shubaba`, `kira`, `shupa`, `patapata`, `pachin`, `basha`, `hyun`, `kacha`, `kasha`, `basa`, `shun`, `kyu`, `katakata`, `doon`, `ka`, `zudon`, `gigigi`, `zubaan`, `shakin`, `kiraan`, `hyururu`, `bon`, `shururu`, `fuwa`, `gachan`, `byun`, `buon`, `dododo`.

## Craft

- Put the hit on a beat or on the cut, as method.md says: anticipation, the hit, the follow-through, the settle; one or two effects a beat, one sound word a hit.
- A move's own sound word is kept whole inside the frame in every format. Keep your own sound words inside the safe area of the format and off faces and the product; they are drawn above everything.
- Over footage, use `background: none` and a palette that matches the grade (for example `ink` and `line` from the brand, `fill` white).
- Sound: each move has an obvious partner in FrameMotion's sound library (impact, whoosh, zap, sparkle); place them on the same times.
