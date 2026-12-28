// Builders that turn a bundled engine's project into one page the renderer can open.
// Each writes into a fresh temporary folder outside the plugin, never into the package.
// Original FrameCore Works code (Apache-2.0). Node only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {AsyncLocalStorage} from 'node:async_hooks';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

/**
 * A bundled engine's own folder, next to the engines folder (in the plugin's assets, or in the
 * workspace when first setup copied it there too). Missing: a clear error naming what to copy.
 */
function sibling(enginesRoot, name) {
  const dir = path.resolve(enginesRoot, '..', name);
  if (!fs.existsSync(dir)) {
    throw new Error(`This engine needs the folder "${name}" next to "${path.basename(enginesRoot)}" (${dir}). ` +
      `Copy assets/${name} from the FrameMotion skill there, as first setup's runtimes table says.`);
  }
  return dir;
}

/** A path in a setting: absolute, or from the folder the command runs in, or from the engines folder. */
function given(enginesRoot, value) {
  const here = path.resolve(value);
  return fs.existsSync(here) ? here : path.resolve(enginesRoot, value);
}

/**
 * The settings `replace` (a sample text of the film, exactly as its code writes it, and yours) and `colors` (a hex
 * colour of the film and yours) applied to a piece of source. Every hit is added to `found`.
 */
function swapSource(text, {substitutions, colors, keepIds}, found) {
  for (const [from, to] of substitutions) {
    for (const q of ["'", '"', '`']) {
      if (!text.includes(q + from + q)) continue;
      const replacement = q + String(to).replace(/\\/g, '\\\\').split(q).join('\\' + q) + q;
      text = text.replaceAll(q + from + q, (literal, at) => {
        if (keepIds && /\bid:\s*$/.test(text.slice(0, at))) return literal;
        found.add(from);
        return replacement;
      });
    }
    if (text.includes(`>${from}<`)) {
      text = text.split(`>${from}<`).join(`>${String(to).replace(/&/g, '&amp;').replace(/</g, '&lt;')}<`);
      found.add(from);
    }
  }
  // All colours at once, so swapping two of them does not swap them back.
  const map = new Map(Object.entries(colors).map(([from, to]) => [from.slice(1).toLowerCase(), [from, to.slice(1)]]));
  if (map.size) {
    text = text.replace(/(#|0x)([0-9a-fA-F]{6})(?![0-9a-fA-F])/g, (all, mark, hex) => {
      const hit = map.get(hex.toLowerCase());
      if (!hit) return all;
      found.add(hit[0]);
      return mark + hit[1];
    });
  }
  return text;
}

/** The `replace` and `colors` of a render, checked, with the registry's own replacements under them. */
function swapsOf(entry, params) {
  const swaps = {replace: {...(entry.build.replace ?? {}), ...(params.replace ?? {})}, colors: params.colors ?? {}};
  for (const [from, to] of Object.entries(swaps.colors)) {
    if (![from, to].every((c) => /^#[0-9a-fA-F]{6}$/.test(c))) throw new RangeError(`${entry.id}: colors maps #rrggbb to #rrggbb (got ${from}: ${to}).`);
  }
  // Only the source patcher needs temporary names for a swap. Size the type
  // and report missing words from the actual labels, never the placeholders.
  const words = params.replace ?? {}, keys = Object.keys(words);
  if (!keys.some((k) => k !== words[k] && Object.hasOwn(words, words[k]))) {
    return {...swaps, substitutions: Object.entries(swaps.replace)};
  }
  const token = randomUUID();
  const slots = keys.map((key, i) => [key, `__fm_${token}_${i}__`]);
  // The built-in translations still come first so users can edit their results.
  const first = {...entry.build.replace, ...Object.fromEntries(slots)};
  return {...swaps, substitutions: [...Object.entries(first), ...slots.map(([key, id]) => [id, words[key]])]};
}

/** Stop when a text or colour named in the settings is nowhere in the film: a typo must not render the sample's words. */
function checkFound(entry, swaps, found) {
  const missing = [...Object.keys(swaps.replace), ...Object.keys(swaps.colors)].filter((from) => !found.has(from));
  if (missing.length) {
    throw new RangeError(`${entry.id}: no sample text or colour ${missing.map((m) => JSON.stringify(m)).join(', ')} in the film ` +
      `(python3 menu.py show ${entry.id} lists the ones it has; write them exactly).`);
  }
}

/** Swap words and colours in every source file of a built film (`skip` leaves libraries alone). */
function swapFolder(entry, dir, params, skip = () => false) {
  const swaps = swapsOf(entry, params);
  if (!Object.keys(swaps.replace).length && !Object.keys(swaps.colors).length) return;
  const found = new Set();
  const walk = (d) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) {
    const p = path.join(d, e.name);
    if (skip(path.relative(dir, p))) continue;
    if (e.isDirectory()) { walk(p); continue; }
    if (!/\.(html|m?js|ts|css|json|svg)$/.test(e.name)) continue;
    const text = fs.readFileSync(p, 'utf8'), next = swapSource(text, swaps, found);
    if (next !== text) fs.writeFileSync(p, next);
  } };
  walk(dir);
  checkFound(entry, swaps, found);
}

/**
 * The spec of a film filled from a JSON file: the sample's, or the user's (`spec`), with `values` laid over it
 * (objects merge, everything else, lists included, is replaced). `dir` is where the spec's own relative paths start.
 */
function readSpec(entry, enginesRoot, sample, params) {
  const file = params.spec ? given(enginesRoot, params.spec) : path.resolve(enginesRoot, sample);
  if (!fs.existsSync(file)) throw new RangeError(`${entry.id}: no spec at ${file}.`);
  let spec;
  try { spec = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new RangeError(`${entry.id}: "${file}" is not JSON.`); }
  const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const lay = (a, b) => { const out = {...a}; for (const [k, v] of Object.entries(b)) out[k] = plain(v) && plain(a[k]) ? lay(a[k], v) : v; return out; };
  const unknown = params.spec ? [] : Object.keys(params.values ?? {}).filter((k) => !(k in spec) && !(entry.spec_keys ?? []).includes(k));
  if (unknown.length) throw new RangeError(`${entry.id}: the spec has no ${unknown.join(', ')} (it has: ${[...new Set([...Object.keys(spec), ...(entry.spec_keys ?? [])])].join(', ')}).`);
  return {spec: lay(spec, params.values ?? {}), dir: path.dirname(file)};
}

// A failed builder never hands its directory to the runner. Track allocations
// per call, including across awaits and concurrent builds of the same engine.
const building = new AsyncLocalStorage();
function temp(id) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `framemotion-${id}-`));
  building.getStore().push(dir);
  return dir;
}

/**
 * Measured word times of a Stickman film, from words.json in its folder: per clip id, either a list of
 * {word, start, end} (seconds from the start of that clip's voice take) or Whisper's JSON for that take
 * ({segments: [{words: [...]}]}). Null when the film has none.
 */
function wordTimes(dir) {
  const file = path.join(dir, 'words.json');
  if (!fs.existsSync(file)) return null;
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const out = {};
  for (const [clip, take] of Object.entries(raw)) {
    const list = Array.isArray(take) ? take : (take.segments ?? []).flatMap((s) => s.words ?? []);
    out[clip] = list.map((w) => ({word: String(w.word ?? w.text ?? '').trim(), start: +w.start, end: +w.end}))
      .filter((w) => w.word && Number.isFinite(w.start) && Number.isFinite(w.end));
  }
  return out;
}

/**
 * FrameMotion's fixes to bundled mg-styles films, as [file, upstream text, fixed text], applied by the mgstyles
 * builder to the built copy. 10-synthwave: the car mask target is cleared without a render, so a multisampled
 * target keeps the last frame's mask, and the title flash never reaches exactly zero; together a frame depended
 * on the frames drawn before it (6 pixels, one level; found by the 2026-11-20 review). Rendering an empty scene
 * after the clear resolves the target; a flash under 0.001 is zero.
 */
const MG_FIXES = {
  // 01-flat-vector: the coral spark landed on the dots of one Chinese sign, so any other tagline broke the film. It now
  // lands behind the last word as a full stop.
  '01-flat-vector': [
    ['index.html', "const enG = G(enClipG);", "if (!CNDOTS.length) { const g = G(tagG), inner = G(g), sx = xx - CNLS + 16, sy = CNB - 9; el('circle', { cx: sx, cy: sy, r: 9.5, fill: C.CO }, inner); CNDOTS.push({ g, inner, cx: sx, cy: sy, sx, sy, t0: T('cnFlip') }); }\nconst enG = G(enClipG);"],
  ],
  // 20-pixel and 09-bauhaus: labels that were drawn as Chinese signs only.
  '20-pixel': [
    ['film.js', "if (V5) { const str = 'PIXEL ART',", "{ const str = V5 ? 'PIXEL ART' : 'ADVENTURE',"],
    ['film.js', "text('欢迎来到像素世界！', x0 + 34, y0 + 22, 'Fusion Pixel 12', 12, M(8), M(1), 1, n);", "((s) => text(s, x0 + 34, y0 + 22, 'Fusion Pixel 12', 12, M(8), M(1), 1, Math.ceil(n * s.length / 9)))('欢迎来到像素世界！');"],
  ],
  '09-bauhaus': [
    ['film.js', "[['GELB', '黄', 360], ['ROT', '红', 960], ['BLAU', '蓝', 1560]]", "[['GELB', '4', 360], ['ROT', '4 × 4', 960], ['BLAU', 'Ø 4', 1560]]"],
    ['film.js', "[['形', '式'], ['色', '彩'], ['功', '能']]", '[]'],
  ],
  // 05-cel-boil: the sparks wrote two Chinese characters that nobody could replace. They write your word now, with
  // FrameMotion's own stroke alphabet (mg-styles-engine/framemotion/spark-letters.js); the line under it is yours too.
  '05-cel-boil': [
    ['js/scene.js', "import * as G from './engine.js';", "import * as G from './engine.js';\nimport { LETTERS as FM_LET, wordStrokes, lineSize } from './framemotion-scenes.js';"],
    ['js/scene.js', 'function charXf(i) {\n', 'const FM_WORD = wordStrokes("SPARK");\nTITLE.S = FM_WORD.S; TITLE.w = 0.21; TITLE.ink = 7.4;\nfunction charXf(i) {\n  if (!V5) return FM_WORD.places[i];\n'],
    ['js/scene.js', 'let STROKES = strokeList();', 'let STROKES = FM_WORD.strokes;'],
    ['js/scene.js', 'const prog = V5 ? STROKES.map((S) => inv(S.t0, S.t0 + S.dur, t1)) : STROKES.map((S, i) => inv(st[i] - 0.04, st[i] + (S.k === \'p\' ? 0.1 : 0.14), t1));', 'const prog = STROKES.map((S) => inv(S.t0, S.t0 + S.dur, t1));'],
    ['js/scene.js', 'const tS = V5 ? S.t0 : st[i] - 0.04, tA', 'const tS = S.t0, tA'],
    ['js/scene.js', '(V5 ? !S.first || S.ci === 0 : i === 0)', '(!S.first || S.ci === 0)'],
    ['js/scene.js', "    drawWord(c, 'HAND MADE', BADGE.x, 716, 78, D, { center: true, pop,", "    drawWord(c, 'HAND MADE'.toUpperCase(), BADGE.x, 686, FM_LINE, D, { center: true, pop,"],
    ['js/scene.js', 'function drawWord(c, word,', "Object.assign(LET, FM_LET);\nconst FM_LINE = lineSize('HAND MADE');\nfunction drawWord(c, word,"],
    ['js/scene.js', "c.font = '400 86px \"Long Cang\"'; c.fillText('张', x1, yb + 2);", "c.font = '700 92px \"Caveat\"';"],
    ['js/scene.js', "const zw = c.measureText('张').width;", 'const zw = -14;'],
    ['js/scene.js', "c.font = '400 86px \"Long Cang\"'; c.fillText('第', x1", "c.fillText('No.', x1"],
    ['js/scene.js', "const tw = c.measureText('第').width", "const tw = c.measureText('No.').width"],
  ],
  // 08-morph: a small shape on an empty field, with Chinese captions. FrameMotion's paper world (mg-styles-engine/
  // framemotion/morph-scenes.js) stands behind the shape, the camera is closer, the shape casts a shadow and one large
  // caption names the picture. The fixes marked 'layered' are left out with `finish: "flat"` (the author's film).
  '08-morph': [
    ['index.html', "const WORDS = ['早安', '日出', '日落', '海风', '远行', '抵达', '心动'];", "const WORDS = ['Good morning', 'Sunrise', 'Sunset', 'Sea breeze', 'Take off', 'Arrival', 'Love'];"],
    ['index.html', "    ctx.font = '500 34px \"HarmonyOS Sans SC\"'; ctx.letterSpacing = '4px'; ctx.fillText(WORDS[k], x + 104, y + dy);\n", "    ctx.font = '600 76px \"Outfit Morph\"'; ctx.letterSpacing = '-1px'; ctx.fillText(WORDS[k], x + 112, y + dy); };\n"],
    ['index.html', "    const w = ctx.measureText(WORDS[k]).width; ctx.font = '500 14px \"IBM Plex Mono\"'; ctx.letterSpacing = '2.5px'; ctx.globalAlpha = a * al * 0.6; ctx.fillText(EN[k], x + 104 + w + 16, y + dy - 3); };\n", ''],
    ['index.html', "ctx.font = '500 19px \"IBM Plex Mono\"'; ctx.letterSpacing = '1px';", "ctx.font = '500 24px \"IBM Plex Mono\"'; ctx.letterSpacing = '0px';"],
    ['index.html', "ctx.fillText('/07', x + 26,", "ctx.fillText('/07', x + 30,"],
    ['index.html', 'ctx.rect(x - 6, y - 44, 720, 58); ctx.clip();', 'ctx.rect(x - 6, y - 72, 1000, 98); ctx.clip();'],
    ['index.html', "if (i === 0) draw(0, 46 * (1 - e), e); else if (p < 1) { draw(i - 1, -46 * e, 1 - e); draw(i, 46 * (1 - e), e); }", "if (i === 0) draw(0, 96 * (1 - e), e); else if (p < 1) { draw(i - 1, -96 * e, 1 - e); draw(i, 96 * (1 - e), e); }"],
    ['index.html', "  ctx.font = '500 40px \"HarmonyOS Sans SC\"'; const TR", "  { const e = EO(clamp((t - t0) / 0.5)); ctx.textAlign = 'center'; ctx.font = '600 46px \"Outfit Morph\"'; ctx.globalAlpha = e * 0.94; ctx.fillText('One shape, every story', 960, 716 + 22 * (1 - e)); ctx.restore(); return; }\n  const TR"],
    ['index.html', '<svg id="svg"', '<script src="framemotion-scenes.js"></script>\n<svg id="svg"', 'layered'],
    ['index.html', 'let CAM = null;', 'let CAM = null;\nconst FM = window.FM_MORPH({C, mix: mixC, W, H, cues});\nconst fmZoom = (m, k) => ({ a: m.a * k, b: m.b * k, c: m.c * k, d: m.d * k, e: W / 2 + (m.e - W / 2) * k, f: H / 2 + (m.f - H / 2) * k });', 'layered'],
    ['index.html', '  CAM = camAt(t); applyCam(ctx, CAM);\n  drawFields(t);', '  CAM = fmZoom(camAt(t), FM.zoom(t)); applyCam(ctx, CAM);\n  drawFields(t);', 'layered'],
    ['index.html', 'ctx.fillStyle = fields[i].c; ctx.fillRect(-400, -400, W + 800, H + 800); drawDecor(fields[i].ink, t); ctx.restore(); }', 'ctx.fillStyle = fields[i].c; ctx.fillRect(-400, -400, W + 800, H + 800); FM.scene(i, t, ctx); drawDecor(fields[i].ink, t); ctx.restore(); }', 'layered'],
    ['index.html', 'ctx.fillStyle = f.c; ctx.fillRect(-400, -400, W + 800, H + 800); drawDecor(f.ink, t);', 'ctx.fillStyle = f.c; ctx.fillRect(-400, -400, W + 800, H + 800); FM.scene(fields.indexOf(f), t, ctx); drawDecor(f.ink, t);', 'layered'],
    ['index.html', '  const gr = ctx.createLinearGradient(0, y0, 0, y1); const gk = gradK;', '  if (parts.M) FM.shadow(ctx, FMT, path);\n  const gr = ctx.createLinearGradient(0, y0, 0, y1); const gk = gradK;', 'layered'],
    ['index.html', 'gradK = 1 - smooth(8.1, 8.5, t); const h = heroAt(t);', 'FMT = t; gradK = 1 - smooth(8.1, 8.5, t); const h = heroAt(t);', 'layered'],
    ['index.html', 'let gradK = 1;\n', 'let gradK = 1, FMT = 0;\n', 'layered'],
  ],
  // 02-line-art: the drawn line faded to a dim 3 px trace that a phone hardly shows. It is now 4.5 px (the width the
  // film's author uses for reels) and keeps most of its gold after the pen has passed.
  '02-line-art': [
    ['film.js', 'const LW = +(Q.get("lw") || 3);', 'const LW = +(Q.get("lw") || 4.5);'],
    ['film.js', '  else FLOOR[i] = 0.4;', '  else FLOOR[i] = 0.78;'],
    ['film.js', 'FLOOR[i] = lerp(0.4, 0.96,', 'FLOOR[i] = lerp(0.78, 0.96,'],
  ],
  // 12-aurora-glass: the name could only be Aurora (the glass ring is its "o") and a Chinese line stood beside the tagline.
  // Any name works now: the ring takes the "o" nearest the middle, and a name without one gets the ring as its full stop.
  '12-aurora-glass': [
    // A card's 2D canvas kept drawing state from the last frame that drew it, so a card frame drawn after another one
    // differed (2,016 pixels by up to 2 levels at frame 120 after 60; order sweep, 2026-11-20).
    ['main.js', '    c.draw(c, t); upload(c.tex, c.cv, true);', '    c.g.reset(); c.draw(c, t); upload(c.tex, c.cv, true);'],
    ['main.js', "const WORD = 'Aurora';", "const WORD = 'Aurora';\nconst FM_L = [...WORD], FM_MID = (FM_L.length - 1) / 2;\nconst FM_O = FM_L.flatMap((c, i) => (/o/i.test(c) ? [i] : [])).sort((a, b) => Math.abs(a - FM_MID) - Math.abs(b - FM_MID))[0] ?? FM_L.length;\nconst FM_DOT = FM_O === FM_L.length, FM_R = 19;"],
    ['main.js', 'const WORD_SIZE = 178,', "const WORD_SIZE = (() => { wg.font = `200 178px ${FONT_WORD}`; return Math.min(178, 178 * 1380 / wg.measureText(WORD).width); })(),"],
    ['main.js', 'const WX0 = 960 - wordW / 2;', 'const WX0 = 960 - wordW / 2 - (FM_DOT ? FM_R + 9 : 0);'],
    ['main.js', 'const KERN = [8, 0, 0, 0, 6, 6];', 'const KERN = FM_L.map((c, i) => (i === 0 && c === "A" ? 8 : i > FM_O ? 6 : 0));'],
    ['main.js', 'LETTER_X = [...WORD].map((_, i) => WX0 + wg.measureText(WORD.slice(0, i)).width + KERN[i] - (KERN[0] + KERN[5]) / 2);', 'LETTER_X = FM_L.map((_, i) => WX0 + wg.measureText(FM_L.slice(0, i).join("")).width + KERN[i] - (KERN[0] + KERN.at(-1)) / 2);'],
    ['main.js', "const oM = wg.measureText('o');", "const oM = wg.measureText(FM_DOT ? 'o' : FM_L[FM_O]);\nconst FM_END = LETTER_X.at(-1) + wg.measureText(FM_L.at(-1)).width;"],
    ['main.js', 'V5L.cx : LETTER_X[3] +', 'V5L.cx : FM_DOT ? FM_END + 16 + FM_R : LETTER_X[FM_O] +'],
    ['main.js', 'V5L.cy : WORD_BASE -', 'V5L.cy : FM_DOT ? WORD_BASE - FM_R : WORD_BASE -'],
    ['main.js', 'V5L.R : (oM', 'V5L.R : FM_DOT ? FM_R : (oM'],
    ['main.js', 'const LETTER_T = [0.3, 0.15, 0.0, null, 0.02, 0.17].map((d) =>', 'const LETTER_T = FM_L.map((_, i) => (i === FM_O ? null : (Math.abs(i - FM_O) - 1) * Math.min(0.15, 0.6 / FM_L.length) + (i > FM_O ? 0.02 : 0))).map((d) =>'],
    ['main.js', 'for (let i = 0; i < WORD.length; i++) {\n    if (LETTER_T[i] === null)', 'for (let i = 0; i < FM_L.length; i++) {\n    if (LETTER_T[i] === null)'],
    ['main.js', 'g.fillText(WORD[i], LETTER_X[i], WORD_BASE + r.dy);\n    if (ck > 0.01) { g.globalCompositeOperation = \'lighter\'; g.globalAlpha = r.a * 0.35 * ck; g.fillText(WORD[i],', 'g.fillText(FM_L[i], LETTER_X[i], WORD_BASE + r.dy);\n    if (ck > 0.01) { g.globalCompositeOperation = \'lighter\'; g.globalAlpha = r.a * 0.35 * ck; g.fillText(FM_L[i],'],
    ['main.js', "for (const ch of '思考，自有光') {", "for (const ch of '') {"],
    ['main.js', 'total = ew + gap * 2 + 1 + cw, x0', 'total = ew, x0'],
    ['main.js', 'g.fillStyle = WHITE(0.32); g.fillRect(Math.round(x0 + ew + gap), y - 23, 1, 27);', ''],
  ],
  // 07-liquid: the wordmark had to have four letters, one for each drop. A word of 3 to 14 letters is now shared out
  // among the four drops by width; three letters take a full stop as the fourth.
  '07-liquid': [
    ['js/textsdf.js', '  const { word, family,', `  const { word: given, family,`],
    ['js/textsdf.js', "  const cx = c0.getContext('2d');\n", `  const cx = c0.getContext('2d');
  const word = opts.fit ? fourParts(given, cx, opts) : [...given];
`],
    ['js/textsdf.js', 'size, tracking = 0, pad = 170, sigma = 5.0, variation = \'\' } = opts;', "size: most, tracking = 0, pad = 170, sigma = 5.0, variation = '' } = opts;"],
    ['js/textsdf.js', '  const fontStr = `${weight} ${size}px ${family}`;\n  cx.font = fontStr;\n', "  const full = word.join(''), size = opts.fit ? wordSize(full, cx, opts) : most;\n  const fontStr = `${weight} ${size}px ${family}`;\n  cx.font = fontStr;\n  if (opts.fit) cx.letterSpacing = `${tracking * size / most}px`;\n"],
    ['js/textsdf.js', 'const pre = cx.measureText(word.slice(0, i + 1)).width,', "const pre = cx.measureText(word.slice(0, i + 1).join('')).width,"],
    ['js/textsdf.js', 'xs.push(pre - one + tracking * i);\n    total = pre + tracking * i;', 'xs.push(pre - one + (opts.fit ? 0 : tracking * i));\n    total = pre + (opts.fit ? 0 : tracking * i);'],
    ['js/textsdf.js', 'const m = cx.measureText(word);', 'const m = cx.measureText(full);'],
    ['js/textsdf.js', "g.font = fontStr; g.fillStyle = '#fff';", "g.font = fontStr; g.letterSpacing = cx.letterSpacing; g.fillStyle = '#fff';"],
    ['js/textsdf.js', 'return { W, H, data: out, letters,', 'return { size, W, H, data: out, letters,'],
    ['js/textsdf.js', '// opts: { word, font', `/** FrameMotion: the size at which a word fits the frame, and its letters shared out among the four drops. */
function wordSize(text, cx, o) { cx.font = \`\${o.weight} \${o.size}px \${o.family}\`; return Math.min(o.size, o.size * 1380 / (cx.measureText(text).width + o.tracking * text.length)); }
function fourParts(given, cx, o) {
  const l = [...given.trim()]; if (l.length === 3) l.push('.');
  if (l.length < 4 || l.length > 14) throw new Error(\`mg-liquid: the word is 3 to 14 letters long, "\${given}" has \${[...given.trim()].length}\`);
  cx.font = \`\${o.weight} \${o.size}px \${o.family}\`;
  const w = (a, b) => cx.measureText(l.slice(a, b).join('')).width, n = l.length;
  let best = null, least = Infinity;
  for (let a = 1; a < n - 2; a++) for (let b = a + 1; b < n - 1; b++) for (let c = b + 1; c < n; c++) {
    const most = Math.max(w(0, a), w(a, b), w(b, c), w(c, n)); if (most < least - 0.01) { least = most; best = [a, b, c]; }
  }
  const [a, b, c] = best; return [l.slice(0, a), l.slice(a, b), l.slice(b, c), l.slice(c)].map((x) => x.join(''));
}

// opts: { word, font`],
    ['index.html', "buildLetterSDF({ word: 'drop',", "buildLetterSDF({ fit: true, word: 'drop',"],
    ['index.html', '  if (V5) word.massY =', '  if (!V5) word.massY = word.baseY - 100 * sdf.size / 400;\n  if (V5) word.massY ='],
  ],
  // 03-isometric: a longer name is set smaller. \`time: night\` plays the film's own night grade (js/night5.js, which its
  // author made for another cut) with this title, lit like a sign.
  '03-isometric': [
    ['js/main.js', "size: 2.2, depth: 0.36, bevel: 0.035, text: 'ISOPOLIS',", "size: 2.2 * ([...'ISOPOLIS'].length > 8 ? 7.4 / [...'ISOPOLIS'].length : 1), depth: 0.36, bevel: 0.035, text: 'ISOPOLIS',"],
    ['js/main.js', "const NIGHT = V5 && q.get('day5') !== '1';", 'const NIGHT = true;', 'night'],
    ['js/main.js', 'const title = await buildTitle(', 'fmTitle = await buildTitle(', 'night'],
    ['js/main.js', 'let title5 = null,', 'let fmTitle = null, title5 = null,', 'night'],
    ['js/main.js', 'title5.root.traverse((o) => s.add(o)); s.add(title5.ball); return s;', '(title5 ?? fmTitle).root.traverse((o) => s.add(o)); if (title5) s.add(title5.ball); return s;', 'night'],
    ['js/main.js', 'if (night) t5o.colA =', 'if (night && t5o) t5o.colA =', 'night'],
    ['js/title.js', "const inkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(PAL.ink), roughness: 0.55, metalness: 0, envMapIntensity: 0.5 });", "const inkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#FFF2D6'), emissive: new THREE.Color('#FFE6BC'), emissiveIntensity: 0.78, roughness: 0.55, metalness: 0, envMapIntensity: 0.5 });", 'night'],
    ['js/title.js', "new THREE.Color('#4B45A0')", "new THREE.Color('#3A40A0')", 'night'],
    ['js/title.js', '    ctx.fillStyle = PAL.ink;', "    ctx.fillStyle = '#F4F1FF';", 'night'],
    ['js/title.js', "ctx.fillStyle = '#4A4394';", "ctx.fillStyle = '#A9B2F5';", 'night'],
    ['js/title.js', 'new THREE.MeshStandardMaterial({ color: new THREE.Color(PAL.ink), roughness: 0.6 })', "new THREE.MeshStandardMaterial({ color: new THREE.Color('#7DF6F7'), emissive: new THREE.Color('#7DF6F7'), emissiveIntensity: 0.5, roughness: 0.6 })", 'night'],
  ],
  '10-synthwave': [
    // A short title is no taller than the sky allows, a long script line is set smaller, and Polish letters (which
    // Mr Dafoe lacks) are written in Kaushan Script.
    ['index.html', ': 200 * TITLE_W * TS / m.width;', ': Math.min(200 * TITLE_W * TS / m.width, 200 * 215 * TS / m.actualBoundingBoxAscent);'],
    ['index.html', "fetch('/_build/demos/10-synthwave/assets/fonts/MrDafoe-Regular.ttf')", "fetch(/[ąćęńśźżĄĆĘŃŚŹŻ]/.test('Midnight') ? '/_build/demos/10-synthwave/assets/fonts/KaushanScript-Regular.ttf' : '/_build/demos/10-synthwave/assets/fonts/MrDafoe-Regular.ttf')"],
    ['index.html', 'const sPath = dafoe.getPath(SCRIPT, 0, 0, SFS);', 'const FM_BB = dafoe.getPath(SCRIPT, 0, 0, SFS).getBoundingBox();\nconst sPath = dafoe.getPath(SCRIPT, 0, 0, SFS * Math.min(1, 860 / (FM_BB.x2 - FM_BB.x1), 300 / (FM_BB.y2 - FM_BB.y1)));'],
    ['index.html', 'renderer.setRenderTarget(maskRT); renderer.setClearColor(0x000000, 1); renderer.clear();',
      'renderer.setRenderTarget(maskRT); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(new THREE.Scene(), ocam);'],
    ['index.html', 'window.renderAt = async (t) => {\n', 'window.renderAt = async (t) => {\n  for (const g of [sctx, tctx, fctx, octx]) g.reset();\n'],
    ['index.html', '  V.uFlash.value = fr >= FS ? .34 * Math.exp(-uS * 20) : 0;\n',
      '  V.uFlash.value = fr >= FS ? .34 * Math.exp(-uS * 20) : 0;\n  if (V.uFlash.value < .001) V.uFlash.value = 0;\n'],
  ],
  // 22-hud: the drawing canvases kept their state (line style, letter spacing, alignment) from the last frame, so a
  // frame drawn after another one differed (up to 35 of 255 levels, 2026-12-22). reset() at the start of each layer.
  '22-hud': [
    ['js/hud.js', '  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.filter = \'none\';\n  ctx.clearRect(0, 0, W, H);\n  if (TXT_ON) { tctx',
      '  ctx.reset(); LGX.reset(); LTX.reset(); if (TXT_ON) tctx.reset();\n  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.filter = \'none\';\n  ctx.clearRect(0, 0, W, H);\n  if (TXT_ON) { tctx'],
  ],
};

