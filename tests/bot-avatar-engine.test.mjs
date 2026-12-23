// The Bot Avatar engine through FrameMotion's builder: bad films and settings stop the build with a clear message,
// beats land on the beat, a voice becomes an envelope, a frame is a pure function of its time in any order (flat,
// overlay and glass), and the web widget builds into one file that loads nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {BUILDERS} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';
import {resolveFilm, estimateEnvelope, wavEnvelope, ENVELOPE_RATE} from '../plugins/framemotion/skills/framemotion/assets/bot-avatar-engine/framemotion/cues.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
const AVATAR = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/bot-avatar-engine/framemotion/avatar.mjs');
const entries = JSON.parse(fs.readFileSync(path.join(ENGINES, 'engines.json'), 'utf8')).engines;
const entry = (id) => entries.find((e) => e.id === id);
const installed = fs.existsSync(path.join(ENGINES, 'node_modules/open-bot-avatar'));
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const packageSkip = installed ? false : 'engines: npm ci has not run';
const browserSkip = installed && playwright ? false : 'engines: npm ci or Playwright missing';
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-avatar-test-'));
test.after(() => fs.rmSync(scratch, {recursive: true, force: true}));

/** A mono 16-bit WAV: silence, then 0.5 s of a 220 Hz tone, then silence. */
function toneWav(file, seconds = 2, rate = 16000) {
  const n = seconds * rate, data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const t = i / rate, on = t >= 0.5 && t < 1.0;
    data.writeInt16LE(on ? Math.round(12000 * Math.sin(2 * Math.PI * 220 * t)) : 0, i * 2);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8); head.write('fmt ', 12);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([head, data]));
  return file;
}

test('films: beats resolve, cues are ordered, bad cues are named', () => {
  const r = resolveFilm({bpm: 120, first_beat: 0.5, cues: [{at: 3, state: 'done'}, {beat: 2, state: 'thinking'}]});
  assert.deepEqual(r.cues.map((c) => c.t), [1.5, 3]);
  assert.equal(r.seconds, 5);
  assert.throws(() => resolveFilm({cues: [{at: 1, state: 'dancing'}]}), /cue 1: state/);
  assert.throws(() => resolveFilm({cues: [{beat: 1, state: 'idle'}]}), /bpm/);
  assert.throws(() => resolveFilm({cues: [{at: 1, look: [2, 0]}]}), /look/);
  assert.throws(() => resolveFilm({cues: [{at: 1, say: 'hi'}]}), /talking/);
  assert.throws(() => resolveFilm({cues: [{at: 1, wobble: true}]}), /unknown key "wobble"/);
  assert.throws(() => resolveFilm({cues: []}), /cues/);
});

test('voice: a WAV becomes a loudness envelope; words give an estimated rhythm', () => {
  const env = wavEnvelope(fs.readFileSync(toneWav(path.join(scratch, 'tone.wav'))));
  assert.equal(env.length, 2 * ENVELOPE_RATE);
  const at = (s) => env[Math.round(s * ENVELOPE_RATE)];
  assert.equal(at(0.25), 0);
  assert.ok(at(0.75) > 0.9, `loud in the tone (${at(0.75)})`);
  assert.equal(at(1.5), 0);
  const cues = resolveFilm({cues: [{at: 1, state: 'talking', say: 'Hello there, friend.'}, {at: 3, state: 'idle'}]}).cues;
  const est = estimateEnvelope(cues, 4);
  const busy = est.slice(1 * ENVELOPE_RATE, 3 * ENVELOPE_RATE);
  assert.ok(Math.max(...busy) > 0.9 && busy.filter((v) => v > 0.5).length > 10, 'pulses while talking');
  assert.ok(est.slice(0, ENVELOPE_RATE).every((v) => v === 0) && est.slice(3 * ENVELOPE_RATE).every((v) => v === 0), 'silent outside the cue');
});

