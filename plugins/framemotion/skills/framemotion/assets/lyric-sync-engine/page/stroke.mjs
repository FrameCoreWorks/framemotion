// Lyric-sync engine: single-stroke (plotter) fonts. An SVG font whose glyphs are open polylines is laid out as
// strokes, so a word can be *written* by a moving pen while it is sung.
//
// Adapted from mexicat/pdoom-video, app/src/engine/stroke.ts at fa164b74fd0b26a99375715b619c55b4a0fb3d05
// (MIT License, Copyright (c) 2026 Giacomo Magnanini; full text in ../LICENSE).
// Changed for FrameMotion: TypeScript to JavaScript; only the five EMS fonts (SIL OFL 1.1) are bundled, the
// Hershey fonts are left out; fonts are loaded from a folder given by the page; Polish and other accented
// letters the fonts lack (ą ć ę ł ń ś ź ż and capitals) are built from the base letter and the font's own acute
// and dot, with a drawn ogonek and bar; „ is built from the font's comma; the pen position can be read
// without drawing (penAt).
import {polylineLengths} from './util.mjs';

export const STROKE_FONTS = {
  readable: 'EMSReadability.svg', // clean single-line sans (from Source Sans Pro Light)
  script: 'EMSAllure.svg', // flowing cursive (from Allura)
  tech: 'EMSTech.svg', // hand lettering (from Architects Daughter)
  osmotron: 'EMSOsmotron.svg', // geometric, techno (from Orbitron)
  felix: 'EMSFelix.svg', // brush script (from Felipa)
};

/** Connected scripts: kerning would break the joins between letters. */
const SCRIPTS = new Set(['script']);

const fonts = new Map();

export async function loadStrokeFonts(baseUrl, names = Object.keys(STROKE_FONTS)) {
  await Promise.all(names.map(async (k) => {
    if (!STROKE_FONTS[k]) throw new Error(`unknown stroke font "${k}" (known: ${Object.keys(STROKE_FONTS).join(', ')})`);
    const res = await fetch(new URL(STROKE_FONTS[k], baseUrl));
    if (!res.ok) throw new Error(`stroke font ${STROKE_FONTS[k]} not found`);
    const f = parseSvgFont(await res.text());
    addTypographic(f);
    addAccented(f);
    fonts.set(k, f);
  }));
}

/** Register a font from its SVG text (the Node tests use this; the page uses loadStrokeFonts). */
export function registerStrokeFont(name, svgText) {
  const f = parseSvgFont(svgText);
  addTypographic(f);
  addAccented(f);
  fonts.set(name, f);
  return f;
}

export function hasGlyph(fontName, ch) {
  return fonts.get(fontName)?.glyphs.has(ch) ?? false;
}

const inkBox = (strokes) => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of strokes) for (const p of s) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  return {x0, x1, y0, y1};
};
const moved = (g, dx, dy = 0) => g.strokes.map((s) => s.map((p) => ({x: p.x + dx, y: p.y + dy})));

/** Curly quotes, the low „ and the ellipsis, built from the font's own ' , and . glyphs. */
function addTypographic(f) {
  const G = f.glyphs, q = G.get("'"), dot = G.get('.'), comma = G.get(',');
  const dbl = (g, b) => {
    const off = b.x1 - b.x0 + 0.07 * f.upm;
    return {adv: g.adv + off, strokes: [...g.strokes, ...moved(g, off)]};
  };
  if (q && q.strokes.length) {
    const b = inkBox(q.strokes), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const turned = {adv: q.adv, strokes: q.strokes.map((s) => s.map((p) => ({x: 2 * cx - p.x, y: 2 * cy - p.y})))};
    if (!G.has('’')) G.set('’', q);
    if (!G.has('‘')) G.set('‘', turned);
    if (!G.has('”')) G.set('”', dbl(q, b));
    if (!G.has('“')) G.set('“', dbl(turned, b));
  }
  if (comma && comma.strokes.length && !G.has('„')) G.set('„', dbl(comma, inkBox(comma.strokes)));
  if (dot && !G.has('…')) {
    const step = dot.adv * 0.72;
    G.set('…', {adv: dot.adv + 2 * step, strokes: [...dot.strokes, ...moved(dot, step), ...moved(dot, 2 * step)]});
  }
}