/** FrameMotion's own scenes for a bundled film (mg-styles-engine/framemotion/), left out with `finish: "flat"`. */
const MG_SCENES = {'08-morph': ['morph-scenes.js', ''], '05-cel-boil': ['spark-letters.js', 'js']};

/**
 * FrameMotion's fixes to bundled anidoodle files, as {path under src/: [[upstream text, fixed text]]}, applied by
 * the anidoodle builder while bundling. scrapbookKit.ts staged(): going back to an earlier step cleared the cached
 * base and drew it again on the same canvas, whose drawing state (line dash, filter, shadow and the rest) was left
 * from later steps, so a frame drawn after a later one differed slightly (2026-11-20 review: frame 200 after 230).
 * A fresh canvas starts every rebuilt base from the default state.
 */
const AD_FIXES = {
  'canvas-core/scrapbookKit.ts': [[
    'if (c.k > k) { c.L.ctx.setTransform(1, 0, 0, 1, 0, 0); c.L.ctx.clearRect(0, 0, DW, DH); c.k = 0; }',
    'if (c.k > k) { c = { k: 0, L: env.canvas(DW, DH) }; env.cache.set(key, c); }',
  ]],
};

// Math.random at load (three.js draws its GTAO noise with it: Lemo's Tilt-Shift, the cutaway films) differed on every
// page load, so a frame depended on which load drew it: a page given this draws from a fixed seed instead.
const SEEDED_RANDOM = `<script>(() => { let a = 0x9e3779b9; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0;
let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();</script>`;

