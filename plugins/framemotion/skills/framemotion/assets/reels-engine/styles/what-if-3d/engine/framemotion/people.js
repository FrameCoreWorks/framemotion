// People for the "what if" films: a face, hands, shoes and sleeves that are one surface each, in place of balls and
// capsules pushed into each other. A form is a sum of soft ellipsoids; a dense ball is shrunk onto it from inside, so
// there are no seams and the light runs over cheeks, nose and knuckles the way it does on skin.
// Original FrameCore Works code (Apache-2.0). Used by src/human.js, which keeps upstream's joints, sizes and poses.
import * as THREE from 'three';

const {abs, sqrt, min, max, sin, cos, exp, hypot, PI} = Math;
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- soft forms ----------
const ball = (x, y, z, c, r) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = hypot(a, b, d);
  const g = hypot(a / r[0], b / r[1], d / r[2]);
  return g < 1e-9 ? -min(...r) : k * (k - 1) / g;
};
const rod = (x, y, z, a, b, ra, rb) => {
  const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2];
  const t = min(1, max(0, ((x - a[0]) * vx + (y - a[1]) * vy + (z - a[2]) * vz) / (vx * vx + vy * vy + vz * vz)));
  return hypot(x - a[0] - vx * t, y - a[1] - vy * t, z - a[2] - vz * t) - mix(ra, rb, t);
};
const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const carve = (a, b, k) => -join(-a, b, k);

/** A ball of rays from `centre` stopped on the form f(x, y, z) = 0. */
function skinOf(f, {centre = [0, 0, 0], across = 144, down = 108, reach = 0.4} = {}) {
  const g = new THREE.SphereGeometry(1, across, down), p = g.attributes.position, n = g.attributes.normal, e = 4e-4;
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i), l = hypot(dx, dy, dz);
    let lo = 0, hi = reach;
    // from outside inwards, so a nose or a brow is met before what lies behind it
    for (let r = reach; r > 0; r -= 0.004) if (f(centre[0] + dx / l * r, centre[1] + dy / l * r, centre[2] + dz / l * r) < 0) { lo = r; hi = r + 0.004; break; }
    for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (f(centre[0] + dx / l * m, centre[1] + dy / l * m, centre[2] + dz / l * m) < 0) lo = m; else hi = m; }
    const x = centre[0] + dx / l * lo, y = centre[1] + dy / l * lo, z = centre[2] + dz / l * lo;
    p.setXYZ(i, x, y, z);
    const nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e), q = hypot(nx, ny, nz) || 1;
    n.setXYZ(i, nx / q, ny / q, nz / q);
  }
  return g;
}
const cached = new Map();
const once = (key, make) => { if (!cached.has(key)) cached.set(key, make()); return cached.get(key); };
const part = (g, mat) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };

// ---------- the head ----------
function face(X, y, z) {
  const x = abs(X);
  let d = ball(x, y, z, [0, 0.118, -0.012], [0.079, 0.094, 0.097]);                 // skull
  d = join(d, ball(x, y, z, [0, 0.062, 0.02], [0.064, 0.078, 0.07]), 0.03);         // face
  d = join(d, ball(x, y, z, [0.012, 0.004, 0.02], [0.046, 0.034, 0.056]), 0.03);    // jaw
  d = join(d, ball(x, y, z, [0, -0.018, 0.066], [0.021, 0.015, 0.016]), 0.028);     // chin
  d = join(d, ball(x, y, z, [0.043, 0.075, 0.056], [0.02, 0.014, 0.02]), 0.03);     // cheekbone
  d = join(d, rod(x, y, z, [0.006, 0.129, 0.081], [0.046, 0.131, 0.064], 0.0085, 0.007), 0.016);   // brow
  d = join(d, ball(x, y, z, [0, 0.034, 0.082], [0.026, 0.017, 0.013]), 0.018);      // round the mouth
  d = carve(d, ball(x, y, z, [0.0325, 0.108, 0.1], [0.021, 0.0125, 0.019]), 0.014); // eye socket
  d = join(d, rod(x, y, z, [0, 0.121, 0.083], [0, 0.077, 0.108], 0.0068, 0.0095), 0.013);          // nose
  d = join(d, ball(x, y, z, [0, 0.071, 0.111], [0.0115, 0.0105, 0.0115]), 0.01);
  d = join(d, ball(x, y, z, [0.0115, 0.067, 0.1], [0.0075, 0.0075, 0.0095]), 0.007);
  d = carve(d, ball(x, y, z, [0.0055, 0.0595, 0.106], [0.0032, 0.003, 0.0048]), 0.003);
  return d;
}
function hairForm(X, y, z) {
  const x = abs(X);
  let d = ball(x, y, z, [0, 0.142, -0.026], [0.087, 0.088, 0.094]);
  d = join(d, ball(X, y, z, [0.012, 0.21, 0.03], [0.058, 0.02, 0.045]), 0.03);      // swept up at the front
  d = join(d, ball(x, y, z, [0.074, 0.105, 0.002], [0.009, 0.03, 0.013]), 0.012);   // sideburns
  const lock = sin(X * 210 + z * 60 + sin(z * 55) * 2.2) * 0.0011 + sin(X * 95 - z * 130) * 0.0009;
  return d + lock * step(0.12, 0.17, y);
}
const HINGE = [0.06, 0.0];   // the jaw turns about this height and depth

