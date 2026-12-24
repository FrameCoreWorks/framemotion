// A wide film in a tall frame: the follow tracks (kit/follow.mjs, kit/follow.json) and what the renderer does with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {windowAt, trackFaults, placeWindow} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/follow.mjs';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';

const TALL = {width: 1080, height: 1920};
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = playwright ? false : 'engines: Playwright is not installed';
const entry = (id) => kit.resolveWay(kit.registry().engines, id, {}).entry;

test('a window holds, eases to the next key and jumps on a cut', () => {
  const track = [[0, 0.3, 0.5], [2, 0.3, 0.5], [3, 0.7, 0.9], [5, 0.7, 0.9], [5, 0.2, 0.6]];
  assert.deepEqual(windowAt(track, 1), {x: 0.3, w: 0.5});
  const mid = windowAt(track, 2.5);
  assert.ok(Math.abs(mid.x - 0.5) < 1e-9 && Math.abs(mid.w - 0.7) < 1e-9);
  assert.equal(windowAt(track, 4.99).x, 0.7);
  assert.equal(windowAt(track, 5).x, 0.2, 'two keys at one second are a cut');
  assert.deepEqual(windowAt(track, 99), {x: 0.2, w: 0.6});
});

test('a window stays inside the picture and is never narrower than the frame needs', () => {
  for (const x of [0, 0.5, 1]) for (const w of [0.1, 0.5, 1]) for (const frame of [TALL, {width: 1080, height: 1080}, {width: 1080, height: 1350}]) {
    const p = placeWindow({x, w}, 1920, 1080, frame);
    assert.ok(p.left >= 0 && p.left + p.width <= 1920.001, `${x} ${w}`);
    assert.ok(p.height <= frame.height + 1 && p.top >= 0, 'nothing of the window is outside the frame');
  }
  assert.ok(placeWindow({x: 0.5, w: 0.1}, 1920, 1080, TALL).full, 'a very narrow window fills the frame');
});

test('a faulty track is named in words', () => {
  assert.deepEqual(trackFaults([[0, 0.5, 0.6]]), []);
  assert.match(trackFaults([]).join(), /list of/);
  assert.match(trackFaults([[0, 0.5]]).join(), /key 0/);
  assert.match(trackFaults([[2, 0.5, 0.6], [1, 0.5, 0.6]]).join(), /forwards/);
  assert.match(trackFaults([[0, 1.5, 0.6]]).join(), /centre/);
  assert.match(trackFaults([[0, 0.5, 0.02]]).join(), /width/);
});

test('every bundled track belongs to a wide fixed film, starts at 0 and ends inside it', () => {
  const engines = new Map(kit.registry().engines.map((e) => [e.id, e]));
  for (const [id, track] of Object.entries(kit.bundledTracks())) {
    const e = engines.get(id);
    assert.ok(e, `${id} is in the registry`);
    assert.ok(e.frame && e.size.width > e.size.height && !e.transparent, `${id} is a wide film of a fixed layout`);
    assert.deepEqual(trackFaults(track), [], id);
    assert.equal(track[0][0], 0, id);
    if (e.frames && e.fps) assert.ok(track.at(-1)[0] <= e.frames / e.fps, `${id}: a key after the end`);
  }
});

test('a track is used for the bundled film in a narrower frame, not for a film of the user\'s own', () => {
  const e = entry('mg-morph');
  assert.ok(kit.followTrack(e, {}, TALL));
  assert.equal(kit.followTrack(e, {}, {width: 1280, height: 720}), null, 'the same shape needs no window');
  assert.equal(kit.followTrack(e, {film: 'x'}, TALL), null, 'another film has another action');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fm-track-')), 'track.json');
  fs.writeFileSync(file, '[[0, 0.5, 0.6]]');
  assert.deepEqual(kit.followTrack(e, {film: 'x', track: file}, TALL), [[0, 0.5, 0.6]]);
  fs.writeFileSync(file, '[[0, 5, 0.6]]');
  assert.throws(() => kit.followTrack(e, {track: file}, TALL), /centre/);
  fs.rmSync(path.dirname(file), {recursive: true});
});

test('a followed film is drawn larger than a contained one and repeats', {skip: browserSkip, timeout: 240000}, async () => {
  const at = (fit) => kit.renderFrames('mg-morph', {frames: [60, 200], params: {...TALL, ...(fit && {fit})}});
  const [own, follow, contain] = await Promise.all([at(), at('follow'), at('contain')]);
  assert.equal(own.frames[1].hash, follow.frames[1].hash, 'a wide film in a tall frame follows by default');
  assert.notEqual(own.frames[1].hash, contain.frames[1].hash);
  await assert.rejects(kit.renderFrames('mg-morph', {frames: [0], once: true, params: {fit: 'follow', width: 1280, height: 720}}), /narrower/);
});

test('a setting that fails after the browser started closes it, so the process ends', {skip: browserSkip, timeout: 120000}, () => {
  const kitUrl = new URL('../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs', import.meta.url);
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import {renderFrames} from ${JSON.stringify(kitUrl.href)};
    await renderFrames('mg-morph', {frames: [0], once: true, params: {fit: 'follow', width: 1280, height: 720}}).catch((e) => console.log(e.message));`],
  {encoding: 'utf8', timeout: 60000});
  assert.equal(run.signal, null, 'the process ended by itself');
  assert.match(run.stdout, /narrower/);
});
