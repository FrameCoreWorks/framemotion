# Rust Motion: the fast native 2D renderer

A scene written as a small function of time, drawn on the CPU with no browser and no FFmpeg, and encoded to MP4 (H.264 with AAC) by built-in code. The renderer is [Rust Motion](https://github.com/sjkim1127/rust-motion) 1.3.0 (`rust-motion-cli`, MIT OR Apache-2.0, tag `v1.3.0`, commit `7277aabc44d51789ba3c1f5607fce4894dbb4668`). The same frame always gives the same pixels, in any order, so a render can be repeated, checked frame by frame and run in many variants.

FrameMotion does not bundle the program. First setup offers it once as a question that is pre-selected (about 10 to 14 MB), and the launcher downloads the pinned release for the platform and refuses any file whose size and SHA-256 differ from the table in `rust_motion.py`.

```bash
python3 assets/rust-motion/rust_motion.py check                # platform, installed?, declined?
python3 assets/rust-motion/rust_motion.py install --yes        # only after the user's yes
python3 assets/rust-motion/rust_motion.py frame assets/rust-motion/examples/guilloche.rhai ctl.png --at 9 \
  --props assets/rust-motion/examples/guilloche-props.json     # one control frame
python3 assets/rust-motion/rust_motion.py render assets/rust-motion/examples/guilloche.rhai out.mp4 \
  --props assets/rust-motion/examples/guilloche-props.json     # 1080x1920, 30 fps, 10 s
```

## When to choose it

Choose it for flat 2D work made of vectors, text, gradients and many repeated shapes: generative line art, data cards, charts, typographic films, lower thirds, endless variants of one template, deterministic renders in a pipeline. Measured here (Claude cloud sandbox, Linux x64, four threads, native backend): the bundled example, 180 stroked ellipses per frame, 1080x1920 at 30 fps, 300 frames in 22 to 24 s (about 12.5 frames per second).

Do not choose it for what a browser does: HTML and CSS layout, web fonts and animation libraries (GSAP), React components, three.js scenes with shaders, post-processing or physics. Its 3D is a basic low-polygon mesh. Use the HyperFrames, Remotion or engine routes for those.

## Authoring

Scenes are Rhai scripts: `fn render(ctx, props) { ... }` returns a `scene()`; `ctx` has `frame`, `time`, `fps`, `width`, `height`, `duration` and `progress`. Calls used by the example: `rect`, `circle`, `circle_stroke`, `path` (SVG path data), `text_font`, `measure_text`, `group`, `linear_gradient`. Upstream's reference is [docs/user-guide/rhai.md](https://github.com/sjkim1127/rust-motion/blob/main/docs/user-guide/rhai.md). The launcher passes `props.font` (Inter Bold from the bundled fonts, full Polish alphabet) and adds the script folder and the fonts folder to the sandbox; any other font file must sit inside one of them.

Things learned by building the example (all checked by rendering):

- A function cannot see top-level variables; put colours and paths inside `render` or pass them as arguments.
- `group(children, tx, ty, scale, rotate, opacity)` scales the translation too (translate, then scale): to place a scaled group at a point, pass the point divided by the scale. Its rotation pivot is not the group's centre, so rotate points in the script (the example's `pt`) instead of rotating the group.
- A single long expression of `+` joins hits Rhai's complexity limit: build a long path string in steps with `d += ...`.
- `circle_stroke` needs a fill colour; `"#00000000"` is transparent.
- `shader(...)` needs the GPU backend; the launcher always renders on the CPU, so do not use it.
- The built-in encoder sets no quality by default: without `--crf` a 10 s film of fine lines was 53 MB; the launcher passes `--crf 20`.

## Limits and evidence

- Rust Motion is young (first release 2026-10-13, 1.3.0 on 2026-12-15) and its CHANGELOG lists breaking changes; the pin is exact and a newer release is adopted only after a new check.
- Upstream's own install one-liner (`curl | bash` from `main`, latest release, no checksum) is never used here.
- Upstream quotes about 13 times faster than Remotion on a simple 720p scene (CI machine) and 5 times on an Apple M4 Pro; that is the author's figure, `NOT_RUN` here (no same-scene Remotion run).
- `NOT_RUN`: macOS and Windows binaries (their SHA-256 are pinned from the release, not executed), Polish letters in the example (the bundled Inter has them; the example uses ASCII), GPU backend, Codex and ChatGPT Work (untested there by policy).
- `examples/guilloche.rhai` and `rust_motion.py` are FrameCore Works' own work; the downloaded program keeps its own licence (MIT OR Apache-2.0, "Copyright (c) 2026 Rust Motion Contributors").
