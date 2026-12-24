// The night around a three.quarks effect (FrameMotion's own): a sky with stars and a moon-lit haze, rows of firs,
// a shader flame with real tongues, a rune ring with rising ribbons, and the bloom that ties the light together.
// Everything is a function of t; nothing here keeps state between frames.
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i=0;i<5;i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 7.1; a *= .5; } return s; }`;

/** Sky dome: the background colour at the top, a paler haze at the horizon, a band of stars that twinkle. */
export function makeSky(THREE, background, tint) {
  const base = new THREE.Color(background), haze = base.clone().lerp(new THREE.Color(0x35588f), .17).lerp(new THREE.Color(tint), .025);
  const material = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {uTop: {value: base}, uHaze: {value: haze}, uT: {value: 0}},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE}
      varying vec3 vP; uniform vec3 uTop, uHaze; uniform float uT;
      void main(){
        vec3 d = normalize(vP); float up = clamp(d.y, 0., 1.);
        vec3 c = mix(uHaze, uTop, pow(smoothstep(0., .5, up), .6));
        vec2 q = vec2(atan(d.x, -d.z), d.y * 1.4);
        float way = smoothstep(.5, .0, abs(q.y - .52 - q.x * .5 + .12 * (fbm(q * 3.) - .5)));
        c += way * vec3(.022, .026, .05) * (.4 + fbm(q * 9.));
        for (int l = 0; l < 2; l++) { float s = l == 0 ? 46. : 96.; vec2 g = q * s, i = floor(g), f = fract(g) - .5; float r = h21(i + float(l) * 19.);
          vec2 o = vec2(h21(i + 3.), h21(i + 7.)) * .6 - .3; float on = step(l == 0 ? .86 : .8 - way * .2, r);
          float tw = .7 + .3 * sin(uT * (2. + 4. * r) + r * 40.);
          c += on * tw * (l == 0 ? 1.3 : .5) * smoothstep(l == 0 ? .12 : .16, .0, length(f - o)) * mix(vec3(.7,.82,1.), vec3(1.,.86,.7), h21(i + 11.)) * smoothstep(.02, .2, up); }
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`});
  return {mesh: new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), material), at: (t) => { material.uniforms.uT.value = t; }, haze};
}

/** Rows of firs around the clearing; the far rows sink into the haze. */
export function makeForest(THREE, prng, k, floorY, haze) {
  const group = new THREE.Group();
  for (const [r0, count, h, m] of [[78, 30, 34, .12], [112, 44, 46, .38], [150, 60, 58, .62]]) {
    const parts = [];
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2 + prng.range(-.06, .06), r = r0 * prng.range(.94, 1.1), H = h * prng.range(.62, 1.15), rows = 9;
      const s = new THREE.Shape(); s.moveTo(0, H);
      for (let j = 0; j < rows; j++) { const y = H * (1 - (j + 1) / rows * .93), w = H * .25 * ((j + 1) / rows) ** .85 * prng.range(.85, 1.12); s.lineTo(w, y - H * .02); s.lineTo(w * .55, y + H * .012); }
      s.lineTo(H * .02, H * .05); s.lineTo(H * .02, -4); s.lineTo(-H * .02, -4); s.lineTo(-H * .02, H * .05);
      for (let j = rows - 1; j >= 0; j--) { const y = H * (1 - (j + 1) / rows * .93), w = H * .25 * ((j + 1) / rows) ** .85 * prng.range(.85, 1.12); s.lineTo(-w * .55, y + H * .012); s.lineTo(-w, y - H * .02); }
      const g = new THREE.ShapeGeometry(s); g.rotateY(-a + Math.PI / 2 + Math.PI); g.translate(Math.cos(a) * r, 0, Math.sin(a) * r); parts.push(g);
    }
    const dark = new THREE.Color(0x05070b).lerp(haze, m), material = new THREE.MeshBasicMaterial({color: dark, side: THREE.DoubleSide, fog: false});
    for (const g of parts) group.add(new THREE.Mesh(g, material));
  }
  group.scale.setScalar(k); group.position.y = floorY;
  return group;
}

