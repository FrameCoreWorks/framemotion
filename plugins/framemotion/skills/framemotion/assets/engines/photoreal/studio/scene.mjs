// Low evening sun on a wall, in baked light, made with the procedural materials and props: the sun comes through a window
// with glazing bars and throws its panes, and the moving shadow of a branch, across a woodchip wall and a brushed steel
// plaque with a mark. In front of it a walnut sideboard with a lamp in satin copper, books and a lacquered box. One 16:9 move:
// it starts on the things on the sideboard, sharp and close, and rises to the mark in the light. Sky and bounces are baked
// (studio.gi.bin).
// Original FrameCore Works teaching asset (Apache-2.0). Everything is a function of time.
import * as THREE from 'three';
import {createBakedDemo} from '../baked-demo.mjs';
import {createAir} from '../air.mjs';
import {createMaterials, metricUV} from '../proc-materials.mjs';
import {tableTop, logoPlaque, portalOf} from '../props.mjs';
import {bookStack, branchVase, deskLamp, leafMaterial, outside} from '../still-life.mjs';
import {addWindow, buildShell, finishShell, PANES, ROOM, WINDOW} from '../room/scene.mjs';

export const LOOK = Object.freeze({exposure: 2.7, vignette: 0.26, bloom: 0.14});
const SUN = new THREE.Vector3(-1, 0.3, 0.98).normalize();
export const LIGHTS = Object.freeze({
  sky: {zenith: [1.1, 1.5, 2.7], horizon: [3.3, 2.9, 2.6], ground: [0.22, 0.19, 0.16]},
  sun: {direction: SUN.toArray(), irradiance: [5.6, 3.9, 2.25], angle: 0.0047, direct: 'realtime'},
  maxDepth: 5,
});
/** The sideboard's top and the plaque's place on the back wall. */
export const BOARD = Object.freeze({at: [-0.35, 0.72, -1.72], size: [1.7, 0.42]});
export const PLAQUE = Object.freeze([0.07, 1.16]);

