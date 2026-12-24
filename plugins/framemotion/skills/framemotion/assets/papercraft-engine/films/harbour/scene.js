// FrameMotion papercraft film "harbour": a fishing harbour at dawn that folds up out of the page.
// Original FrameCore Works code (Apache-2.0) on the bundled papercraft kit (xikhar/papercraft, MIT): the kit's
// popup-3d harness, its paper, hinges, light and lens, and the countryside example's printers for trees, bushes,
// rocks, wood and houses. The world, its layout, palette, choreography, camera and title card are this film's own.
//
// Timeline (10 s at the film's own pace): 0-0.8 s the flat print (it already shows what will rise); 0.8-2.6 s the
// land rises in a ripple from the shore inland; 1.6 s the houses; 2.5 s the lighthouse, the money shot; 4.4 s the
// title card folds up in front; the camera pushes in from 0.6 s and holds from 8.5 s; dawn light warms all the way.
// Settings come from the page's ?params= JSON: title, subtitle (the words on the title card).
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { prismFold, platform, imageCard } from 'papercraft/lib/paperkit-3d.js';
import { glideSchedule, polarCameraPos, checkContinuity } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import * as EX from 'papercraft/examples/countryside.js';
import { boxHouse } from 'papercraft/examples/built-ground.js';
import { createHarness } from 'papercraft/templates/popup-3d/harness.js';

const DURATION = 10;
window.PAPERCRAFT_FILM = { duration: DURATION };
let given = {};
try { given = JSON.parse(new URLSearchParams(location.search).get('params') || '{}'); } catch { given = {}; }
const TITLE = (given.title || 'Good morning, harbour').trim();
const SUBTITLE = (given.subtitle ?? 'a pop-up world folded from paper').trim();
const NIGHT = given.time === 'night';   // the same harbour from dusk into a moonlit night: lit windows, the lighthouse at work
// Layers (FrameMotion's layered work): each is its own block with a switch, so a render can turn layers off and show
// the one below without them. layers_off: any of 'type' (the title card), 'motion' (choreography: everything rises at
// once at the start, the camera holds its last framing), 'depth' (life and lens blur), 'look' (the dawn light:
// plain daylight instead). Blocking (layer 1) is the world itself; sound (layer 6) is tools/paper-audio.mjs.
const OFF = new Set(Array.isArray(given.layers_off) ? given.layers_off : []);
const LAYER = { type: !OFF.has('type'), motion: !OFF.has('motion'), depth: !OFF.has('depth'), look: !OFF.has('look') };

// The title face: Fraunces (OFL), from FrameMotion's bundled fonts (the builder serves them at /_build/fonts/).
const faces = [['FM Fraunces Black', 'fraunces/Fraunces-Black.ttf'], ['FM Fraunces SemiBold', 'fraunces/Fraunces-SemiBold.ttf']];
for (const [family, file] of faces) {
  try { const f = new FontFace(family, `url(/_build/fonts/${file})`); await f.load(); document.fonts.add(f); }
  catch { console.warn(`papercraft harbour: font ${file} not found; the title falls back to a serif`); }
}

// ---- 1. palette: a cool dawn sea, warm sandstone land, terracotta, teal and cream roofs, one red-and-cream lighthouse
const C = {
  ground: '#cdbf9c', land: '#bfb184', landWarm: '#d3c39a', meadow: '#9fae78', sea: '#4f9aa6', seaDeep: '#2f6f80', foam: '#f3ead6',
  sand: '#e6d6ad', path: '#efe2c2', stone: '#b8a88c', rock: '#9c9384', pine: '#4f7a4c', leafA: '#6f9b55', leafB: '#8aa35a', bush: '#5f8f6a',
  trunk: '#6e4a30', wood: '#a06c43', ink: '#3a2a1e', red: '#c4503b', cream: '#f4ead4', roofA: '#c4583e', roofB: '#3f7f86', roofC: '#d49a4a',
  wallA: '#f0dcb8', wallB: '#e6cfa6', wallC: '#d9e0d8', window: '#ffc860', door: '#3f6f7a', hull: '#2f5f74', hullB: '#b5523c', sail: '#f2e8d2',
};

