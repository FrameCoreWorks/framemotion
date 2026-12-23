// Window engine: a finger writes on a fogged pane, water gathers at the edges of the letters and runs down, a hand
// wipes the glass clear, and breath closes it again. Behind it a street at night, dusk or dawn out of focus, or your
// own picture. Everything is worked out per pixel from t; nothing is stored between frames.
// Original FrameCore Works code (Apache-2.0). The single-line letters come from the lyric-sync engine (its LICENSE).
//
// Layers (layers_off turns one off): street, fog, marks (what the finger and hand did), water (ridges, runs, drops), light
// (glow), look (corners, grain).
import {createRng, defineEngine} from '/kit/engine-kit.mjs';
import {createPasses} from '/kit/passes.mjs';
import {clamp, ease, lerp, pulse, safeBox, smoothstep, span} from '/kit/craft.mjs';
import {loadStrokeFonts, strokeText} from './stroke.mjs';

const LAMPS = 72;
const LIGHTS = {
  night: {top: '#050a18', low: '#1c2440', haze: '#8fa3c8', lamps: ['#ffb45e', '#ff8a3c', '#ffd9a0', '#7fb2ff', '#ff5a4a', '#8affd2'], power: 1, milk: 0.085, ink: 0.55},
  dusk: {top: '#26356b', low: '#f0875a', haze: '#ffd2b8', lamps: ['#ffcf87', '#ffa65a', '#fff0cf', '#ff7a5c', '#9cc4ff', '#ffb45e'], power: 0.8, milk: 0.17, ink: 0.55},
  dawn: {top: '#9fb6cf', low: '#f3dcc2', haze: '#fffaf2', lamps: ['#fff1cf', '#ffe0a8', '#ffffff', '#ffc98f', '#dcebff', '#ffd9a0'], power: 0.5, milk: 0.36, ink: 0.5},
};
// Doodles a finger draws, one line each, in a box of 100 x 100.
const DOODLES = {
  heart: 'M50 88 C20 62 6 46 8 28 C10 12 34 6 50 30 C66 6 90 12 92 28 C94 46 80 62 50 88',
  smile: 'M50 6 C78 6 94 26 94 50 C94 76 76 94 50 94 C24 94 6 76 6 50 C6 26 22 6 50 6 M34 36 L34 46 M66 36 L66 46 M28 62 C38 78 62 78 72 62',
  star: 'M50 6 L74 90 L8 36 L92 36 L26 90 L50 6',
  sun: 'M50 30 C64 30 70 40 70 50 C70 62 61 70 50 70 C38 70 30 61 30 50 C30 39 38 30 50 30 M50 18 L50 6 M50 82 L50 94 M18 50 L6 50 M82 50 L94 50 M28 28 L19 19 M72 28 L81 19 M28 72 L19 81 M72 72 L81 81',
  house: 'M12 92 L12 46 L50 12 L88 46 L88 92 L12 92 M42 92 L42 64 L60 64 L60 92',
};
const linear = (hex) => {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`"${hex}" is not a #rrggbb colour.`);
  return [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
};

const COMMON = `#version 300 es
precision highp float;
out vec4 colour;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 71.7)); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
`;

