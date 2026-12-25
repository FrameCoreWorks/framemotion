// FrameMotion's player for the Bot Avatar engine: one object character with eyes (open-bot-avatar, MIT, Dominik
// Scholz, used unchanged from node_modules) acted out on a film of cues, drawn as a pure function of time.
// Original FrameCore Works code (Apache-2.0). FrameMotion's builder bundles this file with the package and puts
// the film spec in window.BOT_SPEC.
//
// Every frame asks the package for the bot's SVG at that moment (its pose model has no clock and no Math.random)
// and paints it onto the canvas: state and mood changes ease in with the package's own motion blend; look, turn,
// place and colours ease from one cue to the next on our own tracks. Three states are ours (talking, listening,
// nodding), written against the package's state interface; talking follows a voice envelope and opens a mouth
// that this player draws under the eyes, in the eyes' own projection.
import {avatarFrame, renderAvatarSvg} from 'open-bot-avatar';
import {glass} from 'open-bot-avatar/materials/glass';
import {fluffy} from 'open-bot-avatar/materials/fluffy';
import {clay, feet} from './clay.js';
// The package's own canvas painter (dist/dom/paint.js), which its live avatars use for the glass and fluffy
// materials. It is not a public entry point: FrameMotion's builder aliases this name to the pinned file, and the
// engine test renders both materials, so a package update that moves it fails there, not in a delivery.
import {mountCanvas, paintCanvas} from 'open-bot-avatar-internal-paint';

const SPEC = window.BOT_SPEC;
const {width: W, height: H, fps, seconds} = SPEC;
const def = SPEC.avatar;
const cues = SPEC.film.cues;
// The builder may override the file's length. Only now is the last drawable time known.
const lastTime = (Math.round(seconds * fps) - 1) / fps;
for (const c of cues) if (c.t > lastTime + 1e-6)
  throw new RangeError(`bot-avatar: cue ${c.i + 1} at ${c.t}s is past the last frame at ${lastTime}s`);
const BLEND = SPEC.blend;
const RAD = Math.PI / 180;

// ---- voice envelope -------------------------------------------------------------------------------------------
const voice = SPEC.voice;
function envelope(t) {
  if (!voice || !voice.values.length) return 0;
  const x = Math.max(0, t) * voice.rate, i = Math.floor(x), f = x - i;
  const a = voice.values[Math.min(i, voice.values.length - 1)] ?? 0, b = voice.values[Math.min(i + 1, voice.values.length - 1)] ?? 0;
  return a + (b - a) * f;
}

// ---- our own states (the package's experimental state interface; the six built-in names are stable) -----------
const OWN = {
  talking: {
    id: 'talking',
    pose: (ctx) => {
      const r = ctx.rest(), e = envelope(ctx.time);
      return {...r, sy: r.sy * (1 + 0.07 * e), sx: r.sx * (1 - 0.035 * e), lift: r.lift - 3 * e, roll: r.roll + 1.5 * e * Math.sin(ctx.time * 6.3)};
    },
  },
  listening: {
    id: 'listening',
    pose: (ctx) => {
      const r = ctx.rest(1.3);
      return {...r, roll: r.roll + 6 + ctx.wave(4) * 1.5, squintL: 0.25, squintR: 0.25, lift: r.lift + ctx.wave(2.2) * 0.6};
    },
  },
  nodding: {
    id: 'nodding',
    pose: (ctx) => {
      const r = ctx.rest(), age = ctx.stateAge ?? 0;
      const nod = Math.max(0, Math.sin(age * Math.PI / 0.38)) * Math.exp(-((age % 1.6) / 1.2));
      return {...r, pitch: r.pitch + 0.22 * nod, lift: r.lift + 1.2 * nod, squintL: 0.15 * nod, squintR: 0.15 * nod};
    },
  },
};
const stateValue = (name) => OWN[name] ?? name;

