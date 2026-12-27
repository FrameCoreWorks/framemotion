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

test('a second label cannot change the width or line breaks of a particle title', async () => {
  const film = (replace) => page('launch-particles', {width: 1080, height: 1920, replace});
  const title = (html) => html.split('\n').filter((s) => s.includes("id: 'acme', text:"));
  const short = title(await film({ACME: 'GO'}));
  assert.match(short.join(''), /fit: 400/);
  assert.deepEqual(title(await film({ACME: 'GO', 'EXAMPLE.COM': 'ACME'})), short);
  assert.deepEqual(title(await film({'EXAMPLE.COM': 'ACME', ACME: 'GO'})), short);
  const sample = title(await film({}));
  assert.ok(sample.some((s) => s.includes('AC\\nME')));
  assert.deepEqual(title(await film({ACME: 'ACME', 'EXAMPLE.COM': 'ACME'})), sample);
  await assert.rejects(film({ACME: 'GO', GO: 'ok'}), (err) => err.message.includes('"GO"') && !err.message.includes('__fm_'));
});

test('pasted accents stay on their letters when sizing type and drawing sparks', async () => {
  const particles = await page('launch-particles', {replace: {ACME: 'ÓŚ'.normalize('NFD')}});
  assert.ok(particles.includes("text: 'ÓŚ', font: 'display', cap: 184, fit: 400"));
  const sparks = await buildForRender(engine('mg-cel-boil'), root, {replace: {SPARK: 'GAŁĄŹ'.normalize('NFD')}});
  try {
    assert.ok(fs.readdirSync(sparks.dir, {recursive: true}).some((p) =>
      p.endsWith('.js') && fs.readFileSync(path.join(sparks.dir, p), 'utf8').includes('GAŁĄŹ')));
  } finally { fs.rmSync(sparks.dir, {recursive: true, force: true}); }
});

test('a launch label can match another line without renaming its own line or format overrides', async () => {
  for (const [id, word] of [['launch-type', 'READY'], ['launch-type-pl', 'URL'], ['launch-shapes', 'DONE']]) {
    const html = await page(id, {width: 320, height: 180, replace: {ACME: word}});
    const title = html.split('\n').find((s) => s.includes("id: 'ACME'") && s.includes('text:'));
    assert.ok(title?.includes(`text: '${word}'`), id);
    assert.ok(html.split('\n').some((s) => s.includes("id: 'ACME'") && !s.includes('text:')), id);
  }
  assert.ok(!engine('launch-charts').words.includes('PERDAY'));
  await assert.rejects(page('launch-charts', {replace: {PERDAY: 'per day'}}), /no sample text/);
});

test('renaming chart slices keeps their palette attached', async () => {
  const html = await page('launch-charts', {replace: {OAT: 'OWIES', DAIRY: 'MILK', NONE: 'BRAK'}});
  assert.ok(html.includes("categories: ['OWIES', 'MILK', 'BRAK']"));
  assert.ok(html.includes("colors: { 'OWIES': 'crema', 'MILK': 'foam', 'BRAK': 'roast' }"));
});

test('the wide chart can use a new heading without the sample’s second line', async () => {
  const wide = {width: 320, height: 180};
  const one = await page('launch-charts', {...wide, replace: {'CUPS PER DAY': 'DZIENNIE'}});
  assert.ok(one.includes("text: 'DZIENNIE'"));
  assert.ok(!one.includes("id: 'PERDAY2'"));
  assert.ok(one.includes("id: 'LEADS2'"));
  const two = await page('launch-charts', {...wide, replace: {'CUPS PER DAY': 'CUPS PER DAY', 'OAT MILK LEADS.': 'OWSIANE PROWADZI.'}});
  assert.ok(two.includes("id: 'PERDAY2'"));
  assert.ok(!two.includes("id: 'LEADS2'"));
  assert.ok(two.includes("text: 'OWSIANE PROWADZI.'"));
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

test('the settings offer a replacement only where the demo imports a film', () => {
  for (const entry of entries.filter((e) => e.build?.tool === 'lemo')) {
    const folder = path.resolve(root, '../lemo-engine/styles', entry.build.style, 'demo');
    assert.equal('film' in entry.params, fs.readFileSync(path.join(folder, 'main.js'), 'utf8').includes('./film.js'), entry.id);
  }
});

test('a style without a film module refuses a replacement before the browser starts', async () => {
  const unsupported = entries.filter((e) => e.build?.tool === 'lemo' &&
    !fs.existsSync(path.resolve(root, '../lemo-engine/styles', e.build.style, 'demo/film.js')));
  assert.equal(unsupported.length, 10);
  for (const e of unsupported) await assert.rejects(page(e.id, {film: 'my-film.js'}), /no film.js entry/);
});

test('a custom map cannot silently lose a requested arrival message', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-map-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const spec = path.join(dir, 'input.json');
  fs.writeFileSync(spec, JSON.stringify({destination: 'Port', distance: 5, minutes: 23,
    template: 'map.html', words: {arrived: 'Na miejscu'}, locale: 'pl-PL'}));
  await assert.rejects(page('reels-map-route', {spec}), /custom template/);
});

test('Aurora chooses one ring position for equivalent names', async () => {
  const ring = async (name) => {
    const b = await buildForRender(engine('mg-aurora-glass'), root, {replace: {Aurora: name}});
    try {
      const file = fs.readdirSync(b.dir, {recursive: true}).find(f => path.basename(f) === 'main.js' &&
        fs.readFileSync(path.join(b.dir, f), 'utf8').includes('const FM_L = '));
      const code = fs.readFileSync(path.join(b.dir, file), 'utf8').match(/const WORD = [\s\S]*?FM_R = 19;/)[0];
      return Array.from(vm.runInNewContext(code + '[WORD, FM_O, FM_DOT]'));
    } finally { fs.rmSync(b.dir, {recursive: true, force: true}); }
  };
  assert.deepEqual(await ring('Ósmy'), await ring('O\u0301smy'));
  assert.deepEqual(await ring('motor'), ['motor', 1, false]);
});
