import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {ENGINES_ROOT as root, registry} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {buildForRender} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-inputs.mjs';

const entries = registry().engines;
const engine = (id) => entries.find((e) => e.id === id);
async function page(id, params) {
  const b = await buildForRender(engine(id), root, params);
  try { return fs.readFileSync(path.join(b.dir, b.page), 'utf8'); }
  finally { fs.rmSync(b.dir, {recursive: true, force: true}); }
}

test('replacements refer to original slots, independent of the order of a swap', async () => {
  for (const replace of [{Sunrise: 'Sunset', Sunset: 'Sunrise'}, {Sunset: 'Sunrise', Sunrise: 'Sunset'},
    {Sunrise: 'Sunset', Sunset: "Łódź's quay"}]) {
    const html = await page('mg-morph', {replace});
    const words = vm.runInNewContext(html.match(/const WORDS = (\[[^\n]+\]);/)[1]);
    assert.deepEqual([words[1], words[2]], [replace.Sunrise, replace.Sunset]);
    assert.ok(!html.includes('__fm_'));
  }
  await assert.rejects(page('mg-morph', {replace: {Sunrise: 'a\nb'}}), /literal line/);
  await assert.rejects(page('mg-morph', {replace: {Sunrise: 'wrong', wrong: 'Sunrise'}}), /no sample/);
});
