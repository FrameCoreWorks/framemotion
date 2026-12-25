import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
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

test('an art caption and real media can have exactly the same spelling', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-caption-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  for (const id of ['art-kinetic-type-pl', 'art-keynote-ui']) {
    const spec = JSON.parse(fs.readFileSync(path.resolve(root, engine(id).build.clip)));
    spec.cues[0].text = 'draft.png';
    const staged = (html) => JSON.parse(html.match(/window.CLIP_SPEC = (.+?);<\/script>/)[1]).cues[0];
    assert.equal(staged(await page(id, {values: {cues: spec.cues}})).text, 'draft.png');
    const file = path.join(dir, 'input.json');
    spec.cues[0].image = 'draft.png';
    fs.writeFileSync(file, JSON.stringify(spec));
    fs.writeFileSync(path.join(dir, 'draft.png'), 'media fixture');
    const q = staged(await page(id, {spec: file}));
    assert.deepEqual([q.text, q.image], ['draft.png', '_spec/0.png']);
    await assert.rejects(page(id, {values: {cues: [{image: 'missing.png'}]}}), /cues.0.image/);
  }
});

test('a style without a film module refuses a replacement before the browser starts', async () => {
  const unsupported = entries.filter((e) => e.build?.tool === 'lemo' &&
    !fs.existsSync(path.resolve(root, '../lemo-engine/styles', e.build.style, 'demo/film.js')));
  assert.equal(unsupported.length, 10);
  for (const e of unsupported) await assert.rejects(page(e.id, {film: 'my-film.js'}), /no film.js entry/);
});
