// The Sakuga, Sprite-stack and Fluid engines through FrameMotion's builders: bad films and settings stop the build
// with a clear message, beat cues land on the beat, and a frame is a pure function of its time in any order.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {BUILDERS} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';
import {resolveFilm} from '../plugins/framemotion/skills/framemotion/assets/sakuga-engine/framemotion/cues.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
const entries = JSON.parse(fs.readFileSync(path.join(ENGINES, 'engines.json'), 'utf8')).engines;
const entry = (id) => entries.find((e) => e.id === id);
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = playwright ? false : 'engines: Playwright is not installed';
const clean = (built) => fs.rmSync(built.dir, {recursive: true, force: true});

test('sakuga cues: beats, moves and lengths resolve; bad cues are named', () => {
  const r = resolveFilm({seconds: 4, bpm: 120, first_beat: 0.5, cues: [{beat: 2, move: 'impact', at: ['50%w', '50%h']}]}, {w: 400, h: 800});
  assert.ok(r.cues.length >= 1);
  assert.ok(r.cues.every((c) => Math.abs(c.t - 1.5) < 1e-9 || c.t > 1.5), 'beat 2 at 120 bpm from 0.5 s is 1.5 s');
  for (const stage of [{w: 768, h: 432}, {w: 432, h: 768}, {w: 432, h: 432}]) for (const y of ['4%h', '96%h']) {
    const word = resolveFilm({seconds: 4, cues: [{t: 1, move: 'impact', at: ['97%w', y], scale: 1.5}]}, stage).cues.find((c) => c.fx === 'sfx');
    assert.ok(word.args[1] > 60 && word.args[1] < stage.w - 60 && word.args[2] > 60 && word.args[2] < stage.h - 60, `the sound word is whole in ${stage.w}x${stage.h}`);
  }
  assert.throws(() => resolveFilm({seconds: 4, cues: [{t: 1, move: 'no-such-move', at: [1, 1]}]}, {w: 400, h: 400}), /move/);
  assert.throws(() => resolveFilm({seconds: 4, cues: [{beat: 1, move: 'impact', at: [1, 1]}]}, {w: 400, h: 400}), /bpm|beat/);
  assert.throws(() => resolveFilm({seconds: 4, cues: [{t: 1, move: 'impact'}]}, {w: 400, h: 400}), /point/);
});

test('the manga ground gets one page per hit, at the hit', async () => {
  const {resolveFilm, hitsOf} = await import('../plugins/framemotion/skills/framemotion/assets/sakuga-engine/framemotion/cues.mjs');
  const stage = {w: 400, h: 800};
  const r = resolveFilm({seconds: 4, cues: [{t: 0.5, move: 'impact', at: [100, 200]}, {t: 2, move: 'slam', at: [200, 700]}]}, stage);
  assert.deepEqual(hitsOf(r.cues, stage).map((h) => [h.kind, h.t, h.x, h.y]), [['impact', 0.5, 100, 200], ['slam', 2, 200, 700]]);
  assert.deepEqual(hitsOf([], stage), [{t: 0, kind: 'focus', x: 200, y: 400}]);
});

test('the builders stop on a missing film, a bad colour or a bad setting', async () => {
  await assert.rejects(BUILDERS.sakuga(entry('sakuga-fx'), ENGINES, {film: 'no-such'}), /no film/);
  await assert.rejects(BUILDERS.sakuga(entry('sakuga-fx'), ENGINES, {background: 'blue'}), /background is paper, manga, none/);
  await assert.rejects(BUILDERS.sakuga(entry('sakuga-fx'), ENGINES, {accent: 'red'}), /accent/);
  await assert.rejects(BUILDERS.sakuga(entry('sakuga-fx'), ENGINES, {palette: {fill: 'nope'}}), /palette/);
  await assert.rejects(BUILDERS.spritestack(entry('sprite-stack'), ENGINES, {sheet: '/no/such.png'}), /no slice strip/);
  await assert.rejects(BUILDERS.spritestack(entry('sprite-stack'), ENGINES, {background: 'x'}), /background is scene/);
  await assert.rejects(BUILDERS.fluid(entry('fluid-ink'), ENGINES, {film: 'no-such'}), /no film/);
  await assert.rejects(BUILDERS.fluid(entry('fluid-ink'), ENGINES, {look: 'lava'}), /look is ink, smoke or neon/);
  await assert.rejects(BUILDERS.fluid(entry('fluid-ink'), ENGINES, {water: 'frozen'}), /water/);
  await assert.rejects(BUILDERS.fluid(entry('fluid-smoke'), ENGINES, {light_left: 'orange'}), /light_left is a #rrggbb colour or none/);
  for (const [id, tool] of [['sakuga-fx', 'sakuga'], ['sprite-stack', 'spritestack'], ['fluid-smoke', 'fluid']]) {
    const built = await BUILDERS[tool](entry(id), ENGINES, {});
    const page = fs.readFileSync(path.join(built.dir, built.page), 'utf8');
    const player = fs.existsSync(path.join(built.dir, 'player.js')) ? fs.readFileSync(path.join(built.dir, 'player.js'), 'utf8') : '';
    const driver = fs.existsSync(path.join(built.dir, 'driver.js')) ? fs.readFileSync(path.join(built.dir, 'driver.js'), 'utf8') : '';
    assert.match(page + player + driver, /renderFrameAt/, id);
    clean(built);
  }
});

test('the Clash effects and their manga page stay on the stage in a small frame', {skip: browserSkip, timeout: 120000}, async () => {
  for (const [width, height] of [[224, 224], [181, 321], [320, 180]]) {
    const r = await kit.renderFrames('sakuga-fx', {params: {width, height}, frames: [0, 27, 113, 134]});
    assert.ok(r.frames.every((f) => !f.flat && f.deterministic), `${width}x${height}`);
  }
  const film = JSON.parse(fs.readFileSync(path.join(ENGINES, '../sakuga-engine/framemotion/films/clash.json')));
  const cues = resolveFilm(film, {w: 432, h: 432}).cues;
  assert.deepEqual(cues.find((c) => c.fx === 'kutsunaBolt').args, [56, 60, 380, 380]);
  assert.deepEqual(cues.at(-1).args, ['kiraan', 216, 300]);
});

for (const [id, orders, params] of [
  ['sakuga-fx-reel', [[60, 110, 20], [20, 110, 60], [110]], {}],
  ['sakuga-fx-reel', [[60, 110]], {background: 'none'}],
  ['sprite-stack', [[30, 90], [90, 30]], {}],
  ['sprite-stack', [[30, 90], [90, 30]], {ground: 'meadow', time_of_day: 90}],
  ['fluid-ink', [[45, 90, 20], [20, 90, 45], [90]], {}]]) {
  test(`${id}${params.background ? ' (overlay)' : ''}: a frame does not depend on the frames before it`, {skip: browserSkip, timeout: 900000}, async () => {
    const seen = new Map();
    for (const frames of orders) {
      const r = await kit.renderFrames(id, {frames, once: true, params});
      assert.deepEqual(r.blocked, []);
      for (const f of r.frames) {
        assert.ok(!f.flat, `frame ${f.frame} is flat`);
        if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame), `frame ${f.frame} after ${frames.join(', ')}`);
        else seen.set(f.frame, f.hash);
      }
    }
  });
}
