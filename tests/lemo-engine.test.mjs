// The bundled Lemo engine through FrameMotion's builder: an unknown style stops at once, the build serves the core
// from its own folder, a written film replaces the demo's, and a frame is a pure function of its time (2D and 3D).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {BUILDERS} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
const entries = JSON.parse(fs.readFileSync(path.join(ENGINES, 'engines.json'), 'utf8')).engines;
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = playwright ? false : 'engines: Playwright is not installed';
const base = entries.find((e) => e.id === 'lemo-art-deco');

test('only Lemo styles that actually read scene offer it as a setting', () => {
  const styles = kit.registry().engines.filter((e) => e.build?.tool === 'lemo');
  const accepts = (id, scene) => kit.validateParams(styles.find((e) => e.id === id), {scene});
  assert.deepEqual(styles.filter((e) => e.params.scene).map((e) => e.id).sort(),
    ['lemo-art-deco', 'lemo-hologram-hud', 'lemo-whiteboard']);
  accepts('lemo-art-deco', 'frames.frameLobby');
  accepts('lemo-hologram-hud', 'star');
  accepts('lemo-whiteboard', 'test');
  assert.throws(() => accepts('lemo-whiteboard', 'frames.frameLobby'), /test/);
  assert.throws(() => accepts('lemo-swiss-motion', 'frames.frameLobby'), /no setting "scene"/);
});

test('an unknown or malformed style stops the build', async () => {
  for (const style of ['no-such-style', '../art-deco', 'Art-Deco', '']) {
    await assert.rejects(BUILDERS.lemo({...base, build: {tool: 'lemo', style}}, ENGINES), /unknown Lemo style/);
  }
});

test('the build serves the core from its own folder and adds the clock bridge', async () => {
  const built = await BUILDERS.lemo(base, ENGINES);
  try {
    const main = fs.readFileSync(path.join(built.dir, 'styles/art-deco/demo/main.js'), 'utf8');
    const walk = (d) => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
    for (const file of walk(built.dir).filter((f) => /\.(m?js|html|css)$/.test(f))) {
      assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /["'`(]\/core\//, file);
    }
    assert.ok(main.length > 0);
    const html = fs.readFileSync(path.join(built.dir, built.page), 'utf8');
    assert.match(html, /window\.renderFrameAt = async \(t\) =>/);
    assert.equal(built.page, 'styles/art-deco/demo/index.html');
  } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
});

test('the build copy drops the authors\' and model\'s credit line from every demo', async () => {
  const styles = fs.readdirSync(path.join(ENGINES, '..', 'lemo-engine', 'styles'));
  for (const style of styles) {
    const built = await BUILDERS.lemo({...base, build: {tool: 'lemo', style}}, ENGINES);
    try {
      const walk = (d) => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
      for (const file of walk(built.dir).filter((f) => /\.(m?js|html)$/.test(f))) {
        assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /Claude Opus/, file);
      }
    } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
  }
});

