// Words that melt into each other (ours, Apache-2.0 like FrameMotion; no library code): every letter becomes a
// letter of the next word by its own shape. A letter is kept as a distance field (how far each pixel is from the
// outline), two fields are mixed, and neighbours flow together while they move, like ink or mercury. Where the
// words have different lengths a letter divides, or two run into one. A frame is a formula of its time.

const INF = 1e20;
/** Exact squared distance along one line (Felzenszwalb and Huttenlocher's lower envelope of parabolas). */
function line(f, n, out, v, z) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s;
    do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k >= 0);
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; const r = v[j]; out[q] = (q - r) * (q - r) + f[r]; }
}
export function distances(grid, w, h) {
  const m = Math.max(w, h), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; line(f, h, d, v, z); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; line(f, w, d, v, z); for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x]); }
  return grid;
}

/** Running average of 2r+1 values along lines of n, `count` lines; step and next are the strides. */
export function smooth(a, n, count, step, next, r) {
  const buf = new Float32Array(n);
  for (let l = 0; l < count; l++) {
    const o = l * next; let sum = a[o] * (r + 1);
    for (let i = 0; i < r; i++) sum += a[o + Math.min(i, n - 1) * step];
    for (let i = 0; i < n; i++) { sum += a[o + Math.min(i + r, n - 1) * step] - (i ? a[o + Math.max(i - r - 1, 0) * step] : a[o]); buf[i] = sum / (2 * r + 1); }
    for (let i = 0; i < n; i++) a[o + i * step] = buf[i];
  }
}

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => { const u = clamp(x); return u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2; };

/** @param {{width: number, height: number, words: string[], font: string, weight: number|string, size: number, color: string, hold: number, morph: number}} o */
export function createLiquid({width: W, height: H, words, font, weight, size, color, hold, morph}) {
  const face = `${weight} ${size}px "${font}"`, track = -0.015 * size;
  const T = Math.ceil(size * 1.9), half = T / 2;       // a letter's tile
  const tile = new OffscreenCanvas(T, T), tc = tile.getContext('2d', {willReadFrequently: true});
  tc.font = face;
  const cap = tc.measureText('H').actualBoundingBoxAscent, base = half + cap / 2;
  const cache = new Map();
  /** Signed distance of a letter in its tile: below zero inside. */
  const field = (ch) => {
    if (cache.has(ch)) return cache.get(ch);
    tc.clearRect(0, 0, T, T); tc.font = face; tc.textAlign = 'center'; tc.fillStyle = '#000'; tc.fillText(ch, half, base);
    const px = tc.getImageData(0, 0, T, T).data, out = new Float64Array(T * T), inn = new Float64Array(T * T);
    for (let i = 0; i < T * T; i++) {   // the grey edge pixels place the outline inside a pixel
      const a = px[i * 4 + 3] / 255;
      out[i] = a >= 1 ? 0 : a <= 0 ? INF : Math.max(0, 0.5 - a) ** 2; inn[i] = a >= 1 ? INF : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2;
    }
    distances(out, T, T); distances(inn, T, T);
    const f = new Float32Array(T * T);
    for (let i = 0; i < T * T; i++) f[i] = Math.max(-size, Math.min(size, out[i] - inn[i]));
    cache.set(ch, f);
    return f;
  };
  const set = words.map((w) => {     // where each letter's middle stands, kerning included
    tc.font = face; tc.textAlign = 'left';
    const letters = [...w], full = tc.measureText(w).width + track * (letters.length - 1), x0 = (W - full) / 2;
    let before = '';
    return letters.map((ch, i) => {
      before += ch;
      const adv = tc.measureText(ch).width, right = tc.measureText(before).width + track * i;
      return {ch, x: x0 + right - adv / 2};
    }).filter((l) => l.ch.trim());
  });
  const pairs = set.map((to, w) => {
    if (w === 0) return null;
    const from = set[w - 1], n = Math.max(from.length, to.length), pick = (list, i) => list[n === 1 ? 0 : Math.round(i * (list.length - 1) / (n - 1))];
    return [...Array(n)].map((_, i) => ({a: pick(from, i), b: pick(to, i), at: n === 1 ? 0 : i / (n - 1)}));
  });

  const top = Math.max(0, Math.floor(H / 2 - half)), rows = Math.min(H - top, T), acc = new Float32Array(W * rows);
  const [cr, cg, cb] = (() => { tc.clearRect(0, 0, 1, 1); tc.fillStyle = color; tc.fillRect(0, 0, 1, 1); return tc.getImageData(0, 0, 1, 1).data; })();
  return function draw(ctx, t) {
    ctx.clearRect(0, 0, W, H);
    const w = Math.max(0, Math.min(words.length - 1, Math.floor(t / hold + 1e-9)));
    const p = w === 0 ? 1 : (t - w * hold) / morph;
    if (p >= 1 || p <= 0) {     // at rest: the font's own outlines
      ctx.fillStyle = color; ctx.font = face; ctx.textAlign = 'center';
      for (const l of set[p <= 0 && w > 0 ? w - 1 : w]) ctx.fillText(l.ch, l.x, H / 2 + cap / 2);
      return;
    }
    const lag = 0.28, wet = Math.sin(Math.PI * clamp(p)) ** 1.2, k = size * 0.16 * wet + 1e-3;
    acc.fill(size);
    for (const {a, b, at} of pairs[w]) {
      const e = ease((p - lag * at) / (1 - lag)), x = a.x + (b.x - a.x) * e, swell = Math.sin(Math.PI * e);
      const fa = field(a.ch), fb = field(b.ch), left = Math.round(x - half), y0 = Math.round(H / 2 - half) - top;
      const dx = x - half - left;    // the part of a pixel the letter stands off the grid
      // half way the mixed shape is thinner than either letter, so it is filled out a little there
      const fill = size * 0.022 * swell;
      for (let y = Math.max(0, -y0); y < T && y + y0 < rows; y++) {
        const row = (y + y0) * W;
        for (let i = Math.max(1, 1 - left); i < T && i + left < W; i++) {
          const q = y * T + i, A = fa[q] + (fa[q - 1] - fa[q]) * dx, B = fb[q] + (fb[q - 1] - fb[q]) * dx;
          const d = A + (B - A) * e - fill;
          if (d > k + 2) continue;
          const o = row + i + left, c = acc[o], h = Math.max(k - Math.abs(c - d), 0) / k;
          acc[o] = Math.min(c, d) - h * h * k * 0.25;     // neighbours flow together (a smooth minimum)
        }
      }
    }
    // surface tension: the field is averaged over a small square twice, so corners round off while the word is wet (thin strokes would starve, so the edge moves out a little)
    const rad = Math.round(size * 0.055 * wet);
    if (rad > 0) for (let pass = 0; pass < 2; pass++) { smooth(acc, W, rows, 1, W, rad); smooth(acc, rows, W, W, 1, rad); }
    const img = ctx.createImageData(W, rows), D = img.data;
    for (let i = 0; i < W * rows; i++) { const o = i * 4; D[o] = cr; D[o + 1] = cg; D[o + 2] = cb; D[o + 3] = 255 * clamp(0.5 - acc[i] + rad * 0.25); }
    ctx.putImageData(img, 0, top);
  };
}
