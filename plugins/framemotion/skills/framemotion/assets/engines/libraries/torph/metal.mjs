// A finish for the melting words (ours, Apache-2.0): the word becomes a rounded body of liquid metal or gloss. The body's
// height comes from how deep each pixel lies inside the letters, its slope reflects a studio with a soft light above, a dark
// horizon and a strip light that wanders slowly. Everything is worked out on the processor, so a frame repeats exactly.
import {distances, smooth} from './liquid.mjs';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rgb = (c) => { const x = new OffscreenCanvas(1, 1).getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255); };

/** The studio seen in direction (x, y): x and y from -1 to 1, y down. */
function studio(x, y, t) {
  const sky = step(-0.05, -1, y), floor = step(0.02, 1, y), swing = 0.5 * Math.sin(t * 0.9);
  let v = y < 0 ? 0.30 + 0.62 * sky : 0.05 + 0.50 * floor;
  v += 1.15 * step(0.16, 0.05, Math.abs(x + 0.42 - swing + y * 0.25)) * step(-0.95, -0.35, y) * step(0.35, -0.1, y);   // the strip light
  v += 0.55 * step(0.20, 0.0, Math.abs(y + 0.62)) * step(0.95, 0.4, Math.abs(x));                                  // the soft box
  v -= 0.24 * step(0.14, 0.0, Math.abs(y - 0.03));                                                               // the horizon
  const cool = y < 0 ? 1 : 0.25;
  return [v * (0.97 - 0.05 * cool) + 0.05 * floor, v * 0.985 + 0.01 * floor, v * (0.96 + 0.09 * cool)];
}

/** @param {{width: number, height: number, size: number, color: string, background: string, finish: string}} o */
export function createFinish({width: W, height: H, size, color, background, finish}) {
  const tint = rgb(color), ground = background === 'transparent' ? null : rgb(background), R = Math.max(4, size * 0.105), soft = Math.max(1, Math.round(size * 0.010));
  const dark = ground && (ground[0] * 0.3 + ground[1] * 0.59 + ground[2] * 0.11) < 0.5;
  const out = new ImageData(W, H), depth = new Float64Array(W * H), high = new Float32Array(W * H), shade = new Float32Array(W * H);
  return function paint(ctx, t) {
    const px = ctx.getImageData(0, 0, W, H).data, D = out.data;
    let top = H, bottom = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = px[(y * W + x) * 4 + 3]; depth[y * W + x] = a ? 1e20 : 0; if (a) { if (y < top) top = y; if (y > bottom) bottom = y; } }
    if (bottom >= top) {
      const y0 = Math.max(0, top - 2), h = Math.min(H, bottom + 3) - y0, part = depth.subarray(y0 * W, (y0 + h) * W);
      distances(part, W, h);
      high.fill(0);
      for (let i = y0 * W; i < (y0 + h) * W; i++) { const d = Math.min(1, depth[i] / R); high[i] = R * Math.sqrt(1 - (1 - d) ** 2); }
      for (let pass = 0; pass < 2; pass++) { smooth(high.subarray(y0 * W, (y0 + h) * W), W, h, 1, W, soft); smooth(high.subarray(y0 * W, (y0 + h) * W), h, W, W, 1, soft); }
    }
    if (ground) { for (let i = 0; i < W * H; i++) shade[i] = px[i * 4 + 3] / 255; const r = Math.round(size * 0.10); for (let pass = 0; pass < 2; pass++) { smooth(shade, W, H, 1, W, r); smooth(shade, H, W, W, 1, r); } }
    const drop = Math.round(size * 0.16), lampX = W * (0.5 + 0.12 * Math.sin(t * 0.7)), lampY = H * 0.40, far = Math.hypot(W, H) * 0.62;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, j = i * 4, a = px[j + 3] / 255; let r = 0, g = 0, b = 0;
      if (ground) {
        const l = 1 - clamp(Math.hypot(x - lampX, (y - lampY) * 0.9) / far), k = l * l, s = y >= drop ? shade[i - drop * W] : 0, n = (hash(x, y) - 0.5) * 0.010;
        const up = dark ? 0.13 * k : 0.05 * k - 0.05, under = 1 - s * (dark ? 0.75 : 0.38), halo = dark ? shade[i] * 0.05 : 0;
        r = (ground[0] + up * 0.92) * under + n + halo * tint[0]; g = (ground[1] + up * 0.97) * under + n + halo * tint[1]; b = (ground[2] + up * 1.12) * under + n + halo * tint[2];
      }
      if (a > 0) {
        const xl = x > 0 ? high[i - 1] : 0, xr = x < W - 1 ? high[i + 1] : 0, yu = y > 0 ? high[i - W] : 0, yd = y < H - 1 ? high[i + W] : 0;
        const nx = (xl - xr) * 0.5, ny = (yu - yd) * 0.5, q = 1 / Math.sqrt(nx * nx + ny * ny + 1), X = nx * q, Y = ny * q, Z = q;
        // the mirror's direction, bent a little by where on the word it is, so flat parts are not one tone
        const mx = 2 * Z * X + (x / W - 0.5) * 0.7, my = 2 * Z * Y + (y / H - 0.5) * 0.9 - 0.40;   // the camera looks up a little: flat faces carry the bright sky, the horizon runs along the lower slopes
        const e = studio(clamp(mx, -1, 1), clamp(my, -1, 1), t), edge = (1 - Z) ** 2;
        let c;
        if (finish === 'gloss') { const lamp = clamp(0.62 + 0.40 * (-Y * 0.8 - X * 0.35) + 0.12 * Z), spec = Math.max(0, e[0] - 0.78) * 1.1; c = tint.map((v, n) => v * lamp + spec + edge * 0.22 * e[n]); }
        else c = tint.map((v, n) => (e[n] * (0.94 * v + 0.06) + edge * 0.30) );
        r += (c[0] - r) * a; g += (c[1] - g) * a; b += (c[2] - b) * a;
      }
      D[j] = r * 255; D[j + 1] = g * 255; D[j + 2] = b * 255; D[j + 3] = ground ? 255 : a * 255;
      if (!ground && a > 0 && a < 1) { D[j] /= a; D[j + 1] /= a; D[j + 2] /= a; }
    }
    ctx.putImageData(out, 0, 0);
  };
}
