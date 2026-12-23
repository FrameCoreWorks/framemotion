// Breakfast by the window, in baked light: a table under a low morning sun, seen towards the window, so the light comes at
// the lens: the beam hangs in the air with dust in it, steam rises from a mug, a branch sways and the sun shines through
// its leaves. A slow push-in from the window to the mug, then a hold. The sun's direct light is drawn by three.js (sharp
// shadow); the sky through the window and every bounce come from the bake (room.gi.bin, made with photoreal/bake-node.mjs
// from bakeSetup below).
// Original FrameCore Works teaching asset (Apache-2.0). Everything is a function of time.
import * as THREE from 'three';
import {createBakedDemo} from '../baked-demo.mjs';
import {createAir, panesOf} from '../air.mjs';
import {createMaterials, metricUV} from '../proc-materials.mjs';
import {tableTop, windowUnit, portalOf} from '../props.mjs';
import {bookStack, branchVase, leafMaterial, mug, outside, pear} from '../still-life.mjs';

export const ROOM = Object.freeze({min: [-2, 0, -2], max: [2, 2.8, 2]});
export const WINDOW = Object.freeze({y: [0.9, 2.1], z: [-0.7, 0.7], depth: 0.15});
const SUN_DIR = new THREE.Vector3(-1, 0.62, 0.42).normalize();          // towards the sun
export const LIGHTS = Object.freeze({
  sky: {zenith: [1.4, 1.8, 2.9], horizon: [3.75, 3.5, 3.1], ground: [0.22, 0.2, 0.17]},
  sun: {direction: SUN_DIR.toArray(), irradiance: [7.0, 5.4, 3.7], angle: 0.0047, direct: 'realtime'},
  maxDepth: 5,
});
export const LOOK = Object.freeze({exposure: 2.6, vignette: 0.3, bloom: 0.2, whiteBalance: [1.0, 1.0, 1.0]});

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.85, ...o});

/** The empty room: walls, window opening and the black shell outside. The studio scene is built in it too. */
export function buildShell(T = THREE) {
  const root = new T.Group(); root.name = 'room';
  const plane = (name, w, h, sw, sh, material, place) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h, sw, sh), material); m.name = name; place(m); root.add(m); return m;
  };
  const [x0, y0, z0] = ROOM.min, [x1, y1, z1] = ROOM.max, W = x1 - x0, H = y1 - y0, D = z1 - z0;
  const wall = mat(0xd9d2c5), floorM = mat(0x7a5a3e, {roughness: 0.55}), ceil = mat(0xe8e4dc);
  wall.userData.albedo = [0.68, 0.64, 0.57];
  plane('floor', W, D, 64, 64, floorM, (m) => { m.rotation.x = -Math.PI / 2; m.position.y = y0; });
  plane('ceiling', W, D, 20, 20, ceil, (m) => { m.rotation.x = Math.PI / 2; m.position.y = y1; });
  plane('back', W, H, 48, 32, wall, (m) => { m.position.set(0, H / 2, z0); });
  plane('front', W, H, 24, 16, wall, (m) => { m.rotation.y = Math.PI; m.position.set(0, H / 2, z1); });
  plane('right', D, H, 48, 32, wall, (m) => { m.rotation.y = -Math.PI / 2; m.position.set(x1, H / 2, 0); });
  // left wall around the window opening, and the opening's four reveals
  const [wy0, wy1] = WINDOW.y, [wz0, wz1] = WINDOW.z, dep = WINDOW.depth;
  // One mesh with a hole: its grid lines run through the opening's edges, so the light baked on either side
  // of a line is smoothed together (separate panels met with different point spacing and showed steps).
  const steps = (cuts, cell) => {
    const out = [cuts[0]];
    for (let k = 1; k < cuts.length; k++) { const n = Math.max(1, Math.round((cuts[k] - cuts[k - 1]) / cell)); for (let i = 1; i <= n; i++) out.push(cuts[k - 1] + ((cuts[k] - cuts[k - 1]) * i) / n); }
    return out;
  };
  {
    // local x = -z (the plane is turned to face +x), local y = height
    const xs = steps([-z1, -wz1, -wz0, -z0], 1 / 12), ys = steps([y0, wy0, wy1, y1], 1 / 12), nx = xs.length;
    const pos = [], nor = [], uv = [], idx = [];
    for (const y of ys) for (const x of xs) { pos.push(x, y, 0); nor.push(0, 0, 1); uv.push(x, y); }
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      if (cx > -wz1 && cx < -wz0 && cy > wy0 && cy < wy1) continue;             // the opening
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new T.Mesh(g, wall); m.name = 'left'; m.rotation.y = Math.PI / 2; m.position.set(x0, 0, 0); root.add(m);
  }
  const reveal = (name, w, h, place) => plane(name, w, h, 6, 12, wall, place);
  reveal('sill', dep, wz1 - wz0, (m) => { m.rotation.x = -Math.PI / 2; m.position.set(x0 - dep / 2, wy0, 0); });
  reveal('lintel', dep, wz1 - wz0, (m) => { m.rotation.x = Math.PI / 2; m.position.set(x0 - dep / 2, wy1, 0); });
  reveal('jamb-back', dep, wy1 - wy0, (m) => { m.position.set(x0 - dep / 2, (wy0 + wy1) / 2, wz0); });
  reveal('jamb-front', dep, wy1 - wy0, (m) => { m.rotation.y = Math.PI; m.position.set(x0 - dep / 2, (wy0 + wy1) / 2, wz1); });
  // A thick black shell outside the walls, overlapping at the corners, so neither the bake's rays nor the
  // sun's shadow map slip through the seams between the wall planes, and a sub-pixel crack at a corner
  // shows black instead of the sky. It blocks light and is not lit by the bake.
  const shellM = new T.MeshBasicMaterial({color: 0x000000});
  shellM.userData.albedo = [0, 0, 0];
  const shell = (name, sx, sy, sz, px, py, pz) => {
    const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), shellM); m.name = name; m.position.set(px, py, pz); m.userData.gi = false; root.add(m);
  };
  const t = 0.3, ox = x0 - dep - t / 2;
  shell('shell-floor', W + 2, t, D + 2, 0, y0 - t / 2 - 0.001, 0);
  shell('shell-ceiling', W + 2, t, D + 2, 0, y1 + t / 2 + 0.001, 0);
  shell('shell-back', W + 2, H + 2, t, 0, H / 2, z0 - t / 2 - 0.001);
  shell('shell-front', W + 2, H + 2, t, 0, H / 2, z1 + t / 2 + 0.001);
  shell('shell-right', t, H + 2, D + 2, x1 + t / 2 + 0.001, H / 2, 0);
  shell('shell-left-low', t, wy0 + 1, D + 2, ox, (wy0 - 1) / 2, 0);
  shell('shell-left-high', t, y1 + 1 - wy1, D + 2, ox, (wy1 + y1 + 1) / 2, 0);
  shell('shell-left-back', t, wy1 - wy0, wz0 - z0 + 1, ox, (wy0 + wy1) / 2, (wz0 + z0 - 1) / 2);
  shell('shell-left-front', t, wy1 - wy0, z1 + 1 - wz1, ox, (wy0 + wy1) / 2, (wz1 + z1 + 1) / 2);

  root.updateMatrixWorld(true);
  return root;
}

