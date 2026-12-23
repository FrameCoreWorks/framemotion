// Lyric-sync engine: the film look. The 2D layers (page and glow) are joined in linear light, then bloom with a
// red-orange halation around the highlights, chromatic aberration, a tone shoulder, vignette and two-scale film
// grain, each with its own switch.
//
// Adapted from mexicat/pdoom-video at fa164b74fd0b26a99375715b619c55b4a0fb3d05, app/src/engine/post.ts,
// app/src/engine/gl.ts (FSPass, makeRT) and app/src/engine/glsl/common.ts (the helpers used here)
// (MIT License, Copyright (c) 2026 Giacomo Magnanini; full text in ../LICENSE).
// Changed for FrameMotion: TypeScript to JavaScript; any frame size instead of a fixed 1920x1080 (the bloom
// pyramid follows the frame); the output scale, HUD, invert, shake, zoom and flash inputs are left out; a join
// pass for two Canvas2D layers replaces the scene compositor, over a stage of light of our own; grain is seeded by the frame number, so a frame
// repeats exactly; colours come from the page's theme.
import * as THREE from 'three';
import {hexToLinear} from './util.mjs';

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

/**
 * The stage: what is behind the words. FrameCore Works' own code. In the dark, haze lit by one lamp in the accent
 * colour and a cooler fill, with dust at three depths; on paper, fibres and daylight across the sheet. A picture
 * (a cover, a still) goes soft, slowly closer and darker, so the words stay readable on it.
 */
const STAGE = /* glsl */ `
uniform vec3 ground, tint; uniform vec2 lamp, size, pictureSize; uniform float beatHit, time, stageOn, paper, pictureDim;
uniform sampler2D picture;
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return s;
}
float dust(vec2 p, float scale, float drift, float r) {
  p = p * scale + vec2(drift * 0.35, -drift);
  vec2 cell = floor(p), f = fract(p);
  float h = hash12(cell);
  vec2 at = 0.25 + 0.5 * vec2(hash12(cell + 11.7), hash12(cell + 31.1));
  float twinkle = 0.55 + 0.45 * sin(time * (0.7 + h) + h * 40.0);
  return step(0.8, h) * smoothstep(r, 0.0, length(f - at)) * twinkle;
}
vec3 stage(vec2 uv) {
  float least = min(size.x, size.y);
  vec2 p = uv * size / least, l = lamp * size / least;
  vec3 col = ground;
  if (stageOn < 0.5) return col;
  if (pictureSize.x > 0.5) {
    float own = pictureSize.x / pictureSize.y, frame = size.x / size.y;
    vec2 fit = own > frame ? vec2(frame / own, 1.0) : vec2(1.0, own / frame);
    vec2 q = (uv - 0.5) * fit * (0.94 - 0.05 * sin(time * 0.05)) + 0.5 + vec2(sin(time * 0.11), cos(time * 0.09)) * 0.008;
    vec3 sum = vec3(0.0); float w = 0.0;
    for (int i = 0; i < 24; i++) { // a soft lens: 24 points on a golden spiral
      float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 24.0) * 0.012;
      sum += texture(picture, q + vec2(cos(a), sin(a)) * r * fit / vec2(frame, 1.0)).rgb; w += 1.0;
    }
    vec3 pic = sum / w;
    col = paper > 0.5 ? mix(ground, pic, 0.22) : mix(ground, pic, pictureDim) * (0.75 + 0.35 * smoothstep(1.3, 0.1, length(p - l)));
  }
  if (paper > 0.5) {
    float fibre = cloud(p * vec2(90.0, 14.0)) * 0.6 + cloud(p.yx * vec2(120.0, 18.0) + 9.0) * 0.4;
    float day = smoothstep(1.7, 0.0, length(p - l));
    return col * (0.93 + 0.05 * fibre + 0.06 * day) + tint * 0.012 * day;
  }
  vec2 warp = vec2(cloud(p * 1.3 + time * 0.03), cloud(p * 1.3 + 40.0 - time * 0.025));
  float haze = cloud(p * 1.7 + warp * 1.6 + vec2(time * 0.04, 0.0));
  haze = smoothstep(0.25, 0.85, haze);
  float d = length((p - l) * vec2(1.0, 0.85));
  float key = exp(-d * d * 2.6) * (0.85 + 0.5 * beatHit);
  float rim = exp(-pow(length(p - (size / least - l)), 2.0) * 2.0);
  // the fill is the lamp's opposite temperature: steel blue against a warm accent, ember against a cold one
  float warm = smoothstep(-0.15, 0.15, tint.r - tint.b);
  vec3 cool = mix(vec3(1.0, 0.32, 0.12), vec3(0.10, 0.26, 0.80), warm);
  float has = pictureSize.x > 0.5 ? 0.45 : 1.0;
  col += tint * key * (0.018 + 0.085 * haze) * has;
  col += cool * rim * (0.010 + 0.075 * haze) * has;
  float motes = dust(p, 9.0, time * 0.10, 0.09) * 0.5 + dust(p + 3.7, 17.0, time * 0.16, 0.08) * 0.35 + dust(p + 8.1, 5.0, time * 0.06, 0.16) * 0.22;
  col += (tint * 0.6 + 0.25) * motes * (0.03 + key * 0.34);
  return col;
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
      ${STAGE}
      void main() {
        vec4 p = texture(page, vUv);
        vec4 g = texture(glow, vUv);
        fragColor = vec4(mix(stage(vUv), p.rgb, p.a) + g.rgb * g.a * gain, 1.0);
      }`, {page: {value: null}, glow: {value: null}, gain: {value: 2}, ground: {value: new THREE.Vector3()}, tint: {value: new THREE.Vector3()},
      lamp: {value: new THREE.Vector2(0.5, 0.5)}, beatHit: {value: 0}, time: {value: 0}, stageOn: {value: 1}, paper: {value: 0},
      size: {value: new THREE.Vector2(width, height)}, picture: {value: null}, pictureSize: {value: new THREE.Vector2(0, 0)}, pictureDim: {value: 0.17}});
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
  render(pageTex, glowTex, p, frameNumber, on = true, scene = null, picture = null) {
    const r = this.renderer;
    if (scene) {
      const u = this.join.u;
      u.ground.value.set(...hexToLinear(scene.ground)); u.tint.value.set(...hexToLinear(scene.accent));
      // the page's y runs down, the texture's runs up
      u.lamp.value.set(scene.lamp[0], 1 - scene.lamp[1]);
      u.beatHit.value = scene.beat; u.time.value = scene.time; u.stageOn.value = scene.on ? 1 : 0; u.paper.value = scene.paper ? 1 : 0;
      if (picture) { u.picture.value = picture; u.pictureSize.value.set(picture.image.width, picture.image.height); u.pictureDim.value = p.pictureDim ?? 0.17; }
    }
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
