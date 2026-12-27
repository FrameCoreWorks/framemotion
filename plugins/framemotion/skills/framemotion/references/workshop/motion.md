# Motion: process, language, curves and values

Exceptions: [decision table](decisions.md). Values are starting points at 60 fps; confirm them on a frame test.

**Process.** Brief, style frames, animatic, blocking (poses and timing), curves, polish and render. Block with simple shapes and the leading sound. Bring effects in during polish.

**Plan before code (motion contract).** Mark the changes, their cause, the movement between them and any holds in frames. Choose curves by what starts and stops. Name what carries across a cut if there is one.

**Principles.** One point of attention can have several parts in motion. Let the eye follow their connection. Give motion a meaningful origin and keep the meaning of an accent colour.

**Curves.** Enter power2/3.out, `cubic-bezier(.33,1,.68,1)` or `(.25,1,.5,1)`; dramatic reveal expo.out `(.16,1,.3,1)`; travel between states `(.65,0,.35,1)`; exit `(.32,0,.67,0)` at 60-75% of the enter time. Linear only for constant processes. After Effects' Easy Ease `(.333,0,.667,1)` is too soft.

**Durations at 60 fps.** Label 16-24 frames, headline line 24-40, logo or title 40-90, travel 40-80, scene transition 20-40. Stagger: letters 2-4, words 4-8, lines or blocks 8-16. The whole cascade is shorter than the move itself.

**Weight.** Try a 4–6 frame preparation. Compare the last two frame intervals. When a load lands hard, widen the spacing up to contact and let the support give. For a careful placement, narrow it. Try the [motion tools](../engine-building.md#motion). A spring can settle a flexible part (stiffness 120, damping 20, mass 1).

**Meaningful stagger order.** Reading order, from the centre (burst), from the point of contact, from the base (bars from the axis).

**Type in motion.** A line mask about 1.3 times the font height (descenders g j p y stay whole); accent a word after the line is read (colour, weight, scale 1.04-1.08); numbers in tabular figures; rest positions on whole pixels.

**Camera.** The default is one push-in per beat (0.4-0.55 s), then a hold, with no zoom-out in between. Compare the view at the start and at the end. A dolly separates near and far planes. A crop can isolate a detail. Hold the view when the relative positions are the evidence.

**Effects and order.** Masks, then effects, then transforms; a blur above a scaled layer keeps its radius; in code nesting decides (an outer filter applies after an inner transform). Finishing stack: grade, glow, aberration or distortion, vignette, grain. Motion blur: 180° shutter, samples from -90° to +90°. Fractal noise: animate evolution, not the seed. Morph: the same number of points and the same first vertex (flubber, MorphSVG). Gooey: blur 20-40 px plus an `feColorMatrix` alpha row `0 0 0 18 -7`.

**Rhythm.** For a straight pulse from zero, cue = round(beat × fps × 60 / BPM). Line up contact with the sound attack. For a played rhythm, take the offsets from the player. Prepare a change early, or hold through an expected beat. At most three full-frame flashes per second.

**Defects to catch.** Competing leads, identical intervals by accident, text moving during a read, a word cut by a mask, drift instead of pace, a lost result or broken loop, a photo’s background rectangle, jitter from fractional positions.