// the shore: the sea fills the left of the page; a rocky point runs out into it where the lighthouse stands
const POINT = { x: -19, z: -10 };
const shore = (z) => -5 + 2.4 * Math.sin(z * 0.16 + 0.6) + 1.4 * Math.sin(z * 0.37) - 13.5 * Math.exp(-(((z - POINT.z) / 4.6) ** 2));
const BOUNDS = { x0: -140, x1: 110, z0: -160, z1: 90 };   // far past every frame: no page edge shows
const seaOutline = () => { const p = [[BOUNDS.x0 - 2, BOUNDS.z1 + 2]]; for (let z = BOUNDS.z1 + 2; z >= BOUNDS.z0 - 2; z -= 0.6) p.push([shore(z), z]); p.push([BOUNDS.x0 - 2, BOUNDS.z0 - 2]); return p; };
const inSea = (x, z, m = 0) => x < shore(z) + m;
const TARGET = [-7, 2.2, -6];   // between the lighthouse and the houses: what the camera keeps in the frame

const H = createHarness({ ground: C.ground, stock: '#f6efe0', bounds: BOUNDS, autoOpen: false, roam: true, crossTurn: 40, mood: LAYER.look ? 'dusk' : null,
  view: { pitch: 46, dist: 70, target: TARGET }, subject: [POINT.x + 4, POINT.z], focus: TARGET,
  lens: { focusBand: 0.8, ramp: 0.45, maxBlur: LAYER.depth ? 4.5 : 0 } });

const TALL = H.frame.aspect < 1.3;   // square and upright frames (H.frame.tall is a ratio, 1 for a wide frame, so it is no switch)

// ---- 2. the printed ground: washes, the sea with its foam line, a sand rim, the quay path, meadow drifts -------------
const PATH = P2.pathLine([[shore(12) + 3, 12], [-1, 5], [2, -1], [4, -8], [3, -16], [6, -26]]).pts;
H.printGround(({ g, ppu, X, Z, rnd, washes, torn, bandOf, line, drifts, water }) => {
  washes([C.land, C.landWarm, C.land, C.meadow]);
  const sand = []; for (let z = BOUNDS.z1 + 2; z >= BOUNDS.z0 - 2; z -= 0.6) sand.push([shore(z) + 2.2 + 0.4 * Math.sin(z * 0.9), z]);
  sand.push([BOUNDS.x0 - 2, BOUNDS.z0 - 2], [BOUNDS.x0 - 2, BOUNDS.z1 + 2]);
  torn(sand, C.sand);
  water(seaOutline(), { colors: [C.sea, C.seaDeep], rim: null, inset: 0.4, flow: 0.15, density: 0.8 });
  g.setLineDash([0.9 * ppu, 0.6 * ppu]);   // the foam: a broken pale line just off the shore (not round the sheet's edge)
  const foam = []; for (let z = BOUNDS.z1; z >= BOUNDS.z0; z -= 0.5) foam.push([shore(z) - 0.9 - 0.2 * Math.sin(z * 1.3), z]);
  line(foam, 0.16, P2.rgba(C.foam, 0.85)); g.setLineDash([]);
  torn(bandOf(PATH, 1.25), C.path);
  line(PATH, 0.5, P2.rgba('#fff7e4', 0.5));
  drifts((x, y) => {   // grass ticks and sea pinks on the land only
    const wx = x / ppu + BOUNDS.x0, wz = y / ppu + BOUNDS.z0;
    if (inSea(wx, wz, 3)) return;
    if (rnd() < 0.8) { g.strokeStyle = P2.rgba(rnd() < 0.5 ? '#6f8048' : '#93a060', 0.7); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 4 - rnd() * 5); g.stroke(); }
    else { g.fillStyle = rnd() < 0.5 ? '#f1d6d8' : '#f6ecd2'; for (let q = 0; q < 5; q++) { const t = q / 5 * 6.283; g.beginPath(); g.arc(x + Math.cos(t) * 2, y + Math.sin(t) * 2, 1.4, 0, 7); g.fill(); } }
  });
});

