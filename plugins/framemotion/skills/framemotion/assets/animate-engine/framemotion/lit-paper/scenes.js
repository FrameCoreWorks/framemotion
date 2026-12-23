// =====================================================================
//  FrameMotion's starter scenes for the cut-paper style (FrameCore Works code, Apache-2.0): the same story, words and
//  bridge as upstream's starter, staged as a paper theatre with real light. Night: the lamp comes on as the spark
//  wakes, and its drawing of a garden lies on the desk. Morning: the garden from the drawing, in layers.
//  Depth comes from three things: layers that get paler with distance, one lit scene (a light map multiplied over the
//  paper), and a few cutouts so near the lens that they are soft.
// =====================================================================
const MOON = () => [LX(0.7), LY(WIDE ? 0.24 : 0.235), 62 * UNIT];
const SUN = () => [LX(0.7), LY(WIDE ? 0.24 : 0.235), 104 * UNIT];
let LIGHT = null;
// everything drawn so far is lit: `ambient` everywhere, plus lamps [x, y, radius, colour, strength, squash]
function lightMap(ambient, lamps) {
  if (!LIGHT) { LIGHT = document.createElement('canvas'); LIGHT.width = Math.round(W / 4); LIGHT.height = Math.round(H / 4); }
  const g = LIGHT.getContext('2d'), k = LIGHT.width / W;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = ambient; g.fillRect(0, 0, LIGHT.width, LIGHT.height);
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c, a, sq = 1] of lamps) {
    if (a <= 0) continue;
    g.setTransform(k, 0, 0, k * sq, x * k, y * k);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, c); q.addColorStop(0.35, c + 'b0'); q.addColorStop(0.7, c + '38'); q.addColorStop(1, c + '00');
    g.globalAlpha = Math.min(1, a); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  }
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(LIGHT, -W * 0.02, -H * 0.02, W * 1.04, H * 1.04); ctx.restore();
}
function glow(x, y, r, c, a) {   // light in the air
  if (a <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = a;
  const q = ctx.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(0.4, c + '66'); q.addColorStop(1, c + '00');
  ctx.fillStyle = q; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore();
}
function near(blur, f) { ctx.save(); ctx.filter = `blur(${(blur * UNIT).toFixed(1)}px)`; f({ grain: false, shade: false, shadow: false, tear: 0 }); ctx.restore(); }
function hill(y, k, c, key, o = {}) {   // one paper ridge across the frame
  const P = [[-60, H + 80]]; for (let i = 0; i <= 14; i++) { const x = -60 + (W + 120) * i / 14; P.push([x, y + (Math.sin(i * 0.9 + k * 2.1) * 34 + Math.sin(i * 0.37 + k * 5) * 58) * UNIT]); } P.push([W + 60, H + 80]);
  cut(P, c, { key, sb: 22, sy: -9, sx: 0, shc: 'rgba(20,40,40,0.28)', ...o });
}
function flower(x, y, s, c, key, k = 1, stem = 120, lean = 0) {
  if (k <= 0) return;
  const sway = Math.sin(TT * 1.7 + x * 0.01) * 5 + lean;
  ctx.save(); ctx.translate(x, y); ctx.scale(k * s, k * s);
  ink([[0, 0], [sway * 0.3, -stem * 0.5], [sway, -stem]], { w: 8, color: PAL.greenD, key: key + 's' });
  cut(rot(ellipsePts(22, -stem * 0.42, 26, 10, 0, 14), 0, -stem * 0.42, -0.5), PAL.greenD, { key: key + 'l1', sb: 5 });
  cut(rot(ellipsePts(-22, -stem * 0.3, 26, 10, 0, 14), 0, -stem * 0.3, 0.5), PAL.greenD, { key: key + 'l2', sb: 5 });
  ctx.translate(sway, -stem);
  for (let p = 0; p < 6; p++) { const a = p / 6 * TAU + 0.2; cut(ellipsePts(Math.cos(a) * 27, Math.sin(a) * 27, 23, 15, a, 16), c, { key: key + 'p' + p, sb: 7, sy: 4 }); }
  cut(ellipsePts(0, 0, 16, 16, 0, 16), PAL.yellow, { key: key + 'm', sb: 5, sy: 3 });
  ctx.restore();
}
function sceneNight() {
  const u = UNIT, [mx, my, mr] = MOON(), wake = TIMELINE.cues.wake, on = TT < wake ? 0 : clamp((TT - wake) / 0.12) * (TT < wake + 0.25 ? 0.72 + 0.28 * Math.abs(Math.sin((TT - wake) * 50)) : 1);
  cut(rect(-60, -60, W + 120, H + 120, 0), '#3b4a8c', { key: 'wallN', shadow: false, tear: 0, shade: false, pat: pat.dots('rgba(255,230,180,0.16)', 5, 70) });
  // the window: a deep frame, sky, stars, far hills, the moon (the bridge object)
  const wx = mx - 338 * u, wy = my - 190 * u, ww = 460 * u, wh = 540 * u;
  cut(rect(wx - 34 * u, wy - 34 * u, ww + 68 * u, wh + 68 * u, 8), PAL.wood, { key: 'win', sb: 26, sy: 14 });
  cut(rect(wx, wy, ww, wh, 2), '#1d2b66', { key: 'glass', shadow: false });
  ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
  const R = RNG('stars'); for (let i = 0; i < 46; i++) { const x = R.r(wx, wx + ww), y = R.r(wy, wy + wh * 0.8), s = R.r(3, 9) * u, ph = R.r(0, TAU); sparkle(x, y, s * (0.65 + 0.35 * Math.sin(TT * 3 + ph))); }
  [['#31458c', 0.66, 1], ['#26376f', 0.78, 2]].forEach(([c, f, k], i) => { const P = [[wx - 20, wy + wh + 20]]; for (let j = 0; j <= 8; j++) P.push([wx - 20 + (ww + 40) * j / 8, wy + wh * f + Math.sin(j * 1.1 + k * 2) * 26 * u]); P.push([wx + ww + 20, wy + wh + 20]); cut(P, c, { key: 'far' + i, sb: 14, sy: -5 }); });
  ctx.restore();
  cut(ellipsePts(mx, my, mr, mr, 0, 40), '#f6ecc8', { key: 'moon', sb: 20 });
  cut(rect(wx + ww / 2 - 9 * u, wy, 18 * u, wh, 0), PAL.wood, { key: 'bar', sb: 8 });
  cut(rect(wx - 62 * u, wy + wh + 20 * u, ww + 124 * u, 40 * u, 4), PAL.woodL, { key: 'sill', sb: 20, sy: 12 });
  cat(wx + 128 * u, wy + wh - 14 * u, 1.05 * u, PAL.charcoal, 'catN');
  if (WIDE || PORTRAIT) clock(LX(WIDE ? 0.4 : 0.2), LY(WIDE ? 0.24 : 0.335), 92 * u, 11, 52, 'clock');
  // the desk: its lamp, books, the mug, and the drawing of the garden
  const dy = LY(0.585), lx = LX(WIDE ? 0.14 : 0.17);
  cut(rect(-60, dy, W + 120, H - dy + 60, 0), PAL.woodL, { key: 'desk', tear: 0, pat: pat.grainWood('rgba(120,60,20,0.25)'), sy: -10, sb: 26 });
  books(LX(WIDE ? 0.72 : 0.84), dy + 34 * u, 1.25 * u, 'booksN');
  cut(ellipsePts(lx, dy + 26 * u, 104 * u, 30 * u, 0, 28), PAL.lamp, { key: 'lbase', sb: 18, sy: 10 });
  cut(capsulePts(lx, dy + 14 * u, lx - 36 * u, dy - 190 * u, 22 * u), '#c9a24a', { key: 'larm1' });
  cut(capsulePts(lx - 36 * u, dy - 190 * u, lx + 96 * u, dy - 372 * u, 22 * u), '#d9b45a', { key: 'larm2' });
  if (on > 0) cut(ellipsePts(lx + 154 * u, dy - 298 * u, 44 * u, 40 * u, 0, 24), '#fff3c4', { key: 'bulb', shadow: false });
  cut(rot([[lx + 62 * u, dy - 400 * u], [lx + 150 * u, dy - 400 * u], [lx + 238 * u, dy - 296 * u], [lx - 6 * u, dy - 296 * u]], lx + 106 * u, dy - 350 * u, -0.32), PAL.lamp, { key: 'shade', sb: 16, sy: 10, pat: pat.stripes('rgba(255,255,255,0.14)', 5, 26) });
  // what the spark drew: tomorrow
  ctx.save(); ctx.translate(LX(WIDE ? 0.52 : 0.4), dy + (WIDE ? 170 : 158) * u); ctx.rotate(-0.09); ctx.scale(u, u);
  cut(rect(-190, -118, 380, 236, 4), PAL.paper, { key: 'sheet', sb: 14, sy: 8 });
  pencil({ x0: -170, y0: 30, x1: 170, y1: 100 }, { key: 'dg', c: '#5aa05a', al: 0.75, per: 30, len: 34, a: -1.2, w: 3.4, max: 900 });
  pencil({ x0: 70, y0: -96, x1: 132, y1: -36 }, { key: 'ds', c: '#f0b52e', al: 0.9, per: 10, len: 30, a: 0.4, w: 4, max: 500 });
  [[-120, PAL.pink], [-52, PAL.purple], [20, '#ec7a4f'], [92, PAL.pink]].forEach(([x, c], i) => { ink([[x, 62], [x + 2, 8 + (i % 2) * 14]], { w: 5, color: '#3d7c46', key: 'dst' + i }); for (let p = 0; p < 5; p++) { const a = p / 5 * TAU; dot(x + 2 + Math.cos(a) * 13, 8 + (i % 2) * 14 + Math.sin(a) * 13, 9, c); } dot(x + 2, 8 + (i % 2) * 14, 7, '#f6cf55'); });
  ctx.restore();
  cut(capsulePts(LX(WIDE ? 0.66 : 0.63), dy + 196 * u, LX(WIDE ? 0.72 : 0.76), dy + 152 * u, 20 * u), PAL.orange, { key: 'crayon', sb: 8 });
  mug(LX(WIDE ? 0.88 : 0.87), dy + 176 * u, 1.15 * u, PAL.yellow, 'mugN');
  // the hero: asleep, then the light wakes it
  const hx = LX(WIDE ? 0.5 : 0.5), hop = TT > wake ? Math.abs(Math.sin(clamp((TT - wake) / 0.5) * Math.PI)) * 46 * u : 0;
  ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#3a1c08'; ctx.filter = `blur(${(12 * u).toFixed(1)}px)`; ctx.beginPath(); ctx.ellipse(hx + 26 * u, dy + 40 * u, (128 - hop / u) * u, 22 * u, 0, 0, TAU); ctx.fill(); ctx.restore();
  spark(hx, dy - 108 * u - hop, 158 * u, { rays: 7, mood: TT < wake ? 'focus' : TT < wake + 1 ? 'wow' : 'happy', key: 'hero', s: 0.72 + 0.28 * popS(wake) });
  // the light: a blue room, moonlight from the window, then the lamp
  lightMap('#4a5596', [[mx, my, 620 * u, '#8fa6e6', 0.62], [LX(0.42), dy + 260 * u, 520 * u, '#7288d0', 0.3 * (1 - on), 0.4],
    [lx + 230 * u, dy - 40 * u, 900 * u, '#ffc46a', 0.95 * on], [lx + 260 * u, dy + 120 * u, 700 * u, '#ffbf62', 0.6 * on, 0.45]]);
  glow(mx, my, 300 * u, '#c9d6ff', 0.5); glow(lx + 160 * u, dy - 290 * u, 460 * u, '#ffcf7a', 0.62 * on);
  // dust in the lamplight
  const D = RNG('dust'); for (let i = 0; i < 26; i++) { const x = lx + D.r(60, 620) * u + Math.sin(TT * 0.6 + i) * 16 * u, y = dy - D.r(-40, 330) * u - mod(TT * 12 + i * 7, 60) * u; ctx.globalAlpha = 0.5 * on * (0.4 + 0.6 * Math.abs(Math.sin(TT * 1.1 + i * 2))); dot(x, y, D.r(1.6, 3.6) * u, '#ffe9b8'); } ctx.globalAlpha = 1;
  near(13, (o) => { for (let i = 0; i < 4; i++) { const a = -1.95 + i * 0.36, L = (330 + (i % 2) * 90) * u, x = W + 40 * u, y = H * 0.93; cut(rot(ellipsePts(x + L / 2, y, L / 2, 46 * u, 0, 22), x, y, a + Math.PI * -0.12 + Math.sin(TT * 0.9 + i) * 0.015), '#10204a', { key: 'leafN' + i, ...o }); } });
  yearTag('night');
  capStrip('the spark wakes up');
}
function sceneMorning() {
  const u = UNIT, [sx, sy, sr] = SUN(), gy = LY(0.6);
  cut(rect(-60, -60, W + 120, H + 120, 0), '#bfe6dc', { key: 'wallM', shadow: false, tear: 0, shade: false });
  ctx.save(); const sky = ctx.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, 'rgba(86,176,196,0.62)'); sky.addColorStop(1, 'rgba(255,240,205,0.75)'); ctx.fillStyle = sky; ctx.fillRect(-60, -60, W + 120, gy + 120); ctx.restore();
  // the sun: paper rays turning slowly behind the disc (the bridge object)
  for (const [n, r1, c, w, dir] of [[14, 2.5, '#fbe3a0', 0.12, 1], [14, 1.8, '#f9d46a', 0.1, -1]]) for (let i = 0; i < n; i++) {
    const a = i / n * TAU + dir * TT * 0.09, g = EZ.back(seg(TT, E0 + 0.25, E0 + 0.95)); if (g <= 0) continue;
    cut([[sx + Math.cos(a - w) * sr * 0.9, sy + Math.sin(a - w) * sr * 0.9], [sx + Math.cos(a) * sr * (1 + (r1 - 1) * g), sy + Math.sin(a) * sr * (1 + (r1 - 1) * g)], [sx + Math.cos(a + w) * sr * 0.9, sy + Math.sin(a + w) * sr * 0.9]], c, { key: 'ray' + n + r1 + i, sb: 6, sy: 4, grain: 0.5 });
  }
  cut(ellipsePts(sx, sy, sr, sr, 0, 44), PAL.yellow, { key: 'sun', crayon: '#e6b23a', sb: 18 });
  // clouds hang on threads, two cards each
  [[0.86, 0.115, 0.8], [0.3, WIDE ? 0.16 : 0.3, 1.15], [0.93, 0.36, 1]].forEach(([fx, fy, k], i) => {
    const x = LX(fx) + Math.sin(TT * 0.8 + i * 2) * 16 * u, y = LY(fy), q = k * u;
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(x, -40); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
    const puff = (dx, dy2, r) => ellipsePts(x + dx * q, y + dy2 * q, r * q, r * 0.72 * q, 0, 26);
    [[-70, 12, 62], [66, 14, 58], [0, -14, 84]].forEach((p, j) => cut(puff(...p), j < 2 ? '#e8f3f2' : '#ffffff', { key: 'cloud' + i + j, sb: 16, sy: 10, shc: 'rgba(40,90,100,0.28)' }));
  });
  // the land, paler with distance
  hill(gy - 190 * u, 1, '#a5d6c0', 'h1', { shade: false }); hill(gy - 100 * u, 2.3, '#83c39b', 'h2'); 
  for (let i = 0; i < 9; i++) { const x = LX(0.03 + i * 0.12), y = gy - (70 - Math.sin(i * 1.7) * 26) * u, s = (0.7 + (i * 7 % 5) * 0.09) * u; cut([[x - 34 * s, y], [x, y - 150 * s], [x + 34 * s, y]], i % 2 ? '#4f9a78' : '#5fa986', { key: 'tree' + i, sb: 9 }); }
  hill(gy, 3.6, '#66b069', 'h3', { pat: pat.stripes('rgba(255,255,255,0.10)', 4, 22, 0.3) });
  // the hero, dancing on the ridge, with its shadow away from the sun
  const hy = gy - 128 * u, beatHop = Math.abs(Math.sin((TT - E0) / BEAT * Math.PI)) * 26 * u, hx = LX(WIDE ? 0.42 : 0.42);
  ctx.save(); ctx.globalAlpha = 0.26; ctx.fillStyle = '#123c22'; ctx.filter = `blur(${(11 * u).toFixed(1)}px)`; ctx.beginPath(); ctx.ellipse(hx - 70 * u, gy + 40 * u, 170 * u - beatHop, 24 * u, 0.06, 0, TAU); ctx.fill(); ctx.restore();
  spark(hx, hy - beatHop, 172 * u, { rays: 8, mood: 'happy', key: 'hero', rot: -Math.PI / 2 + Math.sin((TT - E0) / BEAT * Math.PI) * 0.09 });
  hill(gy + 150 * u, 5.2, '#4f9d57', 'h4', { pat: pat.stripes('rgba(255,255,255,0.08)', 5, 26, 0.24) });
  // the flowers of the drawing, one by one, nearer ones larger
  const row = [[0.12, 190, 1.25, PAL.pink], [0.33, 250, 1.45, PAL.purple], [0.56, 205, 1.3, '#ffffff'], [0.78, 262, 1.5, PAL.pink], [0.93, 190, 1.2, '#ffd9a0'], [0.22, 330, 1.7, '#ffffff'], [0.68, 350, 1.8, PAL.purple]];
  row.forEach(([fx, dy, s, c], i) => flower(LX(fx), gy + dy * u, s * u, c, 'fl' + i, popS(TIMELINE.cues.flowers + i * 0.22), 118, (i % 3 - 1) * 9));
  // two butterflies
  for (let i = 0; i < 2; i++) { const t = TT * 0.5 + i * 2.6, x = LX(0.76 + 0.16 * Math.sin(t * 1.3 + i)), y = gy - (150 + 90 * Math.sin(t * 2.1) + i * 60) * u, f = 0.35 + 0.65 * Math.abs(Math.sin(TT * 9 + i)), c = i ? PAL.purple : '#ec7a4f';
    for (const d of [-1, 1]) { cut(ellipsePts(x + d * 20 * f * u, y - 8 * u, 21 * f * u, 19 * u, d * 0.5, 16), c, { key: 'bf' + i + d, sb: 7 }); cut(ellipsePts(x + d * 15 * f * u, y + 14 * u, 14 * f * u, 12 * u, -d * 0.4, 14), c, { key: 'bg' + i + d, sb: 5 }); } ink([[x, y - 18 * u], [x, y + 20 * u]], { w: 5 * u, color: PAL.ink, key: 'bb' + i }); }
  // morning light from the sun's side
  lightMap('#c9d2d6', [[sx, sy, 1250 * u, '#ffe2a6', 0.62], [sx, sy + 300 * u, 1500 * u, '#5a4a30', 0.8]]);
  glow(sx, sy, 560 * u, '#fff0c0', 0.55);
  near(12, (o) => { for (let i = 0; i < 9; i++) { const left = i < 5, x = left ? (-20 + i * 46) * u : W - (-20 + (i - 5) * 52) * u, h = (300 - (i % 3) * 70) * u, b = Math.sin(TT * 1.2 + i) * 14 * u; cut([[x - 26 * u, H + 40], [x + b + (left ? 40 : -40) * u, H - h], [x + 26 * u, H + 40]], '#1f5a38', { key: 'gr' + i, ...o }); }
 });
  yearTag('morning');
  capStrip('and the garden grows');
}
