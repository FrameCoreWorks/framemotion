// Photoreal three.js engine: the air in a room. A sunbeam through a window's panes, dust that lights up inside it,
// and steam over a cup. The beam is exact, not a cone of planes: every surface asks how much of the line between it
// and the lens lies inside the light that comes through each pane (createAir), so it needs no depth pass, stops at
// whatever stands in front, and is the same however a frame is reached. Everything is a function of time.
// Original FrameCore Works code (Apache-2.0).
import {createRng} from '../kit/engine-kit.mjs';

const num = (x) => { const s = String(Math.round(x * 1e6) / 1e6); return /[.e]/.test(s) ? s : `${s}.0`; };
const vec = (v) => `vec3(${v.map(num).join(', ')})`;

/** The panes of a windowUnit set in a wall at x = `wallX`: [{y: [low, high], z: [low, high]}], and the plane they lie in. */
export function panesOf({wallX, y, z, frame = 0.06, bar = 0.035, panes = [2, 2], inset = 0.05, depth = 0.07}) {
  const cut = ([a, b], n) => {
    const lo = a + frame, step = (b - a - 2 * frame) / n;
    return Array.from({length: n}, (_, i) => [lo + step * i + (i ? bar / 2 : 0), lo + step * (i + 1) - (i < n - 1 ? bar / 2 : 0)]);
  };
  const out = [];
  for (const zz of cut(z, panes[0])) for (const yy of cut(y, panes[1])) out.push({y: yy, z: zz});
  return {x: wallX - inset - depth / 2, panes: out};
}

/** Is a point inside the light that comes through the panes? The same test the shader makes. */
export function inBeam([x, y, z], {x: x0, panes}, sun) {
  if (x < x0) return false;
  const k = (x - x0) / sun[0], qy = y - sun[1] * k, qz = z - sun[2] * k;   // back along the sun's direction to the window
  return panes.some((p) => qy > p.y[0] && qy < p.y[1] && qz > p.z[0] && qz < p.z[1]);
}

/**
 * createAir(THREE, {window, sun, colour, density, forward}): `window` from panesOf, `sun` the direction towards the sun,
 * `colour` its light (linear). Call it before any material is compiled: it writes the beam into three.js's fog step, so
 * every material that takes fog shows it. Returns {fog, dust(options), steam(options)}; set scene.fog = air.fog.
 */