// ---- 3. the pieces ---------------------------------------------------------------------------------------------------
let rnd = P2.rng(211);
const between = (a, b) => a + rnd() * (b - a);
const D = P2.draw2;
const mound = (w, h, lobes = 7, depth = 0.18) => P2.shape.mound(rnd, { w, h, lobes, depth });
const plain = (c) => (P) => { P.gradient(P2.shade(c, 0.1), P2.shade(c, -0.14), 0.5); P.felt(0.5); P.innerShade(P2.shade(c, -0.5), { alpha: 0.22, blurPx: 8 }); };
const K = {
  pine: () => { const h = between(6.5, 9); return [P2.roughen(EX.shape.pine(rnd, { w: h * 0.58, h }), rnd), EX.paintPine({ leaf: C.pine, trunk: C.trunk, ink: C.ink })]; },
  tree: () => { const h = between(5.5, 7.5); return [P2.roughen(EX.shape.tree(rnd, { w: h * 0.8, h, canopy: 0.72, trunk: 0.24 }), rnd), EX.paintTree({ leaf: rnd() < 0.5 ? C.leafA : C.leafB, trunk: C.trunk, ink: C.ink }, { trunkTop: 0.28 })]; },
  bush: () => { const w = between(3, 4.4); return [P2.roughen(mound(w, w * 0.6, 8, 0.14), rnd), EX.paintBush({ leaf: C.bush }, { bands: 2 })]; },
  rock: () => { const w = between(2.6, 4.2); return [P2.roughen(mound(w, w * 0.55, 4, 0.1), rnd), EX.paintRock({ stone: C.rock, ink: C.ink })]; },
  tuft: () => [P2.shape.mound(rnd, { w: 2.8, h: 2, lobes: 7, depth: 0.42 }), EX.paintBush({ leaf: '#8c9c5a' }, { bands: 1, flowers: false, motifs: false })],
};
const ngon = (n, r) => Array.from({ length: n }, (_, k) => [r * Math.cos(2 * Math.PI * k / n), r * Math.sin(2 * Math.PI * k / n)]);
const fold = { paper: H.paper };
const placed = [];   // [x, z, radius] of every piece: nothing stands in another
const free = (x, z, r) => !inSea(x, z, 1.2) && placed.every(([px, pz, pr]) => Math.hypot(x - px, z - pz) > r + pr);
const nearPath = (x, z, m) => PATH.some(([px, pz]) => Math.hypot(x - px, z - pz) < m);
const WAVES = { shore: [], houses: [], light: [], boats: [], title: null };   // handles by when they rise

// the lighthouse: a ten-sided tower in red and cream bands with a lantern on a flat gallery, on its rocky point
const stripes = (P) => {
  P.gradient(P2.shade(C.cream, 0.04), P2.shade(C.cream, -0.1), 0.5); P.felt(0.4);
  P.draw((g) => { const { box } = P; g.fillStyle = C.red; for (let i = 0; i < 4; i++) { const y0 = box.y0 + box.h * (0.12 + i * 0.24); g.fillRect(box.x0 - 1, y0, box.w + 2, box.h * 0.11); } });
  P.innerShade(P2.shade(C.red, -0.5), { alpha: 0.2, blurPx: 6 });
};
{
  const { x, z } = POINT, tower = prismFold(ngon(10, 1.6), { ...fold, h: 8.6, roof: 'flat', paints: { wall: [stripes, stripes], roof: plain(C.stone) }, print: H.cardOpts(x, z), center: true });
  const t = H.popup(null, null, { node: tower, x, z, height: 8.6, solid: 1.7 });
  const lantern = prismFold(ngon(8, 1.05), { ...fold, h: 1.5, roof: 'pyramid', roofH: 1.4, paints: { wall: plain('#ffd27a'), roof: plain(C.red) }, print: H.cardOpts(x, z), center: true });
  const l = H.popup(null, null, { node: lantern, parent: tower.userData.top, x: 0, z: 0, height: 2.9, order: t.order + 0.6 });
  H.glowing(l.group); H.lamp(x, 9.6, z, 1.2, 16);
  WAVES.light.push(t, l); placed.push([x, z, 2.2]);
  for (let i = 0; i < 6; i++) {   // rocks round its foot
    const a = i / 6 * Math.PI * 2 + 0.4, r = between(2.6, 3.6), rx = x + Math.cos(a) * r, rz = z + Math.sin(a) * r * 0.8;
    WAVES.shore.push(H.popup(...K.rock(), { x: rx, z: rz, yaw: between(-0.4, 0.4), scale: between(0.7, 1) })); placed.push([rx, rz, 1.2]);
  }
  const keeper = boxHouse({ w: 3.6, d: 3, wallH: 2.6, roofH: 1.9, colors: { wall: C.wallA, roof: C.roofB, window: C.window, ink: C.ink, door: C.door }, paper: H.paper, seed: 17, print: H.cardOpts(x + 5, z + 1.5) });
  const k = H.popup(null, null, { node: keeper, x: x + 5.2, z: z + 1.6, height: 4.5, yaw: -0.35, solid: 2.2 });
  H.glowing(k.group); WAVES.houses.push(k); placed.push([x + 5.2, z + 1.6, 2.6]);
}

