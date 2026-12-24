// FrameMotion's Excalidraw way: a drawing saved from Excalidraw (.excalidraw JSON) drawn on stroke by stroke, the way a
// hand draws it on a whiteboard, as a pure function of time. Original FrameCore Works code (Apache-2.0), inspired by
// Excalidraw (excalidraw/excalidraw, MIT): its element model, the rough.js options it derives from an element (seed,
// roughness, stroke width, fill style, dashes, rounded corners), its arrowheads and its perfect-freehand settings for
// free drawing follow Excalidraw's packages/element/src/shape.ts at commit a0d99e7 so a file looks as it does there.
// Libraries: rough.js 4.6.4 and perfect-freehand 1.2.0 (both MIT) from the engines folder; Excalifont (OFL).
//
// Settings (?params= JSON): width, height, length (seconds; 0 = the drawing's own pace), background (#rrggbb),
// ground (board: grained paper under a lamp and a pen that draws; plain: the flat colour, no pen), camera (auto, whole,
// close: close follows the pen and shows the whole drawing at the end; auto takes it when the drawing fills little of the frame).
// window.renderFrame(t) draws the frame at t seconds; window.FILM_INFO reports size, fps and length.
import rough from '/node_modules/roughjs/bundled/rough.esm.js';
import { getStroke } from '/node_modules/perfect-freehand/dist/esm/index.js';

const FPS = 30, LEAD = 0.4, HOLD = 1.5, GAP = 0.08;
let given = {};
try { given = JSON.parse(new URLSearchParams(location.search).get('params') || '{}'); } catch { given = {}; }
const W = given.width || 1920, H = given.height || 1080;
const canvas = document.getElementById('sketch');
canvas.width = W; canvas.height = H; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
const g = canvas.getContext('2d');

// ---- fonts: Excalidraw's font families mapped to the faces this engine carries ------------------------------------
const FACES = [
  ['Excalifont', '/_build/fonts/excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2', 'U+20-7e,U+a0-ff,U+131,U+152-153,U+2bc,U+2c6,U+2da,U+2dc,U+304,U+308,U+2013-2014,U+2018-201a,U+201c-201e,U+2020,U+2022,U+2024-2026,U+2030,U+2039-203a,U+20ac,U+2122,U+2212'],
  ['Excalifont', '/_build/fonts/excalifont/Excalifont-Regular-be310b9bcd4f1a43f571c46df7809174.woff2', 'U+100-130,U+132-137,U+139-149,U+14c-151,U+154-17e,U+192,U+1fc-1ff,U+218-21b,U+237,U+1e80-1e85,U+1ef2-1ef3,U+2113'],
  ['FM Inter', '/_build/fonts/inter/Inter-Regular.ttf', null],
];
for (const [family, url, unicodeRange] of FACES) {
  try { const f = new FontFace(family, `url(${url})`, unicodeRange ? { unicodeRange } : {}); await f.load(); document.fonts.add(f); }
  catch { console.warn(`excalidraw sketch: font ${url} not found`); }
}
// 1 Virgil, 5 Excalifont, 6 Nunito, 7 Lilita One, 8 Comic Shanns: hand-drawn faces -> Excalifont; 2 Helvetica, 3 Cascadia,
// 9 Liberation Sans -> Inter (FrameMotion's bundled sans)
const familyOf = (id) => ([2, 3, 9].includes(id) ? "'FM Inter', sans-serif" : "'Excalifont', 'FM Inter', sans-serif");

// ---- the drawing --------------------------------------------------------------------------------------------------
const file = await (await fetch('/_build/scene.excalidraw')).json();
if (file.type !== 'excalidraw' || !Array.isArray(file.elements)) throw new Error('not an Excalidraw file: type "excalidraw" and elements are required');
const SKIP = new Set(['frame', 'magicframe', 'selection', 'embeddable', 'iframe']);
const all = file.elements.filter((e) => !e.isDeleted && !SKIP.has(e.type));
const byId = new Map(all.map((e) => [e.id, e]));
// order: Excalidraw's z-order, but a text bound to a shape is written right after its shape
const order = [];
for (const e of all) {
  if (e.type === 'text' && e.containerId && byId.has(e.containerId)) continue;
  order.push(e);
  for (const t of all) if (t.type === 'text' && t.containerId === e.id) order.push(t);
}
const background = given.background || file.appState?.viewBackgroundColor || '#ffffff';
const images = new Map();
for (const [id, f] of Object.entries(file.files ?? {})) {
  if (typeof f?.dataURL !== 'string' || !f.dataURL.startsWith('data:image/')) continue;
  const img = new Image(); img.src = f.dataURL;
  try { await img.decode(); images.set(id, img); } catch { console.warn(`excalidraw sketch: image ${id} could not be decoded`); }
}

