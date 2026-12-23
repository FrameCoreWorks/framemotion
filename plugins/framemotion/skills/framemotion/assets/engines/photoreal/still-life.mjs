// Photoreal three.js engine: things to put on a table, built for baked light like props.mjs (named meshes, geometry that
// depends only on numbers). A stoneware mug with coffee, a vase with a leafy branch that sways and lets the sun through
// its leaves, a stack of cloth-bound books, a pear; and the view behind the window.
// Original FrameCore Works code (Apache-2.0).
import {createRng} from '../kit/engine-kit.mjs';
import {metricUV} from './proc-materials.mjs';

const turned = (T, points, around = 48, along = 40) => new T.LatheGeometry(new T.SplineCurve(points.map(([x, y]) => new T.Vector2(x, y))).getPoints(along), around);

/** A mug on y = 0, its handle towards +x, filled with coffee. */
export function mug(T, {radius = 0.042, height = 0.088, glaze, coffee}) {
  const g = new T.Group(); g.name = 'mug';
  const r = radius, h = height, wall = 0.004;
  const body = new T.Mesh(turned(T, [[0.0002, 0.001], [r * 0.72, 0], [r * 0.9, 0.006], [r, 0.02], [r, h * 0.6], [r * 0.98, h - 0.003], [r * 0.955, h], [r - wall, h - 0.004], [r - wall, h * 0.6], [r * 0.8, 0.012], [0.0002, 0.009]], 56, 56), glaze);
  body.name = 'mug-body';
  const loop = new T.CatmullRomCurve3([[r * 0.96, h * 0.8], [r * 1.42, h * 0.82], [r * 1.68, h * 0.55], [r * 1.42, h * 0.26], [r * 0.97, h * 0.24]].map(([x, y]) => new T.Vector3(x, y, 0)));
  const handle = new T.Mesh(new T.TubeGeometry(loop, 28, 0.0052, 12, false), glaze); handle.name = 'mug-handle'; handle.scale.z = 1.35;
  const drink = new T.Mesh(new T.CircleGeometry(r - wall, 40), coffee); drink.name = 'coffee'; drink.rotation.x = -Math.PI / 2; drink.position.y = h * 0.86;
  g.add(body, handle, drink);
  return g;
}

