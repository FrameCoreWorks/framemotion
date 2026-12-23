# Excalidraw sketch (a way of the whiteboard engine)

Your own drawing from [Excalidraw](https://excalidraw.com), drawn on stroke by stroke the way a hand draws it on a whiteboard, then held. It is a second way of the `lemo-whiteboard` engine (registry `method_of`): the whiteboard film draws a scene written for it; this way draws the drawing you made yourself, in Excalidraw's own sketchy look. FrameMotion's own renderer, inspired by Excalidraw ([excalidraw/excalidraw](https://github.com/excalidraw/excalidraw/tree/a0d99e7191a5a0c6c08268c7a3742a36bb5c0fe6), MIT, `LICENSE` here): it reads the saved file and draws every element with the same seeded [rough.js](https://github.com/rough-stuff/rough) lines and [perfect-freehand](https://github.com/steveruizok/perfect-freehand) strokes Excalidraw uses, so the drawing looks as it does in the editor.

```bash
node kit/render-engine.mjs --engine lemo-whiteboard --params '{"way":"excalidraw-sketch","file":"/path/to/diagram.excalidraw"}' --frames all --once --out sketch
node kit/render-engine.mjs --engine excalidraw-sketch --params '{"width":1080,"height":1920,"length":12}' --frames 0,180,359
```

## Your drawing

In Excalidraw: menu, Save to... (or Export, "Save to disk"): a `.excalidraw` file. Pass its path as `file` (absolute, or relative to the engines folder). Only that file is copied into the render; images you placed in the drawing travel inside it.

What is drawn, in the drawing's own order (a text inside a shape is written right after its shape):

| Element | How it appears |
| --- | --- |
| Rectangle (sharp or rounded), diamond, ellipse | the outline drawn on, then the fill: hachure and cross-hatch lines drawn on, a solid fill faded in |
| Line, arrow (straight or curved), arrowheads | drawn from start to end; arrow, bar, dot, circle, triangle and diamond heads |
| Free drawing | grows point by point along your stroke, with its pressure |
| Text | written letter by letter, in Excalifont (the hand-drawn faces) or Inter (Helvetica, Cascadia, Liberation) |
| Image | faded in |

Colours, stroke widths, dashed and dotted lines, roughness ("sloppiness"), opacity and rotation come from the file. Frames, embeds and deleted elements are left out. Polish letters work (Excalifont's Latin Extended-A subset is bundled).

## Timing and framing

- Each element takes time in proportion to how much there is to draw (about 28 letters a second for text); a 0.4 s lead before the first line and a 1.5 s hold on the finished drawing. `length` fits the whole into that many seconds instead.
- The whole drawing is fitted into the frame's safe area from the first frame (16:9: 7 % at the sides, 8 % top, 10 % bottom; 9:16: 12 % top and 22 % bottom, clear of a platform's bar and captions), with a gentle push-in while it is drawn and none after.
- `camera`: `auto` (default) keeps that view while the drawing fills the frame well. A wide drawing in a tall frame would be a small strip, so there the camera stays near the pen, crosses the board with it, and shows the whole drawing at the end (`close`; about a second longer, and half a second for each move). `whole` never moves.
- A line is drawn stroke by stroke with the pen at its end: outline first, then the fill.
- `background` (#rrggbb) replaces the file's background colour.
- `ground`: `board` (default) is grained paper of that colour under a lamp, and a pen draws the lines, takes the ink of each element and leaves when the drawing is done; `plain` is the flat colour with no pen.
- Lay the drawing out for the format: a wide diagram in a 9:16 frame fits by shrinking, and its small text can become too small to read on a phone. The page reports the smallest letters on screen (`window.EXCALIDRAW_SKETCH.minTextPx`) and warns under about 28 px at 1080 wide; then rearrange the drawing taller, or write larger.

Checked 2026-11-29 on a Mac in software rendering: the bundled example at 1920x1080 and 1080x1920, every half second of the film, every frame the same when drawn twice and in any order, no outside requests.

## What is here

- `page/`: the page and `sketch.mjs`, the renderer (FrameCore Works, Apache-2.0).
- `examples/idea-to-film.excalidraw`: FrameMotion's example drawing (boxes with three fill styles, arrows, an ellipse, free drawing, dashed line, text).
- `fonts/`: Excalifont, Latin and Latin Extended-A subsets, unchanged from the Excalidraw repository, with the font's licence (SIL Open Font License 1.1) in `fonts/OFL.txt`.

rough.js 4.6.4 and perfect-freehand 1.2.0 are npm dependencies of the engines folder (`npm ci`), not copied here. The `excalidraw` builder in `../engines/kit/builders.mjs` checks the file (an Excalidraw drawing with at least one element) and builds the page.
