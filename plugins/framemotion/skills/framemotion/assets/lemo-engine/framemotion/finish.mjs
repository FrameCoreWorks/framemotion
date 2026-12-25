/**
 * FrameMotion's own finish of the Lemo styles (MIT, FrameMotion). It is applied to the build copy; upstream's files
 * under core/ and styles/ stay as their author wrote them.
 *   1. End cards: the author's demo signature gives way to the client's (`signature`, `line`), and the demo's
 *      voice, sample and font credits go, because the build has no sound of theirs.
 *   2. Polish letters for the six styles whose faces lack them (fonts/ and polish-strokes.js).
 *   3. `look`: a fuller picture for the two styles that were mostly empty frame (Glass Product, Low-poly Island).
 * Every replacement must be found in the file, so a changed upstream stops the build and is not passed over.
 */
import fs from 'node:fs';
import path from 'node:path';

const HERE = import.meta.dirname;
export const POLISH = /[ąćęłńśźżĄĆĘŁŃŚŹŻ]/u;
const EXT = 'U+0100-02BA,U+1E00-1E9F';

// A face must have the same weight range as the style's own rule, or the browser treats it as another weight.
// style: [family, weight, style, file, whole face?]. A whole face replaces the family (Shippori has no Polish letters
// at all, and one borrowed letter inside a word would show), the others only add the letters that are missing.
const FACES = {
  backrooms: [['IBM Plex Sans', 400, 'normal', 'ibm-plex-sans-latin-ext-400-normal'], ['IBM Plex Sans', 600, 'normal', 'ibm-plex-sans-latin-ext-600-normal'],
    ['IBM Plex Sans', 700, 'normal', 'ibm-plex-sans-latin-ext-700-normal'], ['IBM Plex Sans Condensed', 600, 'normal', 'ibm-plex-sans-condensed-latin-ext-600-normal'],
    ['IBM Plex Sans Condensed', 700, 'normal', 'ibm-plex-sans-condensed-latin-ext-700-normal'], ['IBM Plex Mono', 500, 'normal', 'ibm-plex-mono-latin-ext-500-normal'],
    ['IBM Plex Mono', 600, 'normal', 'ibm-plex-mono-latin-ext-600-normal']],
  'glass-product': [['Inter Tight', '100 900', 'normal', 'inter-tight-latin-ext-wght-normal']],
  impasto: [['Cormorant Garamond', '300 700', 'italic', 'cormorant-garamond-latin-ext-wght-italic'],
    ['Cormorant SC', 500, 'normal', 'cormorant-sc-latin-ext-500-normal']],
  'lowpoly-island': [['Josefin Sans', 300, 'normal', 'josefin-sans-latin-ext-300-normal'], ['Josefin Sans', 600, 'normal', 'josefin-sans-latin-ext-600-normal'],
    ['Josefin Sans', 700, 'normal', 'josefin-sans-latin-ext-700-normal'], ['Quicksand', 500, 'normal', 'quicksand-latin-ext-500-normal'],
    ['Quicksand', 600, 'normal', 'quicksand-latin-ext-600-normal'], ['Quicksand', 700, 'normal', 'quicksand-latin-ext-700-normal']],
  ukiyoe: [['Shippori', 500, 'normal', 'eb-garamond-latin-500-normal', true], ['Shippori', 700, 'normal', 'eb-garamond-latin-700-normal', true],
    ['Shippori', 500, 'normal', 'eb-garamond-latin-ext-500-normal'], ['Shippori', 700, 'normal', 'eb-garamond-latin-ext-700-normal']],
  whiteboard: [['AD', 'normal', 'normal', 'architects-daughter-latin-ext-400-normal']],
};

