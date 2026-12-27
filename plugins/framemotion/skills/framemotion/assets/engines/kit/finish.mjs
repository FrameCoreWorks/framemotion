// The finishing pass of a film made with several engines: one palette, layers inside a shot, seams that carry the
// movement across a cut, and one lens over everything (grain, glow, vignette). Original FrameCore Works code
// (Apache-2.0). Used by compose.mjs; how to plan with it: references/mixing-engines.md.
// The picture work runs in finish.html (WebGL 2) in the same offline browser the engines use.
import fs from 'node:fs';
import path from 'node:path';
import {loadPlaywright, resolveInside, ENGINES_ROOT, BROWSER_ARGS} from './render-engine.mjs';
import {okLab, okHex, clamp, lerp, mixColor} from './craft.mjs';

const HEX = /^#[0-9a-fA-F]{6}$/;
export const BLENDS = ['over', 'screen', 'multiply', 'add'];
/** Seams drawn by the finishing pass, with what each one says. */
export const SEAMS = {
  match: 'the subject of one scene becomes the subject of the next: give its place in both (from, to)',
  whip: 'the camera is thrown sideways or up and lands in the next scene',
  zoom: 'the camera dives through a point of the picture into the next scene',
  iris: 'the next scene opens from a point, with a thin ring of the accent',
  ink: 'the next scene soaks through like ink in paper',
  tear: 'the picture is torn away and the next one lies under it',
};
const DIRECTIONS = ['left', 'right', 'up', 'down'];
const LOOK_NUMBERS = {match: 0.5, grain: 0.3, vignette: 0.15, halation: 0.15, paper: 0, weave: 0};
const point = (p, n) => Array.isArray(p) && p.length === n && p.every(Number.isFinite) && p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1 && (n < 3 || p[2] > 0);

export function lookProblems(look) {
  const out = [];
  if (look === undefined) return out;
  if (look === null || typeof look !== 'object' || Array.isArray(look)) return ['look must be an object'];
  for (const k of ['ground', 'ink', 'accent']) if (!HEX.test(look[k] ?? '')) out.push(`look.${k} must be #rrggbb`);
  if (look.second !== undefined && !HEX.test(look.second)) out.push('look.second must be #rrggbb');
  for (const k of Object.keys(LOOK_NUMBERS)) if (look[k] !== undefined && !(look[k] >= 0 && look[k] <= 1)) out.push(`look.${k} must be from 0 to 1`);
  if (look.recolor !== undefined && typeof look.recolor !== 'boolean') out.push('look.recolor must be true or false');
  for (const k of Object.keys(look)) if (!['ground', 'ink', 'accent', 'second', 'recolor'].includes(k) && !(k in LOOK_NUMBERS)) out.push(`look has no setting "${k}"`);
  return out;
}

export function seamProblems(t) {
  const out = [];
  if (t.direction !== undefined && !DIRECTIONS.includes(t.direction)) out.push(`transition_in.direction must be one of ${DIRECTIONS.join(', ')}`);
  if (t.type === 'match') {
    for (const k of ['from', 'to']) if (!point(t[k], 3)) out.push(`transition_in.${k} must be [x, y, size]: the subject's centre and height as shares of the frame`);
  } else {
    if (t.at !== undefined && !point(t.at, 2)) out.push('transition_in.at must be [x, y], shares of the frame');
  }
  return out;
}

export function layerProblems(layer) {
  const out = [];
  if (layer.blend !== undefined && !BLENDS.includes(layer.blend)) out.push(`blend must be one of ${BLENDS.join(', ')}`);
  if (layer.opacity !== undefined && !(layer.opacity >= 0 && layer.opacity <= 1)) out.push('opacity must be from 0 to 1');
  if (layer.box !== undefined && !(Array.isArray(layer.box) && layer.box.length === 4 && layer.box.every(Number.isFinite) && layer.box[2] > 0 && layer.box[3] > 0)) {
    out.push('box must be [x, y, width, height], shares of the frame');
  }
  if (layer.key !== undefined && !(layer.key === 'ground' || HEX.test(layer.key))) out.push('key must be "ground" or #rrggbb: the colour of the layer that turns clear');
  for (const k of ['from', 'to', 'fade']) if (layer[k] !== undefined && !(Number.isFinite(layer[k]) && layer[k] >= 0)) out.push(`${k} must be 0 or more seconds`);
  if (layer.to !== undefined && !(layer.to > (layer.from ?? 0))) out.push('to must be later than from');
  return out;
}