test('the builder stops on a missing film, avatar or voice and on bad settings', {skip: packageSkip}, async () => {
  const e = entry('bot-avatar');
  await assert.rejects(BUILDERS.botavatar(e, ENGINES, {film: 'no-such'}), /no film/);
  await assert.rejects(BUILDERS.botavatar(e, ENGINES, {avatar: 'unicorn'}), /no avatar "unicorn"/);
  await assert.rejects(BUILDERS.botavatar(e, ENGINES, {voice: 'no-such.wav'}), /no voice file/);
  await assert.rejects(BUILDERS.botavatar(e, ENGINES, {background: 'blue'}), /background is studio, none/);
  await assert.rejects(BUILDERS.botavatar(e, ENGINES, {color: 'red'}), /color is a #rrggbb/);
  await assert.rejects(BUILDERS.botavatar(e, ENGINES, {material: 'chrome'}), /material is clay, flat, glass or fluffy/);
  const bad = path.join(scratch, 'bad-avatar.json');
  fs.writeFileSync(bad, JSON.stringify({version: 1, id: 'x', name: 'X', body: {path: 'nonsense'}, eyes: {x: 50, y: 50, spacing: 10, scale: 1}}));
  await assert.rejects(BUILDERS.botavatar(e, ENGINES, {avatar: bad}), /not a valid definition/);
  const built = await BUILDERS.botavatar(entry('bot-avatar-reel'), ENGINES, {avatar: 'cat'});
  const page = fs.readFileSync(path.join(built.dir, built.page), 'utf8');
  assert.match(page, /renderFrameAt/);
  assert.match(page, /"id":"cat"/);
  assert.match(page, /"color":"#f8a01c"/, "the gallery's own colour when none is given");
  assert.match(page, /estimated from the words/);
  fs.rmSync(built.dir, {recursive: true, force: true});
});

for (const [id, orders, params] of [
  ['bot-avatar-reel', [[60, 140, 20], [20, 140, 60], [140]], {}],
  ['bot-avatar-reel', [[50, 100], [100, 50]], {background: 'none', voice: 'VOICE'}],
  ['bot-avatar', [[100, 240], [240, 100]], {material: 'glass'}],
  ['bot-avatar', [[100], [240, 100]], {material: 'flat'}]]) {
  const label = `${id}${params.background ? ' (overlay, voice)' : ''}${params.material ? ` (${params.material})` : ''}`;
  test(`${label}: a frame does not depend on the frames before it`, {skip: browserSkip, timeout: 900000}, async () => {
    const p = params.voice ? {...params, voice: toneWav(path.join(scratch, 'voice.wav'), 9)} : params;
    const seen = new Map();
    for (const frames of orders) {
      const r = await kit.renderFrames(id, {frames, once: true, params: p});
      assert.deepEqual(r.blocked, []);
      for (const f of r.frames) {
        assert.ok(!f.flat, `frame ${f.frame} is flat`);
        if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame), `frame ${f.frame} after ${frames.join(', ')}`);
        else seen.set(f.frame, f.hash);
      }
    }
  });
}

test('avatar.mjs: check validates a definition; widget writes one offline script and a page', {skip: packageSkip}, () => {
  const good = path.join(scratch, 'box.json');
  fs.writeFileSync(good, JSON.stringify({version: 1, id: 'box', name: 'Box', body: {path: 'M20 20 H80 V80 H20 Z'}, eyes: {x: 50, y: 46, spacing: 15, scale: 1}}));
  const ok = spawnSync(process.execPath, [AVATAR, 'check', good, '--svg', path.join(scratch, 'box.svg')], {encoding: 'utf8'});
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(fs.readFileSync(path.join(scratch, 'box.svg'), 'utf8'), /^<svg/);
  const badFile = path.join(scratch, 'nobody.json');
  fs.writeFileSync(badFile, '{"version": 2}');
  assert.equal(spawnSync(process.execPath, [AVATAR, 'check', badFile], {encoding: 'utf8'}).status, 1);
  const out = path.join(scratch, 'site');
  const w = spawnSync(process.execPath, [AVATAR, 'widget', '--out', out, '--avatar', good, '--material', 'glass'], {encoding: 'utf8', cwd: scratch});
  assert.equal(w.status, 0, w.stderr);
  const js = fs.readFileSync(path.join(out, 'bot-avatar.js'), 'utf8');
  assert.match(js, /MIT License, Copyright \(c\) 2026 Dominik Scholz/);
  assert.match(js, /FrameMotionBot/);
  assert.doesNotMatch(js, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(html, /"id":"box"/);
  assert.match(html, /"material":"glass"/);
  assert.equal((html.match(/<script src="/g) || []).length, 1, 'the page loads only bot-avatar.js');
});
