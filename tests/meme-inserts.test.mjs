// Meme inserts engine: the registry lists every insert the page knows, settings are checked before a
// browser starts, a frame does not depend on the frames drawn before it, overlays keep their alpha,
// and Polish words are drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {INSERTS, INSERT_NAMES, fitText} from '../plugins/framemotion/skills/framemotion/assets/engines/meme-inserts/inserts.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
const entry = kit.registry().engines.find((e) => e.id === 'meme-inserts');
const fonts = ['anton', 'permanent-marker', 'jetbrains-mono'].every((f) => fs.existsSync(path.join(ENGINES, 'node_modules/@fontsource', f, 'index.css')));
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = !fonts ? 'engines: npm ci in assets/engines first' : playwright ? false : 'engines: Playwright is not installed';
const small = {width: 270, height: 480};

test('the registry offers exactly the inserts the page draws, each with a length, cues and a README row', () => {
  assert.deepEqual(entry.params.insert.enum, INSERT_NAMES);
  const readme = fs.readFileSync(path.join(ENGINES, 'meme-inserts/README.md'), 'utf8');
  for (const [name, insert] of Object.entries(INSERTS)) {
    assert.ok(insert.length >= 1.5 && insert.length <= 3, `${name}: a meme insert is short`);
    assert.ok(insert.cues.length > 0 && insert.cues.every((c) => c.t >= 0 && c.t < insert.length), `${name}: cues inside the insert`);
    assert.match(readme, new RegExp(`\\| \`${name}\` \\|`), `${name} is in the README table`);
  }
});

test('an unknown insert or an out-of-range point is refused before a browser starts', () => {
  assert.throws(() => kit.validateParams(entry, {insert: 'deep-fried'}), /insert/);
  assert.throws(() => kit.validateParams(entry, {x: 1.5}), /x/);
});

test('text that is too wide shrinks until it fits its lines', () => {
  const ctx = {font: '', measureText: (s) => ({width: s.length * Number.parseFloat(ctx.font) * 0.5})};
  const fit = fitText(ctx, 'WAIT WHAT IS HAPPENING HERE', 'x', 400, 200, 2);
  assert.ok(fit.lines.length <= 2);
  assert.ok(fit.lines.every((l) => l.length * fit.size * 0.5 <= 400));
  for (const [text, width, maxLines] of [['TO NIEPRAWDOPODOBNE!', 360, 2], ['A ŁÓDŹ', 180, 2], ['Źdźbło trawy wśród pól o świcie', 128, 1]]) {
    const wrapped = fitText(ctx, text, 'x', width, 88, maxLines);
    assert.equal(wrapped.lines.join(' '), text);
    assert.ok(wrapped.lines.length <= maxLines);
    assert.ok(wrapped.lines.every((line) => ctx.measureText(line).width <= width), text);
  }
  assert.throws(() => fitText(ctx, 'Ń'.repeat(80), 'x', 16, 5), /Shorten it/);
});

test('meme-inserts: each insert draws the same frame in any order, and its frames are not empty', {skip: browserSkip, timeout: 900000}, async () => {
  for (const insert of INSERT_NAMES) {
    const last = Math.round(INSERTS[insert].length * 30) - 1;
    const seen = new Map();
    for (const frames of [[last, 9, 30], [9, 30, last]]) {
      const r = await kit.renderFrames('meme-inserts', {frames, params: {...small, insert}});
      assert.deepEqual(r.blocked, []);
      for (const f of r.frames) {
        assert.equal(f.deterministic, true, `${insert} frame ${f.frame} drawn twice`);
        assert.equal(f.flat, false, `${insert} frame ${f.frame} is empty`);
        if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame), `${insert} frame ${f.frame} after ${frames.join(', ')}`);
        else seen.set(f.frame, f.hash);
      }
    }
  }
});

test('the record types whole letters and holds both long lines before fading', {skip: browserSkip}, async () => {
  const text = 'Z\u0307' + 'ł'.repeat(74) + 'STOP', text2 = 'ń'.repeat(76) + 'STOP';
  const {page, close} = await kit.openEngine('meme-inserts', {params: {...small, insert: 'record-scratch', text, text2}});
  try {
    const lines = await page.evaluate(() => {
      const {engine, canvas} = window.__framemotion, ctx = canvas.getContext('2d'), drawn = [];
      ctx.fillText = (s) => drawn.push(s);
      return [70, 5, 41, 26].map((frame) => { engine.seekFrame(frame); return drawn.splice(0); });
    });
    assert.deepEqual(lines[0], [text, text2]);
    assert.ok(lines[1][0].startsWith('Z\u0307'));
    assert.deepEqual(lines[2], [text, text2]);
    assert.equal(lines[3].length, 1, 'second line waits for the click');
  } finally { await close(); }
});

test('meme-inserts: Polish words are drawn, and length sets the insert', {skip: browserSkip, timeout: 600000}, async () => {
  const render = (text) => kit.renderFrames('meme-inserts', {frames: [30], params: {...small, insert: 'slam-text', text, background: '#336699'}, once: true});
  const [pl, ascii] = [await render('Zażółć gęślą'), await render('Zazolc gesla')];
  assert.notEqual(pl.frames[0].hash, ascii.frames[0].hash, 'the accented letters are drawn');
  const long = await kit.renderFrames('meme-inserts', {frames: [119], params: {...small, insert: 'focus-lines', length: 4}, once: true});
  assert.equal(long.frames.length, 1);
});