function headSkin() {
  return once('head', () => {
    const g = skinOf(face, {centre: [0, 0.075, 0.01], across: 192, down: 144, reach: 0.17}), p = g.attributes.position;
    const tint = new Float32Array(p.count * 3), jaw = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), x = abs(X), y = p.getY(i), z = p.getZ(i);
      const near = (cx, cy, cz, r) => exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r));
      // blood under the skin: cheeks, nose, chin; colder round the eyes
      const warm = near(0.044, 0.066, 0.06, 0.024) * 0.8 + near(0, 0.071, 0.115, 0.016) * 0.8 + near(0, -0.018, 0.08, 0.02) * 0.3, cool = near(0.033, 0.1, 0.08, 0.017);
      // the shadow of a short beard: jaw, chin and upper lip, with an uneven edge
      const edge = sin(X * 130 + 1) * 0.003 + sin(z * 170 + X * 60) * 0.0025;
      const cheek = step(0.052, 0.022, y + edge - x * 0.42), lip = near(0, 0.049, 0.095, 0.0125) + near(0.02, 0.043, 0.09, 0.011);
      const bare = near(0, 0.03, 0.095, 0.012);
      const beard = min(1, max(cheek * step(-0.012, 0.02, z), lip)) * (1 - bare * 0.9) * 0.62;
      const c = [1 + warm * 0.02 - cool * 0.13, 1 - warm * 0.2 - cool * 0.15, 1 - warm * 0.2 - cool * 0.1];
      [0.27, 0.235, 0.22].forEach((b, k) => { tint[i * 3 + k] = mix(c[k], b, beard); });
      jaw[i] = step(0.034, 0.018, y) * step(-0.05, 0.02, z);
    }
    g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    g.userData = {jaw, rest: p.array.slice()};
    return g;
  });
}

/** Lips as one ring: closed it is a mouth, open it is an oval. Follows the curve of the face. */
function lips(mat) {
  const m = part(new THREE.TorusGeometry(1, 0.2, 14, 56), mat), p = m.geometry.attributes.position, rest = p.array.slice();
  m.userData.open = (v) => {
    const wide = 0.0215 - v * 0.002, high = 0.0012 + v * 0.0135;
    for (let i = 0; i < p.count; i++) {
      const X = rest[i * 3], Y = rest[i * 3 + 1], Z = rest[i * 3 + 2], a = Math.atan2(Y, X), out = hypot(X, Y) - 1, low = sin(a) < 0;
      const corner = abs(cos(a)) ** 6, full = (low ? 0.021 : 0.0165) * (1 - corner * 0.75), bow = low ? 0 : exp(-((cos(a) / 0.16) ** 2)) * 0.0011;
      const x = cos(a) * (wide + out * full * 0.5), y = sin(a) * (high + out * full) + (low ? 0 : 0.0006) - bow * (out > 0 ? 1 : 0.3) - corner * 0.0008;
      p.setXYZ(i, x, y - v * 0.006, Z * full * 0.9 - x * x * 9);
    }
    p.needsUpdate = true; m.geometry.computeVertexNormals();
  };
  return m;
}

