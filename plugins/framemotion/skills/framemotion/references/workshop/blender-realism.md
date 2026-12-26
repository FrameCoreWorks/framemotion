# Blender pictures that look photographed

Craft notes for a shot built in Blender: what makes it look computed, how to fix it, and what the quick engine must be told. Read them with [3D and Blender](3d.md) and, for a photoreal scene, its [order of work](blender-photoreal-layers.md). Tools: [Blender scene tools](../../assets/blender-scene/README.md).

Source: condensed and reworded from the [Blender motion graphics skill](https://github.com/Hash-7777/Opus-5.6_blender_motion_graphics_skill) by Seif Hashish (MIT) at commit `59b40dd2461ab8be1f604b3dc1d5b9af7e0ca843`. The numbers are its author's experience; what FrameMotion has tried itself is in the tools' README. Treat the rest as starting points to check on a frame.

## Look, object, fix

Draw the start, middle and end small, write down what a photographer would object to, and fix the worst first.

| Seen | Fix |
| --- | --- |
| Metal looks like grey plastic or painted card | It has nothing to reflect: a bright card and a dark one behind the lens, a warm wall, a strip of light |
| Everything looks like a toy that should not | Wrong size, saturated paint, light from everywhere. True size, one lamp doing the work, colours down |
| Boxes look like pillows | The flat faces are shaded round: flat faces flat, only the bevel smooth |
| Shadows are only soft smudges | One small, far light through something with a shape (a window, a branch), plus the weak wide one |
| Fine texture vanished from the soft parts | The denoiser ate it: accurate prefilter, more samples, and texture in the colour, not only in the bump |
| Glare over a label or a screen | A rougher face, or move the lamp; not the label |
| A lamp comes on and little changes | Bring a wall or a table nearer to it, let the shade glow, lower the room light |
| A thing hangs without support | A rod under its centre of weight, a hinge, a cable; what touches needs a contact shadow |
| A copy at another size looks rough | Bump height is in true metres: shrink it with the copy |
| Lines or dots crawl | A pattern finer than two pixels: enlarge it or draw at the size it is shown |
| The lens cuts through a wall when close | Animate the camera's clip start with the distance |

## Things that move

- Things obey gravity ([`physics.py`](../../assets/blender-scene/physics.py)); cameras and lettering obey easing. A stone that eases to a stop floats.
- A knock goes somewhere: what lands shakes what it lands on. Keep one list of contacts (when, how hard) and feed the picture and the sound from it.
- **A hand that holds.** A grip is two surfaces that touch. Bring the hand down along the thing's own axis, set the gap to the thing's width less half a millimetre, and close with a small stop. A thing that turns is held at the two points it turns about.
- **An arm that reaches.** Solve the joints from where the fingers must be, on every frame. When it falls short, the body stands too far away: move the body, not the target.
- **A machine or robot** is judged by its joints and its hand. A seam follows the shell's round section; each joint has a sunk cap; lights share one material, so a colour can mean a state. Look at it from four sides before it goes into a film. A machine stops hard, rocks once and trembles faintly while it holds.
- **Going deep into something**: shrink the distance to the target by the same share every frame. A straight move in metres crawls at first and crashes at the end.
- **Taken apart**: true parts, each along the way it would really leave; the gaps twice what looks right on paper; home again last one first, faster and faster.
- **A loop**: whole turns and whole sine waves over the length, or work out the end state first and start from it.

## Many things, cloth

- Thousands of parts are one mesh whose points are rewritten before each frame. Such a mesh has no motion blur from its keys; a part that starts over at the top smears across the frame, so hide it for that frame.
- Cloth: solve it once, save the points, play them back. When it explodes it was moved too fast: slow the body, raise the air damping to 2 or 3, use a finer net, let it lie still for 20 frames first.

## The quick engine (EEVEE)

EEVEE draws a frame many times faster on a graphics chip and must be told what Cycles finds by itself. `NOT_RUN` by FrameMotion so far.

- **Reflections of what is out of the picture**: a sphere light probe near shiny things; a plane probe on still water or a polished floor.
- **Bounced light**: a weak, wide light where the bounce would leave. If it sits inside an object, turn its shadow off.
- **Thin porcelain, paper, leaves**: let them emit a little; light passing through comes out as grain.
- **Stripes on walls, or light through them**: the log says `Shadow buffer full`. Enlarge the shadow pool, or take shadows from lamps nobody sees.
- **Haze**: each lamp has its own strength in it (volume factor); a strong sun turns a black sky grey, so give it little.
- Then draw one frame with each engine, side by side, and correct the quick one until the difference no longer matters.

## Time

- Measure every shot, not one easy one, and not its first frame, which prepares the materials: [`render_plan.py`](../../assets/blender-scene/render_plan.py). Say the number before starting.
- Cost, in order: samples, pixels, procedural surfaces (each bump is worked out three times). With ten lamps the shadows can be most of the time. When a frame is slow, switch one thing off at a time and measure; do not guess.
- One heavy render at a time. When pictures get slower and slower, memory has run out.
- Change nothing in the scene or its tools while it is being drawn, or the film has two halves. Write each frame to a temporary name and rename it when complete, so a stopped render goes on without half files.
- Afterwards run [`lone_frame.py`](../../assets/motion-quality/README.md#lone-frame-check) on the frames.
