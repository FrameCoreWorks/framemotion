// The page side of finish.mjs: layers, seams, the film's palette and one lens, as shader passes on float targets.
// Original FrameCore Works code (Apache-2.0). A picture depends on what draw() is given, never on an earlier one.
import {createPasses} from './passes.mjs';
import {track, okLab, okHex} from './craft.mjs';

const HEAD = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 size; uniform float seed;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s / 0.97; }
vec3 toLin(vec3 c) { return mix(c / 12.92, pow(max((c + 0.055) / 1.055, 0.0), vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 toLab(vec3 c) {
  vec3 l = vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)), dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  l = pow(max(l, 0.0), vec3(1.0 / 3.0));
  return vec3(dot(l, vec3(0.2104542553, 0.793617785, -0.0040720468)), dot(l, vec3(1.9779984951, -2.428592205, 0.4505937099)), dot(l, vec3(0.0259040371, 0.7827717662, -0.808675766))); }
vec3 fromLab(vec3 c) {
  vec3 l = vec3(c.x + 0.3963377774 * c.y + 0.2158037573 * c.z, c.x - 0.1055613458 * c.y - 0.0638541728 * c.z, c.x - 0.0894841775 * c.y - 1.291485548 * c.z);
  l = l * l * l;
  return vec3(dot(l, vec3(4.0767416621, -3.3077115913, 0.2309699292)), dot(l, vec3(-1.2684380046, 2.6097574011, -0.3413193965)), dot(l, vec3(-0.0041960863, -0.7034186147, 1.707614701))); }
`;

// One layer over what is already there. Pictures are kept as sRGB values here, as layout programs blend them.
const LAYER = `${HEAD}
uniform sampler2D under, pic; uniform vec4 box; uniform vec2 picSize; uniform float opacity; uniform int blend, contain, keyed; uniform vec3 key; uniform vec3 pad; uniform int base;
void main() {
  vec2 uv = gl_FragCoord.xy / size; uv.y = 1.0 - uv.y;
  vec4 below = base == 1 ? vec4(pad, 1.0) : texelFetch(under, ivec2(gl_FragCoord.xy), 0);
  vec2 b = (uv - box.xy) / box.zw, frame = box.zw * size;
  float scale = contain == 1 ? min(frame.x / picSize.x, frame.y / picSize.y) : max(frame.x / picSize.x, frame.y / picSize.y);
  vec2 q = (b - 0.5) * frame / (picSize * scale) + 0.5;
  if (any(lessThan(b, vec2(0))) || any(greaterThan(b, vec2(1))) || any(lessThan(q, vec2(0))) || any(greaterThan(q, vec2(1)))) { o = below; return; }
  vec4 c = texture(pic, q);
  if (c.a > 0.0) c.rgb /= c.a;                        // pictures arrive premultiplied
  if (keyed == 1) {                                   // the layer's own ground turns clear, its soft edges stay soft
    float d = distance(toLab(toLin(c.rgb)), toLab(toLin(key))), a = smoothstep(0.03, 0.22, d);
    c.rgb = a > 0.02 ? clamp((c.rgb - key * (1.0 - a)) / a, 0.0, 1.0) : c.rgb; c.a *= a;
  }
  float a = c.a * opacity; vec3 u = below.rgb;
  vec3 r = blend == 1 ? 1.0 - (1.0 - u) * (1.0 - c.rgb) : blend == 2 ? u * c.rgb : blend == 3 ? min(u + c.rgb, 1.0) : c.rgb;
  o = vec4(mix(u, r, a), 1.0);
}`;

// A scene moved towards the film's palette: its darkest and lightest tones take the tint and depth of the film's dark
// and light colour, and hues that are not the accent's lose strength. Skin, wood and sky keep their own hue.
const GRADE = `${HEAD}
uniform sampler2D pic; uniform vec3 low, high, dark, light, accent; uniform float amount;
void main() {
  vec3 c = toLab(toLin(texelFetch(pic, ivec2(gl_FragCoord.xy), 0).rgb));
  float span = max(high.x - low.x, 0.15), t = clamp((c.x - low.x) / span, 0.0, 1.0);
  float L = mix(c.x, mix(dark.x, light.x, t), amount * 0.6);
  float sh = pow(1.0 - t, 2.0), hi = t * t, C = length(c.yz), C0 = length(accent.yz);
  vec2 tint = (dark.yz - low.yz) * sh + (light.yz - high.yz) * hi;
  float same = C0 > 0.02 && C > 0.01 ? smoothstep(-0.2, 0.9, dot(c.yz, accent.yz) / (C * C0)) : 1.0;
  vec2 ab = c.yz * mix(1.0, mix(0.62, 1.0, same), amount) + tint * amount;
  o = vec4(clamp(toSrgb(fromLab(vec3(L, ab))), 0.0, 1.0), 1.0);
}`;

const SEAM = `${HEAD}
uniform sampler2D A, B; uniform int kind; uniform float k, blurSpan; uniform vec2 dir, at; uniform vec3 from, to, accent, inkc, paperc;
vec2 fold(vec2 u) { u = mod(u, 2.0); return mix(u, 2.0 - u, step(1.0, u)); }         // past an edge the picture is mirrored
vec3 pa(vec2 u) { return toLin(texture(A, vec2(fold(u).x, 1.0 - fold(u).y)).rgb); }
vec3 pb(vec2 u) { return toLin(texture(B, vec2(fold(u).x, 1.0 - fold(u).y)).rgb); }
float io(float x) { x = clamp(x, 0.0, 1.0); return x < 0.5 ? 16.0 * pow(x, 5.0) : 1.0 - pow(2.0 - 2.0 * x, 5.0) / 2.0; }
float cub(float x) { x = clamp(x, 0.0, 1.0); return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(2.0 - 2.0 * x, 3.0) / 2.0; }
const int N = 24;
void main() {
  vec2 u = gl_FragCoord.xy / size; u.y = 1.0 - u.y;
  float asp = size.x / size.y; vec2 sq = vec2(asp, 1.0); vec3 c = vec3(0);
  float j = hash(gl_FragCoord.xy) - 0.5;                 // spreads the samples, so a long smear has no bands
  if (kind == 0) {                                       // whip
    for (int i = 0; i < N; i++) {
      float p = io(k + blurSpan * ((float(i) + 0.5 + j) / float(N) - 0.5)) * 2.0;     // two frames of travel: one of blur, one to land
      vec2 v = u + dir * p; float s = dot(v - 0.5, dir) + 0.5;
      c += s < 1.0 ? pa(v) : pb(v - dir * 2.0);
    } c /= float(N);
  } else if (kind == 1) {                                // zoom
    for (int i = 0; i < N; i++) {
      float q = clamp(k + blurSpan * 1.6 * ((float(i) + 0.5 + j) / float(N) - 0.5), 0.0, 1.0), p = cub(q);
      float za = exp(p * 2.3), zb = exp((p - 1.0) * 1.1);
      c += mix(pa(at + (u - at) / za), pb(0.5 + (u - 0.5) / zb), smoothstep(0.42, 0.58, q));
    } c /= float(N);
  } else if (kind == 2) {                                // iris
    float p = cub(k), far = max(max(length((vec2(0, 0) - at) * sq), length((vec2(1, 0) - at) * sq)), max(length((vec2(0, 1) - at) * sq), length((vec2(1, 1) - at) * sq)));
    float r = p * (far + 0.06), d = length((u - at) * sq), px = 1.5 / size.y, ring = 0.012 * (1.0 - p);
    c = mix(pb(at + (u - at) * (1.0 + 0.10 * (p - 1.0))), pa(u), smoothstep(r - px, r + px, d));
    c = mix(c, toLin(accent), (1.0 - smoothstep(ring - px, ring + px, abs(d - r))) * step(0.001, r) * step(0.0005, ring));
  } else if (kind == 3) {                                // ink
    vec2 q = u * sq; float w = fbm(q * 3.0 + 4.0), n = fbm(q * 6.0 + w * 2.6 + 9.0), fine = fbm(q * 34.0);
    float d = length((u - at) * sq) * 0.75 + (n - 0.5) * 0.9 + (fine - 0.5) * 0.10;
    float t = mix(-0.55, length(sq) * 0.75 + 0.55, cub(k)), wet = smoothstep(0.012, -0.012, d - t);
    float rim = exp(-abs(d - t) * 26.0) * (1.0 - smoothstep(0.85, 1.0, k)) * smoothstep(0.0, 0.1, k);
    c = mix(pa(u), pb(u), wet) * (1.0 - rim * 0.55 * (d < t ? 1.0 : 0.35));
  } else if (kind == 4) {                                // tear
    float p = cub(k), s = dot(u - 0.5, dir) + 0.5, across = dot(u, vec2(-dir.y, dir.x));
    float edge = (fbm(vec2(across * 5.0, 3.0)) - 0.5) * 0.16 + (fbm(vec2(across * 42.0, 8.0)) - 0.5) * 0.030;
    float fibre = 0.010 + 0.016 * fbm(vec2(across * 24.0, 21.0)) + 0.004 * hash(floor(gl_FragCoord.xy / 2.0));
    float line = mix(-0.16, 1.20, p) + edge, d = s - line;            // left of the line: the new picture
    vec2 lift = dir * p * 0.05;
    float shade = 0.45 * exp(-max(-d, 0.0) * 28.0);
    c = d < 0.0 ? pb(u) * (1.0 - shade) : d < fibre ? toLin(paperc) * (0.86 + 0.14 * noise(gl_FragCoord.xy * 0.35)) : pa(u - lift);
  } else {                                               // match: from and to are [x, y, height]
    for (int i = 0; i < N; i++) {
      float q = clamp(k + blurSpan * ((float(i) + 0.5 + j) / float(N) - 0.5), 0.0, 1.0), p = cub(q);
      vec2 centre = mix(from.xy, to.xy, p); float z = exp(mix(log(from.z), log(to.z), p));
      vec2 a = clamp(from.xy + (u - centre) * from.z / z, 0.001, 0.999), b = clamp(to.xy + (u - centre) * to.z / z, 0.001, 0.999);   // past an edge: more ground, never a second subject in a mirror
      c += mix(pa(a), pb(b), smoothstep(0.38, 0.62, q));
    } c /= float(N);
  }
  o = vec4(clamp(toSrgb(c), 0.0, 1.0), 1.0);
}`;

const CARRY = `${HEAD}
uniform sampler2D pic, mark; uniform int shape; uniform vec4 pos[8]; uniform vec4 more[8]; uniform vec3 color; uniform vec2 markSize;
void main() {
  vec2 u = gl_FragCoord.xy / size; u.y = 1.0 - u.y; vec3 base = toLin(texelFetch(pic, ivec2(gl_FragCoord.xy), 0).rgb), sum = vec3(0);
  for (int i = 0; i < 8; i++) {
    vec2 d = (u - pos[i].xy) * vec2(size.x / size.y, 1.0); float t = more[i].x, cs = cos(t), sn = sin(t); d = vec2(cs * d.x + sn * d.y, cs * d.y - sn * d.x);
    vec2 h = vec2(pos[i].w, pos[i].z) * 0.5; float px = 1.0 / size.y, a; vec3 c = toLin(color);
    if (shape == 3) { vec2 q = d / vec2(pos[i].z * markSize.x / markSize.y, pos[i].z) + 0.5; vec4 m = all(greaterThan(q, vec2(0))) && all(lessThan(q, vec2(1))) ? texture(mark, q) : vec4(0); a = m.a; c = a > 0.0 ? toLin(m.rgb / a) : c; }
    else { float r = shape == 2 ? min(h.x, h.y) * 0.25 : min(h.x, h.y); vec2 e = abs(d) - h + r; float s = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r;
      if (shape == 1) s = abs(s + h.y * 0.12) - h.y * 0.12; a = 1.0 - smoothstep(-px, px, s); }
    sum += mix(base, c, a * more[i].y);
  }
  o = vec4(toSrgb(sum / 8.0), 1.0);
}`;

const BRIGHT = `${HEAD}
uniform sampler2D pic;
void main() { vec3 c = toLin(texture(pic, gl_FragCoord.xy / size).rgb); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); o = vec4(c * smoothstep(0.45, 1.0, l), 1.0); }`;
const SOFT = `${HEAD}
uniform sampler2D pic; uniform vec2 dir;
void main() { vec3 s = vec3(0); float w = 0.0; for (int i = -12; i <= 12; i++) { float g = exp(-float(i * i) / 60.0); s += g * texture(pic, (gl_FragCoord.xy + dir * float(i)) / size).rgb; w += g; } o = vec4(s / w, 1.0); }`;
const LENS = `${HEAD}
uniform sampler2D pic, glow; uniform float grain, vignette, halation, paper, dark; uniform vec2 weave; uniform float k;
void main() {
  vec2 u = (gl_FragCoord.xy + weave) / size; vec3 c = toLin(texture(pic, clamp(u, 0.0, 1.0)).rgb);
  // Film glows warm around lights on a dark picture; on a light picture the same glow would only wash it out.
  if (halation > 0.0) c += texture(glow, u).rgb * vec3(1.0, 0.42, 0.24) * halation * 0.55 * dark;
  vec2 v = (u - 0.5) * vec2(size.x / size.y, 1.0) / length(vec2(size.x / size.y, 1.0) * 0.5);
  c *= 1.0 - vignette * 0.75 * smoothstep(0.35, 1.05, length(v));
  vec3 s = toSrgb(c); float l = dot(s, vec3(0.299, 0.587, 0.114)), unit = max(1.0, size.y / 1080.0 * (size.y > size.x ? 0.5625 : 1.0));
  if (paper > 0.0) { float f = fbm(gl_FragCoord.xy / unit * vec2(0.09, 0.11)) * 0.6 + fbm(gl_FragCoord.xy / unit * vec2(0.55, 0.04) + 40.0) * 0.4; s *= 1.0 + (f - 0.5) * 0.30 * paper; }
  // Fresh grain in every frame, strongest in the middle tones, soft at the pixel edge so that it survives H.264.
  if (grain > 0.0) {
    vec2 g = gl_FragCoord.xy / (1.25 * unit);
    float n = noise(g + seed * 91.7) + noise(g * 1.9 + seed * 53.1 + 7.0) - 1.0;
    s += n * grain * 0.13 * (0.35 + 0.65 * (1.0 - pow(abs(2.0 * l - 1.0), 2.0)));
  }
  o = vec4(clamp(s + (hash(gl_FragCoord.xy + seed * 17.0) - 0.5) / 255.0, 0.0, 1.0), 1.0);
}`;

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const KINDS = {whip: 0, zoom: 1, iris: 2, ink: 3, tear: 4, match: 5};
const TOWARD = {left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1]};   // the picture moves left when the view travels right

let gl, passes, canvas, P, T, O;
const open = (src) => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(new Error(`no picture at ${src}`)); i.src = src; });
const pictures = new Map();
async function texture(src) {
  if (pictures.has(src)) return pictures.get(src);
  const img = await open(src), t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  gl.generateMipmap(gl.TEXTURE_2D);
  const out = {texture: t, width: img.width, height: img.height};
  pictures.set(src, out);
  while (pictures.size > 12) { const [old, v] = pictures.entries().next().value; gl.deleteTexture(v.texture); pictures.delete(old); }
  return out;
}

function setup(options) {
  O = options; canvas = document.createElement('canvas'); canvas.width = O.width; canvas.height = O.height;
  gl = canvas.getContext('webgl2', {preserveDrawingBuffer: true, antialias: false, alpha: false});
  passes = createPasses(gl);
  P = Object.fromEntries(Object.entries({LAYER, GRADE, SEAM, CARRY, BRIGHT, SOFT, LENS}).map(([k, v]) => [k, passes.program(v)]));
  const full = () => passes.target(O.width, O.height), w = Math.ceil(O.width / 6), h = Math.ceil(O.height / 6);
  T = {a: full(), g1: passes.target(w, h), g2: passes.target(w, h)};
  if (O.look) {
    const [g, i] = [okLab(O.look.ground), okLab(O.look.ink)];
    O.dark = g[0] < i[0] ? g : i; O.light = g[0] < i[0] ? i : g; O.accent = okLab(O.look.accent); O.onDark = g[0] < 0.5 ? 1 : 0;
  }
}

const size = (t) => [t.width, t.height];
/** The layers of one scene, bottom first, then its grade. Return the picture and the spare target for the next stack or seam. */
async function stack(layers, from, next) {
  for (const [n, l] of layers.entries()) {
    const pic = await texture(l.file);
    passes.draw(P.LAYER, next, {size: size(next), under: from ?? pic, pic, picSize: [pic.width, pic.height], box: l.box ?? [0, 0, 1, 1], opacity: l.opacity ?? 1,
      blend: {int: Math.max(0, ['over', 'screen', 'multiply', 'add'].indexOf(l.blend ?? 'over'))}, contain: {int: l.fit === 'contain' ? 1 : 0}, keyed: {int: l.key ? 1 : 0}, key: hex(l.key ?? '#000000'), pad: hex(O.background), base: {int: n ? 0 : 1}});
    [from, next] = [next, from];
    if (l.grade && O.look?.match > 0) {
      passes.draw(P.GRADE, next, {size: size(next), pic: from, low: l.grade.low, high: l.grade.high, dark: O.dark, light: O.light, accent: O.accent, amount: l.grade.amount ?? O.look.match});
      [from, next] = [next, from];
    }
  }
  return [from, next];
}

async function draw({a, b = null, seam = null, k = 0, span = 0, frame, time, carriers = [], stats = true}) {
  // Draws run in timeline order. Keep holds and stills, release moving
  // pictures as soon as they leave the stack instead of storing a film strip.
  const active = new Set([...a, ...(b ?? [])].map((l) => l.file));
  // A marker elsewhere in the timeline cannot change this frame.
  const visible = carriers.filter((c) => time >= c.keys[0][0] && time <= c.keys.at(-1)[0]);
  for (const c of visible) if (c.file) active.add(c.file);
  for (const [src, pic] of pictures) if (!active.has(src)) {
    gl.deleteTexture(pic.texture);
    pictures.delete(src);
  }
  // Keep the first picture intact while the second uses the other two targets.
  // With no seam or carrier, the same files and layer settings produce
  // the same stack and glow. The lens still moves and dithers every frame.
  const key = b || visible.length ? null : JSON.stringify(a);
  const held = key && T.held?.key === key ? T.held.pic : null;
  T.held = null;
  // One ungraded picture goes straight to the lens. Its base pass uses
  // the ground colour and never samples the texture underneath.
  if (a.length !== 1 || a[0].grade || b || visible.length) T.s ??= passes.target(O.width, O.height);
  let [pic, spare] = held ? [held] : await stack(a, T.s, T.a);
  if (b) {
    // Only a seam needs three full-sized pictures at once.
    T.b ??= passes.target(O.width, O.height);
    const [other, into] = await stack(b, spare, T.b), look = O.look ?? {accent: '#ffffff', ink: '#000000'};
    passes.draw(P.SEAM, into, {size: size(into), seed: 0, A: pic, B: other, kind: {int: KINDS[seam.type]}, k, blurSpan: span, dir: TOWARD[seam.direction ?? 'left'], at: seam.at ?? [0.5, 0.5],
      from: seam.from ?? [0.5, 0.5, 1], to: seam.to ?? [0.5, 0.5, 1], accent: hex(look.accent), inkc: hex(look.ink), paperc: [0.97, 0.96, 0.93]});
    pic = into;
  }
  for (const c of visible) {
    const at = (c.track ??= track(c.keys.map(([t, ...v]) => [t, [v[0], v[1], v[2], v[3] ?? v[2], v[4] ?? 0, v[5] ?? 1]])));
    const pos = [], more = [];
    for (let i = 0; i < 8; i++) { const v = at(time + ((i + 0.5) / 8 - 0.5) * 0.5 / O.fps); pos.push(v[0], v[1], v[2], v[3]); more.push(v[4], v[5], 0, 0); }
    const mark = c.file ? await texture(c.file) : pic, into = pic === T.a ? T.s : T.a;
    const color = {accent: O.look?.accent, ink: O.look?.ink, ground: O.look?.ground}[c.color ?? 'accent'] ?? (String(c.color).startsWith('#') ? c.color : '#ffffff');
    passes.draw(P.CARRY, into, {size: size(into), pic, mark, markSize: [mark.width, mark.height], shape: {int: ['dot', 'ring', 'bar', 'image'].indexOf(c.shape)}, pos: {array: pos, size: 4}, more: {array: more, size: 4}, color: hex(color)});
    pic = into;
  }
  const L = O.look ?? {grain: 0, vignette: 0, halation: 0, paper: 0, weave: 0};
  if (!held && L.halation > 0 && O.onDark) {
    passes.draw(P.BRIGHT, T.g1, {size: size(T.g1), pic});
    for (let i = 0; i < 2; i++) { passes.draw(P.SOFT, T.g2, {size: size(T.g2), pic: T.g1, dir: [1 + i, 0]}); passes.draw(P.SOFT, T.g1, {size: size(T.g1), pic: T.g2, dir: [0, 1 + i]}); }
  }
  if (key) T.held = {key, pic};
  const sway = (f) => Math.sin(frame * f) * L.weave * O.height / 1400;
  const seed = ((frame * 0.61803398875) % 1) + 0.013;
  // The canvas counts rows from the bottom, as the targets do.
  passes.draw(P.LENS, null, {size: [O.width, O.height], seed, pic, glow: T.g1, grain: L.grain, vignette: L.vignette, halation: O.onDark ? L.halation : 0, paper: L.paper, dark: O.onDark ?? 0, weave: [sway(1.7) + sway(0.61), sway(2.3) * 0.8]});
  return {png: canvas.toDataURL('image/png'), stats: stats ? small(canvas) : null};
}

/** A thumbnail's numbers: mean lightness (OKLab, 0..1), and the colour that fills most of it. */
function small(source) {
  const g = document.createElement('canvas').getContext('2d', {willReadFrequently: true}), w = 64, h = Math.max(8, Math.round(64 * source.height / source.width));
  g.canvas.width = w; g.canvas.height = h; g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, bins = new Map(), labs = [];
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) {
    const c = `#${[0, 1, 2].map((n) => px[i + n].toString(16).padStart(2, '0')).join('')}`, l = okLab(c), key = l.map((v, n) => Math.round(v / (n ? 0.03 : 0.05))).join();
    sum += l[0]; labs.push(l);
    const b = bins.get(key) ?? {n: 0, s: [0, 0, 0]}; b.n += 1; l.forEach((v, n) => { b.s[n] += v; }); bins.set(key, b);
  }
  const top = [...bins.values()].sort((a, b) => b.n - a.n)[0];
  labs.sort((a, b) => a[0] - b[0]);
  const mean = (list) => [0, 1, 2].map((n) => list.reduce((s, l) => s + l[n], 0) / list.length), tenth = Math.max(1, Math.round(labs.length * 0.06));
  return {light: +(sum / labs.length).toFixed(3), ground: okHex(top.s.map((v) => v / top.n)), share: +(top.n / labs.length).toFixed(2), low: mean(labs.slice(0, tenth)), high: mean(labs.slice(-tenth))};
}

