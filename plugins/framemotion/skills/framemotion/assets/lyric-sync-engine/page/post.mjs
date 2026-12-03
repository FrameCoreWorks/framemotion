// Lyric-sync engine: the film look. The 2D layers (page and glow) are joined in linear light, then bloom with a
// red-orange halation around the highlights, chromatic aberration, a tone shoulder, vignette and two-scale film
// grain, each with its own switch.
//
// Adapted from mexicat/pdoom-video at fa164b74fd0b26a99375715b619c55b4a0fb3d05, app/src/engine/post.ts,
// app/src/engine/gl.ts (FSPass, makeRT) and app/src/engine/glsl/common.ts (the helpers used here)
// (MIT License, Copyright (c) 2026 Giacomo Magnanini; full text in ../LICENSE).
// Changed for FrameMotion: TypeScript to JavaScript; any frame size instead of a fixed 1920x1080 (the bloom
// pyramid follows the frame); the output scale, HUD, invert, shake, zoom and flash inputs are left out; a join
// pass for two Canvas2D layers replaces the scene compositor; grain is seeded by the frame number, so a frame
// repeats exactly; colours come from the page's theme.
import * as THREE from 'three';

const COMMON = /* glsl */ `
float sat(float x) { return clamp(x, 0.0, 1.0); }
vec3 sat(vec3 x) { return clamp(x, 0.0, 1.0); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 toSRGB(vec3 c) { return mix(12.92 * c, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
`;

const SHOULDER = /* glsl */ `
vec3 shoulder(vec3 x) {
  const float k = 0.72;
  vec3 y = mix(x, k + (1.0 - k) * (1.0 - exp(-(x - k) / (1.0 - k))), step(k, x));
  float over = max(max(x.r, x.g), x.b);
  return mix(y, vec3(1.0), smoothstep(2.0, 12.0, over) * 0.85);
}`;

let geometry = null;
function fullscreen() {
  if (!geometry) {
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  }
  return geometry;
}

/** A fullscreen GLSL ES 3.0 pass: `frag` declares its uniforms and a main() that writes fragColor; vUv is 0..1. */
class FSPass {
  constructor(frag, uniforms = {}) {
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: 'precision highp float;\nin vec3 position;\nout vec2 vUv;\nvoid main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `precision highp float;\nin vec2 vUv;\nout vec4 fragColor;\n${COMMON}\n${frag}`,
      uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
    const mesh = new THREE.Mesh(fullscreen(), this.mat);
    mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(mesh);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  get u() { return this.mat.uniforms; }
  render(renderer, target) {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.cam);
  }
}

const makeRT = (w, h) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), {
  type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
});

export const DEFAULT_POST = {
  exposure: 1, bloom: 0.55, bloomThreshold: 0.85, bloomKnee: 0.5, bloomRadius: 0.75,
  halation: 0.25, ca: 1.2, grain: 0.055, vignette: 0.35, glow: 2.4,
};
/** On a light page highlights do not glow and the grain is finer: a printed, not projected, look. */
export const PAPER_POST = {...DEFAULT_POST, bloom: 0.25, bloomThreshold: 1.1, halation: 0, ca: 0.6, grain: 0.04, vignette: 0.18, glow: 1.3};

const MIPS = 6;

