import test from 'node:test';
import assert from 'node:assert/strict';
import {frameMap, sceneParams} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/compose.mjs';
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
  for (const rate of [25, 30, 60000 / 1001, 120]) assert.equal(params('lyric-sync', rate).fps, undefined);
});