/* The street, out of focus: every lamp is the round picture of the lens opening. Linear light. */
const STREET = COMMON + `
uniform vec2 uSize, uDrift; uniform vec3 uTop, uLow; uniform float uHorizon, uPicture;
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uTint[${LAMPS}]; uniform sampler2D uPhoto; uniform vec2 uFit;
void main() {
  vec2 at = gl_FragCoord.xy / uSize; float aspect = uSize.x / uSize.y, u = min(uSize.x, uSize.y);
  if (uPicture > 0.5) { vec3 p = texture(uPhoto, (at - 0.5 + uDrift * 0.3) * uFit * 0.94 + 0.5).rgb; colour = vec4(pow(p, vec3(2.2)), 1.0); return; }
  vec2 p = vec2(at.x * aspect, at.y) + uDrift;
  // sky, two rows of roofs with soft edges, wet road
  vec3 c = mix(uLow, uTop, smoothstep(uHorizon, 1.0, at.y));
  for (int k = 0; k < 2; k++) {
    float f = float(k), w = mix(0.15, 0.24, f), cell = floor(p.x / w + f * 3.7), edge = fract(p.x / w + f * 3.7);
    float roof = uHorizon + mix(0.20, 0.10, f) + 0.16 * hash(vec2(cell, 3.0 + f)), next = uHorizon + mix(0.20, 0.10, f) + 0.16 * hash(vec2(cell + 1.0, 3.0 + f));
    roof = mix(roof, next, smoothstep(0.86, 1.0, edge));
    c = mix(c, mix(uTop, uLow, 0.12) * mix(0.55, 0.3, f), smoothstep(0.022, -0.022, at.y - roof));
  }
  float road = smoothstep(uHorizon + 0.02, uHorizon - 0.05, at.y);
  c = mix(c, uTop * 0.35 + uLow * 0.10 * smoothstep(0.0, uHorizon, at.y), road);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec4 l = uLamp[i]; if (l.w <= 0.0) continue;
    vec2 d = p - l.xy; float r = length(d) / l.z, soft = 1.5 / (l.z * u);
    float disc = smoothstep(1.0 + soft, 1.0 - soft - 0.05, r) * (0.72 + 0.45 * smoothstep(0.55, 0.97, r));   // a touch brighter at the rim, as a real lens
    c += uTint[i] * l.w * disc;
    // its light on the wet road below the horizon: long, broken, soft
    vec2 m = vec2(p.x - l.x, at.y - (2.0 * uHorizon - l.y) + 0.02);
    float wob = (noise(vec2(p.x * 40.0, at.y * 190.0)) - 0.5) * 0.030 + (noise(vec2(p.x * 7.0, at.y * 46.0)) - 0.5) * 0.022;
    c += uTint[i] * l.w * road * 0.30 * exp(-pow((m.x + wob) / (l.z * 0.8), 2.0)) * exp(-pow(m.y / (l.z * 3.4), 2.0)) * (0.45 + 0.85 * noise(vec2(p.x * 11.0, at.y * 230.0)));
  }
  colour = vec4(c, 1.0);
}`;

const BLUR = COMMON + `
uniform sampler2D uFrom; uniform vec2 uStep, uSize;
void main() {
  vec2 at = gl_FragCoord.xy / uSize; vec4 sum = vec4(0.0); float total = 0.0;
  for (int i = -12; i <= 12; i++) { float w = exp(-float(i * i) / 52.0); sum += w * texture(uFrom, at + float(i) * uStep); total += w; }
  colour = sum / total;
}`;

/* What never changes: the fog's own small beads. x: height of the larger beads, y: the fine grain, z: how thick the fog is. */
const DEW = COMMON + `
uniform vec2 uSize; uniform float uSeed, uUnit;
float beads(vec2 p, float cell, float share, float seed) {
  vec2 q = p / cell, id = floor(q); float h = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(x, y); if (hash(c + seed) > share) continue;
    vec2 at = c + 0.15 + 0.7 * hash2(c + seed + 5.0); float r = mix(0.16, 0.48, pow(hash(c + seed + 9.0), 2.0));
    vec2 d = (q - at) * vec2(1.0, 0.9); d.x += 0.10 * sin(d.y * 7.0 + hash(c) * 6.0) * r;
    h = max(h, sqrt(max(0.0, 1.0 - dot(d, d) / (r * r))) * r * cell / uUnit);
  }
  return h;
}
void main() {
  vec2 p = gl_FragCoord.xy; float s = uSeed * 13.1;
  float low = 1.0 - p.y / uSize.y;
  float big = beads(p, 30.0 * uUnit, 0.10 + 0.24 * low, s), mid = beads(p, 13.0 * uUnit, 0.30, s + 3.0);
  float fine = beads(p, 5.5 * uUnit, 0.75, s + 7.0);
  colour = vec4(max(big, mid), fine, 0.72 + 0.5 * (fbm(p / (260.0 * uUnit) + s) - 0.5), 1.0);
}`;