export class FilmLook {
  /** `width` x `height` is the frame; the bloom pyramid starts at half of it. */
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.width = width; this.height = height;
    this.frame = makeRT(width, height);
    this.mips = []; this.ups = [];
    let w = width >> 1, h = height >> 1;
    for (let i = 0; i < MIPS; i++) {
      this.mips.push(makeRT(w, h)); this.ups.push(makeRT(w, h));
      w >>= 1; h >>= 1;
    }
    // the page (opaque, background included) plus the glow layer pushed above 1.0 so it blooms
    this.join = new FSPass(/* glsl */ `
      uniform sampler2D page; uniform sampler2D glow; uniform float gain;
      void main() {
        vec3 c = texture(page, vUv).rgb;
        vec4 g = texture(glow, vUv);
        fragColor = vec4(c + g.rgb * g.a * gain, 1.0);
      }`, {page: {value: null}, glow: {value: null}, gain: {value: 2}});
    this.prefilter = new FSPass(/* glsl */ `
      uniform sampler2D src; uniform vec2 texel; uniform float threshold, knee;
      void main() {
        vec3 c = texture(src, vUv + texel * vec2(-1, -1)).rgb + texture(src, vUv + texel * vec2(1, -1)).rgb
          + texture(src, vUv + texel * vec2(-1, 1)).rgb + texture(src, vUv + texel * vec2(1, 1)).rgb;
        c = min(c * 0.25, vec3(40.0));
        float l = max(c.r, max(c.g, c.b));
        float rq = clamp(l - threshold + knee, 0.0, 2.0 * knee);
        rq = rq * rq / (4.0 * knee + 1e-5);
        float w = max(rq, l - threshold) / max(l, 1e-5);
        fragColor = vec4(c * w, 1.0);
      }`, {src: {value: null}, texel: {value: new THREE.Vector2()}, threshold: {value: 1}, knee: {value: 0.5}});
    this.down = new FSPass(/* glsl */ `
      uniform sampler2D src; uniform vec2 texel;
      void main() {
        vec3 a = texture(src, vUv + texel * vec2(-2, -2)).rgb, b = texture(src, vUv + texel * vec2(0, -2)).rgb, c = texture(src, vUv + texel * vec2(2, -2)).rgb;
        vec3 d = texture(src, vUv + texel * vec2(-1, -1)).rgb, e = texture(src, vUv + texel * vec2(1, -1)).rgb;
        vec3 f = texture(src, vUv + texel * vec2(-2, 0)).rgb, g = texture(src, vUv).rgb, h = texture(src, vUv + texel * vec2(2, 0)).rgb;
        vec3 i = texture(src, vUv + texel * vec2(-1, 1)).rgb, j = texture(src, vUv + texel * vec2(1, 1)).rgb;
        vec3 k = texture(src, vUv + texel * vec2(-2, 2)).rgb, l = texture(src, vUv + texel * vec2(0, 2)).rgb, m = texture(src, vUv + texel * vec2(2, 2)).rgb;
        vec3 o = (d + e + i + j) * 0.125 + (a + b + g + f) * 0.03125 + (b + c + h + g) * 0.03125 + (f + g + l + k) * 0.03125 + (g + h + m + l) * 0.03125;
        fragColor = vec4(o, 1.0);
      }`, {src: {value: null}, texel: {value: new THREE.Vector2()}});
    this.up = new FSPass(/* glsl */ `
      uniform sampler2D src; uniform sampler2D prev; uniform vec2 texel; uniform float radius;
      void main() {
        vec2 o = texel * radius;
        vec3 s = texture(src, vUv - o).rgb + 2.0 * texture(src, vUv + vec2(0, -o.y)).rgb + texture(src, vUv + vec2(o.x, -o.y)).rgb
          + 2.0 * texture(src, vUv + vec2(-o.x, 0)).rgb + 4.0 * texture(src, vUv).rgb + 2.0 * texture(src, vUv + vec2(o.x, 0)).rgb
          + texture(src, vUv + vec2(-o.x, o.y)).rgb + 2.0 * texture(src, vUv + vec2(0, o.y)).rgb + texture(src, vUv + o).rgb;
        fragColor = vec4(texture(prev, vUv).rgb + s / 16.0, 1.0);
      }`, {src: {value: null}, prev: {value: null}, texel: {value: new THREE.Vector2()}, radius: {value: 1}});
    this.final = new FSPass(/* glsl */ `
      uniform sampler2D src; uniform sampler2D bloomTex; uniform sampler2D haloTex;
      uniform float exposure, bloom, halation, ca, grain, vignette, seed;
      uniform vec2 res;
      ${SHOULDER}
      void main() {
        vec2 uv = vUv;
        vec2 dc = uv - 0.5;
        vec2 asp = vec2(res.x / min(res.x, res.y), res.y / min(res.x, res.y));
        float r2 = dot(dc * asp, dc * asp);
        vec2 off = dc * r2 * ca / max(res.x, res.y) * 4.0;
        vec3 col;
        col.r = texture(src, uv + off).r;
        col.g = texture(src, uv).g;
        col.b = texture(src, uv - off).b;
        col += texture(bloomTex, uv).rgb * bloom;
        col += vec3(1.0, 0.18, 0.04) * luma(texture(haloTex, uv).rgb) * halation;
        col *= exposure;
        col = shoulder(col);
        float v = smoothstep(0.95, 0.25, length(dc * vec2(1.0, 0.8)));
        col *= mix(1.0, v, vignette);
        vec3 s = toSRGB(sat(col));
        float g1 = hash12(gl_FragCoord.xy + fract(seed * 13.37) * 1000.0) - 0.5;
        float g2 = hash12(floor(gl_FragCoord.xy / 2.0) + fract(seed * 7.13) * 1000.0) - 0.5;
        float lm = luma(s);
        s += (g1 * 0.6 + g2 * 0.4) * grain * (0.55 + 1.2 * lm * (1.0 - lm));
        s += (hash12(gl_FragCoord.xy * 1.37 + seed) - 0.5) / 255.0;
        fragColor = vec4(sat(s), 1.0);
      }`, {
      src: {value: null}, bloomTex: {value: null}, haloTex: {value: null},
      exposure: {value: 1}, bloom: {value: 0.5}, halation: {value: 0.2}, ca: {value: 1}, grain: {value: 0.05},
      vignette: {value: 0.3}, seed: {value: 0}, res: {value: new THREE.Vector2(width, height)},
    });
  }

  /**
   * Join the two layer textures and draw the finished frame to the canvas. `on` is false for the post layer's
   * check: the joined frame is then shown with only the tone shoulder and sRGB encoding.
   */
  render(pageTex, glowTex, p, frameNumber, on = true) {
    const r = this.renderer;
    this.join.u.page.value = pageTex;
    this.join.u.glow.value = glowTex;
    this.join.u.gain.value = p.glow;
    this.join.render(r, this.frame);
    const src = this.frame.texture;
    if (on) {
      this.prefilter.u.src.value = src;
      this.prefilter.u.texel.value.set(1 / this.width, 1 / this.height);
      this.prefilter.u.threshold.value = p.bloomThreshold;
      this.prefilter.u.knee.value = p.bloomKnee;
      this.prefilter.render(r, this.mips[0]);
      for (let i = 1; i < MIPS; i++) {
        const s = this.mips[i - 1];
        this.down.u.src.value = s.texture;
        this.down.u.texel.value.set(1 / s.width, 1 / s.height);
        this.down.render(r, this.mips[i]);
      }
      let prevTex = this.mips[MIPS - 1].texture;
      for (let i = MIPS - 2; i >= 0; i--) {
        const small = i === MIPS - 2 ? this.mips[MIPS - 1] : this.ups[i + 1];
        this.up.u.src.value = prevTex;
        this.up.u.prev.value = this.mips[i].texture;
        this.up.u.texel.value.set(1 / small.width, 1 / small.height);
        this.up.u.radius.value = 0.5 + p.bloomRadius;
        this.up.render(r, this.ups[i]);
        prevTex = this.ups[i].texture;
      }
    }
    const f = this.final.u;
    f.src.value = src;
    f.bloomTex.value = this.ups[0].texture;
    f.haloTex.value = this.ups[Math.min(3, MIPS - 2)].texture;
    f.exposure.value = p.exposure;
    f.bloom.value = on ? p.bloom / 3 : 0;
    f.halation.value = on ? p.halation : 0;
    f.ca.value = on ? p.ca : 0;
    f.grain.value = on ? p.grain : 0;
    f.vignette.value = on ? p.vignette : 0;
    f.seed.value = (frameNumber % 997) + 0.5;
    this.final.render(r, null);
  }
}