// ------------------------------------------------------------------ accented letters (FrameMotion addition)
// The EMS fonts carry Latin-1 (ó, é, ü) but not Latin Extended-A. Missing letters are composed: the base glyph,
// plus the font's own acute (from ´) or dot (from .) centred over the letter's ink, or a drawn bar (ł) or
// ogonek (ą, ę) in the font's own units. The pen writes the base letter first, then the mark.
const ACUTE = {'ć': 'c', 'ń': 'n', 'ś': 's', 'ź': 'z', 'Ć': 'C', 'Ń': 'N', 'Ś': 'S', 'Ź': 'Z'};
const DOT = {'ż': 'z', 'Ż': 'Z'};
const OGONEK = {'ą': 'a', 'ę': 'e', 'Ą': 'A', 'Ę': 'E'};
const BAR = {'ł': 'l', 'Ł': 'L'};

function addAccented(f) {
  const G = f.glyphs, em = f.upm;
  const mark = (src) => {
    const g = G.get(src);
    if (!g || !g.strokes.length) return null;
    const b = inkBox(g.strokes);
    // the mark's own strokes with its ink box moved to x centred on 0 and its bottom at y 0
    return g.strokes.map((s) => s.map((p) => ({x: p.x - (b.x0 + b.x1) / 2, y: p.y - b.y0})));
  };
  const acute = mark('´') ?? [[{x: -0.04 * em, y: 0}, {x: 0.06 * em, y: 0.12 * em}]];
  const dot = mark('.') ?? [[{x: -0.015 * em, y: 0}, {x: 0.015 * em, y: 0.03 * em}]];
  const over = (base, m) => {
    const g = G.get(base);
    const b = inkBox(g.strokes);
    const gap = 0.07 * em;
    return {adv: g.adv, strokes: [...g.strokes.map((s) => s.slice()), ...m.map((s) => s.map((p) => ({x: p.x + (b.x0 + b.x1) / 2, y: p.y + b.y1 + gap})))]};
  };
  for (const [ch, base] of Object.entries(ACUTE)) if (!G.has(ch) && G.has(base)) G.set(ch, over(base, acute));
  for (const [ch, base] of Object.entries(DOT)) if (!G.has(ch) && G.has(base)) G.set(ch, over(base, dot));
  for (const [ch, base] of Object.entries(OGONEK)) {
    if (G.has(ch) || !G.has(base)) continue;
    const g = G.get(base), b = inkBox(g.strokes);
    const x = b.x1 - 0.05 * em, y = Math.max(b.y0, f.base);
    const hook = [{x, y}, {x: x - 0.05 * em, y: y - 0.08 * em}, {x: x - 0.04 * em, y: y - 0.15 * em}, {x: x + 0.03 * em, y: y - 0.18 * em}];
    G.set(ch, {adv: g.adv, strokes: [...g.strokes.map((s) => s.slice()), hook]});
  }
  for (const [ch, base] of Object.entries(BAR)) {
    if (G.has(ch) || !G.has(base)) continue;
    const g = G.get(base), b = inkBox(g.strokes);
    const cx = base === 'l' ? (b.x0 + b.x1) / 2 : b.x0 + 0.04 * em;
    const cy = base === 'l' ? f.base + 0.55 * (b.y1 - f.base) : f.base + 0.45 * (b.y1 - f.base);
    const bar = [{x: cx - 0.1 * em, y: cy - 0.06 * em}, {x: cx + 0.12 * em, y: cy + 0.07 * em}];
    G.set(ch, {adv: g.adv, strokes: [...g.strokes.map((s) => s.slice()), bar]});
  }
}

