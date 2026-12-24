// The papercraft engine through FrameMotion's builder: an unknown film stops the build, every import map in the built
// copy points at the pinned three.js and the bundled kit (never a CDN), the film takes the user's words, and a frame is
// a function of its time in any order (the film's life resets round a fixed point, not the last frame's camera).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {BUILDERS} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
const entry = JSON.parse(fs.readFileSync(path.join(ENGINES, 'engines.json'), 'utf8')).engines.find((e) => e.id === 'papercraft');
const modules = fs.existsSync(path.join(ENGINES, 'node_modules', 'three', 'package.json'));
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = !modules ? 'engines: npm ci in assets/engines first' : playwright ? false : 'engines: Playwright is not installed';

test('the build stops on an unknown film and points every import map at the bundled kit', async () => {
  await assert.rejects(BUILDERS.papercraft({...entry, build: {tool: 'papercraft', film: 'no-such'}}, ENGINES), /no papercraft film/);
  await assert.rejects(BUILDERS.papercraft(entry, ENGINES, {folder: '/no/such/folder'}), /no papercraft film/);
  const built = await BUILDERS.papercraft(entry, ENGINES, {width: 1080, height: 1920});
  try {
    assert.equal(built.query.size, '1080x1920');
    const html = fs.readFileSync(path.join(built.dir, built.page), 'utf8');
    assert.match(html, /window\.renderFrame = \(t\) => \{ P\.restart\(\); P\.step\(t, 60\); \}/);
    const pages = [];
    const walk = (d) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) pages.push(p); } };
    walk(built.dir);
    assert.ok(pages.length >= 4, 'the film and the kit templates');
    for (const p of pages) {
      const text = fs.readFileSync(p, 'utf8');
      for (const [, json] of text.matchAll(/<script type="importmap">([\s\S]*?)<\/script>/g)) {
        const {imports} = JSON.parse(json);
        assert.equal(imports.three, '/node_modules/three/build/three.module.js', p);
        assert.equal(imports['papercraft/'], '/_build/papercraft/', p);
        assert.doesNotMatch(json, /cdn\.jsdelivr|https?:/, p);
      }
    }
    assert.ok(fs.existsSync(path.join(built.dir, 'papercraft/lib/paperkit-3d.js')));
    assert.ok(fs.existsSync(path.join(built.dir, 'fonts/fraunces/Fraunces-Black.ttf')));
  } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
});

test('papercraft harbour: a frame does not depend on the frames drawn before it', {skip: browserSkip, timeout: 900000}, async () => {
  const seen = new Map();
  for (const frames of [[210, 90, 150], [90, 150, 210], [150]]) {
    const r = await kit.renderFrames('papercraft', {frames, params: {width: 480, height: 270, time: 'night'}});
    assert.deepEqual(r.blocked, []);
    for (const f of r.frames) {
      assert.equal(f.deterministic, true, `frame ${f.frame} drawn twice`);
      assert.ok(!f.flat, `frame ${f.frame} is flat`);
      if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame), `frame ${f.frame} after ${frames.join(', ')}`);
      else seen.set(f.frame, f.hash);
    }
  }
});

test('papercraft harbour: the title card takes the user\'s words', {skip: browserSkip, timeout: 900000}, async () => {
  const own = await kit.renderFrames('papercraft', {frames: [299], params: {width: 480, height: 270}, once: true});
  const words = await kit.renderFrames('papercraft', {frames: [299], params: {width: 480, height: 270, title: 'Zażółć gęślą', subtitle: 'jaźń'}, once: true});
  assert.notEqual(words.frames[0].hash, own.frames[0].hash);
  const night = await kit.renderFrames('papercraft', {frames: [299], params: {width: 480, height: 270, time: 'night'}, once: true});
  assert.notEqual(night.frames[0].hash, own.frames[0].hash);
  assert.equal(own.engine.duration ?? 10, 10);
});