/* The pane. uMarks: x what the finger cleared, y what the hand cleared, z water left on it (height). */
const PANE = COMMON + `
uniform sampler2D uStreet, uSoft, uMilky, uDew, uMarks, uWater; uniform vec2 uSize, uPane; uniform float uFog, uWet, uMilk, uUnit, uSeed, uBreath, uZoom, uInk; uniform vec3 uHaze, uFocus;
vec4 mark(vec2 at) { return texture(uMarks, at); }
float cleared(vec2 at) {
  vec4 m = mark(at); float wiped = m.y;
  if (uBreath > 0.0) {                                       // breath closes the glass from the mouth outwards, thin at its edge
    float d = length((at - uFocus.xy) * vec2(uSize.x / uSize.y, 1.0)) + 0.16 * (fbm(at * vec2(5.0, 9.0) + uSeed) - 0.5);
    wiped *= 1.0 - smoothstep(0.0, 0.34, uBreath * 1.55 - d);
  }
  vec2 s = at * vec2(uSize.x / uSize.y, 1.0); s.y += 0.02 * sin(s.x * 5.0);                    // the palm leaves thin bands of mist
  wiped *= 1.0 - 0.34 * smoothstep(0.52, 0.80, noise(vec2(s.x * 2.6 + uSeed, s.y * 150.0)) * 0.6 + 0.4 * noise(vec2(s.x * 3.0, s.y * 26.0)));
  return clamp(max(m.x, wiped), 0.0, 1.0);
}
float height(vec2 at, float open) {
  float broken = 0.35 + 1.0 * smoothstep(0.38, 0.78, 0.55 * noise(at * uSize / (13.0 * uUnit)) + 0.45 * noise(at * uSize / (43.0 * uUnit) + 9.0));     // water sits in beads, not in a pipe
  vec3 w = texture(uWater, at).xyz;
  return (w.x * broken + w.y) * 13.0 + texture(uDew, at).x * (1.0 - open) * uFog * 0.9;
}
void main() {
  vec2 at = (gl_FragCoord.xy / uSize - uPane) / uZoom + uPane, px = 1.25 / uSize;
  float open = mix(1.0, cleared(at), uFog);
  float h = height(at, open);
  vec2 g = vec2(height(at + vec2(px.x, 0.0), open) - height(at - vec2(px.x, 0.0), open), height(at + vec2(0.0, px.y), open) - height(at - vec2(0.0, px.y), open)) * 0.5 / uUnit * uWet;
  vec3 n = normalize(vec3(-g * 0.95, 1.0));
  vec3 dew = texture(uDew, at).xyz;

  vec3 clearView = texture(uStreet, at).rgb;
  // Fog: thousands of tiny lenses each show the whole street, so together they show its average, and the lamps behind bloom in it.
  vec3 soft = texture(uSoft, at).rgb, milky = texture(uMilky, at).rgb;
  vec3 fog = mix(soft, milky, 0.62) * 0.80 + uHaze * (uMilk + 0.10 * dot(milky, vec3(0.3, 0.5, 0.2)));
  // Letters stay darker than the mist round them, so they read: the view in them is dimmed, and a lamp behind a letter is held well under the mist.
  float written = smoothstep(0.2, 0.8, mark(at).x) * uFog; const vec3 EYE = vec3(0.21, 0.72, 0.07);
  float roomy = dot(fog, EYE) * 0.20, seen = dot(clearView, EYE) * (1.0 - uInk);
  clearView *= mix(1.0, (1.0 - uInk) * (seen > roomy ? (roomy + (seen - roomy) * 0.10) / seen : 1.0), written);
  float thick = clamp(dew.z, 0.0, 1.0);
  fog *= 1.0 + (dew.y * 1.5 - 0.34) * 0.16;
  float breath = smoothstep(0.02, 0.55, open);                 // the edge of a wiped line is thin fog, not a cut
  vec3 c = mix(mix(clearView, fog, mix(0.90, 1.0, thick)), clearView, breath);

  // Water on the pane is a lens: the street upside down and small in it, dark towards its edge, one hot point from above.
  float wet = smoothstep(0.35, 1.7, h) * uWet, tilt = 1.0 - n.z;
  vec2 bend = clamp(at - n.xy * vec2(0.20 * uSize.y / uSize.x, 0.20) * -1.0 + (0.5 - at) * 0.25, 0.002, 0.998);
  vec3 lens = mix(texture(uStreet, bend).rgb, texture(uSoft, bend).rgb, 0.45) * (1.12 - 1.05 * smoothstep(0.12, 0.62, tilt));
  lens += (uHaze * 0.55 + milky) * pow(max(dot(n, normalize(vec3(-0.42, 0.66, 0.62))), 0.0), 26.0) * 1.1;
  c = mix(c, lens, wet * 0.93);
  colour = vec4(c, 1.0);
}`;

const FINISH = COMMON + `
uniform sampler2D uPaneIn, uGlow; uniform vec2 uSize; uniform float uSeed, uLook, uLight, uPhotoBehind;
void main() {
  vec2 at = gl_FragCoord.xy / uSize, q = at - 0.5;
  vec3 c = texture(uPaneIn, at).rgb;
  c = mix(c, texture(uGlow, at).rgb, 0.16 * uLight);
  if (uLook > 0.5) c *= 1.10 - 0.62 * dot(q, q);
  if (uPhotoBehind < 0.5) c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  c += (hash(gl_FragCoord.xy + uSeed * 17.0) - 0.5) * (uLook > 0.5 ? 0.024 : 0.004);
  colour = vec4(c, 1.0);
}`;

