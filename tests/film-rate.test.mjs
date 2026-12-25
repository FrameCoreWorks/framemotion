import test from 'node:test';
import assert from 'node:assert/strict';
import {frameMap, timeline, validatePlan} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/compose.mjs';

const plan = (fps) => ({schema: 'film-plan/1', fps, size: {width: 64, height: 64},
  scenes: [{engine: 'lyric-sync', duration: 1001}]});

test('exact film clocks accept both the CLI and the motion request spelling', () => {
  for (const n of [24000, 30000, 60000]) {
    for (const rate of [n + '/1001', {num: n, den: 1001}]) {
      const p = plan(rate);
      assert.deepEqual(validatePlan(p), []);
      assert.equal(timeline(p).total, n);
      assert.equal(frameMap({duration: 1.001}, rate, 30, 120).length, n / 1000);
      assert.deepEqual(p.fps, rate);
    }
  }
  assert.equal(timeline(plan(30)).total, 30030);
});

test('malformed and out-of-range clocks fail before a render', () => {
  for (const rate of [0, NaN, Infinity, 29.97, null, [], '30/0', '-30/1', '29.97', '1/2', '121/1', '1/1,scale=1',
    {num: 0, den: 1}, {num: 30, den: '1'}, {num: 30}, {num: 6000000000, den: 100000000}]) {
    assert.ok(validatePlan(plan(rate)).some((e) => e.includes('fps must be')));
  }
});
