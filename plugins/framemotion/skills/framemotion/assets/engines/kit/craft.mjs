// Building blocks for an engine written for one film: curves, springs, noise, particles, seekable simulations,
// framing, text fitting and colour. Original FrameCore Works code (Apache-2.0). Every function answers for any
// time directly, so a frame never depends on the one drawn before it. No DOM, clock, network or process access
// (fitText measures with the 2D context you pass in). How to use them: references/engine-building.md.
import {createRng} from './engine-kit.mjs';

export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const lerp = (a, b, k) => a + (b - a) * k;
/** Where x lies between a and b, as 0..1. */
export const span = (a, b, x) => (a === b ? (x < a ? 0 : 1) : clamp((x - a) / (b - a)));
export const smoothstep = (a, b, x) => { const k = span(a, b, x); return k * k * (3 - 2 * k); };

export const ease = Object.freeze({
  linear: (k) => k,
  inCubic: (k) => k ** 3,
  outCubic: (k) => 1 - (1 - k) ** 3,
  inOutCubic: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2),
  outQuint: (k) => 1 - (1 - k) ** 5,
  outExpo: (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k)),
  inOutSine: (k) => (1 - Math.cos(Math.PI * k)) / 2,
  outBack: (k) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2,
});

/**
 * A value over time from keys [[time, value, ease?], ...]: numbers or equal-length arrays of numbers.
 * The ease of a key shapes the way into it. Before the first key and after the last the value holds.
 */
export function track(keys, fallback = ease.inOutCubic) {
  if (!Array.isArray(keys) || !keys.length) throw new TypeError('track needs at least one [time, value] key.');
  for (let i = 1; i < keys.length; i++) if (!(keys[i][0] > keys[i - 1][0])) throw new RangeError('track keys must rise in time.');
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, b, e = fallback] = keys[i];
      if (t >= t1) continue;
      const [t0, a] = keys[i - 1], k = e((t - t0) / (t1 - t0));
      return Array.isArray(a) ? a.map((v, n) => lerp(v, b[n], k)) : lerp(a, b, k);
    }
    return keys.at(-1)[1];
  };
}

/**
 * Like track, for a body that passes through its poses without stopping at each one: the speed carries over at a key.
 * The value never leaves the range between two neighbouring keys, so a foot on the floor stays on it, and two equal
 * keys in a row are a hold. It starts and ends at rest. Use track where a thing really stops.
 */
export function flow(keys) {
  const still = track(keys);   // the same checks and the same holds at both ends
  const many = Array.isArray(keys[0][1]), rows = keys.map(([, v]) => (many ? v : [v])), n = keys.length;
  const slope = (i, c) => (rows[i + 1][c] - rows[i][c]) / (keys[i + 1][0] - keys[i][0]);
  const speeds = rows.map((row, i) => row.map((_, c) => {
    if (i === 0 || i === n - 1) return 0;
    const before = slope(i - 1, c), after = slope(i, c);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);   // the harmonic mean never overshoots
  }));
  return (t) => {
    if (t <= keys[0][0] || t >= keys[n - 1][0]) return still(t);
    const i = keys.findIndex(([at]) => at > t) - 1, d = keys[i + 1][0] - keys[i][0], k = (t - keys[i][0]) / d;
    const out = rows[i].map((a, c) => (1 + 2 * k) * (1 - k) ** 2 * a + k * (1 - k) ** 2 * d * speeds[i][c]
      + k * k * (3 - 2 * k) * rows[i + 1][c] + k * k * (k - 1) * d * speeds[i + 1][c]);
    return many ? out : out[0];
  };
}

/**
 * The small life of a body that stands still: about -1..1, slow and never twice the same, from two waves that do not
 * meet. `link` is the place in a chain (hip 0, chest 1, head 2): every link follows `lag` seconds later.
 */
export function alive(t, {seed = 1, link = 0, period = 3.6, lag = 0.12} = {}) {
  const p = createRng(seed).range(0, 2 * Math.PI), w = (2 * Math.PI) / period, x = t - link * lag;
  return 0.72 * Math.sin(w * x + p) + 0.28 * Math.sin(w * 1.618 * x + 2.4 * p);
}

/**
 * A damped spring from `from` to `to`, solved for time t after it is let go (no stepping).
 * hz: swings per second (2 heavy, 4 lively). damping: 1 stops without passing the target, 0.6 passes it once.
 */
export function spring(t, {from = 0, to = 1, hz = 2.5, damping = 0.7, velocity = 0} = {}) {
  if (!(hz > 0) || !(damping > 0)) throw new RangeError('spring hz and damping must be above 0.');
  if (t <= 0) return from;
  const w = 2 * Math.PI * hz, x0 = from - to;
  if (damping < 1) {
    const wd = w * Math.sqrt(1 - damping ** 2);
    return to + Math.exp(-damping * w * t) * (x0 * Math.cos(wd * t) + ((velocity + damping * w * x0) / wd) * Math.sin(wd * t));
  }
  if (damping === 1) return to + (x0 + (velocity + w * x0) * t) * Math.exp(-w * t);
  const s = w * Math.sqrt(damping ** 2 - 1), r1 = -damping * w + s, r2 = -damping * w - s, b = (velocity - r1 * x0) / (r2 - r1);
  return to + (x0 - b) * Math.exp(r1 * t) + b * Math.exp(r2 * t);
}

