// The studio light of the launch-photo engine (FrameCore Works code, Apache-2.0). Upstream lays the user's photos on
// flat paper: a grey scrim, a hard drop shadow and a row of flat cards. These edits, made while the page is built, put
// them in a lit room whose colour comes from each photo itself: a scrim in the photo's own dark, window light on the
// page, a pool of light and a floor shadow for the cut-out with a glint running over it, and a turning row of cards on
// a floor that mirrors them. Photos, words, timing, crops and palette stay the film's.
const ROOM = `
/* ---------------- FrameMotion: the room's light ---------------- */
const TONE = new Map(), LAB = {};
const css = (a, k = 1) => \`rgba(\${a.map((v) => Math.round(v)).join(',')},\${k.toFixed(4)})\`;
const mixC = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function toneOf(I) {                                // the photo's backdrop: the mean of its two upper corners
  if (TONE.has(I)) return TONE.get(I);
  const [c, x] = mk2d(16, 16); x.imageSmoothingQuality = 'high'; x.drawImage(I.pre, 0, 0, 16, 16);
  const d = x.getImageData(0, 0, 16, 16).data, s = [0, 0, 0]; let n = 0;
  for (let j = 0; j < 7; j++) for (const i of [0, 1, 2, 13, 14, 15]) { const p = (j * 16 + i) * 4; if (d[p + 3] > 250) { n++; for (let k = 0; k < 3; k++) s[k] += d[p + k]; } }
  const m = n ? s.map((v) => v / n) : [200, 200, 200], g = (m[0] + m[1] + m[2]) / 3, out = m.map((v) => Math.max(0, Math.min(255, g + (v - g) * 3)));
  TONE.set(I, out); return out;
}
const deepOf = (I) => mixC(toneOf(I).map((v) => v * 0.27), rgbOf(PAL.ink), 0.3);
function blinds() {                                 // light through a window: soft slanted bars, drawn once
  if (LAB.bars) return LAB.bars;
  const k = 4, [c, x] = mk2d(Math.ceil(W * 1.4 / k), Math.ceil(H * 1.4 / k)), w = c.width, h = c.height, u = Math.min(W, H) / k;
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.filter = \`blur(\${(u * 0.022).toFixed(2)}px)\`; x.fillStyle = '#fff';
  x.translate(w * 0.46, h * 0.36); x.transform(1, -0.2, -0.42, 1, 0, 0);
  for (let i = -4; i < 5; i++) for (const s of [-1, 1]) x.fillRect(s < 0 ? -u * 0.52 : u * 0.03, i * u * 0.145, u * 0.49, u * 0.108);
  const im = x.getImageData(0, 0, w, h), d = im.data;
  for (let p = 0; p < d.length; p += 4) { d[p + 3] = 255 - d[p]; d[p] = d[p + 1] = d[p + 2] = 0; }   // what the window does not light
  x.putImageData(im, 0, 0); LAB.bars = c; return c;
}
function lightPage(c, Sc, t) {
  const bg = rgbOf(col(Sc.spec.bg || 'bg')), dark = (bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11) < 110, gallery = Sc.layers.find((L) => L.kind === 'gallery');
  if (dark) {
    let tone = [150, 150, 170];
    if (gallery) { let sum = 0; tone = [0, 0, 0]; for (const pc of pieces(gallery, t)) { const k = Math.max(0, 1 - Math.abs(pc.o)); sum += k; toneOf(pc.img).forEach((v, i) => { tone[i] += v * k; }); } tone = sum > 0.01 ? tone.map((v) => v / sum) : [150, 150, 170]; }
    const gy = gallery ? gallery.py : H * 0.4, R = Math.max(W, H) * 0.72, g = c.createRadialGradient(CX, gy, 0, CX, gy, R);
    for (const [k, a] of [[0, 0.5], [0.25, 0.36], [0.5, 0.17], [0.75, 0.05], [1, 0]]) g.addColorStop(k, css(tone, a));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (gallery) {                                  // where the floor starts, and what it catches
      const y = gy + gallery.h / 2 + 5 * FS, f = c.createLinearGradient(0, y, 0, H), ink = mixC(bg, [0, 0, 0], 0.35);
      f.addColorStop(0, css(ink, 0.3)); f.addColorStop(0.5, css(ink, 0.8)); f.addColorStop(1, css(ink, 0.95)); c.fillStyle = f; c.fillRect(0, y, W, H - y);
    }
    return;
  }
  const g = c.createRadialGradient(W * 0.4, H * 0.3, 0, W * 0.4, H * 0.3, Math.hypot(W, H) * 0.72);
  g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.45, 'rgba(255,255,255,0.12)'); g.addColorStop(1, css(mixC(bg, rgbOf(PAL.shade), 0.55), 0.05));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const go = Sc.wrap ? 0 : (t - Sc.t0) * 14 * FS;   // the sun moves while a page is read; the lockup's page stays, it holds the loop
  c.save(); c.globalAlpha = 0.045; c.imageSmoothingQuality = 'high'; c.drawImage(blinds(), -W * 0.2 + go, -H * 0.2 + go * 0.3, W * 1.4, H * 1.4); c.restore();
}
function poolUnder(c, L, pc) {                      // the cut-out floats: light behind it, its shadow on the floor below
  const h = pc.h * pc.sc, w = pc.w * pc.sc, still = L.py + L.h / 2, y = Math.min(H - 26 * FS, still + 70 * FS), up = Math.max(0, y - (pc.y + h / 2)), k = Math.max(0, 1 - up / (260 * FS));
  c.save(); c.globalAlpha = pc.op * 0.62; c.globalCompositeOperation = 'soft-light';
  let g = c.createRadialGradient(pc.x, pc.y - h * 0.1, 0, pc.x, pc.y - h * 0.1, h * 0.8);
  g.addColorStop(0, '#fff'); g.addColorStop(0.45, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'multiply'; c.globalAlpha = pc.op * (0.2 + 0.45 * k);
  const tone = mixC(toneOf(L.scene.layers.find((q) => q.kind === 'photo')?.img ?? L.img), rgbOf(PAL.shade), 0.55), r = w * (0.72 + up / (900 * FS));
  c.translate(pc.x + 10 * FS, y); c.scale(1, 0.13); g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [s, a] of [[0, 1], [0.3, 0.75], [0.6, 0.28], [1, 0]]) g.addColorStop(s, css(tone, a));
  c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
}
function glint(c, L, pc, t) {                       // one band of light crosses the cut-out, only where it is opaque
  const at = L.spec.enter ? L.spec.enter.at : 0, u = (t - at - 0.75) / 1.15; if (u <= 0 || u >= 1) return;
  const I = L.img, key = \`g|\${I.id}\`; let s = SPRITES2.get(key); if (!s) { const [k, x] = mk2d(I.pre.width, I.pre.height); s = {c: k, x}; SPRITES2.set(key, s); }
  const x = s.x, w = s.c.width, h = s.c.height, e = u * u * (3 - 2 * u), X = -0.7 * w + e * 2.4 * w;
  x.globalCompositeOperation = 'copy'; x.drawImage(I.pre, 0, 0); x.globalCompositeOperation = 'source-in';
  const g = x.createLinearGradient(X - w * 0.26, 0, X + w * 0.26, h * 0.12);
  for (const [k, a] of [[0, 0], [0.4, 0.12], [0.5, 0.62], [0.56, 0.2], [0.7, 0.34], [1, 0]]) g.addColorStop(k, \`rgba(255,255,255,\${a})\`);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  c.save(); c.translate(pc.x, pc.y); c.rotate(pc.rot); c.scale(pc.sc, pc.sc); c.globalAlpha = pc.op * 0.8; c.globalCompositeOperation = 'screen'; c.drawImage(s.c, -pc.w / 2, -pc.h / 2, pc.w, pc.h); c.restore();
}
function drawTurned(c, L, pc, t) {                  // a card standing on the floor, turned to face the middle, with its mirror image
  if (!(pc.op > 0.002)) return;
  const w = Math.ceil(L.w), h = Math.ceil(L.h), m = Math.ceil(h * 0.34), gap = Math.round(10 * FS), key = \`t|\${L.id}\`;
  let s = SPRITES2.get(key); if (!s) { const [k, x] = mk2d(w, h + gap + m); s = {c: k, x}; SPRITES2.set(key, s); }
  const x = s.x; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, s.c.height);
  const face = () => {
    x.save(); framePath(x, 0, 0, w, h, L.radius); x.clip(); drawFit(x, pc.img, frameMap(L, pc, t, pc.img), 0, 0, w, h);
    if (pc.dim > 0.002) { const g = x.createLinearGradient(pc.o > 0 ? 0 : w, 0, pc.o > 0 ? w : 0, 0), n = rgbOf(col(L.dimRole)); g.addColorStop(0, css(n, Math.min(1, pc.dim * 1.45))); g.addColorStop(1, css(n, pc.dim * 0.5)); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    const g = x.createLinearGradient(0, 0, w * 0.7, h * 0.6); g.addColorStop(0, 'rgba(255,255,255,0.2)'); g.addColorStop(0.42, 'rgba(255,255,255,0.05)'); g.addColorStop(0.43, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.restore(); x.save(); x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 2 * FS; framePath(x, FS, FS, w - 2 * FS, h - 2 * FS, L.radius - FS); x.stroke(); x.restore();
  };
  x.save(); x.beginPath(); x.rect(0, h + gap, w, m); x.clip(); x.translate(0, 2 * h + gap); x.scale(1, -1); face(); x.restore();
  x.globalCompositeOperation = 'destination-in'; const f = x.createLinearGradient(0, h + gap, 0, h + gap + m); f.addColorStop(0, 'rgba(0,0,0,0.34)'); f.addColorStop(0.5, 'rgba(0,0,0,0.1)'); f.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = f; x.fillRect(0, 0, w, h + gap + m);
  x.globalCompositeOperation = 'source-over'; face();
  c.save(); c.translate(pc.x, pc.y + L.h * (1 - pc.sc) / 2); c.rotate(pc.rot); c.globalAlpha = pc.op; c.imageSmoothingQuality = 'high';
  const a = Math.max(-1, Math.min(1, pc.o)) * 34 * DEG, cos = Math.cos(a), sin = Math.sin(a), F = L.w * 2.6, foot = L.h / 2 * pc.sc;
  if (Math.abs(a) < 1e-4) c.drawImage(s.c, -w / 2 * pc.sc, foot - h * pc.sc, w * pc.sc, s.c.height * pc.sc);
  else {                                            // column by column on whole pixels, so no seam shows; the outer edge comes towards the lens
    const p = cos * pc.sc, q = sin * pc.sc, X = (u) => u * p * F / (F - u * q), U = (v) => v * F / (p * F + v * q), l = X(-w / 2), r = X(w / 2), off = pc.x - Math.floor(pc.x);
    for (let v = Math.floor(l + off) - off; v < r; v++) {
      const v0 = Math.max(l, v), v1 = Math.min(r, v + 1); if (v1 - v0 < 0.01) continue;
      const u0 = U(v0) + w / 2, u1 = U(v1) + w / 2, k = pc.sc * F / (F - ((u0 + u1) / 2 - w / 2) * q);
      c.globalAlpha = pc.op * (v1 - v0); c.drawImage(s.c, Math.max(0, u0), 0, Math.min(w - Math.max(0, u0), Math.max(0.5, u1 - u0)), s.c.height, v, foot - h * k, 1, s.c.height * k);
    }
  }
  c.restore(); c.globalAlpha = 1;
}
/* ---------------- drawing ---------------- */
function framePath(`;
export default [
  ['/* ---------------- drawing ---------------- */\nfunction framePath(', ROOM],
  ['const [r, gg, b] = rgbOf(L.fill);', "const lit = L.scene.layers.find((q) => q.kind === 'photo'), [r, gg, b] = lit ? deepOf(lit.img).map(Math.round) : rgbOf(L.fill);"],
  ["if (masked || Sc.spec.bg) { c.fillStyle = col(Sc.spec.bg || 'bg'); c.fillRect(0, 0, W, H); }", "c.fillStyle = col(Sc.spec.bg || 'bg'); c.fillRect(0, 0, W, H); if (!Sc.layers.some((L) => L.kind === 'photo' && L.spec.full)) lightPage(c, Sc, t);"],
  ['< 2 * W) drawPhotoLike(c, L, pc, t);\n    return;', "< 2 * W) (L.style === 'row' ? drawTurned : drawPhotoLike)(c, L, pc, t);\n    return;"],
  ["if (L.kind === 'cutout') return drawCutout(c, L, ps[0], t);", "if (L.kind === 'cutout') { poolUnder(c, L, ps[0]); drawCutout(c, L, ps[0], t); return glint(c, L, ps[0], t); }"],
  ["h: 760, depth: 1, shadow: { blur: 30, dx: 26, dy: 34, op: 0.3 },", "h: 760, depth: 1, shadow: { blur: 44, dx: 20, dy: 40, op: 0.16 }, loop: { bob: [4, 9], sway: [4, 0.7] },"],
  // at 4:5 the words stood above their scrim, on the pale plinth: they keep to the bottom edge with it
  ["  formats: {\n    '9:16': {", "  formats: {\n    '4:5': { scenes: [{ id: 'hook', layers: [{ id: 'NEW', pin: 'b' }] }] },\n    '9:16': {"],
];