// ------------------------------------------------------------------ optical kerning
// The fonts' sidebearings already space plain pairs; they lack kerning for shapes that leave a hole (To, Yo, We,
// AV, LT, r.). For those pairs the ink is reduced to left/right profiles per horizontal band, widened so an
// overhang shades the bands under it, and the right glyph moves in part of the way towards the font's own n/o
// spacing, never closer than a fixed clearance.
const ROWS = 90;
const SHADE = 0.4;
const OPEN_R = new Set('AFLPTVWYKXfrvwyk7\'"’”'.split(''));
const OPEN_L = new Set('AJTVWYXvwyj.,\'"’”…'.split(''));
const CLEAR = 0.1;
const STRENGTH = 0.6;

function profile(f, ch) {
  if (f.prof.has(ch)) return f.prof.get(ch);
  const g = f.glyphs.get(ch);
  let p = null;
  if (g && g.strokes.length) {
    const l = new Float32Array(ROWS).fill(NaN), r = new Float32Array(ROWS).fill(NaN);
    const put = (x, y) => {
      const i = Math.floor((y - f.yLo) / f.dy);
      if (i < 0 || i >= ROWS) return;
      if (!(l[i] <= x)) l[i] = x;
      if (!(r[i] >= x)) r[i] = x;
    };
    for (const s of g.strokes) {
      if (s.length === 1) put(s[0].x, s[0].y);
      for (let k = 1; k < s.length; k++) {
        const a = s[k - 1], b = s[k];
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (f.dy * 0.35)));
        for (let j = 0; j <= n; j++) put(a.x + ((b.x - a.x) * j) / n, a.y + ((b.y - a.y) * j) / n);
      }
    }
    const widen = (k) => {
      const lw = new Float32Array(ROWS).fill(NaN), rw = new Float32Array(ROWS).fill(NaN);
      for (let i = 0; i < ROWS; i++) {
        for (let j = 0; j < ROWS; j++) {
          const d = Math.abs(i - j) * f.dy * k;
          if (!Number.isNaN(l[j]) && !(lw[i] <= l[j] + d)) lw[i] = l[j] + d;
          if (!Number.isNaN(r[j]) && !(rw[i] >= r[j] - d)) rw[i] = r[j] - d;
        }
      }
      return [lw, rw];
    };
    const [lw, rw] = widen(SHADE), [l45, r45] = widen(1);
    p = {l: lw, r: rw, l45, r45};
  }
  f.prof.set(ch, p);
  return p;
}

const isLower = (ch) => ch !== ch.toUpperCase() && ch === ch.toLowerCase();
const isLetter = (ch) => /[\p{L}\p{N}]/u.test(ch);

function approach(f, a, b) {
  const pa = profile(f, a), pb = profile(f, b);
  if (!pa || !pb) return null;
  const adv = f.glyphs.get(a).adv;
  const lower = isLower(a) || isLower(b) || !isLetter(a) || !isLetter(b);
  const top = lower ? f.xTop : f.capTop;
  const i0 = Math.max(0, Math.floor((f.base - f.yLo) / f.dy)), i1 = Math.min(ROWS - 1, Math.floor((top - f.yLo) / f.dy));
  let m = Infinity;
  for (let i = i0; i <= i1; i++) {
    const ra = pa.r[i], lb = pb.l[i];
    if (!Number.isNaN(ra) && !Number.isNaN(lb)) m = Math.min(m, adv + lb - ra);
  }
  return m === Infinity ? null : m;
}

