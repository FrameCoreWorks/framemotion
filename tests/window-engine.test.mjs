// The window engine: it writes any page with Polish letters, a frame does not depend on the ones drawn before it, the fog
// opens where the hand passed and closes after the breath, a user's picture stands behind the glass, and mistakes are said plainly.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
let skip = fs.existsSync(path.join(ENGINES, 'node_modules')) ? false : 'engines: npm ci in assets/engines first';
if (!skip) try { await kit.loadPlaywright(); } catch { skip = 'engines: Playwright is not installed'; }
const small = {width: 270, height: 480};

test('pages are written, wiped and written again, in every light', {skip}, async () => {
  const r = await kit.renderFrames('fogged-window', {frames: [70, 5, 150], params: {...small, pages: ['zażółć', 'gęślą'], doodles: ['', 'smile'], hits: [2]}});
  assert.equal(new Set(r.frames.map((f) => f.hash)).size, 3);
  assert.deepEqual(r.errors ?? [], []);
  for (const light of ['dusk', 'dawn']) assert.ok((await kit.renderFrames('fogged-window', {frames: [40], params: {...small, light, pages: ['Łódź'], hand: 'readable', ending: 'stay'}})).frames.length);
});

test('the words end the film when asked, and the wide format lays itself out', {skip}, async () => {
  const stay = await kit.renderFrames('fogged-window', {frames: [0], params: {width: 480, height: 270, pages: ['hi'], ending: 'stay'}});
  const clear = await kit.renderFrames('fogged-window', {frames: [0], params: {width: 480, height: 270, pages: ['hi'], ending: 'clear'}});
  assert.ok(stay.engine.duration < clear.engine.duration);
});

test('a picture behind the glass, and plain words for mistakes', {skip}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'window-')), file = path.join(dir, 'place.png');
  fs.writeFileSync(file, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAwMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64'));
  const draw = (params) => kit.renderFrames('fogged-window', {frames: [40], params: {...small, pages: ['tu'], ...params}});
  try {
    const own = await draw({picture: file}), street = await draw({});
    assert.notEqual(own.frames[0].hash, street.frames[0].hash);
    await assert.rejects(draw({picture: 'nowhere.png'}), /no picture/);
    await assert.rejects(draw({pages: ['supercalifragilisticexpialidocious']}), /too long/);
    await assert.rejects(draw({pages: ['日本']}), /cannot write/);
    await assert.rejects(draw({pages: ['a', 'b'], wipe: false}), /hand between/);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
