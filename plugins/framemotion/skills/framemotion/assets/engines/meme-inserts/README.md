# Meme inserts engine

FrameCore Works' own engine (Apache-2.0, no third-party code). It draws short meme-style reaction inserts on a canvas: words that slam in, a caption meme, a "3 hours later" card, focus lines, pixel sunglasses, a doom vignette, a pointer label, question marks and the record-scratch freeze. Overlays keep their alpha, so they go on top of the user's footage in FrameCut or a composition. Nothing copies a known meme's picture, character or film still: these are generic reaction devices in our own drawing, safe for client work.

When to use it, and how it fits with clips from outside sources (Vlipsy and others): [meme inserts](../../../references/meme-inserts.md).

## The inserts

| `insert` | What it does | Length | Text | Sound cues (s, kind) |
| --- | --- | --- | --- | --- |
| `slam-text` | solid block letters slam in at `x`,`y` with a shake, splinters and speed lines, hold, snap away | 2.0 s | `text` (default "WAIT WHAT?!") | 0.12 impact, 1.82 whoosh |
| `impact-caption` | top line and bottom line in heavy outlined capitals, each popping in | 2.6 s | `text` top, `text2` bottom | 0.0 pop, 0.7 pop |
| `time-card` | full-frame comic card ("3 HOURS LATER") on turning rays: a clock whose hands race on and brake to a stop; covers the frame | 2.2 s | `text` | 0.0 whoosh, 0.3 pop |
| `focus-lines` | anime focus lines close in on `x`,`y` and flicker | 1.6 s | optional `text` under the point | 0.0 riser |
| `pixel-shades` | pixel sunglasses slide down onto `x`,`y` (the eyes) and land with a bounce; a glint runs over the lenses | 2.6 s | optional `text` below after the landing | 1.0 click |
| `doom-vignette` | edges close in dark and red on two heartbeats, veins swell in from the sides, the face stays free, around `x`,`y` | 2.0 s | optional `text` near the bottom | 0.05 boom, 0.65 boom |
| `pointer-label` | a hand-drawn arrow draws itself to `x`,`y` and a marker label pops | 2.2 s | `text` (default "THAT'S ME") | 0.0 whoosh, 0.45 pop |
| `question-marks` | three question marks pop around a head at `x`,`y` and wobble | 2.2 s | `text` (the mark) | 0.0, 0.18, 0.36 pop |
| `record-scratch` | white flash, a frame border, a record dragged back by the needle, a typed "*record scratch*" label and a second line | 2.6 s | `text`, `text2` | 0.0 scratch, 0.9 click |

Every insert holds its words for at least 1 s before the 0.18 s exit, and text stays inside the platform safe area (9:16: the top 14 % and the bottom 35 % stay free; 16:9: 10 % and 14 %). Long words shrink to fit two lines. The Permanent Marker face of `pointer-label` has Latin letters only, so text with other letters (Polish included) is lettered in Anton.

## Settings

`insert`, `text`, `text2`, `x` and `y` (0 to 1, the target point: a face, the thing pointed at), `scale` (shades and question marks), `accent` and `ink` (`#rrggbb`), `background` (`transparent` by default; a colour for a preview), `length` (0 keeps the insert's own), `fps`, `seed`, plus `width` and `height` (1080×1920 by default; any format).

## Render

```bash
node kit/render-engine.mjs --engine meme-inserts --frames all --out frames \
  --params '{"insert":"pixel-shades","x":0.48,"y":0.31,"text":"deal with it"}'
```

For an overlay on footage, keep the alpha: encode the PNGs to ProRes 4444 (`.mov`), never H.264, as [the engine contract](../../../references/engine-contract.md#from-frames-to-a-framecut-motion-request) shows, and hand it to FrameCut with its frame position. `time-card` covers the frame and may go to H.264.

## Sound

The page lists its original cues in `window.__framemotion.cues`. The renderer reports in-range cues at the playback speed in `sound.events`. Add `pop` and `scratch` separately because the generated `footage.py` arguments omit those two sounds. Lay them with the usual tools, offset by the insert's start in the edit: `impact`, `whoosh`, `riser`, `boom`, `pop` and `click` are designed by [`motion-sound/sound.py`](../../motion-sound/README.md), or taken as recordings from the [SFX library](../../sfx-library/README.md) (`impact/`, `ui/` clicks); `scratch` is a short recording (`interface/glitch_002.ogg`) or a designed reversed whoosh. A meme insert's sound is short and loud for one beat: duck the music under it by about 6 dB and keep the true peak at or below -1 dBTP.

## Checks

Frames repeat byte for byte in any order (`tests/meme-inserts.test.mjs`); the first frame of an insert may be empty by design (`flat_frames`).
