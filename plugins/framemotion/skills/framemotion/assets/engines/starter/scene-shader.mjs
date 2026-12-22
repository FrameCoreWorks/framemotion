// A picture worked out per pixel in a shader: lamps over dark water, their light broken up by the waves.
// Four passes: the scene in linear light, its glow (two), and the finished picture.
// Original FrameCore Works starter (Apache-2.0). Replace the picture in SCENE; keep the shape: settings in, layers, seek(t).
import {createRng, defineEngine} from '../kit/engine-kit.mjs';
import {createPasses} from '../kit/passes.mjs';
import {ease, fitText, safeBox, smoothstep, track} from '../kit/craft.mjs';

const FONT = (px) => `700 ${px}px "Inter Variable"`;
const LAMPS = 16;

const COMMON = `#version 300 es
precision highp float;
out vec4 colour;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

/* Pass 1: the scene, in linear light and brighter than white where it is. No tone curve, no grain here. */
const SCENE = COMMON + `
uniform vec2 uSize; uniform float uTime, uShutter, uDolly, uFog, uWaves;
uniform int uSamples;
uniform vec4 uLamp[${LAMPS}];      // x, height, z, brightness (0 = not lit yet)
uniform vec3 uTint[${LAMPS}];

float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }

/* The slope of the water: long swell, chop and ripples, each a plain function of place and time. */
vec2 slope(vec2 p, float t) {
  vec2 s = vec2(0.0); float a = 0.035, f = 1.1, turn = 0.3;
  for (int i = 0; i < 7; i++) {
    vec2 d = vec2(sin(turn), cos(turn)); float w = dot(p, d) * f + t * sqrt(9.8 * f) * 0.42 + float(i) * 1.7;
    s += d * a * cos(w + 0.8 * sin(dot(p, vec2(d.y, -d.x)) * f * 0.6)); a *= 0.86; f *= 1.72; turn += 2.4;
  }
  return s * uWaves;
}

/* Light the ray gathers before it ends (far): a small hot core and a halo in the fog around each lamp it passes. */
vec3 lamps(vec3 o, vec3 d, float halo, float far) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLamp[i].xyz - o; float along = dot(to, d);
    if (along <= 0.0 || uLamp[i].w <= 0.0) continue;
    bool past = along > far; along = min(along, far); vec3 off = to - d * along; float r2 = dot(off, off), fade = exp(-along * 0.018 * uFog);
    sum += uTint[i] * uLamp[i].w * fade * ((past ? 0.0 : 9.0 * smoothstep(0.02, 0.004, r2)) + halo * uFog * 0.035 / (r2 + 0.05));
  }
  return sum;
}
vec3 sky(vec3 d) { float h = max(d.y, 0.0); return mix(vec3(0.030, 0.042, 0.062), vec3(0.004, 0.007, 0.016), smoothstep(0.0, 0.5, h)); }

vec3 look(vec3 o, vec3 d, float t) {
  if (d.y > -0.002) return sky(d) + lamps(o, d, 1.0, 1e4);
  float dist = o.y / -d.y; vec3 hit = o + d * dist;
  vec2 s = slope(hit.xz, t) / (1.0 + dist * 0.012);                 // far waves are smaller than a pixel: calm them, or they sparkle
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y)), r = reflect(d, n); r.y = abs(r.y);
  float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(-d, n), 0.0), 5.0);   // water: 2 % head on, a mirror at the horizon
  vec3 water = vec3(0.002, 0.006, 0.010) + fresnel * (sky(r) + lamps(hit, r, 0.6, 1e4));
  return mix(sky(vec3(d.x, 0.0, d.z)), water, exp(-dist * 0.012 * uFog)) + lamps(o, d, 1.0, dist);
}

