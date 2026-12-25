# huashu-art-motion attribution

[alchaincyf/huashu-art-motion](https://github.com/alchaincyf/huashu-art-motion) by alchaincyf, version 1.3.0 at `1468196505a51728686db118d52561aa27a25124`, MIT. [LICENSE](LICENSE) is the unchanged upstream notice.

FrameMotion uses it in two places:

- **Art engine** ([README](../../skills/framemotion/assets/art-engine/README.md)): the engine, its art-style scenes, transitions, parameterized clips, references and method are bundled in their own layout, unchanged except marked changes in thirteen files (the axis for constant series, single-image clips, the flat picture option in `y1_kurzgesagt.js`, the BT.709 encode in `scripts/engine/render.py`, two lines in `scripts/engine/lib/typo.js` for Polish text, one line in `transitions.js` so a transition's frames repeat, the 8-bit scene's level label, and the lines that pointed to the removed cards, rig and author page). [source-manifest.json](source-manifest.json) lists every file with its upstream path and SHA-256, the changed file's current hash, and what is left out and why.
- **Direction method and reference breakdown**: adapted earlier from version 1.2.0 (`8a0d7d7`) in [art-style and explainer direction](../../skills/framemotion/references/art-and-explainer-motion-direction.md) and the reference breakdown script.
