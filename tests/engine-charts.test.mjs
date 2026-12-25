import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = (file) => readFileSync(new URL('../plugins/framemotion/skills/framemotion/assets/' + file, import.meta.url), 'utf8');
const art = (file) => read('art-engine/scripts/engine/' + file);
function section(code, start, end) {
  const first = code.indexOf(start), last = code.indexOf(end, first);
  assert.ok(first >= 0 && last > first);
  return code.slice(first, last);
}

test('only a non-zero endpoint can be rescaled', () => {
  const code = section(read('reels-engine/framemotion/templates/graph.html'), 'const last =', 'const fmt =');
  const scale = (last, final) => vm.runInNewContext(code + 'scale', {n: 2, V: [5, last], SPEC: {final}});
  assert.equal(scale(0), 1);
  assert.equal(scale(0, 0), 1);
  assert.equal(scale(2, 6), 3);
  assert.throws(() => scale(0, 9), /zero endpoint/);
});

test('flat and zero finance lines have an axis and finite positions', () => {
  const lib = section(art('lib/chart.js'), 'CH.lin =', 'CH.mixHex =');
  const axis = section(art('clips/t3_finance_chart.js'), 'let lo = Math.min(...vals)', 'const titleSz');
  const map = (vals) => vm.runInNewContext(lib + axis +
    'vals.map(CH.lin(ticks[0], ticks.at(-1), 420, 80))', {CH: {}, ctx: {}, kind: 'line', vals}, {timeout: 1000});
  for (const v of [6, 0, -2]) {
    const [a, b] = map([v, v]);
    assert.ok(Number.isFinite(a) && a >= 80 && a <= 420);
    assert.equal(a, b);
  }
  assert.throws(() => map([]), /series/);
});

test('a one-frame ping-pong clip holds the only frame', () => {
  const url = vm.runInNewContext(section(art('engine.js'), 'function clipFrameUrl', 'async function need') + 'clipFrameUrl');
  const clip = {dir: 'frames', n: 1, fps: 30, loop: 'pingpong'};
  assert.equal(url({clip}, 5), 'frames/0001.jpg');
  assert.equal(url({clip: {...clip, n: 3}}, .1), 'frames/0002.jpg');
  assert.throws(() => url({clip: {...clip, n: 0}}, 1), /clip.n/);
});
