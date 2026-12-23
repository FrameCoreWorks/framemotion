// The night light of the launch-story engine (FrameCore Works code, Apache-2.0). Upstream draws its sets in flat fills,
// so a night scene reads as dark blue shapes. These edits, made while the page is built, light them: every plate gets a
// form shadow, wet ground and floors mirror what stands over them, the neon and the lamps bloom and rim the hero, the
// map is a city at night seen from the air, the phone hangs in front of a room out of focus, and the hero watches the
// news from the couch. Story, words, timing, hero, camera and palette stay the film's.
const NOIR = `
/* ---------------- FrameMotion: night light ---------------- */
const NL = {};
const layer = (k, w = W, h = H) => { if (!NL[k]) { const cv = mkCanvas(w, h); NL[k] = { cv, x: cv.getContext('2d', { willReadFrequently: true }) }; } return NL[k]; };
function form(c, p, x, y, w, h) {                   // light from above over a flat fill
  if (w < 60 * U || h < 40 * U) return;
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba('white', 0.13)); g.addColorStop(0.35, rgba('white', 0.02)); g.addColorStop(0.55, rgba('ink', 0)); g.addColorStop(1, rgba('ink', 0.42));
  c.fillStyle = g; c.fill(p);
}
function under(c, x, y, w, h, a = 0.5) {            // a soft contact shadow
  c.save(); c.translate(x, y); c.scale(w, h); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba('ink', a)); g.addColorStop(0.6, rgba('ink', a * 0.5)); g.addColorStop(1, rgba('ink', 0)); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
}
// What stands above the line y, upside down below it: soft, rippled, fading with the distance. Works in canvas px, so the
// camera's scale and position are read from the transform.
function mirror(c, y, a, t, o = {}) {
  const m = c.getTransform(), y0 = Math.round(m.f + y * m.d), n = Math.min(H - y0, y0); if (n < 4) return;
  const L = layer('mirror'), x = L.x, step = 4, deep = o.deep || 1, wav = (o.wave == null ? 9 : o.wave) * U;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
  x.filter = \`blur(\${((o.blur || 5) * U).toFixed(2)}px)\`; x.drawImage(ctxOf(c), 0, y0 - n, W, n, 0, 0, W, n); x.filter = 'none';
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'screen'; if (o.clip) { c.setTransform(m); c.clip(o.clip); c.setTransform(1, 0, 0, 1, 0, 0); }
  for (let v = 0; v < H - y0; v += step) {
    const s = n - (v + step) * deep; if (s < 0) break;
    const k = v / (H - y0), off = (Math.sin(v * 0.085 / U - t * 2.1) + 0.6 * Math.sin(v * 0.21 / U + t * 3.3)) * wav * (0.2 + k);
    c.globalAlpha = a * Math.pow(1 - k, 0.7) * (1 - (o.band == null ? 0.28 : o.band) * (1 - Math.sin(v * 0.13 / U + 1.3 * Math.sin(v * 0.031 / U) - t * 1.1)) / 1);
    c.drawImage(L.cv, 0, s, W, step * deep, off, y0 + v, W, step);
  }
  c.restore();
}
const ctxOf = (c) => c.canvas;
function streaks(c, y, t, list) {                   // lamps and neon in wet asphalt: long, broken, trembling
  c.save(); c.globalCompositeOperation = 'screen';
  for (const [x, role, w, len, a] of list) for (let v = 0, st = 6; v < len; v += st) {
    const k = v / len, q = Math.sin(v * 0.11 - t * 2.4 + x) + 0.7 * Math.sin(v * 0.047 + t * 1.3 + x * 2), ww = w * U * (0.55 + 0.9 * k) * (0.75 + 0.25 * q), dx = q * 9 * U * (0.3 + k), al = a * Math.pow(1 - k, 1.3) * Math.min(1, v / 30) * clamp(0.62 + 0.4 * q, 0.08, 1);
    const X = x * U + dx, g = c.createLinearGradient(X - ww, 0, X + ww, 0); g.addColorStop(0, rgba(role, 0)); g.addColorStop(0.5, rgba(role, al)); g.addColorStop(1, rgba(role, 0));
    c.fillStyle = g; c.fillRect(X - ww, y + v * U, 2 * ww, st * U + 0.6);
  }
  c.restore();
}
function beam(c, x, y, x0, x1, y1, role, a) {       // light falling from a point: a soft cone
  const g = c.createLinearGradient(0, y, 0, y1); g.addColorStop(0, rgba(role, a)); g.addColorStop(1, rgba(role, 0));
  for (const k of [1, 0.72, 0.44]) { c.fillStyle = g; c.beginPath(); c.moveTo(x - 6 * U, y); c.lineTo(x + 6 * U, y); c.lineTo(lerp(x, x1, k), y1); c.lineTo(lerp(x, x0, k), y1); c.fill(); }
}
function bokeh(c, t, seed, n, roles, a, y0 = 0, y1 = H) {   // lights of a room or a street far out of focus
  for (let i = 0; i < n; i++) {
    const r = (46 + hash(seed, i, 3) * 120) * U, x = hash(seed, i, 1) * W + Math.sin(t * 0.35 + i) * 14 * U, y = lerp(y0, y1, hash(seed, i, 2)) + Math.cos(t * 0.3 + i * 2) * 10 * U, ro = roles[i % roles.length], k = a * (0.5 + 0.5 * hash(seed, i, 4)) * (0.9 + 0.1 * Math.sin(t * 1.7 + i * 3));
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(ro, k * 0.55)); g.addColorStop(0.82, rgba(ro, k * 0.75)); g.addColorStop(0.93, rgba(ro, k)); g.addColorStop(1, rgba(ro, 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
/* the hero's rim: which lamp stands on which side of them, per set */
const RIMS = { street: [[-1, 'neon', 0.75], [1, 'amber', 0.35]], room: [[1, 'lamp', 0.7], [-1, 'neon', 0.3]], back: [[-1, 'neon', 0.7], [1, 'neon', 0.7]] };
let RIM = null;
function rimLight(c, R, B, K) {
  const w = B.w * K * U * 0.56, h = (B.h + 60) * K * U;
  const y = R.T(0, 0)[1], x = R.x; let g = c.createLinearGradient(0, y - h, 0, y);
  g.addColorStop(0.35, rgba('ink', 0)); g.addColorStop(1, rgba('ink', 0.5)); c.fillStyle = g; c.fillRect(x - 2 * w, y - 2 * h, 4 * w, 3 * h);
  for (const [s, role, a] of RIM || []) {
    g = c.createLinearGradient(x + s * w * 1.02, 0, x + s * w * 0.3, 0); g.addColorStop(0, rgba(role, a)); g.addColorStop(0.4, rgba(role, a * 0.35)); g.addColorStop(1, rgba(role, 0));
    c.fillStyle = g; c.fillRect(x - 2 * w, y - 2 * h, 4 * w, 3 * h);
  }
}
/* the city from the air: the map's blocks stand up, streets glow, the route lies on the ground */
SETS.map.draw = function (c, Sc, lt, td, dn, t) {
  const M = Sc.map || {}, len = Math.max(0.1, Sc.t1 - Sc.t0), q = lt / len, tilt = 0.9, rot = lerp(0.13, -0.07, q), F = 1750, near = lerp(-60, 40, q);
  const ca = Math.cos(tilt), sa = Math.sin(tilt), cr = Math.cos(rot), sr = Math.sin(rot), oy = H / 2 - 40 * U;
  const P = (x, y, z = 0) => { const X0 = x - 540, Y0 = y - 960, X = X0 * cr - Y0 * sr, Y = X0 * sr + Y0 * cr, d = F - near - Y * sa - z * ca, k = F / Math.max(120, d); return [CX + X * k * U, oy + (Y * ca - z * sa) * k * U, k]; };
  const quad = (pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); };
  const fog = (k) => clamp((k - 0.3) / 0.5, 0, 1), shade = (r, k, m = 0) => mix(col('bg'), m ? mix(col(r), col('ink'), m) : col(r), fog(k));
  c.fillStyle = col('bg'); c.fillRect(0, 0, W, H);
  glow(c, CX, 330 * U, 900 * U, 'steel', 0.5);
  const riv = (x) => 1530 + 90 * Math.sin(x / 260), G0 = -3, G1 = 11;
  for (let k = G0; k <= G1; k++) {                  // streets: lamp light on the ground, up and down, then across
    const x = k * 170 + 110; for (let y = -2600; y < 2100; y += 170) { const a = P(x - 14, y), b = P(x + 14, y), d = P(x + 14, y + 170), e = P(x - 14, y + 170); quad([a, b, d, e], rgba('sodium', 0.2 * fog(a[2]))); }
  }
  for (let r = -16; r < 12; r++) { const y = r * 170 + 120, a = P(-600, y - 12), b = P(1900, y - 12), d = P(1900, y + 12), e = P(-600, y + 12); quad([a, b, d, e], rgba('sodium', 0.14 * fog(a[2]))); }
  { const up = [], dn1 = []; for (let x = -700; x <= 1900; x += 100) { up.push(P(x, riv(x) - 60)); dn1.push(P(x, riv(x) + 60)); } quad([...up, ...dn1.reverse()], mix(col('night'), col('fog'), 0.45)); }
  for (let i = 0; i < 26; i++) {                    // cars: white one way, red the other
    const v = i % 2, k = Math.floor(hash(41, i, 1) * 9) - 1, s = 90 + hash(41, i, 2) * 90, y = ((hash(41, i, 3) * 2600 + (v ? 1 : -1) * lt * s) % 2600 + 2600) % 2600 - 1000, p = P(k * 170 + 110 + (v ? 7 : -7), y);
    if (fog(p[2]) > 0.05) { glow(c, p[0], p[1], 20 * U * p[2], v ? 'white' : 'neon', 0.75 * fog(p[2])); }
  }
  const R = Sc.route, onRoute = (x, y) => R.pts.some(() => false) || Sc.pins.some((p) => Math.abs(p.x - x) < 130 && y > p.y - 40 && y < p.y + 210);
  for (let r = -17; r < 12; r++) for (const k of [...Array(G1 - G0 + 1).keys()].map((i) => i + G0).sort((a, b) => Math.abs(b * 170 - 500) - Math.abs(a * 170 - 500))) {
    const x = k * 170 - 42, y = r * 170 + 138, mx = x + 67, my = y + 67, j = hash(11, r + 40, k + 9);
    if (Math.abs(my - riv(mx)) < 135) continue;
    const parts = j < 0.3 ? [[0, 0, 134, 134]] : j < 0.65 ? [[0, 0, 62, 134], [72, 0, 62, 134]] : [[0, 0, 134, 62], [0, 72, 62, 62], [72, 72, 62, 62]];
    parts.forEach(([ax, ay, bw, bd], n) => {
      const e = hash(13, r * 31 + k, n + 2), tall = my < 560 ? 60 + e * e * 420 : 24 + e * 74, h = onRoute(x + ax + bw / 2, y + ay + bd / 2) ? Math.min(tall, 26) : tall;
      const X0 = x + ax, X1 = X0 + bw, Y0 = y + ay, Y1 = Y0 + bd, a = P(X0, Y1), b = P(X1, Y1), A = P(X0, Y1, h), B = P(X1, Y1, h), Cc = P(X1, Y0, h), D = P(X0, Y0, h), kk = A[2]; if (fog(kk) < 0.02) return;
      const sideX = (a[0] + b[0]) / 2 < CX ? X1 : X0, s0 = P(sideX, Y1), s1 = P(sideX, Y0), S1 = P(sideX, Y0, h), S0 = P(sideX, Y1, h);
      quad([s0, s1, S1, S0], shade('night', kk, 0.35)); quad([a, b, B, A], shade('dusk', kk, 0.25));
      quad([A, B, Cc, D], shade(e > 0.86 ? 'fog' : 'steel', kk, e > 0.86 ? 0.25 : 0.2));
      c.strokeStyle = rgba('haze', 0.4 * fog(kk)); c.lineWidth = 1.6 * U * kk; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();
      const cols = Math.floor(bw / 15), rows = Math.floor(h / 17);   // lit windows on the street side
      for (let i = 0; i < cols; i++) for (let u = 0; u < rows; u++) if (hash(17, r * 97 + k * 7 + n, i * 40 + u) < 0.3) { const w0 = P(X0 + 6 + i * 15, Y1, 6 + u * 17), w1 = P(X0 + 13 + i * 15, Y1, 15 + u * 17); c.fillStyle = rgba(hash(19, i, u + k) < 0.8 ? 'amber' : 'glass', 0.85 * fog(kk)); c.fillRect(w0[0], w1[1], Math.max(1, w1[0] - w0[0]), Math.max(1, w0[1] - w1[1])); }
      if (h > 260 && Math.sin(t * 3 + e * 20) > 0) glow(c, (D[0] + Cc[0]) / 2, D[1], 16 * U, 'neon', 0.9);
    });
  }
  const sky = c.createLinearGradient(0, 0, 0, 640 * U); sky.addColorStop(0, rgba('bg', 0.96)); sky.addColorStop(0.5, rgba('bg', 0.7)); sky.addColorStop(1, rgba('bg', 0)); c.fillStyle = sky; c.fillRect(0, 0, W, 640 * U);   // night haze over the far city: the title's ground
  const raw = (M.route || []), k = easeIO((lt - R.at) / R.dur);
  if (k > 0 && raw.length > 1) {                    // the route, a light laid on the streets
    const seg = raw.slice(1).map(([x, y], i) => Math.hypot(x - raw[i][0], y - raw[i][1])), L = seg.reduce((a, b) => a + b, 0), pts = []; let rest = k * L;
    for (let i = 0; i < seg.length && rest > 0; i++) { const f = Math.min(1, rest / seg[i]); for (let j = pts.length ? 1 : 0; j <= 12; j++) pts.push(P(lerp(raw[i][0], raw[i + 1][0], f * j / 12), lerp(raw[i][1], raw[i + 1][1], f * j / 12), 4)); rest -= seg[i]; }
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [w, r0, a] of [[60, 'neon', 0.12], [34, 'neon', 0.22], [15, 'neon', 1], [5, 'white', 0.75]]) { c.strokeStyle = rgba(r0, a); c.lineWidth = w * U; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); }
    const tip = pts[pts.length - 1]; glow(c, tip[0], tip[1], 110 * U, 'neon', 0.7); glow(c, tip[0], tip[1], 46 * U, 'white', 0.9);
  }
  for (const p of Sc.pins) {                        // pins stand on the ground: a ring of light, a stem, a head, a name
    const kk = S(lt - p.at, spring('POP')); if (kk < 0.02) continue;
    const g0 = P(p.x, p.y), up = P(p.x, p.y, 92 * kk), ring = ((lt - p.at) % 1.8) / 1.8;
    c.save(); c.translate(g0[0], g0[1]); c.scale(1, ca); for (const [r, a] of [[34 + ring * 90, 0.8 * (1 - ring)], [30, 0.9]]) { c.strokeStyle = rgba('amber', a * Math.min(1, kk)); c.lineWidth = 5 * U; c.beginPath(); c.arc(0, 0, r * U, 0, TAU); c.stroke(); } c.restore();
    glow(c, g0[0], g0[1], 120 * U, 'amber', 0.4 * Math.min(1, kk));
    line(c, g0[0], g0[1], up[0], up[1], 7 * U, 'amber');
    c.save(); c.translate(up[0], up[1]); c.scale(kk, kk);
    c.fillStyle = col('amber'); c.beginPath(); c.arc(0, 0, 24 * U, 0, TAU); c.fill(); c.fillStyle = rgba('white', 0.6); c.beginPath(); c.arc(-7 * U, -8 * U, 8 * U, 0, TAU); c.fill();
    setFont(c, fontStr('hud', 36 * U)); const tw = c.measureText(p.id).width;
    box(c, -tw / 2 - 18 * U, -104 * U, tw + 36 * U, 60 * U, 'ink', 12 * U, 0); say(c, p.id, 0, -61 * U, 'hud', 36 * U, 'hud'); c.restore();
  }
  const tk = S(lt - 0.1, spring('POP'));
  if (M.title) { c.save(); c.translate(CX, 300 * U); c.scale(tk, tk); sayInk(c, M.title, 0, 0, 'title', 110 * U, 'white', 'center', 0.16); c.restore(); }
};
SETS.street.roles.push('lamp', 'ink'); SETS.map.roles.push('sodium', 'glass', 'bg', 'ink');
const lightAfter = {
  car(c, Sc, lt, td, t) {                           // each street lamp that passes sweeps over the cabin
    const p = (lt * 0.45 * 3) % 1, x = lerp(-0.4, 1.4, p) * W, a = 0.2 * Math.sin(Math.PI * p), g = c.createLinearGradient(x - 260 * U, 0.6 * H, x + 260 * U, 0.7 * H);
    g.addColorStop(0, rgba('sodium', 0)); g.addColorStop(0.5, rgba('sodium', a)); g.addColorStop(1, rgba('sodium', 0)); c.fillStyle = g; c.fillRect(0, 0.6 * H, W, 0.4 * H);
    for (const s of [-1, 1]) glow(c, CX + s * 140 * U, 0.6 * H + 200 * U, 230 * U, 'screen', 0.13);
  },
  room(c, Sc, lt, td, t) {
    if ((Sc.room || {}).view === 'window') return;
    beam(c, 870 * U, 1040 * U, 560 * U, 1180 * U, 1500 * U, 'lamp', 0.1); beam(c, 870 * U, 945 * U, 760 * U, 980 * U, 560 * U, 'lamp', 0.1);
  },
  desk(c) { beam(c, 200 * U, -120 * U, -300 * U, 1250 * U, 1900 * U, 'lamp', 0.09); },
  tv(c, Sc, lt, td, t) {                            // you on the couch, in the light of the screen
    const x = CX - 210 * U, y = 1800 * U, fl = 0.85 + 0.15 * hash(0x77, Math.floor(t * FPS), 1), nod = Math.sin(td * 1.1) * 5 * U;
    const p = new Path2D(); p.moveTo(x - 190 * U, H + 40 * U); p.bezierCurveTo(x - 190 * U, y - 170 * U + nod, x - 150 * U, y - 330 * U + nod, x, y - 330 * U + nod); p.bezierCurveTo(x + 150 * U, y - 330 * U + nod, x + 190 * U, y - 170 * U + nod, x + 190 * U, H + 40 * U); p.closePath();
    const pom = new Path2D(); pom.arc(x, y - 352 * U + nod, 36 * U, 0, TAU);
    for (const [q, lw] of [[pom, 0.01], [p, 26]]) { c.fillStyle = mix(col('beanieDk'), col('ink'), 0.62); c.fill(q); c.save(); c.clip(q); const g = c.createLinearGradient(0, y - 390 * U, 0, y - 230 * U); g.addColorStop(0, rgba('screen', 0.4 * fl)); g.addColorStop(1, rgba('screen', 0)); c.lineWidth = lw * U; c.strokeStyle = g; c.stroke(q); c.restore(); }
    c.save(); c.clip(p); for (let k = -5; k <= 5; k++) line(c, x + k * 36 * U, y - 60 * U, x + k * 26 * U, y - 340 * U + nod, 5 * U, 'ink', 0.4); c.fillStyle = mix(col('beanieDk'), col('ink'), 0.78); c.fillRect(x - 220 * U, y - 70 * U + nod, 440 * U, 62 * U); c.fillStyle = mix(col('skinDk'), col('ink'), 0.8); c.fillRect(x - 220 * U, y - 8 * U + nod, 440 * U, 400 * U); c.restore();
  },
};
SETS.tv.roles.push('beanieDk', 'skinDk');
function bloom(c, a) {                              // light spills over the edges of what is bright
  const k = 8, w = Math.ceil(W / k), h = Math.ceil(H / k), L = layer('bloom', w, h), x = L.x;
  x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingQuality = 'high'; x.globalCompositeOperation = 'copy'; x.drawImage(ctxOf(c), 0, 0, w, h);
  const im = x.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]), f = m > 132 ? (m - 132) / 123 : 0; d[i] *= f; d[i + 1] *= f; d[i + 2] *= f; }
  x.putImageData(im, 0, 0);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'screen'; c.imageSmoothingQuality = 'high';
  for (const [b, o] of [[14, 0.5], [46, 0.6]]) { c.filter = \`blur(\${(b * U).toFixed(1)}px)\`; c.globalAlpha = a * o; c.drawImage(L.cv, 0, 0, W, H); }
  c.restore();
}
function grain(c, n) {                              // a film's grain, another piece of one drawn tile each frame
  if (!NL.grain) { const L = layer('grain', 512, 512), im = L.x.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = hash(0x6A1, i, 1) - 0.5; im.data[4 * i] = im.data[4 * i + 1] = im.data[4 * i + 2] = v > 0 ? 255 : 0; im.data[4 * i + 3] = Math.abs(v) * 34; } L.x.putImageData(im, 0, 0); }
  const ox = Math.floor(hash(0x6A2, n, 1) * 512), oy = Math.floor(hash(0x6A2, n, 2) * 512);
  for (let y = -oy; y < H; y += 512) for (let x = -ox; x < W; x += 512) c.drawImage(NL.grain.cv, x, y);
}
/* ---------------- HUD cards`;
const wet = `const pud = [0, 1, 2, 3, 4, 5, 6].map((i) => [hash(9, i, 1) * W, gy + (50 + hash(9, i, 3) * 330) * U, (150 + hash(9, i, 2) * 240) * U]);
    mirror(c, gy, 0.6, t, { blur: 9, wave: 12, deep: 2.8 });
    streaks(c, gy, t, [[160, 'neon', 120, 520, 0.85], [295, 'lamp', 26, 300, 0.4], [505, 'lamp', 26, 330, 0.45], [610, 'amber', 46, 380, 0.5], [715, 'lamp', 26, 330, 0.45], [925, 'lamp', 26, 300, 0.4]]);
    { const p = new Path2D(); for (const [x, y, w] of pud) { p.moveTo(x + w, y); p.ellipse(x, y, w, w * 0.13, 0, 0, TAU); } mirror(c, gy, 0.8, t, { blur: 3, wave: 5, clip: p, deep: 2.8 }); c.lineWidth = 2 * U; c.strokeStyle = rgba('haze', 0.22); c.stroke(p);
      for (let i = 0; i < 22; i++) { const [x, y, w] = pud[i % 7], per = 0.7 + hash(33, i, 1) * 0.6, ph = ((t + hash(33, i, 2) * per) % per) / per; c.strokeStyle = rgba('glass', 0.5 * (1 - ph)); c.beginPath(); c.ellipse(x + (hash(33, i, 3) - 0.5) * 1.5 * w, y + (hash(33, i, 4) - 0.5) * 0.16 * w, ph * 34 * U, ph * 7 * U, 0, 0, TAU); c.stroke(); } }
    `;