// The demos' credits for their own voice, samples and fonts. [file, text, new text]
const CREDITS = {
  'art-deco': [['shots_misc.js', `['Original score & sound: Lemo-Opuscar · Voices: Kokoro (bm_fable, am_puck)',
    'Piano: “Salamander Grand Piano V3” by Alexander Holm, CC BY 3.0',
    'Samples (CC0): Versilian Studios VSCO 2 CE & VCSL, Karoryfer Samples',
    'Fonts (OFL): Limelight · Poiret One · Josefin Sans · Italiana'].forEach(`, '[].forEach(']],
  engraving: [['film.js', '(E.credits || []).forEach(', '[].forEach(']],
  'hologram-hud': [['film.js', '(C.credits || []).forEach(', '[].forEach(']],
  impasto: [['film.js', /<div style="font-size:21px[^]*?<\/div>/, '']],
  'iso-infographic': [['film.js', 'Voice Kokoro (Apache-2.0)  ·  Font Jost (OFL)', ''], ['film.js', 'Samples FreePats · VCSL · Karoryfer (CC0)  ·  score & sound original', '']],
  'lowpoly-island': [['main.js', 'CREDITS.forEach(', '[].forEach(']],
  'midcentury-toon': [['film.js', "F.credits || ''", "''"]],
  'rubber-hose': [['scenes.js', 'cr.forEach((s, i) =>', '[].forEach((s, i) =>']],
  'spy-titles': [['film.js', 'a LemoLab picture  ·  music by the sampler  ·  cut from paper', ''], ['film.js', 'Drums: “MuldjordKit” by Lars Muldjord, CC BY 4.0', '']],
  'swiss-motion': [['film.js', "['Typeface Archivo', 'Score A dorian · 120 bpm', 'Voice Kokoro af_sarah', 'Drums MuldjordKit', 'Lars Muldjord · CC BY 4.0']", "['Typeface Archivo', 'Grid 7 × 16']"]],
  'urban-sketch': [['film.js', /music & sound: original[^']*/, '']],
  whiteboard: [['film.js', 'voice: Kokoro (bm_george)  ·  lettering: EMS Tech (OFL)', ''], ['film.js', 'samples: VSCO 2 CE, VCSL, FreePats (CC0)', '']],
};

// The fuller picture. [file, text, new text]
const LOOKS = {
  'glass-product': [
    // the backdrop: a cool studio glow with a violet edge, painted large enough not to band
    ['studio.js', "bgc.width = 512; bgc.height = 288;", "bgc.width = 1920; bgc.height = 1080;"],
    ['studio.js', /\{ const g = bgc\.getContext\('2d'\), gr = [^\n]*\n/, `{ const g = bgc.getContext('2d'); g.fillStyle = '#030509'; g.fillRect(0, 0, 1920, 1080);
    const glow = (x, y, r, c0, c1) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c0); gr.addColorStop(.28, c0.replace(/[0-9.]+[)]$/, (v) => parseFloat(v) * .72 + ')')); gr.addColorStop(.58, c1); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 1920, 1080); };
    g.globalCompositeOperation = 'lighter';
    glow(900, 560, 1050, 'rgba(66,104,138,.95)', 'rgba(20,38,60,.6)'); glow(1560, 330, 760, 'rgba(82,62,140,.46)', 'rgba(34,24,66,.34)'); glow(300, 420, 640, 'rgba(26,96,112,.4)', 'rgba(8,36,46,.28)');
    const im = g.getImageData(0, 0, 1920, 1080), d = im.data; let a = 7;   // one level of fixed noise, so the gradient has no steps
    for (let i = 0; i < d.length; i += 4) { a = Math.imul(a ^ a >>> 13, 1274126177) + 12345 | 0; const n = ((a >>> 16) & 255) / 255 * 3 - 1.5; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(im, 0, 0); }
`],
    ['main.js', 'scene.backgroundIntensity = bg;', 'bg = Math.max(bg * 1.25, .85 * ss(seg(t, .3, 3))); scene.backgroundIntensity = bg;'],
    ['main.js', 'left: .07 * amb, right: .07 * amb, top: .03 * amb, front: 0, back: .12 * amb', 'left: .55 * amb, right: .55 * amb, top: .5 * amb, front: .5 * amb, back: .9 * amb'],
    // closer cameras: the product fills the frame in the case shots
    ['main.js', 'el = .42, d = 200;', 'el = .42, d = lerp(200, 194, eio(u));'],
    ['main.js', 'd = lerp(228, 244, w) + 26 * we;', 'd = lerp(206, 212, w) + 52 * we;'],
  ],
  'lowpoly-island': [
    ['main.js', "import { buildWorld } from './world.js';", "import { buildWorld } from './world.js';\nimport { makeSkyLife, SEA_LIFE } from './fm-sky.js';"],
    ['main.js', 'const world = buildWorld(scene);', 'const world = buildWorld(scene);\nconst skyLife = makeSkyLife(scene);'],
    ['main.js', '  post.composer.render();\n  hud(t);', '  skyLife(t, { night, az: CAM.az });\n  sea.U.uGlint.value = lerp(.5, .9, night);\n  post.composer.render();\n  hud(t);'],
    ['sea.js', "uBeam: { value:", "uGlint: { value: 1 }, uBeam: { value:"],
    ['sea.js', 'uniform vec3 uDeep, uShal, uFoam, uBeamCol;', 'uniform float uGlint; uniform vec3 uDeep, uShal, uFoam, uBeamCol;'],
    ['sea.js', '          diffuseColor.rgb = wc;`', '          FM_SEA_LIFE\n          diffuseColor.rgb = wc;`'],
    // the last picture keeps its island: the camera stops while the harbour is still in the frame, and the card is lighter
    ['main.js', 'Math.pow(420 / 19, zz)', 'Math.pow(74 / 19, zz)'],
    ['main.js', 'tg = [0, lerp(1.2, 0, z), 0];', 'tg = [0, lerp(1.2, 0, z) + 26 * ss(seg(t, T.end - .5, T.end + 1.3)), 0];'],   // it sinks under the title
    ['main.js', 'rgba(8,12,34,${.55 * a})', 'rgba(8,12,34,${.3 * a})'],
  ],
};

const escape = (s) => String(s).replace(/[\\'"`$&<>\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

/** The end-card signature in one file: the author's name becomes `signature`, the second line becomes `line`. */
export function sign(text, {signature = '', line = ''} = {}) {
  const GONE = '\ue000';
  // A card with one place for both takes both; a card with a place for each takes each in its own.
  const named = /Lemo-Opuscar/i.test(text.replace(/^\s*(\/\/|\*|\/\*).*$/gm, ''));
  const second = named ? line : [signature, line].filter(Boolean).join(' · ');
  const sep = String.raw`\s*(?:&nbsp;)?(?:·|\\u00b7|—|\\u2014|-)(?:&nbsp;)?\s*`;
  return text
    .replace(/LemoLab\s+(?:×|\\u00d7)\s+Claude Opus 5\.5/gi, (m) => second ? escape(m === m.toUpperCase() ? second.toLocaleUpperCase() : second) : GONE)
    .replace(/(['"`>·—\s])(?:an? )?(Lemo-Opuscar)(?: (?:film|demo|style))?(?=['"`<\s])/gi, (m, before, name) => before +
      (signature ? escape(name === 'LEMO-OPUSCAR' ? signature.toLocaleUpperCase() : signature) : GONE))
    .replace(new RegExp(`${sep}${GONE}`, 'g'), '').replace(new RegExp(`${GONE}${sep}`, 'g'), '').replaceAll(GONE, '');
}

// A sentence longer than Art Deco's caption card ran out over both ends of its gold frame: the letters shrink to fit.
const FITS = {
  'swiss-motion': [['film.js', "big = L.id === 'l5b' ? L.text", "big = i < 0 || L.id === 'l5b' ? L.text"]],
  whiteboard: [
    ['film.js', "s.toLowerCase().replace(/[^a-z0-9]/g, '')", String.raw`s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')`],
    ['film.js', 'let n = 0; for (const x of words[id]) if (norm(x[0]).startsWith(norm(w)) && n++ === k)',
      `const key = norm(w);
    if (!key) throw new Error('empty word in ' + id);
    const exact = words[id].filter(x => norm(x[0]) === key);
    const x = exact.length ? exact[k] : words[id].filter(x => norm(x[0]).startsWith(key))[k];
    if (x)`],
  ],
  'art-deco': [['engine/type.js', '  const tw = measure(g, text, size, FONTS.sans, 1, 600), icon', `  const need = measure(g, text, size, FONTS.sans, 1, 600) + size * (speaker ? 3.5 : 2.2);
  if (need > maxW) size *= .985 * maxW / need;
  const tw = measure(g, text, size, FONTS.sans, 1, 600), icon`]],
};

/**
 * Finish the build copy of one style. `words` is every text the user brought in; `strict` is false when the user's
 * own replacements may already have changed a line this file looks for. Returns {css, wait}: rules for the page head.
 */
export function finish(demo, style, {signature = '', line = '', look = 'full', words = '', ownFilm = false, strict = true} = {}) {
  const edit = (list, must) => {
    for (const [name, from, to] of list ?? []) {
      if (ownFilm && name === 'film.js') continue;
      const file = path.join(demo, name), text = fs.readFileSync(file, 'utf8');
      const found = from instanceof RegExp ? from.test(text) : text.includes(from);
      if (!found) { if (must) throw new Error(`Lemo ${style}: "${String(from).slice(0, 60)}" is not in ${name}; the finish no longer fits this file`); continue; }
      fs.writeFileSync(file, text.replace(from, () => to));
    }
  };
  edit(CREDITS[style], strict);
  edit(FITS[style], true);
  if (style === 'spy-titles' && !ownFilm) {
    // "A <name> picture" opens the film word by word, the name in capitals about seven letters wide
    const name = (signature || 'motion').toLocaleUpperCase();
    edit([['film.js', "['LEMOLAB', 230, -1, 560]", `['${escape(name)}', ${Math.round(230 * Math.min(1, 9 / [...name].length))}, -1, 560]`]], strict);
  }
  if (look === 'full' && LOOKS[style]) {
    edit(LOOKS[style], true);
    if (style === 'lowpoly-island') {
      fs.copyFileSync(path.join(HERE, 'fm-sky.js'), path.join(demo, 'fm-sky.js'));
      const life = fs.readFileSync(path.join(HERE, 'fm-sky.js'), 'utf8').match(/SEA_LIFE = `([^`]*)`/)[1];
      edit([['sea.js', 'FM_SEA_LIFE', life]], true);
    }
  }
  if (!POLISH.test(`${words}${signature}${line}`) || !FACES[style]) return {css: '', wait: ''};
  const fonts = path.join(demo, 'fonts');
  const css = FACES[style].map(([family, weight, slant, file, whole]) => {
    fs.copyFileSync(path.join(HERE, 'fonts', `${file}.woff2`), path.join(fonts, `fm-${file}.woff2`));
    return `@font-face{font-family:'${family}';font-weight:${weight};font-style:${slant};font-display:block;src:url(fonts/fm-${file}.woff2) format('woff2');unicode-range:${whole ? 'U+0000-00FF,U+2000-206F' : EXT}}`;
  }).join('\n');
  if (style === 'whiteboard') {
    fs.copyFileSync(path.join(HERE, 'polish-strokes.js'), path.join(demo, 'engine/polish-strokes.js'));
    const file = path.join(demo, 'engine/wb.js');
    edit([['engine/wb.js', 'FONTS[name] = (await (await fetch(url)).json()).glyphs;', 'FONTS[name] = addPolish((await (await fetch(url)).json()).glyphs);']], true);
    fs.writeFileSync(file, `import {addPolish} from './polish-strokes.js';\n${fs.readFileSync(file, 'utf8')}`);
  }
  const loads = [...new Set(FACES[style].map(([family, weight, slant]) => `${slant} ${String(weight).split(' ')[0]} 40px "${family}"`))];
  // the page's own module draws as soon as it runs, so it waits for these faces first
  const main = path.join(demo, 'main.js');
  const wait = `await Promise.all(${JSON.stringify(loads)}.map((f) => document.fonts.load(f, 'Aąćęłńśźż')));\n`;
  fs.writeFileSync(main, fs.readFileSync(main, 'utf8').replace(/((?:^|\n)(?:import[^\n]*\n|\/\/[^\n]*\n|\/\*[^]*?\*\/\n|\s*\n)+|^)/, (m) => `${m}${wait}`));
  return {css, wait};
}
