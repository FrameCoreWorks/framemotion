# Captions script (copy)

`captions.py` reads and burns subtitle cues (SRT, VTT, the contract's caption track). FrameMotion uses it to duck music under captions ([sound for supplied footage](../motion-sound/README.md#sound-for-supplied-footage)) and to burn captions with the [motion renderer](../motion-render/README.md).

The script is maintained in FrameCut (FrameCut: `skills/framecut/assets/captions/captions.py`, [FrameCoreWorks/framecut](https://github.com/FrameCoreWorks/framecut)). This folder holds a copy so FrameMotion works on its own; it was made from the source below:

| Field | Value |
| --- | --- |
| Source | `plugins/framecut/skills/framecut/assets/captions/captions.py`, FrameCut main `67b2e6c0` |
| Source SHA-256 | `57109f4778af68935054ed6537213fcdaf9ec05b2b63af6dfc2a37259dc45910` |
| Change | the render path candidates are FrameMotion's `../motion-render/render.py`, then a `render.py` next to the file; the docstring names FrameCut's readability defaults |
| This copy SHA-256 | `feb3deb66bae599bf929835a334ee80a81b7b17cb842a63b75c1678b63cfad78` |

A test compares this file with the recorded hash. When the owner's script changes, copy it again, re-apply the one change and update both hashes.
