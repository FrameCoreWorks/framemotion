# The picture of an engine: light, matter, air, camera, colour

Numbers and recipes for making an engine's picture look intended instead of computed. They are starting values: set them, look, change one thing at a time. Building, time and checks: [building an engine](engine-building.md).

Contents: [Order](#work-in-this-order) · [Light](#light) · [Materials](#materials) · [Air](#air-fog-smoke-glow) · [Water](#water-and-reflections) · [Films, drops, tears](#thin-films-drops-and-tears) · [Particles](#particles) · [Camera](#camera) · [Colour](#colour-and-finish) · [2D](#the-same-ideas-in-flat-work) · [Detail](#where-realism-comes-from)

## Work in this order

1. **Composition in grey.** Plain grey objects, no texture, final camera. Is the subject the first thing seen? Is there a big, a middle and a small shape? If grey is dull, materials will not save it.
2. **Light in grey.** Still no colour. The form must read from light alone.
3. **Materials**, one at a time, on the final light.
4. **Air and depth.** 5. **Motion.** 6. **Grade.**

Each step has a switch in the starters (`layers_off`: `material`, `light`, `fog`, `motion`, `look`), so you can always go back and look at the one below.

## Light

- **One lamp tells the story** (the key), from the side or slightly behind, 30° to 60° above. Light from the camera flattens everything.
- Ratio of key to fill: 2:1 friendly, 4:1 product, 8:1 or more night and drama. Beginners fill too much. Let a side go dark.
- **A rim** from behind separates a dark subject from a dark ground: narrow, and in a colour other than the key's.
- **Size is softness.** A big near lamp gives soft shadows, a small far one hard ones. The starters move the lamp to another point of its area for each sub-frame, which averages to a true soft shadow. A shadow is sharp where the object touches the floor and softer away from it.
- **Shiny things show the room, not the lamp.** Metal and glass need something to reflect: large bright panels in a dark room, long strips along the edges, and black between them. Edit the shape of the panels in `studioLight`, not the material. An empty environment makes chrome grey.
- Colour of light: candle `#ff9b45`, tungsten `#ffc58a`, daylight `#ffffff`, shade and sky `#bcd3ff`. A warm key with a cool fill, or the reverse. Two temperatures are enough.
- Light falls with the square of distance. In your own shader write `power / (r² + size²)`; the second term keeps it finite inside the lamp.
- Do not light everything. The eye goes to the brightest edge with the most contrast: put the subject there, and let the corners fall away.

## Materials

Metalness is 0 or 1, never between, except dirt on metal. Nothing real is pure black or white: keep base colour between about 0.03 and 0.85 (linear).

| Material | Base (sRGB) | Metal | Roughness | Also |
| --- | --- | --- | --- | --- |
| Matte plastic, rubber | any, dark `#26262a` | 0 | 0.6–0.8 | |
| Lacquer, painted product | saturated | 0 | 0.4 | `clearcoat` 1, its roughness 0.05–0.1 |
| Polished steel | `#c4c7cb` | 1 | 0.12–0.25 | brushed: stretch the roughness noise along one axis, `anisotropy` 0.6 |
| Gold / brass / copper | `#ffd27a` / `#d2a75a` / `#f0a58c` | 1 | 0.2–0.35 | |
| Clear glass | `#ffffff` | 0 | 0–0.05 | `transmission` 1, `ior` 1.5, `thickness` the true size; the path tracer when it is the hero |
| Ceramic | `#ece6da` | 0 | 0.3 | `clearcoat` 0.6 |
| Fabric | mid tones | 0 | 0.9 | `sheen` 1, sheen colour a lighter version |
| Paper, plaster | `#e9e4da` | 0 | 0.95 | fine bump; edges slightly lighter |
| Skin, wax, leaf | | 0 | 0.45 | light comes through: warm colour in the shadow edge, brighter from behind |

- **Break the evenness.** Vary roughness by ±0.08 with large soft noise and add fine noise on top. Finger marks and wear live in roughness, not in colour.
- **Round every edge.** A radius of 1 to 3 % of the object catches a line of light; a perfectly sharp edge looks like a diagram.
- **Leave gaps between parts.** A dark line of a few thousandths says "assembled".
- Textures at the true scale: wood grain of 2 mm on a table, not of 5 cm.
- Every non-metal turns into a mirror at a grazing angle (Fresnel): `f0 + (1 − f0)·(1 − cos)^5` with `f0` 0.04, for water 0.02. Own shaders without it look like plastic toys.

## Air: fog, smoke, glow

- Air makes depth. Mix the colour with the air's colour by `1 − exp(−distance · density)`; start at a density where the far end of the scene is half gone.
- The air has the colour of the light behind it. Grey fog over a warm night looks like a veil on the lens.
- A lamp in fog: a small hot core plus a halo of `k / (r² + s)` round the closest point of the ray, cut at the surface the ray ends on (`lamps` in the shader starter). Light shafts: the same summed along the ray at 16 to 32 steps with a shadow test, the start shifted by a random part of a step per pixel.
- Smoke and cloud: `fbm` noise warped by another noise, denser below, lit from one side (compare density towards the lamp: less means brighter). Move it by shifting the noise coordinates slowly in one direction and its third axis with time.
- Bloom is only for what is truly brighter than white, at 3 to 8 %. Glow on everything is a filter.
- For large real smoke or ink, the `fluid-*` engines are ready.

## Water and reflections

- What sells water is its **slope**, not its height: sum 5 to 8 sine waves in different directions, each shorter and lower than the one before (frequency × 1.7, slope × 0.85), and turn the surface normal by it. Speed follows size: `sqrt(9.8 · frequency)`.
- Reflect the ray, look up the sky and the lamps in that direction, multiply by Fresnel. Lamps become broken vertical columns by themselves. If they are not, the slope is too small or the camera too high.
- Far waves are smaller than a pixel: calm the slope with distance, or they sparkle.
- Deep water is almost black with a trace of green-blue. Nearly all its colour is reflected.
- Wet ground is the same with a much smaller slope, roughness broken by noise into puddles, and the ground darkened by about half.
- In three.js a flat mirror is the scene drawn again from below the floor (`Reflector`), blurred with distance; for a studio floor a low roughness and good panels are usually enough.

## Thin films, drops and tears

Soap bubbles, oil on water, coated glass, splashes, a sheet that rips.

- **A thin transparent shell is seen by what it reflects.** Alone in the dark it is invisible: give it a bright window or a glowing horizon to mirror. It has two walls, so there are two pictures: the front one upright, the back one upside down. The middle stays clear, the rim (Fresnel) carries the colour.
- **Interference colour** comes from the wall's thickness `d`: light of wavelength `λ` returns with `sin²(2π · n · d · cosθ / λ)`, `n` 1.33 for soap. Sum it over at least 12 wavelengths from 400 to 700 nm; with three (red, green, blue) thick walls get false stripes. Up to about 30 nm the wall is black, 100 to 600 nm gives strong colour, above 1000 nm pale pink and green.
- Life in the film is a slow stir of the thickness (`curl` noise) and drainage: thinner at the top with time, so bands crawl downwards.
- **A drop is a lens:** it shows the picture behind it upside down and smaller, with a dark rim and one hot point on the lamp's side. Sample the scene's target at `uv - normal.xy · size`. Below about 6 pixels a dark and a light half are enough.
- **A burst or a tear is an edge that travels.** Take the distance from the first hole along the surface, add noise so the edge is ragged, and cut where `distance < speed · (t - start)`. The rim is thick and bright. Drops are born **on** the edge at the moment it passes, with the edge's speed and a little outwards, then fall. A bubble is gone in about 0.1 s of film time (two or three frames); anything longer is slow motion and should look chosen.
- What falls answers below: a ring on the water when and where each large drop lands, worked out from its own flight.

## Particles

- Give them a cause and a moment: sparks leave where metal hits, dust rises where a box lands. Constant drifting dots are decoration.
- Three sizes: many tiny, some middle, a few large and out of focus near the camera. Equal dots look like a pattern.
- `drag` decides the material: 0 stone, 1 to 2 sparks and drops, 3 to 5 confetti and dust, with a terminal drift from `gravity / drag`.
- Fast ones are streaks: draw a line from the place a shutter earlier to the place now, brightness divided by its length.
- They end by shrinking or cooling (white, yellow, orange, dark red), never by switching off.
- Rain: long thin streaks, almost invisible in front of dark, bright in front of lamps; three depths with different speed; splashes on the ground where they end. Snow: slow, large sideways drift, no streaks.
- More than about 5,000: points in one buffer, their place worked out in the vertex shader from the seed and `uTime`.

## Camera

- Field of view (vertical): 20° to 28° product and portrait, 35° to 45° room, above 60° only to exaggerate. Wide and close distorts; long and far looks expensive.
- `fitDistance({width, height, fov, aspect, fill})` places it so that the subject fits both 9:16 and 16:9.
- Choose one move for a shot: push in 5 to 15 % of the distance, or a turn of 10° to 30°, or a slow rise. Ease in and out over the whole shot, then hold. No pull back in the middle.
- Look a little above the subject's middle; keep the horizon off the middle of the frame.
- Depth of field: focus on the near edge of the subject, not on its centre. `aperture` 0.005 to 0.02 (metres) for a product 1 m away. If the subject itself is soft, halve it. Highlights out of focus must be discs, which only averaging over a lens gives; a blur filter does not.
- Hand-held life: `createShake` at 0.5 to 1 Hz, under 0.3 % of the distance. More looks like an accident.
- Something close to the lens, dark and out of focus, gives scale to any room.

## Colour and finish

- Calculate in linear light, show in sRGB. The order at the end is fixed: exposure, bloom, tone curve, contrast and tint, vignette, grain. One tone curve only.
- A palette of one ground, one ink and one accent, the accent on less than a tenth of the picture. Shadows lean to one hue, lights to another.
- Blend colours with `mixColor` (OKLab): blending hex values gives a grey middle.
- Expose for the lights: only lamps and glints reach white. A night picture still needs a few real whites and most of the frame above pure black.
- Vignette 0.15 to 0.3, contrast 1.02 to 1.08, grain 0.01 to 0.02. If you can name the effect when you look, it is too strong. Chromatic aberration: almost never.
- Check the picture small (200 px high) and in grey. If the subject is lost there, fix light or composition, not the grade.

## The same ideas in flat work

- Depth without 3D: overlap, size, three planes moving at different speeds (1 : 0.6 : 0.3), and air (far planes lighter and lower in contrast).
- One light direction for all shadows. A paper shadow is two shadows: a tight dark one (1 to 3 px) and a wide soft one offset away from the lamp; both grow as the sheet lifts.
- Texture that sticks to the object moves with it; grain over the whole picture changes every frame. Hand-drawn lines "boil" when redrawn from a new seed 8 to 12 times a second, not 30.
- Shapes with character come from small irregularity: corner radii that differ, lines whose width varies by a tenth.

## Where realism comes from

In the order of what they give for the work: a soft contact shadow; reflections of something real; uneven roughness; rounded edges; a lens (depth of field, shutter); air; one small thing that is not perfect. More polygons come last.

Before you call it finished, compare with a photograph or a film frame of the same subject, side by side, and write down the three biggest differences. Fix those three.
