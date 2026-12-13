# Takumi plates

One still picture drawn from a small JSON spec, with no browser: a cover, a title card, a poster, a thumbnail, a social plate, a lower-third frame to lay over footage. Use it where a plate is text and shapes on a gradient or a photo and a browser screenshot would be slow. For anything that moves, use the engines in [Engines](../engines/README.md).

The renderer is [Takumi](https://github.com/kane50613/takumi) (`@takumi-rs/core` 2.23.2, MIT OR Apache-2.0, Kane Wang, commit `d199b24b5c20d381ed13567669ace27f1812f70b`), a Rust layout and drawing engine with native bindings. It is an exact npm pin in `assets/engines/package.json`, installed unchanged by `npm ci --ignore-scripts` and never copied into this folder. `plate.mjs` and the example are FrameCore Works' own.

```bash
cd assets/engines && npm ci --ignore-scripts      # once
node ../takumi-plates/plate.mjs check ../takumi-plates/examples/cover-9x16.json
node ../takumi-plates/plate.mjs render ../takumi-plates/examples/cover-9x16.json --out cover.png
```

## The spec

```json
{
  "width": 1080, "height": 1920,
  "fonts": [{"file": "@fontsource/inter/files/inter-latin-700-normal.woff2", "name": "Inter", "weight": 700}],
  "root": {
    "type": "container",
    "style": {"width": 1080, "height": 1920, "display": "flex", "alignItems": "center", "justifyContent": "center",
              "backgroundImage": "linear-gradient(135deg, #ff5a1f, #3b1cff)", "fontFamily": "Inter"},
    "children": [{"type": "text", "text": "Title", "style": {"fontSize": 120, "fontWeight": 700, "color": "#ffffff"}}]
  }
}
```

- **Nodes:** `container` (flexbox and CSS-like `style`, gradients, radius, shadow, filters), `text`, `image` (`src` is a file). The [node and style reference](https://takumi.kane.tw/docs/reference) is upstream's.
- **Fonts:** files next to the spec or inside `assets/engines/node_modules` (the Fontsource families there cover Latin and Latin Extended, so Polish letters need the `latin-ext` file beside the `latin` one, as in the example). Without a font Takumi falls back to its built-in Geist, which covers Latin only.
- **Output:** `.png`, `.webp` or `.jpg` by the name given to `--out`. 9:16 plates keep the text inside the safe area the plan sets (default: text 14% from the top and 35% from the bottom).
- **Offline:** `check` and `render` refuse a spec that names an http(s) address, so nothing is fetched; images are files.

## Where it fits

On Linux x64, one 1080×1920 plate of a gradient and two lines took about 17 ms after the first, against about 92 ms for a warmed-up Chromium screenshot of the same plate (2026-12-13, cloud sandbox, one run). Takumi is not a browser: it draws a large part of CSS, not all of it. For a page with scripts, animation or web fonts at runtime, or a plate that needs a CSS feature Takumi lacks, build it as an HTML scene in the engines instead. Heavy SVG filters are the resvg/Chromium side of the road, not this one.

macOS arm64 and Windows were not run (`NOT_RUN`).
