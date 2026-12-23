// Takumi plates: a spec becomes a picture of the asked size (PNG, WebP and JPEG), the same spec twice gives the same
// bytes, Polish letters draw, and a missing install is reported plainly.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const ASSETS = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets');
const PLATE = path.join(ASSETS, 'takumi-plates/plate.mjs');
const EXAMPLE = path.join(ASSETS, 'takumi-plates/examples/cover-9x16.json');
const installed = fs.existsSync(path.join(ASSETS, 'engines/node_modules/@takumi-rs/core/dist/export.mjs'));
const skip = installed ? false : 'engines: npm ci has not run';
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'takumi-plates-test-'));
test.after(() => fs.rmSync(scratch, {recursive: true, force: true}));
const run = (...args) => spawnSync('node', [PLATE, ...args], {encoding: 'utf8'});

test('PNG has the asked size and the same spec gives the same bytes', {skip}, () => {
  const a = path.join(scratch, 'a.png'), b = path.join(scratch, 'b.png');
  assert.equal(run('render', EXAMPLE, '--out', a).status, 0);
  assert.equal(run('render', EXAMPLE, '--out', b).status, 0);
  const png = fs.readFileSync(a);
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920]);
  assert.ok(png.equals(fs.readFileSync(b)));
});

test('WebP and JPEG formats follow the file name', {skip}, () => {
  const webp = path.join(scratch, 'a.webp'), jpg = path.join(scratch, 'a.jpg');
  assert.equal(run('render', EXAMPLE, '--out', webp).status, 0);
  assert.equal(run('render', EXAMPLE, '--out', jpg).status, 0);
  assert.equal(fs.readFileSync(webp).subarray(8, 12).toString(), 'WEBP');
  assert.deepEqual([...fs.readFileSync(jpg).subarray(0, 2)], [0xff, 0xd8]);
});

test('Polish letters change the picture (they draw, not empty boxes)', {skip}, () => {
  const spec = JSON.parse(fs.readFileSync(EXAMPLE, 'utf8'));
  spec.fonts = spec.fonts.map((f) => ({...f, file: path.join(ASSETS, 'engines/node_modules', f.file)}));
  const out = [];
  for (const text of ['Zazolc gesla jazn', 'Zażółć gęślą jaźń']) {
    spec.root.children[0].text = text;
    const file = path.join(scratch, `pl-${out.length}.json`);
    fs.writeFileSync(file, JSON.stringify(spec));
    const png = path.join(scratch, `pl-${out.length}.png`);
    assert.equal(run('render', file, '--out', png).status, 0);
    out.push(fs.readFileSync(png));
  }
  assert.ok(!out[0].equals(out[1]));
});

test('a bad output name and a missing install are reported', () => {
  const noExt = run('render', EXAMPLE, '--out', path.join(scratch, 'x.txt'));
  assert.equal(noExt.status, 2);
  assert.match(noExt.stderr, /\.png, \.webp or \.jpg/);
  const noPkg = run('render', EXAMPLE, '--out', path.join(scratch, 'x.png'), '--engines', scratch);
  assert.notEqual(noPkg.status, 0);
});
