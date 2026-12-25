import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceChecks, validatePlan} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/compose.mjs';
import {renderFailure} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';

test('a failed layer has the same verdict as the command and identifies both frames', () => {
  const report = (frame, critique = []) => ({engine: {id: 'probe'}, frames: [{frame: 7, ...frame}], critique});
  const check = (r, opts = {}) => sourceChecks(r, 'scene-02-layer-1', opts, (f) => f + 10);
  for (const [code, r] of [[3, report({deterministic: false})], [6, report({broken: 2})], [4, report({flat: true})],
    [5, report({}, [{status: 'FAIL', name: 'margin', detail: 'clipped'}])]]) {
    assert.equal(renderFailure(r).code, code);
    assert.throws(() => check(r), (e) => e.code === code && /scene-02-layer-1.*probe/.test(e.message)
      && (code === 5 ? /clipped/.test(e.message) : /film frame 17/.test(e.message)));
  }
  assert.deepEqual(check(report({flat: true}), {allowFlat: true}).flat_frames, [7]);
  assert.equal(check(report({deterministic: null, flat: true, flatExpected: true})).checked, false);
  assert.deepEqual(check(report({deterministic: true}, [{status: 'FAIL', allowed: true}])).repeated, [7]);
  assert.throws(() => check(report({broken: 1}), {allowFlat: true, allowCritique: true}), /Broken/);
});

test('numeric starts only, with the resolved duration for a changed page', () => {
  const problems = (s) => validatePlan({schema: 'film-plan/1', fps: 30, size: {width: 64, height: 64},
    scenes: [{engine: 'paper-shader', duration: 1, ...s}]});
  for (const start of ['1', null, NaN, Infinity]) assert.match(problems({start}).join(), /start/);
  assert.deepEqual(problems({start: 5, params: {duration: 7}}), []);
  assert.match(problems({start: 5}).join(), /past the end/);
});
