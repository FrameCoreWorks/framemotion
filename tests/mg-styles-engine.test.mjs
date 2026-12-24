// The bundled MG styles engine through FrameMotion's builder: an unknown film stops the build, the built page
// points every upstream path at the build folder, and a frame is a function of its time in any order.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {BUILDERS} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
const entries = JSON.parse(fs.readFileSync(path.join(ENGINES, 'engines.json'), 'utf8')).engines;
const modules = ['three', 'simplex-noise', 'opentype.js'].every((m) => fs.existsSync(path.join(ENGINES, 'node_modules', m, 'package.json')));
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = !modules ? 'engines: npm ci in assets/engines first' : playwright ? false : 'engines: Playwright is not installed';
const synthwave = entries.find((e) => e.id === 'mg-synthwave');

test('the build stops on an unknown film and rewrites upstream paths into the build folder', async () => {
  await assert.rejects(BUILDERS.mgstyles({...synthwave, build: {tool: 'mgstyles', film: 'no-such'}}, ENGINES), /no mg-styles film/);
  await assert.rejects(BUILDERS.mgstyles({...synthwave, build: {tool: 'mgstyles'}}, ENGINES), /no mg-styles film/);
  const built = await BUILDERS.mgstyles(synthwave, ENGINES);
  try {
    const html = fs.readFileSync(path.join(built.dir, built.page), 'utf8');
    assert.doesNotMatch(html, /["'`(]\/(demos|assets)\//);
    assert.match(html, /\/_build\/assets\/fonts\/fonts\.css/);
    assert.match(html, /window\.renderFrame = \(t\) => window\.renderAt\(t\)/);
    assert.ok(fs.existsSync(path.join(built.dir, 'demos/10-synthwave/assets/fonts/MrDafoe-Regular.ttf')));
    assert.ok(!fs.existsSync(path.join(built.dir, 'demos/07-liquid')), 'only the chosen film is copied');
    const css = fs.readFileSync(path.join(built.dir, 'assets/fonts/fonts.css'), 'utf8');
    for (const family of ['Michroma', 'Archivo', 'HarmonyOS Sans SC', 'Douyin Sans', 'VT323']) assert.match(css, new RegExp(`'${family}'`));
  } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
});

test('mg-cel-boil: a frame does not depend on the frames drawn before it', {skip: browserSkip, timeout: 900000}, async () => {
  const seen = new Map();
  for (const frames of [[200, 30, 120], [120, 200, 30], [120]]) {
    const r = await kit.renderFrames('mg-cel-boil', {frames, once: true});
    assert.deepEqual(r.blocked, []);
    for (const f of r.frames) {
      assert.ok(!f.flat, `frame ${f.frame} is flat`);
      if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame), `frame ${f.frame} after ${frames.join(', ')}`);
      else seen.set(f.frame, f.hash);
    }
  }
});

// mg-synthwave and mg-aurora-glass had frames that depended on the frames drawn before them; the builder's
// MG_FIXES remove both causes (2026-11-20), so they get the ordinary any-order test.
for (const [id, orders] of [['mg-synthwave', [[40, 150], [140, 150], [280, 40, 150], [150]]], ['mg-aurora-glass', [[60, 120], [240, 120], [120]]],
  ['mg-morph', [[200, 90], [90]]], ['mg-line-art', [[200, 90], [90]]], ['mg-pixel', [[200, 90], [90]]], ['mg-flat-vector', [[200, 90], [90]]]]) {
  test(`${id}: a frame does not depend on the frames drawn before it`, {skip: browserSkip, timeout: 900000}, async () => {
    const seen = new Map();
    for (const frames of orders) {
      const r = await kit.renderFrames(id, {frames, once: true});
      assert.deepEqual(r.blocked, []);
      for (const f of r.frames) {
        assert.ok(!f.flat, `frame ${f.frame} is flat`);
        if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame), `frame ${f.frame} after ${frames.join(', ')}`);
        else seen.set(f.frame, f.hash);
      }
    }
  });
}