/** The window unit in the shell's opening, with glazing bars. */
export function addWindow(T, root, M) {
  const [y0, y1] = WINDOW.y, [z0, z1] = WINDOW.z;
  const glass = new T.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.08, depthWrite: false});
  const win = windowUnit(T, {width: z1 - z0, height: y1 - y0, panes: [2, 2], depth: 0.07, inset: 0.05,
    materials: {frame: M.lacquer({color: [0.93, 0.93, 0.91], roughness: 0.4, coatRoughness: 0.12}), glass, sill: M.plastic({color: [0.9, 0.9, 0.88], roughness: 0.3})}});
  win.rotation.y = Math.PI / 2;                     // room side (+z of the unit) towards +x
  win.position.set(ROOM.min[0], (y0 + y1) / 2, (z0 + z1) / 2);
  root.add(win);
  return win;
}
/** The panes the sun comes through, for the air. */
export const PANES = Object.freeze(panesOf({wallX: ROOM.min[0], y: WINDOW.y, z: WINDOW.z}));
/** The shell's walls, floor and ceiling in procedural materials. */
export function finishShell(T, root, M, {wall = M.wall(), ceiling = M.wall({color: [0.92, 0.92, 0.91], relief: 0.5}), floor = M.oakFloor()} = {}) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.gi === false) return;
    o.geometry = metricUV(o.geometry);
    o.material = o.name === 'floor' ? floor : o.name === 'ceiling' ? ceiling : wall;
  });
}

export const TABLE = Object.freeze({at: [-1.12, 0.75, -0.22], size: [0.8, 1.25]});

