// A soft modelled look for the bot: the flat picture is given a round height from the distance to its own edge, then
// lit by a warm lamp, a cool fill and a light from behind; the eyes turn into polished beads and the floor carries a
// shadow that lets go when the bot jumps. Pure pixels, no WebGL: the same picture gives the same frame.
// Original FrameCore Works code (Apache-2.0).

/** Squared distance to the nearest zero of f, exact, one line at a time (Felzenszwalb and Huttenlocher). */
function line(f, n, step, start, v, z, out) {
  let k = 0;
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    const fq = f[start + q * step] + q * q;
    let s = (fq - f[start + v[k] * step] - v[k] * v[k]) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = (fq - f[start + v[k] * step] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    out[q] = (q - v[k]) ** 2 + f[start + v[k] * step];
  }
  for (let q = 0; q < n; q++) f[start + q * step] = out[q];
}

function blur(a, w, h, r, times) {
  const t = new Float32Array(a.length), k = 1 / (2 * r + 1);
  for (let n = 0; n < times; n++) {
    for (let y = 0; y < h; y++) {
      let s = a[y * w] * (r + 1);
      for (let x = 0; x < r; x++) s += a[y * w + Math.min(x, w - 1)];
      for (let x = 0; x < w; x++) { s += a[y * w + Math.min(x + r, w - 1)]; t[y * w + x] = s * k; s -= a[y * w + Math.max(x - r, 0)]; }
    }
    for (let x = 0; x < w; x++) {
      let s = t[x] * (r + 1);
      for (let y = 0; y < r; y++) s += t[Math.min(y, h - 1) * w + x];
      for (let y = 0; y < h; y++) { s += t[Math.min(y + r, h - 1) * w + x]; a[y * w + x] = s * k; s -= t[Math.max(y - r, 0) * w + x]; }
    }
  }
}

/** A pillow over a mask: 0 at the edge, rising like a quarter circle over `radius` pixels, then level. In pixels. */
function pillow(mask, w, h, radius, soft) {
  const f = new Float32Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), out = new Float32Array(n);
  for (let i = 0; i < f.length; i++) f[i] = mask[i] > 0.5 ? 1e10 : 0;
  for (let x = 0; x < w; x++) line(f, h, w, x, v, z, out);
  for (let y = 0; y < h; y++) line(f, w, 1, y * w, v, z, out);
  for (let i = 0; i < f.length; i++) { const d = Math.min(1, Math.sqrt(f[i]) / radius); f[i] = radius * Math.sqrt(1 - (1 - d) ** 2); }
  blur(f, w, h, soft, 3);
  return f;
}

const unitVector = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
const KEY = unitVector([-0.52, -0.66, 0.62]), FILL = unitVector([0.8, 0.1, 0.45]), BACK = unitVector([0.62, -0.5, -0.35]);
const HALF = unitVector([KEY[0], KEY[1], KEY[2] + 1]);
const LINEAR = Float32Array.from({length: 256}, (_, i) => (i / 255) ** 2.2);
const encode = (c) => 255 * Math.max(0, c < 0.6 ? c : 0.6 + 0.4 * (1 - Math.exp((0.6 - c) / 0.4))) ** (1 / 2.2);   // bright parts bend, they never clip

/**
 * Lights the picture in place. `body` and `full` are ImageData of the same crop: the bot without and with its eyes.
 * `unit` is one definition unit in pixels. Returns the ImageData to draw.
 */
export function clay(body, full, unit) {
  const {width: w, height: h} = body, b = body.data, a = full.data, n = w * h;
  const mask = new Float32Array(n), bead = new Float32Array(n);
  let most = 0;
  for (let i = 0; i < n; i++) {
    mask[i] = b[i * 4 + 3] / 255;
    const away = Math.abs(a[i * 4] - b[i * 4]) + Math.abs(a[i * 4 + 1] - b[i * 4 + 1]) + Math.abs(a[i * 4 + 2] - b[i * 4 + 2]);
    bead[i] = away; most = Math.max(most, away);
  }
  for (let i = 0; i < n; i++) bead[i] = most > 40 ? bead[i] / most : 0;   // the eyes' share of each pixel, with soft edges
  const H = pillow(mask, w, h, 21 * unit, Math.max(1, Math.round(2.6 * unit)));
  const E = pillow(bead, w, h, 4 * unit, Math.max(1, Math.round(0.35 * unit)));
  const dent = Float32Array.from(bead);   // the eyes sit in the clay: a soft dark line around them
  blur(dent, w, h, Math.max(1, Math.round(1.1 * unit)), 2);
  const at = (f, x, y) => f[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = i * 4;
    if (!a[p + 3]) continue;
    const eye = bead[i], of = (f, much) => [(at(f, x - 1, y) - at(f, x + 1, y)) * 0.5 * much, (at(f, x, y - 1) - at(f, x, y + 1)) * 0.5 * much];
    let [nx, ny] = of(H, 1.15);
    if (eye > 0) { const [ex, ey] = of(E, 1.5); nx = nx * (1 - eye) + ex * eye; ny = ny * (1 - eye) + ey * eye; }
    const l = 1 / Math.hypot(nx, ny, 1), nz = l;
    nx *= l; ny *= l;
    const key = nx * KEY[0] + ny * KEY[1] + nz * KEY[2], fill = Math.max(0, nx * FILL[0] + ny * FILL[1] + nz * FILL[2]);
    const wrap = Math.max(0, (key + 0.35) / 1.35), diffuse = wrap * wrap * (3 - 2 * wrap);
    const edge = (1 - nz) ** 2, back = Math.max(0, nx * BACK[0] + ny * BACK[1] + 0.25) * edge;
    const half = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]);
    const sheen = eye * (0.85 * half ** 90 + 0.10 * edge) + (1 - eye) * (0.13 * half ** 14 + 0.10 * half ** 60);
    const under = 0.5 - 0.5 * ny, floor = Math.max(0, ny) * 0.10;   // sky from above, the body's own colour from the floor
    const sunk = 1 - 0.45 * dent[i] * (1 - eye);
    const glow = (1 - eye) * 0.16 * Math.exp(-(((key - 0.05) / 0.28) ** 2));   // light that went into the clay and came out
    const light = 0.21 * LINEAR[a[p]] + 0.72 * LINEAR[a[p + 1]] + 0.07 * LINEAR[a[p + 2]], tame = Math.min(1, 0.74 / Math.max(light, 0.01));   // white clay is never paper white
    for (let c = 0; c < 3; c++) {
      const own = LINEAR[a[p + c]] * tame, warm = [1.06, 1, 0.92][c], cool = [0.86, 0.95, 1.12][c];
      const lit = own * sunk * (0.98 * diffuse * warm + 0.20 * fill * cool + (0.15 + 0.13 * under) * cool + floor) + glow * own ** 0.7 * [1, 0.55, 0.4][c];
      a[p + c] = encode(lit + sheen * sunk * warm + 0.55 * back * cool * (0.35 + own));
    }
  }
  return full;
}

/** Where the bot touches or leaves the floor: the bottom of its picture and how wide it stands, in crop pixels. */
export function feet(body) {
  const {width: w, height: h, data} = body;
  let low = -1;
  for (let y = h - 1; y >= 0 && low < 0; y--) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 127) { low = y; break; }
  return low;
}