// the harbour row: box-fold houses on the land side of the path, roofs in three colours
const HOMES = [[2.6, 3.5, C.roofA, C.wallA], [6.4, -3, C.roofB, C.wallB], [-1.2, -9.5, C.roofC, C.wallC], [9.4, -11, C.roofA, C.wallB], [1.6, -16.5, C.roofB, C.wallA], [8.2, 4.5, C.roofC, C.wallC]];
const chimneys = [];
HOMES.forEach(([x, z, roof, wall], i) => {
  const w = between(3.8, 4.8), node = boxHouse({ w, d: between(3.2, 3.8), wallH: between(2.8, 3.4), roofH: between(2, 2.6), windows: 2,
    colors: { wall, roof, window: C.window, ink: C.ink, door: C.door }, paper: H.paper, seed: 40 + i, print: H.cardOpts(x, z) });
  const h = H.popup(null, null, { node, x, z, height: 6, yaw: between(-0.35, 0.15), solid: w * 0.5 });
  if (node.userData.chimneyTop) chimneys.push(node.userData.chimneyTop);
  H.glowing(h.group); WAVES.houses.push(h); placed.push([x, z, w * 0.62]);
  if (NIGHT && i % 2 === 0) H.lamp(x - 0.6, 1.5, z + 2.6, 0.8, 8);   // light from the doors on the path
});

// the jetty: a plank deck on posts from the sand into the sea, and three boats that bob on the water
{
  const z = 16.5, x = shore(z) - 1.5;   // clear of the title card, which stands at z 7 to 8
  const deck = platform({ ...fold, w: 7.5, d: 2.4, h: 0.9, paints: { face: EX.paintWood({ wood: C.wood }, { planks: 2 }), deck: EX.paintWood({ wood: '#b88452' }, { planks: 6, vertical: true }), support: EX.paintWood({ wood: C.wood }, { planks: 1 }) }, print: H.cardOpts(x, z) });
  WAVES.shore.push(H.popup(null, null, { node: deck, x, z, height: 0.9, yaw: Math.PI / 2 - 0.1 }));
}
const boat = (hull) => P2.fromDrawing((g) => { g.beginPath(); g.moveTo(-1.9, 0.5); g.lineTo(1.9, 0.5); g.lineTo(1.4, 0); g.lineTo(-1.5, 0); g.closePath(); g.fill(); D.rect(g, -0.08, 0.5, 0.16, 3.1); g.beginPath(); g.moveTo(0.12, 0.8); g.lineTo(0.12, 3.5); g.lineTo(1.6, 0.9); g.closePath(); g.fill(); }, { w: 4, h: 3.7 });
const boatPaint = (hull) => (P) => {
  P.gradient(C.sail, P2.shade(C.sail, -0.08), 0.5); P.felt(0.3);
  P.draw((g) => { const { box } = P; g.fillStyle = hull; g.fillRect(box.x0 - 1, box.y0 + box.h * 0.84, box.w + 2, box.h * 0.17); g.fillStyle = C.ink; g.fillRect(box.x0 + box.w * 0.46, box.y0, box.w * 0.035, box.h * 0.85); });
};
for (const [z, dx, hull] of [[0.5, -5, C.hull], [-2, -10, C.hullB], [TALL ? 17 : 25, -8, C.hull]]) {
  const x = shore(z) + dx;
  WAVES.boats.push(H.popup(boat(), boatPaint(hull), { x, z, yaw: between(-0.5, 0.5), scale: between(0.95, 1.15) }));
}

