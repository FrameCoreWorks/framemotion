# One film from several engines

A reel may be drawn by two, three or four engines: ink in water, then a chart, then a city map, then big type. That is often what makes it look expensive. It works when a viewer sees **one film that changes its medium**, and fails when they see a showreel of effects. This page is how to get the first.

Ask it for every reel, before the storyboard is fixed: *would one beat be stronger in another medium?* Often the answer is no, and one engine is the right film. When it is yes, say in the plan what the change means.

## Five rules

1. **A change of medium says something.** Quiet to loud, memory to today, inside to outside, idea to proof. Write the reason in a few words per change. No reason, no change.
2. **One lead, one or two guests.** One engine or family owns most of the film; a guest comes for the beat only it can do, and may return. Three media in 15 s is a lot.
3. **Something crosses every change.** The same dot, line, word, colour field or direction of travel is on both sides of the cut. The eye follows it and forgives the rest.
4. **Decide what colour carries.** Shrink the opening, turn and ending side by side as a [colour script](https://www.productiondesignerscollective.org/how-do-you-define-production-design-for-animation/). A cold room can warm up when a lamp opens. The power light, legend or brand mark should keep its meaning across the cut. Shared edges, light or grain can hold two palettes together.
5. **Test the seams first.** Look at both sides of every cut before any scene is polished. A weak seam changes the choice of engines, and that is cheap only at the start.

## The route

1. **Beats.** One line per beat: what the viewer sees and learns, and its seconds.
2. **Cast.** From `assets/engines`:

   ```bash
   python3 menu.py cast "a drop of ink falls into water" "listeners grow, one line graph" "a route on a city map" "the name, big letters" \
     --format 9:16 --seconds 3,4,4,2.5 --out plan.json
   ```

   It gives an engine per beat with at most three media (`--looks`), prefers engines that take the film's colours and frame, marks where the medium changes, chooses the frame rate and says why (tell the user, [frame rate](frame-rate.md)) and writes a draft plan. It ranks words, not pictures: swap freely, and build a beat yourself when none fits ([own engine](own-engine.md)); a finished MP4 or picture of any origin (HyperFrames, Remotion, Blender) is a scene too: `"clip": "beat.mp4"` or `"image": "still.png"`.
3. **Fill in** each scene's `params` (words, values, colours from `menu.py show <id>`), its `start` and the seams. The draft preserves scene colours. For a shared grade add `--look "GROUND,INK,ACCENT"` to the cast command with the film's actual hex values. This also enables grain, vignette and halation. Without a look, set carrier colours in hex or they default to white. Check chart keys after any recolouring.
4. **Sheet.** `node kit/compose.mjs plan.json --sheet seams.png` draws three moments of every scene and five of every cut, and prints a `Cohesion:` line for what still falls apart. Look at it, fix, repeat. This takes a minute or two; the film takes much longer.
5. **Film.** `node kit/compose.mjs plan.json --out film.mp4`, then the usual frame review.

### If a scene stops the render

A launch page checks its entire source film, including text outside the selected seconds. Check the named scene or layer. Automatic palettes adjust small-print colours in the stock type, shapes, chart, overlay and cartoon templates. Explicit `params.colors` remain yours. For a failed colour change, try `"recolor": false, "match": 0` on that source, inspect the result, then choose readable colours. Inspect the finished layer over the actual background as well.

For a draft only, `--allow-critique` accepts design failures. It still stops on changed pixels, broken pixels and unexpected solid frames. `--once` skips the repeat test and `--allow-flat` applies to the entire plan. Repair the source and rerun without overrides before approval.

## The plan

Everything in `film-plan/1` ([engine routing](engine-routing.md#rendering-the-film)) still works. These fields turn on the finishing pass:

| Field | What it does |
| --- | --- |
| `look` | `{"ground", "ink", "accent"}` as `#rrggbb`, optional `second`. Engines that take colours are drawn in them; the others are graded towards them by `match` (0 to 1, default 0.5; a scene may set its own). Over the whole film: `grain` 0.3, `vignette` 0.15, `halation` 0.15 (glow around bright edges), `paper` 0, `weave` 0 (a projector's drift). `"recolor": false` keeps every engine's own colours |
| `blur` | Moments averaged per frame, for motion blur in any engine (8 is usual, 0 is off). Work drawn "on twos" stays crisp. It multiplies the render time of a moving scene; a scene may set its own |
| `carriers` | Shapes that live above the scenes and cross the cuts: `{"shape": "dot"\|"ring"\|"bar"\|"image", "color": "accent", "keys": [[seconds, x, y, size], ...]}`; a key may go on with width, turn (degrees) and opacity. Places and sizes are shares of the frame |
| scene `layers` | More engines, clips or pictures inside the same shot: `{"engine", "params", "blend": "over"\|"screen"\|"multiply"\|"add", "box": [x, y, w, h], "key": "ground", "from", "to", "fade"}`. `"key": "ground"` makes the layer's background clear, so type from one engine stands on ink from another. Light on a dark ground: `screen` or `add`; ink on paper: `multiply` |
| `transition_in` | One of the seams below, with `duration` (0.3 to 0.6 s). A straight cut is still the default |

| Seam | Use it when |
| --- | --- |
| `match` (`from`, `to`: `[x, y, size]` of the subject in each scene) | the subject of one scene *is* the subject of the next: the strongest seam, use it first |
| `whip` (`direction`) | energy, a change of place; needs something moving on both sides |
| `zoom` (`at`) | going inside something |
| `iris` (`at`) | a reveal from a point: a dot, a button, a light |
| `ink`, `tear` (`at` / `direction`) | paper, print, handmade worlds. In a clean product film they look borrowed |

A seam can also be **a hand's gesture**: the engine `word-gestures` presses, swipes, types or drags a bar across, and the next engine's scene opens from that touch, live behind the glass. It gives the change of medium its reason in one word ([with other engines](word-acts.md#with-other-engines)).

Read a subject's place off the sheet: its centre and height as shares of the frame. For `match`, let a carrier in the accent ride from the first place to the second; the two together hide a complete change of medium.

## Pairs that worked, and why

Checked on frames of real renders:

| From, to | What crosses | Seam |
| --- | --- | --- |
| ink in water, line graph | the drop shrinks into the graph's first point | `match` + dot |
| line graph, city map | the last point becomes the start of the route | `match` |
| city map, big type | the pin lands as a letter of the name | `match` + dot |
| bar chart, flat shapes | sideways travel | `whip` |
| flat shapes, cut-paper morph | a flood of the accent colour opens | `ink` |
| cut-paper morph, photo collage | paper | `tear` |
| photo collage, big type | a dive into the clock's face | `zoom` |

Harder: photoreal 3D next to flat vector (give them the same light direction and a clip of the real thing on both sides), pixel art next to anything smooth (cut on a hit, never dissolve), two engines that both bring their own strong paper or CRT texture (turn one off).

## Before you call it one film

- Cover the words: do the scenes still look like one film? Shrink the sheet to a thumbnail and look again.
- Does every change of medium still have its reason in one short sentence? If you have to explain it, cut the guest.
- Is the brightness on both sides of each bare cut close, or is the flash on a hit in the sound?
- Do things accelerate alike in all scenes? Springs next to linear moves read as two authors: change `speed` or pick the calmer engine.
- Sound is the cheapest glue: one bed under all the scenes, and one sound that lands on each change.
- Then step aside and compare with the one-engine version of the same film. Keep the mix only when it wins.

What the finishing pass cannot do: it does not relight a scene, change an engine's drawing or fix two different senses of timing. Those are choices of engine.