// ---- state and mood changes -------------------------------------------------------------------------------------
const changes = [{t: 0, state: 'idle', mood: 'neutral'}];
for (const c of cues) {
  if (c.state === undefined && c.mood === undefined) continue;
  const last = changes[changes.length - 1];
  const next = {t: c.t, state: c.state ?? last.state, mood: c.mood ?? last.mood};
  if (c.t === last.t) Object.assign(last, next); else changes.push(next);
}
// a state's age runs on through mood changes; it starts again only when the state itself changes
changes.forEach((c, i) => { c.start = i > 0 && c.state === changes[i - 1].state ? changes[i - 1].start : c.t; });
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeInOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function stateAt(t) {
  let k = 0;
  while (k + 1 < changes.length && changes[k + 1].t <= t) k++;
  const cur = changes[k];
  const out = {state: cur.state, mood: cur.mood, stateAge: t - cur.start, talk: cur.state === 'talking' ? 1 : 0};
  if (k > 0 && BLEND > 0 && t - cur.t < BLEND) {
    const prev = changes[k - 1], b = smooth((t - cur.t) / BLEND);
    out.motionBlend = {from: {state: stateValue(prev.state), mood: prev.mood, age: cur.t - prev.start}, t: b};
    out.talk = (cur.state === 'talking' ? b : 0) + (prev.state === 'talking' ? 1 - b : 0);
  }
  return out;
}

