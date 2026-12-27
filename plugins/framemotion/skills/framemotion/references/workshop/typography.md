# Kinetic typography and readability

Motion in general: [motion](motion.md). Exceptions: [decision table](decisions.md).

**Techniques: when to use them and when not.**
- Letters with physics (mass, gravity, collisions): a hero word, never text to be read. Simulate with a fixed step (Verlet or GSAP Physics2D) instead of hand-made bounces that break the logic of gravity.
- A letter morphing into an icon or object: logos and identities. Paths with different point counts must be matched (GSAP MorphSVG), or the shape twists.
- Variable-font axes (wght, wdth, slnt, opsz): "breathing" and accents instead of scale. Only real variable fonts and smooth interpolation, never a jump between classes.
- Split, slice, shard: energy, music videos, promos; not for a serious subject.
- Typographic masks (image inside letters, letters as a shape): editorial, fashion, titles; not with thin typefaces.
- Text on a path and handwriting: always draw linearly at a constant pen speed (time proportional to path length).
- Scale contrast (one word across half the frame plus small text): a poster in motion. The big word either has breathing room or deliberately leaves the frame.
- Echo and repetition of a word: an action verb, rhythm.
- Reflowing layout (text pushes text, FLIP technique): UI and grids; a spring without wobble.
- Procedural waves and distortion: backgrounds, identities; not where hitting the beat matters.

**Letters that survive compression.** MP4 stores colour at half resolution (4:2:0), so thin text in a saturated colour on a dark background smears. Accent text needs a heavier weight and contrast of lightness, not only of hue. No hairline typefaces. Tighten tracking when scaling up (or use the opsz axis). No faux bold or italic. Load fonts before the animation starts (`document.fonts.ready`). Scale from the point matching the text alignment.

**Readability.** Give the whole phrase one continuous [reading hold](../motion-craft.md#readable-holds). At 120 BPM one new word per beat is two words per second, but the hold starts when the last one lands. Keep data and labels steady during a comparison. Break lines by sense, aiming for up to two lines of 42 characters. At 1080 px wide start with a 72 px headline, 42 px body and 36 px small print.

**RSVP (the exception to the reading clock).** Fast single words on the beat, always centred, no camera motion or sliding. Only in a music video or hype film, never for content the viewer must remember, because comprehension drops at speed.

**Sync with music.** Choose the syllable or note the viewer should feel. Start the travel early so the letter meets its mark on the attack. A slow vowel may stretch with the sound. Check the actual onset, which can precede the loudest peak.

**Fonts with commercial licences (OFL or Apache).** Space Grotesk, Bricolage Grotesque (variable, opsz), Space Mono, JetBrains Mono, Inter, Familjen Grotesk, Sora, Roboto Flex, Bebas Neue, Red Hat Display, Hubot Sans, Oswald, Montserrat; Fontshare faces (Cabinet Grotesk, Clash Display) are under the ITF Free Font licence. Pairing: a characterful display face large and tight with a mono small and loose. Record the licence with the film. The [bundled fonts](../../assets/fonts/README.md) work without any download.