// ---- geometry, once: rough.js drawables (seeded per element, so the same file always draws the same lines) --------
const gen = rough.generator();
const svgNS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(svgNS, 'svg'); svg.style.position = 'absolute'; svg.style.width = '0'; svg.style.height = '0';
document.body.appendChild(svg);
const penAt = (p, l) => { if (!p.el) { p.el = document.createElementNS(svgNS, 'path'); p.el.setAttribute('d', p.d); svg.appendChild(p.el); } const q = p.el.getPointAtLength(l); return [q.x, q.y]; };
const lengthOf = (d) => { const p = document.createElementNS(svgNS, 'path'); p.setAttribute('d', d); svg.appendChild(p); const l = p.getTotalLength(); p.remove(); return l || 1; };
const isTransparent = (c) => !c || c === 'transparent' || /^#[0-9a-f]{6}00$/i.test(c) || /^#[0-9a-f]{3}0$/i.test(c);
const ROUGHNESS_CARTOONIST = 2;
const adjustRoughness = (e, linear) => {
  const max = Math.max(e.width, e.height), min = Math.min(e.width, e.height);
  if ((min >= 20 && max >= 50) || (min >= 15 && e.roundness && e.type !== 'diamond') || (linear && max >= 50)) return e.roughness;
  return Math.min(e.roughness / (max < 10 ? 3 : 2), 2.5);
};
const roughOptions = (e, continuous = false) => {
  const sw = e.strokeWidth ?? 2, solid = (e.strokeStyle ?? 'solid') === 'solid';
  const o = {
    seed: e.seed || 1, disableMultiStroke: !solid, strokeWidth: solid ? sw : sw + 0.5, fillWeight: sw / 2, hachureGap: sw * 4,
    roughness: adjustRoughness(e, e.type === 'line' || e.type === 'arrow'), stroke: e.strokeColor || '#1e1e1e',
    preserveVertices: continuous || (e.roughness ?? 1) < ROUGHNESS_CARTOONIST,
  };
  if (e.strokeStyle === 'dashed') o.strokeLineDash = [8, 8 + sw];
  if (e.strokeStyle === 'dotted') o.strokeLineDash = [1.5, 6 + sw];
  if (['rectangle', 'diamond', 'ellipse'].includes(e.type) || ((e.type === 'line') && isLoop(e.points))) {
    o.fillStyle = e.fillStyle || 'hachure'; o.fill = isTransparent(e.backgroundColor) ? undefined : e.backgroundColor;
    if (e.type === 'ellipse') o.curveFitting = 1;
  }
  return o;
};
const isLoop = (pts) => pts && pts.length > 2 && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 8;
const cornerRadius = (x, e) => {
  if (!e.roundness) return 0;
  if (e.roundness.type === 1 || e.roundness.type === 2) return x * 0.25;   // legacy and proportional
  const fixed = e.roundness.value ?? 32;
  return x <= fixed / 0.25 ? x * 0.25 : fixed;
};
// Arrowheads as Excalidraw draws them by default: two strokes, 25 units long (shorter on a short last segment) at 20 deg
const arrowhead = (pts, at, kind, e) => {
  if (!kind) return [];
  const [tip, prev] = at === 'end' ? [pts.at(-1), pts.at(-2)] : [pts[0], pts[1]];
  const seg = Math.hypot(tip[0] - prev[0], tip[1] - prev[1]); if (!seg) return [];
  const ux = (tip[0] - prev[0]) / seg, uy = (tip[1] - prev[1]) / seg;
  const full = kind === 'arrow' ? 25 : 15, size = Math.min(full, seg * (kind === 'arrow' ? 0.75 : 0.5));
  const ang = (kind === 'arrow' ? (size < full ? 20 + 10 * Math.min(1, (full - size) / 15) : 20) : 25) * Math.PI / 180;
  const side = (s) => [tip[0] - size * (ux * Math.cos(ang) - s * uy * Math.sin(ang)), tip[1] - size * (uy * Math.cos(ang) + s * ux * Math.sin(ang))];
  const o = { ...roughOptions(e), roughness: Math.min(1, e.roughness ?? 1), disableMultiStroke: true, preserveVertices: true }; delete o.strokeLineDash;
  const [a, b] = [side(1), side(-1)];
  if (kind === 'arrow') return [gen.linearPath([a, tip, b], o)];
  if (kind === 'bar') { const n = [-uy, ux], h = size / 2; return [gen.line(tip[0] + n[0] * h, tip[1] + n[1] * h, tip[0] - n[0] * h, tip[1] - n[1] * h, o)]; }
  if (kind === 'dot' || kind === 'circle' || kind === 'circle_outline') return [gen.circle(tip[0] - ux * 6, tip[1] - uy * 6, 12, { ...o, fill: kind === 'circle_outline' ? background : e.strokeColor, fillStyle: 'solid' })];
  return [gen.polygon([tip, a, b], { ...o, fill: kind.endsWith('_outline') ? background : e.strokeColor, fillStyle: 'solid' })];   // triangle and the rest
};
const pathsOf = (drawables) => drawables.flatMap((dr) => gen.toPaths(dr)).map((p) => ({ ...p, length: lengthOf(p.d), stroked: p.stroke && p.stroke !== 'none' }));