const builders = {
  /** Animate engine: copy a piece and assemble its single index.html with the engine's own build tool. */
  async animate(entry, enginesRoot, params = {}) {
    const tool = path.join(sibling(enginesRoot, 'animate-engine'), 'tools/build.mjs');
    const piece = params.film ? given(enginesRoot, params.film) : path.resolve(enginesRoot, entry.build.piece);
    const dir = temp(entry.id);
    fs.cpSync(piece, dir, {recursive: true});
    // FrameMotion's own scenes for the bundled starter, on unless the finish is 'flat'
    const own = entry.build.finish, finish = own && (params.finish || own.name);
    if (own && ![own.name, 'flat'].includes(finish)) throw new RangeError(`${entry.id}: finish is ${own.name} or flat (got ${finish})`);
    if (own && finish === own.name && !params.film) fs.cpSync(path.join(sibling(enginesRoot, 'animate-engine'), 'framemotion', own.folder), path.join(dir, 'src'), {recursive: true});
    swapFolder(entry, dir, params);
    const run = spawnSync(process.execPath, [tool, dir], {encoding: 'utf8'});
    if (run.status !== 0) throw new Error(`Animate build failed: ${run.stderr || run.stdout}`);
    // the kit letters in whichever handwriting font the computer has; without one (most servers) that was a plain
    // serif. Outfit (it has the Polish letters) is served beside the page, so the starter looks the same everywhere and a film never falls to serif.
    const page = path.join(dir, 'index.html'), files = path.join(enginesRoot, 'node_modules/@fontsource/outfit/files');
    let html = fs.readFileSync(page, 'utf8');
    if (/\bconst HAND = /.test(html) && fs.existsSync(files)) {
      const faces = [['latin', 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122'], ['latin-ext', 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1E9F']].map(([set, range]) => {
        fs.copyFileSync(path.join(files, `outfit-${set}-600-normal.woff2`), path.join(dir, `fm-hand-${set}.woff2`));
        return `@font-face{font-family:"FM Hand";src:url(fm-hand-${set}.woff2) format("woff2");unicode-range:${range}}`;
      }).join('');
      html = html.replace('</head>', () => `<style>${faces}</style></head>`)
        .replace(/(<body[^>]*>)/, (m) => `${m}<span style="position:absolute;opacity:0;font-family:'FM Hand'">aą</span>`)
        .replace(/(\bconst HAND = ')([^']*)'/, (m, a, stack) => (own && !params.film ? `${a}"FM Hand", ${stack}'` : `${a}${stack.replace(/, *cursive$/, '')}, "FM Hand", cursive'`));
      fs.writeFileSync(page, html);
    }
    // a piece laid out in fractions of the frame draws the other formats itself (?format=)
    const {width: w, height: h} = {...entry.size, ...params}, step = (a, b) => (b ? step(b, a % b) : a), format = `${w / step(w, h)}:${h / step(w, h)}`;
    // Leave the canvas on the requested frame. Otherwise the kit keeps
    // painting its live preview between the renderer's seeks.
    return {dir, page: 'index.html', query: {export: '1', ...(entry.frame?.includes(format) ? {format} : {})}};
  },
  /** Anatomy engine: its own page builder (studio.mjs buildPage) in svg, webgl or 3d mode. */
  async anatomy(entry, enginesRoot, params = {}) {
    if (entry.build.spec) {
      // FrameMotion's explainer: an object from a film file comes apart and names its parts (anatomy-engine/framemotion)
      const engine = sibling(enginesRoot, 'anatomy-engine'), {spec: film} = readSpec(entry, enginesRoot, entry.build.spec, params), dir = temp(entry.id);
      try { (await import(pathToFileURL(path.join(engine, 'framemotion/check.mjs')).href)).checkFilm(film); } catch (e) { throw new RangeError(`${entry.id}: ${e.message}`); }
      const faces = [500, 700].flatMap((weight) => ['latin', 'latin-ext'].map((set) => {
        const file = `archivo-narrow-${set}-${weight}-normal.woff2`;
        fs.copyFileSync(path.join(enginesRoot, 'node_modules/@fontsource/archivo-narrow/files', file), path.join(dir, file));
        const range = set === 'latin' ? 'U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212' : 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1E9F,U+1EF2-1EFF';
        return `@font-face{font-family:"Archivo Narrow";font-weight:${weight};src:url(${file}) format("woff2");unicode-range:${range}}`;
      })).join('\n');
      const size = {width: params.width ?? entry.size.width, height: params.height ?? entry.size.height, fps: entry.fps ?? 30};
      const {build} = await import(pathToFileURL(path.join(enginesRoot, 'node_modules/esbuild/lib/main.js')).href);
      const source = `import {createExplainer} from ${JSON.stringify(path.join(engine, 'framemotion/explainer.mjs'))};
import {defineEngine} from ${JSON.stringify(path.join(enginesRoot, 'kit/engine-kit.mjs'))};
const canvas = document.getElementById('c');
createExplainer({canvas, film: window.EXPLAINER, ...${JSON.stringify(size)}}).then((made) => {
  window.__framemotion = {engine: defineEngine({id: ${JSON.stringify(entry.id)}, ...made}), canvas, ready: true};
});`;
      const out = await build({stdin: {contents: source, resolveDir: dir, loader: 'js'}, bundle: true, write: false, format: 'iife', target: 'es2022', logLevel: 'silent',
        plugins: [{name: 'engines-kit', setup(b) { b.onResolve({filter: /engines\/kit\/[a-z-]+\.mjs$/}, ({path: name}) => ({path: path.join(enginesRoot, 'kit', path.basename(name))})); }}]});
      fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><style>${faces}\nhtml,body{margin:0}canvas{display:block}</style></head><body><canvas id="c"></canvas>
<script>window.EXPLAINER = ${JSON.stringify(film).replace(/</g, '\\u003c')};</script>
<script>${out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`);
      return {dir, page: 'index.html', query: {}};
    }
    const studio = await import(pathToFileURL(path.join(sibling(enginesRoot, 'anatomy-engine'), 'studio.mjs')).href);
    const dir = temp(entry.id);
    fs.writeFileSync(path.join(dir, 'index.html'), studio.buildPage({...entry.build.options, width: params.width ?? entry.size.width, height: params.height ?? entry.size.height}));
    return {dir, page: 'index.html'};
  },
  /** A finished composition folder of the package (an example with its own copy of a kit), copied as is. */
  async folder(entry, enginesRoot, params = {}) {
    const source = params.film ? given(enginesRoot, params.film) : path.resolve(enginesRoot, entry.build.path);
    if (!params.film) {
      const assets = path.resolve(enginesRoot, '..');
      if (!source.startsWith(assets + path.sep)) throw new Error(`${entry.id}: build.path must stay inside the skill's assets`);
      sibling(enginesRoot, path.relative(assets, source).split(path.sep)[0]);
    }
    const dir = temp(entry.id);
    fs.cpSync(source, dir, {recursive: true});
    swapFolder(entry, dir, params);
    return {dir, page: entry.build.page ?? 'index.html'};
  },
  /**
   * Cutaway engine (bundled Nyxera0x/cutaway plus FrameMotion's teardown): bundle a sim folder
   * (a main.js on the cutaway kit: an upstream film or a teardown spec) into one page with the
   * engine's own build tool, then expose its pure SIM.render(t) as renderFrame. three.js, esbuild
   * and the fonts come from this engines folder.
   */
  async cutaway(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'cutaway-engine');
    const dir = temp(entry.id);
    let sim;
    if (entry.build.spec) {
      // a teardown from its spec.json alone: the page's main.js is written here, so the spec can live anywhere
      const {spec} = readSpec(entry, enginesRoot, entry.build.spec, params);
      sim = path.join(dir, entry.id);
      fs.mkdirSync(sim);
      fs.writeFileSync(path.join(sim, 'spec.json'), JSON.stringify(spec));
      const teardown = JSON.stringify(path.join(engine, 'framemotion/teardown.js'));
      fs.writeFileSync(path.join(sim, 'main.js'), `import {runTeardown} from ${teardown};\nimport SPEC from './spec.json';\nrunTeardown(SPEC);\n`);
    } else {
      sim = params.film ? given(enginesRoot, params.film) : path.resolve(enginesRoot, entry.build.sim);
      // FrameMotion's own look over an upstream film: a main.js written here runs it with the film's timeline
      if (entry.build.look && !params.film && params.look !== 'page') {
        const {name, module, run} = entry.build.look;
        if (params.look && params.look !== name) throw new RangeError(`${entry.id}: look is ${name} or page (got ${params.look})`);
        const timeline = fs.readFileSync(path.join(sim, 'timeline.json'), 'utf8');
        sim = path.join(dir, entry.id);
        fs.mkdirSync(sim);
        fs.writeFileSync(path.join(sim, 'timeline.json'), timeline);
        fs.writeFileSync(path.join(sim, 'main.js'), `import {${run}} from ${JSON.stringify(path.join(engine, 'framemotion', module))};\nimport TL from './timeline.json';\nwindow.__lookReady = false;\n${run}(TL);\n`);
      }
    }
    if (!fs.existsSync(path.join(sim, 'main.js'))) throw new Error(`${entry.id}: no main.js in ${sim}`);
    const run = spawnSync(process.execPath, [path.join(engine, 'sims/build.mjs'), sim], {encoding: 'utf8', cwd: dir,
      env: {...process.env, CUTAWAY_DEPS: path.resolve(enginesRoot, 'node_modules'), CUTAWAY_OUT: dir}});
    if (run.status !== 0) throw new Error(`Cutaway build failed: ${run.stderr || run.stdout}`);
    const page = `dist/${path.basename(sim)}.html`;
    let html = fs.readFileSync(path.join(dir, page), 'utf8');
    // capture mode: the page draws only when asked; renderFrame waits for the sim's setup to finish
    html = html.replace('<script type="module">', () => `${SEEDED_RANDOM}\n<script>window.__CAPTURE = true;</script>\n<script type="module">`);
    const tail = html.lastIndexOf('</body>');
    html = html.slice(0, tail) + `<script>
    (function wait() {
      const sim = window.SIM;
      if (!sim || !sim.ready || window.__lookReady === false) return setTimeout(wait, 20);
      window.FILM_INFO = {W: innerWidth, H: innerHeight, FPS: sim.fps, frames: Math.round(sim.duration * sim.fps)};
      window.renderFrame = (t) => sim.render(t);
    })();
  </script>
` + html.slice(tail);
    fs.writeFileSync(path.join(dir, page), html);
    if (!entry.build.spec) swapFolder(entry, dir, params, (rel) => /(^|[\\/])(three|vendor)/.test(rel));
    return {dir, page};
  },
  /**
   * Launch engine (bundled Kimeur/motion-launch-videos): a style's film.html (its template, or the user's
   * own film folder holding film.html and assets/) with its fonts from this engines folder's @fontsource
   * packages, assembled into one offline page by the engine's own build.mjs. The page's renderFrame(n)
   * (a frame number, with its motion blur) is exposed as renderFrameAt(t) once the fonts and layout are ready.
   */
  async launch(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'launch-engine');
    const style = entry.build.style;
    const template = path.join(engine, 'styles', style ?? '', 'templates');
    if (!style || !fs.existsSync(path.join(template, 'film.html'))) throw new Error(`${entry.id}: unknown launch style "${style}" (see launch-engine/styles)`);
    const source = params.film ? given(enginesRoot, params.film) : entry.build.film ? path.resolve(enginesRoot, entry.build.film) : template;
    if (!fs.existsSync(path.join(source, 'film.html'))) throw new Error(`${entry.id}: no film.html in ${source}`);
    const dir = temp(entry.id);
    const film = path.join(dir, 'film');
    fs.mkdirSync(path.join(film, 'src'), {recursive: true});
    if (fs.existsSync(path.join(source, 'assets'))) fs.cpSync(path.join(source, 'assets'), path.join(film, 'assets'), {recursive: true});
    let html = fs.readFileSync(path.join(source, 'film.html'), 'utf8');
    // the registry may adjust a bundled film at build time, so the file stays as upstream ships it
    // (its sha256 is pinned): each edit is an exact [from, to] that must occur once
    for (const [from, to] of params.film ? [] : entry.build.edits ?? []) {
      const at = html.indexOf(from);
      if (at < 0 || html.indexOf(from, at + 1) >= 0) throw new Error(`${entry.id}: the build edit "${from}" must occur exactly once in ${path.join(source, 'film.html')}`);
      html = html.slice(0, at) + to + html.slice(at + from.length);
    }
    // FrameMotion's own finish on a bundled film: exact edits kept in launch-engine/framemotion, on unless it is 'flat'
    if (entry.build.finish) {
      const {name, module} = entry.build.finish, finish = params.finish || name;
      if (![name, 'flat'].includes(finish)) throw new RangeError(`${entry.id}: finish is ${name} or flat (got ${finish})`);
      if (finish === name && !params.film) {
        const {default: edits} = await import(pathToFileURL(path.join(engine, 'framemotion', module)).href);
        for (const [from, to] of edits) {
          if (html.split(from).length !== 2) throw new Error(`${entry.id}: the film has changed; the ${name} finish has no place for "${from.slice(0, 60)}"`);
          html = html.replace(from, () => to);
        }
      }
    }
    const swaps = swapsOf(entry, params), found = new Set();
    // Keep the sample's line breaks until the title changes. A particle film
    // drops its broken line. A chart replaces the whole two-line format patch.
    for (const [word, {size, broken, oneLine, letter, most}] of params.film ? [] : Object.entries(entry.build.own_word ?? {})) {
      if (!swaps.replace[word] || swaps.replace[word] === word) continue;
      const lines = html.split('\n'), kept = broken ? lines.filter((line) => !line.includes(broken)) : lines;
      if ((broken && kept.length !== lines.length - 1) || html.split(size).length !== 2) throw new Error(`${entry.id}: the film has changed; "${word}" cannot be fitted`);
      html = kept.join('\n').replace(size, () => `${oneLine ?? size}, fit: ${Math.min(most, letter * [...swaps.replace[word]].length)}`);
    }
    // In several bundled launch films ACME is both the text and the line id.
    // Renaming the line can give it the same id as another line or format patch.
    html = swapSource(html, {...swaps, keepIds: !params.film}, found);
    checkFound(entry, swaps, found);
    // The two built-in type films know the gaps that need adjusting for
    // their own words. Apply the same ink test to new names before animating.
    if (!params.film && style === 'motion-launch-videos') {
      const changed = Object.entries(swaps.replace).filter(([key, value]) => key !== value).map(([, value]) => value);
      if (changed.length) {
        // Keep the beat, but use a shorter subdivision if the last
        // letter of the closing card would still be moving at the cut.
        const beat = "const st = noteSec(e.stagger != null ? e.stagger : 16), spr = e.spring || 'LAND';";
        if (html.split(beat).length !== 2) throw new Error(`${entry.id}: cannot locate the letter timing`);
        html = html.replace(beat, () => `let st = noteSec(e.stagger != null ? e.stagger : 16), spr = e.spring || 'LAND';
        if (Sc.wrap && Ln.slots > 1) {
          const fall = Math.max(settle(SP[spr]), settle(SP.FADE), settle(SP.FOCUS));
          const room = DUR - 2 / FPS - e.at - fall;
          while (room > 0 && st * (Ln.slots - 1) > room) st *= 0.5;
        }`);
        const line = 'const Ln = layoutLine(ls);';
        if (html.split(line).length !== 2) throw new Error(`${entry.id}: cannot locate the type layout`);
        html = html.replace(line, () => `if (!ls.text.trim()) {
        // An editor can omit the URL or another spare line. The mask
        // transition still needs the letterforms it opens through.
        if (FILM.scenes.some(s => s.mask?.line === ls.id)) throw new Error(ls.id + ' needs a word for the wipe into the next scene.');
        if (!spec.lines.some(l => l.text.trim())) throw new Error('Keep a line of text in ' + spec.id + '.');
        return;
      }
      let Ln = layoutLine(ls);
      const edited = ${JSON.stringify(changed).replace(/</g, '\\u003c')};
      if (ls.fit && edited.includes(ls.text)) {
        // These cards read from top to bottom. Leave the previous line
        // and the rule in place, and allow the next edit to fit in turn.
        const next = spec.lines[li + 1], rule = spec.rules?.[0];
        const top = Math.max(MARGIN - 1, (Sc.lines.at(-1)?.bottom ?? 0) + 1, ls.clipBelow ? gridY(ls.clipBelow) + 1 : 0);
        let bottom = H - MARGIN + 1;
        if (!li && rule) bottom = gridY(rule.y) - 1;
        else if (next?.text.trim()) {
          const below = layoutLine(next);
          bottom = below.top - 1;
          // Split the available height when both lines need fitting.
          if (edited.includes(next.text)) bottom = Math.max(bottom, (top + below.baseline) / 2);
        } else if (spec.crumbs?.length) {
          const credit = spec.crumbs[0];
          bottom = Math.min(bottom, gridY(credit.baseline, credit.pin) - MONO.cap - 1);
        }
        for (let pass = 0; pass < 4; pass++) {
          const close = pairGaps({...Ln, spec: ls}).filter(p => p.fix != null);
          const wide = Ln.inkR > W - MARGIN + 1 || Ln.inkL < MARGIN - 1;
          const tall = Ln.top < top || Ln.bottom > bottom;
          if (!close.length && !wide && !tall) break;
          // Allow two grid units between lines. Lift a descender on the
          // grid before shrinking a word that already fits in the space.
          const scale = tall ? Math.min(1, (bottom - top - 4 * UNIT) / Math.max(1, Ln.bottom - Ln.top),
            (Ln.baseline - top - 2 * UNIT) / Math.max(1, Ln.baseline - Ln.top)) : 1;
          if (Ln.bottom > bottom) {
            const lift = Ln.baseline + (Ln.bottom - Ln.baseline) * scale - bottom + 2 * UNIT;
            ls.baseline -= Math.max(0, Math.ceil(lift / UNIT)) * UNIT;
          }
          if (wide || scale < 1) ls.fit = (Math.min(MEASURE, Ln.inkR - Ln.inkL) * scale - UNIT) / FS;
          ls.pairs = {...ls.pairs, ...Object.fromEntries(close.map(p => [p.pair, p.fix]))};
          Ln = layoutLine(ls);
        }
      }`);
      }
    }
    // letters beyond basic Latin (ą, ę, ł, ś, ż ...): each latin face gets its Latin Extended twin
    const extended = /[Ā-ɏḀ-ỿ]/.test(html);
    const fontsource = path.join(enginesRoot, 'node_modules', '@fontsource');
    const font = (pkg, file) => {
      const from = path.join(fontsource, pkg, 'files', file);
      if (!fs.existsSync(from)) throw new Error(`${entry.id}: font ${file} is not in @fontsource/${pkg}; add the package at an exact version to the engines folder's package.json`);
      fs.mkdirSync(path.join(film, 'fonts'), {recursive: true});
      fs.copyFileSync(from, path.join(film, 'fonts', file));
      fs.copyFileSync(path.join(fontsource, pkg, 'LICENSE'), path.join(film, 'fonts', `OFL-${pkg}.txt`));
    };
    // Lilita One and Fredoka have no ą ć ę ń ś ź ż at all, and those letters fell to a serif inside the word: a film
    // that uses them is lettered in Outfit, which has them, at the nearest weight
    if (/[ąćęńśźżĄĆĘŃŚŹŻ]/.test(html)) {
      html = html.replace(/__FONT:(lilita-one|fredoka)-(latin|latin-ext)-(\d+)-normal\.woff2__/g, (m, pkg, set, weight) => `__FONT:outfit-${set}-${pkg === 'fredoka' ? weight : 900}-normal.woff2__`);
    }
    html = html.replace(/@font-face\s*\{[^}]*__FONT:([a-z0-9-]+?)-latin-(\d+)-(normal|italic)\.woff2__[^}]*\}/g, (rule, pkg, weight, style) => {
      font(pkg, `${pkg}-latin-${weight}-${style}.woff2`);
      if (!extended) return rule;
      const ranges = JSON.parse(fs.readFileSync(path.join(fontsource, pkg, 'unicode.json'), 'utf8'))['latin-ext'];
      if (!ranges) return rule;
      font(pkg, `${pkg}-latin-ext-${weight}-${style}.woff2`);
      const twin = rule.replace(`-latin-${weight}-`, `-latin-ext-${weight}-`).replace(/\}$/, `;unicode-range:${ranges}}`);
      return `${rule}\n${twin}`;
    });
    for (const m of html.matchAll(/__FONT:([a-z0-9-]+?)-(latin-ext|latin|cyrillic|greek|vietnamese)-(\d+)-(normal|italic)\.woff2__/g)) {
      if (!fs.existsSync(path.join(film, 'fonts', m[0].slice(7, -2)))) font(m[1], m[0].slice(7, -2));
    }
    fs.writeFileSync(path.join(film, 'src', 'film.html'), html);
    const run = spawnSync(process.execPath, [path.join(engine, 'shared/scripts/build.mjs'), film], {encoding: 'utf8'});
    if (run.status !== 0) throw new Error(`Launch build failed: ${run.stderr || run.stdout}`);
    let page = fs.readFileSync(path.join(film, 'film.html'), 'utf8');
    const tail = page.lastIndexOf('</body>');
    page = page.slice(0, tail) + `<script>
    (function () {
      // the film's own renderFrame(n) takes a frame number and stays as it is (its critique calls it);
      // renderFrameAt(t) appears once the fonts and layout are ready
      window.ready.then(() => {
        window.FILM_INFO = {W: window.WIDTH, H: window.HEIGHT, FPS: window.FPS, frames: Math.round(window.DURATION * window.FPS)};
        window.renderFrameAt = (t) => { window.renderFrame(Math.round(t * window.FPS)); };
      });
    })();
  </script>
` + page.slice(tail);
    fs.writeFileSync(path.join(film, 'film.html'), page);
    const query = {capture: '1'};
    const {width: w, height: h} = {...entry.size, ...params}, step = (a, b) => (b ? step(b, a % b) : a);
    const asked = params.width || params.height ? `${w / step(w, h)}:${h / step(w, h)}` : entry.build.format;
    if (asked) query.format = String(asked).replace(':', 'x');
    return {dir, page: 'film/film.html', query};
  },
  /**
   * kaventro/motion-designer film templates: shared/ plus one kind (blank, overlay, mobile, desktop,
   * story), assembled the way its new_film.sh does. The page draws on window.seek(t) with ?render.
   */
  async kaventro(entry, enginesRoot, params = {}) {
    const templates = path.join(sibling(enginesRoot, 'kaventro-engine'), 'templates');
    const kind = entry.build.kind;
    if (!['blank', 'overlay', 'mobile', 'desktop', 'story'].includes(kind)) throw new Error(`Unknown kaventro kind "${kind}"`);
    const dir = temp(entry.id);
    fs.cpSync(path.join(templates, 'shared'), path.join(dir, 'src'), {recursive: true});
    fs.cpSync(params.film ? given(enginesRoot, params.film) : path.join(templates, kind), path.join(dir, 'src'), {recursive: true});
    swapFolder(entry, dir, params);
    fs.mkdirSync(path.join(dir, 'audio'));   // the film's music goes here; a silent render needs none
    // FrameMotion's studio around the bundled app films (kaventro-engine/framemotion), on unless the finish is 'flat'
    const own = entry.build.finish, finish = own && (params.finish || (params.film ? 'flat' : own));
    if (own && ![own, 'flat'].includes(finish)) throw new RangeError(`${entry.id}: finish is ${own} or flat (got ${finish})`);
    if (own && finish === own) {
      fs.copyFileSync(path.join(templates, '../framemotion', {story: 'story.js', overlay: 'overlay.js'}[kind] ?? 'studio.js'), path.join(dir, 'src/fm-studio.js'));
      const page = path.join(dir, 'src/index.html'), html = fs.readFileSync(page, 'utf8'), tag = '<script src="scenes.js"></script>';
      if (html.split(tag).length !== 2) throw new Error(`${entry.id}: the page has no place for the studio (it does not load scenes.js once)`);
      fs.writeFileSync(page, html.replace(tag, `${tag}\n<script src="fm-studio.js"></script>`));
    }
    return {dir, page: 'src/index.html', query: {render: '1'}};
  },
  /**
   * Stickman engine (bundled Stickman Kino plus FrameMotion's reel additions): copy a film folder
   * (film.json + scenes.js), compose its page with the engine's own compose(), add the reel
   * additions and a seek(t) on the film's one paused timeline. GSAP comes from this engines folder.
   */
  async stickman(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'stickman-engine');
    const film = params.film ? given(enginesRoot, params.film) : path.resolve(enginesRoot, entry.build.film);
    const dir = temp(entry.id);
    fs.cpSync(film, dir, {recursive: true});
    swapFolder(entry, dir, params);
    const script = `import {compose} from ${JSON.stringify(pathToFileURL(path.join(engine, 'lib/film.mjs')).href)};
      const r = compose(process.argv[1]); console.log(JSON.stringify({W: r.W, H: r.H, total: r.total}));`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script, dir], {
      encoding: 'utf8', env: {...process.env, NODE_PATH: path.join(enginesRoot, 'node_modules')}});
    if (run.status !== 0) throw new Error(`Stickman compose failed: ${run.stderr || run.stdout}`);
    const {W, H, total} = JSON.parse(run.stdout.trim().split('\n').pop());
    const ours = path.join(engine, 'framemotion');
    fs.copyFileSync(path.join(ours, 'reel.js'), path.join(dir, '.sm/fm-reel.js'));
    fs.copyFileSync(path.join(ours, 'reel.css'), path.join(dir, '.sm/fm-reel.css'));
    fs.cpSync(path.join(ours, 'fonts'), path.join(dir, '.sm/fm-fonts'), {recursive: true});
    const words = wordTimes(dir);
    // the painted place behind the figures (framemotion/places.js): the call's, else the film's own, else the sample's
    const own = JSON.parse(fs.readFileSync(path.join(dir, 'film.json'), 'utf8')).place;
    const place = (params.place || own) ?? (params.film ? 'none' : entry.build.place ?? 'none');
    if (!['none', 'auto', 'meadow', 'city', 'night'].includes(place)) throw new RangeError(`${entry.id}: place is none, auto, meadow, city or night (got ${place})`);
    fs.copyFileSync(path.join(ours, 'places.js'), path.join(dir, '.sm/fm-places.js'));
    const fps = entry.fps ?? 30;
    let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    html = html.replace('<link rel="stylesheet" href=".sm/sm.css">', '<link rel="stylesheet" href=".sm/sm.css">\n  <link rel="stylesheet" href=".sm/fm-reel.css">');
    // GSAP writes translate3d while a tween runs, which makes every limb a texture that Chromium turns on the emulated
    // graphics card. Its edges then depended on what the browser had drawn before (CI on some machines, 2026-12-23).
    // With plain 2D transforms the figure is drawn in place: the same every time, and sharper.
    html = html.replace('<script src="film.js"></script>', () => '<script>gsap.config({force3D: false});</script>\n<script src="film.js"></script>\n' +
      (words ? `  <script>window.SM_WORDS = ${JSON.stringify(words).replace(/</g, '\\u003c')};</script>\n` : '') +
      '  <script src=".sm/fm-reel.js"></script>' +
      (place === 'none' ? '' : `\n  <script>window.SM_PLACE = ${JSON.stringify(place)};</script>\n  <script src=".sm/fm-places.js"></script>`));
    const tail = html.lastIndexOf('</body>');
    html = html.slice(0, tail) + `<script>
    window.FILM_INFO = {W: ${W}, H: ${H}, FPS: ${fps}, frames: ${Math.round(total * fps)}};
    // HyperFrames shows one clip section at a time from its data-start and data-duration; outside
    // HyperFrames the seek does the same, then moves the film's one timeline. Going back, it passes through 0:
    // GSAP leaves a set() or an overlapping tween of a later moment in place when it steps straight back
    // (stickman-vertical drew a caption of the later frame).
    let at = 0;
    window.seek = (t) => {
      const clips = [...document.querySelectorAll('section.clip')];
      const last = clips[clips.length - 1];
      for (const s of clips) {
        const a = +s.dataset.start, b = a + +s.dataset.duration;
        s.style.visibility = (t >= a && t < b) || (s === last && t >= b) ? 'visible' : 'hidden';
      }
      const film = window.__timelines.stickman;
      // the places are painted before the first move of the timeline, so their shadows are on it from the start
      if (window.SM_BEFORE) for (const f of window.SM_BEFORE.splice(0)) f();
      if (t < at) film.seek(0);
      film.seek(t);
      if (window.SM_AFTER) for (const f of window.SM_AFTER) f(t);
      at = t;
    };
  </script>
` + html.slice(tail);
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    return {dir, page: 'index.html'};
  },
  /**
   * Reels engine (bundled claude-animation-skills reel styles). A spec style (graph, map-route,
   * minimal-line-art, hairline-tree, voxel-build, ps1-low-poly) is filled and checked by the style's own build.py through framemotion/spec.py,
   * then its template gets the spec, the kit's fonts and GSAP or three.js from this engines folder
   * (upstream's setup.sh fetched them from a CDN). The what-if-3d style copies a three.js film folder
   * (the bundled example, or a user's copy) and points its import map at this folder's three.js.
   * Every page gets window.seek(t) and window.FILM_INFO.
   */
  async reels(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'reels-engine');
    const style = entry.build.style;
    const fps = entry.fps ?? 30;
    const nm = path.join(enginesRoot, 'node_modules');
    const link = (from, to) => { fs.mkdirSync(path.dirname(to), {recursive: true}); fs.copyFileSync(from, to); };
    const three = (dir, files) => {
      link(path.join(nm, 'three/build/three.module.js'), path.join(dir, 'vendor/three/three.module.js'));
      link(path.join(nm, 'three/build/three.core.js'), path.join(dir, 'vendor/three/three.core.js'));
      for (const f of files) link(path.join(nm, 'three/examples/jsm', f), path.join(dir, 'vendor/three/addons', f));
    };
    // The kit's fonts are basic Latin subsets. Copy with letters beyond it (ą, ę, ł, ś, ż …) gets each
    // face's Latin Extended twin from this folder's @fontsource packages, with its unicode-range.
    const FAMILY = {'Inter': 'inter', 'Inter Tight': 'inter-tight', 'Poppins': 'poppins', 'JetBrains Mono': 'jetbrains-mono', 'Cap': 'montserrat'};
    const extended = (text) => /[\u0100-\u024f\u1e00-\u1eff]/.test(text);
    const twins = (dir, html) => {
      let css = '';
      for (const m of html.matchAll(/@font-face\s*\{[^}]*font-family:\s*'([^']+)'[^}]*?font-weight:\s*(\d+)[^}]*\}|@font-face\s*\{[^}]*?font-weight:\s*(\d+)[^}]*font-family:\s*'([^']+)'[^}]*\}/g)) {
        const family = m[1] ?? m[4], weight = m[2] ?? m[3], pkg = FAMILY[family];
        if (!pkg) continue;
        const file = `${pkg}-latin-ext-${weight}-normal.woff2`;
        const ranges = JSON.parse(fs.readFileSync(path.join(nm, '@fontsource', pkg, 'unicode.json'), 'utf8'))['latin-ext'];
        link(path.join(nm, '@fontsource', pkg, 'files', file), path.join(dir, 'fonts', file));
        link(path.join(nm, '@fontsource', pkg, 'LICENSE'), path.join(dir, 'fonts', `OFL-${pkg}-npm.txt`));
        css += `@font-face{font-family:'${family}';font-weight:${weight};src:url(fonts/${file}) format('woff2');unicode-range:${ranges}}\n`;
      }
      return css ? html.replace('</style>', `${css}</style>`) : html;
    };
    const finish = (dir, html, seek, W, H, frames, query) => {
      const tail = html.lastIndexOf('</body>');
      // A module script runs after the page's own modules, so the film's clock exists by then.
      html = html.slice(0, tail) + `<script type="module">
    window.FILM_INFO = {W: ${W}, H: ${H}, FPS: ${fps}, frames: ${frames}};
    window.seek = ${seek};
  </script>
` + html.slice(tail);
      fs.writeFileSync(path.join(dir, 'index.html'), html);
      return {dir, page: 'index.html', ...(query ? {query} : {})};
    };
    if (style === 'what-if-3d') {
      const film = params.film ? given(enginesRoot, params.film) : path.resolve(enginesRoot, entry.build.film ?? '../reels-engine/styles/what-if-3d/engine');
      const dir = temp(entry.id);
      fs.cpSync(film, dir, {recursive: true, filter: (p) => !p.slice(film.length).includes(`${path.sep}node_modules`)});
      swapFolder(entry, dir, params);
      let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
      html = html.replace('./node_modules/three/build/three.module.js', './vendor/three/three.module.js')
        .replace('./node_modules/three/examples/jsm/', './vendor/three/addons/')
        .replace('node_modules/@fontsource/montserrat/files/montserrat-latin-700-normal.woff2', 'fonts/montserrat-latin-700-normal.woff2');
      link(path.join(nm, '@fontsource/montserrat/files/montserrat-latin-700-normal.woff2'), path.join(dir, 'fonts/montserrat-latin-700-normal.woff2'));
      link(path.join(nm, '@fontsource/montserrat/LICENSE'), path.join(dir, 'fonts/OFL-montserrat.txt'));
      // Copy every three.js addon the film's modules reach, following the addons' own relative imports.
      const jsm = path.join(nm, 'three/examples/jsm');
      const used = new Set();
      const visit = (file) => {
        for (const m of fs.readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)) {
          const s = m[1];
          let rel = null;
          if (s.startsWith('three/addons/')) rel = s.slice('three/addons/'.length);
          else if (/^\.\.?\//.test(s) && file.startsWith(jsm + path.sep)) rel = path.relative(jsm, path.resolve(path.dirname(file), s));
          if (rel && !used.has(rel)) { used.add(rel); visit(path.join(jsm, rel)); }
        }
      };
      for (const f of fs.readdirSync(path.join(dir, 'src'))) if (f.endsWith('.js')) visit(path.join(dir, 'src', f));
      three(dir, [...used]);
      html = twins(dir, html);
      return finish(dir, html.replace('<div id="hud"></div>', '<div id="hud" hidden></div>'),
        '(t) => { window.renderAt(t); }', 720, 1280, 'Math.floor(window.DURATION * ' + fps + ')', {render: '1'});
    }
    if (!['graph', 'map-route', 'minimal-line-art', 'voxel-build', 'ps1-low-poly', 'hairline-tree'].includes(style)) throw new Error(`Unknown reels style "${style}"`);
    const source = readSpec(entry, enginesRoot, entry.build.spec, params);
    const dir = temp(entry.id);
    const specFile = path.join(dir, 'spec.json');
    // The map's own small words in the film's language; upstream writes them in English inside its template.
    const {words, locale, mood = 'dusk', ...rest} = source.spec;
    if (style === 'map-route') source.spec = rest;
    // Upstream's cottage stands in noon light; FrameMotion lets the day pass while it is built ("mood": "day" keeps noon).
    const {mood: hour = 'evening', ...cottage} = source.spec;
    if (style === 'voxel-build') {
      if (!['evening', 'day'].includes(hour)) throw new Error(`${entry.id}: mood is "evening" or "day" (got ${JSON.stringify(hour)})`);
      source.spec = cottage;
    }
    // Behind upstream's train the light stayed a warm evening; FrameMotion lets years pass ("mood": "evening" keeps it).
    const {mood: season = 'years', ...platform} = source.spec;
    if (style === 'ps1-low-poly') {
      if (!['years', 'evening'].includes(season)) throw new Error(`${entry.id}: mood is "years" or "evening" (got ${JSON.stringify(season)})`);
      source.spec = platform;
    }
    fs.writeFileSync(specFile, JSON.stringify(source.spec));
    const run = spawnSync('python3', ['-I', '-B', path.join(engine, 'framemotion/spec.py'), style, specFile], {encoding: 'utf8'});
    if (run.status !== 0) throw new RangeError(`${entry.id}: spec check failed: ${run.stderr || run.stdout}`);
    const {spec, duration} = JSON.parse(run.stdout.trim().split('\n').pop());
    const template = spec.template ? path.resolve(source.dir, spec.template) : path.join(engine, 'styles', style, 'template.html');
    const data = JSON.stringify(spec).replace(/<\//g, '<\\/');
    let html = fs.readFileSync(template, 'utf8').replaceAll('__SPEC__', () => data).replaceAll('__DURATION__', duration.toFixed(3));
    for (const f of fs.readdirSync(path.join(engine, 'kit/fonts'))) link(path.join(engine, 'kit/fonts', f), path.join(dir, 'fonts', f));
    if (extended(data)) html = twins(dir, html);
    const frames = Math.round(duration * fps);
    if (style === 'voxel-build' || style === 'ps1-low-poly') {
      // Plain three.js scenes (no addons); each draws one frame per hf-seek event.
      if (style === 'voxel-build' && !spec.template && hour === 'evening') {
        const at = 'function renderAt(t) {', draw = '  renderer.render(scene, camera);';
        if (!html.includes(at) || !html.includes(draw)) throw new Error(`${entry.id}: the cottage's template has changed; the evening has no place in it`);
        const block = fs.readFileSync(path.join(engine, 'framemotion/day-passes.js'), 'utf8');
        html = html.replace(at, () => `${block}\n${at}`).replace(draw, () => `  window.__day(t, lit);\n${draw}`);
      }
      if (style === 'ps1-low-poly' && !spec.template && season === 'years') {
        const at = 'function renderAt(t) {', draw = '  camera.updateMatrixWorld();\n  renderer.render(scene, camera);';
        if (!html.includes(at) || !html.includes(draw)) throw new Error(`${entry.id}: the platform's template has changed; the years have no place in it`);
        const block = fs.readFileSync(path.join(engine, 'framemotion/years-pass.js'), 'utf8');
        html = html.replace(at, () => `${block}\n${at}`).replace(draw, () => `  window.__years(t);\n${draw}`);
      }
      three(dir, []);
      return finish(dir, html, "(t) => { window.__hfThreeTime = t; window.dispatchEvent(new CustomEvent('hf-seek', {detail: {time: t}})); }", 1080, 1920, frames);
    }
    if (style === 'map-route') {
      const say = {arrived: 'Arrived', min: 'min', in: 'in', to_go: 'to go', ...words};
      const odd = Object.entries(say).find(([k, v]) => !['arrived', 'min', 'in', 'to_go'].includes(k) || typeof v !== 'string' || v.length > 24);
      if (odd) throw new Error(`${entry.id}: words takes arrived, min, in and to_go, each up to 24 characters (got ${odd[0]})`);
      if (!spec.template) for (const [was, now] of [
        ["`${x.toFixed(1).replace(/\\.0$/, '')} ${UNIT}`", '`${x.toLocaleString(FM.locale, {maximumFractionDigits: 1})} ${UNIT}`'],
        ['`${MIN} min · ${fmtD(KM)}`', '`${MIN} ${FM.min} · ${fmtD(KM)}`'],
        ["'Arrived' : `${Math.max(1, Math.round(MIN * (1 - pr)))} min`", 'FM.arrived : `${Math.max(1, Math.round(MIN * (1 - pr)))} ${FM.min}`'],
        ['`${fmtD(KM)} in ${MIN} min` : `${fmtD(Math.max(.1, left))} to go`', '`${fmtD(KM)} ${FM.in} ${MIN} ${FM.min}` : `${fmtD(Math.max(.1, left))} ${FM.to_go}`'],
        ['card.style.opacity = ca;', "card.style.opacity = ca; document.getElementById('eta').style.opacity = 1 - ca;"],   // the pin's card says it all then
        ['const W = 1080, H = 1920, DUR', () => `const FM = ${JSON.stringify({...say, locale: locale ?? 'en-GB'}).replace(/</g, '\\u003c')};\nconst W = 1080, H = 1920, DUR`]]) {
        if (!html.includes(was)) throw new Error(`${entry.id}: the map's template no longer holds ${was}`);
        html = html.replace(was, typeof now === 'function' ? now : () => now);
      }
      if (!['dusk', 'day'].includes(mood)) throw new Error(`${entry.id}: mood is "dusk" or "day" (got ${JSON.stringify(mood)})`);
      // Dusk is FrameMotion's light on upstream's city: one block before its renderAt(t), one call inside it.
      if (!spec.template && mood === 'dusk') {
        const at = 'function renderAt(t) {', draw = '  camera.updateMatrixWorld();\n  renderer.render(scene, camera);';
        if (!html.includes(at) || !html.includes(draw)) throw new Error(`${entry.id}: the map's template has changed; dusk has no place in it`);
        const block = fs.readFileSync(path.join(engine, 'framemotion/dusk.js'), 'utf8');
        html = html.replace(at, () => `${block}\n${at}`).replace(draw, () => `  window.__dusk(t, k);\n${draw}\n  window.__duskGlow();`)
          .replace('</style>', () => '.lbl{color:#dfe4f6;text-shadow:0 2px 10px rgba(12,16,34,.9)}#eta,#card{box-shadow:0 18px 50px rgba(8,10,26,.45)}</style>');
      }
      // Upstream's cards are set for a tablet; on a phone their second lines were under 20 pixels.
      if (!spec.template) html = html.replace('</style>', () => '.lbl{font-size:33px}#eta{top:272px}#eta b{font-size:48px}#eta span{font-size:35px}#card b{font-size:52px}#card span{font-size:38px}</style>');
      three(dir, ['environments/RoomEnvironment.js']);
      return finish(dir, html, "(t) => { window.__hfThreeTime = t; window.dispatchEvent(new CustomEvent('hf-seek', {detail: {time: t}})); }", 1080, 1920, frames);
    }
    link(path.join(nm, 'gsap/dist/gsap.min.js'), path.join(dir, 'vendor/gsap.min.js'));
    // GSAP records a `to` tween's start values the first time it renders, and when tweens on one
    // property overlap (the hopping ball's squash and settle), the one that wins depends on the
    // direction of the jump. So play the timeline once through, in small steps, to record every start
    // as a straight playback would, then reach each frame forward from 0: a frame no longer depends on
    // the frames drawn before it. (Frame 0 goes through 1 ms first: a timeline already at 0 does not
    // fire onUpdate, so a style that draws in onUpdate, like hairline-tree, would keep its last picture. The way back fires
    // callbacks too: a tween that starts later, like the graph's line, redraws its start only in its onUpdate, and
    // frame 0 showed the finished chart without it.)
    const seek = '(t) => { const tl = window.__timelines.main; if (!window.__fmWarm) { window.__fmWarm = true; ' +
      'for (let s = 0; s <= tl.duration() + 1e-9; s += 1 / 240) tl.seek(s, false); } tl.seek(0, false); if (t === 0) tl.seek(1e-3, false); tl.seek(t, false); }';
    return finish(dir, html, seek, 1080, 1920, frames);
  },
  /**
   * Art engine (bundled huashu-art-motion): an era film (the speedrun, FrameMotion's gallery of the bundled
   * styles, or a demo) on index.html, or a parameterized clip on clip.html from a spec JSON. The engine folder
   * is copied as is; the page gets FrameMotion's font stand-ins (the Chinese and Japanese faces are not
   * bundled: their families draw with Latin faces that carry Polish letters), the spec, and renderFrameAt(t),
   * which awaits the engine's own prepare(t) and draws renderFrame(t) once the engine reports ready.
   */
  /**
   * Pixel engine (bundled pixelfx): one effect from src/fx, played by FrameMotion's player as a pure function of
   * time and scaled up with whole pixels. build: {fx: "fire/torch", options, seed, bg, actor, scale, seconds}.
   */
  async pixel(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'pixel-engine');
    // Another effect starts from its own look: the registry's options, seed, backdrop and scale belong to its sample.
    const {tool, ...sample} = params.fx && params.fx !== entry.build.fx ? {tool: 'pixel'} : entry.build;
    const spec = {...sample};
    for (const [from, to] of [['fx', 'fx'], ['seed', 'seed'], ['background', 'bg'], ['scale', 'scale'], ['seconds', 'seconds']]) {
      if (params[from]) spec[to] = params[from];
    }
    if (params.options) spec.options = {...(sample.options ?? {}), ...params.options};
    const fx = spec.fx;
    if (typeof fx !== 'string' || !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(fx) || !fs.existsSync(path.join(engine, 'src/fx', fx + '.js'))) {
      throw new Error(`${entry.id}: unknown pixelfx effect "${fx}" (see pixel-engine/docs/CATALOG.md)`);
    }
    // The effects draw words with upstream's two pixel fonts, which skip a letter they lack (ż became a space):
    // stop on such a letter instead, so a word is never drawn with a hole in it.
    const {FONTS} = await import(pathToFileURL(path.join(engine, 'src/core/font.js')).href);
    const has = (ch) => ch === ' ' || Object.values(FONTS).every((F) => F.glyphs[ch] ?? F.glyphs[ch.toUpperCase()]);
    for (const [key, value] of Object.entries(spec.options ?? {})) {
      if (typeof value !== 'string' || /^#[0-9a-f]{3,8}$/i.test(value)) continue;
      const missing = [...new Set([...value].filter((ch) => !has(ch)))];
      if (missing.length) {
        throw new Error(`${entry.id}: the pixel fonts have no ${missing.map((c) => `"${c}"`).join(', ')} for options.${key} ` +
          `("${value}"); use capitals A-Z, digits and + - ! ? . , : / % * ' ( ) < > = #, or set the words in the film's own type`);
      }
    }
    const dir = temp(entry.id);
    for (const part of ['src', 'framemotion', 'package.json']) fs.cpSync(path.join(engine, part), path.join(dir, part), {recursive: true});
    const data = JSON.stringify({...spec, width: params.width ?? entry.size.width, height: params.height ?? entry.size.height, fps: entry.fps ?? 30}).replace(/</g, '\\u003c');
    const page = 'framemotion/player.html';
    const html = fs.readFileSync(path.join(dir, page), 'utf8')
      .replace('<script type="module"', () => `<script>window.PIXEL_SPEC = ${data};</script>\n<script type="module"`);
    fs.writeFileSync(path.join(dir, page), html);
    return {dir, page, query: {}};
  },
  async art(entry, enginesRoot, params = {}) {
    const engine = path.join(sibling(enginesRoot, 'art-engine'), 'scripts/engine');
    const dir = temp(entry.id);
    fs.cpSync(engine, dir, {recursive: true});
    const fps = entry.fps ?? 30;
    const standIn = {
      'PuHui-Medium': ['Inter-var.woff', {weight: '500'}], 'PuHui-Bold': ['Inter-var.woff', {weight: '700'}],
      'PuHui-Heavy': ['Inter-var.woff', {weight: '800'}], 'PuHui-Black': ['Inter-var.woff', {weight: '900'}],
      'NotoSansSC': ['Inter-var.woff', {weight: '100 900'}], 'NotoSerifSC': ['EBGaramond-400.woff', {}],
      'NotoSerifJP-600': ['EBGaramond-600.woff', {}], 'LXGWWenKai-500': ['Kalam-700.woff', {}],
    };
    const fonts = `<script src="lib/fonts.js"></script>
<script>
// FrameMotion: faces that are not bundled draw with a bundled Latin face (see the Art engine README).
window.FONT_FACES = window.FONT_FACES.map((f) => { const s = ${JSON.stringify(standIn)}[f.family];
  return s ? {family: f.family, url: 'lib/fonts/' + s[0], desc: s[1]} : f; });
</script>`;
    const ready = `<script>
(() => { const wait = () => {
  if (window.__bootFailed) { console.error('Art engine: ' + window.__bootFailed); return; }
  if (!window.__ready) { setTimeout(wait, 20); return; }
  const [W, H] = window.__size;
  window.FILM_INFO = {W, H, FPS: ${fps}, frames: Math.round(window.__total * ${fps})};
  window.renderFrameAt = async (t) => { await window.prepare(t); window.renderFrame(t); };
}; wait(); })();
</script>`;
    const page = entry.build.clip ? 'clip.html' : 'index.html';
    let html = fs.readFileSync(path.join(dir, page), 'utf8').replace('<script src="lib/fonts.js"></script>', () => fonts);
    const query = {};
    let size = {width: params.width ?? entry.size.width, height: params.height ?? entry.size.height};
    if (!entry.build.clip) swapFolder(entry, dir, params, (rel) => /^lib/.test(rel));
    if (entry.build.clip) {
      const {spec, dir: specDir} = readSpec(entry, enginesRoot, entry.build.clip, params);
      if (params.spec) size = {width: spec.width ?? size.width, height: spec.height ?? size.height};
      Object.assign(size, params.width ? {width: params.width} : {}, params.height ? {height: params.height} : {});
      Object.assign(spec, size);
      if (spec.theme === '') delete spec.theme;   // the sample names the setting, so `values` can set it; upstream takes none, or a name
      // Pictures a spec names are relative to the spec file, as in upstream's render.py.
      // Only the files the spec names are copied, so a spec in a large workspace folder does not copy the folder.
      const media = (v) => typeof v === 'string' && /\.(png|jpe?g|webp|gif|svg|mp4|webm)$/i.test(v) && !/^[a-z]+:/i.test(v) && !path.isAbsolute(v);
      const named = (v) => Array.isArray(v) ? v.flatMap(named) : v && typeof v === 'object' ? Object.values(v).flatMap(named) : media(v) ? [v] : [];
      // Each one gets a numbered name in _spec/, so a path that leaves the spec folder (../) works too.
      const copied = new Map();
      fs.mkdirSync(path.join(dir, '_spec'));
      for (const rel of new Set(named(spec))) {
        const name = `${copied.size}${path.extname(rel).toLowerCase()}`, from = path.resolve(specDir, rel);
        if (fs.existsSync(from)) fs.copyFileSync(from, path.join(dir, '_spec', name));
        copied.set(rel, name);
      }
      const walk = (v) => Array.isArray(v) ? v.map(walk) : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : media(v) ? `_spec/${copied.get(v)}` : v;
      const flat = fs.readFileSync(path.join(engine, '../../framemotion/flat-art.js'), 'utf8');   // our pictures for the science clip
      const art = {};
      vm.runInNewContext(flat, {window: art});
      for (const name of [spec.data?.art, ...(spec.cues ?? []).map((q) => q.data?.art)]) {
        if (name && !art.FLAT_ART.names.includes(name)) throw new Error(`art: there is no picture "${name}" (known: ${art.FLAT_ART.names.join(', ')})`);
      }
      html = html.replace('<script src="clip.js"></script>', () => `<script>\n${flat}</script>\n<script src="clip.js"></script>`);
      html = html.replace('<script src="clip.js"></script>', () =>
        `<script>window.CLIP_SPEC = ${JSON.stringify(walk(spec)).replace(/</g, '\\u003c')};</script>\n${spec.grammar === 't2_keynote_ui' && !spec.theme ? `<script>\n${fs.readFileSync(path.join(engine, '../../framemotion/keynote-light.js'), 'utf8')}</script>\n` : ''}<script src="clip.js"></script>`);
    } else {
      const film = entry.build.film ?? 'speedrun';
      // The 2026 scene signs its painting with window.SIGNATURE, and upstream's fallback is a model's name: sign
      // with the entry's signature, or leave the corner blank.
      html = html.replace('<script src="engine.js"></script>', () =>
        `<script>window.SIGNATURE = ${JSON.stringify(entry.build.signature || ' ')};</script>\n<script src="engine.js"></script>`);
      if (film === 'gallery' || film === 'style_studies') {
        // FrameMotion's gallery: upstream's style gallery without the styles that are not bundled, and the four
        // Chinese corner labels in English (the Chinese faces are not bundled).
        const galleryLabels = {'20_dunhuang': 'Dunhuang mural · Tang', '34_shadowpuppet': 'Shadow puppetry · Song',
          '17_ink': 'Ink wash · Bada Shanren', '18_klimt': 'Klimt · golden phase'};
        // The style studies draw their painter's name in Chinese on a small grey strip: a museum label in English
        // stands there instead, in the bundled serif, so it is the same on every machine.
        const studyNames = {'乔托': ['After Giotto', 'Padua, about 1305'], '皮耶罗': ['After Piero della Francesca', 'Urbino, about 1470'], '拉斐尔': ['After Raphael', 'Rome, about 1510'],
          '米开朗基罗': ['After Michelangelo', 'Red chalk, about 1510'], '瓜尔迪': ['After Guardi', 'Venice, about 1780'], '洛伦采蒂': ['After Lorenzetti', 'Siena, about 1338'],
          '科尔托纳': ['After Pietro da Cortona', 'Rome, the 1630s'], '雷诺阿': ['After Renoir', 'Paris, the 1870s'], '毕沙罗': ['After Pissarro', 'Pontoise, the 1870s'], '西斯莱': ['After Sisley', 'Port-Marly, 1876'],
          '高更': ['After Gauguin', 'Brittany, 1888'], '马远': ['After Ma Yuan', 'Song dynasty, about 1200'], '波斯细密画': ['Persian miniature', 'Tabriz, 16th century'], '敦煌壁画': ['Dunhuang mural', 'Tang dynasty']};
        const bundled = new Set(fs.readdirSync(path.join(dir, 'scenes')).map((f) => f.replace(/\.js$/, '')));
        fs.writeFileSync(path.join(dir, `eras_fm_${film}.js`), `document.write('<script src="eras_${film}.js"><\\/script>');
document.write('<script>window.ERAS = window.ERAS.filter((e) => ${JSON.stringify([...bundled])}.includes(e.id));' +
  'const EN = ${JSON.stringify(galleryLabels)};' +
  'for (const e of window.ERAS) if (EN[e.id] && e.counter && e.counter.label) e.counter.label.text = EN[e.id];' +
  // these two years were set in the painting's own mid tones: cream over a soft dark halo reads on them
  'for (const e of window.ERAS) if (/seurat|monet/.test(e.id) && e.counter && !e.counter.draw) for (const o of [e.counter, e.counter.label]) if (o) { o.color = "#fff6e0"; o.shadow = { color: "rgba(24,22,60,.95)", blur: 16, x: 0, y: 2 }; }' +
  'const NAMES = ${JSON.stringify(studyNames)};' +
  'const label = (c, [name, place], lt) => { const u = Math.min(1, Math.max(0, (lt - 0.35) / 0.6)), k = (1 - (1 - u) ** 3) * (1 - Math.min(1, Math.max(0, (lt - 2.9) / 0.35))); if (k <= 0) return; c.save(); c.globalAlpha *= k; c.translate(0, (1 - k) * 26); c.textAlign = "left"; c.textBaseline = "alphabetic";' +
  ' c.font = "600 50px NotoSerifJP-600"; const w = Math.max(c.measureText(name).width, (c.font = "32px NotoSerifSC", c.measureText(place).width)) + 68, x = 84, y = 872;' +
  ' c.shadowColor = "rgba(20,14,8,.5)"; c.shadowBlur = 26; c.shadowOffsetY = 12; c.fillStyle = "#241b15"; c.fillRect(x, y, w, 128); c.shadowColor = "transparent"; c.fillStyle = "#c9a15a"; c.fillRect(x, y, 8, 128);' +
  ' c.fillStyle = "#f6eeda"; c.font = "600 50px NotoSerifJP-600"; c.fillText(name, x + 36, y + 60); c.fillStyle = "#cdbd9f"; c.font = "32px NotoSerifSC"; c.fillText(place, x + 36, y + 103); c.restore(); };' +
  'for (const e of window.ERAS) if (e.counter && typeof e.counter.draw === "function") { const draw = e.counter.draw; e.counter.draw = (c, lt) => {' +
  ' let own = null; const fill = c.fillText, rect = c.fillRect; c.fillText = (s) => { own = NAMES[s]; }; c.fillRect = () => {}; try { draw(c); } finally { delete c.fillText; delete c.fillRect; } if (own) label(c, own, lt ?? 2); }; }<\\/script>');\n`);
        query.film = `fm_${film}`;
      } else if (film !== 'speedrun') query.film = film;
    }
    query.w = String(size.width); query.h = String(size.height);
    const tail = html.lastIndexOf('</body>');
    html = html.slice(0, tail) + ready + '\n' + html.slice(tail);
    fs.writeFileSync(path.join(dir, page), html);
    return {dir, page, query};
  },
  /**
   * Lemo engine (bundled Lemo-Opuscar styles): one style's demo page with the shared core, as upstream lays them out.
   * build: {style: "art-deco", film?: "path/to/film.js", scene?: "file.fn"}. The demo draws a frame with
   * window.render(t) once window.READY is set; FrameMotion's clock calls it for every frame.
   */
  async lemo(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'lemo-engine');
    const {finish, sign} = await import(pathToFileURL(path.join(engine, 'framemotion/finish.mjs')).href);
    const style = entry.build.style;
    if (typeof style !== 'string' || !/^[a-z0-9-]+$/.test(style) || !fs.existsSync(path.join(engine, 'styles', style, 'demo/index.html'))) {
      throw new Error(`${entry.id}: unknown Lemo style "${style}" (see lemo-engine/README.md)`);
    }
    const dir = temp(entry.id);
    fs.cpSync(path.join(engine, 'core'), path.join(dir, 'core'), {recursive: true});
    fs.cpSync(path.join(engine, 'styles', style), path.join(dir, 'styles', style), {recursive: true});
    const demo = path.join(dir, 'styles', style, 'demo');
    const own = params.film ?? entry.build.film;
    if (own) {
      // A film written for this style replaces the demo's own film.js; it imports the style's modules as the demo does.
      const film = given(enginesRoot, own);
      if (!fs.existsSync(film)) throw new RangeError(`${entry.id}: film "${own}" not found`);
      fs.copyFileSync(film, path.join(demo, 'film.js'));
    }
    if (params.look && !['full', 'author'].includes(params.look)) throw new RangeError(`${entry.id}: look is full or author (got ${params.look})`);
    swapFolder(entry, path.join(dir, 'styles', style), params);
    // Clean end cards, Polish letters where the style's faces lack them, and the fuller look (lemo-engine/framemotion/finish.mjs)
    const words = (own ? fs.readFileSync(path.join(demo, 'film.js'), 'utf8') : '') + Object.values(params.replace ?? {}).join('');
    const {css} = finish(demo, style, {...params, words, ownFilm: Boolean(own), strict: !params.replace});
    // Upstream serves the library from its own root, so pages ask for /core/...; here the build folder is /_build/.
    const walk = (d) => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
    for (const file of walk(dir).filter((f) => /\.(m?js|html|css)$/.test(f))) {
      const text = fs.readFileSync(file, 'utf8');
      // The demos sign their end cards with the authors' and a model's name; a client film carries its own signature
      // or none. Upstream files stay unchanged.
      const moved = sign(text.replace(/(["'`(])\/core\//g, '$1/_build/core/'), params);
      if (moved !== text) fs.writeFileSync(file, moved);
    }
    const fps = entry.fps ?? 30;
    // A fixed-size body, so a page that layers a three.js canvas and an overlay canvas can be captured as one element.
    const ready = `<style>html, body { width: 1920px; height: 1080px; position: relative; }</style>
<script>
(() => { const wait = () => {
  if (window.READY !== true || typeof window.render !== 'function') { setTimeout(wait, 20); return; }
  window.FILM_INFO = {W: 1920, H: 1080, FPS: ${fps}, frames: Math.round((window.DUR || 1) * ${fps})};
  // A style whose first draw of some words or ink differs from every repeat (One-line: its end card and ink halo)
  // sets build.warm: the first call draws the film once a second, so a frame is the same however the render starts.
  // build.warm: true steps one second; a number sets the step in seconds (a slow 3D style warms at a few times).
  // A step longer than the film draws only its first moment: enough where just the page's very first draw differs
  // (Whiteboard: the tray under the board, one level).
  let warm = ${entry.build.warm ? 'false' : 'true'};
  const step = ${typeof entry.build.warm === 'number' && entry.build.warm > 0 ? entry.build.warm : 1};
  window.renderFrameAt = async (t) => {
    if (!warm) { warm = true; for (let s = 0; s <= (window.DUR || 1); s += step) await window.render(s); }
    ${style === 'papercut-red' ? `// Tiny gaps between pieces can show the previous shot through the paper.
    const c = document.getElementById('cv'), g = c.getContext('2d');
    g.save(); g.resetTransform(); g.clearRect(0, 0, c.width, c.height); g.restore();` : ''}
    await window.render(t);
  };
}; wait(); })();
</script>`;
    const page = `styles/${style}/demo/index.html`;
    let html = fs.readFileSync(path.join(dir, page), 'utf8');
    {
      const head = html.search(/<head[^>]*>/);
      const at = head < 0 ? 0 : head + html.slice(head).indexOf('>') + 1;
      html = html.slice(0, at) + SEEDED_RANDOM + (css ? `<style>${css}</style>` : '') + html.slice(at);
    }
    if (entry.kind === 'three') {
      // three.js computes a geometry's bounds on its first draw and culls by them after, so instances and dynamic
      // geometry that move later (Tilt-Shift's traffic, trails and lights) vanished or not depending on the first
      // frame drawn. Never cull: every frame shows what its own time places in it. Runs before the page's modules.
      const noCull = `<script type="module">import * as THREE from 'three';
Object.defineProperty(THREE.Object3D.prototype, 'frustumCulled', {get: () => false, set() {}, configurable: true});</script>`;
      const body = html.search(/<body[^>]*>/);
      if (body < 0) throw new Error(`${entry.id}: the style page has no <body>`);
      const at = body + html.slice(body).indexOf('>') + 1;
      html = html.slice(0, at) + noCull + html.slice(at);
    }
    const tail = html.lastIndexOf('</body>');
    html = tail < 0 ? html + ready : html.slice(0, tail) + ready + '\n' + html.slice(tail);
    fs.writeFileSync(path.join(dir, page), html);
    const scene = params.scene || entry.build.scene;
    const query = scene ? {scene: String(scene)} : {};
    return {dir, page, query};
  },
  /**
   * Line-art engine (bundled JDhruv14/line-art-animation): an example (or the user's own folder with an
   * index.html and its TypeScript entry) bundled by esbuild into one page. The upstream loop already has a
   * ?debug mode that steps the scene in exact 1/60 s steps; renderFrame(t) steps forward to t, and to go
   * back it rebuilds the scene from zero. Math.random is a seeded generator while the scene runs, reset at each
   * rebuild, so the villagers, birds and ripples come out the same in any frame order. Each frame is the SVG
   * drawn as one image into a canvas (#fm-canvas), which the renderer captures. Every rebuild leaves the old
   * scene's listeners and its 14 s hint timer behind; they draw nothing.
   */
  async lineart(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'line-art-engine');
    const source = params.film ? given(enginesRoot, params.film) : entry.build.example ? path.join(engine, 'examples', entry.build.example) : path.resolve(enginesRoot, entry.build.folder ?? '');
    const htmlFile = path.join(source, 'index.html');
    if (!fs.existsSync(htmlFile)) throw new Error(`${entry.id}: no index.html in ${source}`);
    let html = fs.readFileSync(htmlFile, 'utf8');
    const tag = html.match(/<script type="module" src="\.\/([\w.-]+\.ts)"><\/script>/);
    if (!tag) throw new Error(`${entry.id}: index.html needs <script type="module" src="./entry.ts">`);
    const mount = entry.build.mount ?? '#stage';
    if (!html.includes(`id="${mount.slice(1)}"`)) throw new Error(`${entry.id}: no ${mount} element in index.html`);
    const fps = entry.fps;
    if (60 % fps) throw new Error(`${entry.id}: the line-art loop steps 1/60 s, so fps must divide 60 (got ${fps})`);
    const {build} = await import(pathToFileURL(path.join(enginesRoot, 'node_modules/esbuild/lib/main.js')).href);
    // the walker's street (framemotion/street.ts) is added to the example's own page, whose file stays as upstream wrote it
    const street = entry.build.street && !params.film && params.setting !== 'bare';
    if (params.setting && !['street', 'bare'].includes(params.setting)) throw new RangeError(`${entry.id}: setting is street or bare (got ${params.setting})`);
    // the village's seasons, hours and camera (framemotion/season.ts), left out when everything is as upstream drew it
    const HOURS = {evening: {}, dawn: {start: 0.2, day: 125}, day: {start: 0.42, day: 420}, night: {start: 0.82, day: 420}};
    const village = entry.build.seasons && !params.film ? {season: params.season ?? 'spring', camera: params.camera ?? 'push', time: params.time ?? 'evening'} : null;
    if (village) for (const [k, all] of [['season', ['spring', 'winter', 'rain']], ['camera', ['push', 'still']], ['time', Object.keys(HOURS)]]) if (!all.includes(village[k])) throw new RangeError(`${entry.id}: ${k} is ${all.join(', ')} (got ${village[k]})`);
    const added = street ? 'street.ts' : village && (village.season !== 'spring' || village.camera !== 'still') ? 'season.ts' : '';
    const entryFile = added
      ? {stdin: {contents: `import ${JSON.stringify(path.join(source, tag[1]))};\nimport ${JSON.stringify(path.join(engine, 'framemotion', added))};`, resolveDir: source, loader: 'ts'}}
      : {entryPoints: [path.join(source, tag[1])]};
    const out = await build({...entryFile, bundle: true, write: false, format: 'iife', target: 'es2020', logLevel: 'silent'});
    const code = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const seed = params.seed || (entry.build.seed ?? 11);
    if (!Number.isInteger(seed) || seed < 1 || seed > 2147483646) throw new Error(`${entry.id}: build.seed must be a whole number from 1 to 2147483646`);
    const fit = entry.build.fit === 'meet' ? 'xMidYMid meet' : 'xMidYMid slice';
    const page = `<style>
  /* FrameMotion capture: the card fills the frame, without the page around it */
  html, body { overflow: hidden !important; }
  body { display: block !important; }
  .card { width: 100vw !important; height: 100vh !important; aspect-ratio: auto !important; border-radius: 0 !important; box-shadow: none !important; }
  .hud, #hint { display: none !important; }
</style>
<script>
(function () {
  // the scene's own random stream, in use only while the scene runs: any other script on the page
  // that calls Math.random between frames must not move it
  let s = 1;
  const seeded = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const native = Math.random;
  function scene() {
${code}
  }
  const stage = document.querySelector(${JSON.stringify(mount)});
  let steps = -1;
  function boot() {
    s = ${seed};
    for (let i = 0; i < 8; i++) seeded();   // a small seed's first numbers sit near zero
    stage.replaceChildren();
    scene();
    stage.querySelector('svg')?.setAttribute('preserveAspectRatio', ${JSON.stringify(fit)});
    steps = 0;
  }
  // The frame is the scene's SVG drawn as one image into a canvas. A screenshot of the live page
  // depended on which parts the browser repainted before (the ink filter over the canal water moved
  // up to a few thousand pixels by a few levels); one whole-image draw repeats byte for byte.
  const canvas = document.createElement('canvas');
  canvas.id = 'fm-canvas';
  canvas.width = innerWidth; canvas.height = innerHeight;
  canvas.style.cssText = 'position:fixed;inset:0;z-index:10';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  // the page's rules for elements inside the SVG (".pp" paper fills), rewritten to start at the svg
  const rules = [];
  for (const sheet of document.styleSheets) for (const r of sheet.cssRules) {
    if (!r.selectorText) continue;
    const parts = r.selectorText.split(',').map((p) => p.trim()).map((p) => p.slice(p.indexOf('svg'))).filter((p) => p.startsWith('svg') && p !== 'svg');
    if (parts.length) rules.push(parts.join(',') + '{' + r.style.cssText + '}');
  }
  // the paper under the ink is the page's CSS (the card), not part of the SVG: without it the frame was
  // transparent and an MP4 came out black
  let paper = '';
  for (let el = stage; el && !paper; el = el.parentElement) {
    const c = getComputedStyle(el).backgroundColor;
    if (c && c !== 'transparent' && !/, 0\\)$/.test(c)) paper = c;
  }
  async function paint() {
    const svg = stage.querySelector('svg');
    const copy = svg.cloneNode(true);
    copy.setAttribute('width', canvas.width); copy.setAttribute('height', canvas.height);
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.textContent = rules.join(' ');
    copy.insertBefore(style, copy.firstChild);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], {type: 'image/svg+xml'}));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (paper) { ctx.fillStyle = paper; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    } finally { URL.revokeObjectURL(url); }
  }
  window.renderFrame = (t) => {
    const want = Math.round(t * 60);
    Math.random = seeded;
    try {
      if (steps < 0 || want < steps) boot();
      if (want > steps) { window.__step((want - steps) / 60); steps = want; }
    } finally { Math.random = native; }
    return paint();
  };
})();
</script>`;
    html = html.replace(tag[0], () => page);
    const dir = temp(entry.id);
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    swapFolder(entry, dir, params);
    const query = {debug: '', capture: '', ...Object.fromEntries(Object.entries({...entry.build.query, ...(village ? {...HOURS[village.time], season: village.season, camera: village.camera, length: entry.duration} : {})}).map(([k, v]) => [k, String(v)]))};
    return {dir, page: 'index.html', query};
  },
  /**
   * MG styles engine (bundled Vincentwei1021/mg-styles-15): one of its style films, a page that draws any
   * moment with window.renderAt(t) (the same contract as ours). The film's folder is copied into the layout
   * its absolute paths expect (/demos/<film>/, /assets/...), and those paths are rewritten to the build folder;
   * /node_modules/ stays on the engines folder (three.js, simplex-noise, opentype.js, d3, topojson-client, pinned there). The fonts
   * the upstream repository leaves out come from the engine's fonts/ folder (OFL files; brand faces that are
   * not open get an open stand-in, listed in STAND_IN), and the grain plate is FrameMotion's own. A bridge sets
   * renderFrame = renderAt once the page reports __ready.
   */
  async mgstyles(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'mg-styles-engine');
    // build.folder: the user's own copy of a film (a film folder with its index.html, rewritten for their
    // copy and colours), relative to the engines folder; otherwise build.film names a bundled film.
    const from = params.film ? given(enginesRoot, params.film) : entry.build.folder ? path.resolve(enginesRoot, entry.build.folder) : path.join(engine, 'upstream', 'demos', entry.build.film ?? '');
    const film = entry.build.film ?? (entry.build.folder ? path.basename(from) : undefined);   // a copy keeps the bundled film's name: its paths use it
    if (!film || !fs.existsSync(path.join(from, 'index.html'))) throw new Error(`${entry.id}: no mg-styles film "${film}"`);
    const dir = temp(entry.id);
    fs.cpSync(from, path.join(dir, 'demos', film), {recursive: true});
    fs.cpSync(path.join(engine, 'upstream', 'assets'), path.join(dir, 'assets'), {recursive: true});
    fs.mkdirSync(path.join(dir, 'assets', 'textures', 'grain'), {recursive: true});
    fs.copyFileSync(path.join(engine, 'textures', 'grain_fine_2048.png'), path.join(dir, 'assets', 'textures', 'grain', 'grain_fine_2048.png'));
    fs.cpSync(path.join(engine, 'fonts'), path.join(dir, 'assets', 'fonts', 'files'), {recursive: true});
    // Files the films load by their upstream font path, served from the engine's fonts/ folder.
    const byPath = {
      'cjk/lxgwmarkergothic/LXGWMarkerGothic-Regular.ttf': 'LXGWMarkerGothic-Regular.subset.ttf',
      [`../../demos/07-liquid/assets/Fraunces-Liquid-72-900-Soft.ttf`]: 'Fraunces-Liquid-72-900-Soft.ttf',
      [`../../demos/08-morph/assets/fonts/Outfit-SemiBold.ttf`]: 'Outfit-SemiBold.ttf',
      [`../../demos/10-synthwave/assets/fonts/MrDafoe-Regular.ttf`]: 'MrDafoe-Regular.ttf',
      [`../../demos/10-synthwave/assets/fonts/KaushanScript-Regular.ttf`]: 'KaushanScript-Regular.ttf',
      [`../../demos/03-isometric/assets/fonts/Unbounded-800-static.ttf`]: 'Unbounded-800-static.ttf',
      'cjk/alimamashuheiti/AlimamaShuHeiTi-Bold.ttf': 'NotoSansSC-Black.subset.ttf',   // read by opentype.js: a static black cut
    };
    for (const [rel, file] of Object.entries(byPath)) {
      if (rel.startsWith('../../demos/') && !rel.startsWith(`../../demos/${film}/`)) continue;
      const to = path.resolve(dir, 'assets', 'fonts', rel);
      fs.mkdirSync(path.dirname(to), {recursive: true});
      fs.copyFileSync(path.join(engine, 'fonts', file), to);
    }
    const face = (family, file, extra = 'font-weight: 1 1000; font-style: normal;') =>
      `@font-face { font-family: '${family}'; src: url('/_build/assets/fonts/files/${file}') format('truetype'); ${extra} font-display: block; }`;
    const STAND_IN = {   // brand faces that are not open fonts: an OFL face of the same kind takes their place
      'HarmonyOS Sans SC': 'NotoSansSC-VF.subset.ttf', 'Alimama ShuHeiTi': 'NotoSansSC-VF.subset.ttf',
      'Douyin Sans': 'NotoSansSC-VF.subset.ttf', 'Alibaba PuHuiTi': 'NotoSansSC-VF.subset.ttf',
      'Resource Han Rounded': 'NotoSansSC-VF.subset.ttf',
    };
    const css = [
      face('Caveat', 'Caveat-VF.ttf', 'font-weight: 400 700; font-style: normal;'),
      face('Long Cang', 'LongCang-Regular.subset.ttf'),
      face('LXGW Marker Gothic', 'LXGWMarkerGothic-Regular.subset.ttf'),
      face('Inter', 'Inter-VF.ttf', 'font-weight: 100 900; font-style: normal;'),
      face('Noto Serif SC', 'NotoSerifSC-VF.subset.ttf', 'font-weight: 200 900; font-style: normal;'),
      face('Noto Sans SC', 'NotoSansSC-VF.subset.ttf', 'font-weight: 100 900; font-style: normal;'),
      face('Instrument Serif', 'InstrumentSerif-Regular.ttf'),
      face('Instrument Serif', 'InstrumentSerif-Italic.ttf', 'font-weight: 1 1000; font-style: italic;'),
      face('IBM Plex Mono', 'IBMPlexMono-Medium.ttf', 'font-weight: 400 700; font-style: normal;'),
      face('Sora', 'Sora-VF.ttf', 'font-weight: 100 800; font-style: normal;'),
      face('Michroma', 'Michroma-Regular.ttf'),
      face('Archivo', 'Archivo-Italic-VF.ttf', 'font-weight: 100 900; font-style: italic; font-stretch: 62% 125%;'),
      face('VT323', 'VT323-Regular.ttf'),
      face('Fredoka', 'Fredoka-VF.ttf', 'font-weight: 300 700; font-style: normal; font-stretch: 75% 125%;'),
      face('Cormorant Garamond', 'CormorantGaramond-VF.ttf', 'font-weight: 300 700; font-style: normal;'),
      face('Unbounded', 'Unbounded-VF.ttf', 'font-weight: 200 900; font-style: normal;'),
      face('Poppins', 'Poppins-Black.ttf', 'font-weight: 900; font-style: normal;'),
      face('Poppins', 'Poppins-SemiBold.ttf', 'font-weight: 600; font-style: normal;'),
      face('Press Start 2P', 'PressStart2P-Regular.ttf'),
      face('Fusion Pixel 12', 'FusionPixel12-zh_hans.subset.ttf'),
      face('Chakra Petch', 'ChakraPetch-SemiBold.ttf', 'font-weight: 600; font-style: normal;'),
      face('JetBrains Mono', 'JetBrainsMono-VF.ttf', 'font-weight: 100 800; font-style: normal;'),
      face('Rajdhani', 'Rajdhani-Bold.ttf', 'font-weight: 700; font-style: normal;'),
      face('Rajdhani', 'Rajdhani-SemiBold.ttf', 'font-weight: 600; font-style: normal;'),
      ...Object.entries(STAND_IN).map(([family, file]) => face(family, file, 'font-weight: 100 900; font-style: normal;')),
      // The subset CJK faces have no Polish letters: a film with Polish words takes the whole Latin alphabet from a face
      // that has them, so that no letter inside a word comes from another font.
      ...(/[ąćęłśźżĄĆĘŁŚŹŻ]/u.test(JSON.stringify(params.replace ?? {})) ? [...['Noto Sans SC', ...Object.keys(STAND_IN)].map((family) => [family, 'Inter-VF.ttf']), ['Noto Serif SC', 'InstrumentSerif-Regular.ttf']]
        .map(([family, file]) => face(family, file, 'font-weight: 100 900; font-style: normal; unicode-range: U+0020-024F, U+2010-2026;')) : []),
    ].join('\n');
    fs.writeFileSync(path.join(dir, 'assets', 'fonts', 'fonts.css'), `/* FrameMotion mg-styles fonts (generated by the builder) */\n${css}\n`);
    // Absolute upstream paths point into the build folder; /node_modules/ stays on the engines folder.
    const rewrite = (file) => {
      const text = fs.readFileSync(file, 'utf8');
      const next = text.replace(/(['"`(])\/(demos|assets)\//g, '$1/_build/$2/');
      if (next !== text) fs.writeFileSync(file, next);
    };
    const walk = (d) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (/\.(html|m?js|css)$/.test(e.name)) rewrite(p);
    } };
    walk(path.join(dir, 'demos', film));
    // FrameMotion fixes, applied to the built copy (the bundled files stay byte-identical to upstream).
    const scenes = MG_SCENES[film], flat = params.finish === 'flat' || Boolean(params.film);
    if (scenes) fs.copyFileSync(path.join(engine, 'framemotion', scenes[0]), path.join(dir, 'demos', film, scenes[1], 'framemotion-scenes.js'));
    for (const [file, from, to, only] of MG_FIXES[film] ?? []) {
      if ((only === 'layered' && flat) || (only === 'night' && params.time !== 'night')) continue;
      const f = path.join(dir, 'demos', film, file), text = fs.readFileSync(f, 'utf8');
      if (params.film && !text.includes(from)) continue;   // the user's copy may have changed that line
      if (!text.includes(from)) throw new Error(`${entry.id}: FrameMotion fix no longer matches ${film}/${file}`);
      fs.writeFileSync(f, text.replace(from, to));
    }
    // Your own words and colours, over the registry's own replacements.
    swapFolder(params.film ? {...entry, build: {...entry.build, replace: {}}} : entry, path.join(dir, 'demos', film), params);
    const page = path.join('demos', film, 'index.html');
    let html = fs.readFileSync(path.join(dir, page), 'utf8');
    const bridge = `<script>(function wait() {
  if (window.__ready === true && typeof window.renderAt === 'function') { window.renderFrame = (t) => window.renderAt(t); return; }
  setTimeout(wait, 20);
})();</script>`;
    const tail = html.lastIndexOf('</body>');
    html = tail < 0 ? html + bridge : html.slice(0, tail) + bridge + '\n' + html.slice(tail);
    fs.writeFileSync(path.join(dir, page), html);
    return {dir, page, query: {}};
  },
  /**
   * Anidoodle engine (bundled alexgreensh/anidoodle, the 2-D style films): FrameMotion's own esbuild bundles
   * one film with the upstream page host (src/hosts/page.ts) into a single page; none of anidoodle's Node
   * tools run. build.film names an exported film of upstream/engine/src/canvas-core; build.folder (optional)
   * is the user's own folder laid out like src/ (canvas-core/<film>.ts), looked up first, so a new film can
   * import the bundled kits as "./core" or "./woodcutKit". The page's FILM.seek(frame) draws one frame
   * synchronously; renderFrame(t) waits for FILM.ready (assets decoded), then seeks round(t * fps).
   * Three.js films are not bundled: a film that imports "three" fails the build with a clear error.
   */
  async anidoodle(entry, enginesRoot, params = {}) {
    const motif = entry.build.film === 'motifDraw' ? (params.words ? await wordMotif(entry, enginesRoot, params) : readMotif(entry, params)) : null;
    const scene = entry.build.film === 'sceneDraw' ? readScene(entry, params) : null;
    const engineSrc = path.join(sibling(enginesRoot, 'anidoodle-engine'), 'upstream/engine/src');
    const film = String(entry.build.film ?? '');
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(film)) throw new Error(`${entry.id}: build.film must be a film's export name`);
    const roots = [...(entry.build.folder ? [path.resolve(enginesRoot, entry.build.folder)] : []), engineSrc];
    const EXT = ['', '.ts', '.js', '/index.ts'];
    const find = (p) => EXT.map((e) => p + e).find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) ?? null;
    if (!roots.some((r) => find(path.join(r, 'canvas-core', film)))) throw new Error(`${entry.id}: no film "${film}" in canvas-core`);
    const overlay = {
      name: 'framemotion-anidoodle',
      setup(b) {
        b.onResolve({filter: /^three$/}, () => ({errors: [{text: 'this film draws with three.js, which the FrameMotion anidoodle bundle leaves out: use a 2-D film'}]}));
        b.onResolve({filter: /\.(ttf|otf|woff2)$/i}, (a) => ({errors: [{text: `font file ${a.path}: the FrameMotion anidoodle bundle carries no font files`}]}));
        // FrameMotion fixes (AD_FIXES), applied while bundling: the bundled files stay byte-identical.
        b.onLoad({filter: /canvas-core[\\/]\w+\.ts$/}, (a) => {
          const fixes = a.path.startsWith(engineSrc + path.sep) ? AD_FIXES[path.relative(engineSrc, a.path).split(path.sep).join('/')] : null;
          if (!fixes) return undefined;
          let text = fs.readFileSync(a.path, 'utf8');
          for (const [from, to] of fixes) {
            if (!text.includes(from)) throw new Error(`FrameMotion fix no longer matches ${a.path}`);
            text = text.replace(from, to);
          }
          return {contents: text, loader: 'ts'};
        });
        b.onResolve({filter: /^\.\.?\//}, (a) => {
          const want = path.resolve(a.resolveDir, a.path);
          const root = roots.find((r) => want === r || want.startsWith(r + path.sep));
          if (!root) return undefined;
          const rel = path.relative(root, want);
          for (const r of roots) { const f = find(path.join(r, rel)); if (f) return {path: f}; }
          return undefined;
        });
      },
    };
    const {build} = await import(pathToFileURL(path.join(enginesRoot, 'node_modules/esbuild/lib/main.js')).href);
    const out = await build({
      stdin: {contents: `import { ${film} } from "../canvas-core/${film}"; import { mountFilm } from "./page"; mountFilm(${film});`,
        resolveDir: path.join(engineSrc, 'hosts'), loader: 'ts'},
      bundle: true, write: false, format: 'iife', target: 'es2020', logLevel: 'silent', plugins: [overlay],
    });
    const code = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const dir = temp(entry.id);
    // The film draws on its own canvas (#film, its native size); #frame is what the renderer captures, at the
    // size asked for. A film whose shape differs from the frame (a square film in a 9:16 reel) is fitted whole
    // and centred, over a soft, darkened, blurred copy of itself that fills the frame.
    fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}#film{display:none}#frame{display:block;width:100vw;height:100vh}</style></head>
