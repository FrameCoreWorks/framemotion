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