const items = order.map((e) => {
  const w = e.width || 0, h = e.height || 0, item = { e, cx: e.x + w / 2, cy: e.y + h / 2 };
  if (e.type === 'rectangle') {
    const r = cornerRadius(Math.min(w, h), e);
    item.paths = pathsOf([r ? gen.path(`M ${r} 0 L ${w - r} 0 Q ${w} 0, ${w} ${r} L ${w} ${h - r} Q ${w} ${h}, ${w - r} ${h} L ${r} ${h} Q 0 ${h}, 0 ${h - r} L 0 ${r} Q 0 0, ${r} 0`, roughOptions(e, true)) : gen.rectangle(0, 0, w, h, roughOptions(e))]);
  } else if (e.type === 'diamond') {
    item.paths = pathsOf([gen.polygon([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]], roughOptions(e))]);
  } else if (e.type === 'ellipse') {
    item.paths = pathsOf([gen.ellipse(w / 2, h / 2, w, h, roughOptions(e))]);
  } else if (e.type === 'line' || e.type === 'arrow') {
    const pts = e.points.map(([x, y]) => [x, y]), o = roughOptions(e);
    const body = e.roundness && pts.length > 2 ? gen.curve(pts, o) : isLoop(pts) && e.type === 'line' ? gen.polygon(pts, o) : gen.linearPath(pts, o);
    item.paths = pathsOf([body, ...arrowhead(pts, 'start', e.startArrowhead, e), ...arrowhead(pts, 'end', e.endArrowhead, e)]);
  } else if (e.type === 'freedraw') {
    item.points = e.simulatePressure || !e.pressures?.length ? e.points : e.points.map(([x, y], i) => [x, y, e.pressures[i] ?? 0.5]);
    item.length = item.points.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - item.points[i - 1][0], p[1] - item.points[i - 1][1]) : 0), 0);
  } else if (e.type === 'text') {
    item.lines = String(e.text ?? '').split('\n'); item.chars = item.lines.reduce((s, l) => s + [...l].length, 0);
  } else if (e.type === 'image') {
    item.image = images.get(e.fileId) ?? null;
  }
  if (item.paths) item.length = item.paths.filter((p) => p.stroked).reduce((s, p) => s + p.length, 0) / Math.max(1, (e.strokeStyle ?? 'solid') === 'solid' ? 2 : 1);
  return item;
});