test('mg-morph and mg-cel-boil bring their own parts, and no Chinese line is left in the default words', async () => {
  const morph = entries.find((e) => e.id === 'mg-morph'), sources = [];
  for (const params of [{}, {finish: 'flat'}]) {
    const built = await BUILDERS.mgstyles(morph, ENGINES, params);
    try { sources.push(fs.readFileSync(path.join(built.dir, 'demos/08-morph/index.html'), 'utf8')); } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
  }
  assert.match(sources[0], /framemotion-scenes\.js/);
  assert.doesNotMatch(sources[1], /framemotion-scenes\.js/);
  for (const id of ['mg-morph', 'mg-cel-boil', 'mg-hud', 'mg-flat-vector', 'mg-pixel', 'mg-bauhaus']) {
    const entry = entries.find((e) => e.id === id);
    for (const word of [...entry.words ?? [], ...Object.values(entry.build.replace ?? {})]) assert.doesNotMatch(word, /\p{Script=Han}/u, `${id}: ${word}`);
  }
});

test('mg-synthwave: replace swaps a sample text, and an unknown one stops the build', async () => {
  const synth = entries.find((e) => e.id === 'mg-synthwave');
  const built = await BUILDERS.mgstyles(synth, ENGINES, {replace: {'NEON DRIVE': 'ZAŻÓŁĆ'}});
  try {
    const html = fs.readFileSync(path.join(built.dir, 'demos/10-synthwave/index.html'), 'utf8');
    assert.match(html, /'ZAŻÓŁĆ'/);
    assert.doesNotMatch(html, /'NEON DRIVE'/);
    assert.match(html, /renderer\.clear\(\); renderer\.render\(new THREE\.Scene\(\), ocam\);/);
  } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
  await assert.rejects(BUILDERS.mgstyles(synth, ENGINES, {replace: {'NO SUCH TEXT': 'x'}}), /no sample text or colour "NO SUCH TEXT"/);
});

test('mg films take names of other lengths, and the isometric city has a night', async () => {
  for (const [id, params] of [['mg-liquid', {replace: {drop: 'kawiarnia'}}], ['mg-aurora-glass', {replace: {Aurora: 'Źródło'}}], ['mg-isometric', {time: 'night', replace: {ISOPOLIS: 'ŻÓŁTA ŁÓDŹ'}}]]) {
    const built = await BUILDERS.mgstyles(entries.find((e) => e.id === id), ENGINES, params), word = Object.values(params.replace)[0];
    let found = false;
    const walk = (d) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(html|js)$/.test(e.name) && fs.readFileSync(p, 'utf8').includes(word)) found = true; } };
    try { walk(path.join(built.dir, 'demos')); assert.ok(found, `${id}: ${word}`); } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
  }
});

test('every default replacement in the registry still matches its film', async () => {
  for (const e of entries.filter((x) => x.build?.tool === 'mgstyles' && x.build.replace)) {
    const built = await BUILDERS.mgstyles(e, ENGINES);
    fs.rmSync(built.dir, {recursive: true, force: true});
  }
});

test('an engine renders its ways with the setting "way"', () => {
  const all = JSON.parse(fs.readFileSync(path.join(path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines'), 'engines.json'), 'utf8')).engines;
  const {entry, params} = kit.resolveWay(all, 'launch-pixel', {way: 'mg-pixel', width: 540});
  assert.equal(entry.id, 'mg-pixel');
  assert.deepEqual(params, {width: 540});
  assert.equal(kit.resolveWay(all, 'launch-pixel', {way: 'default'}).entry.id, 'launch-pixel');
  assert.equal(kit.resolveWay(all, 'launch-pixel', {}).entry.id, 'launch-pixel');
  assert.throws(() => kit.resolveWay(all, 'launch-pixel', {way: 'mg-hud'}), /no way "mg-hud"/);
  for (const way of all.filter((e) => e.method_of)) assert.equal(kit.resolveWay(all, way.method_of, {way: way.id}).entry, way);
});
