// Life around the island (FrameMotion, MIT): low-poly clouds drifting over the sea at two heights, and islets on the
// horizon side. Everything is a function of the time given, so a frame never depends on the one before it.
import * as THREE from 'three';

// Water: the shadows of the drifting clouds, and small facets that catch the sun (or the moon) one after another.
export const SEA_LIFE = `
          { vec2 cp = vW * .085 + vec2(uTime * .035, uTime * .012);
            float cs = sin(cp.x + sin(cp.y * 1.7)) * sin(cp.y * 1.3 + sin(cp.x * .9 + 2.)) + .45 * sin(cp.x * 2.3 - cp.y * 1.9 + 1.);
            wc *= mix(1., .8, smoothstep(.12, .7, cs) * (1. - uNight));
            vec2 q = vW * mat2(.8, -.6, .6, .8) * 1.5, id = floor(q), f = fract(q) - .5;
            float h = hh(id + 3.), on = pow(.5 + .5 * sin(uTime * (1.2 + 2. * hh(id + 9.)) + h * 40.), 12.) * step(.8, h);
            float spark = on * smoothstep(.42, .0, abs(f.x) + abs(f.y) * 3.2);
            wc += mix(vec3(1., .97, .88), vec3(.62, .72, 1.), uNight) * spark * uGlint * (1. - s); }`;

const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// A cumulus: a flat base, a tall middle and shoulders that overlap it, so it reads as one cloud and not as beads.
function puff(seed) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color: '#ffffff', flatShading: true, roughness: 1, emissive: '#ffffff', emissiveIntensity: .16});
  const lobes = [[0, .5, 0, 1.15], [-1.05, .2, .1, .85], [1.1, .24, -.1, .9], [-1.95, -.02, 0, .55], [2.0, 0, .1, .58], [.45, .85, -.2, .72], [-.5, .62, .35, .7]];
  lobes.forEach(([x, y, z, r], i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * (.92 + rnd(seed + i) * .2), 1), mat);
    m.position.set(x * (.9 + rnd(seed + 20) * .3), y, z); m.rotation.set(rnd(seed + i * 3) * 6, rnd(seed + i * 5) * 6, 0);
    // the base is cut flat: every corner under it is lifted to it
    m.updateMatrix(); const p = m.geometry.attributes.position, v = new THREE.Vector3(), back = m.matrix.clone().invert();
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(m.matrix); v.y = Math.max(v.y, -.28); v.applyMatrix4(back); p.setXYZ(k, v.x, v.y, v.z); }
    g.add(m);
  });
  g.userData.mat = mat;
  return g;
}

function islet(seed) {
  const g = new THREE.Group();
  const mat = (c) => new THREE.MeshStandardMaterial({color: c, flatShading: true, roughness: 1});
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, .5, 6), mat('#d9bd86')); base.position.y = .1; g.add(base);
  const hill = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.5 + rnd(seed), 6), mat('#6f9a52')); hill.position.y = .9; hill.rotation.y = rnd(seed) * 3; g.add(hill);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + seed, tree = new THREE.Mesh(new THREE.ConeGeometry(.28, .8, 5), mat('#3f7d4c'));
    tree.position.set(Math.cos(a) * 1.15, .68, Math.sin(a) * 1.15); g.add(tree);
  }
  // one lit window on each shore: at night the neighbours are there
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(.17, 0), new THREE.MeshBasicMaterial({color: '#ffc676'}));
  lamp.position.set(.5, .75, 1.25); g.add(lamp); g.userData.lamp = lamp;
  return g;
}

export function makeSkyLife(scene) {
  const clouds = Array.from({length: 11}, (_, i) => {
    const c = puff(i * 13 + 2);
    c.userData.o = {a: i / 11 * Math.PI * 2 + rnd(i) * .3, r: 9.2 + rnd(i + 40) * 3.4, y: 1.5 + rnd(i + 80) * 1.3, k: .5 + rnd(i + 120) * .5};
    scene.add(c); return c;
  });
  const islets = [[-19, -15, .9], [23, -9, .7], [12, 25, 1.05], [-25, 13, .8], [33, 24, 1.2], [-36, -28, 1.3]].map(([x, z, k], i) => {
    const g = islet(i * 3 + 1); g.position.set(x, 0, z); g.scale.setScalar(k); scene.add(g); return g;
  });
  const soft = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
  /** `az`: the camera's azimuth in degrees. Clouds stand only beyond the island, over the horizon; at night they are gone. */
  return (t, {night, az}) => {
    const e = soft((t - 9) / 6), cx = Math.sin(az * Math.PI / 180), cz = Math.cos(az * Math.PI / 180);
    clouds.forEach((c, i) => {
      const o = c.userData.o, a = o.a + t * .006, beyond = -(Math.cos(a) * cx + Math.sin(a) * cz);
      const k = o.k * e * soft((beyond - .3) / .3) * (1 - soft((night - .1) / .6));
      c.position.set(Math.cos(a) * o.r, o.y + Math.sin(t * .5 + i) * .12, Math.sin(a) * o.r);
      c.rotation.y = az * Math.PI / 180 + (rnd(i) - .5) * .5;
      c.visible = k > .01; c.scale.setScalar(Math.max(k, .01));
    });
    islets.forEach((g) => { g.position.y = -3 + 3 * e; g.visible = e > 0; g.userData.lamp.visible = night > .35; });
  };
}
