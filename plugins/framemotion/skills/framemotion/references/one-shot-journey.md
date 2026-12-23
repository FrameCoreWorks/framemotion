# One shot, one journey: the film as a single 3D take

Read this when a film should feel big: a launch, a brand film, a "wow" reel, any brief where the first idea is a row of cards with words on them. One camera, no cuts, a place with depth, and a reason to travel through it. It is the kind of film a ready engine cannot give, so it is [written for the film](own-engine.md) in three.js; engines can still supply single shots.

## The idea comes first

1. **A journey with a reason.** Someone or something carries one thing from A to B, and B explains A. Worked example: a phone comes apart, its circuit board is a city at night, a courier drives a small light through it, and the light turns out to be one heart sent in a message. Test it: say the film in one sentence without naming a technique. If the sentence is dull, no light will save it.
2. **A change of scale or meaning** half-way ("the board is a city"), seen in the shot itself, never in a caption.
3. **Few words.** One line at the start, one at the end. The picture says the rest.
4. **The camera pushes in or travels, then holds** 1 to 1.5 seconds on the last picture. It never drifts backwards: check the distance to the target frame by frame, because a follow camera that overshoots reads as a zoom-out.

## What makes it look expensive

| Layer | What to do | The mistake it prevents |
| --- | --- | --- |
| Light | A dark key colour, two or three light colours at most, light that comes from things in the picture (windows, lamps, signs, the hero) | an even grey studio |
| Depth | Something close, the subject, something far; haze that takes the colour of the sky | a model on a table |
| Life | Windows with rooms behind them, traffic, steam, people as small dark shapes. Each a pure function of the time, as an instanced mesh | an empty set |
| Ground | Wet or polished: a mirrored copy of the scene under a half-clear floor, or a second render from below | objects that float |
| Lens | Bloom on what is brighter than white, motion blur (`--blur 8`), a little grain. Depth of field only when it hides nothing the story needs | a computer picture |
| Sound | Music written for the film, its hits on the picture's turns: [own sound](own-sound.md) | a track laid over it |

**Rooms behind windows, without modelling one.** In the wall's fragment shader take a grid over the wall, treat each pane as the open front of a box, and follow the view ray to the box's back, side or ceiling: `tt = (step(0, d) - hp) / d`, the smallest of the three is the surface that is seen. Give each room its own light from a hash of its cell, blinds in some, a dark figure in a few. Pass the building's own number as a `flat varying`, or rounding turns it into noise.

**Bloom that keeps the brand's colour.** Render the scene normally. Render it again at half size into a half-float target with the brand-coloured paint dimmed, keep what is brighter than white, blur it twice and add it on top. `reels-engine/framemotion/dusk.js` does this in about 25 lines.

## Build and check it in this order

1. Grey boxes and the camera path only. Watch it as a contact sheet every half second: is the story there?
2. Light and materials on three control frames: the hardest picture, the hero, the ending. Show them before the rest is built.
3. Life, lens, words, sound, in [layers](layered-work.md) with a switch each.
4. Look at every turn of the camera frame by frame: walls the camera passes through, a light that blinds the lens, two surfaces that flicker over each other (move `camera.near` out), signs that mean nothing.
5. Measure one frame, multiply, then render. A 15 second film of this kind took about 450 frames at 1080×1920 on a processor without a graphics card.
