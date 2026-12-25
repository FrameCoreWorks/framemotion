import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {BeatGrid} from '../plugins/framemotion/skills/framemotion/assets/lyric-sync-engine/page/lyrics.mjs';
import {readVoice, resolveFilm} from '../plugins/framemotion/skills/framemotion/assets/bot-avatar-engine/framemotion/cues.mjs';
import {checkFilm} from '../plugins/framemotion/skills/framemotion/assets/anatomy-engine/framemotion/check.mjs';
import {wordStrokes} from '../plugins/framemotion/skills/framemotion/assets/mg-styles-engine/framemotion/spark-letters.js';

const read = (name) => fs.readFileSync(new URL('../plugins/framemotion/skills/framemotion/assets/' + name, import.meta.url), 'utf8');

test('beat intervals support a pickup and reject repeated and nonfinite times', () => {
  const grid = new BeatGrid({beats: [-.5, 0, .5]});
  assert.equal(grid.beatAt(0), 1);
  for (const beats of [[0, 0], [0, -1], [0, NaN], [1]]) assert.throws(() => new BeatGrid({beats}), /beats/);
  assert.throws(() => new BeatGrid({bpm: 100, downbeats: [0, 0]}), /downbeats/);
});

test('the switch cannot begin opening before the film', () => {
  const film = JSON.parse(read('anatomy-engine/framemotion/key-switch.json'));
  checkFilm(film);
  assert.throws(() => checkFilm({...film, apart: [-1, 2.7]}), /apart/);
});

test('a spark word needs visible strokes', () => {
  assert.throws(() => wordStrokes('   '), /visible/);
  assert.equal(wordStrokes('Łódź').places.length, 4);
});

test('teardown validates the actual dimensions and focus after applying defaults', () => {
  const code = read('cutaway-engine/framemotion/teardown.js');
  const normalize = vm.runInNewContext(code.slice(code.indexOf('const FINISHES'), code.indexOf('/** Beat times'))
    .replace('export function', 'function') + 'normalizeSpec');
  assert.throws(() => normalize({layers: [{inset: 4}, {}]}), /positive w/);
  assert.throws(() => normalize({layers: [{h: 0}, {}]}), /positive h/);
  const layers = [{name: 'glass'}, {name: 'glass'}];
  assert.throws(() => normalize({layers, focus: ['glass']}), /ambiguous/);
  assert.equal(normalize({layers}).levels, 2);
});

test('voice samples are numbers, and their index survives an error', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voice-'));
  t.after(() => fs.rmSync(dir, {force: true, recursive: true}));
  const load = (values) => {
    fs.writeFileSync(path.join(dir, 'e.json'), JSON.stringify({rate: 10, values}));
    return readVoice('e.json', dir);
  };
  assert.throws(() => load(['wrong', 1]), /sample 0/);
  assert.deepEqual(load([0, .5, 1.1]).values, [0, .5, 1]);
});

test('avatar checks the final length, including an override', () => {
  const film = resolveFilm({seconds: 1, cues: [{state: 'done', at: 3}]});
  const code = read('bot-avatar-engine/framemotion/player.js');
  const check = (seconds) => vm.runInNewContext(code.slice(code.indexOf('const SPEC ='), code.indexOf('const BLEND =')),
    {window: {BOT_SPEC: {film, seconds, fps: 30}}});
  assert.throws(() => check(1), /cue 1.*last frame/);
  check(4);
});

test('fluid inputs are checked before drawing', () => {
  const code = read('fluid-engine/framemotion/driver.js');
  const check = (params) => vm.runInNewContext(code.slice(code.indexOf('  const film ='), code.indexOf('  const out =')),
    {SPEC: {film: {seconds: 2, ...params}}});
  assert.throws(() => check({emitters: [{from: 2, to: 3}]}), /emitter 0/);
  assert.throws(() => check({bursts: [{t: 1, colours: []}]}), /burst 0.*colours/);
  check({emitters: [{from: 0, to: 2}], bursts: [{t: 1, colours: ['#ffffff']}]});
});
