// The dusk finish of the launch-pixel engine (FrameCore Works code, Apache-2.0). Upstream's world is flat noon: three
// bands of sky and hills of one colour each. These edits, made while the page is built, run the same film into a
// 16-bit evening: a sun going down behind the castle with its halo dithered into the sky, stars, peaks and hills lit
// from the sun's side and fading into haze, pines, lit windows, birds, fireflies, a rim of light on the runner and
// grass passing close to the lens. Every pixel is still one palette colour on the whole-pixel grid, every scroll still
// repeats within the loop, and every new tone is mixed from the film's own palette, so `colors` recolours all of it.
function dusk(FILM) {
  const P = FILM.palette, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('').toUpperCase(); };
  const night = mix(mix(P.bg, P.deep, 0.75), P.ink, 0.66), mauve = mix(mix(P.deep, P.red, 0.42), P.ink, 0.12), rose = mix(P.red, P.skin, 0.22);
  // the sky, from the top down to the sun
  const sky = [night, mix(night, P.deep, 0.55), mix(P.deep, mauve, 0.45), mauve, mix(mauve, rose, 0.5), rose, mix(rose, P.orange, 0.62), mix(P.orange, P.gold, 0.45), P.gold, mix(P.gold, P.cream, 0.6)];
  const tones = sky.map((c, i) => { if (c === P.gold) return 'gold'; P[`dusk${i}`] = c; return `dusk${i}`; });
  Object.assign(P, {
    peak: mix(mauve, sky[4], 0.35), peakLit: mix(rose, P.skin, 0.35),
    hill: mix(mix(P.far, mauve, 0.7), P.deep, 0.18), hillLit: mix(P.far, P.orange, 0.72),
    wood: mix(P.leaf, night, 0.62), woodLit: mix(P.leaf, P.gold, 0.3), pine: mix(P.leaf, P.ink, 0.72),
    turf: mix(P.grass, P.orange, 0.22), blade: mix(P.leaf, night, 0.3), earth: mix(P.dirt, P.ink, 0.28), loam: mix(P.soil, P.ink, 0.3), clod: mix(P.soil, P.ink, 0.62),
    puff: mix(mauve, mix(P.sky2, P.skin, 0.75), 0.3), glow: mix(P.orange, mix(P.haze, P.skin, 0.8), 0.5), rim: mix(P.gold, P.white, 0.35),
  });
  const S = FILM.sprites, rows = (s) => s.sheet || s.art;
  for (const n of ['cloudBig', 'cloudMid', 'cloudSmall']) S[n].key = {w: 'puff', h: 'glow'};      // lit from below: the sun is under them
  for (const n of ['grassA', 'grassB', 'dirtA', 'dirtB', 'deep']) S[n].key = {g: 'turf', l: 'blade', d: 'earth', s: 'loam'};
  S.deep.key = {d: 'earth', s: 'loam'};
  for (const n of ['flower', 'daisy', 'tuft']) S[n].key = {...S[n].key, g: 'turf', l: 'blade'};
  S.castle.key = {f: 'hill', h: 'gold', r: 'red'};
  // the outline facing the sun catches its light
  for (const n of ['hero', 'hop', 'sign']) {
    S[n].key = {...S[n].key, R: 'rim'};
    const lit = rows(S[n]).map((r) => r.replace(/k(?=\.|$| )/g, 'R'));
    if (S[n].sheet) S[n].sheet = lit; else S[n].art = lit;
  }
  S.bird = {fps: 6, key: {b: 'pine'}, sheet: ['b...b ..... .....', '.b.b. bb.bb .....', '..b.. ..b.. bbbbb', '..... ..... b...b']};
  S.fly = {fps: 6, key: {g: 'gold', c: 'cream', t: 'turf'}, sheet: ['... ... .t. ... ...', '.t. .g. tct .g. .t.', '... ... .t. ... ...']};
  // clumps of grass close to the lens, grown blade by blade (each leans, thins to one pixel and may carry a flower)
  const clump = (w, h, n, seed) => {
    const g = Array.from({length: h}, () => Array(w).fill('.')), rnd = (i, k) => { const v = Math.sin((seed + i) * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < n; i++) {
      const x0 = 5 + (w - 10) * (i + 0.5) / n, mid = 1 - Math.abs(2 * x0 / w - 1), tall = h * (0.35 + 0.35 * mid + 0.28 * rnd(i, 1)), lean = (rnd(i, 2) - 0.5) * 13;
      for (let y = 0; y < tall; y++) { const u = y / tall, x = Math.round(x0 + lean * u * u), t = u < 0.45 ? 1 : 0; for (let k = 0; k <= t; k++) if (g[h - 1 - y]?.[x + k]) g[h - 1 - y][x + k] = 'b'; }
      const tx = Math.round(x0 + lean), ty = h - Math.ceil(tall);
      if (rnd(i, 3) > 0.8) for (const [dx, dy, c] of [[0, -1, 'r'], [-1, 0, 'r'], [0, 0, 'o'], [1, 0, 'r'], [0, 1, 'r']]) if (g[ty + dy]?.[tx + dx]) g[ty + dy][tx + dx] = c;
    }
    return {key: {b: 'clod', r: 'red', o: 'orange'}, art: g.map((q) => q.join(''))};
  };
  S.near1 = clump(46, 27, 17, 3); S.near2 = clump(30, 22, 11, 11); S.near3 = clump(64, 30, 25, 29);
  const own = Object.fromEntries(FILM.layers.map((l) => [l.id, l]));
  const wide = (FILM.formats || {})['16:9'];
  if (wide) {                                                                                       // on a wide frame the sun clears the title
    for (const l of wide.layers) if (l.id === 'FAR') Object.assign(l, {id: 'HILLS', sun: 200});
    wide.layers.push({id: 'SKY', sun: [200, 104, 25]}, {id: 'PEAKS', width: 340, sun: 200}, {id: 'NEAR', sun: 200});
  }
  FILM.layers = [
    {id: 'SKY', kind: 'dusk', pin: 'b', y: 142, tones, rows: 15, sun: [128, 104, 25], face: ['gold', 'cream', 'white'], stars: 70, star: ['puff', 'cream']},
    own.CLOUDS,
    {id: 'BIRDS', kind: 'strip', pin: 'b', width: 300, speed: 30, place: [['bird', 210, 96], ['bird', 219, 91], ['bird', 229, 95], ['bird', 236, 88]]},
    {id: 'PEAKS', kind: 'range', pin: 'b', width: 200, speed: 0, y: 142, sharp: [[-6, 90, 40], [36, 70, 26], [70, 60, 32], [104, 56, 17], [158, 84, 36]], fill: 'peak', lit: 'peakLit', haze: 'dusk6', sun: 128},
    own.CASTLE,
    {id: 'HILLS', kind: 'range', pin: 'b', width: own.FAR.width, speed: own.FAR.speed, y: own.FAR.y, bumps: own.FAR.bumps, fill: 'hill', lit: 'hillLit', haze: 'glow', foot: 142, sun: 128},
    {id: 'NEAR', kind: 'range', pin: 'b', width: 300, speed: 30, y: 142, bumps: own.NEAR.bumps, fill: 'wood', lit: 'woodLit', sun: 128,
      pines: [[8, 13], [15, 18], [23, 12], [58, 10], [88, 14], [96, 21], [105, 16], [112, 11], [146, 12], [170, 11], [178, 16], [214, 14], [222, 20], [231, 24], [240, 17], [249, 12], [276, 12]], pine: 'pine'},
    own.GROUND, own.PLANTS,
    {id: 'SHADE', kind: 'shade', by: 'HERO', pin: 'b', y: 146, color: 'blade'},
    own.HERO, own.COINS,
    {id: 'FLIES', kind: 'sparkles', pin: 'b', sprite: 'fly', box: [4, 116, 176, 142], n: 5, every: 2, seed: 19},
    own.ACME, own.QUEST, own.TWINKLE, own.START, own.URL,
    {id: 'LENS', kind: 'strip', pin: 'b', width: 600, speed: 120, place: [['near1', 20, 139], ['near2', 176, 144], ['near3', 330, 136], ['near2', 520, 144]]},
    own.DEMO,
  ];
}
// the kinds these layers draw with, added to the engine's own table
const KINDS = `
// dusk: tones from the zenith to the sun; near the sun the bands bend into its halo
BUILD.dusk = (L) => {
  const s = L.spec, T = s.tones.map(ix), face = s.face.map(ix), n = T.length, base = ly(s.y, L.pin), cx = lx(s.sun[0], L.pin), cy = ly(s.sun[1], L.pin), R = s.sun[2], step = s.rows * Math.max(1, PH / BPH);
  L.px = new Uint8Array(PW * PH);
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
    const up = (n - 3.2) - Math.max(0, base - 12 - y) / step, halo = 3.6 * Math.exp(-Math.max(0, d - R) / 21);
    const v = Math.max(0, Math.min(n - 1, up + halo * (0.4 + 0.6 * Math.min(1, Math.max(0, up) / 4)))), i = Math.floor(v);
    let c = shows(v - i, x, y) ? T[Math.min(n - 1, i + 1)] : T[i];
    if (d < R) { const u = (1 - (dy + R) / (2 * R)) * (face.length - 1) , k = Math.floor(u); c = shows(u - k, x, y) ? face[Math.min(face.length - 1, k + 1)] : face[k]; }
    L.px[y * PW + x] = c;
  }
  L.stars = Array.from({length: Math.round(s.stars * PW * PH / 32400)}, (_, j) => ({x: Math.floor(hash(41, j) * PW), y: Math.floor(Math.pow(hash(42, j), 1.4) * (base - 58)), c: ix(s.star[hash(43, j) > 0.6 ? 1 : 0]), n: 2 + Math.floor(hash(44, j) * 5), p: hash(45, j)}));
};
DRAW.dusk = (L, q) => {
  FB.set(L.px);
  for (const s of L.stars) if (Math.sin(cyc(q, s.n, s.p)) > -0.72) FB[s.y * PW + s.x] = s.c;
};
// range: hills or peaks lit from the side the sun stands on, dithered into haze at the foot, with pines on the crest
BUILD.range = (L) => {
  const s = L.spec, w = s.width, H0 = new Float32Array(w), at = (f) => { for (let x = 0; x < w; x++) H0[x] = Math.max(H0[x], f(x)); };
  for (const [cx, bw, bh] of s.bumps || []) for (const c of [cx - w, cx, cx + w]) at((x) => { const r = (x + 0.5 - c) / (bw / 2); return Math.abs(r) < 1 ? bh * Math.sqrt(1 - r * r) : 0; });
  for (const [cx, bw, bh] of s.sharp || []) for (const c of [cx - w, cx, cx + w]) at((x) => { const r = Math.abs(x + 0.5 - c) / (bw / 2); return r < 1 ? bh * (1 - r) + (r > 0.06 ? 2.4 * (hash(7, cx, Math.floor((x - c) / 3)) - 0.5) : 0) : 0; });
  L.width = w; L.h = Float32Array.from(H0, Math.round); L.base = ly(s.y, L.pin);
  L.c = [ix(s.fill), ix(s.lit), s.haze ? ix(s.haze) : -1, s.pine ? ix(s.pine) : -1]; L.sun = lx(s.sun, L.pin);
  L.foot = s.foot ? ly(s.foot, L.pin) : L.base;
  L.pines = (s.pines || []).map(([x, h]) => ({x, h, y: Math.round(H0[x]) - 2}));
};
DRAW.range = (L, q, sx, sy) => {
  const off = offAt(L.spec.speed || 0, q), w = L.width, [fill, lit, haze, pine] = L.c;
  if (pine >= 0) for (const p of L.pines) for (let X = mod(p.x - off + 8, w) - 8; X < PW + 8; X += w) {
    const foot = L.base - p.y + sy, side = X < L.sun ? 1 : -1;
    for (let k = 0; k < p.h; k++) {                        // three skirts, each wider than the last
      const y = foot - p.h + k, u = k / p.h * 3, half = Math.round((0.25 + (u - Math.floor(u)) * 0.75) * (1.2 + Math.floor(u) * 1.1) * p.h / 14);
      for (let i = -half; i <= half; i++) { const x = X + i + sx; if (x >= 0 && x < PW && y >= 0 && y < PH) FB[y * PW + x] = half > 0 && i === half * side && k > 1 ? lit : pine; }
    }
  }
  for (let X = 0; X < PW; X++) {
    const wx = mod(X - sx + off, w), h = L.h[wx], top = L.base - h + sy;
    if (h <= 0 && top >= L.base) continue;
    const slope = L.h[mod(wx + 3, w)] - L.h[mod(wx - 3, w)], away = (X < L.sun ? 1 : -1) * slope;   // rising towards the sun turns the face from it
    const near = Math.exp(-Math.abs(X - L.sun) / 70), light = Math.max(0.12, Math.min(1, 0.45 - away * 0.16)) * (0.45 + 0.75 * near), depth = 3 + h * 0.38;
    for (let y = Math.max(0, top); y < PH; y++) {
      const k = y - top; let c = k === 0 && light > 0.3 ? lit : shows(light * (1 - k / depth), X, y) ? lit : fill;
      if (haze >= 0) { const a = Math.min(1, k / Math.max(14, L.foot - top)) ** 1.7 * 0.62; if (shows(a, X + 1, y + 2)) c = haze; }
      FB[y * PW + X] = c;
    }
  }
};
// shade: the runner's shadow, long and away from the sun, smaller while in the air
BUILD.shade = (L) => { L.c = ix(L.spec.color); L.y = ly(L.spec.y, L.pin); };
DRAW.shade = (L, q, sx, sy) => {
  const h = BYID[L.spec.by], up = hopAt(h, q), w = Math.round(15 - up * 0.22), x1 = h.x + 13 - Math.round(up * 0.3);
  for (let j = 0; j < 2; j++) for (let i = 0; i < w - j * 3; i++) { const x = x1 - i - j * 2 + sx, y = L.y + j + sy; if (x >= 0 && x < PW && y < PH) FB[y * PW + x] = L.c; }
};
`;
const CORE = '\n/* ===== CORE BEGIN: shared/core.js, synced by tools/sync.mjs. Do not edit it here. ===== */';
const FILL = '// fill: the whole frame in one colour at a dithered opacity (fades to and from a colour)';
export default [
  [CORE, `\n(${dusk})(FILM);\n${CORE}`],
  [FILL, `${KINDS}${FILL}`],
];