<body><canvas id="film"></canvas><canvas id="frame"></canvas><script>window.__ASSETS__=${motif ? JSON.stringify(motif.assets).replace(/</g, '\\u003c') : '{}'};window.__BAKE_SRC__={};window.__MOTIF__=${motif ? JSON.stringify(motif.spec).replace(/</g, '\\u003c') : 'undefined'};window.__SCENE__=${scene ? JSON.stringify(scene).replace(/</g, '\\u003c') : 'undefined'};</script>
<script>${code}</script>
<script>(() => {
  const q = JSON.parse(new URLSearchParams(location.search).get('params') || '{}');
  const film = document.getElementById('film'), frame = document.getElementById('frame'), g = frame.getContext('2d');
  const T = ${JSON.stringify({from: entry.build.from ?? 0, rate: entry.build.rate ?? 1, brightness: entry.build.brightness ?? 1, contrast: entry.build.contrast ?? 1})};
  const tone = T.brightness === 1 && T.contrast === 1 ? 'none' : 'brightness(' + T.brightness + ') contrast(' + T.contrast + ')';
  window.renderFrame = async (t) => {
    const F = window.FILM; await F.ready;
    F.seek(Math.max(0, Math.min(F.meta.durationFrames - 1, Math.round((T.from + t * T.rate) * F.meta.fps))));
    const W = q.width ?? F.meta.W, H = q.height ?? F.meta.H, fw = film.width, fh = film.height;
    if (frame.width !== W || frame.height !== H) { frame.width = W; frame.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none'; g.globalAlpha = 1;
    const fit = Math.min(W / fw, H / fh), dw = Math.round(fw * fit), dh = Math.round(fh * fit);
    if (dw !== W || dh !== H) {
      const cover = Math.max(W / fw, H / fh), cw = fw * cover, ch = fh * cover;
      g.filter = 'blur(' + Math.round(Math.min(W, H) / 24) + 'px) brightness(0.7)';
      g.drawImage(film, (W - cw) / 2, (H - ch) / 2, cw, ch);
      g.filter = 'none';
    }
    g.imageSmoothingQuality = 'high';
    g.filter = tone;
    g.drawImage(film, Math.round((W - dw) / 2), Math.round((H - dh) / 2), dw, dh);
    g.filter = 'none';
  };
})();</script></body></html>`);
    return {dir, page: 'index.html', query: {adapter: 'framemotion'}};
  },
  /**
   * Papercraft engine (bundled xikhar/papercraft, the pop-up paper diorama kit for three.js): one film folder
   * (its index.html and scene.js on the kit's popup-3d harness) next to the kit's assets/ as "papercraft/".
   * build.film names a film in papercraft-engine/films/; build.folder (relative to the engines folder) is a
   * film of your own laid out the same way, looked up first. Every import map in the built copy points "three"
   * at the engines folder's pinned three.js and "papercraft/" at the bundled kit, so nothing loads from a CDN.
   * The harness has a fixed clock: renderFrame(t) folds the world flat with restart() and steps it to t at
   * 60 steps a second, so a frame depends on its time only (every frame replays the film from 0).
   */
  async papercraft(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'papercraft-engine');
    const folder = params.folder || entry.build.folder, film = params.film || entry.build.film;
    const from = folder ? path.resolve(enginesRoot, folder) : path.join(engine, 'films', film ?? '');
    if (!fs.existsSync(path.join(from, 'index.html'))) throw new Error(`${entry.id}: no papercraft film "${folder || film}"`);
    const dir = temp(entry.id);
    fs.cpSync(path.join(engine, 'upstream', 'skills', 'papercraft', 'assets'), path.join(dir, 'papercraft'), {recursive: true});
    fs.cpSync(from, path.join(dir, 'film'), {recursive: true});
    fs.cpSync(sibling(enginesRoot, 'fonts'), path.join(dir, 'fonts'), {recursive: true});   // FrameMotion's OFL fonts at /_build/fonts/
    const map = {three: '/node_modules/three/build/three.module.js', 'three/addons/': '/node_modules/three/examples/jsm/', 'papercraft/': '/_build/papercraft/'};
    const remap = (file) => {
      const text = fs.readFileSync(file, 'utf8');
      const next = text.replace(/<script type="importmap">([\s\S]*?)<\/script>/g, (all, json) => {
        let imports;
        try { imports = JSON.parse(json).imports ?? {}; } catch { throw new Error(`${entry.id}: the import map in ${path.relative(dir, file)} is not JSON`); }
        const own = Object.fromEntries(Object.entries(imports).filter(([k]) => !(k in map)));
        return `<script type="importmap">${JSON.stringify({imports: {...map, ...own}})}</script>`;
      });
      if (next !== text) fs.writeFileSync(file, next);
    };
    const walk = (d) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) remap(p);
    } };
    walk(dir);
    const page = path.join('film', 'index.html');
    let html = fs.readFileSync(path.join(dir, page), 'utf8');
    if (!html.includes('<script type="importmap">')) throw new Error(`${entry.id}: the film page has no import map (it needs "three" and "papercraft/")`);
    const width = params.width ?? entry.size.width, height = params.height ?? entry.size.height, fps = entry.fps ?? 30;
    // The film's length: `length` if set, else the film's own window.PAPERCRAFT_FILM.duration (seconds), else 10 s.
    const bridge = `<script>(function wait() {
  const P = window.__papercraft;
  if (P && P.ready === true) {
    const seconds = ${Number(params.length) || 0} || Number(window.PAPERCRAFT_FILM?.duration) || 10;
    window.FILM_INFO = {W: ${width}, H: ${height}, FPS: ${fps}, frames: Math.round(seconds * ${fps})};
    window.renderFrame = (t) => { P.restart(); P.step(t, 60); };
    return;
  }
  setTimeout(wait, 20);
})();</script>`;
    const tail = html.lastIndexOf('</body>');
    html = tail < 0 ? html + bridge : html.slice(0, tail) + bridge + '\n' + html.slice(tail);
    fs.writeFileSync(path.join(dir, page), html);
    return {dir, page, query: {capture: '1', size: `${width}x${height}`}};
  },
  /**
   * Collage engine (bundled prakhar2603/collage-skill, paper-collage explainers on a GSAP timeline): one film folder
   * (a build.mjs that writes index.html, or a ready index.html, and its assets/) copied to film/, with upstream's kit
   * beside it as kit/ (a film imports "../kit/collage-kit.mjs" and "../kit/ransom-kit.mjs"; a project laid out the
   * upstream way keeps its own copies next to build.mjs). build.film names a film in collage-engine/films/;
   * `folder` is the user's project. build.mjs runs with the settings in FRAMEMOTION_PARAMS. Then the page is made to
   * work offline: GSAP's CDN script becomes the engines folder's pinned GSAP, and each Google Fonts link becomes the
   * engines folder's @fontsource faces (OFL, Apache-2.0 for Permanent Marker). renderFrame(t) seeks the film's one
   * paused timeline (window.__timelines.main) with its callbacks on, so the stop-motion boil follows t alone.
   */
  async collage(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'collage-engine');
    const folder = params.folder || entry.build.folder, film = params.film || entry.build.film;
    const from = folder ? path.resolve(enginesRoot, folder) : path.join(engine, 'films', film ?? '');
    const hasPage = (d) => fs.existsSync(path.join(d, 'build.mjs')) || fs.existsSync(path.join(d, 'index.html'));
    if (!fs.existsSync(from) || !hasPage(from)) throw new Error(`${entry.id}: no collage film "${folder || film}" (a folder with build.mjs or index.html)`);
    const dir = temp(entry.id);
    fs.cpSync(path.join(engine, 'upstream', 'kit'), path.join(dir, 'kit'), {recursive: true, filter: (p) => !p.endsWith('.jpg')});
    fs.cpSync(from, path.join(dir, 'film'), {recursive: true, filter: (p) => !/[\\/](node_modules|renders|\.git)$/.test(p)});
    const filmDir = path.join(dir, 'film');
    if (fs.existsSync(path.join(filmDir, 'build.mjs'))) {
      const run = spawnSync(process.execPath, ['build.mjs'], {cwd: filmDir, encoding: 'utf8', timeout: 120000,
        env: {...process.env, FRAMEMOTION_PARAMS: JSON.stringify(params)}});
      if (run.status !== 0) throw new Error(`${entry.id}: build.mjs failed: ${(run.stderr || run.stdout || String(run.error)).trim().split('\n').slice(-3).join(' ')}`);
    }
    let html = fs.readFileSync(path.join(filmDir, 'index.html'), 'utf8');
    html = html.replace(/<script\s+src="https:\/\/cdn\.jsdelivr\.net\/npm\/gsap@[^"]*\/dist\/gsap\.min\.js"\s*><\/script>/g,
      '<script src="/node_modules/gsap/dist/gsap.min.js"></script>');
    // Pieces move with 2D transforms. Upstream's force3D puts every moving piece on its own GPU layer while it moves,
    // which helps live playback but makes Chromium's layers, and so a frame's last level of pixels, depend on the
    // frames drawn before (frame 300 of time-zones on CI); a rendered frame gains nothing from it.
    html = html.replace(/force3D\s*:\s*true/g, 'force3D: false');
    const missing = [];
    html = html.replace(/<link\s+rel="stylesheet"\s+href="https:\/\/fonts\.googleapis\.com\/css2\?([^"]+)"\s*\/?>/g, (all, query) => {
      const links = [];
      for (const part of query.replace(/&amp;/g, '&').split('&').filter((p) => p.startsWith('family='))) {
        const [name, spec = ''] = decodeURIComponent(part.slice(7).replace(/\+/g, ' ')).split(':');
        const slug = name.toLowerCase().replace(/\s+/g, '-');
        if (!fs.existsSync(path.join(enginesRoot, 'node_modules', '@fontsource', slug, 'package.json'))) { missing.push(name); continue; }
        const [axes, values] = spec.split('@');
        const faces = !values ? [['0', '400']] : values.split(';').map((v) => {
          const cells = v.split(','), names = axes.split(',');
          return [cells[names.indexOf('ital')] ?? '0', cells[names.indexOf('wght')] ?? '400'];
        });
        for (const [ital, weight] of faces) links.push(`<link rel="stylesheet" href="/node_modules/@fontsource/${slug}/${weight}${ital === '1' ? '-italic' : ''}.css" />`);
      }
      return links.join('\n');
    });
    if (missing.length) throw new Error(`${entry.id}: no bundled font for ${missing.join(', ')}; use a face from the collage kits or add its @fontsource package, pinned, to the engines folder`);
    const outside = html.match(/(?:src|href)="https?:\/\/[^"]+"/g);
    if (outside) throw new Error(`${entry.id}: the page loads from outside (${outside.join(', ')}); put the file in the film's assets/`);
    const W = Number(html.match(/data-width="(\d+)"/)?.[1]) || entry.size.width, H = Number(html.match(/data-height="(\d+)"/)?.[1]) || entry.size.height;
    const width = params.width ?? entry.size.width, height = params.height ?? entry.size.height;
    if (W !== width || H !== height) throw new Error(`${entry.id}: the film is ${W}x${H}; pass "width": ${W}, "height": ${H}`);
    const fps = entry.fps ?? 30;
    const bridge = `<script>(function wait() {
  const tl = window.__timelines && window.__timelines.main;
  const images = Array.from(document.images);
  if (tl && images.every((i) => i.complete)) {
    // Every face and picture is loaded and decoded before frame 0: a face a later scene first needs, or a picture
    // first painted later, would otherwise arrive between a frame and its repeat on a busy machine.
    Promise.all([...Array.from(document.fonts).map((f) => f.load().catch(() => {
      throw new Error('Collage cannot load font ' + f.family + ' ' + f.weight + ' ' + f.style);
    })), ...images.filter((i) => i.currentSrc).map((i) => i.decode().catch(() => {
      throw new Error('Collage cannot decode picture ' + i.currentSrc.slice(0, 160));
    }))]).then(() => Promise.all(Array.from(document.querySelectorAll('.rk-ground > svg')).map((svg) => {
      // The crumpled-paper ground (an SVG lighting filter over the whole frame) is drawn once into a still image:
      // rastered with the page, the filter was recomputed per invalidated region and left a seam one level off
      // across the frame, so the same frame differed after another frame (frame 90 after frame 300).
      const w = svg.width.baseVal.value, h = svg.height.baseVal.value, src = new Image();
      src.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      return src.decode().then(() => {
        const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h);
        const out = new Image(); out.src = c.toDataURL('image/png');
        out.style.cssText = 'position:absolute;inset:0;display:block;width:' + w + 'px;height:' + h + 'px;mix-blend-mode:multiply';
        svg.replaceWith(out);
        return out.decode();
      }).catch(() => null);
    }))).then(() => Promise.all(images.map((i) => {
      // Each picture is drawn once into a still image at the size it is laid out at, with its SVG filter (the
      // sticker edge and shadow, the B&W cut) baked in, so the page only places finished pixels. Chromium otherwise
      // runs the filter and scales the photo on every raster, and on CI the same frame came out a level different
      // inside a cut-out after a full repaint (frame 300, the globe, 11 pixels), so a frame depended on what came before.
      const w = i.offsetWidth, h = i.offsetHeight;
      if (!w || !h) return null;
      const filter = getComputedStyle(i).filter, id = (filter.match(/url\("?#([^")]+)"?\)/) || [])[1];
      const box = id && document.getElementById(id);
      const pct = (name, fallback) => { const v = box && box.getAttribute(name); return v && v.endsWith('%') ? parseFloat(v) / 100 : fallback; };
      const fx = pct('x', -0.1), fy = pct('y', -0.1), fw = id ? pct('width', 1.2) : 1, fh = id ? pct('height', 1.2) : 1;
      const left = id ? Math.ceil(-fx * w) : 0, top = id ? Math.ceil(-fy * h) : 0;
      const cw = id ? Math.ceil(fw * w) : w, ch = id ? Math.ceil(fh * h) : h;
      if (!id && i.naturalWidth === w && i.naturalHeight === h) return null;
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
      if (id) ctx.filter = 'url(#' + id + ')';
      ctx.drawImage(i, left, top, w, h);
      i.src = c.toDataURL('image/png');
      if (id) Object.assign(i.style, {filter: 'none', maxWidth: 'none', width: cw + 'px', height: ch + 'px',
        marginLeft: -left + 'px', marginTop: -top + 'px', marginBottom: (h + top - ch) + 'px'});
      return i.decode().catch(() => null);
    }))).then(() => {
      const seconds = ${Number(params.length) || 0} || tl.duration();
      window.FILM_INFO = {W: ${width}, H: ${height}, FPS: ${fps}, frames: Math.round(seconds * ${fps})};
      tl.pause();
      // Frame 0 goes through 1 ms first: a timeline already at 0 does not play the steps set at 0, so the first
      // frame of a film showed bare paper when drawn first and its opening pieces when drawn after another frame.
      window.renderFrame = (t) => { if (t === 0) tl.seek(1e-3, false); tl.seek(t, false); };
    });
    return;
  }
  setTimeout(wait, 20);
})();</script>`;
    const tail = html.lastIndexOf('</body>');
    html = tail < 0 ? html + bridge : html.slice(0, tail) + bridge + '\n' + html.slice(tail);
    fs.writeFileSync(path.join(filmDir, 'index.html'), html);
    return {dir, page: path.join('film', 'index.html'), query: {}};
  },
  /**
   * Excalidraw way of the whiteboard engine (FrameMotion's own page in excalidraw-engine/page/): one drawing saved
   * from Excalidraw, drawn on stroke by stroke with rough.js and perfect-freehand from the engines folder. `file` is
   * the user's .excalidraw (absolute, or relative to the engines folder); otherwise the bundled example. Only that
   * file is copied (as scene.excalidraw, its embedded images inside it), next to Excalifont and FrameMotion's Inter.
   */
  async excalidraw(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'excalidraw-engine');
    const file = params.file ? path.resolve(enginesRoot, params.file) : path.join(engine, entry.build.example ?? '');
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`${entry.id}: no Excalidraw file "${params.file || entry.build.example}"`);
    let drawing;
    try { drawing = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(`${entry.id}: "${file}" is not JSON (save it from Excalidraw as .excalidraw)`); }
    if (drawing.type !== 'excalidraw' || !Array.isArray(drawing.elements)) throw new Error(`${entry.id}: "${file}" is not an Excalidraw drawing (type "excalidraw" with elements)`);
    if (!drawing.elements.some((e) => !e.isDeleted)) throw new Error(`${entry.id}: the drawing "${file}" is empty`);
    const dir = temp(entry.id);
    fs.cpSync(path.join(engine, 'page'), dir, {recursive: true});
    fs.writeFileSync(path.join(dir, 'scene.excalidraw'), JSON.stringify(drawing));
    fs.mkdirSync(path.join(dir, 'fonts'), {recursive: true});
    fs.cpSync(path.join(engine, 'fonts'), path.join(dir, 'fonts', 'excalifont'), {recursive: true});
    fs.cpSync(path.join(sibling(enginesRoot, 'fonts'), 'inter'), path.join(dir, 'fonts', 'inter'), {recursive: true});
    return {dir, page: 'index.html', query: {}};
  },
  /**
   * Lyric-sync engine (FrameMotion's own page in lyric-sync-engine/page/): a song's word timing, written by
   * motion-sync/lyric_timing.py (or any JSON of the same shape), as words on a beat grid. `timing` is that file
   * (absolute, or relative to the engines folder); otherwise the bundled demo. Only the file is copied, as
   * timing.json, next to the stroke fonts (plotter look) or the one fill font chosen in `font`.
   */
  async lyricsync(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'lyric-sync-engine');
    const file = params.timing ? path.resolve(enginesRoot, params.timing) : path.join(engine, entry.build.example ?? '');
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`${entry.id}: no timing file "${params.timing || entry.build.example}"`);
    if (fs.statSync(file).size > 4 * 1024 * 1024) throw new Error(`${entry.id}: "${file}" is over 4 MB; a song's timing is a few hundred KB at most`);
    let timing;
    try { timing = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(`${entry.id}: "${file}" is not JSON (make it with motion-sync/lyric_timing.py --out)`); }
    if (!Array.isArray(timing.lines) || !timing.lines.length) throw new Error(`${entry.id}: "${file}" has no "lines" (make it with motion-sync/lyric_timing.py --out)`);
    if (!(Number(timing.bpm) > 0) && !(Array.isArray(timing.beats) && timing.beats.length >= 2)) {
      throw new Error(`${entry.id}: "${file}" has no beat grid: add "bpm" and "first_beat" (lyric_timing.py writes them) or a "beats" list`);
    }
    const dir = temp(entry.id);
    fs.cpSync(path.join(engine, 'page'), dir, {recursive: true});
    fs.writeFileSync(path.join(dir, 'timing.json'), JSON.stringify(timing));
    if (params.picture) {
      const from = path.resolve(params.picture), ext = path.extname(from).toLowerCase();
      if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) throw new RangeError(`${entry.id}: the picture must be a JPG, PNG or WebP file (got "${params.picture}").`);
      if (!fs.existsSync(from) || !fs.statSync(from).isFile()) throw new RangeError(`${entry.id}: no picture at ${from}.`);
      if (fs.statSync(from).size > 20 * 1024 * 1024) throw new RangeError(`${entry.id}: ${from} is over 20 MB; use a smaller picture.`);
      fs.copyFileSync(from, path.join(dir, `picture${ext}`));
    }
    fs.mkdirSync(path.join(dir, 'fonts', 'fill'), {recursive: true});
    fs.cpSync(path.join(engine, 'fonts', 'stroke'), path.join(dir, 'fonts', 'stroke'), {recursive: true});
    const fill = LYRIC_FILL[params.font ?? entry.params?.font?.default ?? 'archivo'];
    fs.copyFileSync(path.join(sibling(enginesRoot, 'fonts'), fill), path.join(dir, 'fonts', 'fill', 'fill.ttf'));
    return {dir, page: 'index.html', query: {}};
  },
  /**
   * Word gestures (assets/gesture-kit): a film file, or its boards given here, made into one page by gestures.py. A world
   * of a board may itself be a scene of another engine; it is rendered once and kept in a folder of its own.
   */
  async gestures(entry, enginesRoot, params = {}) {
    const kit = sibling(enginesRoot, 'gesture-kit'), dir = temp(entry.id);
    let film = params.film ? given(enginesRoot, params.film) : path.join(kit, entry.build.example);
    if (!fs.existsSync(film) || !fs.statSync(film).isFile()) throw new Error(`${entry.id}: no film file "${params.film}"`);
    const own = Object.fromEntries(['boards', 'bpm', 'look', 'worlds', 'font', 'accent', 'plain', 'fps'].filter((k) => params[k] !== undefined && params[k] !== '' && !(k !== 'boards' && typeof params[k] === 'object' && !Object.keys(params[k]).length)).map((k) => [k, params[k]]));
    if (own.boards?.length === 0) delete own.boards;
    if (own.boards && params.film) throw new Error(`${entry.id}: give "film" or "boards", not both`);
    if (Object.keys(own).length) {   // file names inside the film stay relative to the film, those given here to the folder of the command
      const from = own.boards ? process.cwd() : path.dirname(film), base = own.boards ? {} : JSON.parse(fs.readFileSync(film, 'utf8'));
      const real = (v, root) => Array.isArray(v) ? v.map((x) => real(x, root)) : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' && ['font', 'logo', 'image', 'clip'].includes(k) ? path.resolve(root, x) : k === 'params' ? x : real(x, root)])) : v;
      if ((own.look || own.worlds) && !own.plain) delete base.plain;   // colours given here take the place of the example's plain ground
      film = path.join(dir, 'film.json');
      fs.writeFileSync(film, JSON.stringify({...real(base, from), ...real(own, process.cwd())}));
    }
    const width = params.width ?? entry.size.width, height = params.height ?? entry.size.height;
    const cache = path.join(os.tmpdir(), 'framemotion-gesture-scenes');
    const run = spawnSync('python3', ['-B', path.join(kit, 'gestures.py'), 'build', film, dir, '--frame', `${width}x${height}`, '--cache', cache], {encoding: 'utf8', maxBuffer: 1 << 26});
    if (run.error) throw new Error(`${entry.id}: python3 is needed (${run.error.message})`);
    if (run.status !== 0) throw new Error(`${entry.id}: ${(run.stderr || run.stdout).trim().split('\n').pop()}`);
    if (film === path.join(dir, 'film.json')) fs.unlinkSync(film);
    const page = path.join(dir, 'index.html');   // the renderer calls window.renderFrame, so the HyperFrames clock is not loaded
    fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(/\s*<script src="https:[^>]*gsap[^>]*><\/script>/, ''));
    return {dir, page: 'index.html', query: {export: '1'}};
  },
  /**
   * Window: a finger writes on a fogged pane. The page with the lyric-sync engine's single-line letters, and the user's
   * picture behind the glass when one is given.
   */
  async window(entry, enginesRoot, params = {}) {
    const lyric = sibling(enginesRoot, 'lyric-sync-engine'), dir = temp(entry.id);
    fs.cpSync(path.join(sibling(enginesRoot, 'window-engine'), 'page'), dir, {recursive: true});
    for (const f of ['stroke.mjs', 'util.mjs']) fs.copyFileSync(path.join(lyric, 'page', f), path.join(dir, f));
    fs.cpSync(path.join(lyric, 'fonts', 'stroke'), path.join(dir, 'fonts'), {recursive: true});
    if (params.picture) {
      const file = path.resolve(enginesRoot, params.picture), type = path.extname(file).toLowerCase();
      if (!['.png', '.jpg', '.jpeg', '.webp'].includes(type) || !fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`${entry.id}: no picture "${params.picture}" (PNG, JPG or WebP)`);
      fs.copyFileSync(file, path.join(dir, `picture${type}`));
    }
    return {dir, page: 'index.html', query: {}};
  },
  /**
   * Sakuga VFX: a cue sheet of anime effects (a film in sakuga-engine/framemotion/films or a JSON file of your
   * own) played on the unchanged core by FrameMotion's player, which reloads the core for every frame.
   */
  async sakuga(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'sakuga-engine');
    const name = params.film ?? entry.build.film ?? entry.params?.film?.default;
    const file = /^[a-z0-9-]+$/.test(name) ? path.join(engine, 'framemotion/films', name + '.json') : path.resolve(enginesRoot, name);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`${entry.id}: no film "${name}" (a name in sakuga-engine/framemotion/films or a path to a cue sheet)`);
    if (fs.statSync(file).size > 1024 * 1024) throw new Error(`${entry.id}: "${file}" is over 1 MB; a cue sheet is a few KB`);
    let film;
    try { film = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(`${entry.id}: "${file}" is not JSON`); }
    const get = (key) => params[key] ?? film[key] ?? entry.params?.[key]?.default;
    const background = get('background');
    if (!/^(paper|manga|none|#[0-9a-fA-F]{6})$/.test(background)) throw new Error(`${entry.id}: background is paper, manga, none or a #rrggbb colour (got ${background})`);
    const width = params.width ?? entry.size.width, height = params.height ?? entry.size.height;
    // Clash was drawn for 432 stage pixels at 1080 x 1080. Keep the
    // stroke widths and distances in proportion to its shorter side.
    const zoom = get('zoom') * (name === 'clash' ? Math.min(width, height) / 1080 : 1);
    const {resolveFilm, hitsOf} = await import(pathToFileURL(path.join(engine, 'framemotion/cues.mjs')).href);
    let resolved;
    try { resolved = resolveFilm(film, {w: Math.round(width / zoom), h: Math.round(height / zoom)}); } catch (e) { throw new Error(`${entry.id}: ${file}: ${e.message}`); }
    const palette = get('palette') ?? {};
    for (const [key, value] of Object.entries(palette)) {
      if (!['fill', 'shade', 'shadeDeep', 'line', 'ink'].includes(key) || !/^#[0-9a-fA-F]{6}$/.test(value)) {
        throw new Error(`${entry.id}: palette takes fill, shade, shadeDeep, line and ink as #rrggbb colours (got ${key}: ${value})`);
      }
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(get('accent'))) throw new Error(`${entry.id}: accent is a #rrggbb colour`);
    const spec = {film: {cues: resolved.cues}, hits: background === 'manga' ? hitsOf(resolved.cues, {w: width / zoom, h: height / zoom}) : [], width, height, fps: entry.fps ?? 30, seconds: resolved.seconds, zoom, background,
      theme: get('theme'), accent: get('accent'), palette, seed: get('seed'), onTwos: get('on_twos')};
    const dir = temp(entry.id);
    fs.cpSync(path.join(engine, 'framemotion/player.js'), path.join(dir, 'player.js'));
    const core = fs.readFileSync(path.join(engine, 'core.js'), 'utf8');
    if (/<\/script/i.test(core)) throw new Error(`${entry.id}: core.js holds a closing script tag`);
    const html = fs.readFileSync(path.join(engine, 'framemotion/player.html'), 'utf8').replace('<script src="player.js"></script>', () =>
      `<script>window.SAKUGA_SPEC = ${JSON.stringify(spec).replace(/</g, '\\u003c')};</script>\n` +
      `<script type="text/plain" id="core-source">${core}</script>\n<script src="player.js"></script>`);
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    return {dir, page: 'index.html', query: {}};
  },
  /**
   * Sprite stacking: the unchanged viewer (sprite-stack-engine/scripts/viewer.html) with its built-in demo car, or
   * your slice strip (made by views_to_slices.py) put into its embed marker, driven by FrameMotion's adapter.
   */
  async spritestack(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'sprite-stack-engine');
    const get = (key) => params[key] ?? entry.params?.[key]?.default;
    let html = fs.readFileSync(path.join(engine, 'scripts/viewer.html'), 'utf8');
    const marker = '/*__EMBEDDED_STACK__*/null';
    if (html.split(marker).length !== 2) throw new Error(`${entry.id}: the viewer's embed marker is missing`);
    const sheet = get('sheet');
    if (sheet) {
      const file = path.resolve(enginesRoot, sheet);
      if (!fs.existsSync(file) || path.extname(file).toLowerCase() !== '.png') throw new Error(`${entry.id}: no slice strip PNG "${sheet}" (make one with scripts/views_to_slices.py)`);
      if (fs.statSync(file).size > 8 * 1024 * 1024) throw new Error(`${entry.id}: "${sheet}" is over 8 MB; a slice strip is a few KB`);
      const png = fs.readFileSync(file);
      const sliceW = png.readUInt32BE(16), sliceH = png.readUInt32BE(20);
      const slices = get('slices') || Math.round(sliceW / sliceH);
      if (!(slices >= 2 && sliceW % slices === 0)) throw new Error(`${entry.id}: the strip is ${sliceW} px wide; set slices to its number of slices (it must divide the width)`);
      const payload = {title: path.basename(file, '.png'), slices, sliceWidth: sliceW / slices, sliceHeight: sliceH, sheet: 'data:image/png;base64,' + png.toString('base64')};
      html = html.replace(marker, () => JSON.stringify(payload));
    }
    const background = get('background');
    if (!/^(scene|none|#[0-9a-fA-F]{6})$/.test(background)) throw new Error(`${entry.id}: background is scene, none or a #rrggbb colour (got ${background})`);
    const spec = {width: params.width ?? entry.size.width, height: params.height ?? entry.size.height, fps: entry.fps ?? 30};
    for (const key of ['seconds', 'mode', 'turns', 'explodes', 'start_angle', 'squash', 'time_of_day', 'sun', 'outline', 'shadow', 'background', 'scale', 'fill']) spec[key] = get(key);
    // the demo car stands on its street; an object of your own stands on nothing until you choose a ground
    spec.ground = background === 'none' ? 'none' : get('ground') === 'auto' ? (sheet ? 'none' : 'street') : get('ground');
    const adapter = fs.readFileSync(path.join(engine, 'framemotion/adapter.js'), 'utf8');
    if (html.split('</body>').length !== 2) throw new Error(`${entry.id}: the viewer page has no single </body>`);
    html = html.replace('</body>', () => `<script>window.STACK_SPEC = ${JSON.stringify(spec)};</script>\n<script>\n${adapter}</script>\n</body>`);
    const dir = temp(entry.id);
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    return {dir, page: 'index.html', query: {}};
  },
  /**
   * Fluid: the adapted WebGL Fluid Simulation (fluid-engine/src) stepped by FrameMotion's driver through a film of
   * emitters and bursts (fluid-engine/framemotion/films or a JSON file of your own).
   */
  async fluid(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'fluid-engine');
    const get = (key, film = {}) => params[key] ?? film[key] ?? entry.params?.[key]?.default;
    const name = params.film ?? entry.build.film ?? entry.params?.film?.default;
    const file = /^[a-z0-9-]+$/.test(name) ? path.join(engine, 'framemotion/films', name + '.json') : path.resolve(enginesRoot, name);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`${entry.id}: no film "${name}" (a name in fluid-engine/framemotion/films or a path to a film file)`);
    if (fs.statSync(file).size > 1024 * 1024) throw new Error(`${entry.id}: "${file}" is over 1 MB; a fluid film is a few KB`);
    let film;
    try { film = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(`${entry.id}: "${file}" is not JSON`); }
    if (!(Number(film.seconds) > 0 && film.seconds <= 120)) throw new Error(`${entry.id}: "${file}" needs "seconds" from 0 to 120`);
    const emitters = film.emitters ?? [], bursts = film.bursts ?? [];
    if (!Array.isArray(emitters) || !Array.isArray(bursts) || !(emitters.length + bursts.length)) throw new Error(`${entry.id}: "${file}" needs "emitters" or "bursts"`);
    const pt = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v) && v >= -0.5 && v <= 1.5);
    const colour = (c) => c === undefined || /^#[0-9a-fA-F]{6}$/.test(c);
    emitters.forEach((e, i) => {
      if (!(e.from >= 0 && e.to > e.from) || !pt(e.at) || (e.to_at !== undefined && !pt(e.to_at)) || !colour(e.colour)) {
        throw new Error(`${entry.id}: emitter ${i} needs "from" < "to" (seconds), "at" [x, y] in parts of the frame and a #rrggbb "colour"`);
      }
    });
    bursts.forEach((b, i) => {
      if (!(b.t >= 0) || !pt(b.at) || !colour(b.colour) || (b.colours !== undefined && !(Array.isArray(b.colours) && b.colours.every(colour)))) {
        throw new Error(`${entry.id}: burst ${i} needs "t" (seconds), "at" [x, y] and #rrggbb colours`);
      }
    });
    const look = get('look', film);
    if (!['ink', 'smoke', 'neon'].includes(look)) throw new Error(`${entry.id}: look is ink, smoke or neon (got ${look})`);
    const background = get('background', film), paper = get('paper', film);
    if (!/^#[0-9a-fA-F]{6}$/.test(background) || !/^#[0-9a-fA-F]{6}$/.test(paper)) throw new Error(`${entry.id}: background and paper are #rrggbb colours`);
    for (const key of ['light_left', 'light_right']) if (get(key, film) !== undefined && !/^(#[0-9a-fA-F]{6}|none)$/.test(get(key, film))) throw new Error(`${entry.id}: ${key} is a #rrggbb colour or none`);
    const water = get('water', film);
    if (water !== undefined && !['deep', 'flat'].includes(water)) throw new RangeError(`${entry.id}: water is deep or flat (got ${water})`);
    const width = params.width ?? entry.size.width, height = params.height ?? entry.size.height;
    const spec = {film, width, height, fps: entry.fps ?? 30, seed: get('seed'), look, background, paper, water, light_left: get('light_left', film), light_right: get('light_right', film), sim: get('sim'), dye: get('dye')};
    const dir = temp(entry.id);
    fs.copyFileSync(path.join(engine, 'src/fluid.js'), path.join(dir, 'fluid.js'));
    fs.copyFileSync(path.join(engine, 'src/LDR_LLL1_0.png'), path.join(dir, 'LDR_LLL1_0.png'));
    for (const f of ['driver.js', 'dish.js']) fs.copyFileSync(path.join(engine, 'framemotion', f), path.join(dir, f));
    const html = fs.readFileSync(path.join(engine, 'framemotion/player.html'), 'utf8')
      .replace('<canvas id="fluid"></canvas>', () => `<canvas id="fluid" width="${width}" height="${height}" style="width:${width}px;height:${height}px"></canvas>`)
      .replace('<script src="fluid.js"></script>', () => `<script>window.FLUID_SPEC = ${JSON.stringify(spec).replace(/</g, '\\u003c')};</script>\n<script src="fluid.js"></script>`);
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    return {dir, page: 'index.html', query: {}};
  },
  /**
   * Bot Avatar: an object character with eyes (open-bot-avatar from node_modules, unchanged) acted out on a film
   * of cues (bot-avatar-engine/framemotion/films or a JSON file of your own) by FrameMotion's player, which
   * esbuild bundles with the package into the page. A WAV voice drives the talking state; without one, talking
   * cues that carry their words get an estimated envelope.
   */
  async botavatar(entry, enginesRoot, params = {}) {
    const engine = sibling(enginesRoot, 'bot-avatar-engine');
    const name = params.film ?? entry.build.film ?? entry.params?.film?.default;
    const file = /^[a-z0-9-]+$/.test(name) ? path.join(engine, 'framemotion/films', name + '.json') : path.resolve(enginesRoot, name);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`${entry.id}: no film "${name}" (a name in bot-avatar-engine/framemotion/films or a path to a film)`);
    if (fs.statSync(file).size > 1024 * 1024) throw new Error(`${entry.id}: "${file}" is over 1 MB; a film of cues is a few KB`);
    let film;
    try { film = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(`${entry.id}: "${file}" is not JSON`); }
    const get = (key) => params[key] ?? film[key] ?? entry.params?.[key]?.default;
    const cues = await import(pathToFileURL(path.join(engine, 'framemotion/cues.mjs')).href);
    const lib = await import(pathToFileURL(path.join(enginesRoot, 'node_modules/open-bot-avatar/dist/index.js')).href);
    let resolved, avatar, voice = null;
    try { resolved = cues.resolveFilm(film); } catch (e) { throw new Error(`${entry.id}: ${file}: ${e.message}`); }
    try { avatar = cues.readAvatar(get('avatar'), {engineDir: engine, enginesRoot, lib}); } catch (e) { throw new Error(`${entry.id}: ${e.message}`); }
    const seconds = params.seconds || resolved.seconds;
    if (get('voice')) {
      try { voice = cues.readVoice(get('voice'), enginesRoot); } catch (e) { throw new Error(`${entry.id}: ${e.message}`); }
    } else if (resolved.cues.some((c) => c.state === 'talking' && c.say)) {
      voice = {rate: cues.ENVELOPE_RATE, values: cues.estimateEnvelope(resolved.cues, seconds), source: 'estimated from the words (not measured)'};
    }
    // no colour given: the avatar's own colour from the gallery's list (the built-in ones are there too), else the package's
    const own = JSON.parse(fs.readFileSync(path.join(engine, 'gallery.json'), 'utf8')).colors?.[avatar.id];
    const colour = get('color') || own || '#ff6a1a';
    if (!/^#[0-9a-fA-F]{6}$/.test(colour)) throw new Error(`${entry.id}: color is a #rrggbb colour`);
    if (!/^#[0-9a-fA-F]{6}$/.test(get('eye_color'))) throw new Error(`${entry.id}: eye_color is a #rrggbb colour`);
    if (!['clay', 'flat', 'glass', 'fluffy'].includes(get('material'))) throw new Error(`${entry.id}: material is clay, flat, glass or fluffy`);
    const background = get('background');
    if (!/^(none|studio|#[0-9a-fA-F]{6})$/.test(background)) throw new Error(`${entry.id}: background is studio, none (transparent) or a #rrggbb colour (got ${background})`);
    const place = {x: 0.5, y: 0.5, size: 0.6, ...(get('place') ?? {})};
    const spec = {avatar, film: {cues: resolved.cues}, width: params.width ?? entry.size.width, height: params.height ?? entry.size.height,
      fps: entry.fps ?? 30, seconds, background, color: colour, eyeColor: get('eye_color'), depth: get('depth'),
      mouth: get('mouth'), material: get('material'), blend: get('blend'), place, voice: voice && {rate: voice.rate, values: voice.values}, voiceSource: voice?.source ?? null};
    const {build} = await import(pathToFileURL(path.join(enginesRoot, 'node_modules/esbuild/lib/main.js')).href);
    // The package's canvas painter is not a public entry point; the player names it and this points it at the pinned file.
    const paint = path.join(enginesRoot, 'node_modules/open-bot-avatar/dist/dom/paint.js');
    const internal = {name: 'open-bot-avatar-internal', setup(b) { b.onResolve({filter: /^open-bot-avatar-internal-paint$/}, () => ({path: paint})); }};
    const out = await build({entryPoints: [path.join(engine, 'framemotion/player.js')], bundle: true, write: false, format: 'iife',
      target: 'es2022', logLevel: 'silent', nodePaths: [path.join(enginesRoot, 'node_modules')], plugins: [internal]});
    const js = out.outputFiles[0].text;
    if (/<\/script/i.test(js)) throw new Error(`${entry.id}: the bundled player holds a closing script tag`);
    const dir = temp(entry.id);
    const html = fs.readFileSync(path.join(engine, 'framemotion/player.html'), 'utf8').replace('<script src="player.js"></script>', () =>
      `<script>window.BOT_SPEC = ${JSON.stringify(spec).replace(/</g, '\\u003c')};</script>\n<script>${js}</script>`);
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    return {dir, page: 'index.html', query: {}};
  },
};

/** The lyric-sync engine's fill fonts: one heavy face of each bundled family (assets/fonts, SIL OFL 1.1). */
const LYRIC_FILL = {
  archivo: 'archivo/Archivo-CondensedExtraBold.ttf',
  anton: 'anton/Anton-Regular.ttf',
  bricolage: 'bricolagegrotesque/BricolageGrotesque-CondensedExtraBold.ttf',
  fraunces: 'fraunces/Fraunces-Black.ttf',
  inter: 'inter/Inter-Black.ttf',
};

/**
 * The user's picture for the anidoodle motif style: `motif` is a path to an SVG (drawn line by line, then
 * coloured in) or a PNG or JPG (revealed by hand strokes), `medium` one of pencil, ink, crayon, chalk, marker.
 * The file is read here and embedded in the page as data; nothing else of the user's folder is copied.
 */
function readMotif(entry, params) {
  const file = params.motif ? path.resolve(params.motif) : '';
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    throw new RangeError(`${entry.id}: the motif style needs "motif", the path to your SVG, PNG or JPG${file ? ` (not found: ${file})` : ''}.`);
  }
  if (fs.statSync(file).size > 20 * 1024 * 1024) throw new RangeError(`${entry.id}: ${file} is over 20 MB; use a smaller picture.`);
  const ext = path.extname(file).toLowerCase(), medium = params.medium ?? 'pencil';
  if (ext === '.svg') return {assets: {}, spec: {kind: 'svg', medium, svg: fs.readFileSync(file, 'utf8')}};
  const type = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg'}[ext];
  if (!type) throw new RangeError(`${entry.id}: the motif must be .svg, .png or .jpg (got ${ext || 'no extension'}).`);
  return {assets: {motif: `data:${type};base64,${fs.readFileSync(file).toString('base64')}`}, spec: {kind: 'image', medium}};
}

/**
 * Words for the anidoodle motif style, drawn by hand like any other picture: `words` (up to three lines) set in the
 * bundled Fraunces Black (every letter is one clean outline; Inter's D is two overlapping shapes), every letter a shape of its own, the colours going round, with a wavy line under them.
 */
async function wordMotif(entry, enginesRoot, params) {
  const lines = String(params.words).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (params.motif) throw new RangeError(`${entry.id}: give "words" or "motif", not both.`);
  if (!lines.length || lines.length > 3 || lines.some((l) => [...l].length > 16)) throw new RangeError(`${entry.id}: words is one to three lines of up to 16 letters.`);
  const {parse} = await import(pathToFileURL(path.join(enginesRoot, 'node_modules/opentype.js/dist/opentype.mjs')).href);
  const data = fs.readFileSync(path.join(sibling(enginesRoot, 'fonts'), 'fraunces/Fraunces-Black.ttf'));
  const font = parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  const missing = [...new Set(lines.join('').replace(/\s/g, ''))].filter((c) => !font.charToGlyphIndex(c));
  if (missing.length) throw new RangeError(`${entry.id}: the lettering has no ${missing.join(' ')}; draw those words as an SVG (motif).`);
  const colours = params.word_colors?.length ? params.word_colors : ['#d8503f', '#e2a02f', '#2f8f83', '#3a6ea8'];
  for (const c of colours) if (!/^#[0-9a-f]{6}$/i.test(c)) throw new RangeError(`${entry.id}: word_colors are #rrggbb (got ${c}).`);
  const AIR = 0.11, width = (l, at) => font.getAdvanceWidth(l, at) + ([...l].length - 1) * AIR * at;   // room between the letters: a drawn outline is thick
  const wide = Math.max(...lines.map((l) => width(l, 100))), size = Math.min(130, 400 / wide * 100), gap = size * 1.08;
  let n = 0;
  const closed = (d) => d.replace(/Z/g, '').replace(/(?!^)M/g, 'ZM') + 'Z';   // opentype.js leaves the last side of a letter open
  const letters = lines.flatMap((l, i) => {
    let x = 200 - width(l, size) / 2; const y = i * gap, out = [];
    for (const c of l) { if (c.trim()) out.push(`<path d="${closed(font.getPath(c, x, y, size).toPathData(2))}" fill="${colours[n++ % colours.length]}"/>`); x += font.getAdvanceWidth(c, size) + AIR * size; }
    return out;
  });
  const under = (lines.length - 1) * gap + size * 0.42, half = Math.min(150, wide * size / 200 * 0.8);
  let wave = `M${200 - half} ${under}`; for (let i = 0; i < 6; i++) wave += `q${half / 6} ${i % 2 ? size * 0.09 : -size * 0.09} ${half / 3} 0`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-size} 400 ${under + size * 1.2}">${letters.join('')}<path d="${wave}" fill="none" stroke="${colours[n % colours.length]}" stroke-width="4"/></svg>`;
  return {assets: {}, spec: {kind: 'svg', medium: params.medium ?? 'pencil', svg}};
}

/**
 * A scene for the anidoodle styles: `scene` is the path to a layered SVG (the model writes it from a description;
 * see the engine README, "A scene from words"). It is read here and embedded in the page as data, with the style
 * whose way it is drawn in and the frame size; nothing else of the user's folder is copied.
 */
function readScene(entry, params) {
  const file = path.resolve(String(params.scene));
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new RangeError(`${entry.id}: no scene file ${file}.`);
  if (path.extname(file).toLowerCase() !== '.svg') throw new RangeError(`${entry.id}: a scene is an .svg file (got ${path.basename(file)}).`);
  if (fs.statSync(file).size > 4 * 1024 * 1024) throw new RangeError(`${entry.id}: ${file} is over 4 MB; a scene is a few dozen flat shapes.`);
  return {svg: fs.readFileSync(file, 'utf8'), style: entry.build.sceneStyle, ...(entry.build.sceneLook ? {look: entry.build.sceneLook} : {}), W: entry.size.width, H: entry.size.height};
}

export const BUILDERS = Object.fromEntries(Object.entries(builders).map(([key, build]) => [key, async (...args) => {
  const dirs = [];
  try { return await building.run(dirs, build, ...args); }
  catch (error) {
    for (const dir of dirs) fs.rmSync(dir, {recursive: true, force: true});
    throw error;
  }
}]));

export async function buildEntry(entry, enginesRoot, params = {}) {
  const builder = BUILDERS[entry.build?.tool];
  if (!builder) throw new Error(`Unknown builder "${entry.build?.tool}" for ${entry.id}`);
  return builder(entry, enginesRoot, params);
}
