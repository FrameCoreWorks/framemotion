import test from 'node:test';
import assert from 'node:assert/strict';
import {cadence, frameMap, sceneParams} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/compose.mjs';
import {registry, validateParams} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {createReanimateEngine} from '../plugins/framemotion/skills/framemotion/assets/engines/reanimate/engine.mjs';
import {mkAnimation, mkRect, translate} from '../plugins/framemotion/skills/framemotion/assets/engines/reanimate/core/index.mjs';

const entries = new Map(registry().engines.map((e) => [e.id, e]));
const params = (id, fps, settings = {}) => sceneParams(entries.get(id), {params: settings}, {width: 320, height: 180}, fps);

test('a linear move has a real intermediate drawing on every high-rate tick', () => {
  const move = mkAnimation(1, (t) => translate(10 * t, 0, mkRect(1, 1)));
  for (const fps of [50, 60]) {
    const draw = (settings) => {
      const mount = {};
      const e = createReanimateEngine(move, {...params('reanimate', fps, settings), mount});
      return frameMap({duration: 1}, fps, e.fps, e.totalFrames).map((i) => {
        e.seekFrame(i);
        return mount.innerHTML;
      });
    };
    const smooth = draw(), held = draw({fps: fps / 2});
    assert.equal(new Set(smooth).size, fps);
    assert.equal(new Set(held).size, fps / 2);
    assert.deepEqual(smooth.filter((_, i) => i % 2 === 0), held.filter((_, i) => i % 2 === 0));
  }
});

test('respect explicit rates, simulation clocks, fixed engines and parameter bounds', () => {
  for (const id of ['gl-transition', 'paper-shader', 'pixi-filter', 'css-doodle', 'torph-text',
    'meme-inserts', 'p5-brush', 'reanimate', 'lyric-sync', 'fogged-window']) {
    const settings = params(id, 60);
    validateParams(entries.get(id), settings);
    assert.equal(settings.fps, 60, id);
    assert.equal(params(id, 60, {fps: 24}).fps, 24);
  }
  for (const id of ['tsparticles', 'quarks-3d-effects', 'stickman-hello', 'launch-ui']) {
    assert.equal(params(id, 60).fps, undefined, id);
  }
  assert.equal(params('word-gestures', 50).fps, 50);   // over footage at 25; at 30 and 60 its own pictures fit as they are
  for (const rate of [30, 30000 / 1001, 15, 120]) assert.equal(params('lyric-sync', rate).fps, undefined);
  for (const [rate, own] of [[24, 24], [24000 / 1001, 24], [25, 25], [50, 50], [60000 / 1001, 60]]) assert.equal(params('lyric-sync', rate).fps, own);
});

test('a film at 25 gets 25 different drawings of a steady move, not 30 with every sixth left out', () => {
  const move = mkAnimation(1, (t) => translate(10 * t, 0, mkRect(1, 1)));
  const steps = (settings) => {
    const e = createReanimateEngine(move, {...params('reanimate', 25, settings), mount: {}});
    const at = frameMap({duration: 1}, 25, e.fps, e.totalFrames).map((i) => i / e.fps);
    return new Set(at.slice(1).map((t, i) => (t - at[i]).toFixed(4))).size;
  };
  assert.equal(steps(), 1);
  assert.equal(steps({fps: 30}), 2);
});

test('the report says when a source has fewer pictures than the film', () => {
  for (const [own, fps] of [[30, 30], [60, 30], [60, 60], [30, 30000 / 1001], [60, 60000 / 1001]]) assert.equal(cadence(own, fps), null, `${own} in ${fps}`);
  assert.match(cadence(30, 60), /each stays for 2 frames, evenly/);
  assert.match(cadence(25, 50), /each stays for 2 frames, evenly/);
  for (const [own, fps] of [[24, 30], [25, 60], [30, 25], [24, 25]]) assert.match(cadence(own, fps), /uneven/, `${own} in ${fps}`);
  assert.equal(cadence(NaN, 30), null);
});