/** A written line with the room its ink really takes: a tail or a swash may start left of the first letter's place. */
function written(line, font, size) {
  const st = strokeText(line, font, size);
  let left = Infinity, right = -Infinity;
  for (const s of st.strokes) for (const p of s) { left = Math.min(left, p.x); right = Math.max(right, p.x); }
  return right > left ? {...st, left, width: right - left} : {...st, left: 0};
}

/** A finger's lines for one page: every stroke as points with the distance written so far. */
function pageStrokes(text, doodle, font, box, lineWidth, fingertip) {
  const strokes = [], rows = text.trim() ? text.trim().split('\n').map((r) => r.trim()) : [];
  const doodleSize = doodle ? (rows.length ? Math.min(box.width * 0.42, box.height * 0.36) : Math.min(box.width, box.height) * 0.72) : 0;
  let size = 0, lines = [];
  if (rows.length) {
    const room = box.height - (doodle ? doodleSize * 1.18 : 0);
    const wrap = (s) => rows.flatMap((row) => {          // as many words to a line as fit at this size
      const out = [];
      for (const w of row.split(/\s+/)) {
        const joined = out.length ? `${out.at(-1)} ${w}` : w;
        if (out.length && written(joined, font, s).width <= box.width) out[out.length - 1] = joined; else out.push(w);
      }
      return out;
    });
    let lo = 10, hi = box.height;
    for (let i = 0; i < 24; i++) {
      const s = (lo + hi) / 2, l = wrap(s);
      if (l.every((r) => written(r, font, s).width <= box.width) && l.length * s * 1.02 <= room) lo = s; else hi = s;
    }
    size = Math.min(lo, box.width * 0.5); lines = wrap(size);
    const missing = lines.flatMap((l) => strokeText(l, font, size).missing);
    if (missing.length) throw new Error(`The finger cannot write ${[...new Set(missing)].join(' ')} in "${text}": the single-line letters have Latin, Polish and common marks.`);
    if (size < box.width * 0.1 || lines.length > 5) throw new Error(`"${text}" is too long for a finger on this pane: use fewer words or another page.`);
    lineWidth = Math.min(lineWidth, size * 0.105 * lineWidth / fingertip);        // small letters are written with the tip, or they close up
  }
  const tall = lines.length * size * 1.02 + (doodle ? doodleSize * (lines.length ? 1.18 : 1) : 0);
  let y = box.y + (box.height - tall) / 2;
  if (doodle) {
    const d = DOODLES[doodle] ?? doodle;
    for (const part of d.trim().split(/(?=M)/)) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', part);
      const total = path.getTotalLength();
      if (!(total > 0)) throw new Error(`"${doodle.slice(0, 40)}" is neither a doodle (${Object.keys(DOODLES).join(', ')}) nor an SVG path in a box of 100 x 100.`);
      const n = Math.max(2, Math.ceil(total / 1.2)), k = doodleSize / 100, x0 = box.x + (box.width - doodleSize) / 2, top = y;
      strokes.push(Array.from({length: n + 1}, (_, i) => { const p = path.getPointAtLength(total * i / n); return {x: x0 + p.x * k, y: top + p.y * k}; }));
    }
    y += doodleSize * 1.18;
  }
  lines.forEach((line, i) => {
    const st = written(line, font, size), x0 = box.x + (box.width - st.width) / 2 - st.left, base = y + i * size * 1.02 + size * 0.76;
    // letters are written left to right, but a dot or a bar belongs to its own letter
    for (const s of st.strokes) strokes.push(s.map((p) => ({x: x0 + p.x, y: base + p.y})));
  });
  let sum = 0;
  return {size, lineWidth, strokes: strokes.map((pts) => {
    const at = [sum]; for (let i = 1; i < pts.length; i++) at.push(sum += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    sum += lineWidth * 0.7;                                   // the finger lifts and moves on
    return {pts, at};
  }), total: sum};
}