function pairKern(f, a, b) {
  if (a === ' ' || b === ' ' || !(OPEN_R.has(a) || OPEN_L.has(b))) return 0;
  if (!isLetter(a) && !isLetter(b)) return 0;
  const key = a + b;
  const hit = f.kern.get(key);
  if (hit !== undefined) return hit;
  if (!f.target) {
    const mean = (ps) => { const v = ps.map((p) => approach(f, p[0], p[1]) ?? 0); return v.reduce((x, y) => x + y, 0) / v.length; };
    f.target = {lc: mean(['nn', 'oo', 'no', 'on']), uc: mean(['HH', 'OO', 'HO', 'OH'])};
  }
  const m = approach(f, a, b);
  let k = 0;
  if (m !== null) {
    const lower = isLower(a) || isLower(b) || !isLetter(a) || !isLetter(b);
    k = Math.max(-0.15 * f.upm, Math.min(0, STRENGTH * ((lower ? f.target.lc : f.target.uc) - m)));
    const pa = profile(f, a), pb = profile(f, b), adv = f.glyphs.get(a).adv;
    let near = Infinity;
    for (let i = 0; i < ROWS; i++) {
      const ra = pa.r45[i], lb = pb.l45[i];
      if (!Number.isNaN(ra) && !Number.isNaN(lb)) near = Math.min(near, adv + lb - ra);
    }
    k = Math.max(k, Math.min(0, CLEAR * f.upm - near));
  }
  f.kern.set(key, k);
  return k;
}

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? m[1] : null;
};
const unescapeXml = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** The fonts are flat SVG: one <font-face>, one <font> and <glyph> elements; read them with patterns, no DOM. */
function parseSvgFont(txt) {
  const fontTag = txt.match(/<font\b[^>]*>/)?.[0] ?? '';
  const faceTag = txt.match(/<font-face\b[^>]*>/)?.[0] ?? '';
  const defAdv = parseFloat(attr(fontTag, 'horiz-adv-x') ?? '500');
  const glyphs = new Map();
  for (const [tag] of txt.matchAll(/<glyph\b[^>]*>/g)) {
    const u = attr(tag, 'unicode');
    if (u == null) continue;
    const ch = unescapeXml(u);
    const adv = parseFloat(attr(tag, 'horiz-adv-x') ?? String(defAdv));
    glyphs.set(ch, {adv, strokes: parsePath(attr(tag, 'd') ?? '')});
  }
  let yLo = Infinity, yHi = -Infinity;
  for (const g of glyphs.values()) for (const st of g.strokes) for (const p of st) { yLo = Math.min(yLo, p.y); yHi = Math.max(yHi, p.y + 1); }
  // room for composed marks above the capitals and ogonki below the baseline
  const upm = parseFloat(attr(faceTag, 'units-per-em') ?? '1000');
  yLo -= 0.2 * upm; yHi += 0.25 * upm;
  const H = inkBox(glyphs.get('H')?.strokes ?? [[{x: 0, y: 0}, {x: 0, y: 700}]]);
  const X = inkBox(glyphs.get('x')?.strokes ?? [[{x: 0, y: 0}, {x: 0, y: 450}]]);
  return {
    upm, glyphs, missingAdv: defAdv,
    base: H.y0, xTop: X.y1, capTop: H.y1,
    yLo, dy: (yHi - yLo) / ROWS,
    prof: new Map(), kern: new Map(), target: null,
  };
}

