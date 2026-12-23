// The deep finish of the launch-particles engine (FrameCore Works code, Apache-2.0). Upstream's swarm is one flat
// layer of dots. These edits, made while the page is built, give it a space: more than twice the specks in the words
// and the mark, specks out of focus near the lens that pass by faster than the rest, and light that spreads from the
// swarm into the air, warm on one side and cool on the other. The words, moves, timing and the colour of every speck
// stay the film's.
const dense = (from, to) => [from, to];
export default [
  dense("    n: 4600, seed: 7,", "    n: 10600, seed: 7,"),
  dense("anchor: 'C', x: 540, y: 624,\n      fill: 'paper', dot: 1.25, spacing: 4.1,", "anchor: 'C', x: 540, y: 624,\n      fill: 'paper', dot: 0.92, spacing: 2.7,"),
  dense("{ id: 'mark', center: [540, 528], dot: 1.15, spacing: 4.1,", "{ id: 'mark', center: [540, 528], dot: 0.9, spacing: 2.75,"),
  dense("fill: 'signal', dot: 1.35, spacing: 3.2 },", "fill: 'signal', dot: 1, spacing: 2.3 },"),
  dense("{ fill: 'signal', dot: 1.3, spacing: 2.9 } }, dot: 1.15, spacing: 3.3,", "{ fill: 'signal', dot: 1, spacing: 2 } }, dot: 0.86, spacing: 2.2,"),
  dense("      swarm: { n: 7400 },                        // the frame is 1.7 x", "      swarm: { n: 17000 },                        // the frame is 1.7 x"),
  dense("      swarm: { n: 7400 },\n", "      swarm: { n: 17000 },\n"),
  dense("y: 496, spacing: 6, dot: 1.9,", "y: 496, spacing: 3.9, dot: 1.35,"),
  dense("cap: 216, spacing: 4.6, dot: 1.4 }", "cap: 216, spacing: 3, dot: 1.02 }"),
  dense("fit: 1120, spacing: 3.8, dot: 1.3 }", "fit: 1120, spacing: 2.5, dot: 0.98 }"),
  ['function paint(c, ta, tb, q) {', `const mixHex = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return 'rgb(' + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',') + ')'; };
let AIR = null, LENS = null;
function drawAir(c, gain) {                                  // the light of the swarm in the air: the same quarter-size picture, blurred wide
  const g0 = GL[0], w = Math.round(g0.width / 2), h = Math.round(g0.height / 2);
  if (!AIR) { const e = document.createElement('canvas'); e.width = w; e.height = h; AIR = [e, e.getContext('2d')]; }
  const [e, x] = AIR, px = (n) => (n * w / W * U).toFixed(3);
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'lighter';
  x.filter = 'blur(' + px(46) + 'px) brightness(1.7)'; x.drawImage(g0, 0, 0, w, h);
  x.filter = 'blur(' + px(150) + 'px) brightness(2.2)'; x.drawImage(g0, 0, 0, w, h);
  x.filter = 'none'; x.globalCompositeOperation = 'multiply';
  const g = x.createLinearGradient(0, h * 0.75, w, h * 0.25);
  g.addColorStop(0, PAL.signal); g.addColorStop(0.5, mixHex(PAL.signal, PAL.paper, 0.45)); g.addColorStop(1, '#5f8dff');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.globalAlpha = Math.min(1, 0.55 + 0.3 * gain); c.drawImage(e, 0, 0, W, H); c.restore();
}
function drawLens(c, t) {                                    // near the lens: large, soft, few, on their own whole-cycle drift
  if (!LENS) { const r = mulberry32(4711); LENS = Array.from({ length: 34 }, () => ({ x: r() * 1.3 - 0.15, y: r() * 1.3 - 0.15, z: r(), p: r() * TAU, q: r() * TAU, warm: r() < 0.38, k: r() < 0.5 ? 1 : 2 })); }
  const cam = camAt(t), w = TAU * t / FILM.DUR;
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const s of LENS) {
    const near = 1 + 1.5 * s.z, zoom = 1 + (cam.z - 1) * 3.2 * near;
    const x = W / 2 + (s.x * W - W / 2 + Math.sin(w + s.p) * 58 * U * near) * zoom, y = H / 2 + (s.y * H - H / 2 + Math.cos(w * s.k + s.q) * 34 * U * near) * zoom;
    const R = (7 + 27 * s.z * s.z) * U * zoom, mid = Math.min(1, Math.hypot((x - W / 2) / (W * 0.5), (y - H / 2) / (H * 0.5)));
    const a = (0.2 - 0.12 * s.z) * (0.75 + 0.25 * Math.sin(2 * w + s.q)) * (0.12 + 0.88 * mid * mid);   // the middle stays clear for the words
    const g = c.createRadialGradient(x, y, 0, x, y, R), col = s.warm ? PAL.signal : PAL.paper;
    g.addColorStop(0, col); g.addColorStop(0.7, col); g.addColorStop(0.86, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
  }
  c.restore();
}
function paint(c, ta, tb, q) {`],
  ["    if (gain > 1) { c.globalAlpha = gain - 1; c.drawImage(g1, 0, 0, W, H); }\n    c.restore();\n", "    if (gain > 1) { c.globalAlpha = gain - 1; c.drawImage(g1, 0, 0, W, H); }\n    c.restore();\n    drawAir(c, gain);\n"],
  ['  strokeBatches(c, bs, A, B, 1);\n  drawType(c, q);', '  strokeBatches(c, bs, A, B, 1);\n  drawLens(c, tb);\n  drawType(c, q);'],
];
