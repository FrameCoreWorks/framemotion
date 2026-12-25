import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {soundHits} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {retime} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/adapters.mjs';
import {defineEngine} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/engine-kit.mjs';
import {INSERTS} from '../plugins/framemotion/skills/framemotion/assets/engines/meme-inserts/inserts.mjs';

const read = (name) => fs.readFileSync(new URL('../plugins/framemotion/skills/framemotion/assets/' + name, import.meta.url), 'utf8');

test('sprite adapter waits to publish its clock, or reports a stuck stack', () => {
  const code = read('sprite-stack-engine/framemotion/adapter.js');
  let callback, now = 0;
  const state = {}, ctx = {window: {STACK_SPEC: {}}, state, performance: {now: () => now},
    document: {body: {appendChild() {}}, createElement: () => ({style: {}, getContext() {}}), getElementById() {}},
    setTimeout: fn => { callback = fn; }};
  vm.runInNewContext(code, ctx);
  assert.equal(ctx.window.renderFrameAt, undefined);
  now = 30001;
  assert.throws(callback, /no volume/);
  state.vol = {};
  vm.runInNewContext(code, ctx);
  assert.equal(typeof ctx.window.renderFrameAt, 'function');
});

test('an absent or still changing shadow tree fails, a settled one passes', async () => {
  const html = read('engines/libraries/css-doodle/index.html');
  const code = html.slice(html.indexOf('let last = -1'), html.indexOf('// The doodle draws'));
  const run = (shadowRoot) => vm.runInNewContext('(async () => {' + code + '})()', {el: {shadowRoot}, frames: async () => {}});
  let n = 0;
  await assert.rejects(run(null), /settle/);
  await assert.rejects(run({getAnimations: () => ({length: ++n})}), /settle/);
  await run({getAnimations: () => [1]});
});

test('insert cues enter the report, move with speed and stay usable by footage.py', () => {
  const html = read('engines/meme-inserts/index.html');
  const code = html.slice(html.indexOf('seek(0);'), html.indexOf('window.__framemotion ='));
  const scene = (duration) => vm.runInNewContext(code + 'engine', {name: 'record-scratch',
    insert: INSERTS['record-scratch'], width: 270, height: 480, fps: 30, duration, defineEngine, seek() {}});
  assert.equal(scene(.4).events.length, 1);
  const events = retime(scene(2.6), {speed: 2}).events;
  assert.equal(events[0].sound, 'scratch');
  assert.equal(events[1].t, .45);
  assert.equal(soundHits(events), '--hit "0.45:click:record-scratch"');
});