/** A leaf along +y, folded a little along its rib and curling back, `n` rows long. */
function leafShape(T, length, width, curl, n = 6) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= n; j++) {
    const v = j / n, w = width * 0.5 * Math.sin(Math.PI * Math.min(1, v ** 0.8)) ** 0.85 + (j === 0 ? 0.0006 : 0);
    for (let i = -1; i <= 1; i++) { pos.push(i * w, v * length, Math.abs(i) * w * 0.28 - curl * length * v * v); uv.push(i * 0.5 + 0.5, v); }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function joined(T, parts) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const g of parts) {
    const base = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    for (const i of g.index.array) idx.push(base + i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

/**
 * A vase on y = 0 with `stems` branches. Each branch is a group turning about the vase's mouth, so sway(t) moves the
 * leaves and their shadow; the baked light stays, because the swing is small.
 */
export function branchVase(T, {height = 0.2, radius = 0.05, reach = 0.5, stems = 4, leaves = 15, leaf = 0.075, seed = 4, lean = [0, 0], materials}) {
  const rng = createRng(seed), g = new T.Group(); g.name = 'vase';
  const r = radius, h = height;
  const pot = new T.Mesh(turned(T, [[0.0002, 0.001], [r * 0.6, 0], [r * 0.8, 0.008], [r, h * 0.34], [r * 0.8, h * 0.66], [r * 0.36, h * 0.86], [r * 0.38, h * 0.96], [r * 0.46, h], [r * 0.36, h * 0.99], [r * 0.28, h * 0.86], [0.0002, h * 0.8]], 48, 56), materials.glaze);
  pot.name = 'pot'; g.add(pot);
  const arms = [];
  for (let k = 0; k < stems; k++) {
    const arm = new T.Group(); arm.name = `stem${k}`; arm.position.y = h * 0.9; g.add(arm);
    const turn = (k / stems) * 2 * Math.PI + rng.range(-0.4, 0.4), out = rng.range(0.28, 0.62), long = reach * rng.range(0.78, 1.05);
    const dx = Math.cos(turn) * out + lean[0], dz = Math.sin(turn) * out + lean[1];
    const curve = new T.CatmullRomCurve3([[0, -h * 0.5, 0], [0, 0, 0], [dx * long * 0.25, long * 0.42, dz * long * 0.25], [dx * long * 0.62, long * 0.78, dz * long * 0.62], [dx * long * 1.1, long, dz * long * 1.1]].map((p) => new T.Vector3(...p)));
    const twig = new T.Mesh(new T.TubeGeometry(curve, 26, 0.0021, 6, false), materials.twig); twig.name = 'twig'; arm.add(twig);
    const parts = [], up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < leaves; i++) {
      const u = 0.3 + 0.7 * (i / (leaves - 1)), at = curve.getPointAt(u), along = curve.getTangentAt(u);
      const a = i * 2.4 + rng.range(-0.3, 0.3), side = new T.Vector3(Math.cos(a), 0.15, Math.sin(a)).addScaledVector(along, 0.75).normalize();
      if (i === leaves - 1) side.copy(along);
      const size = leaf * (0.65 + 0.5 * Math.sin(Math.PI * (0.15 + 0.75 * (i / leaves)))) * rng.range(0.85, 1.15);
      const q = new T.Quaternion().setFromUnitVectors(up, side).multiply(new T.Quaternion().setFromAxisAngle(up, rng.range(0, 6.283)));
      parts.push(leafShape(T, size, size * 0.42, rng.range(0.05, 0.3)).applyMatrix4(new T.Matrix4().compose(at, q, new T.Vector3(1, 1, 1))));
    }
    const blades = new T.Mesh(joined(T, parts), materials.leaf); blades.name = 'leaves'; arm.add(blades);
    arms.push({arm, phase: rng.range(0, 6.283), rate: rng.range(0.8, 1.2)});
  }
  g.userData.sway = (t, amount = 1) => {
    for (const {arm, phase, rate} of arms) {
      arm.rotation.z = amount * (0.022 * Math.sin(t * 1.5 * rate + phase) + 0.01 * Math.sin(t * 3.7 * rate + phase * 2));
      arm.rotation.x = amount * 0.018 * Math.sin(t * 1.2 * rate + phase * 1.6);
    }
  };
  return g;
}

/** A leaf that lets the sun through: lit from behind it glows yellow-green. Needs createAir's fog step for the beam test. */
export function leafMaterial(T, {color = [0.2, 0.3, 0.13], through = [0.13, 0.2, 0.028]} = {}) {
  const m = new T.MeshPhysicalMaterial({color: new T.Color(...color), roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.4, side: T.DoubleSide});
  m.userData.albedo = color;
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if defined( USE_FOG ) && NUM_DIR_LIGHTS > 0
	if (airInside(vAirPos)) reflectedLight.directDiffuse += vec3(${through.map((x) => x.toFixed(4)).join(', ')}) * RECIPROCAL_PI * directionalLights[0].color * max(0.0, -dot(normal, directionalLights[0].direction));
#endif`);
  };
  return m;
}

/** Cloth-bound books lying on each other, each turned a little; the bottom one stands on y = 0. */
export function bookStack(T, books, {paper, seed = 3}) {
  const rng = createRng(seed), g = new T.Group(); g.name = 'books';
  let y = 0;
  books.forEach(({size: [w, h, d], cover}, k) => {
    const b = new T.Group(), c = 0.003; b.name = `book${k}`;
    for (const [name, size, at, m] of [
      ['cover-top', [w, c, d], [0, h - c / 2, 0], cover], ['cover-bottom', [w, c, d], [0, c / 2, 0], cover],
      ['spine', [c, h, d], [-w / 2 + c / 2, h / 2, 0], cover], ['pages', [w - c - 0.004, h - 2 * c, d - 0.008], [c / 2 - 0.002, h / 2, 0], paper],
    ]) { const mesh = new T.Mesh(metricUV(new T.BoxGeometry(...size, 6, 2, 5)), m); mesh.name = name; mesh.position.set(...at); b.add(mesh); }
    b.position.y = y; b.rotation.y = rng.range(-0.22, 0.22); y += h; g.add(b);
  });
  g.userData.height = y;
  return g;
}

/** A pear standing on y = 0. */
export function pear(T, {size = 0.09, skin, stalk}) {
  const s = size, g = new T.Group(); g.name = 'pear';
  const body = new T.Mesh(turned(T, [[0.0002, 0.03 * s], [0.2 * s, 0], [0.38 * s, 0.14 * s], [0.43 * s, 0.36 * s], [0.34 * s, 0.62 * s], [0.2 * s, 0.86 * s], [0.13 * s, 0.99 * s], [0.05 * s, 1.02 * s], [0.0002, 0.99 * s]], 48, 48), skin);
  body.name = 'pear-body';
  const stem = new T.Mesh(new T.CylinderGeometry(0.016 * s, 0.024 * s, 0.26 * s, 8, 2), stalk); stem.name = 'stalk'; stem.position.set(0.012 * s, 1.1 * s, 0); stem.rotation.z = -0.22;
  g.add(body, stem); g.rotation.z = 0.05;
  return g;
}