export function buildFace(M, {hood = false} = {}) {
  const head = new THREE.Group(), jaw = new THREE.Group(), brows = [], lids = [];
  head.add(jaw);
  const source = headSkin(), g = source.clone(), {jaw: hang, rest} = source.userData;
  g.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3));
  const skin = once('skin', () => { const s = M.skin.clone(); s.vertexColors = true; s.bumpScale = 0.35; return s; });
  head.add(part(g, skin));
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(s * 0.0325, 0.108, 0.0705); head.add(eye);
    eye.add(part(new THREE.SphereGeometry(0.0158, 40, 28), M.eyeWhite));
    const iris = part(new THREE.SphereGeometry(0.0161, 32, 16, 0, PI * 2, 0, 0.46), once('iris', () => { const i = M.iris.clone(); i.color.set(0x5b4a34); return i; }));
    const pupil = part(new THREE.SphereGeometry(0.01625, 24, 10, 0, PI * 2, 0, 0.21), once('pupil', () => new THREE.MeshPhysicalMaterial({color: 0x050405, roughness: 0.1, clearcoat: 1})));
    for (const o of [iris, pupil]) { o.rotation.x = PI / 2; eye.add(o); }
    const lid = part(new THREE.SphereGeometry(0.0172, 40, 20, 0, PI * 2, 0, 1.3), M.skin), lower = part(new THREE.SphereGeometry(0.0169, 40, 20, 0, PI * 2, PI - 1.12, 1.12), M.skin);
    lower.rotation.x = 0.12; eye.add(lid, lower); lids.push(lid);
    // a brow of short hairs, thick inside and thin outside
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-s * 0.019, -0.002, 0.004), new THREE.Vector3(0, 0.0065, 0.0035), new THREE.Vector3(s * 0.02, 0, -0.01));
    const bg = new THREE.TubeGeometry(curve, 28, 0.0036, 8), bp = bg.attributes.position, along = curve.getPoints(28);
    for (let i = 0; i <= 28; i++) for (let k = 0; k <= 8; k++) {
      const j = i * 9 + k, t = i / 28, w = sqrt(max(0, sin(PI * min(1, 0.12 + t * 0.86)))) * mix(1.25, 0.6, t) * (1 + 0.05 * sin(i * 2.4 + k)), c = along[i];
      bp.setXYZ(j, c.x + (bp.getX(j) - c.x) * w, c.y + (bp.getY(j) - c.y) * w, c.z + (bp.getZ(j) - c.z) * w * 0.6);
    }
    bg.computeVertexNormals();
    const brow = part(bg, M.hair); brow.position.set(s * 0.034, 0.131, 0.0795); head.add(brow); brows.push([brow, s]);
    // an ear with a rim and a hollow
    const ear = new THREE.Group(); ear.position.set(s * 0.079, 0.093, -0.008); ear.rotation.set(-0.12, s * 0.42, s * -0.1); head.add(ear);
    ear.add(part(once('ear', () => skinOf((x, y, z) => {
      let d = ball(x, y, z, [0, 0.004, 0], [0.0065, 0.027, 0.0165]);
      d = join(d, ball(x, y, z, [0, -0.022, 0.004], [0.0055, 0.009, 0.0085]), 0.008);
      return carve(d, ball(abs(x), y, z, [0.0085, 0.004, 0.002], [0.0065, 0.0165, 0.009]), 0.005);
    }, {across: 48, down: 40, reach: 0.05})), M.skin));
  }
  head.add(part(once('hair', () => skinOf(hairForm, {centre: [0, 0.13, -0.02], across: 176, down: 120, reach: 0.17})), M.hair));
  const mouth = part(new THREE.SphereGeometry(1, 32, 20), M.mouth), teeth = part(new THREE.SphereGeometry(1, 32, 16), M.teeth), lip = lips(M.lip);
  lip.position.set(0, 0.0335, 0.0962); head.add(mouth, teeth, lip);
  if (hood) {
    const hd = part(new THREE.SphereGeometry(0.135, 48, 24, 0, PI * 2, 0, 2.0), M.cloth);
    hd.scale.set(0.95, 1.12, 1.08); hd.position.set(0, 0.095, -0.025); hd.rotation.x = -0.75; head.add(hd);
  }
  const p = g.attributes.position;
  function setMouth(v) {
    const turn = v * 0.2, c = cos(turn), s = sin(turn);
    for (let i = 0; i < p.count; i++) {
      const w = hang[i]; if (!w) continue;
      const y = rest[i * 3 + 1] - HINGE[0], z = rest[i * 3 + 2] - HINGE[1];
      p.setY(i, HINGE[0] + y + (y * c - z * s - y) * w); p.setZ(i, HINGE[1] + z + (y * s + z * c - z) * w);
    }
    p.needsUpdate = true;
    lip.userData.open(v);
    mouth.scale.set(0.0195, 0.0004 + v * 0.0145, 0.006); mouth.position.set(0, 0.0335 - v * 0.006, 0.0925);
    teeth.visible = v > 0.12; teeth.scale.set(0.0145, 0.0012 + v * 0.0036, 0.0045); teeth.position.set(0, 0.0335 + v * 0.0035, 0.0945);
    for (const [b, side] of brows) { b.position.y = 0.131 - v * 0.004; b.rotation.z = side * (0.12 + v * 0.3); }
    for (const l of lids) l.rotation.x = 0.16 + v * 0.62;
  }
  return {head, jaw, setMouth};
}