// ---- eased tracks: each cue sets a target, reached over its `ease` seconds from wherever the value was ----------
function track(initial, pick, ease) {
  const keys = [];
  for (const c of cues) { const v = pick(c); if (v !== undefined) keys.push({t: c.t, v, ease: c.ease ?? ease}); }
  return (t) => {
    let from = initial, to = initial, start = 0, len = 0;
    for (const k of keys) {
      if (k.t > t) break;
      from = lerpAt(from, to, start, len, k.t);
      to = k.v; start = k.t; len = k.ease;
    }
    return lerpAt(from, to, start, len, t);
  };
}
function lerpAt(a, b, start, len, t) {
  const p = len > 0 ? easeInOut((t - start) / len) : 1;
  return a.map((v, i) => v + (b[i] - v) * p);
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

const place0 = SPEC.place;
// look [x, y] turns the eyes and body there (weight 1); look null keeps that direction and lets the weight fall to 0
const lookTargets = new Map();
{ let last = [0, 0]; for (const c of cues) if (c.look !== undefined) { if (c.look) last = c.look; lookTargets.set(c, c.look ? [...c.look, 1] : [...last, 0]); } }
const look = track([0, 0, 0], (c) => lookTargets.get(c), 0.3);
const turn = track([0, 0], (c) => (c.turn ? [c.turn.yaw ?? 0, c.turn.pitch ?? 0] : undefined), 0.6);
const place = track([place0.x, place0.y, place0.size], (c) => (c.place ? [c.place.x ?? place0.x, c.place.y ?? place0.y, c.place.size ?? place0.size] : undefined), 0.8);
const color = track(rgb(SPEC.color), (c) => (c.color ? rgb(c.color) : undefined), 0.5);
const eyeColor = track(rgb(SPEC.eyeColor), (c) => (c.eye_color ? rgb(c.eye_color) : undefined), 0.5);

// ---- the mouth: drawn by this player in the eyes' own projection, under the eye pair -----------------------------
/** The mouth as a rounded rectangle in definition units and the eyes' mean matrix (inside the root), or null. */
function mouthOf(frame, open) {
  const eyes = frame.shapes.filter((s) => s.kind === 'eye');
  if (eyes.length !== 2) return null;
  const m = eyes[0].matrix.map((v, i) => (v + eyes[1].matrix[i]) / 2);
  const pills = eyes.map((e) => e.mark).filter((mk) => mk.shape === 'pill');
  const cx = pills.length === 2 ? (pills[0].x + pills[0].width / 2 + pills[1].x + pills[1].width / 2) / 2 : def.eyes.x;
  const ew = pills.length ? pills[0].width : 5.8 * def.eyes.scale;
  const w = def.eyes.spacing * 0.75 * (1 - 0.25 * open);
  const h = ew * 0.45 + open * ew * 1.7;
  return {m, x: cx - w / 2, y: def.eyes.y + ew * 1.75, w, h, r: Math.min(w, h) / 2};
}
const f3 = (v) => +v.toFixed(3);
const mouthSvg = (mo, ink) => `<g transform="matrix(${mo.m.map(f3).join(' ')})"><rect x="${f3(mo.x)}" y="${f3(mo.y)}" width="${f3(mo.w)}" height="${f3(mo.h)}" rx="${f3(mo.r)}" fill="${ink}"/></g>`;
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

// ---- drawing ---------------------------------------------------------------------------------------------------
const canvas = document.getElementById('c');
canvas.width = W; canvas.height = H;
const g = canvas.getContext('2d');
const bg = SPEC.background === 'none' ? null : SPEC.background;
const MATERIAL = {glass, fluffy}[SPEC.material] ?? null;
const showMouth = (talk) => SPEC.mouth === 'always' || (SPEC.mouth === 'auto' && talk > 0);

/** The package's options for the moment t, and what the player adds (ink, mouth opening). */
function optionsAt(t) {
  const s = stateAt(t);
  const [gx, gy, gw] = look(t), [yaw, pitch] = turn(t);
  const ink = hex(eyeColor(t));
  const options = {
    time: t, state: stateValue(s.state), mood: s.mood, stateAge: s.stateAge, color: hex(color(t)), eyeColor: ink, depth: SPEC.depth,
    ...(s.motionBlend ? {motionBlend: s.motionBlend} : {}),
    ...(gw > 0.001 ? {gaze: {x: gx, y: gy, weight: Math.min(1, gw)}} : {}),
    ...(Math.abs(yaw) + Math.abs(pitch) > 0.001 ? {view: {yaw: yaw * RAD, pitch: pitch * RAD}} : {}),
  };
  return {options, ink, talk: s.talk, open: s.talk > 0 ? Math.min(1, envelope(t)) * s.talk : 0};
}

/** The flat bot at t as an SVG string (200-unit box around its own 0..100 box, so ribbons and turns fit). */
function svgAt(t, eyes = true) {
  const {options, ink: own, talk, open} = optionsAt(t), ink = eyes ? own : options.color;
  options.eyeColor = ink;
  let svg = renderAvatarSvg(def, options);
  if (showMouth(talk)) {
    const mo = mouthOf(avatarFrame(def, options), open);
    if (mo) svg = svg.replace(/<\/g><\/svg>\s*$/, () => mouthSvg(mo, ink) + '</g></svg>');   // inside the root group
  }
  return svg.replace('viewBox="0 0 100 100"', 'viewBox="-50 -50 200 200" width="400" height="400"');
}

/** A photo studio in the bot's own colour: a wall that curves into the floor, a lamp above, a pool of light where it stands. */
function studio(t) {
  const own = color(t), tone = (white, dark) => (a = 1) => { const c = own.map((v) => Math.round((v + (255 - v) * white) * dark)); return `rgba(${c},${a})`; };
  const [px, , size] = place(t), floor = Math.min(0.97, place0.y + 0.2), wall = g.createLinearGradient(0, 0, 0, H);
  // eased between the stops, so no edge shows where one tone turns into the next
  const stops = [[0, 0.52, 0.80], [floor * 0.62, 0.70, 0.98], [floor * 0.97, 0.60, 0.88], [Math.min(0.99, floor * 1.14), 0.74, 1], [1, 0.60, 0.90]];
  for (let i = 0; i < stops.length - 1; i++) for (let k = 0; k <= 8; k++) {
    const [a, b] = [stops[i], stops[i + 1]], e = smooth(k / 8);
    wall.addColorStop(a[0] + (b[0] - a[0]) * k / 8, tone(a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e)());
  }
  g.fillStyle = wall; g.fillRect(0, 0, W, H);
  const R = Math.min(W, H) * (0.5 + 0.5 * size), glow = g.createRadialGradient(px * W, H * place0.y * 0.86, 0, px * W, H * place0.y * 0.86, R);
  for (const [at, a] of [[0, 0.62], [0.35, 0.40], [0.7, 0.12], [1, 0]]) glow.addColorStop(at, tone(0.93, 1)(a));
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
}
function clear(t = 0) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  if (bg === 'studio') studio(t);
  else if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
}