export function carrierProblems(list) {
  const out = [];
  if (list === undefined) return out;
  if (!Array.isArray(list)) return ['carriers must be a list'];
  list.forEach((c, i) => {
    const where = `carrier ${i + 1}`;
    if (!['dot', 'ring', 'bar', 'image'].includes(c?.shape)) out.push(`${where}: shape must be dot, ring, bar or image`);
    if (c?.shape === 'image' && typeof c.file !== 'string') out.push(`${where}: file must name a PNG`);
    if (c?.color !== undefined && !['accent', 'ink', 'ground'].includes(c.color) && !HEX.test(c.color)) out.push(`${where}: color must be accent, ink, ground or #rrggbb`);
    const keys = c?.keys;
    if (!Array.isArray(keys) || !keys.length || !keys.every((k) => Array.isArray(k) && k.length >= 4 && k.length <= 7 && k.every(Number.isFinite))
      || keys.some((k, n) => n && !(k[0] > keys[n - 1][0]))) {
      out.push(`${where}: keys must be [seconds, x, y, size, width?, turn?, opacity?] with rising times (x, y and size are shares of the frame)`);
    }
  });
  return out;
}

const chroma = ([, a, b]) => Math.hypot(a, b);
export const colorDistance = (a, b) => { const p = okLab(a), q = okLab(b); return Math.hypot(...p.map((v, i) => v - q[i])); };

/**
 * A film's own colours moved onto the film-wide palette. `ground` is the colour that fills the engine's picture (the
 * one that is measured on a frame); greys and tints between ground and ink keep their place between the two new ones,
 * strong colours become the accent, a second hue `look.second` or a tint of the accent, so that charts stay readable.
 */
export function recolour(colors, look, ground = colors[0]) {
  const labs = new Map(colors.map((c) => [c, okLab(c)])), G = okLab(ground), g = okLab(look.ground), i = okLab(look.ink), a = okLab(look.accent);
  const strong = colors.filter((c) => chroma(labs.get(c)) > 0.09 && c !== ground);
  const quiet = colors.filter((c) => !strong.includes(c) && c !== ground);
  const far = Math.max(0.35, ...quiet.map((c) => Math.abs(labs.get(c)[0] - G[0])));
  // Things darker than a light ground and lighter than a dark one are ink; the few on the other side are raised surfaces, a little lighter.
  const inkward = G[0] > 0.5 ? -1 : 1, out = {[ground]: look.ground};
  for (const c of quiet) {
    const step = (labs.get(c)[0] - G[0]) * inkward / far;
    out[c] = step >= 0 ? okHex(g.map((v, n) => lerp(v, i[n], clamp(step)))) : okHex([g[0] > 0.97 ? g[0] - 0.035 : Math.min(1, g[0] + Math.max(0.04, -step * 0.25)), g[1], g[2]]);
  }
  const hue = (l) => Math.atan2(l[2], l[1]), seen = [];
  for (const c of strong) {
    let n = seen.findIndex((h) => Math.abs(Math.atan2(Math.sin(hue(labs.get(c)) - h), Math.cos(hue(labs.get(c)) - h))) < 0.6);
    if (n < 0) { n = seen.length; seen.push(hue(labs.get(c))); }
    // First hue: the accent. Second: the look's second colour, else a tint of the accent. Then an ink tint and a pale
    // accent. Never the accent darkened towards the ink: that is where the muddy browns come from.
    const [p, q, t] = [[a, a, 0], look.second ? [okLab(look.second), a, 0] : [a, g, 0.36], [i, g, 0.3], [a, g, 0.62]][Math.min(n, 3)];
    const dl = n ? 0 : clamp(labs.get(c)[0] - labs.get(strong[0])[0], -0.18, 0.18), mixed = p.map((v, k) => lerp(v, q[k], t));
    out[c] = okHex([clamp(mixed[0] + dl, 0.05, 0.98), mixed[1], mixed[2]]);
  }
  return out;
}

/** Which of a film's own colours is its ground, from what fills a few of its frames. A quiet colour wins over a strong one:
 * a film that floods the frame with its accent for one beat still stands on its paper. */
export function groundOf(colors, seen) {
  const near = seen.map((s) => [...colors].sort((a, b) => colorDistance(a, s) - colorDistance(b, s))[0]);
  const quiet = near.filter((c) => chroma(okLab(c)) <= 0.09), pool = quiet.length ? quiet : near;
  return [...pool].sort((a, b) => pool.filter((c) => c === b).length - pool.filter((c) => c === a).length)[0];
}

// In the stock launch templates these swatches carry small text or its plate.
// Preserve the generated hue as far as the template's own 4.5:1 check allows.
// A scene's explicit colors or custom film never passes through this adjustment.
const SMALL_TYPE = new Map([
  ['launch-shapes', [['#ffc21a', '#111018']]], // URL
  ['launch-type', [['#b8ff00', '#0a0a0a']]], // demo line
  ['launch-type-pl', [['#b8ff00', '#0a0a0a']]],
  ['launch-charts', [['#ffa62b', '#140f0c'], ['#a8998a', '#140f0c']]], // crema and muted
  ['launch-overlays', [['#ffb224', '#111318']]], // the role plate
  ['launch-cartoon', [['#ffc43d', '#2b1b3d']]],
]);