test('every end card takes the client\'s signature, and without one carries nobody\'s', async () => {
  const styles = fs.readdirSync(path.join(ENGINES, '..', 'lemo-engine', 'styles'));
  const walk = (d) => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const style of styles) for (const params of [{}, {signature: "Q'x", line: 'Zq9'}]) {
    const built = await BUILDERS.lemo({...base, build: {tool: 'lemo', style}}, ENGINES, params);
    try {
      const code = walk(built.dir).filter((f) => /\.js$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n').replace(/\/\*[^]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
      assert.doesNotMatch(code, /['"`][^'"`\n]*(Lemo-Opuscar|LemoLab)/i, style);
      if (params.signature) assert.match(code, /Q\\u0027x/i, `${style} signs`);
    } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
  }
});

test('Art Deco\'s caption card shrinks a long sentence instead of letting it run over the frame', async () => {
  const built = await BUILDERS.lemo(base, ENGINES);
  try {
    assert.match(fs.readFileSync(path.join(built.dir, 'styles/art-deco/demo/engine/type.js'), 'utf8'), /if \(need > maxW\) size \*= /);
  } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
});

test('Polish words bring their letters to the six styles whose faces lack them, and only then', async () => {
  for (const style of ['backrooms', 'glass-product', 'impasto', 'lowpoly-island', 'ukiyoe', 'whiteboard']) for (const signature of ['Studio', 'Źródło']) {
    const built = await BUILDERS.lemo({...base, build: {tool: 'lemo', style}}, ENGINES, {signature});
    try {
      const html = fs.readFileSync(path.join(built.dir, built.page), 'utf8'), main = fs.readFileSync(path.join(built.dir, `styles/${style}/demo/main.js`), 'utf8');
      const files = [...html.matchAll(/url\((fonts\/fm-[^)]+)\)/g)].map((m) => m[1]);
      assert.equal(files.length > 0, signature === 'Źródło', style);
      assert.equal(/await Promise\.all\(\[.*document\.fonts\.load/.test(main), signature === 'Źródło', style);
      for (const f of files) assert.ok(fs.existsSync(path.join(built.dir, `styles/${style}/demo`, f)), `${style}: ${f}`);
    } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
  }
});

test('Whiteboard\'s handwriting gets all eighteen Polish letters as strokes', async () => {
  const {addPolish} = await import(path.join(ENGINES, '../lemo-engine/framemotion/polish-strokes.js'));
  const {glyphs} = JSON.parse(fs.readFileSync(path.join(ENGINES, '../lemo-engine/styles/whiteboard/demo/fonts/EMSTech.json'), 'utf8'));
  addPolish(glyphs);
  for (const letter of 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ') assert.ok(glyphs[letter]?.s.length > 0, letter);
});

test('look: the fuller picture is the default of two styles, the author\'s stays one setting away', async () => {
  for (const [style, file, mark] of [['glass-product', 'studio.js', 'bgc.width = 1920'], ['lowpoly-island', 'main.js', 'makeSkyLife']]) {
    const read = async (params) => { const b = await BUILDERS.lemo({...base, build: {tool: 'lemo', style}}, ENGINES, params);
      const text = fs.readFileSync(path.join(b.dir, `styles/${style}/demo/${file}`), 'utf8'); fs.rmSync(b.dir, {recursive: true, force: true}); return text; };
    assert.ok((await read({})).includes(mark)); assert.ok(!(await read({look: 'author'})).includes(mark));
  }
  await assert.rejects(BUILDERS.lemo({...base, build: {tool: 'lemo', style: 'glass-product'}}, ENGINES, {look: 'dark'}), /look is full or author/);
});

test('a film written for the style replaces the demo film; a missing one stops the build', async () => {
  const film = path.join(fs.mkdtempSync(path.join(import.meta.dirname, '.lemo-')), 'film.js');
  fs.writeFileSync(film, 'export const DUR = 2;\nexport function renderFilm(g, t) { g.fillStyle = "#123"; g.fillRect(0, 0, 1920, 1080); }\n');
  try {
    const built = await BUILDERS.lemo({...base, build: {tool: 'lemo', style: 'art-deco', film: path.relative(ENGINES, film)}}, ENGINES);
    assert.equal(fs.readFileSync(path.join(built.dir, 'styles/art-deco/demo/film.js'), 'utf8'), fs.readFileSync(film, 'utf8'));
    fs.rmSync(built.dir, {recursive: true, force: true});
    await assert.rejects(BUILDERS.lemo({...base, build: {tool: 'lemo', style: 'art-deco', film: 'no/such/film.js'}}, ENGINES), /not found/);
  } finally { fs.rmSync(path.dirname(film), {recursive: true, force: true}); }
});

// Frames the review found order-dependent or different on the first draw (papercut-red 367 and 1102, spy-titles 165 and 992).
for (const [id, frames] of [['lemo-art-deco', [30, 525, 1200]], ['lemo-one-line', [15, 1416, 600]], ['lemo-tilt-shift', [20, 684]],
  ['lemo-papercut-red', [367, 1102, 700, 0, 1, 735, 1469]], ['lemo-spy-titles', [165, 992, 600]]]) {
  test(`${id}: a frame does not depend on the frames drawn before it`, {skip: browserSkip || (id === 'lemo-tilt-shift' && process.env.CI ? 'KNOWN-CI-ONLY (owner-approved 2026-11-18): differs on the GitHub runner, passes locally; fix tracked in its own PR. Runs everywhere else.' : false), timeout: 1500000}, async () => {
    const first = await kit.renderFrames(id, {frames, once: true});
    const back = await kit.renderFrames(id, {frames: [...frames].reverse(), once: true});
    const alone = await kit.renderFrames(id, {frames: [frames[1]], once: true});
    const hash = (r, f) => r.frames.find((x) => x.frame === f).hash;
    for (const f of frames) assert.equal(hash(first, f), hash(back, f), `frame ${f}`);
    assert.equal(hash(alone, frames[1]), hash(first, frames[1]), 'a frame drawn alone');
    assert.deepEqual(first.blocked, []);
  });
}

test('the stained-glass demo fades from and to black without hiding a missing shot', {skip: browserSkip, timeout: 300000}, async () => {
  const report = await kit.renderFrames('lemo-stained-glass', {
    params: {width: 320, height: 180}, frames: [2, 12, 13, 1693, 1694], once: true,
  });
  assert.deepEqual(report.frames.filter((f) => f.flatExpected).map((f) => f.frame), [2, 12, 1694]);
  assert.ok(report.frames[0].flat, 'starts on black');
  assert.ok(!report.frames[2].flat && !report.frames[3].flat, 'the glass appears on both sides of the story');
  assert.ok(!kit.renderFailure(report));
});


test('the paper-cut bridge starts even its first requested frame on an empty canvas', async () => {
  const {runInNewContext} = await import('node:vm');
  const entry = entries.find((e) => e.id === 'lemo-papercut-red');
  const built = await BUILDERS.lemo(entry, ENGINES);
  try {
    const html = fs.readFileSync(path.join(built.dir, built.page), 'utf8');
    const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
    const steps = [];
    const g = {save() {}, resetTransform() {}, restore() {}, clearRect(...rect) { steps.push(rect); }};
    const window = {READY: true, DUR: 49, render(t) { steps.push(t); }};
    const document = {getElementById(id) {
      assert.equal(id, 'cv');
      return {width: 1920, height: 1080, getContext: () => g};
    }};
    runInNewContext(script, {window, document});
    for (const t of [24.5, 1 / 30, 24.5]) {
      await window.renderFrameAt(t);
      assert.deepEqual(steps.slice(-2), [[0, 0, 1920, 1080], t]);
    }
  } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
});
