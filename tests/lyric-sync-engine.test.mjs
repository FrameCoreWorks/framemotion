// The lyric-sync engine: timing is read and checked, pages cut on the beat grid, the single-line fonts lay out and
// compose Polish letters, the builder refuses a bad timing file, and through the renderer a frame does not depend
// on the frames drawn before it, words appear only once sung, and every look renders in 16:9 and 9:16.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {BUILDERS} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';
import {Lyrics, BeatGrid, makePages} from '../plugins/framemotion/skills/framemotion/assets/lyric-sync-engine/page/lyrics.mjs';
import {registerStrokeFont, strokeText, writtenLength, hasGlyph} from '../plugins/framemotion/skills/framemotion/assets/lyric-sync-engine/page/stroke.mjs';
import {layoutLine, layoutPoster, safeArea} from '../plugins/framemotion/skills/framemotion/assets/lyric-sync-engine/page/film.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
const ENGINE = path.resolve(ENGINES, '../lyric-sync-engine');
const DEMO = JSON.parse(fs.readFileSync(path.join(ENGINE, 'demo/timing.json'), 'utf8'));
const entry = JSON.parse(fs.readFileSync(path.join(ENGINES, 'engines.json'), 'utf8')).engines.find((e) => e.id === 'lyric-sync');
const modules = fs.existsSync(path.join(ENGINES, 'node_modules', 'three', 'package.json'));
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = !modules ? 'engines: npm ci in assets/engines first' : playwright ? false : 'engines: Playwright is not installed';

test('timing: words are read, checked and given per-character times', () => {
  const ly = new Lyrics(DEMO);
  assert.equal(ly.lines.length, 4);
  assert.equal(ly.lines[2].text, 'Każde słowo na swoim miejscu');
  assert.ok(Math.abs(Lyrics.wordProgress(ly.words[0], 0.7) - 0.5) < 1e-9);
  const times = Lyrics.charTimes(ly.lines[0]);
  assert.equal(times.length, ly.lines[0].text.length);
  assert.throws(() => new Lyrics({lines: []}), /no lines/);
  assert.throws(() => new Lyrics({lines: [{text: 'a b', words: [{text: 'a', start: 2, end: 3}, {text: 'b', start: 1, end: 2}]}]}), /starts before/);
  assert.throws(() => new Lyrics({lines: [{text: 'a', words: [{text: 'a', start: 2, end: 1}]}]}), /no valid start/);
});

test('beat grid: a tempo and first beat give beats and bars; pages cut on the last beat before a line', () => {
  const ly = new Lyrics(DEMO);
  const grid = new BeatGrid({bpm: 120, firstBeat: 0.5, until: 20});
  assert.ok(Math.abs(grid.timeOfBeat(grid.beatAt(3.3)) - 3.3) < 1e-9);
  assert.equal(grid.beatBefore(3.07), 3.0);
  assert.equal(grid.downbeatBefore(3.07), 2.5);
  const pages = makePages(ly, grid, {snap: 'beat'});
  assert.deepEqual(pages.map((p) => p.start), [0.5, 3.0, 5.5, 8.5]);
  for (let i = 0; i < pages.length; i++) {
    assert.ok(pages[i].start <= pages[i].line.words[0].start, 'never after the first word');
    if (i) assert.ok(pages[i].start >= pages[i - 1].line.end, 'never inside the previous line');
  }
  const bars = makePages(ly, grid, {snap: 'bar'});
  assert.ok(bars.every((p, i) => p.start <= p.line.words[0].start && (!i || p.start >= bars[i - 1].line.end)));
  assert.throws(() => new BeatGrid({}), /no beat grid/);
});

