# Lyric-sync engine

A lyric video from a song's word timing. Each word appears as it is sung, or is written by a glowing pen in a single-line font; every lyric line gets its own page, cut on the song's beat grid; the words fill the frame like a poster; the light behind them moves and changes with every line; and the frame gets a film look of bloom, a red-orange halation around the highlights, slight chromatic aberration and grain. Any format: 16:9, 9:16, 1:1, 4:5.

FrameMotion's own engine, adapted from [mexicat/pdoom-video](https://github.com/mexicat/pdoom-video/tree/fa164b74fd0b26a99375715b619c55b4a0fb3d05) (MIT, Giacomo Magnanini): its single-line font layout with optical kerning, its word-timed lyrics, its beat grid and cut rule and its post-processing, rewritten in JavaScript with the MIT notice in each adapted file. The film itself (`page/film.mjs`), the page, the demo lyric and this guide are FrameCore Works' own. The song, its lyrics, its scenes and its stills are not part of FrameMotion.

## From a song to an MP4

The user supplies the track and the lyrics and confirms the right to use both.

1. **Timing.** Make the word timing with [lyric timing](../motion-sync/README.md#lyric-timing): `python3 lyric_timing.py song.mp3 lyrics.txt --out song.timing.json`. It writes every line and word with its sung start and end, the tempo (`bpm`) and the first beat (`first_beat`), and lists the lines to check by ear. Listen to those lines and correct their times in the JSON before rendering. Any JSON of the same shape works: `{"bpm", "first_beat", "lines": [{"text", "words": [{"text", "start", "end"}]}]}`, or a `beats` list (and optionally `downbeats`) instead of `bpm`.
2. **Plan.** Choose the look, the format and the part of the song (`from`, `length`), and how pages cut (`snap`). Lines wrap into at most four rows; a line that does not fit even small is refused, so split it in the timing file.
3. **Frames.** Render a contact sheet first, then every frame:

   ```bash
   node kit/render-engine.mjs --engine lyric-sync --params '{"timing": "/path/song.timing.json", "look": "plotter"}' --frames 0,15,30 --out check
   node kit/render-engine.mjs --engine lyric-sync --params '{"timing": "/path/song.timing.json", "look": "plotter"}' --frames all --out frames --once
   ```

4. **Sound.** Frame 0 is song second `from`, so cut the same part of the song: `ffmpeg -framerate 30 -i frames/lyric-sync-%05d.png -ss <from> -t <length> -i song.mp3 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv -c:v libx264 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -crf 16 -c:a aac -b:a 192k -shortest lyric.mp4`. Check sync on the encoded file at the first sung word and at a line late in the song.
5. **Check.** Review frames from the MP4 every 0.5 s: every word readable long enough, nothing outside the safe area, pages turning on the beat, the highlight on the word actually sung.

## Looks

| `look` | What it does | Font |
| --- | --- | --- |
| `plotter` (default) | Each word is written stroke by stroke while it is sung; the glowing pen point moves along the letters; a small bar counter marks the beats | `stroke_font`: `readable` (clean sans), `script` (cursive), `tech` (hand lettering), `osmotron` (geometric), `felix` (brush script) |
| `pop` | Each word pops in on its first sung moment (a short rise and settle) | `font`: `archivo`, `anton`, `bricolage`, `fraunces`, `inter` (one heavy face of each bundled family) |
| `karaoke` | The whole line waits dim; a wipe paints each word as it is sung | as `pop` |

`theme` `dark` (light words on near-black, glowing highlights) or `paper` (dark words on warm white, a printed look with almost no glow); `accent` and `background` take `#rrggbb`; the light behind the words follows the accent, with a fill of the opposite temperature. `uppercase` sets capitals. `setting` `poster` (default for `plotter` and `pop`) sizes every row to the full measure, so a line has a loud and a quiet part; to make one word shout, give it its own row by splitting the line in the timing file. `even` keeps one size. `picture` puts a cover, a still or a photo behind the words, soft and dark; use one the user may use. The word being sung is in the accent colour; words already sung keep the text colour.

The single-line fonts cover Latin-1. Polish letters they lack (ą ć ę ł ń ś ź ż and capitals) are composed from the base letter and the font's own acute and dot, with a drawn bar and ogonek; any other missing character stops the render with its name, and then `pop` or `karaoke` (full fonts) is the choice.

## Layers

The film is built in layers, each its own function in `page/film.mjs` with a switch, so a layer can be checked alone with `layers_off` (for example `{"layers_off": ["post", "beat"]}`):

| Layer | What it holds |
| --- | --- |
| `background` | the ground colour |
| `stage` | the light behind the words: haze, a lamp that finds a new place for every line and breathes on the beat, dust, the user's picture; on paper the fibres and daylight |
| `words` | the line's words as they appear (or wait, in karaoke) |
| `highlight` | the word being sung in the accent colour, drawn again on the glow layer so it blooms |
| `beat` | a small push of the whole line on every beat and a bigger one on each bar; the bar counter in `plotter` |
| `pen` | the glowing pen point of `plotter` |
| `post` | bloom, halation, aberration, vignette and grain; `post` takes overrides: `bloom`, `bloomThreshold`, `halation`, `ca`, `grain`, `vignette`, `glow`, `exposure`, `pictureDim` (0.17, how bright the picture is) |

How it maps onto FrameMotion's seven motion layers: plan and blocking are the pages and their cuts (`snap`); typography is the `words` layer and its layout; base motion is each word's entrance or writing; depth is the glow layer and the beat push; colour is the theme and accent; sound is the song itself, added in step 4; QC is step 5. A fix goes back to its layer, and the layers above it are checked again.

## Timing rules

- **Pages cut on the beat.** A line's page starts on the last beat at or before its first word (`snap` `beat`), on the last bar line (`bar`), or a short lead before the word (`none`), never after the word and never inside the previous line's singing. The last page holds to the end. The line before rises and thins out in a third of a second, under the new one.
- **Words follow the voice.** A word appears or is written exactly over its sung time; syllable times (`syl`, a list of `[start, end]`) are used when the timing has them. The beat drives accents (the push), not every word.
- **Safe area.** In 9:16 the words stay out of the top 14 % and the bottom 35 % and 90 px from the sides, so the platform's interface does not cover them; wider frames keep 10 % at the top, 14 % at the bottom and 7 % at the sides. The bar counter (no text) sits just above the words.
- **A frame is a pure function of time.** Any frame can be drawn in any order; the grain is seeded by the frame number.

## Settings

All settings are in the registry entry (`engines.json`, `lyric-sync`): `timing`, `look`, `stroke_font`, `font`, `theme`, `accent`, `background`, `setting`, `picture`, `snap`, `from`, `length` (0 runs to 1.5 s after the last word), `fps` (30), `uppercase`, `layers_off`, `post`, and `width` and `height` for the format. Without `timing` the engine plays its own short demo lyric (`demo/timing.json`, 120 BPM, four lines, one of them Polish).

## Limits

- Status `experimental`: rendered and checked in a Linux cloud sandbox in software rendering, all three looks in 16:9 and 9:16, on the demo timing only. A real song through `lyric_timing.py` and this engine end to end: NOT_RUN.
- The word timing is only as good as `lyric_timing.py`'s alignment; sung lines it flags must be checked by ear first.
- `--gpu` speeds up long renders; the film look is the same without it.