// the fill: pines and round trees inland, bushes, tufts and stones between, never on the path or in the sea
rnd = P2.rng(377);
for (let gz = -40; gz <= 24; gz += 3.4) for (let gx = -30; gx <= 40; gx += 3.4) {
  const x = gx + (rnd() - 0.5) * 2.6, z = gz + (rnd() - 0.5) * 2.6, inland = x - shore(z);
  if (!H.inFrame(x, z, 0.12, 4) || nearPath(x, z, 2.2)) continue;
  const roll = rnd();
  if (inland > 6 && roll < 0.5 && free(x, z, 1.8)) { WAVES.shore.push(H.popup(...(rnd() < 0.6 ? K.pine() : K.tree()), { x, z, cross: true, sway: 0.6 })); placed.push([x, z, 1.8]); }
  else if (roll < 0.8 && free(x, z, 1.1)) { WAVES.shore.push(H.popup(...(inland < 5 ? K.rock() : K.bush()), { x, z, yaw: (rnd() - 0.5) * 0.6, scale: between(0.75, 1.05) })); placed.push([x, z, 1.2]); }
  else if (free(x, z, 0.6)) { WAVES.shore.push(H.popup(...K.tuft(), { x, z, yaw: (rnd() - 0.5) * 0.7, scale: between(0.6, 0.9), sway: 0.6 })); placed.push([x, z, 0.6]); }
}
// hills closing the top of the frame
rnd = P2.rng(91);
for (let k = 0; k < 3; k++) {
  const w = 34 - k * 6, h = 10 - k * 2, z = -50 + k * 4, x = 6 + (k - 1) * 14;
  const pts = []; for (let i = 0; i <= 28; i++) { const t = i / 28; pts.push([w / 2 - t * w, h * Math.pow(Math.sin(Math.PI * t), 1.4) * (0.94 + 0.06 * Math.sin(t * 13 + k))]); }
  WAVES.shore.push(H.popup(P2.roughen(pts, rnd), EX.paintHill({ ground: P2.shade(C.meadow, -0.22 + k * 0.1), accent: C.cream, ink: C.ink }), { x, z, res: 0.7 }));
}

// ---- layer 2, type: the title card: a cream banner with notched ends, printed in ink with a terracotta rule, standing in front
const titleCard = () => {
  const S = 4, measure = document.createElement('canvas').getContext('2d');
  measure.font = `${120 * S}px 'FM Fraunces Black', serif`; const tw = measure.measureText(TITLE).width;
  measure.font = `${72 * S}px 'FM Fraunces SemiBold', serif`; const sw = SUBTITLE ? measure.measureText(SUBTITLE).width : 0;
  const W = Math.max(tw, sw) + 260 * S, Hh = (SUBTITLE ? 350 : 240) * S, notch = 70 * S;
  const c = document.createElement('canvas'); c.width = Math.ceil(W); c.height = Math.ceil(Hh);
  const g = c.getContext('2d');
  g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W - notch, Hh / 2); g.lineTo(W, Hh); g.lineTo(0, Hh); g.lineTo(notch, Hh / 2); g.closePath();
  g.fillStyle = C.cream; g.fill(); g.lineWidth = 10 * S; g.strokeStyle = C.red; g.stroke();
  g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `${120 * S}px 'FM Fraunces Black', serif`; g.fillText(TITLE, W / 2, (SUBTITLE ? 165 : 160) * S);
  if (SUBTITLE) { g.fillStyle = C.red; g.fillRect(W / 2 - 90 * S, 196 * S, 180 * S, 6 * S); g.fillStyle = P2.shade(C.ink, 0.15); g.font = `${72 * S}px 'FM Fraunces SemiBold', serif`; g.fillText(SUBTITLE, W / 2, 296 * S); }
  return c;
};
if (LAYER.type) {
  // the card's width follows the words: a long title prints smaller, so it stays inside a 9:16 frame too
  const art = titleCard(), height = 4.6 * Math.min(1, 4.9 / (art.width / art.height)) * (TALL ? 1 : 1.05);
  const card = imageCard(art, { height, paper: H.paper, contact: 0.2, maxPx: 2048 });
  WAVES.title = H.popup(null, null, { node: card, height, x: TARGET[0] + (TALL ? -1.5 : -5.4), z: TARGET[2] + (TALL ? 13 : 12), yaw: 0.05 });
}

// ---- 4. life: gulls over the water, smoke from the chimneys, boats that bob, cloud shadows --------------------------
// ---- layer 4, depth: life (switched off with the depth layer)
if (LAYER.depth) {
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed: 23, wind: [0.9, 0.4] });
life.flock({ size: 6, height: 4.2, colors: ['#f7f3ea', '#e8e2d6'] });
life.puffs({ at: chimneys, perEmitter: 2, life: 4, rise: 0.4, size: [0.12, 0.26], colors: ['#efe4cf', '#e4d8c0'] });
life.cloudShadows({ count: 3 });
for (const b of WAVES.boats) life.critter(b.group, { behaviour: 'float', roam: 0.6 });
// Reset round a FIXED point, not H.target: the harness runs restart hooks before it puts the camera back, so H.target
// still holds the last frame's camera target there, and a frame would depend on the frame drawn before it.
const LIFE_AT = new THREE.Vector3(...TARGET);
life.reset(LIFE_AT);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(LIFE_AT));
}