const picture = async (svg) => { const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode(); return img; };
let standing = null;   // where the bot's own bottom edge is when it only stands there, in the units of its 200-unit box
async function footline() {
  const c = new OffscreenCanvas(400, 400), k = c.getContext('2d');
  k.drawImage(await picture(renderAvatarSvg(def, {time: 0, depth: SPEC.depth}).replace('viewBox="0 0 100 100"', 'viewBox="-50 -50 200 200" width="400" height="400"')), 0, 0, 400, 400);
  return (feet(k.getImageData(0, 0, 400, 400)) + 1) / 2;
}
async function drawClay(t, x0, y0, unit, middle) {
  standing ??= await footline();
  const rest = y0 + standing * unit;
  // only the part of the bot's 200-unit box that is on the canvas
  const left = Math.max(0, Math.floor(x0)), top = Math.max(0, Math.floor(y0)), size = 200 * unit;
  const w = Math.min(W, Math.ceil(x0 + size)) - left, h = Math.min(H, Math.ceil(y0 + size)) - top;
  clear(t);
  if (w < 2 || h < 2) return;
  const crop = async (svg) => {
    const c = new OffscreenCanvas(w, h), k = c.getContext('2d', {willReadFrequently: true});
    k.imageSmoothingQuality = 'high';
    k.drawImage(await picture(svg), x0 - left, y0 - top, size, size);
    return [c, k, k.getImageData(0, 0, w, h)];
  };
  const [[, , body], [c, k, full]] = [await crop(svgAt(t, false)), await crop(svgAt(t))];
  // the shadow stays on the floor: sharp and dark when the bot stands, wide and pale when it is in the air
  const low = feet(body), air = Math.max(0, Math.min(1, (rest - (top + low)) / (30 * unit)));
  if (low >= 0) {
    const rx = (30 + 14 * air) * unit, ry = (4.5 + 2 * air) * unit, dark = 0.34 * (1 - 0.65 * air);
    g.save();
    g.translate(middle + 3 * unit, rest + 0.5 * unit);
    g.scale(1, ry / rx);
    const soft = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    for (const [at, a] of [[0, 1], [0.3, 0.86], [0.55, 0.5], [0.8, 0.14], [1, 0]]) soft.addColorStop(at, `rgba(20,16,30,${dark * a})`);
    g.fillStyle = soft;
    g.fillRect(-rx, -rx, 2 * rx, 2 * rx);
    g.restore();
  }
  k.putImageData(clay(body, full, unit), 0, 0);
  g.drawImage(c, left, top);
}

const host = document.createElement('div');
async function draw(t) {
  const [px, py, size] = place(t);
  const unit = Math.min(W, H) * size / 100;   // canvas pixels per definition unit
  const ox = px * W - 50 * unit, oy = py * H - 50 * unit;   // where the bot's 0..100 box starts
  if (SPEC.material === 'clay') return drawClay(t, ox - 50 * unit, oy - 50 * unit, unit, px * W);
  if (!MATERIAL) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgAt(t));
    await img.decode();
    clear(t);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, ox - 50 * unit, oy - 50 * unit, 200 * unit, 200 * unit);
    return;
  }
  // glass or fluffy: the package's canvas painter on a fresh surface each frame (nothing carries over)
  const {options, ink, talk, open} = optionsAt(t);
  const px100 = unit * 100;
  const frame = avatarFrame(def, {...options, size: px100});
  const surface = mountCanvas(host, 'fm', def, SPEC.depth);
  paintCanvas(surface, frame, px100, frame.color, ink, MATERIAL);
  const dpr = window.devicePixelRatio || 1;
  clear(t);
  g.imageSmoothingQuality = 'high';
  g.drawImage(surface.canvas, ox + surface.left / dpr, oy + surface.top / dpr, surface.canvas.width / dpr, surface.canvas.height / dpr);
  if (showMouth(talk)) {
    const mo = mouthOf(frame, open);
    if (mo) {
      const m = mul(frame.root, mo.m);
      g.setTransform(unit * m[0], unit * m[1], unit * m[2], unit * m[3], ox + unit * m[4], oy + unit * m[5]);
      g.fillStyle = ink;
      g.beginPath();
      g.roundRect(mo.x, mo.y, mo.w, mo.h, mo.r);
      g.fill();
    }
  }
}

// The material's WebGL canvas only ever grows, and a frame drawn on a larger one differs by a few pixels. One
// throwaway paint at the film's largest size makes it that size before any frame, so frames repeat in any order.
if (MATERIAL) {
  const largest = Math.max(place0.size, ...cues.filter((c) => c.place?.size !== undefined).map((c) => c.place.size));
  const px100 = Math.min(W, H) * largest;
  paintCanvas(mountCanvas(host, 'warm', def, SPEC.depth), avatarFrame(def, {time: 0, size: px100, depth: SPEC.depth}), px100, SPEC.color, SPEC.eyeColor, MATERIAL);
}

window.FILM_INFO = {W, H, FPS: fps, frames: Math.round(seconds * fps)};
window.botSvgAt = svgAt;   // the flat picture at t as an SVG string, for the tests and a still export
window.renderFrameAt = (t) => draw(Math.max(0, t));