function legiblePalette(id, colors, look) {
  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.05 + 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const [key, other] of SMALL_TYPE.get(id) ?? []) {
    const bg = light(colors[other] ?? other);
    const reads = (hex) => Math.max(light(hex) / bg, bg / light(hex)) >= 4.5;
    const original = colors[key] ?? key;
    if (reads(original)) continue;
    const target = [look.ink, look.ground].find(reads);
    if (!target) continue; // keep the failed critique visible when the look itself is unreadable
    for (let i = 1; i <= 32; i++) {
      const shade = mixColor(original, target, i / 32);
      if (reads(shade)) { colors[key] = shade; break; }
    }
  }
  return colors;
}

/** Settings of an engine that take the film's palette, by the name of the setting. Settings already given win. */
export function paletteParams(entry, look, given = {}, ground = undefined, sample = null) {
  const own = entry.params ?? {}, out = {};
  const roles = {background: look.ground, paper: look.ground, ink: look.ink, accent: look.accent};
  if (entry.id.startsWith('bot-avatar')) roles.color = look.accent; else roles.color = look.ink;
  for (const [name, value] of Object.entries(roles)) {
    if (own[name]?.type === 'string' && !own[name].enum && given[name] === undefined && !String(own[name].default).includes('transparent')) out[name] = value;
  }
  if (entry.colors?.length && own.colors && given.colors === undefined && given.film === undefined) out.colors = legiblePalette(entry.id, recolour(entry.colors, look, ground), look);
  // A reel made from a spec names its accent there (reels-graph, reels-map-route).
  if ((sample?.accent || /graph\.html$/.test(sample?.template ?? '')) && given.spec === undefined && given.values?.accent === undefined) out.values = {...given.values, accent: look.accent};
  return out;
}

const ORIGIN = 'http://framemotion.local';

/**
 * Open the finishing page. draw({a, b, seam, k, frame, carriers}) returns a PNG buffer: `a` and `b` are lists of layers
 * {file, blend, opacity, box, key, fit}, bottom first; b, seam and k (0..1) only inside a seam. Files are read from `work`.
 */
export async function openFinisher({width, height, look = null, work, fps = 30, background = '#000000', root = ENGINES_ROOT}) {
  const {chromium} = await loadPlaywright();
  const browser = await chromium.launch({args: BROWSER_ARGS});
  try {
    const page = await (await browser.newContext({viewport: {width: 640, height: 360}, serviceWorkers: 'block'})).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const types = {'.mjs': 'text/javascript', '.html': 'text/html', '.png': 'image/png'};
    await page.route(() => true, (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== ORIGIN) return route.abort('blockedbyclient');
      const inWork = url.pathname.startsWith('/_work/');
      const file = inWork ? resolveInside(work, url.pathname.slice(6)) : resolveInside(root, url.pathname);
      if (!file || !fs.existsSync(file)) return route.fulfill({status: 404, body: ''});
      return route.fulfill({status: 200, contentType: types[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file)});
    });
    await page.goto(`${ORIGIN}/kit/finish.html`);
    await page.waitForFunction(() => window.finish || window.finishError, null, {timeout: 60000}).catch(() => {});
    if (errors.length) throw new Error(`The finishing page failed: ${errors.join(' | ')}`);
    await page.evaluate((o) => window.finish.setup(o), {width, height, fps, background, look: look ? {...LOOK_NUMBERS, ...look} : null});
    const url = (file) => `/_work/${path.relative(work, file).split(path.sep).map(encodeURIComponent).join('/')}`;
    const layers = (list) => list?.map((l) => ({...l, file: url(l.file)}));
    return {
      async draw({a, b, carriers = [], ...rest}) {
        const data = await page.evaluate((o) => window.finish.draw(o), {a: layers(a), b: layers(b), carriers: carriers.map((c) => (c.file ? {...c, file: url(c.file)} : c)), ...rest});
        if (errors.length) throw new Error(`The finishing page failed: ${errors.join(' | ')}`);
        return {png: Buffer.from(data.png.split(',')[1], 'base64'), stats: data.stats};
      },
      /** What fills a picture and how dark and light it gets: {ground: '#rrggbb', low: Lab, high: Lab}. */
      measure: (files) => page.evaluate((list) => window.finish.measure(list), files.map(url)),
      sheet: async (rows) => Buffer.from((await page.evaluate((r) => window.finish.sheet(r), rows.map((r) => ({...r, files: r.files.map(url)})))).split(',')[1], 'base64'),
      close: () => browser.close(),
    };
  } catch (e) { await browser.close(); throw e; }
}