export function createAir(THREE, {window: win, sun, colour, density = 0.05, forward = 0.55}) {
  const S = new THREE.Vector3(...sun).normalize(), s = S.toArray();
  if (!(s[0] < -1e-3)) throw new RangeError('createAir: the sun must stand on the window side (sun[0] below 0)');
  const C = THREE.ShaderChunk, g = forward;
  const BEAM = /* glsl */`
bool airInside(vec3 p){
  float k = (p.x - ${num(win.x)}) / ${num(s[0])};
  vec2 q = p.yz - vec2(${num(s[1])}, ${num(s[2])}) * k;
  if (p.x < ${num(win.x)}) return false;
  ${win.panes.map((p) => `if (q.x > ${num(p.y[0])} && q.x < ${num(p.y[1])} && q.y > ${num(p.z[0])} && q.y < ${num(p.z[1])}) return true;`).join('\n  ')}
  return false;
}`;
  C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vAirPos;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n\tvAirPos = (inverse(viewMatrix) * mvPosition).xyz;\n#endif';
  C.fog_pars_fragment = /* glsl */`#ifdef USE_FOG
varying vec3 vAirPos;
${BEAM}
float airPane(vec2 a, vec2 b, vec2 lo, vec2 hi, float t0, float t1){
  vec2 ib = 1.0 / (b + step(abs(b), vec2(1e-6)) * 2e-6), u = (lo - a) * ib, v = (hi - a) * ib;
  vec2 n = min(u, v), f = max(u, v);
  return max(0.0, min(t1, min(f.x, f.y)) - max(t0, max(n.x, n.y)));
}
vec3 airLight(vec3 from, vec3 to){
  vec3 d = to - from; float len = length(d); d /= len;
  vec2 slope = vec2(${num(s[1] / s[0])}, ${num(s[2] / s[0])});
  vec2 a = from.yz - slope * (from.x - ${num(win.x)}), b = d.yz - slope * d.x;
  float t0 = 0.0, t1 = len, tx = (${num(win.x)} - from.x) / (abs(d.x) < 1e-5 ? 1e-5 : d.x);
  if (d.x < 0.0) t1 = min(t1, tx); else t0 = max(t0, tx);
  float path = ${win.panes.map((p) => `airPane(a, b, vec2(${num(p.y[0])}, ${num(p.z[0])}), vec2(${num(p.y[1])}, ${num(p.z[1])}), t0, t1)`).join('\n    + ')};
  float mu = dot(d, ${vec(s)});
  float phase = ${num(1 - g * g)} / pow(${num(1 + g * g)} - ${num(2 * g)} * mu, 1.5);
  return ${vec(colour)} * ${num(density)} * path * phase;
}
#endif`;
  C.fog_fragment = '#ifdef USE_FOG\n\tgl_FragColor.rgb += airLight(cameraPosition, vAirPos) * gl_FragColor.a;\n#endif';

  /** Motes in `box`, bright only inside the beam. `seek(t)` moves them. */
  function dust({box, count = 700, size = 0.0011, brightness = 1, seed = 11, height = 960}) {
    const rng = createRng(seed), pos = new Float32Array(count * 3), way = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = rng.range(box.min[k], box.max[k]);
      way.set([rng.range(0, 6.283), rng.range(0.15, 0.6), rng.range(0.4, 1.7), rng.range(-0.012, 0.02)], i * 4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geometry.setAttribute('way', new THREE.BufferAttribute(way, 4));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {uTime: {value: 0}, uSize: {value: size}, uHeight: {value: height}, uColour: {value: new THREE.Vector3(...colour).multiplyScalar(brightness)}},
      vertexShader: `uniform float uTime, uSize, uHeight; attribute vec4 way; varying float vOn;
${BEAM}
void main(){
  vec3 p = position + 0.03 * vec3(sin(uTime * way.y + way.x), cos(uTime * way.y * 0.8 + way.x * 1.7), sin(uTime * way.y * 0.6 + way.x * 2.3));
  p.y += way.w * uTime;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = uSize * way.z * projectionMatrix[1][1] * uHeight / max(0.2, -mv.z);
  gl_PointSize = max(px * 2.2, 3.5);
  float glint = 0.55 + 0.45 * sin(uTime * way.y * 5.0 + way.x * 3.0);
  vOn = airInside(p) ? glint * min(1.0, px * px / 4.0) : 0.0;
  if (vOn <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
      fragmentShader: 'uniform vec3 uColour; varying float vOn; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uColour * vOn * exp(-5.0 * r * r) * step(r, 1.0), 1.0); }',
    });
    const points = new THREE.Points(geometry, material);
    points.name = 'dust'; points.frustumCulled = false; points.userData.gi = false;
    return {object: points, seek(t) { material.uniforms.uTime.value = t; }};
  }

  /** Steam rising from `at`: a sheet that turns to the lens about the vertical. `seek(t, camera)` moves it. */
  function steam({at, width = 0.16, height = 0.34, strength = 0.35, speed = 1}) {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {uTime: {value: 0}, uColour: {value: new THREE.Vector3(...colour).multiplyScalar(strength)}},
      vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`uniform float uTime; uniform vec3 uColour; varying vec2 vUv; varying vec3 vWorld;
${BEAM}
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return 0.5 * n2(p) + 0.28 * n2(p * 2.03 + 7.1) + 0.14 * n2(p * 4.1 + 3.7); }
void main(){
  float y = vUv.y, t = uTime;
  float bend = (fbm(vec2(y * 2.2 - t * 0.55, 3.0)) - 0.46) * (0.15 + 0.9 * y);
  float x = (vUv.x - 0.5 + bend) / (0.16 + 0.26 * y);
  vec2 q = vec2(x * 1.5, y * 3.4 - t * 0.8);
  q += 0.8 * vec2(fbm(q + 5.0), fbm(q + 11.0));
  float wisp = smoothstep(0.42, 0.74, fbm(q * 1.35)) + 0.35 * smoothstep(0.3, 0.7, fbm(q * 0.7 + 2.0));
  float a = wisp * exp(-2.6 * x * x) * smoothstep(0.0, 0.1, y) * pow(1.0 - y, 1.4);
  a *= smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  gl_FragColor = vec4(uColour * a * (airInside(vWorld) ? 1.0 : 0.16), 1.0);
}`,
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 1, 1), material);
    sheet.name = 'steam'; sheet.position.set(at[0], at[1] + height / 2, at[2]); sheet.castShadow = false;
    sheet.userData.gi = false; sheet.userData.occluder = false;
    return {object: sheet, seek(t, camera) { material.uniforms.uTime.value = t * speed + 20; sheet.rotation.y = Math.atan2(camera.position.x - at[0], camera.position.z - at[2]); }};
  }
  return {fog: new THREE.Fog(0x000000, 0, 1), dust, steam};
}
