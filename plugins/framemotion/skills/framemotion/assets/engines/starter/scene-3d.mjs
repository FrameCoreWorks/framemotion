// A 3D scene in three.js: parts drop onto each other under studio light, with real depth of field and shutter.
// Original FrameCore Works starter (Apache-2.0). Replace the parts; keep the shape: settings in, layers, seek(t).
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {defineEngine, halton} from '../kit/engine-kit.mjs';
import {createShake, ease, fitDistance, fitText, pulse, safeBox, smoothstep, spring, track} from '../kit/craft.mjs';
import {createAccumCamera} from '../photoreal/accum-camera.mjs';
import {createFilmGrade} from '../photoreal/film-grade.mjs';

const FONT = (px) => `800 ${px}px "Inter Variable"`;

export async function createScene({canvas, width = 1080, height = 1920, fps = 30, duration = 5, seed = 1, title = 'Built to fit',
  accent = '#ff5a1f', ink = '#1b1a18', background = '#d9d4ca', hits = [], samples = 16, layers_off = []}) {
  const on = (layer) => !layers_off.includes(layer);
  canvas.width = width; canvas.height = height;
  const out = canvas.getContext('2d');                           // the finished picture: the 3D view, then the type on top
  await document.fonts.load(FONT(100), title);
  const gl = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({canvas: gl, antialias: false, preserveDrawingBuffer: true});
  renderer.setPixelRatio(1); renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.NoToneMapping;                    // the film grade does the tone mapping
  renderer.shadowMap.enabled = on('light'); renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  const key = new THREE.DirectionalLight(0xfff1de, 2.3), keyAt = [-2.2, 4.2, 2.4];
  if (on('light')) {
    scene.environment = studioLight(renderer); scene.environmentIntensity = 0.6;
    key.position.set(...keyAt); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01;
    Object.assign(key.shadow.camera, {left: -1.6, right: 1.6, top: 1.9, bottom: -1.6, near: 1, far: 9});   // tight around the subject
    scene.add(key);
  } else scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 3));

  // The floor bends up into the wall, so there is no horizon line behind the subject.
  const sweep = new THREE.Mesh(sweepGeometry(), new THREE.MeshStandardMaterial({color: background, roughness: 0.95, envMapIntensity: 0.6, side: THREE.DoubleSide}));
  sweep.receiveShadow = true; scene.add(sweep);

  // The parts, bottom first. Real materials: metal is 1 or 0, nothing is pure black or white, every edge is rounded.
  const looks = {
    rubber: {color: 0x26262a, roughness: 0.75},
    steel: {color: 0xb9bcc0, metalness: 1, roughness: 0.24},
    lacquer: {color: accent, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.08},
    brass: {color: 0xd2a75a, metalness: 1, roughness: 0.3},
    shell: {color: 0xf1eee8, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.2},
  };
  const plan = [['rubber', 1.16, 0.16], ['steel', 1.06, 0.07], ['lacquer', 1.1, 0.34], ['brass', 1.02, 0.05], ['shell', 1.1, 0.24]];
  const moments = plan.map((_, i) => hits[i] ?? 0.5 + i * 0.42);
  let top = 0;
  const parts = plan.map(([look, size, thick]) => {
    const material = on('material') ? new THREE.MeshPhysicalMaterial(looks[look]) : new THREE.MeshStandardMaterial({color: 0x9a9a9a, roughness: 0.8});
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(size, thick, size, 6, Math.min(0.045, thick * 0.45)), material);
    mesh.castShadow = mesh.receiveShadow = true;
    const rest = top + thick / 2; top += thick + 0.004;           // a hair of air between parts: a shadow line, and no flicker
    scene.add(mesh);
    return {mesh, rest};
  });

  const camera = new THREE.PerspectiveCamera(26, width / height, 0.1, 40);
  const near = fitDistance({width: 1.75, height: 1.3, fov: camera.fov, aspect: camera.aspect, fill: 0.8});
  const orbit = track([[0, [0.95, 0.42, 1.12]], [duration * 0.75, [0.5, 0.36, 1], ease.inOutSine]]);   // angle, height angle, distance
  const shake = createShake(seed), target = new THREE.Vector3(0, top * (height > width ? 0.75 : 0.5), 0);

  let sub = 0;                                                    // which sub-frame is being drawn; seek starts it again at 0
  /** Put every object where it is at time t. No reading of where it was. */
  function place(t) {
    parts.forEach(({mesh, rest}, i) => {
      const since = t - moments[i] + 0.2;                         // the fall takes 0.2 s and ends on the moment
      const fall = since < 0.2 ? 1 - ease.inCubic(Math.max(0, since) / 0.2) : 0;
      const settle = since >= 0.2 ? (1 - spring(since - 0.2, {from: 1, to: 1, velocity: 1.3, hz: 4, damping: 0.45})) : 0;
      mesh.visible = !on('motion') || since > 0;
      mesh.position.y = rest + (on('motion') ? fall * 1.6 + Math.abs(settle) * 0.25 : 0);
      mesh.rotation.y = on('motion') ? fall * 0.5 + (i - 2) * 0.02 : 0;
    });
    const [a, b, d] = on('motion') ? orbit(t) : orbit(duration), knock = on('motion') ? pulse(t, moments, {decay: 0.3}) : 0, s = shake(t, {hz: 9, size: 0.012 * knock});
    camera.position.set(Math.sin(a) * Math.cos(b) * near * d + s[0], target.y + Math.sin(b) * near * d + s[1], Math.cos(a) * Math.cos(b) * near * d);
    camera.lookAt(target);
    // A lamp has a size: every sub-frame lights the scene from another point of it, and the average is a soft shadow.
    const i = ++sub, r = 0.55 * Math.sqrt(halton(i, 2)), turn = halton(i, 3) * 2 * Math.PI;
    key.position.set(keyAt[0] + Math.cos(turn) * r, keyAt[1], keyAt[2] + Math.sin(turn) * r);
  }

  const accum = createAccumCamera({THREE, renderer, width, height}), grade = createFilmGrade({THREE, renderer, width, height});
  const box = safeBox(width, height), fit = fitText(out, title, {font: FONT, width: box.width, max: 150 * Math.min(width, height) / 1080, maxLines: 2});
  const titleAt = moments.at(-1) + 0.25;
  place(0);
  await renderer.compileAsync(scene, camera);

  return defineEngine({
    id: 'starter-3d', width, height, fps, duration,
    events: [...moments.map((t, i) => ({t, sound: i === plan.length - 1 ? 'impact' : 'landing', label: `${plan[i][0]} lands`})), {t: titleAt + 0.3, sound: 'shimmer', label: 'title'}],
    seek(t) {
      const frame = Math.round(t * fps);
      sub = 0; place(t); camera.updateMatrixWorld(true); sub = 0;
      const focus = camera.position.distanceTo(target) - 0.45;    // on the front edge, not on the middle of the block
      const light = accum.render({scene, camera, frame, fps, samples, shutter: on('motion') ? 0.5 : 0, aperture: on('look') ? 0.022 : 0, focus, duration, prepare: place});
      grade.render(light, on('look') ? {exposure: 0.74, bloom: 0.06, bloomThreshold: 1, vignette: 0.22, contrast: 1.04, grain: 0.014} : {bloom: 0, vignette: 0, grain: 0}, {seed: frame});
      out.drawImage(gl, 0, 0);
      if (!on('type')) return;
      out.font = FONT(fit.size); out.fillStyle = ink; out.textBaseline = 'alphabetic';
      fit.lines.forEach((line, i) => {
        const k = ease.outQuint(smoothstep(titleAt + i * 0.08, titleAt + i * 0.08 + 0.7, t)), y = box.y + (i + 0.85) * fit.lineHeight;
        out.save(); out.beginPath(); out.rect(0, y - fit.lineHeight * 0.95, width, fit.lineHeight * 1.2); out.clip();   // it rises from behind its own line
        out.fillText(line, box.x, y + (1 - k) * fit.lineHeight * 1.25); out.restore();
      });
    },
  });
}

/** Studio light as reflections: a dark room with big soft panels. Shiny things show the panels, so their shape matters. */
function studioLight(renderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12), new THREE.MeshBasicMaterial({color: 0x57534d, side: THREE.BackSide})));
  const panel = (w, h, power, at, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide}));
    m.position.set(...at); m.lookAt(0, 0.3, 0); room.add(m);
  };
  panel(5, 5, 5, [0, 3.9, 0.5]);                                  // overhead softbox
  panel(1.1, 5, 11, [-5, 1.5, 1.5], 0xfff0dd);                    // tall warm strip on the left
  panel(0.7, 5, 9, [4.6, 1.5, -2.6], 0xdfeaff);                   // narrow cool strip behind right: the rim
  return new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
}

function sweepGeometry() {
  const points = [[-6, 0], [2.2, 0]];
  for (let i = 1; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; points.push([2.2 + Math.sin(a) * 2.2, 2.2 - Math.cos(a) * 2.2]); }
  points.push([4.4, 14]);
  const g = new THREE.BufferGeometry(), xyz = [], index = [];
  points.forEach(([z, y]) => xyz.push(-14, y, -z, 14, y, -z));
  for (let i = 0; i < points.length - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