void main() {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < uSamples; i++) {                               // many slightly different rays: smooth edges, soft water, real shutter
    float k = (float(i) + 0.5) / float(uSamples);
    vec2 jitter = fract(vec2(0.7548777, 0.5698403) * float(i + 1) + vec2(hash(gl_FragCoord.xy), hash(gl_FragCoord.yx + 7.0)));
    vec2 p = (gl_FragCoord.xy + jitter - 0.5 * uSize) / min(uSize.x, uSize.y);
    vec3 d = normalize(vec3(p.x, p.y - 0.06, -1.25));
    sum += min(look(vec3(0.0, 1.5, uDolly), d, uTime + (k - 0.5) * uShutter), vec3(12.0));   // cap one ray, or a hot one leaves a speck
  }
  colour = vec4(sum / float(uSamples), 1.0);
}`;

/* Pass 2 and 3: the light the lens spreads, blurred along one direction, then along the other, at a quarter of the size. */
const GLOW = COMMON + `
uniform sampler2D uFrom; uniform vec2 uStep, uSize;
void main() {
  vec2 at = gl_FragCoord.xy / uSize; vec3 sum = vec3(0.0); float total = 0.0;
  for (int i = -14; i <= 14; i++) { float w = exp(-float(i * i) / 70.0); sum += w * texture(uFrom, at + float(i) * uStep).rgb; total += w; }
  colour = vec4(sum / total, 1.0);
}`;

/* Pass 4: the finished picture: glow, corners, tone curve, grain. */
const GRADE = COMMON + `
uniform sampler2D uScene, uGlow; uniform vec2 uSize; uniform float uSeed, uLook;
void main() {
  vec2 at = gl_FragCoord.xy / uSize, q = at - 0.5;
  vec3 c = texture(uScene, at).rgb;
  if (uLook > 0.5) c = mix(c, texture(uGlow, at).rgb, 0.14) * (1.25 - 0.69 * dot(q, q));
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);         // Narkowicz's ACES fit: bright lamps roll off to white
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  c += (hash(gl_FragCoord.xy + uSeed * 17.0) - 0.5) * (uLook > 0.5 ? 0.022 : 0.004);   // grain, also against banding in the dark
  colour = vec4(c, 1.0);
}`;

export async function createScene({canvas, width = 1080, height = 1920, fps = 30, duration = 5, seed = 1, title = 'The harbour wakes',
  warm = '#ffb066', cool = '#7fb4ff', fog = 1, waves = 1, hits = [], samples = 12, layers_off = []}) {
  const on = (layer) => !layers_off.includes(layer);
  canvas.width = width; canvas.height = height;
  const out = canvas.getContext('2d');
  await document.fonts.load(FONT(100), title);
  const view = document.createElement('canvas'); view.width = width; view.height = height;
  const gl = view.getContext('webgl2', {preserveDrawingBuffer: true, antialias: false});
  if (!gl) throw new Error('This scene needs WebGL 2.');
  const passes = createPasses(gl), draw = {scene: passes.program(SCENE), glow: passes.program(GLOW), grade: passes.program(GRADE)};
  const small = [Math.ceil(width / 4), Math.ceil(height / 4)];
  const scene = passes.target(width, height), wide = passes.target(...small), glow = passes.target(...small);

  const rng = createRng(seed), linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  const first = 0.4, gap = 0.13;
  const row = Array.from({length: LAMPS}, (_, i) => {
    const z = -9 - 46 * ((i + rng.next() * 0.7) / LAMPS), side = i % 2 ? 1 : -1;
    return {x: side * (1.2 + rng.range(0.1, 0.34) * -z), y: rng.range(1.7, 3.1), z, tint: linear(rng.next() < 0.72 ? warm : cool), power: rng.range(0.7, 1.3), on: hits[i] ?? first + i * gap, flicker: rng.range(0, 9)};
  });
  const dolly = track([[0, 1.6], [duration, 0, ease.inOutSine]]);
  const box = safeBox(width, height), fit = fitText(out, title, {font: FONT, width: box.width, max: 118 * Math.min(width, height) / 1080, maxLines: 2});
  const titleAt = duration * 0.45;
  const tints = {array: row.flatMap((l) => l.tint), size: 3};

  return defineEngine({
    id: 'starter-shader', width, height, fps, duration,
    checks: {brokenPixels: () => passes.broken(scene)},      // NaN or infinity in the last frame drawn: must be 0
    events: [...row.slice(0, 6).map((l) => ({t: l.on, sound: 'tick', label: 'a lamp lights'})), {t: titleAt + 0.3, sound: 'shimmer', label: 'title'}],
    seek(t) {
      // A lamp catches in three jumps, then burns with a slight breath.
      const lit = (l) => { const s = t - l.on; return s < 0 ? 0 : s < 0.05 ? 0.7 : s < 0.1 ? 0.15 : l.power * (0.94 + 0.06 * Math.sin(s * 5 + l.flicker)); };
      const moving = on('motion');
      passes.draw(draw.scene, scene, {
        uSize: [width, height], uSamples: samples, uTime: moving ? t : 0, uShutter: moving ? 0.5 / fps : 0, uDolly: moving ? dolly(t) : 0,
        uFog: on('fog') ? fog : 0, uWaves: waves, uTint: tints,
        uLamp: {array: row.flatMap((l) => [l.x, l.y, l.z, on('light') ? lit(l) : 0]), size: 4},
      });
      passes.draw(draw.glow, wide, {uFrom: scene, uStep: [1.6 / small[0], 0], uSize: small});
      passes.draw(draw.glow, glow, {uFrom: wide, uStep: [0, 1.6 / small[1]], uSize: small});
      passes.draw(draw.grade, null, {uScene: scene, uGlow: glow, uSize: [width, height], uSeed: Math.round(t * fps) % 1024, uLook: on('look') ? 1 : 0});
      out.drawImage(view, 0, 0);
      if (!on('type')) return;
      out.font = FONT(fit.size); out.fillStyle = '#f3ede2'; out.textBaseline = 'alphabetic';
      fit.lines.forEach((line, i) => {
        const k = smoothstep(titleAt + i * 0.15, titleAt + i * 0.15 + 0.9, t);
        out.globalAlpha = k; out.fillText(line, box.x, box.y + (i + 0.85) * fit.lineHeight + (1 - ease.outCubic(k)) * 24 * width / 1080);
      });
      out.globalAlpha = 1;
    },
  });
}