/** A flame drawn by a shader on planes that turn to the camera: tongues that tear off, a white-hot root, a blue foot. */
export function makeFlame(THREE, k) {
  const uniforms = {uT: {value: 0}};
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute float aSeed; varying vec2 vUv; varying float vS; void main(){ vUv = uv; vS = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE}
      varying vec2 vUv; varying float vS; uniform float uT;
      void main(){
        float y = vUv.y, x = (vUv.x - .5) * 2.; float t = uT * 1.55 + vS * 9.;
        x += (fbm(vec2(vS * 5. + y * 1.6, y * 2.2 - t * 1.1)) - .5) * 1.5 * y;
        float n = fbm(vec2(x * 2.6 + vS * 13., y * 2.5 - t * 1.9)), fine = fbm(vec2(x * 7., y * 5.5 - t * 3.4) + vS);
        float w = .56 * pow(max(1. - y, 0.), .62) * smoothstep(-.06, .2, y) + .04;
        float body = 1. - abs(x) / w; float f = body - (n * 1.25 + fine * .5) * (.32 + 1.5 * y) + .42;
        float a = smoothstep(.0, .5, f) * smoothstep(1., .72, y) * smoothstep(0., .05, y);
        float hot = smoothstep(.3, 1.25, f + (fine - .5) * .55) * (1. - .8 * y);
        vec3 c = mix(vec3(.62, .05, .01), vec3(1., .22, .02), smoothstep(0., .45, f)); c = mix(c, vec3(1., .56, .12), hot); c = mix(c, vec3(1., .96, .78), smoothstep(.7, 1.1, hot));
        c += vec3(.05, .13, .5) * smoothstep(.16, .0, y) * smoothstep(.1, .5, body);
        gl_FragColor = vec4(c * a * (.5 + .16 * n), a);
      }`});
  const group = new THREE.Group();
  [[0, 0, 15, 30, 0], [-2.6, 1.6, 11, 22, .37], [2.8, -1.4, 11, 24, .71]].forEach(([x, z, w, h, s]) => {
    const g = new THREE.PlaneGeometry(w * k, h * k); g.translate(0, h * k / 2, 0);
    g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(4).fill(s), 1));
    const m = new THREE.Mesh(g, material); m.position.set(x * k, 0, z * k); m.renderOrder = 3; group.add(m);
  });
  return {group, at: (t, camera) => { uniforms.uT.value = t; for (const m of group.children) m.rotation.y = Math.atan2(camera.position.x - group.position.x, camera.position.z - group.position.z); }};
}

/** The circle of the magic preset: a rune ring burning on the ground and ribbons of light winding up into a crown. */
export function makeRunes(THREE, k) {
  const ringU = {uT: {value: 0}}, ribbonU = {uT: {value: 0}};
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(30 * k, 30 * k), new THREE.ShaderMaterial({uniforms: ringU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE}
      varying vec2 vUv; uniform float uT;
      float line(float d, float w){ return smoothstep(w, 0., abs(d)) + .35 * smoothstep(w * 6., 0., abs(d)); }
      float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
      void main(){
        vec2 p = (vUv - .5) * 2.; float r = length(p), a = atan(p.y, p.x) + uT * .22, v = 0.;
        v += line(r - .86, .009) + line(r - .68, .007) + .7 * line(r - .3, .006);
        float n = 18., c = floor(a / 6.28318 * n), u = (fract(a / 6.28318 * n) - .5) * 1.5; vec2 q = vec2(u * .32, (r - .77) * 2.1);
        float h = h21(vec2(c, 4.)), g = min(seg(q, vec2(0,-.13), vec2(0,.13)), min(seg(q, vec2(0,.13), vec2(.1 * sign(h - .5), .05 - .1 * h)), seg(q, vec2(0,-.02), vec2(-.1 * sign(h - .3), .08 * h))));
        v += line(g, .018) * smoothstep(.1, .0, abs(r - .77) - .06) * (.55 + .45 * sin(uT * 3. + c * 1.7));
        float b = -a * 1.7; for (int i = 0; i < 6; i++) { float k0 = float(i) * 1.0472 + b, k1 = k0 + 2.0944; v += .5 * line(seg(p, .68 * vec2(cos(k0), sin(k0)), .68 * vec2(cos(k1), sin(k1))), .006); }
        vec3 col = mix(vec3(.45, .3, 1.), vec3(.3, .85, 1.), .5 + .5 * sin(a * 2. + uT)); gl_FragColor = vec4(col * v + col * .12 * smoothstep(1., .1, r), 1.);
      }`}));
  ring.rotation.x = -Math.PI / 2;
  const group = new THREE.Group(); group.add(ring);
  const material = new THREE.ShaderMaterial({uniforms: ribbonU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; attribute float aSeed; varying float vS; void main(){ vUv = uv; vS = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; varying float vS; uniform float uT;
      void main(){ float head = fract(uT * .42 + vS), d = head - vUv.x; d += d < 0. ? 1. : 0.; float tail = exp(-d * 4.5) * smoothstep(0., .015, d), edge = 1. - abs(vUv.y - .5) * 2.;
        vec3 c = mix(vec3(.5, .35, 1.), vec3(.35, .9, 1.), vS); c = mix(c, vec3(1.), .75 * exp(-d * 30.));
        gl_FragColor = vec4(c * tail * pow(edge, 1.4) * 1.5 * smoothstep(0., .06, vUv.x) * smoothstep(1., .8, vUv.x), 1.); }`});
  for (let i = 0; i < 5; i++) {
    const n = 220, pos = [], uv = [], seed = [], idx = [], s = i / 5;
    for (let j = 0; j <= n; j++) { const u = j / n, a = s * Math.PI * 2 + u * Math.PI * 3.2, r = 12.5 * (1 - .62 * u ** 1.4) + 1.2 * Math.sin(u * 9 + i), y = u * 33, w = .22 + .36 * Math.sin(Math.PI * u);
      for (const e of [-1, 1]) { pos.push(Math.cos(a) * r * k, (y + e * w) * k, Math.sin(a) * r * k); uv.push(u, e * .5 + .5); seed.push(s); } if (j < n) idx.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1)); g.setIndex(idx);
    group.add(new THREE.Mesh(g, material));
  }
  return {group, at: (t) => { ringU.uT.value = t; ribbonU.uT.value = t + 2; }};
}

/** Bloom over the finished picture. */
export function makeBloom(THREE, renderer, camera, width, height, [strength, radius, threshold]) {
  const target = new THREE.WebGLRenderTarget(width, height, {type: THREE.HalfFloatType, samples: 4});
  const composer = new EffectComposer(renderer, target), pass = new RenderPass(new THREE.Scene(), camera);
  composer.addPass(pass); composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), strength, radius, threshold)); composer.addPass(new OutputPass());
  return (scene) => { pass.scene = scene; composer.render(0); };
}
