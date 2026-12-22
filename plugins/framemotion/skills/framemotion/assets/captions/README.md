# Captions script (copy)

`captions.py` reads and burns subtitle cues (SRT, VTT, the contract's caption track). FrameMotion uses it to duck music under captions ([sound for supplied footage](../motion-sound/README.md#sound-for-supplied-footage)) and to burn captions with the [motion renderer](../motion-render/README.md).

The script is maintained in FrameCut (FrameCut: `skills/framecut/assets/captions/captions.py`, [FrameCoreWorks/framecut](https://github.com/FrameCoreWorks/framecut)). This folder holds a copy so FrameMotion works on its own; it was made from the source below:

| Field | Value |
| --- | --- |
| Source | `plugins/framecut/skills/framecut/assets/captions/captions.py`, FrameCut main `59188f9c94a03ea2aeb902f41b0a5eb5b32dff5d` |
| Source SHA-256 | `9a565beb3ef2d32256df29d67e42ef189ac70b844a401ddc83c5f2a18b991ede` |
| Change | the render path candidates are FrameMotion's `../motion-render/render.py`, then a `render.py` next to the file; the docstring names FrameCut's readability defaults |
| This copy SHA-256 | `819c726eb9c5beac896561d465da1f716094d13defe12c69e50033db1788cda6` |

A test compares this file with the recorded hash. When the owner's script changes, copy it again, re-apply the one change and update both hashes.