export default [
  ['/* ---------------- HUD cards', NOIR],
  ["  const p = rr(x, y, w, h, r);\n  if (fill) { c.fillStyle = col(fill); c.fill(p); }\n  if (lw) {", "  const p = rr(x, y, w, h, r);\n  if (fill) { c.fillStyle = col(fill); c.fill(p); form(c, p, x, y, w, h); }\n  if (lw) {"],
  // ground and floors
  ["glow(c, CX, 860 * U, 1100 * U, 'screen', 0.22 * fl);", "glow(c, CX, 800 * U, 1300 * U, 'screen', 0.42 * fl);"],
  ["c.fillStyle = rgba('screen', 0.12 * fl); c.fillRect(0, 1560 * U, W, 30 * U);", "glow(c, CX, 1560 * U, 700 * U, 'screen', 0.16 * fl); c.fillStyle = rgba('screen', 0.12 * fl); c.fillRect(0, 1560 * U, W, 30 * U);"],
  ["    line(c, 160 * U, 640 * U, 160 * U, 260 * U, 22 * U, 'ink');   // the sign on its pole", `    for (let f = 0; f < 2; f++) for (let k = 0; k < 5; k++) { const x = (85 + k * 210) * U, y = (f ? 1118 : 712) * U; if (hash(6, f, k) < 0.25) continue; beam(c, x, y, x - 95 * U, x + 95 * U, y + 330 * U, 'lamp', 0.13); glow(c, x, y, 60 * U, 'lamp', 0.55); c.fillStyle = col('white'); c.fillRect(x - 13 * U, y - 4 * U, 26 * U, 8 * U); }   // a lamp over a door
    glow(c, 160 * U, 520 * U, 820 * U, 'neon', 0.3); line(c, 160 * U, 640 * U, 160 * U, 260 * U, 22 * U, 'ink');   // the sign on its pole`],
  ["for (let i = 0; i < 6; i++) { const x = hash(9, i, 1) * W, w = (120", `${wet}for (let i = 0; i < 0; i++) { const x = hash(9, i, 1) * W, w = (120`],
  ["vgrad(c, 0, fy, W, H - fy, [[0, 'woodDk'], [1, 'ink']]);", "vgrad(c, 0, fy, W, H - fy, [[0, 'woodDk'], [1, 'ink']]);\n    mirror(c, fy, 0.4, 0, { blur: 16, wave: 0 });"],
  ["[vp[0] - 20 * U, vp[1]]], 'steel', 0);   // the road", "[vp[0] - 20 * U, vp[1]]], 'dusk', 0);   // the road\n    glow(c, vp[0], vp[1], 520 * U, 'sodium', 0.3);"],
  ["    glow(c, vp[0], vp[1] + 40 * U, 300 * U, 'sodium', 0.18);", "    glow(c, vp[0], vp[1] + 40 * U, 300 * U, 'sodium', 0.18);\n    mirror(c, vp[1], 0.75, t, { blur: 11, wave: 5, band: 0.05, deep: 1.5 });"],
  ["    const cx0 = 820 * U, cy0 = gy + 120 * U;           // the getaway car, parked", "    const cx0 = 820 * U, cy0 = gy + 120 * U;           // the getaway car, parked\n    under(c, cx0, cy0 + 50 * U, 330 * U, 40 * U, 0.9);"],
  // things lie on what holds them
  ["function cashStack(c, x, y, w, h, tilt = 0) {\n", "function cashStack(c, x, y, w, h, tilt = 0) {\n  if (w > 100 * U) under(c, x + w * 0.04, y + h * 0.5, w * 0.62, h * 0.5, 0.75);\n"],
  ["    const mx = CX, my = 1000 * U;                     // the counting machine", "    const mx = CX, my = 1000 * U;                     // the counting machine\n    under(c, mx + 60 * U, my + 200 * U, 480 * U, 110 * U, 0.85);"],
  // the phone: a room out of focus, a slow sway, light from the screen
  ["for (let i = 0; i < 9; i++) glow(c, hash(21, i, 1) * W, hash(21, i, 2) * H, (80 + hash(21, i, 3) * 160) * U, i % 3 ? 'lamp' : 'neon', 0.12);", "glow(c, W * 0.85, H * 0.2, 800 * U, 'neon', 0.22); glow(c, W * 0.05, H * 0.75, 800 * U, 'lamp', 0.2); bokeh(c, t, 21, 17, ['lamp', 'neon', 'amber'], 0.3);\n    c.save(); c.translate(CX, 960 * U); c.rotate(Math.sin(lt * 0.9 + 0.6) * 0.022); c.translate(-CX, -960 * U); glow(c, CX, 960 * U, 900 * U, 'screen', 0.2);"],
  ["    glow(c, px, py, 700 * U, 'screen', 0.08);\n", "    glow(c, px, py, 700 * U, 'screen', 0.08);\n    c.restore();\n"],
  // the last question stands over wet ground, one light per answer
  ["    drawRain(c, t, 0.35, 0xA1);\n", "    beam(c, CX - 260 * U, -200 * U, -200 * U, CX, 1500 * U, 'amber', 0.1); beam(c, CX + 260 * U, -200 * U, CX, W + 200 * U, 1500 * U, 'neon', 0.13);\n    drawRain(c, t, 0.35, 0xA1);\n"],
  // the hero
  ["smoothPath(boilPts(lit, seed + 2, dn, BOIL), true));\n  c.restore();", "smoothPath(boilPts(lit, seed + 2, dn, BOIL), true)); rimLight(c, R, B, K);\n  c.restore();"],
  ["c.lineTo(b[0], b[1]); c.stroke(); }\n    c.restore();\n    inked(c, dome, null, LINE);", "c.lineTo(b[0], b[1]); c.stroke(); }\n    rimLight(c, R, B, K); c.restore();\n    inked(c, dome, null, LINE);"],
  // the frame
  ["  if (Sc.hero) drawCharacter(c, Sc.hero, td, dn);\n  c.restore();", "  if (Sc.set === 'question') mirror(c, 1440 * U, 0.5, t, { blur: 7, wave: 12 });\n  if (lightAfter[Sc.set]) lightAfter[Sc.set](c, Sc, lt, td, t);\n  RIM = Sc.hero ? (Sc.hero.spec.view === 'back' ? RIMS.back : RIMS[Sc.set]) : null;\n  if (Sc.hero) drawCharacter(c, Sc.hero, td, dn);\n  c.restore(); bloom(c, Sc.set === 'tv' || Sc.set === 'question' ? 0.45 : 0.8);"],
  ["  vignette(c);\n  drawHud", "  vignette(c); grain(c, Math.floor(t * FPS + 1e-6));\n  drawHud"],
];