/** The dressed room. Same names and vertex counts in the bake and on the page. */
export function buildRoom(T = THREE) {
  const root = buildShell(T), M = createMaterials(T);
  finishShell(T, root, M, {wall: M.wall({color: [0.84, 0.82, 0.77]})});
  addWindow(T, root, M);
  const [tx, ty, tz] = TABLE.at, [w, d] = TABLE.size;
  const table = new T.Group(); table.name = 'table'; table.position.set(tx, 0, tz); root.add(table);
  const oak = M.wood({tone: [0.66, 0.48, 0.32], tile: 1.1, contrast: 1.25, roughness: 0.42});
  const top = tableTop(T, {width: w, depth: d, thickness: 0.035, radius: 0.05, cell: 0.03, material: oak}); top.position.y = ty; table.add(top);
  for (const [i, [lx, lz]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
    const leg = new T.Mesh(metricUV(new T.BoxGeometry(0.05, ty - 0.035, 0.05, 2, 10, 2)), oak); leg.name = `leg${i}`;
    leg.position.set(lx * (w / 2 - 0.07), (ty - 0.035) / 2, lz * (d / 2 - 0.07)); table.add(leg);
  }
  const put = (o, x, z, turn = 0) => { o.position.x += x; o.position.y += ty; o.position.z += z; o.rotation.y += turn; root.add(o); return o; };
  const cream = M.lacquer({color: [0.87, 0.83, 0.74], roughness: 0.5, coat: 0.7, coatRoughness: 0.18}), dark = new T.MeshPhysicalMaterial({color: 0x1d0d06, roughness: 0.06});
  dark.userData.albedo = [0.02, 0.008, 0.004];
  put(mug(T, {glaze: M.lacquer({color: [0.36, 0.58, 0.6], roughness: 0.42, coatRoughness: 0.12}), coffee: dark}), -0.95, -0.06, -0.75);
  put(branchVase(T, {height: 0.22, radius: 0.058, reach: 0.5, stems: 5, leaves: 15, leaf: 0.085, lean: [0.12, 0.1], materials: {glaze: cream, twig: M.wood({tone: [0.4, 0.28, 0.18], tile: 0.2}), leaf: leafMaterial(T)}}), -1.2, -0.42);
  const paper = M.plastic({color: [0.93, 0.91, 0.85], roughness: 0.85});
  const books = put(bookStack(T, [
    {size: [0.25, 0.03, 0.18], cover: M.fabric({color: [0.17, 0.25, 0.33], threads: 80, tile: 0.08})},
    {size: [0.21, 0.022, 0.15], cover: M.fabric({color: [0.68, 0.34, 0.2], threads: 80, tile: 0.08})},
  ], {paper}), -0.98, 0.18, 1.15);
  const fruit = pear(T, {size: 0.088, skin: M.lacquer({color: [0.9, 0.79, 0.3], roughness: 0.5, coat: 0.5, coatRoughness: 0.25}), stalk: M.wood({tone: [0.3, 0.2, 0.12], tile: 0.1})});
  fruit.position.y = books.userData.height; put(fruit, -0.98, 0.17, 0.6);
  root.updateMatrixWorld(true);
  return root;
}

/** The bake's lights: the sky and sun above, with the portal from the window unit. */
export function roomLights(T, root) { return {...LIGHTS, portals: [portalOf(T, root.getObjectByName('window'))]}; }

/** For bake-node.mjs: the meshes and the light. */
export function bakeSetup(T) { const root = buildRoom(T); return {root, lights: roomLights(T, root)}; }

export async function createRoomDemo({canvas, width = 540, height = 960, fps = 30, duration = 5, samples = 16, aperture = 0.006, bake = 'room.gi.bin'}) {
  const air = createAir(THREE, {window: PANES, sun: LIGHTS.sun.direction, colour: LIGHTS.sun.irradiance, density: 0.0065, forward: 0.5});
  const room = buildRoom(), vase = room.getObjectByName('vase');
  room.add(outside(THREE, {wallX: ROOM.min[0], y: WINDOW.y, z: WINDOW.z, at: [-3.2, 1.6, -0.6], light: 0.62}));
  const dust = air.dust({box: {min: [-1.7, 0.6, -0.9], max: [0.5, 1.9, 0.6]}, count: 900, height, brightness: 0.5});
  const steam = air.steam({at: [-0.95, 0.832, -0.06], strength: 0.12});
  const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10); };
  const wide = Math.max(1, (width / height) / 0.5625) ** 0.25;
  return createBakedDemo({
    canvas, width, height, fps, duration, samples, aperture, id: 'photoreal-room', root: room, lights: roomLights(THREE, room), look: LOOK,
    bakeUrl: new URL(bake, import.meta.url), box: ROOM, probe: [-0.4, 1.35, 0.1], fov: 40, fog: air.fog, extras: [dust.object, steam.object],
    focus: (t, target) => target.set(-0.95, 0.83, -0.06),
    place(t, camera) {
      const k = ease(t / (duration * 0.8));
      camera.position.set((0.75 - 0.72 * k) * wide, 1.32 - 0.23 * k, 0.62 - 0.17 * k);
      camera.lookAt(-1.05, 1.13 - 0.18 * k, -0.17 + 0.07 * k);
    },
    live(t, camera) { vase.userData.sway(t); dust.seek(t); steam.seek(t, camera); },
  });
}