async function measure(list) {
  const all = [];
  for (const src of list) all.push(small(await open(src)));
  const mean = (key) => [0, 1, 2].map((n) => all.reduce((s, m) => s + m[key][n], 0) / all.length);
  const widest = [...all].sort((a, b) => b.share - a.share)[0];
  return {ground: widest.ground, share: widest.share, low: mean('low'), high: mean('high'), light: all.reduce((s, m) => s + m.light, 0) / all.length};
}

/** One picture of rows of frames with a line of text above each: what to look at before the whole film is drawn. */
async function sheet(rows) {
  // Chromium returns an empty data URL beyond 65535 px. A portrait
  // sheet reaches that limit at 72 scenes, counting the rows of cuts.
  const max = 65535, pad = 10, line = 30, columns = Math.max(...rows.map(r => r.files.length));
  const across = Math.floor((max - pad) / columns) - pad;
  const down = Math.floor((max - pad) / rows.length) - line - pad;
  const H = Math.min(O.height > O.width ? 420 : 236, down, Math.floor(across * O.height / O.width));
  const W = Math.max(1, Math.round(H * O.width / O.height));
  const tooBig = 'The review sheet is too large. Review fewer scenes at a time.';
  if (H < 1) throw new Error(tooBig);
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = pad + columns * (W + pad); c.height = rows.length * (H + line + pad) + pad;
  g.fillStyle = '#202226'; g.fillRect(0, 0, c.width, c.height); g.font = '16px sans-serif'; g.fillStyle = '#e8e8ea'; g.imageSmoothingQuality = 'high';
  for (const [y, r] of rows.entries()) {
    const top = pad + y * (H + line + pad);
    g.fillText(r.label, pad, top + 19, c.width - 2 * pad);
    for (const [x, f] of r.files.entries()) g.drawImage(await open(f), pad + x * (W + pad), top + line, W, H);
  }
  const png = c.toDataURL('image/png');
  if (png === 'data:,') throw new Error(tooBig);
  return png;
}

export const finish = {setup, draw, measure, sheet};