/**
 * What the window shows: a hazy morning with a hill and trees, far enough to go soft. It is dimmer than the light
 * that comes in (the bake keeps the true sky), as a photographer would balance it, or the window burns to white paper.
 */
export function outside(T, {wallX, y: [y0, y1], z: [z0, z1], at = [-3.2, 1.75, -1.6], size = [9, 5.6], light = 0.5}) {
  const W = 1024, H = 640, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
  const rng = createRng(21), sky = g.createLinearGradient(0, 0, 0, H * 0.75);
  sky.addColorStop(0, '#a9c3d6'); sky.addColorStop(0.55, '#e6e2d3'); sky.addColorStop(1, '#fff0cf');
  g.fillStyle = sky; g.fillRect(0, 0, W, H); g.filter = 'blur(9px)';
  for (const [y, rise, colour, size] of [[0.62, 40, '#b9c2b4', 26], [0.70, 26, '#93a28e', 40], [0.82, 14, '#6d7d63', 62]]) {
    g.fillStyle = colour; g.beginPath(); g.moveTo(-20, H + 20);
    for (let x = -20; x <= W + 20; x += 12) g.lineTo(x, H * y - rise * Math.sin(x / 170 + y * 20));
    g.lineTo(W + 20, H + 20); g.fill();
    for (let i = 0; i < 90; i++) { const x = rng.range(-20, W + 20), r = size * rng.range(0.25, 0.75); g.beginPath(); g.ellipse(x, H * y - rise * Math.sin(x / 170 + y * 20) - r * 0.7, r * 0.85, r, 0, 0, 7); g.fill(); }
  }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const view = new T.Mesh(new T.PlaneGeometry(...size), new T.MeshBasicMaterial({map, color: new T.Color(light, light, light)}));
  view.name = 'outside'; view.userData.gi = false; view.userData.occluder = false;
  view.position.set(wallX + at[0], at[1], at[2]); view.rotation.y = Math.PI / 2;
  // The masonry beyond the frame lies behind the bake's sky portal, so no light was gathered there and it showed as a
  // black strip. Two plain daylit faces, flush with the frame, stand in for it.
  const out = new T.Group(), x = wallX - 0.125, dep = 0.3;
  const side = new T.Mesh(new T.PlaneGeometry(dep, y1 - y0), new T.MeshBasicMaterial({color: new T.Color(0.3, 0.285, 0.26)}));
  side.position.set(x - dep / 2, (y0 + y1) / 2, z0 + 0.055);
  const top = new T.Mesh(new T.PlaneGeometry(dep, z1 - z0), new T.MeshBasicMaterial({color: new T.Color(0.2, 0.19, 0.175)}));
  top.rotation.set(Math.PI / 2, 0, 0); top.position.set(x - dep / 2, y1 - 0.055, (z0 + z1) / 2);
  for (const m of [side, top]) { m.userData.gi = false; m.userData.occluder = false; m.castShadow = false; }
  out.add(view, side, top);
  return out;
}

/** A desk lamp standing on y = 0, not lit: a round foot, a bent rod and a dome shade looking towards +x. */
export function deskLamp(T, {height = 0.46, metal, inside}) {
  const h = height, g = new T.Group(); g.name = 'lamp';
  const foot = new T.Mesh(turned(T, [[0.0002, 0.018], [0.05, 0.017], [0.078, 0.013], [0.082, 0.006], [0.08, 0], [0.0002, 0]], 48, 24), metal); foot.name = 'foot';
  const rod = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0.012, 0], [0, h * 0.55, 0], [0.01, h * 0.86, 0], [0.07, h, 0], [0.15, h * 0.97, 0], [0.185, h * 0.86, 0]].map((p) => new T.Vector3(...p))), 48, 0.005, 10, false), metal); rod.name = 'rod';
  const dome = [[0.012, 0.075], [0.03, 0.071], [0.062, 0.05], [0.082, 0.018], [0.088, 0]];
  const shade = new T.Group(); shade.name = 'shade'; shade.position.set(0.19, h * 0.72, 0); shade.rotation.z = 0.24;
  const outer = new T.Mesh(turned(T, [...dome].reverse(), 48, 24), metal); outer.name = 'shade-out';
  const inner = new T.Mesh(turned(T, dome.map(([x, y]) => [Math.max(0.0002, x - 0.002), y - 0.002]), 48, 24), inside); inner.name = 'shade-in';
  shade.add(outer, inner); g.add(foot, rod, shade);
  return g;
}