// ---- bounds and framing: the whole drawing inside the frame's safe area, a gentle push-in, never a zoom-out -------
let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
for (const { e } of items) {
  let bx0 = e.x, by0 = e.y, bx1 = e.x + (e.width || 0), by1 = e.y + (e.height || 0);
  if (e.points?.length) { const xs = e.points.map((p) => e.x + p[0]), ys = e.points.map((p) => e.y + p[1]); bx0 = Math.min(...xs); bx1 = Math.max(...xs); by0 = Math.min(...ys); by1 = Math.max(...ys); }
  const pad = (e.strokeWidth || 2) * 3 + (e.type === 'arrow' ? 14 : 0);
  x0 = Math.min(x0, bx0 - pad); y0 = Math.min(y0, by0 - pad); x1 = Math.max(x1, bx1 + pad); y1 = Math.max(y1, by1 + pad);
}
if (!items.length) { x0 = 0; y0 = 0; x1 = 100; y1 = 100; }
const tall = H > W;
const safe = tall ? { l: 0.07, r: 0.07, t: 0.12, b: 0.22 } : { l: 0.07, r: 0.07, t: 0.08, b: 0.1 };   // 9:16: clear of a platform's top bar and captions
const boxW = W * (1 - safe.l - safe.r), boxH = H * (1 - safe.t - safe.b);
const SCALE = Math.min(boxW / (x1 - x0), boxH / (y1 - y0));
const CX = W * safe.l + boxW / 2, CY = H * safe.t + boxH / 2, MX = (x0 + x1) / 2, MY = (y0 + y1) / 2;

// ---- camera: a wide drawing in a tall frame fits only as a small strip, so there the camera stays near the pen and the
// whole drawing is the last thing it shows. One view holds the neighbouring elements that fit it together.
const cameraMode = given.camera || 'auto';
const close = cameraMode === 'close' || (cameraMode === 'auto' && items.length > 1 && SCALE * (y1 - y0) < boxH * 0.55);
const REVEAL = close ? 1.1 : 0;

// ---- timeline: each element's time follows how much there is to draw; `length` stretches or squeezes the pace -----
const natural = items.map((it) => {
  if (it.e.type === 'text') return Math.min(1.8, Math.max(0.35, it.chars * 0.035));   // about 28 letters a second
  if (it.e.type === 'image') return 0.6;
  return Math.min(1.3, Math.max(0.3, 0.2 + (it.length || 0) / 2000));
});
const views = [];
if (close) {
  const NEAR = SCALE * 2.3, TOGETHER = SCALE * 1.75;
  const scaleOf = (b) => Math.min(NEAR, boxW / (b[2] - b[0] + 40), boxH / (b[3] - b[1] + 40));
  let box = null;
  for (const it of items) {
    const e = it.e, xs = e.points?.length ? e.points.map((p) => e.x + p[0]) : [e.x, e.x + (e.width || 0)], ys = e.points?.length ? e.points.map((p) => e.y + p[1]) : [e.y, e.y + (e.height || 0)];
    const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const both = box && [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])];
    if (both && scaleOf(both) >= TOGETHER) { box = both; Object.assign(views.at(-1), { box }); } else { box = b; views.push({ first: it, box }); }
  }
  for (const v of views) { v.s = Math.max(SCALE, scaleOf(v.box)); v.x = (v.box[0] + v.box[2]) / 2; v.y = (v.box[1] + v.box[3]) / 2; }
}
const opens = new Set(views.slice(1).map((v) => v.first));   // the pen crosses to a new view with the camera, not ahead of it
const gapBefore = (it) => (opens.has(it) ? 0.5 : GAP);
const drawn = natural.reduce((s, d) => s + d, 0) + items.slice(1).reduce((s, it) => s + gapBefore(it), 0);
const DURATION = Math.max(given.length || 0, 0) || LEAD + drawn + REVEAL + HOLD;
const rate = Math.max(0.05, (DURATION - LEAD - REVEAL - HOLD) / drawn);
let clock = LEAD;
items.forEach((it, i) => { if (i) clock += gapBefore(it) * rate; it.t0 = clock; it.t1 = clock + natural[i] * rate; clock = it.t1; });
const DRAW_END = items.length ? items.at(-1).t1 : LEAD;
if (close) { views.forEach((v, i) => { v.from = i ? v.first.t0 - 0.25 * rate : -1; }); views.push({ from: DRAW_END + 0.55, s: SCALE, x: MX, y: MY }); }
/** The camera at t: its views, eased into each other over 0.9 s by a weighted mean over time. */
const cameraAt = (t) => {
  if (!close) { const u = DRAW_END > LEAD ? ease(Math.min(1, Math.max(0, (t - LEAD) / (DRAW_END - LEAD)))) : 1; return { s: SCALE * (0.94 + 0.06 * u), x: MX, y: MY }; }   // a push-in while it is drawn, then the hold
  let sum = 0, s = 0, x = 0, y = 0;
  for (let i = 0; i < 36; i++) {
    const d = (i + 0.5) / 36 - 0.5, w = 1 + Math.cos(2 * Math.PI * d), at = t + d * 0.9;
    let v = views[0]; for (const o of views) if (at >= o.from) v = o;
    sum += w; s += w * Math.log(v.s); x += w * v.x; y += w * v.y;
  }
  return { s: Math.exp(s / sum), x: x / sum, y: y / sum };
};
window.FILM_INFO = { W, H, FPS, frames: Math.round(DURATION * FPS) };