// ---- 5. choreography: the shore first, from the sea inland, then the houses, the lighthouse and the title ----------
const byShore = (a, b) => (a.group.position.x - shore(a.group.position.z)) - (b.group.position.x - shore(b.group.position.z));
// ---- layer 3, motion: the rises on cue (with the motion layer off everything rises at once at the start)
const T = LAYER.motion ? { shore: 0.8, houses: 1.6, light: 2.5, title: 4.4, stagger: 1 } : { shore: 0, houses: 0, light: 0, title: 0, stagger: 0 };
H.cue(T.shore, () => { [...WAVES.shore].sort(byShore).forEach((h, i, all) => H.fold(h, true, (i / all.length) * 1.8 * T.stagger)); WAVES.boats.forEach((h, i) => H.fold(h, true, (0.2 + i * 0.25) * T.stagger)); });
H.cue(T.houses, () => WAVES.houses.forEach((h, i) => H.fold(h, true, i * 0.16 * T.stagger)));
H.cue(T.light, () => WAVES.light.forEach((h, i) => H.fold(h, true, i * 0.35 * T.stagger)));
if (WAVES.title) H.cue(T.title, () => H.fold(WAVES.title));

// ---- the lighthouse's beam: two long cones of light that turn with the film's clock, strong at night, a last glimmer
// at dawn. They belong to the look layer and open out only when the lantern has stood up.
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
if (LAYER.look) {
  const LEN = 46, geo = new THREE.ConeGeometry(3.1, LEN, 40, 1, true); geo.translate(0, -LEN / 2, 0); geo.rotateZ(Math.PI / 2);   // from the lantern out along +x
  const beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { k: { value: 0 }, tint: { value: new THREE.Color('#ffd58a') } },
    vertexShader: 'varying float d; varying vec3 n, v; void main() { d = position.x / ' + LEN.toFixed(1) + '; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float k; uniform vec3 tint; varying float d; varying vec3 n, v; void main() { float edge = pow(abs(dot(normalize(n), v)), 1.6); gl_FragColor = vec4(tint * k * edge * pow(1.0 - clamp(abs(d), 0.0, 1.0), 1.7), 1.0); }' });
  const lamp = new THREE.Group(); lamp.position.set(POINT.x, 9.5, POINT.z);
  for (const a of [0, Math.PI]) { const m = new THREE.Mesh(geo, beam); m.rotation.y = a; m.renderOrder = 9; m.castShadow = m.receiveShadow = false; lamp.add(m); }
  H.scene.add(lamp);
  const turn = (t) => { const up = LAYER.motion ? smooth(3.6, 4.6, t) : 1; lamp.rotation.y = 0.5 + t * 0.62; beam.uniforms.k.value = up * (NIGHT ? 0.62 : 0.3 * (1 - smooth(4.6, 7.4, t))); lamp.visible = beam.uniforms.k.value > 0.001; };
  H.onStep(turn); H.onRestart(() => turn(0)); turn(0);
}

// ---- 6. camera: one committed push-in from the wide to the harbour, eased, then a hold; dawn warms the light ------
const glide = glideSchedule({ duration: DURATION, fps: 60, holdStart: 0.6, easeIn: 2.2, easeOut: 2.2, holdEnd: 1.5 });
const cam = (t) => {
  // a tall frame (9:16) is narrower: it stands further back and a little toward the lighthouse, so the point, the
  // houses and the title card all stay inside it
  const u = LAYER.motion ? glide(t) : 1, tall = TALL, tgt = [TARGET[0] + (tall ? -1.5 : 2) * u, TARGET[1], TARGET[2] + 2.5 * u];
  const azim = -0.22 + 0.3 * u, dist = (tall ? 116 : 80) - (tall ? 34 : 19) * u, pitchDeg = 50 - 7 * u;
  return { tgt, yaw: azim, dist, pitchDeg, pos: polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.15 }) };
};
const check = checkContinuity(cam, { duration: DURATION, fps: 60 });
if (!check.ok) console.warn('papercraft harbour: the camera path jumps', check.issues);
H.setCameraController((t, dt, ctx) => {
  const c = cam(t);
  ctx.target.set(...c.tgt); ctx.camera.position.set(...c.pos); ctx.camera.lookAt(ctx.target);
  ctx.setFocus(c.tgt[0], c.tgt[1], c.tgt[2]);
  if (LAYER.look) H.mixMood('dusk', NIGHT ? 'night' : 'golden', smooth(0.4, NIGHT ? 4.5 : 7, t));   // layer 5, look: dawn warming to golden light
  ctx.fitShadow(ctx.lights, ctx.target);
});
H.start();
