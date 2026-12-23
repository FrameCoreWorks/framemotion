// Demo scene for the photoreal blocks: a brass top spins on a walnut table in late window light, a steel ball
// rolls in, knocks it and is thrown off towards the lens, and the top staggers and steadies itself; a glazed bowl waits
// behind. A slow push-in. It shows what the blocks are for: a real shutter
// (the spin and the ball), a lens (the bowl and the wall go soft), metal that has something to reflect.
// Original FrameCore Works teaching asset (Apache-2.0). Everything is a function of time.
import * as THREE from 'three';
import {defineEngine, halton} from '../../kit/engine-kit.mjs';
import {createAccumCamera} from '../accum-camera.mjs';
import {createFilmGrade} from '../film-grade.mjs';
import {createMaterials, metricUV} from '../proc-materials.mjs';

export const LOOK = Object.freeze({exposure: 1.3, vignette: 0.3, bloom: 0.1, bloomThreshold: 0.8, grain: 0.012});

export function createDemo({canvas, width = 540, height = 960, fps = 30, duration = 4, samples = 16, aperture = 0.006}) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true});
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.012, 0.011, 0.012);
  scene.environment = eveningRoom(renderer);
  scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight(0xffc489, 6.5), sunAt = [-2.6, 1.9, 1.5];
  sun.castShadow = true; sun.target.position.set(0, 0.05, -0.1);
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.004;
  Object.assign(sun.shadow.camera, {left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.5, far: 6});
  scene.add(sun, sun.target);
  // The window the sun comes through: bars out of the picture that cut the light into panes.
  const bars = new THREE.Group(), black = new THREE.MeshBasicMaterial({color: 0x000000});
  for (const [w, h, x, y] of [[0.05, 1.6, -0.11, 0], [0.05, 1.6, 0.31, 0], [1.6, 0.05, 0, 0.2], [2.4, 1, 0, 0.98], [2.4, 1, 0, -0.98], [1, 2.4, -1.03, 0], [1, 2.4, 1.23, 0]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), black); bar.position.set(x, y, 0); bar.castShadow = true; bars.add(bar);
  }
  bars.position.set(...sunAt).multiplyScalar(0.55); bars.lookAt(sun.target.position); scene.add(bars);

  const M = createMaterials(THREE, {quality: 2});
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh; };
  add(new THREE.Mesh(metricUV(new THREE.BoxGeometry(2.4, 0.05, 1.5)), M.wood({tone: [0.46, 0.34, 0.24], tile: 0.9, contrast: 1.35, roughness: 0.42})), 0, -0.025, -0.1);
  add(new THREE.Mesh(metricUV(new THREE.PlaneGeometry(6, 3)), M.wall({color: [0.5, 0.45, 0.4]})), 0, 0.6, -1.5);
  const turned = (points) => new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(90), 96);

  // the top: turned brass with a dark enamel band; three notches on its rim show the spin
  const top = new THREE.Group(), lean = new THREE.Group(); lean.add(top); scene.add(lean);
  const brass = new THREE.MeshPhysicalMaterial({color: 0xd6a552, metalness: 1, roughness: 0.2, anisotropy: 0.6});
  const enamel = new THREE.MeshPhysicalMaterial({color: 0x8c1f12, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05});
  const body = new THREE.Mesh(turned([[0.0005, 0], [0.004, 0.006], [0.018, 0.022], [0.052, 0.045], [0.061, 0.056], [0.056, 0.066], [0.03, 0.074], [0.012, 0.082], [0.0075, 0.1], [0.0075, 0.125], [0.0095, 0.132], [0.006, 0.139], [0.0001, 0.14]]), brass);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.0435, 0.0032, 16, 96), enamel); band.rotation.x = Math.PI / 2; band.position.y = 0.0692; band.scale.z = 1.3;
  top.add(body, band);
  for (let i = 0; i < 3; i++) {
    const notch = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 20, 12), enamel), a = (i / 3) * 2 * Math.PI;
    notch.position.set(Math.cos(a) * 0.058, 0.058, Math.sin(a) * 0.058); top.add(notch);
  }
  top.traverse((o) => { o.castShadow = o.receiveShadow = true; });

  const bowl = add(new THREE.Mesh(turned([[0.0001, 0.004], [0.04, 0.003], [0.045, 0], [0.05, 0.004], [0.085, 0.03], [0.112, 0.075], [0.118, 0.1], [0.1155, 0.1015], [0.108, 0.076], [0.08, 0.034], [0.04, 0.014], [0.0001, 0.012]]),
    new THREE.MeshPhysicalMaterial({color: 0x2f5750, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide})), 0.17, 0, -0.3);
  bowl.rotation.y = 0.4;
  const ball = add(new THREE.Mesh(new THREE.SphereGeometry(0.021, 64, 40), M.steel({finish: 'polished'})), 0, 0.021, 0);

  const camera = new THREE.PerspectiveCamera(26, width / height, 0.05, 30);
  const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
  let sub = 0;
  /** Turn the ball by the way it has rolled: about the axis across its path, first in, then off again. */
  const q = new THREE.Quaternion(), across = new THREE.Vector3();
  function roll(o, from, at, run, gone) {
    const dx = at[0] - from[0], dz = at[1] - from[1], len = Math.hypot(dx, dz);
    o.quaternion.setFromAxisAngle(across.set(dz / len, 0, -dx / len), (run * len) / 0.021);
    if (gone) o.quaternion.premultiply(q.setFromAxisAngle(across.set(1.25, 0, 0.42).normalize(), (gone * Math.hypot(0.42, 1.25)) / 0.021));
  }
  function place(t) {
    const k = smooth(t / (duration * 0.8)), wide = Math.max(1, (height / width) / 1.78);   // push in, then hold
    const d = (0.98 - 0.12 * k) * wide;
    camera.position.set(-0.17 * d + 0.03 * k, 0.33 * d + 0.03, d);
    camera.lookAt(0.028, 0.062, -0.05);
    // A top turns fast about itself and slowly about the vertical. The knock makes it lean and circle wider; it settles again.
    const hit = duration * 0.4, after = t - hit, knock = after > 0 ? (1 - Math.exp(-after * 26)) * Math.exp(-after * 1.15) : 0;
    const turn = t * 2 * Math.PI * 5.3, sway = t * 2 * Math.PI * 0.55 + (after > 0 ? 2.6 * (1 - Math.exp(-after * 1.2)) : 0);
    const tilt = 0.06 + 0.17 * knock, jolt = 0.02 * (after > 0 ? 1 - Math.exp(-after * 5) : 0);
    lean.rotation.set(Math.cos(sway) * tilt, 0, Math.sin(sway) * tilt); top.rotation.y = turn;
    lean.position.set(jolt + 0.006 * knock * Math.sin(after * 9), 0, -0.4 * jolt - 0.006 * knock * Math.cos(after * 7));
    // The ball rolls in from the left at an even speed that friction takes a little of, touches the rim (their radii apart)
    // and leaves towards the lens, slower.
    const from = [-0.42, 0.16], at = [-0.037, 0.03], k1 = Math.min(1, t / hit), run = k1 * (1.12 - 0.12 * k1);
    const gone = after > 0 ? 0.2 * (1 - Math.exp(-after * 1.1)) / 1.1 : 0;
    ball.position.x = from[0] + (at[0] - from[0]) * run - gone * 0.42; ball.position.z = from[1] + (at[1] - from[1]) * run + gone * 1.25;
    roll(ball, from, at, run, gone);
    // The sun is a disc: each sub-frame takes another point of it, and the shadow edges soften with distance.
    const i = ++sub, r = 0.045 * Math.sqrt(halton(i, 2)), a = halton(i, 3) * 2 * Math.PI;
    sun.position.set(sunAt[0] + Math.cos(a) * r, sunAt[1] + Math.sin(a) * r, sunAt[2] + Math.cos(a) * r);
  }

  const accum = createAccumCamera({THREE, renderer, width, height});
  const forward = new THREE.Vector3(), eye = new THREE.Vector3(), axis = new THREE.Vector3();   // focus along the view axis
  const aim = new THREE.Vector3(0, 0.06, 0.045);                  // the near side of the top
  const grade = createFilmGrade({THREE, renderer, width, height});
  const engine = defineEngine({
    id: 'photoreal-demo', width, height, fps, duration,
    seek(t) {
      const frame = Math.min(Math.round(t * fps), Math.round(duration * fps) - 1);
      sub = 0; place(frame / fps); sub = 0;
      camera.updateMatrixWorld(true);
      const focus = forward.subVectors(aim, camera.getWorldPosition(eye)).dot(camera.getWorldDirection(axis));
      const hdr = accum.render({scene, camera, frame, fps, samples, shutter: 0.5, aperture, focus, duration, prepare: place});
      grade.render(hdr, LOOK, {seed: frame});
    },
  });
  const checks = {
    /** A flat linear colour through the grade shader, read back as 8-bit sRGB at pixel (x, y) of 8x8. */
    gradeParity(flat, look, {x = 4, y = 4} = {}) {
      const src = new THREE.WebGLRenderTarget(8, 8, {type: THREE.FloatType, depthBuffer: false});
      const out = new THREE.WebGLRenderTarget(8, 8);
      const before = new THREE.Color(); renderer.getClearColor(before);
      renderer.setRenderTarget(src);
      renderer.setClearColor(new THREE.Color().setRGB(...flat, THREE.LinearSRGBColorSpace), 1);
      renderer.clear();
      grade.render(src, look, {seed: 0, target: out});
      const px = new Uint8Array(4);
      renderer.readRenderTargetPixels(out, x, y, 1, 1, px);
      renderer.setClearColor(before, 1);
      src.dispose(); out.dispose();
      return [px[0], px[1], px[2]];
    },
    /** Average n sub-frames of a flat linear grey and read the sum back: accumulation drift. */
    accumPrecision(value, n, precision = 'auto') {
      const w = 16, h = 16;
      const probe = createAccumCamera({THREE, renderer, width: w, height: h, precision});
      const flat = new THREE.Scene(); flat.background = new THREE.Color().setRGB(value, value, value, THREE.LinearSRGBColorSpace);
      const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 10);
      probe.render({scene: flat, camera: cam, frame: 0, fps: 30, samples: n});
      const half = probe.precision === 'half';
      const raw = half ? new Uint16Array(4) : new Float32Array(4);
      renderer.readRenderTargetPixels(probe.target, 8, 8, 1, 1, raw);
      const read = half ? THREE.DataUtils.fromHalfFloat(raw[0]) : raw[0];
      probe.dispose();
      return {precision: probe.precision, read, error: Math.abs(read - value) / value};
    },
  };
  return {engine, renderer, THREE, accum, grade, checks};
}

/** What the metal sees: a dim room, the bright window on the left, a lamp far right and the pale ceiling above. */
function eveningRoom(renderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({color: new THREE.Color(0.075, 0.06, 0.05), side: THREE.BackSide})));
  const light = (w, h, colour, power, at) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide}));
    m.position.set(...at); m.lookAt(0, 0, 0); room.add(m);
  };
  for (const [y, z] of [[1.9, 1.2], [1.9, 2.9], [0.4, 1.2], [0.4, 2.9]]) light(1.45, 1.3, 0xffd9ad, 13, [-4.6, y, z]);
  light(7, 4, 0xfff1e0, 0.5, [0, 2.9, -1]);
  light(0.7, 2.6, 0x9fc0ff, 5, [4.6, 1.2, -1.6]);
  const pmrem = new THREE.PMREMGenerator(renderer), map = pmrem.fromScene(room, 0.012).texture;
  pmrem.dispose();
  return map;
}