// ---- drawing ------------------------------------------------------------------------------------------------------
const ease = (x) => x * x * (3 - 2 * x);
const strokePath = (p, q) => {
  if (q <= 0) return;
  const path = new Path2D(p.d);
  g.save();
  g.strokeStyle = p.stroke; g.lineWidth = p.strokeWidth; g.lineCap = 'round'; g.lineJoin = 'round';
  if (q >= 1) g.stroke(path);
  else {
    // a dash starts again at every "move to", so the strokes of one path are drawn one after another, as the pen goes
    p.strokes ??= p.d.split(/(?=M)/).filter((d) => d.trim()).map((d) => ({ d, length: lengthOf(d) }));
    let left = q * p.length;
    for (const o of p.strokes) { if (left <= 0) break; if (left < o.length) g.setLineDash([left, o.length + 1]); g.stroke(new Path2D(o.d)); left -= o.length; }
  }
  g.restore();
};
const drawItem = (it, p) => {
  const e = it.e;
  g.save();
  g.globalAlpha = (e.opacity ?? 100) / 100;
  g.translate(e.x + (e.width || 0) / 2, e.y + (e.height || 0) / 2); g.rotate(e.angle || 0); g.translate(-(e.width || 0) / 2, -(e.height || 0) / 2);
  if (it.paths) {
    // outlines first (70 % of the element's time), then the fill: hachure strokes drawn on, a solid fill faded in
    const outline = it.paths.filter((x) => x.stroked && (!x.fill || x.fill === 'none') && x.stroke === (e.strokeColor || '#1e1e1e'));
    const fills = it.paths.filter((x) => !outline.includes(x));
    const hasFill = fills.length > 0, qo = Math.min(1, p / (hasFill ? 0.7 : 1)), qf = hasFill ? Math.max(0, (p - 0.7) / 0.3) : 0;
    for (const f of fills) {
      if (f.fill && f.fill !== 'none') { g.save(); g.globalAlpha *= qf; g.fillStyle = f.fill; g.fill(new Path2D(f.d)); g.restore(); }
      if (f.stroked) strokePath(f, qf);
    }
    const total = outline.reduce((s, x) => s + x.length, 0);
    let left = qo * total;
    for (const o of outline) { strokePath(o, Math.min(1, left / o.length)); left -= o.length; if (left <= 0) break; }
  } else if (it.points) {
    const n = it.points.length, k = Math.max(1, Math.ceil(n * p));
    const outline = getStroke(it.points.slice(0, k), { simulatePressure: e.simulatePressure ?? true, size: (e.strokeWidth ?? 2) * 4.25, thinning: 0.6,
      smoothing: 0.5, streamline: e.strokeOptions?.streamline ?? 0.5, easing: (t) => Math.sin((t * Math.PI) / 2), last: p >= 1 });
    if (outline.length) { g.fillStyle = e.strokeColor || '#1e1e1e'; g.beginPath(); outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
  } else if (it.lines) {
    const size = e.fontSize || 20, lh = size * (e.lineHeight || 1.25), shown = Math.floor(it.chars * p + 1e-6);
    g.font = `${size}px ${familyOf(e.fontFamily)}`; g.fillStyle = e.strokeColor || '#1e1e1e'; g.textBaseline = 'middle';
    g.textAlign = e.textAlign === 'center' ? 'center' : e.textAlign === 'right' ? 'right' : 'left';
    const ax = e.textAlign === 'center' ? (e.width || 0) / 2 : e.textAlign === 'right' ? (e.width || 0) : 0;
    let left = shown;
    it.lines.forEach((line, i) => { if (left <= 0) return; const cs = [...line], part = cs.slice(0, left).join(''); left -= cs.length; g.fillText(part, ax, i * lh + lh / 2); });
  } else if (it.image) {
    g.globalAlpha *= ease(Math.min(1, p)); g.drawImage(it.image, 0, 0, e.width, e.height);
  }
  g.restore();
};
// ---- the board: grained paper under a lamp, and the pen -----------------------------------------------------------
const board = (given.ground || 'board') === 'board';
const lum = (() => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = background; c.fillRect(0, 0, 1, 1); const [r, gr, b] = c.getImageData(0, 0, 1, 1).data; return (0.3 * r + 0.59 * gr + 0.11 * b) / 255; })();
let paper = null, grain = null;
if (board) {
  paper = document.createElement('canvas'); paper.width = W; paper.height = H;
  const p = paper.getContext('2d'); p.fillStyle = background; p.fillRect(0, 0, W, H);
  const px = p.getImageData(0, 0, W, H), D = px.data;
  const rnd = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const cell = Math.max(2, Math.round(Math.min(W, H) / 360));
  const soft = (x, y, c) => { const i = Math.floor(x / c), j = Math.floor(y / c), a = x / c - i, b = y / c - j; return (rnd(i, j) * (1 - a) + rnd(i + 1, j) * a) * (1 - b) + (rnd(i, j + 1) * (1 - a) + rnd(i + 1, j + 1) * a) * b; };
  const lx = W * 0.36, ly = H * 0.26, far = Math.hypot(W, H) * 0.86, deep = lum > 0.5 ? 0.20 : 0.42, lift = lum > 0.5 ? 0 : 0.10;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, d = Math.min(1, Math.hypot(x - lx, y - ly) / far), light = 1 - deep * d * d;
    // tooth: the paper's fibres catch the light from the upper left
    const tooth = close ? 0 : (soft(x, y, cell) - soft(x + cell * 0.7, y + cell * 0.7, cell)) * 0.022 + (soft(x, y, cell * 9) - 0.5) * 0.014;
    const add = 255 * (tooth + lift * (1 - d) ** 2);
    D[i] = D[i] * light * 0.998 + add; D[i + 1] = D[i + 1] * light * 0.992 + add; D[i + 2] = D[i + 2] * (light * 0.985 - 0.012 * (1 - d)) + add;
  }
  p.putImageData(px, 0, 0);
  if (close) {
    // under a moving camera the grain belongs to the paper, not to the lens: a repeating tile that moves with the drawing
    const n = 384, k = 3, tile = document.createElement('canvas'), wrap = (x, y, c) => { const m = n / c, i = Math.floor(x / c), j = Math.floor(y / c), a = x / c - i, b = y / c - j, q = (p1, p2) => rnd(((p1 % m) + m) % m, ((p2 % m) + m) % m); return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
    tile.width = tile.height = n;
    const c = tile.getContext('2d'), im = c.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = (wrap(x, y, k) - wrap(x + 2, y + 2, k)) * 0.05 + (wrap(x, y, 48) - 0.5) * 0.045, i = (y * n + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v > 0 ? 255 : 0; im.data[i + 3] = Math.min(255, Math.abs(v) * 255);
    }
    c.putImageData(im, 0, 0); grain = g.createPattern(tile, 'repeat');
  }
}
/** Where the pen's tip is on an element drawn up to p, in the drawing's own units; null for a picture. */
const measure = document.createElement('canvas').getContext('2d');
const tipOf = (it, p) => {
  const e = it.e; let at = null;
  if (it.paths) {
    const outline = it.paths.filter((x) => x.stroked && (!x.fill || x.fill === 'none') && x.stroke === (e.strokeColor || '#1e1e1e')), fills = it.paths.filter((x) => !outline.includes(x) && x.stroked);
    const hasFill = it.paths.length > outline.length, qo = Math.min(1, p / (hasFill ? 0.7 : 1)), qf = hasFill ? Math.max(0, (p - 0.7) / 0.3) : 0;
    const walk = (list, q) => { let left = q * list.reduce((s, x) => s + x.length, 0); for (const o of list) { if (left <= o.length || o === list.at(-1)) return penAt(o, Math.min(left, o.length)); left -= o.length; } return null; };
    if (qf > 0 && fills.length) { const f = fills[0]; at = penAt(f, f.length * qf); } else if (outline.length) at = walk(outline, qo);
  } else if (it.points) { const q = p * (it.points.length - 1), i = Math.floor(q), a = it.points[i], b = it.points[Math.min(i + 1, it.points.length - 1)]; at = [a[0] + (b[0] - a[0]) * (q - i), a[1] + (b[1] - a[1]) * (q - i)]; }
  else if (it.lines) {
    const size = e.fontSize || 20, lh = size * (e.lineHeight || 1.25); measure.font = `${size}px ${familyOf(e.fontFamily)}`;
    let left = it.chars * p;
    for (let i = 0; i < it.lines.length; i++) {
      const cs = [...it.lines[i]];
      if (left > cs.length && i < it.lines.length - 1) { left -= cs.length; continue; }
      const k = Math.min(cs.length, Math.floor(left)), part = cs.slice(0, k).join(''), full = measure.measureText(it.lines[i]).width, w = measure.measureText(part).width;
      // the part written so far keeps the text's alignment, so its end is where the pen is; small loops as it writes
      const align = e.textAlign === 'center' ? (e.width || 0) / 2 + w / 2 : e.textAlign === 'right' ? (e.width || 0) : w, f = left - k;
      at = [Math.min(align, (e.width || full) + size) + size * 0.12 * Math.sin(f * 2 * Math.PI), i * lh + lh / 2 + size * 0.22 * Math.cos((left) * Math.PI)]; break;
    }
  }
  if (!at) return null;
  const w = e.width || 0, h = e.height || 0, c = Math.cos(e.angle || 0), s = Math.sin(e.angle || 0), dx = at[0] - w / 2, dy = at[1] - h / 2;
  return [e.x + w / 2 + dx * c - dy * s, e.y + h / 2 + dx * s + dy * c];
};
const penItems = board ? items.filter((it) => !it.image && tipOf(it, 0)) : [];
/** The pen at t: its tip in the drawing's units, how high it is lifted (0..1) and how far it has left the frame (0..1). */
const penState = (t) => {
  if (!penItems.length) return null;
  let i = penItems.findIndex((it) => t < it.t1);
  if (i < 0) { const out = Math.min(1, (t - penItems.at(-1).t1) / 0.6); return { at: tipOf(penItems.at(-1), 1), lift: Math.min(1, out * 3), away: ease(out) }; }
  const it = penItems[i];
  if (t >= it.t0) return { at: tipOf(it, (t - it.t0) / (it.t1 - it.t0)), lift: 0, away: 0 };
  if (i === 0) return { at: tipOf(it, 0), lift: Math.min(1, (it.t0 - t) / 0.2), away: ease(Math.min(1, (it.t0 - t) / LEAD)) };
  const a = tipOf(penItems[i - 1], 1), b = tipOf(it, 0), u = (t - penItems[i - 1].t1) / (it.t0 - penItems[i - 1].t1), k = ease(u);
  return { at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], lift: Math.sin(Math.PI * u), away: 0 };
};
/** A fineliner, its tip at (x, y) in frame pixels, leaning to the lower right, with its shadow on the paper. */
const drawPen = (x, y, lift, away, ink) => {
  const L = Math.min(W, H) * 0.46, w = L * 0.062, off = away * Math.max(W, H) * 0.7;
  x += off * 0.8; y += off * 0.6 - lift * L * 0.05;
  const body = (paint) => { g.save(); g.translate(x, y); g.rotate(-Math.PI * 0.27); paint(); g.restore(); };   // the pen's length runs along +y from the tip
  const outline = () => { g.beginPath(); g.moveTo(-w * 0.09, 0); g.lineTo(w * 0.09, 0); g.lineTo(w * 0.13, L * 0.035); g.lineTo(w * 0.36, L * 0.10); g.lineTo(w * 0.5, L * 0.15); g.lineTo(w * 0.5, L * 0.97); g.quadraticCurveTo(w * 0.5, L, w * 0.3, L); g.lineTo(-w * 0.3, L); g.quadraticCurveTo(-w * 0.5, L, -w * 0.5, L * 0.97); g.lineTo(-w * 0.5, L * 0.15); g.lineTo(-w * 0.36, L * 0.10); g.lineTo(-w * 0.13, L * 0.035); g.closePath(); };
  // two soft shadows: a close one that meets the tip and a wide one that opens with the pen's height
  for (const [turn, blur, dark] of [[0.055, 0.010, 0.30], [0.12, 0.030, 0.20]]) {
    g.save(); g.translate(x + lift * L * 0.05, y + lift * L * 0.10); g.rotate(-Math.PI * 0.27 + turn); g.shadowColor = `rgba(24,20,34,${dark * (1 - 0.4 * lift)})`; g.shadowBlur = L * blur * (1 + lift);
    g.shadowOffsetX = 10000; g.translate(0, 0); g.setTransform(new DOMMatrix([1, 0, 0, 1, -10000, 0]).multiply(g.getTransform())); outline(); g.fillStyle = '#000'; g.fill(); g.restore();
  }
  body(() => {
    outline(); g.save(); g.clip();
    const round = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    for (const [at, c] of [[0, '#1b1d24'], [0.16, '#5a606e'], [0.30, '#d9dee8'], [0.40, '#4b505d'], [0.72, '#20232b'], [0.93, '#3a3e49'], [1, '#14151a']]) round.addColorStop(at, c);
    g.fillStyle = round; g.fillRect(-w, 0, 2 * w, L);
    const cone = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    for (const [at, c] of [[0, '#7d8591'], [0.3, '#ffffff'], [0.55, '#a9b0bb'], [1, '#5b626e']]) cone.addColorStop(at, c);
    g.fillStyle = cone; g.fillRect(-w, L * 0.035, 2 * w, L * 0.105);
    g.globalAlpha = 0.9; g.fillStyle = ink; g.fillRect(-w, 0, 2 * w, L * 0.035); g.fillRect(-w, L * 0.86, 2 * w, L * 0.05);
    g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.fillRect(-w * 0.24, L * 0.86, w * 0.12, L * 0.05);
    g.restore();
  });
};
window.renderFrame = (t) => {
  const { s, x: camX, y: camY } = cameraAt(t);
  g.setTransform(1, 0, 0, 1, 0, 0); if (paper) g.drawImage(paper, 0, 0); else { g.fillStyle = background; g.fillRect(0, 0, W, H); }
  g.setTransform(s, 0, 0, s, CX - camX * s, CY - camY * s);
  if (grain) { const wide = (W + H) / s; g.fillStyle = grain; g.fillRect(camX - wide, camY - wide, 2 * wide, 2 * wide); }
  for (const it of items) {
    if (t < it.t0) break;
    drawItem(it, it.t1 > it.t0 ? Math.min(1, (t - it.t0) / (it.t1 - it.t0)) : 1);
  }
  const pen = penState(t);
  if (pen && pen.away < 1) {
    let ink = '#1e1e1e'; for (const it of penItems) if (t >= it.t0) ink = it.e.strokeColor || ink;
    g.setTransform(1, 0, 0, 1, 0, 0); drawPen(CX + (pen.at[0] - camX) * s, CY + (pen.at[1] - camY) * s, pen.lift, pen.away, ink);
  }
};
// The smallest letters on screen, in pixels: a wide drawing in a tall frame shrinks to fit, and its small text can end up
// too small to read on a phone (under about 28 px at 1080 wide). The README says what to do then.
const textSizes = items.filter((it) => it.lines).map((it) => (it.e.fontSize || 20) * (close ? Math.max(...views.filter((v) => v.from <= it.t0 + 0.01).slice(-1).map((v) => v.s)) : SCALE));
const minTextPx = textSizes.length ? Math.round(Math.min(...textSizes)) : null;
if (minTextPx !== null && minTextPx < Math.round(28 * Math.min(W, H) / 1080)) console.warn(`excalidraw sketch: the smallest text is ${minTextPx} px high in a ${W}x${H} frame; lay the drawing out for this format or write larger`);
window.EXCALIDRAW_SKETCH = { elements: items.length, duration: DURATION, drawEnd: DRAW_END, scale: SCALE, minTextPx, camera: close ? 'close' : 'whole' };
