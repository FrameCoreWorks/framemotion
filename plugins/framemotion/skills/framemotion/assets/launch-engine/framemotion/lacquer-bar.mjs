// The lacquer of the launch-overlays engine (FrameCore Works code, Apache-2.0). Upstream draws the name bar, cards and
// badges as bare flat boxes, which look pasted on real footage. These edits, made while the page is built, give every
// plate a body: a soft shadow on the footage, light from above, a bright upper edge, the shade a plate throws on the one
// under it, a bright rim on the edge that travels while the bar opens, and one gleam that crosses the whole set when it
// lands. Nothing outside the plates and their shadow is painted, so the ground stays transparent. Words, timing, colours
// and positions stay the film's.
const LACQUER = `
/* ---------------- FrameMotion: lacquered plates ---------------- */
const FS1 = fmtSz(1), SHADE = 34 * FS1, GLEAM = { every: 6, len: 1.1 };
const solid = (p) => p.type === 'box' && !p.bleed && (p.alpha == null || p.alpha >= 0.5);
const whiteA = (a) => \`rgba(255,255,255,\${a.toFixed(4)})\`, blackA = (a) => \`rgba(0,0,0,\${a.toFixed(4)})\`;
let SET = null;
function castShadows(c, t) {                        // drawn first, under every plate; only the shadow, never its box
  for (const p of PARTS) {
    if (!solid(p) || p.clip) continue;
    const s = stateOf(p, t); if (!alive(p, s)) continue;
    const b = revealRect(p, s), k = Math.min(1, (b[2] - b[0]) / SHADE, (b[3] - b[1]) / (SHADE * 0.4)); if (!(k > 0.01)) continue;
    c.save(); transform(c, p, s); c.globalAlpha = Math.min(1, s.op * (p.alpha != null ? p.alpha : 1)) * k;
    for (const [blur, dy, a] of [[SHADE * 0.8, SHADE * 0.3, 0.3], [SHADE * 0.16, SHADE * 0.07, 0.26]]) {
      c.shadowColor = blackA(a); c.shadowBlur = blur; c.shadowOffsetX = 4 * W; c.shadowOffsetY = dy; c.fillStyle = '#000';
      roundRect(c, b[0] - 4 * W, b[1], b[2] - 4 * W, b[3], p.radius); c.fill();
    }
    c.restore();
  }
}
function lacquer(c, p, b, s, t) {
  const f = p.box, h = f[3] - f[1], w = f[2] - f[0], dark = lum(col(p.fill)) < 0.2, line = Math.max(1, 1.5 * FS1);
  c.save(); roundRect(c, b[0], b[1], b[2], b[3], p.radius); c.clip();
  let g = c.createLinearGradient(0, f[1], 0, f[3]);
  g.addColorStop(0, whiteA(dark ? 0.13 : 0.3)); g.addColorStop(0.55, whiteA(0)); g.addColorStop(1, blackA(dark ? 0.25 : 0.07));
  c.fillStyle = g; c.fillRect(f[0], f[1], w, h);
  if (h > 40 * FS1) {                                // the reflection of a softbox, high on the left
    g = c.createRadialGradient(f[0] + w * 0.2, f[1] - h * 0.5, 0, f[0] + w * 0.2, f[1] - h * 0.5, Math.max(h * 1.6, w * 0.5));
    g.addColorStop(0, whiteA(dark ? 0.16 : 0.22)); g.addColorStop(1, whiteA(0)); c.fillStyle = g; c.fillRect(f[0], f[1], w, h);
  }
  const over = PARTS.find((q) => q !== p && solid(q) && Math.abs(q.box[3] - f[1]) < 1 && q.box[0] < f[2] - 1 && q.box[2] > f[0] + 1);
  if (over) {                                       // the plate above stands a little forward and shades this one
    const o = revealRect(over, stateOf(over, t)), d = Math.min(h * 0.42, 14 * FS1); g = c.createLinearGradient(0, f[1], 0, f[1] + d);
    g.addColorStop(0, blackA(0.34)); g.addColorStop(0.4, blackA(0.12)); g.addColorStop(1, blackA(0)); c.fillStyle = g; c.fillRect(Math.max(f[0], o[0]), f[1], Math.max(0, Math.min(f[2], o[2]) - Math.max(f[0], o[0])), d);
  } else { c.fillStyle = whiteA(dark ? 0.34 : 0.6); c.fillRect(f[0], f[1], w, line); }
  const open = (b[2] - b[0]) * (b[3] - b[1]) / Math.max(1, w * h);
  if (open < 0.995 && (p.side === 'l' || p.side === 'r')) {   // the edge that travels
    const d = Math.min(b[2] - b[0], 90 * FS1), e = p.side === 'l' ? b[2] : b[0], k = p.side === 'l' ? -1 : 1, a = Math.min(1, (1 - open) * 6);
    g = c.createLinearGradient(e, 0, e + k * d, 0); g.addColorStop(0, whiteA(0.42 * a)); g.addColorStop(0.3, whiteA(0.2 * a)); g.addColorStop(1, whiteA(0));
    c.fillStyle = g; c.fillRect(Math.min(e, e + k * d), f[1], d, h);
  }
  if (LOOP === 'none') {                            // one gleam over the whole set as it lands, again in a long hold
    if (!SET) SET = union(PARTS.filter(solid).map((q) => q.box));
    const q = t - TIM.in + 0.15, u = (q % GLEAM.every) / GLEAM.len;
    if (q >= 0 && u < 1 && t < EXIT_AT) {
      const e = u * u * (3 - 2 * u), band = Math.max(70 * FS1, (SET[3] - SET[1]) * 0.7), lean = 0.45, run = Math.min(SET[2] - SET[0], 1100 * FS1) + 2 * band, x = f[0] - band * 1.4 + run * e, a = (dark ? 0.3 : 0.55) * Math.sin(Math.PI * u);
      c.transform(1, 0, -lean, 1, lean * f[1], 0); g = c.createLinearGradient(x - band / 2, 0, x + band / 2, 0);
      for (const [k, v] of [[0, 0], [0.42, 0.25], [0.5, 1], [0.56, 0.3], [0.7, 0.42], [1, 0]]) g.addColorStop(k, whiteA(a * v));
      c.fillStyle = g; c.fillRect(x - band / 2, f[1], band, h);
    }
  }
  c.restore();
}
/* ---------------- drawing ---------------- */
function roundRect(`;
export default [
  ['/* ---------------- drawing ---------------- */\nfunction roundRect(', LACQUER],
  ['roundRect(c, b[0], b[1], b[2], b[3], p.radius); c.fillStyle = col(p.fill); c.fill(); } break; }\n    case \'text\'', 'roundRect(c, b[0], b[1], b[2], b[3], p.radius); c.fillStyle = col(p.fill); c.fill(); if (solid(p)) lacquer(c, p, b, s, t); } break; }\n    case \'text\''],
  ['function drawFrame(c, t) { for', 'function drawFrame(c, t) { castShadows(c, t); for'],
  // the shadow is part of the overlay: the check for stray pixels allows for it
  ['.map((p) => grow(partBox(p), 3 + ', '.map((p) => grow(partBox(p), 3 + (solid(p) ? SHADE * 1.7 : 0) + '],
];