/** These fonts only use M/L commands; y is up in font units. */
function parsePath(d) {
  const out = [];
  const tok = d.match(/[MLml]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  let cur = null, cmd = 'M';
  for (let i = 0; i < tok.length;) {
    const t = tok[i];
    if (/[MLml]/.test(t)) { cmd = t.toUpperCase(); i++; continue; }
    const x = parseFloat(tok[i]), y = parseFloat(tok[i + 1]);
    i += 2;
    if (cmd === 'M') { cur = [{x, y}]; out.push(cur); cmd = 'L'; }
    else cur?.push({x, y});
  }
  return out;
}

/**
 * Lay out a string in a stroke font at `size` px (em). Returns polylines in px with the origin at the left
 * baseline, y down; per-character stroke ranges for syncing the writing to sung time; the width; and the
 * characters the font cannot draw (`missing`).
 */
export function strokeText(text, fontName = 'readable', size = 100, tracking = 0, kern = !SCRIPTS.has(fontName)) {
  const f = fonts.get(fontName);
  if (!f) throw new Error(`stroke font not loaded: ${fontName}`);
  const s = size / f.upm;
  const strokes = [], charOf = [], missing = [];
  let x = 0;
  const chars = Array.from(text);
  chars.forEach((ch, ci) => {
    const g = f.glyphs.get(ch);
    if (!g && ch !== ' ') missing.push(ch);
    for (const st of g?.strokes ?? []) {
      strokes.push(st.map((p) => ({x: x + p.x * s, y: -p.y * s})));
      charOf.push(ci);
    }
    x += (g?.adv ?? f.missingAdv) * s + tracking;
    if (kern && ci + 1 < chars.length) x += pairKern(f, ch, chars[ci + 1]) * s;
  });
  const lens = strokes.map((p) => polylineLengths(p));
  const startLen = [];
  let acc = 0;
  for (const L of lens) { startLen.push(acc); acc += L[L.length - 1] ?? 0; }
  const charRange = chars.map(() => [Infinity, -Infinity]);
  strokes.forEach((_, i) => {
    const r = charRange[charOf[i]];
    r[0] = Math.min(r[0], startLen[i]);
    r[1] = Math.max(r[1], startLen[i] + (lens[i][lens[i].length - 1] ?? 0));
  });
  let last = 0;
  for (const r of charRange) {
    if (r[0] === Infinity) { r[0] = last; r[1] = last; }
    last = r[1];
  }
  return {strokes, charOf, startLen, lens, total: acc, width: x - tracking, charRange, size,
    capHeight: (f.capTop - f.base) * s, xHeight: (f.xTop - f.base) * s, missing: [...new Set(missing)]};
}

/** Where the pen is after `len` px of writing (null before the first stroke). */
export function penAt(st, len) {
  let head = null;
  for (let i = 0; i < st.strokes.length; i++) {
    const s0 = st.startLen[i];
    if (s0 >= len) break;
    const pts = st.strokes[i], L = st.lens[i], remain = len - s0;
    let j = 1;
    while (j < pts.length && L[j] <= remain) j++;
    if (j < pts.length) {
      const a = pts[j - 1], b = pts[j];
      const u = (remain - L[j - 1]) / Math.max(1e-6, L[j] - L[j - 1]);
      return {x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, angle: Math.atan2(b.y - a.y, b.x - a.x)};
    }
    const a = pts[pts.length - 2] ?? pts[0], b = pts[pts.length - 1];
    head = {x: b.x, y: b.y, angle: Math.atan2(b.y - a.y, b.x - a.x)};
  }
  return head;
}

/** Draw the first `len` px of a laid-out string into a (transformed) Canvas2D context; returns the pen. */
export function drawStrokeText(c, st, len) {
  c.beginPath();
  for (let i = 0; i < st.strokes.length; i++) {
    const s0 = st.startLen[i];
    if (s0 >= len) break;
    const pts = st.strokes[i], L = st.lens[i], remain = len - s0;
    c.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 1) c.lineTo(pts[0].x + 0.01, pts[0].y);
    let j = 1;
    for (; j < pts.length && L[j] <= remain; j++) c.lineTo(pts[j].x, pts[j].y);
    if (j < pts.length) {
      const a = pts[j - 1], b = pts[j];
      const u = (remain - L[j - 1]) / Math.max(1e-6, L[j] - L[j - 1]);
      c.lineTo(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
    }
  }
  c.stroke();
  return penAt(st, len);
}

/**
 * Map song time to written length so each character is written while its word is sung.
 * `charTimes[i]` = [start, end] seconds for character i (from the word timings).
 */
export function writtenLength(st, charTimes, t) {
  let len = 0;
  for (let i = 0; i < st.charRange.length; i++) {
    const [a, b] = st.charRange[i];
    const [t0, t1] = charTimes[i] ?? [Infinity, Infinity];
    if (t >= t1) len = b;
    else if (t > t0) { len = a + (b - a) * ((t - t0) / Math.max(1e-3, t1 - t0)); break; }
    else break;
  }
  return len;
}