export async function createWindow({canvas, width = 1080, height = 1920, fps = 30, duration = 0, seed = 3, pages = ['see you', 'soon'], doodles = [], write_at = [], hand = 'script',
  light = 'night', lamp_colors = [], picture = null, focus = 0.35, finger = 1, runs = 1, hold = 1.5, wipe = true, ending = 'clear', hits = [], push = 1, layers_off = [], fonts}) {
  const on = (layer) => !layers_off.includes(layer);
  const mood = LIGHTS[light], U = Math.min(width, height) / 1080, tall = height > width;
  canvas.width = width; canvas.height = height;
  const out = canvas.getContext('2d');
  await loadStrokeFonts(fonts, [hand]);
  if (!pages.length && !doodles.length) throw new Error('Give the finger something to write: "pages" or "doodles".');

  // ---- the plan in time: write, hold, wipe, look out, breathe, write again
  const lineWidth = 40 * U * finger, safe = safeBox(width, height), count = Math.max(pages.length, doodles.length);
  const box = {x: safe.x + lineWidth * 0.5, y: safe.y + lineWidth * 0.5, width: safe.width - lineWidth, height: safe.height - lineWidth};
  const plan = []; let clock = 0.5;
  for (let i = 0; i < count; i++) {
    const p = pageStrokes(pages[i] ?? '', doodles[i] ?? '', hand, box, lineWidth, 40 * U);
    const start = Math.max(write_at[i] ?? clock, i ? plan[i - 1].wipe + 1.0 : 0), took = clamp(p.total / (2300 * U), 0.7, 3.4), end = start + took;
    const last = i === count - 1, following = write_at[i + 1];
    // with the next page's time given, the wipe leaves for it early enough
    const wipeAt = !wipe || (last && ending === 'stay') ? Infinity : Math.max(end + 0.4, following !== undefined ? following - 2.3 : end + hold);
    plan.push({...p, start, end, wipe: wipeAt, breath: last && ending !== 'fog' ? Infinity : wipeAt + (last ? 1.7 : 1.35)});
    clock = wipeAt + 2.3;
  }
  const lastPage = plan.at(-1);
  const natural = lastPage.wipe === Infinity ? lastPage.end + hold + 0.6 : ending === 'fog' ? lastPage.breath + 1.1 : lastPage.wipe + 2.4;
  const length = duration > 0 ? duration : Math.round(natural * fps) / fps;
  if (!wipe && count > 1) throw new Error('Two pages need the hand between them: leave "wipe" on, or put everything on one page.');

  // ---- dice, rolled once
  const rng = createRng(seed);
  const colours = (lamp_colors.length ? lamp_colors : mood.lamps).map(linear), aspect = width / height, horizon = tall ? 0.36 : 0.30;
  const lamps = Array.from({length: LAMPS}, (_, i) => {
    const kind = i < 34 ? 'window' : i < 56 ? 'street' : 'car', near = kind === 'window' ? rng.range(0.1, 0.5) : rng.range(0.35, 1);
    const size = lerp(0.012, 0.050, near ** 1.4) * (tall ? 1 : 1.5) * (0.6 + focus * 1.2);
    const y = kind === 'window' ? horizon + rng.range(0.03, 0.30) : kind === 'street' ? horizon + rng.range(0.0, 0.12) + near * 0.13 : horizon - 0.02 - near * 0.05;
    const forward = rng.next() < 0.5;
    return {kind, y, r: size, x: rng.range(-0.1, 1.1) * aspect, v: kind === 'car' ? (forward ? 1 : -1) * rng.range(0.035, 0.09) * aspect * 1.6 : 0,
      tint: kind === 'car' ? linear(forward ? '#ff4a35' : '#fff0d2') : colours[Math.floor((rng.next() ** 1.5) * colours.length)], power: rng.range(0.25, 0.8) * lerp(1.1, 0.7, near) * mood.power,
      phase: rng.range(0, 20), blink: kind === 'window' ? rng.range(0, length * 5) : Infinity};
  });
  // Water runs from the low points of what was written, a little after the finger passed, in fits and starts.
  const runFrom = (x, y, start, dice, scale = 1) => {
    const steps = []; let s = 0, when = 0;
    for (let k = 0, n = dice.int(2, 5); k < n; k++) { const far = dice.range(30, 190) * U * scale; steps.push({at: when, took: dice.range(0.25, 0.8), far}); when += dice.range(0.35, 1.3); s += far; }
    return {x, y, start, steps, far: s, w: dice.range(4.5, 8.5) * U * Math.sqrt(scale), bend: dice.range(3, 11) * U, turn: dice.range(0, 6)};
  };
  plan.forEach((p) => {
    const dice = createRng(rng.int(0, 0xfffffffe)), low = [];
    for (const {pts, at} of p.strokes) for (let i = 2; i < pts.length - 2; i++) if (pts[i].y >= pts[i - 2].y && pts[i].y > pts[i + 2].y || (i === pts.length - 3 && pts[i].y > pts[i - 2].y)) low.push({...pts[i], at: at[i]});
    p.runs = [];
    for (const l of low.sort((a, b) => b.y - a.y + (dice.next() - 0.5) * height * 0.12)) {
      if (p.runs.length >= Math.round(9 * runs)) break;
      if (p.runs.some((r) => Math.abs(r.x - l.x) < 46 * U)) continue;
      p.runs.push(runFrom(l.x, l.y + p.lineWidth * 0.42, p.start + (l.at / p.total) * (p.end - p.start) + dice.range(0.2, 1.6), dice));
    }
    p.wipeRuns = Array.from({length: Math.round(7 * runs)}, () => runFrom(dice.range(0.06, 0.94) * width, height * dice.range(0.72, 0.8), p.wipe + dice.range(0.75, 1.5), dice, 0.8));
  });
  const loose = Array.from({length: Math.round(8 * runs)}, () => runFrom(rng.range(0.03, 0.97) * width, height * rng.range(0.02, 0.5), rng.range(-2, length), createRng(rng.int(0, 0xfffffffe)), 1.6));
  const travelled = (r, t) => r.steps.reduce((s, k) => s + k.far * ease.inOutCubic(span(r.start + k.at, r.start + k.at + k.took, t)), 0);
  const eraOf = (t) => plan.findIndex((p) => t < p.wipe + 0.8);
  const wander = (r, s) => r.x + Math.sin(s / (70 * U) + r.turn) * r.bend * Math.min(1, s / (60 * U));

  // ---- drawing what finger, hand and water did: red cleared by the finger, green by the hand
  const sheet = (scale) => { const c = document.createElement('canvas'); c.width = Math.round(width * scale); c.height = Math.round(height * scale); const g = c.getContext('2d', {willReadFrequently: false}); g.scale(scale, scale); g.lineCap = g.lineJoin = 'round'; return {c, g}; };
  const marks = sheet(tall || width <= 1920 ? 0.5 : 0.5), water = sheet(0.5);
  const written = (g, p, t) => {                             // the finger slows at the start and end of the page
    const k = clamp((t - p.start) / (p.end - p.start)), upTo = p.total * (0.12 * ease.inOutSine(k) + 0.88 * k);
    g.beginPath(); let any = false;
    for (const {pts, at} of p.strokes) {
      if (at[0] > upTo) break;
      any = true; g.moveTo(pts[0].x, pts[0].y); if (pts.length === 1) g.lineTo(pts[0].x + 0.1, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        if (at[i] <= upTo) { g.lineTo(pts[i].x, pts[i].y); continue; }
        const f = (upTo - at[i - 1]) / Math.max(1e-6, at[i] - at[i - 1]); g.lineTo(lerp(pts[i - 1].x, pts[i].x, f), lerp(pts[i - 1].y, pts[i].y, f)); break;
      }
    }
    return any && t >= p.start;
  };
  const rows = tall ? 5 : 3, band = height / rows * 1.32;
  const wiped = (g, p, t) => {                               // the hand: one S from the top to the bottom of the pane
    const k = ease.inOutSine(span(p.wipe, p.wipe + 0.95, t)) * rows; if (k <= 0) return false;
    g.beginPath();
    for (let r = 0; r < rows; r++) {
      if (k <= r) break;
      const f = Math.min(1, k - r), y = (r + 0.5) * height / rows, a = r % 2 ? width * 1.12 : -width * 0.12, b = r % 2 ? -width * 0.12 : width * 1.12, sag = height * 0.018;
      if (r === 0) g.moveTo(a, y); else g.lineTo(a, y);
      for (let i = 1; i <= 16; i++) { const s = Math.min(f, i / 16); g.lineTo(lerp(a, b, s), y + Math.sin(s * Math.PI) * sag); if (i / 16 >= f) break; }
    }
    return true;
  };
  const runOn = (r, t, trail) => {
    const s = travelled(r, t); if (t < r.start || s <= 0) return;
    const g = trail ? marks.g : water.g, w = r.w;
    if (trail) {
      g.strokeStyle = '#f00'; g.lineWidth = w * 1.5; g.beginPath(); g.moveTo(r.x, r.y);
      for (let d = 0; d <= s; d += 9 * U) g.lineTo(wander(r, d), r.y + d);
      g.lineTo(wander(r, s), r.y + s); g.stroke();
      return;
    }
    g.fillStyle = '#0f0';
    for (let d = 14 * U; d < s - w * 2; d += 23 * U) {        // small beads stay behind in the trail
      const b = Math.abs(Math.sin(d * 12.9898 + r.turn * 78.2) * 43758.5453) % 1; if (b < 0.45) continue;
      g.globalAlpha = 0.35 + b * 0.3; g.beginPath(); g.ellipse(wander(r, d), r.y + d, w * (0.14 + b * 0.24), w * (0.2 + b * 0.34), 0, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    const x = wander(r, s), y = r.y + s, soft = g.createRadialGradient(x, y, 0, x, y, w * 1.75);
    for (const q of [0, 0.3, 0.55, 0.75, 0.9, 1]) soft.addColorStop(q, `rgba(0,255,0,${Math.sqrt(1 - q * q).toFixed(3)})`);
    g.save(); g.translate(x, y); g.scale(0.78, 1.15); g.translate(-x, -y); g.fillStyle = soft; g.beginPath(); g.arc(x, y, w * 1.75, 0, 7); g.fill(); g.restore();
  };
  function drawMarks(t) {
    for (const {c, g} of [marks, water]) { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, width, height); }
    const e = eraOf(t), now = e < 0 ? plan.length : e, m = marks.g, w = water.g;
    // the hand's clean glass from the page before stays until breath covers it
    const before = plan[now - 1];
    if (before && before.wipe < Infinity) {
      m.globalCompositeOperation = 'lighter'; m.strokeStyle = '#0f0'; m.lineWidth = band; if (wiped(m, before, t)) m.stroke();
      const dry = 1 - smoothstep(before.breath, before.breath + 0.8, t);
      if (dry > 0) { w.globalAlpha = 1; for (const r of before.wipeRuns) if (dry > 0.5) { runOn(r, t, false); } }
    }
    const page = plan[now];
    m.globalCompositeOperation = w.globalCompositeOperation = 'lighter';
    const loosePass = (trail) => loose.forEach((r) => { if (!before || r.start > before.breath + 0.6) runOn(r, t, trail); });
    loosePass(true); if (on('water')) loosePass(false);
    if (page) {
      if (written(w, page, t)) {                             // ridges first, then the channel is cut out of them
        w.strokeStyle = '#f00'; w.globalAlpha = 0.62; w.lineWidth = page.lineWidth * 1.17; w.stroke(); w.globalAlpha = 1;
        w.globalCompositeOperation = 'source-over'; w.strokeStyle = '#000'; w.lineWidth = page.lineWidth * 0.86; w.stroke(); w.globalCompositeOperation = 'lighter';
      }
      for (const r of page.runs) { runOn(r, t, true); runOn(r, t, false); }
      if (written(m, page, t)) { m.strokeStyle = '#f00'; m.lineWidth = page.lineWidth; m.stroke(); }
      if (page.wipe < Infinity && t > page.wipe) {
        m.strokeStyle = '#0f0'; m.lineWidth = band; if (wiped(m, page, t)) m.stroke();
        w.globalCompositeOperation = 'source-over'; w.strokeStyle = '#000'; w.lineWidth = band; if (wiped(w, page, t)) w.stroke();
        w.globalCompositeOperation = 'lighter'; for (const r of page.wipeRuns) runOn(r, t, false);
      }
    }
    m.globalCompositeOperation = w.globalCompositeOperation = 'source-over';
  }

  // ---- graphics
  const view = document.createElement('canvas'); view.width = width; view.height = height;
  const gl = view.getContext('webgl2', {preserveDrawingBuffer: true, antialias: false});
  if (!gl) throw new Error('The window engine needs WebGL 2.');
  const P = createPasses(gl), draw = Object.fromEntries(Object.entries({STREET, BLUR, DEW, PANE, FINISH}).map(([k, s]) => [k, P.program(s)]));
  const half = [Math.ceil(width / 2), Math.ceil(height / 2)], small = [Math.ceil(width / 8), Math.ceil(height / 8)], tiny = [Math.ceil(width / 24), Math.ceil(height / 24)];
  const street = P.target(...half), s1 = P.target(...small), soft = P.target(...small), t1 = P.target(...tiny), milky = P.target(...tiny), dew = P.target(width, height), pane = P.target(width, height), g1 = P.target(...small), glow = P.target(...small);
  const m1 = P.target(marks.c.width, marks.c.height), m2 = P.target(marks.c.width, marks.c.height), w1 = P.target(water.c.width, water.c.height), w2 = P.target(water.c.width, water.c.height);
  const upload = (source, holder = {}) => {
    holder.texture ??= gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, holder.texture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return holder;
  };
  const marksT = {}, waterT = {};
  let photo = null, fit = [1, 1];
  if (picture) {                                             // a picture is softened once, as if it stood behind the glass
    const c = document.createElement('canvas'), k = Math.min(1, 1600 / Math.max(picture.naturalWidth, picture.naturalHeight)); c.width = picture.naturalWidth * k; c.height = picture.naturalHeight * k;
    const g = c.getContext('2d'), b = focus * 14 * k; g.filter = b > 0.3 ? `blur(${b}px)` : 'none'; g.drawImage(picture, -b, -b, c.width + 2 * b, c.height + 2 * b); photo = upload(c);
    const a = c.width / c.height; fit = a > aspect ? [aspect / a, 1] : [1, a / aspect];
  }
  P.draw(draw.DEW, dew, {uSize: [width, height], uSeed: seed % 97, uUnit: U});
  const blur = (from, a, b, reach) => { P.draw(draw.BLUR, a, {uFrom: from, uStep: [reach / a.width, 0], uSize: [a.width, a.height]}); P.draw(draw.BLUR, b, {uFrom: a, uStep: [0, reach / b.height], uSize: [b.width, b.height]}); };

  const events = [];
  plan.forEach((p, i) => {
    events.push({t: p.start, sound: 'slide', label: `the finger writes page ${i + 1}`});
    if (p.wipe < length) events.push({t: p.wipe, sound: 'whoosh', label: 'the hand wipes the glass'});
    if (p.breath < length) events.push({t: p.breath, sound: 'whoosh', label: 'breath on the glass'});
  });
  return defineEngine({
    id: 'fogged-window', width, height, fps, duration: length, events, checks: {brokenPixels: () => P.broken(pane)},
    seek(t) {
      const beat = hits.length ? pulse(t, hits, {attack: 0.03, decay: 0.45}) : 0;
      const slow = ease.inOutSine(clamp(t / length)), drift = [(slow - 0.5) * 0.035 * push, 0];
      P.draw(draw.STREET, street, {uSize: half, uDrift: on('street') ? drift : [0, 0], uTop: linear(mood.top), uLow: linear(mood.low), uHorizon: horizon, uPicture: photo ? 1 : 0, uPhoto: photo ?? dew, uFit: fit,
        uTint: {array: lamps.flatMap((l) => l.tint), size: 3},
        uLamp: {array: lamps.flatMap((l) => {
          const wide = 1.4 * aspect, x = l.v ? ((l.x + l.v * t + 0.2 * aspect) % wide + wide) % wide - 0.2 * aspect : l.x;
          const lit = !on('street') ? 0 : l.kind === 'window' && t > l.blink && t < l.blink + length * 2 ? 0.0 : 0.93 + 0.07 * Math.sin(t * 2.1 + l.phase);
          return [x, l.y, l.r, l.power * lit * (1 + 1.1 * beat)];
        }), size: 4}});
      blur(street, s1, soft, 1.1); blur(soft, t1, milky, 1.2);
      drawMarks(t);
      upload(marks.c, marksT); upload(water.c, waterT);
      blur(marksT, m1, m2, 0.32); blur(waterT, w1, w2, 0.16);
      const last = plan.filter((p) => t >= p.breath).at(-1);
      const breath = last && t < last.breath + 1.6 ? ease.outCubic(span(last.breath, last.breath + 1.05, t)) : last ? 1 : 0;
      P.draw(draw.PANE, pane, {uStreet: street, uSoft: soft, uMilky: milky, uDew: dew, uMarks: on('marks') ? m2 : dew, uWater: w2, uSize: [width, height], uPane: [0.5, tall ? 0.6 : 0.5], uZoom: 1 + 0.045 * slow * push,
        uFog: on('fog') ? 1 : 0, uWet: on('water') ? 1 : 0, uMilk: mood.milk, uInk: mood.ink, uUnit: U, uSeed: seed % 97, uBreath: breath, uHaze: linear(mood.haze), uFocus: [0.5, tall ? 0.6 : 0.5, 0]});
      blur(pane, g1, glow, 1.4);
      P.draw(draw.FINISH, null, {uPaneIn: pane, uGlow: glow, uSize: [width, height], uSeed: Math.round(t * fps) % 1024, uLook: on('look') ? 1 : 0, uLight: on('light') ? 1 : 0, uPhotoBehind: photo ? 1 : 0});
      out.drawImage(view, 0, 0);
    },
  });
}