test('single-line fonts: layout, composed Polish letters and writing synced to the words', () => {
  registerStrokeFont('readable', fs.readFileSync(path.join(ENGINE, 'fonts/stroke/EMSReadability.svg'), 'utf8'));
  for (const ch of 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ„') assert.ok(hasGlyph('readable', ch), ch);
  const plain = strokeText('z', 'readable', 100), dotted = strokeText('ż', 'readable', 100);
  assert.equal(dotted.width, plain.width, 'a composed letter keeps the base advance');
  assert.ok(dotted.strokes.length > plain.strokes.length, 'and adds its mark');
  assert.ok(Math.min(...dotted.strokes.at(-1).map((p) => p.y)) < Math.min(...plain.strokes.flat().map((p) => p.y)), 'the dot sits above the letter');
  assert.deepEqual(strokeText('Zażółć', 'readable', 80).missing, []);
  assert.deepEqual(strokeText('日本', 'readable', 80).missing, ['日', '本']);
  const st = strokeText('word', 'readable', 100);
  const times = Lyrics.charTimes({words: [{w: 'word', start: 1, end: 2}]});
  assert.equal(writtenLength(st, times, 0.5), 0);
  assert.equal(writtenLength(st, times, 2.5), st.charRange.at(-1)[1]);
  const mid = writtenLength(st, times, 1.5);
  assert.ok(mid > 0 && mid < st.total);
});

test('layout: balanced rows inside the safe area; a line too long is refused', () => {
  const box = safeArea(1080, 1920);
  assert.ok(Math.abs(box.y - 0.14 * 1920) < 1e-6 && Math.abs(box.y + box.h - 0.65 * 1920) < 1e-6 && box.x === 90);
  const measure = (text, size) => text.length * size * 0.5;
  const words = 'then the page turns on the bar'.split(' ').map((w) => ({w}));
  const lay = layoutLine(words, box, measure, {maxSize: 140});
  for (const c of lay.cells) {
    assert.ok(c.x >= box.x - 1e-6 && c.x + c.w <= box.x + box.w + 1e-6);
    assert.ok(c.y - lay.size <= box.y + box.h && c.y >= box.y);
  }
  const rows = Math.max(...lay.cells.map((c) => c.row)) + 1;
  assert.ok(lay.cells.filter((c) => c.row === rows - 1).length > 1, 'no lone word on the last row');
  assert.throws(() => layoutLine([{w: 'x'.repeat(400)}], box, measure), /does not fit/);
});

test('poster setting: every row fills the measure inside the safe area, no row shouts down the rest', () => {
  const measure = (text, size) => text.length * size * 0.5;
  for (const box of [safeArea(1080, 1920), safeArea(1920, 1080)]) {
    for (const line of ['written', 'a pen of light', 'Every word lands on the beat', 'then the page turns on the bar and we go home']) {
      const lay = layoutPoster(line.split(' ').map((w) => ({w})), box, measure, {maxSize: 340});
      const sizes = [...new Set(lay.cells.map((c) => c.size))];
      assert.ok(Math.max(...sizes) / Math.min(...sizes) <= 2.1 + 1e-6);
      assert.equal(lay.cells.map((c) => c.word.w).join(' '), line);
      for (const c of lay.cells) assert.ok(c.x >= box.x - 1e-6 && c.x + c.w <= box.x + box.w + 1e-6 && c.y <= box.y + box.h && c.y - c.size * 0.8 >= box.y - 1e-6, `${c.word.w} in "${line}"`);
      if (lay.rows > 1) assert.ok(Math.max(...lay.cells.map((c) => c.x + c.w)) > box.x + box.w * 0.9 || lay.height > box.h * 0.9 || sizes.includes(340), 'the line fills the width or the height, or is as large as allowed');
    }
  }
  assert.throws(() => layoutPoster([{w: 'x'.repeat(400)}], safeArea(1080, 1920), measure, {maxSize: 340}), /does not fit/);
});

test('the builder copies only the timing file and refuses one without lines or beats', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lyric-sync-test-'));
  try {
    fs.writeFileSync(path.join(dir, 'nolines.json'), JSON.stringify({bpm: 120}));
    fs.writeFileSync(path.join(dir, 'nobeat.json'), JSON.stringify({lines: DEMO.lines}));
    await assert.rejects(BUILDERS.lyricsync(entry, ENGINES, {timing: path.join(dir, 'none.json')}), /no timing file/);
    await assert.rejects(BUILDERS.lyricsync(entry, ENGINES, {timing: path.join(dir, 'nolines.json')}), /no "lines"/);
    await assert.rejects(BUILDERS.lyricsync(entry, ENGINES, {timing: path.join(dir, 'nobeat.json')}), /no beat grid/);
    const built = await BUILDERS.lyricsync(entry, ENGINES, {font: 'anton'});
    try {
      assert.deepEqual(JSON.parse(fs.readFileSync(path.join(built.dir, 'timing.json'), 'utf8')).lines, DEMO.lines);
      assert.ok(fs.statSync(path.join(built.dir, 'fonts/fill/fill.ttf')).size > 1000);
      assert.equal(fs.readdirSync(path.join(built.dir, 'fonts/stroke')).filter((f) => f.endsWith('.svg')).length, 5);
    } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('lyric-sync: a frame does not depend on the frames drawn before it', {skip: browserSkip, timeout: 600000}, async () => {
  const seen = new Map();
  for (const frames of [[200, 75, 130], [75, 130, 200], [130]]) {
    const r = await kit.renderFrames('lyric-sync', {frames, params: {width: 480, height: 270}});
    assert.deepEqual(r.blocked, []);
    for (const f of r.frames) {
      assert.equal(f.deterministic, true, `frame ${f.frame} drawn twice`);
      if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame), `frame ${f.frame} after ${frames.join(', ')}`);
      else seen.set(f.frame, f.hash);
    }
  }
});

test('lyric-sync: words appear only once sung, and every look renders in 16:9 and 9:16', {skip: browserSkip, timeout: 900000}, async () => {
  // with the post layer off, a frame before the first word is the bare ground; the first word's frames are not
  const bare = await kit.renderFrames('lyric-sync', {frames: [5, 27], params: {width: 480, height: 270, look: 'pop', layers_off: ['post', 'stage']}, once: true});
  assert.ok(bare.frames[0].max - bare.frames[0].min <= 2, 'nothing before the first word (only the 1-level dither)');
  assert.ok(bare.frames[1].max - bare.frames[1].min > 50, 'the first word is drawn once sung');
  const looks = [{look: 'plotter'}, {look: 'pop', font: 'fraunces'}, {look: 'karaoke', uppercase: true, theme: 'paper'}, {look: 'plotter', stroke_font: 'script', theme: 'paper'}];
  for (const look of looks) {
    for (const [width, height] of [[480, 270], [270, 480]]) {
      const r = await kit.renderFrames('lyric-sync', {frames: [60, 180], params: {width, height, ...look}, once: true});
      for (const f of r.frames) assert.ok(f.max - f.min > 50, `${JSON.stringify(look)} ${width}x${height} frame ${f.frame} shows words`);
    }
  }
  const picture = path.join(ENGINES, '../library/papercut-explainer/upstream/library/papercut/public/bg/backdrops/cafe.jpg');
  const [plain, over] = await Promise.all([{}, {picture}].map((p) => kit.renderFrames('lyric-sync', {frames: [60], params: {width: 270, height: 480, look: 'pop', ...p}, once: true})));
  assert.notEqual(plain.frames[0].hash, over.frames[0].hash, 'the picture is behind the words');
  await assert.rejects(kit.renderFrames('lyric-sync', {frames: [0], params: {picture: '/none.jpg'}}), /no picture/);
  await assert.rejects(kit.renderFrames('lyric-sync', {frames: [0], params: {accent: 'orange'}}), /#rrggbb/);
  await assert.rejects(kit.renderFrames('lyric-sync', {frames: [0], params: {layers_off: ['sky']}}), /unknown layer/);
});