/** The studio's meshes. Same names and vertex counts in the bake and on the page; `logo` only on the page. */
export function buildStudio(T = THREE, {logo = null} = {}) {
  const root = buildShell(T), M = createMaterials(T);
  root.name = 'studio';
  finishShell(T, root, M, {wall: M.wall({color: [0.85, 0.81, 0.75]})});
  addWindow(T, root, M);
  const [bx, by, bz] = BOARD.at, [w, d] = BOARD.size;
  const walnut = M.wood({tone: [0.6, 0.42, 0.28], tile: 1.2, contrast: 1.3}), copper = M.steel({finish: 'satin', tone: [0.93, 0.62, 0.44]});
  const table = new T.Group(); table.name = 'table'; table.position.set(bx, 0, bz); root.add(table);
  const top = tableTop(T, {width: w, depth: d, thickness: 0.035, radius: 0.04, cell: 0.03, material: walnut}); top.position.y = by; table.add(top);
  const body = new T.Mesh(metricUV(new T.BoxGeometry(w - 0.1, 0.34, d - 0.06, 40, 8, 8)), walnut); body.name = 'drawers'; body.position.y = by - 0.035 - 0.17; table.add(body);
  for (const [i, [lx, lz]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
    const h = by - 0.375, leg = new T.Mesh(metricUV(new T.BoxGeometry(0.035, h, 0.035, 1, 6, 1)), copper); leg.name = `leg${i}`; leg.position.set(lx * (w / 2 - 0.12), h / 2, lz * (d / 2 - 0.07)); table.add(leg);
  }
  const put = (o, x, z, turn = 0) => { o.position.set(x, by + o.position.y, z); o.rotation.y += turn; root.add(o); return o; };
  const paper = M.plastic({color: [0.93, 0.91, 0.85], roughness: 0.85});
  const books = put(bookStack(T, [
    {size: [0.27, 0.036, 0.19], cover: M.fabric({color: [0.55, 0.16, 0.12], threads: 80, tile: 0.08})},
    {size: [0.24, 0.026, 0.17], cover: M.fabric({color: [0.82, 0.74, 0.6], threads: 80, tile: 0.08})},
    {size: [0.2, 0.03, 0.15], cover: M.fabric({color: [0.14, 0.24, 0.26], threads: 80, tile: 0.08})},
  ], {paper, seed: 8}), 0.22, -1.66, 0.1);
  const lid = new T.Mesh(metricUV(new T.BoxGeometry(0.13, 0.075, 0.1, 6, 4, 5)), M.lacquer({color: [0.1, 0.46, 0.34], roughness: 0.4}));
  lid.name = 'box'; lid.position.set(0.22, by + books.userData.height + 0.0375, -1.66); lid.rotation.y = -0.4; root.add(lid);
  put(deskLamp(T, {metal: copper, inside: M.lacquer({color: [0.95, 0.93, 0.88], roughness: 0.5})}), -0.62, -1.74, 0.35);
  put(branchVase(T, {height: 0.25, radius: 0.066, reach: 0.62, stems: 5, leaves: 14, leaf: 0.095, seed: 9, lean: [0.1, 0.02], materials: {
    glaze: M.lacquer({color: [0.9, 0.86, 0.78], roughness: 0.5, coat: 0.7, coatRoughness: 0.18}), twig: M.wood({tone: [0.4, 0.28, 0.18], tile: 0.2}), leaf: leafMaterial(T)}}), -1.11, -1.42);

  // plaque with a mark on the back wall
  const plaque = logoPlaque(T, {width: 0.5, height: 0.3, logoSize: [0.2, 0.2], logo,
    materials: {plate: M.steel({finish: 'brushed', tile: 0.5}), pins: M.steel({finish: 'polished'}), logo: new T.MeshStandardMaterial({color: new T.Color().setRGB(0.05, 0.05, 0.055, T.SRGBColorSpace), roughness: 0.3})}});
  plaque.position.set(PLAQUE[0], PLAQUE[1], ROOM.min[2]);
  root.add(plaque);
  root.updateMatrixWorld(true);
  return root;
}

/** The bake's lights: the sky and sun above, with the portal from the window unit. */
export function studioLights(T, root) { return {...LIGHTS, portals: [portalOf(T, root.getObjectByName('window'))]}; }

/** For bake-node.mjs: the meshes and the light. */
export function bakeSetup(T) { const root = buildStudio(T); return {root, lights: studioLights(T, root)}; }

/** A plain mark for the plaque: three stacked bars stepping right, in alpha (made here, so no image file). */
export function markTexture(T, size = 256) {
  const d = new Uint8Array(size * size * 4), aa = 1.5 / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / size - 0.5, v = (y + 0.5) / size - 0.5;
    let sdf = Infinity;
    for (let k = 0; k < 3; k++) {                    // rounded bars, each shorter and further right than the one above
      const cy = (k - 1) * 0.26, x0 = -0.42 + k * 0.14, x1 = 0.42, hw = 0.08;
      const qx = Math.max(x0 + hw - u, 0, u - (x1 - hw)), qy = Math.abs(v - cy);
      sdf = Math.min(sdf, Math.hypot(qx, Math.max(qy - 0, 0)) - hw);
    }
    const a = Math.min(1, Math.max(0, 0.5 - sdf / aa));
    const i = (y * size + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(a * 255);
  }
  const t = new T.DataTexture(d, size, size, T.RGBAFormat, T.UnsignedByteType);
  t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true;
  return t;
}

export async function createStudioDemo({canvas, width = 960, height = 540, fps = 30, duration = 5, samples = 16, aperture = 0.009, bake = 'studio.gi.bin'}) {
  const air = createAir(THREE, {window: PANES, sun: LIGHTS.sun.direction, colour: LIGHTS.sun.irradiance, density: 0.009, forward: 0.35});
  const root = buildStudio(THREE, {logo: markTexture(THREE)}), vase = root.getObjectByName('vase');
  root.add(outside(THREE, {wallX: ROOM.min[0], y: WINDOW.y, z: WINDOW.z}));
  const dust = air.dust({box: {min: [-1.6, 0.6, -1.95], max: [0.9, 1.9, -0.4]}, count: 700, height, brightness: 0.35, seed: 5});
  const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10); };
  const tall = width / height < 1 ? Math.min(1.9, 0.62 * (height / width) + 0.4) : 1;    // a tall frame steps back
  const near = new THREE.Vector3(0.2, 0.8, -1.6), far = new THREE.Vector3(PLAQUE[0], PLAQUE[1], ROOM.min[2]);
  return createBakedDemo({
    canvas, width, height, fps, duration, samples, aperture, id: 'photoreal-studio', root, lights: studioLights(THREE, root), look: LOOK,
    bakeUrl: new URL(bake, import.meta.url), box: ROOM, probe: [0.1, 1.3, -0.4], fov: 32, fog: air.fog, extras: [dust.object],
    focus: (t, target) => target.lerpVectors(near, far, ease((t / duration - 0.25) / 0.4)),     // the focus is pulled to the mark on the way up
    place(t, camera) {
      const k = ease(t / (duration * 0.8));
      camera.position.set(0.72 - 0.4 * k, 0.98 + 0.14 * k, ROOM.min[2] + (1.12 + 0.24 * k) * tall);
      camera.lookAt(0.1 - 0.13 * k, 0.86 + 0.22 * k, -1.8);
    },
    live(t) { vase.userData.sway(t, 1.3); dust.seek(t); },
  });
}
