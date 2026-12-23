# Window engine

A finger writes on a fogged window. Water gathers at the edges of the letters and runs down, a hand wipes the pane clear and shows the street outside, breath closes it again and the next page is written. For a song's line, a message, a teaser, a title, a date, a goodbye.

Everything is worked out per pixel from the time asked for: about a second a frame at 1080 x 1920 without a graphics card. Any format.

```bash
cd ../engines
node kit/render-engine.mjs --engine fogged-window --frames 0,60,120 --out frames \
  --params '{"pages": ["na błysk"], "doodles": ["heart"], "light": "dusk", "ending": "stay"}'
```

| Setting | Use |
| --- | --- |
| `pages`, `doodles` | what is written and drawn, page by page. One to four words read best; a page that would be too small is refused. Doodles: `heart`, `smile`, `star`, `sun`, `house`, or a one-line SVG path in a box of 100 x 100 |
| `write_at` | the second at which each page starts, for a song's bars; the hand then wipes 2.3 s before the next one |
| `hand` | `script`, `readable`, `tech`, `felix`; all have Polish letters |
| `light`, `lamp_colors` | `night`, `dusk`, `dawn`, and the lamps in the film's own colours |
| `picture` | the user's own place behind the glass: a shop window, a stage, a face. Dark pictures with small lights work best; in a pale one the letters are quiet |
| `hits` | beats on which the lamps flare |
| `wipe`, `ending` | `clear` ends on the view, `stay` on the last words, `fog` closes the glass so that the film can loop |
| `finger`, `runs`, `focus`, `push`, `seed` | width of the finger, amount of water, blur of the view, camera, another roll of the dice |

`engine.events` names the moments that want a sound: the finger (a wet squeak), the hand, the breath.

**Look at:** the first page at full size (is every letter open?), the moment in the middle of the wipe, the last frame. The letters sit in the safe area for text; in 9:16 the lower third stays empty for the app's own buttons.

**Goes well with** ink, paper and big type: the wipe is a strong change of medium. In a film from [several engines](../../references/mixing-engines.md) let the lamps take the film's accent (`lamp_colors`).

The page and its shaders are FrameCore Works' own (Apache-2.0). The single-line letters and their layout are read from the [lyric-sync engine](../lyric-sync-engine/README.md) (MIT and SIL OFL notices there).
