// Paper confetti (ours, Apache-2.0 like FrameMotion; no library code): thin pieces that are thrown, slow down in
// the air, then flutter down, each turning in space under one lamp. Every piece is a closed formula of time, so a
// frame never depends on the frames before it, and a frame deep in the film costs the same as the first.
import {createRng} from '../../kit/engine-kit.mjs';

export const PAPER_COLOURS = ['#ff5a36', '#ffc53d', '#2f6bff', '#19b67a', '#ff7ab8', '#fbf7ef'];

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/**
 * @param {{mode: 'cannons'|'burst'|'fall', width: number, height: number, seed?: number, count?: number, at?: [number, number], start?: number, colours?: string[]}} o
 *   mode: cannons (from both lower corners), burst (from `at`, as shares of the frame), fall (from above, all through the film)
 *   start: the second of the pop
 */
export function createPaper({mode, width: W, height: H, seed = 11, count, at = [0.5, 0.46], start = 0.15, colours = PAPER_COLOURS}) {
  for (const c of colours) if (!/^#[0-9a-f]{6}$/i.test(c)) throw new Error(`colours: "${c}" is not a colour like #ff5a36`);
  const rng = createRng(seed >>> 0), R = (a, b) => a + (b - a) * rng.next();
  const S = Math.min(W, H), n = Math.round(count ?? (mode === 'fall' ? 170 : 260) * clamp((W * H) / (S * S * 16 / 9), 0.6, 1.6));
  const pieces = [];
  for (let i = 0; i < n; i++) {
    const z = R(0, 1) ** 1.5;              // 0 far .. 1 by the lens; most are far
    const near = i % 23 === 0;              // a few pass right in front of the lens, out of focus
    const depth = near ? R(1.7, 2.3) : 0.55 + 0.75 * z;
    const p = {depth, near, colour: rgb(colours[Math.floor(R(0, colours.length)) % colours.length])};
    const kind = R(0, 1);
    p.kind = near ? 'sheet' : kind < 0.66 ? 'sheet' : kind < 0.84 ? 'disc' : 'ribbon';
    p.a = S * 0.0105 * depth * R(0.8, 1.35); p.b = p.a * (p.kind === 'sheet' ? R(1.3, 2.3) : 1);   // half sizes
    if (p.kind === 'ribbon') { p.len = S * R(0.075, 0.15) * depth; p.a = S * 0.0052 * depth; p.curl = R(2.2, 4.2); }
    p.drag = R(1.7, 2.9); p.term = S * R(0.16, 0.27) * (0.7 + 0.35 * depth);   // the speed it falls at in the end
    p.sway = S * R(0.018, 0.055) * depth; p.swayW = R(1.6, 3.1); p.swayP = R(0, 6.283);
    p.spin = R(2.6, 7.5) * (R(0, 1) < 0.5 ? -1 : 1); p.spinP = R(0, 6.283);    // about its long side: the flash of light
    p.roll = R(-1.7, 1.7); p.rollP = R(0, 6.283); p.tilt = R(-0.55, 0.55);
    if (mode === 'fall') {
      p.x0 = R(-0.05, 1.05) * W; p.vx = 0; p.vy = p.term; p.born = 0;
      p.cycle = (H * 1.3) / p.term; p.offset = R(0, 1) * p.cycle;                // comes round again above the frame
    } else {
      const left = i % 2 === 0;
      const aim = mode === 'cannons' ? (left ? R(-86, -48) : R(-132, -94)) : R(0, 360);
      const reach = mode === 'cannons' ? H * R(0.45, 1.12) * (0.75 + 0.3 * depth) : S * R(0.12, 0.85) ** 0.8 * (0.6 + 0.4 * depth);
      const v = reach * p.drag, r = aim * Math.PI / 180;
      p.vx = Math.cos(r) * v; p.vy = Math.sin(r) * v;
      p.x0 = mode === 'cannons' ? (left ? -0.03 * W : 1.03 * W) : at[0] * W; p.y0 = mode === 'cannons' ? H * R(0.86, 0.97) : at[1] * H;
      p.born = start + R(0, 1) ** 2 * (mode === 'cannons' ? 0.4 : 0.1);
    }
    pieces.push(p);
  }
  pieces.sort((a, b) => a.depth - b.depth);

  const place = (p, t) => {
    if (mode === 'fall') {
      const u = (t + p.offset) % p.cycle;
      return {x: p.x0 + p.sway * 1.6 * Math.sin(p.swayW * t + p.swayP), y: -0.15 * H + p.term * u + p.sway * 0.35 * Math.sin(2 * p.swayW * t + p.swayP), calm: 1, t};
    }
    const u = t - p.born;
    if (u <= 0) return null;
    // air drag towards the falling speed: v(u) = term + (v0 - term) e^(-drag u), integrated
    const e = (1 - Math.exp(-p.drag * u)) / p.drag, calm = clamp((u - 0.35) / 1.2);
    return {x: p.x0 + p.vx * e + calm * p.sway * Math.sin(p.swayW * u + p.swayP), y: p.y0 + p.term * (u - e) + p.vy * e + calm * p.sway * 0.4 * Math.sin(2 * p.swayW * u + p.swayP), calm, t: u};
  };

  // one lamp up and to the left, in front: a face turned to it is bright, a grazing one flashes, the back is deeper
  const L = [-0.42, -0.62, 0.66];
  const shade = (c, nx, ny, nz) => {
    const facing = nz < 0 ? -1 : 1, d = facing * (nx * L[0] + ny * L[1] + nz * L[2]);
    const gloss = clamp((d - 0.86) / 0.14) ** 2 * 0.55, k = (facing < 0 ? 0.84 : 1) * (0.68 + 0.36 * clamp(d));
    return `rgb(${c.map((v) => Math.round(clamp((v * k + (255 - v * k) * gloss) / 255) * 255)).join(',')})`;
  };
  const drawPiece = (g, p, t) => {
    const o = place(p, t);
    const size = p.kind === 'ribbon' ? p.len : p.b * 2;
    if (!o || o.x < -size || o.x > W + size || o.y < -size || o.y > H + size) return;
    const spin = p.spinP + p.spin * o.t * (1.5 - 0.5 * o.calm), roll = p.rollP + p.roll * o.t + 0.35 * Math.sin(p.swayW * o.t + p.swayP);
    const cr = Math.cos(roll), sr = Math.sin(roll), cs = Math.cos(spin), ss = Math.sin(spin);
    if (p.kind === 'ribbon') {              // a curled strip: short faces along a helix, each with its own light
      const N = 22; let last = null;
      const q = [...Array(N + 1)].map((_, i) => {
        const s = i / N - 0.5, th = p.curl * 6.283 * s + spin;
        const lx = s * p.len, ly = Math.sin(th) * p.a * 2.1;
        return {x: o.x + lx * cr - ly * sr, y: o.y + lx * sr + ly * cr, th};
      });
      const hx = -sr * p.a * 1.15, hy = cr * p.a * 1.15;
      const faces = [];
      for (const c of q) { if (last) faces.push([last, c, Math.cos((last.th + c.th) / 2)]); last = c; }
      faces.sort((a, b) => a[2] - b[2]);
      for (const [a, b, nz] of faces) {
        const ny = Math.sin((a.th + b.th) / 2);
        g.fillStyle = g.strokeStyle = shade(p.colour, -sr * ny * 0.8, cr * ny * 0.8 - 0.3 * Math.abs(nz), nz);
        g.lineWidth = 0.6;
        g.beginPath(); g.moveTo(a.x - hx, a.y - hy); g.lineTo(b.x - hx, b.y - hy); g.lineTo(b.x + hx, b.y + hy); g.lineTo(a.x + hx, a.y + hy); g.closePath(); g.fill(); g.stroke();
      }
      return;
    }
    // the short side turns away from us with the spin; a small lean gives the outline its perspective
    const squash = Math.abs(cs) < 0.05 ? 0.05 * Math.sign(cs || 1) : cs, lean = 0.22 * ss;
    g.fillStyle = shade(p.colour, -sr * ss + p.tilt * 0.3, cr * ss, cs);
    const pt = (u, v) => { const w = 1 + lean * v, X = u * p.b * w, Y = v * p.a * squash; return [o.x + X * cr - Y * sr, o.y + X * sr + Y * cr]; };
    g.beginPath();
    if (p.kind === 'disc') for (let i = 0; i < 20; i++) g.lineTo(...pt(Math.cos(i * 0.31416), Math.sin(i * 0.31416)));
    else { // a sheet bends a little in the air: two curved long sides
      const bend = 0.55 * p.a * Math.sin(p.swayW * 1.7 * o.t + p.swayP), bx = -sr * bend, by = cr * bend;
      const [a, b, c, d] = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)];
      g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2 + bx, (a[1] + b[1]) / 2 + by, ...b); g.lineTo(...c);
      g.quadraticCurveTo((c[0] + d[0]) / 2 + bx, (c[1] + d[1]) / 2 + by, ...d);
    }
    g.closePath(); g.fill();
  };

  const layer = new OffscreenCanvas(W, H), g = layer.getContext('2d');
  /** Draw second t over what is on ctx. */
  return function draw(ctx, t) {
    // far pieces a little soft, the middle sharp, the ones by the lens well out of focus
    for (const [test, blur] of [[(p) => p.depth < 0.68, S * 0.0011], [(p) => p.depth >= 0.68 && !p.near, 0], [(p) => p.near, S * 0.0095]]) {
      g.clearRect(0, 0, W, H);
      for (const p of pieces) if (test(p)) drawPiece(g, p, t);
      ctx.filter = blur ? `blur(${blur}px)` : 'none';
      ctx.drawImage(layer, 0, 0);
    }
    ctx.filter = 'none';
  };
}
