// The bundled Pixel engine through FrameMotion's builder: a frame is a pure function of its time, an unknown
// effect stops at once, and the effect is scaled up with whole pixels.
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

test('an unknown or malformed effect id stops the build', async () => {
  const base = entries.find((e) => e.id === 'pixel-torch');
  for (const fx of ['fire/no-such-effect', '../fire/torch', 'fire']) {
    await assert.rejects(BUILDERS.pixel({...base, build: {tool: 'pixel', fx}}, ENGINES), /unknown pixelfx effect/);
  }
});

test('a text option with a letter the pixel fonts lack stops the build', async () => {
  const base = entries.find((e) => e.id === 'pixel-level-up');
  await assert.rejects(BUILDERS.pixel({...base, build: {tool: 'pixel', fx: 'ui/level-up', options: {text: 'POZIOM WYŻEJ'}}}, ENGINES),
    /no "Ż" for options\.text/);
  const built = await BUILDERS.pixel({...base, build: {tool: 'pixel', fx: 'ui/level-up', options: {text: 'Poziom 2!', palette: ['#102', '#fff']}}}, ENGINES);
  fs.rmSync(built.dir, {recursive: true, force: true});
});

for (const [id, frames] of [['pixel-torch', [0, 31, 77]], ['pixel-big-explosion', [12, 60, 140]], ['pixel-slash-wipe', [10, 30]], ['pixel-level-up', [5, 40, 100]]]) {
  test(`${id}: a frame does not depend on the frames drawn before it`, {skip: browserSkip, timeout: 300000}, async () => {
    const first = await kit.renderFrames(id, {frames, once: true});
    const back = await kit.renderFrames(id, {frames: [...frames].reverse(), once: true});
    const alone = await kit.renderFrames(id, {frames: [frames[1]], once: true});
    const hash = (r, f) => r.frames.find((x) => x.frame === f).hash;
    for (const f of frames) assert.equal(hash(first, f), hash(back, f), `frame ${f}`);
    assert.equal(hash(alone, frames[1]), hash(first, frames[1]), 'a frame drawn alone');
    assert.deepEqual(first.blocked, []);
  });
}

test('a full-screen transition covers a tall and a square frame too', {skip: browserSkip, timeout: 300000}, async () => {
  for (const [width, height] of [[540, 960], [540, 540]]) {
    const r = await kit.renderFrames('pixel-slash-wipe', {frames: [24], params: {width, height}, once: true});
    assert.ok(r.frames[0].flat, `${width}x${height}: the one-colour frame of the cut fills the frame`);
  }
});

test('a room is lit by the effect: its colour, and dark without it', async () => {
  const {ROOMS, room} = await import('../plugins/framemotion/skills/framemotion/assets/pixel-engine/framemotion/rooms.js');
  const w = 96, h = 96, mean = (p, c) => { let s = 0; for (let i = c; i < p.length; i += 4) s += p[i]; return s / (w * h); };
  for (const kind of ROOMS) {
    const light = room(kind, w, h, 74, 48), fx = new Uint8ClampedArray(w * h * 4), dark = new Uint8ClampedArray(w * h * 4), warm = new Uint8ClampedArray(w * h * 4);
    light(fx, dark);
    for (let y = 60; y < 72; y++) for (let x = 42; x < 54; x++) fx.set([255, 140, 40, 255], (y * w + x) * 4);
    light(fx, warm);
    const patch = 144 / (w * h);   // the flame's own pixels do not count
    assert.ok(mean(warm, 0) - 255 * patch > mean(dark, 0) + 3, `${kind}: the flame lights the room`);
    assert.ok(mean(warm, 0) - mean(dark, 0) > mean(warm, 2) - mean(dark, 2), `${kind}: in the flame's colour`);
  }
});

test('pixel rooms, explicit auto and a smaller copy with the original grid', () => {
  const all = kit.registry().engines.filter((e) => e.build?.tool === 'pixel');
  for (const e of all) for (const background of ['hall', 'valley']) kit.validateParams(e, {background});
  const e = all.find((e) => e.id === 'pixel-big-explosion'), half = {width: 960, height: 540};
  assert.equal(kit.pixelSample(e, half).build.scale, 2);
  assert.equal(kit.pixelSample(e, {...half, scale: 0}).build.scale, undefined);
  for (const params of [{...half, scale: 3}, {...half, fx: 'fire/torch'}, {width: 1000, height: 540}, {}]) {
    assert.equal(kit.pixelSample(e, params), e);
  }
  assert.equal(e.build.scale, 4);
});

test('slash swaps a dark ground too, while a transparent overlay keeps both sides clear', {skip: browserSkip}, async () => {
  const draw = async (background) => (await kit.renderFrames('pixel-slash-wipe', {frames: [0, 45], once: true,
    params: {width: 480, height: 270, ...(background ? {background} : {})}})).frames.map((f) => f.hash);
  const lit = await draw(), dark = await draw('dark'), clear = await draw('none');
  assert.notEqual(dark[0], lit[0]);
  assert.equal(dark[1], lit[1]);
  assert.notEqual(clear[1], lit[1]);
});
