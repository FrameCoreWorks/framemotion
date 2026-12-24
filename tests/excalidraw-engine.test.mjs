// The Excalidraw way of the whiteboard engine: the builder refuses what is not a drawing, the way resolves from the
// whiteboard engine, a frame is a function of its time in any order, and the drawing's own words (Polish too) are drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {BUILDERS} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
const all = JSON.parse(fs.readFileSync(path.join(ENGINES, 'engines.json'), 'utf8')).engines;
const entry = all.find((e) => e.id === 'excalidraw-sketch');
const modules = ['roughjs', 'perfect-freehand'].every((m) => fs.existsSync(path.join(ENGINES, 'node_modules', m, 'package.json')));
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = !modules ? 'engines: npm ci in assets/engines first' : playwright ? false : 'engines: Playwright is not installed';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-excalidraw-test-'));
const write = (name, data) => { const p = path.join(tmp, name); fs.writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data)); return p; };

test('the build refuses a missing file, a file that is not JSON and one that is not a drawing', async () => {
  await assert.rejects(BUILDERS.excalidraw(entry, ENGINES, {file: path.join(tmp, 'none.excalidraw')}), /no Excalidraw file/);
  await assert.rejects(BUILDERS.excalidraw(entry, ENGINES, {file: write('a.excalidraw', 'not json')}), /is not JSON/);
  await assert.rejects(BUILDERS.excalidraw(entry, ENGINES, {file: write('b.excalidraw', {type: 'other', elements: []})}), /not an Excalidraw drawing/);
  await assert.rejects(BUILDERS.excalidraw(entry, ENGINES, {file: write('c.excalidraw', {type: 'excalidraw', elements: [{type: 'text', isDeleted: true}]})}), /is empty/);
  const built = await BUILDERS.excalidraw(entry, ENGINES);
  try {
    for (const f of ['index.html', 'sketch.mjs', 'scene.excalidraw', 'fonts/inter/Inter-Regular.ttf']) assert.ok(fs.existsSync(path.join(built.dir, f)), f);
    assert.equal(fs.readdirSync(path.join(built.dir, 'fonts/excalifont')).filter((f) => f.endsWith('.woff2')).length, 2);
  } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
});

test('the whiteboard engine draws this way with the setting "way"', () => {
  const {entry: way, params} = kit.resolveWay(all, 'lemo-whiteboard', {way: 'excalidraw-sketch', file: 'x.excalidraw'});
  assert.equal(way.id, 'excalidraw-sketch');
  assert.deepEqual(params, {file: 'x.excalidraw'});
});

test('excalidraw-sketch: a frame does not depend on the frames drawn before it', {skip: browserSkip, timeout: 600000}, async () => {
  const seen = new Map();
  for (const frames of [[300, 60, 150], [60, 150, 300], [150]]) {
    const r = await kit.renderFrames('excalidraw-sketch', {frames, params: {width: 640, height: 360}});
    assert.deepEqual(r.blocked, []);
    for (const f of r.frames) {
      assert.equal(f.deterministic, true, `frame ${f.frame} drawn twice`);
      if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame), `frame ${f.frame} after ${frames.join(', ')}`);
      else seen.set(f.frame, f.hash);
    }
  }
});

test('excalidraw-sketch: a user drawing with Polish text is written, and length sets the film', {skip: browserSkip, timeout: 600000}, async () => {
  const text = (id, s) => ({id, type: 'text', x: 0, y: 0, width: 400, height: 50, angle: 0, strokeColor: '#1e1e1e', backgroundColor: 'transparent',
    fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, seed: 7, isDeleted: false, text: s, fontSize: 40, fontFamily: 5,
    textAlign: 'left', verticalAlign: 'top', lineHeight: 1.25, containerId: null});
  const a = write('pl.excalidraw', {type: 'excalidraw', elements: [text('t', 'Zażółć gęślą jaźń')], appState: {viewBackgroundColor: '#ffffff'}});
  const b = write('en.excalidraw', {type: 'excalidraw', elements: [text('t', 'Zazolc gesla jazn')], appState: {viewBackgroundColor: '#ffffff'}});
  const pl = await kit.renderFrames('excalidraw-sketch', {frames: [0, 89], params: {width: 480, height: 270, file: a, length: 3, ground: 'plain'}, once: true});
  const en = await kit.renderFrames('excalidraw-sketch', {frames: [89], params: {width: 480, height: 270, file: b, length: 3, ground: 'plain'}, once: true});
  const board = await kit.renderFrames('excalidraw-sketch', {frames: [89], params: {width: 480, height: 270, file: a, length: 3}, once: true});
  assert.notEqual(board.frames[0].hash, pl.frames[1].hash, 'the board is paper under a lamp, not the flat colour');
  assert.equal(pl.frames.length, 2);
  assert.ok(pl.frames[0].flat, 'the lead is blank paper');
  assert.ok(!pl.frames[1].flat, 'the words are written');
  assert.notEqual(pl.frames[1].hash, en.frames[0].hash, 'the accented letters are drawn');
});

test('excalidraw-sketch: a wide drawing in a tall frame is followed, "whole" keeps it still, and both repeat', {skip: browserSkip, timeout: 600000}, async () => {
  const at = (params, frames = [120]) => kit.renderFrames('excalidraw-sketch', {frames, params: {width: 360, height: 640, ...params}});
  const [auto, close, whole] = [await at({}), await at({camera: 'close'}), await at({camera: 'whole'})];
  for (const r of [auto, close, whole]) assert.equal(r.frames[0].deterministic, true);
  assert.equal(auto.frames[0].hash, close.frames[0].hash, 'auto is the close camera here');
  assert.notEqual(auto.frames[0].hash, whole.frames[0].hash);
  const wide = await at({width: 640, height: 360}), still = await at({width: 640, height: 360, camera: 'whole'});
  assert.equal(wide.frames[0].hash, still.frames[0].hash, 'a drawing that fits its frame stays whole');
});

test.after(() => fs.rmSync(tmp, {recursive: true, force: true}));