// ---------- hands, sleeves, legs, shoes ----------
/** A half-closed hand hanging from the wrist: knuckles forward, fingers curling back, the thumb on the inner side. */
export function buildHand(mat, side, thick = 0) {
  const g = new THREE.Group(), t = thick;
  g.add(part(once(`palm${side}${t}`, () => skinOf((x, y, z) => {
    let d = rod(x, y, z, [0, 0.035, 0], [0, -0.012, 0], 0.029 + t, 0.025 + t);
    d = join(d, ball(x, y, z, [0, -0.052, 0.002], [0.0385 + t, 0.041 + t, 0.0165 + t]), 0.025);
    d = join(d, ball(x, y, z, [side * -0.022, -0.042, -0.009], [0.0165 + t, 0.028 + t, 0.0145 + t]), 0.012);
    for (let i = 0; i < 4; i++) d = join(d, ball(x, y, z, [-0.0275 + i * 0.0183, -0.086 + abs(i - 1.4) * 0.003, 0.006], [0.0085 + t, 0.0085 + t, 0.0085 + t]), 0.009);
    return d;
  }, {centre: [0, -0.04, 0], across: 72, down: 64, reach: 0.12})), mat));
  const finger = (at, long, r, curl, twist = 0) => {
    let node = new THREE.Group(); node.position.set(...at); node.rotation.set(curl[0], 0, twist); g.add(node);
    long.forEach((l, i) => {
      const m = part(new THREE.CapsuleGeometry(r * (1 - i * 0.07) + t, l, 6, 14), mat); m.position.y = -l / 2; node.add(m);
      if (i < long.length - 1) { const next = new THREE.Group(); next.position.y = -l; next.rotation.x = curl[i + 1]; node.add(next); node = next; }
    });
  };
  for (let i = 0; i < 4; i++) {
    const k = side < 0 ? i : 3 - i, reach = [0.92, 1.06, 1, 0.8][k];
    finger([-0.0275 + i * 0.0183, -0.087 + abs(i - 1.4) * 0.003, 0.005], [0.034 * reach, 0.023 * reach, 0.016 * reach], 0.0083, [0.55 + k * 0.07, 0.95, 0.55]);
  }
  finger([side * -0.031, -0.04, -0.008], [0.031, 0.024], 0.0095, [0.42, 0.3], side * -0.42);
  return g;
}

/** A sleeve or trouser leg: a turned profile [[height, radius], ...] with folds that gather where the cloth bends. */
export function buildLimb(profile, mat, {folds = 0.0022, seed = 1} = {}) {
  const pts = [], top = profile[0], last = profile.at(-1), rows = 44;
  for (let i = 0; i <= 8; i++) pts.push([top[0] + top[1] * cos(i / 8 * PI / 2), max(1e-4, top[1] * sin(i / 8 * PI / 2))]);
  for (let i = 1; i <= rows; i++) {
    const y = mix(top[0], last[0], i / rows); let k = 0;
    while (k < profile.length - 2 && y < profile[k + 1][0]) k++;
    pts.push([y, mix(profile[k][1], profile[k + 1][1], step(profile[k][0], profile[k + 1][0], y))]);
  }
  pts.push([last[0] - 0.004, last[1] * 0.92], [last[0], last[1] * 0.6]);
  const g = new THREE.LatheGeometry(pts.reverse().map(([y, r]) => new THREE.Vector2(r, y)), 40), p = g.attributes.position, long = top[0] - last[0];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = hypot(x, z); if (r < 0.02) continue;
    const u = (top[0] - y) / long, a = Math.atan2(z, x), ends = exp(-((u / 0.2) ** 2)) + exp(-(((u - 1) / 0.24) ** 2));
    const wave = sin(y * 120 + sin(a + seed) * 3.4 + sin(a * 2 - seed) * 1.7 + seed * 3) * (0.12 + ends * 0.75) + sin(y * 38 - a * 2 + seed) * 0.8, k = (r + wave * folds * step(0, 0.06, u)) / r;
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return part(g, mat);
}