/** Start delay of item i of n: `each` seconds apart, from the 'start', 'end' or 'center'. */
export function stagger(i, n, {each = 0.06, from = 'start'} = {}) {
  const order = from === 'end' ? n - 1 - i : from === 'center' ? Math.abs(i - (n - 1) / 2) : i;
  return order * each;
}

/** How strongly a moment is felt at t: 1 on a hit, fading over `decay` seconds, rising over `attack` before it. */
export function pulse(t, hits, {attack = 0.03, decay = 0.35} = {}) {
  let best = 0;
  for (const h of hits) {
    const d = t - h;
    if (d < -attack || d > decay * 6) continue;
    best = Math.max(best, d < 0 ? 1 + d / attack : Math.exp((-3 * d) / decay));
  }
  return best;
}

/** Seeded gradient noise, about -1..1: n1(x), n2(x, y), n3(x, y, z), fbm(x, y, {octaves}), curl(x, y) -> [vx, vy]. */
export function createNoise(seed) {
  const rng = createRng(seed), p = Array.from({length: 256}, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = rng.int(0, i); [p[i], p[j]] = [p[j], p[i]]; }
  const at = (i) => p[i & 255], fade = (x) => x * x * x * (x * (x * 6 - 15) + 10);
  const grad = (h, x, y, z) => { const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
  function n3(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = fade(fx), v = fade(fy), w = fade(fz);
    const corner = (i, j, k) => grad(at(at(at(X + i) + Y + j) + Z + k) & 15, fx - i, fy - j, fz - k);
    const face = (k) => lerp(lerp(corner(0, 0, k), corner(1, 0, k), u), lerp(corner(0, 1, k), corner(1, 1, k), u), v);
    return lerp(face(0), face(1), w);
  }
  const n2 = (x, y) => n3(x, y, 0.37), n1 = (x) => n3(x, 0.71, 0.37);   // off the lattice, where noise is always 0
  function fbm(x, y, {octaves = 4, gain = 0.5, scale = 2} = {}) {
    let sum = 0, amp = 1, total = 0, f = 1;
    for (let o = 0; o < octaves; o++) { sum += amp * n3(x * f, y * f, 0.37 + o * 7.13); total += amp; amp *= gain; f *= scale; }
    return sum / total;
  }
  const curl = (x, y, e = 0.01) => [(n2(x, y + e) - n2(x, y - e)) / (2 * e), -(n2(x + e, y) - n2(x - e, y)) / (2 * e)];
  return {n1, n2, n3, fbm, curl};
}

/**
 * Particles whose place at any moment comes from a formula: launch speed, gravity, air drag and a drift.
 * spawn(rng, i) returns {at, life, x, y, z, vx, vy, vz, ...anything}; missing numbers are 0, life is required.
 * at(t) lists the particles alive at t as {i, age, k (0..1 of its life), x, y, z, p (what spawn returned)}.
 * drag is per second: 0 flies like a stone, 3 like confetti. gravity is [x, y, z] in your units per s².
 */
export function createParticles({seed, count, spawn, gravity = [0, 0, 0], drag = 0}) {
  const rng = createRng(seed), axes = ['x', 'y', 'z'];
  const all = Array.from({length: count}, (_, i) => {
    const p = {at: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ...spawn(createRng(rng.int(0, 0xfffffffe)), i)};
    if (!(p.life > 0)) throw new RangeError('every particle needs a life above 0 seconds.');
    return p;
  });
  return {all, at(t) {
    const alive = [];
    all.forEach((p, i) => {
      const age = t - p.at;
      if (age < 0 || age >= p.life) return;
      const out = {i, age, k: age / p.life, p};
      const kd = p.drag ?? drag, d = kd > 0 ? (1 - Math.exp(-kd * age)) / kd : age;   // seconds of flight left after drag
      axes.forEach((a, n) => { out[a] = p[a] + p[`v${a}`] * d + gravity[n] * (kd > 0 ? (age - d) / kd : age * age / 2); });
      alive.push(out);
    });
    return alive;
  }};
}

/**
 * A simulation that has to be stepped (cloth, flocks, stacking) made seekable: it is replayed in fixed steps from
 * the nearest earlier checkpoint, always in the same order, so any frame comes out the same.
 * init() returns plain data (numbers, arrays, typed arrays); step(state, t, dt) changes or returns it, using no
 * clock and no random of its own (keep a seed in the state). Read the state from at(t); do not change it.
 */
export function createStepper({init, step, hz = 120, keep = 1}) {
  const every = Math.max(1, Math.round(keep * hz)), saved = [structuredClone(init())];
  let last = {n: 0, state: structuredClone(saved[0])};
  return {at(t) {
    const target = Math.max(0, Math.floor(t * hz + 1e-6));
    if (target < last.n) { const c = Math.min(saved.length - 1, Math.floor(target / every)); last = {n: c * every, state: structuredClone(saved[c])}; }
    while (last.n < target) {
      last.state = step(last.state, last.n / hz, 1 / hz) ?? last.state;
      last.n += 1;
      if (last.n % every === 0 && saved.length === last.n / every) saved.push(structuredClone(last.state));
    }
    return last.state;
  }};
}

/** Distance at which a width x height subject fills `fill` of the frame (a perspective camera's vertical fov in degrees). */
export function fitDistance({width, height, fov, aspect, fill = 0.7}) {
  const half = Math.tan((fov * Math.PI) / 360);
  return Math.max(height / (2 * half * fill), width / (2 * half * aspect * fill));
}

/** Camera breathing or a hit shake: small [x, y, roll] offsets from seeded noise, times your own strength. */
export function createShake(seed) {
  const n = createNoise(seed);
  return (t, {hz = 1, size = 1} = {}) => [n.n2(t * hz, 0.5) * size, n.n2(t * hz, 40.5) * size, n.n2(t * hz, 80.5) * size];
}

/** The box text may use. 9:16 keeps clear of the app's own buttons: 14 % top, 35 % bottom, 90 px of 1080 at the sides. */
export function safeBox(width, height) {
  const tall = height / width > 1.5, x = tall ? (width * 90) / 1080 : width * 0.1;
  const top = height * (tall ? 0.14 : 0.1), bottom = height * (tall ? 0.65 : 0.9);
  return {x, y: top, width: width - 2 * x, height: bottom - top};
}

/**
 * The largest size at which text fits a box, with its lines balanced. font(px) returns the CSS font string.
 * A one-letter word stays with the next one (Polish "w domu"); "\n" starts a line of its own.
 * Load the font before calling: await document.fonts.load(font(40), text). Returns {size, lines, lineHeight, width, height}.
 */
export function fitText(ctx, text, {font, width, height = Infinity, max = 400, min = 8, leading = 1.1, maxLines = Infinity}) {
  const glued = String(text).replace(/(^|[ \n])([^\s\d]) (?=\S)/gu, '$1$2\u00a0').replace(/(^|[ \n\u00a0])([^\s\d]) (?=\S)/gu, '$1$2\u00a0');
  const breakAt = (limit) => glued.split('\n').flatMap((row) => {
    const lines = [];
    for (const word of row.split(' ')) {
      const joined = lines.length ? `${lines.at(-1)} ${word}` : word;
      if (lines.length && ctx.measureText(joined).width <= limit) lines[lines.length - 1] = joined; else lines.push(word);
    }
    return lines;
  });
  const widest = (lines) => Math.max(...lines.map((l) => ctx.measureText(l).width));
  const wrap = (size) => {
    ctx.font = font(size);
    const lines = breakAt(width);
    return widest(lines) <= width && lines.length <= maxLines && lines.length * size * leading <= height ? lines : null;
  };
  let lo = min, hi = max;
  if (!wrap(min)) throw new RangeError(`"${text}" does not fit ${Math.round(width)} px even at ${min} px: shorten it or give it more room.`);
  while (hi - lo > 0.5) { const mid = (lo + hi) / 2; if (wrap(mid)) lo = mid; else hi = mid; }
  const size = Math.floor(lo);
  let lines = wrap(size);
  // Balance: the narrowest limit that keeps the number of lines, so no line is left with one short word.
  let a = width / lines.length / 2, b = width;
  while (b - a > 1) { const mid = (a + b) / 2, l = breakAt(mid); if (l.length <= lines.length && widest(l) <= width) b = mid; else a = mid; }
  lines = breakAt(b);
  return {size, lines, lineHeight: size * leading, width: widest(lines), height: lines.length * size * leading};
}

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const hex = (c) => { if (!/^#[0-9a-f]{6}$/i.test(c)) throw new RangeError(`"${c}" is not a #rrggbb colour.`); return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); };
const lab = (c) => {
  const [r, g, b] = hex(c).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};

/** A #rrggbb colour as OKLab [lightness 0..1, green-red, blue-yellow]: distances in it are close to what the eye sees. */
export const okLab = (c) => lab(c);

/** Back from OKLab to #rrggbb. A colour outside sRGB loses strength until it fits, and keeps its lightness and hue. */
export function okHex([L, p, q]) {
  for (let k = 1; ; k -= 0.05) {
    const a = p * Math.max(0, k), b = q * Math.max(0, k);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (k <= 0 || rgb.every((v) => v > -0.002 && v < 1.002)) return `#${rgb.map((v) => Math.round(clamp(toSrgb(clamp(v))) * 255).toString(16).padStart(2, '0')).join('')}`;
  }
}

/** Mix two #rrggbb colours the way the eye does (OKLab): no grey mud between blue and yellow. */
export function mixColor(a, b, k) {
  const A = lab(a), B = lab(b);
  return okHex(A.map((v, i) => lerp(v, B[i], k)));
}