/** A plain shoe under the ankle joint: toe forward, a flat sole, a heel. */
export function buildShoe(upper, sole) {
  const g = new THREE.Group();
  const form = (grow) => (x, y, z) => {
    let d = ball(x, y, z, [0, -0.044, 0.108], [0.042 + grow, 0.026, 0.064 + grow]);
    d = join(d, ball(x, y, z, [0, -0.036, 0.0], [0.036 + grow, 0.036, 0.044 + grow]), 0.03);
    return join(d, ball(x, y, z, [0, -0.012, 0.042], [0.034 + grow, 0.038, 0.062 + grow]), 0.03);
  };
  g.add(part(once('shoe', () => skinOf((x, y, z) => max(form(0)(x, y, z), -0.062 - y), {centre: [0, -0.036, 0.05], across: 72, down: 56, reach: 0.2})), upper));
  g.add(part(once('sole', () => skinOf((x, y, z) => max(form(0.0035)(x, y, z), abs(y + 0.0625) - 0.0055), {centre: [0, -0.0625, 0.05], across: 72, down: 24, reach: 0.2})), sole));
  return g;
}

/** The neck: wider at the shoulders, two cords from the ears to the collarbone, an Adam's apple. */
export function buildNeck(mat) {
  return part(once('neck', () => skinOf((x, y, z) => {
    let d = rod(x, y, z, [0, -0.03, -0.012], [0, 0.11, -0.006], 0.052, 0.043);
    d = join(d, rod(abs(x), y, z, [0.012, -0.03, 0.036], [0.044, 0.12, -0.002], 0.009, 0.008), 0.022);
    return join(d, ball(x, y, z, [0, 0.046, 0.036], [0.007, 0.01, 0.006]), 0.014);
  }, {centre: [0, 0.04, 0], across: 72, down: 64, reach: 0.2})), mat);
}

/** A hand closed round a grip (four fingers wrapped forward, the thumb along the side) on a forearm in a sleeve. */
export function buildGrip(mat, cloth) {
  const g = new THREE.Group(), arm = [-0.86, -0.5], long = hypot(...arm), ux = arm[0] / long, uy = arm[1] / long;
  g.add(part(once('grip', () => skinOf((x, y, z) => {
    let d = ball(x, y, z, [-0.074, -0.052, -0.004], [0.036, 0.05, 0.031]);                                  // back of the hand
    d = join(d, rod(x, y, z, [-0.085, -0.066, 0], [-0.085 + ux * 0.13, -0.066 + uy * 0.13, 0], 0.03, 0.026), 0.03);   // wrist
    d = join(d, rod(x, y, z, [-0.075, -0.028, -0.024], [-0.012, 0.004, -0.024], 0.0135, 0.0105), 0.012);    // thumb
    for (let i = 0; i < 4; i++) {
      const top = -0.026 - i * 0.0215, r = 0.0112 - i * 0.0005, out = -0.028 - i * 0.004;
      d = join(d, ball(x, y, z, [-0.066 - i * 0.003, top, 0.027], [0.0125, 0.0115, 0.0115]), 0.01);        // knuckle
      d = join(d, rod(x, y, z, [-0.064 - i * 0.003, top, 0.03], [out, top - 0.002, 0.031], r, r * 0.96), 0.005);
      d = join(d, rod(x, y, z, [out, top - 0.002, 0.031], [out + 0.009, top - 0.003, 0.006], r * 0.96, r * 0.86), 0.004);
    }
    return d;
  }, {centre: [-0.062, -0.055, 0.008], across: 176, down: 132, reach: 0.22})), mat));
  const sleeve = buildLimb([[0, 0.034], [-0.03, 0.041], [-0.2, 0.05], [-0.5, 0.062]], cloth, {seed: 2, folds: 0.003});
  sleeve.position.set(-0.085 + ux * 0.115, -0.066 + uy * 0.115, 0); sleeve.rotation.z = Math.atan2(ux, -uy);
  g.add(sleeve);
  return g;
}
