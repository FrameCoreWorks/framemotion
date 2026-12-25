// FrameMotion's Stickman additions: word times from a voice take, reel captions text, and frames that do
// not depend on the order they are drawn in.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';

const ENGINE = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/stickman-engine');
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = playwright ? false : 'engines: Playwright is not installed';

/** The engine core and FrameMotion's reel.js in a bare context: enough for the voice cues. */
function loadSM() {
  const context = vm.createContext({console});
  context.globalThis = context;
  vm.runInContext(fs.readFileSync(path.join(ENGINE, 'engine/sm-core.js'), 'utf8'), context);
  context.SM.characters = {};
  vm.runInContext(fs.readFileSync(path.join(ENGINE, 'framemotion/reel.js'), 'utf8'), context);
  return context.SM;
}

test('measured word times replace the estimate, in order, with gaps filled', () => {
  const SM = loadSM();
  const vo = new SM.VoCues({vo: 'Zażółć gęślą jaźń, dzisiaj!', voStart: 0.2, voDuration: 2});
  const hits = SM.applyWordTimes(vo, [
    {word: ' Zażółć', start: 0.1, end: 0.5}, {word: 'gęślą', start: 0.6, end: 0.9}, {word: 'dzisiaj', start: 1.6, end: 2.1}]);
  assert.equal(hits, 3);
  assert.ok(Math.abs(vo.cue('gęślą') - 0.8) < 1e-9, 'a cue is the take time plus the voice start');
  assert.ok(Math.abs(vo.cue('dzisiaj') - 1.8) < 1e-9);
  const jazn = vo.cue('jaźń');
  assert.ok(jazn > vo.cue('gęślą') && jazn < vo.cue('dzisiaj'), 'an unmatched word sits between its neighbours');
  const chunks = vo.chunks(2);
  assert.ok(Math.abs(chunks[0].a - 0.3) < 1e-9 && Math.abs(chunks[0].b - 1.1) < 1e-9, 'captions follow the take');
});

test('reel caption text is lowercase, without punctuation or dashes, and keeps digits and Polish letters', () => {
  const SM = loadSM();
  assert.equal(SM.reelCaptionText('ŁÓDŹ — 25% „taniej”, naprawdę!'), 'łódź 25% taniej naprawdę');
});

test('a stickman frame does not depend on the frames drawn before it', {skip: browserSkip, timeout: 240000}, async () => {
  const first = await kit.renderFrames('stickman-reel', {frames: [0, 15, 30, 400], once: true});
  const back = await kit.renderFrames('stickman-reel', {frames: [400, 30, 0], once: true});
  const hash = (r, f) => r.frames.find((x) => x.frame === f).hash;
  for (const f of [0, 30, 400]) assert.equal(hash(first, f), hash(back, f), `frame ${f}`);
});

// Chromium left the running speed lines out of a scene drawn first in a fresh browser, so a render split between
// browsers lost them mid-film (found by the repeat sweep of 2026-12-22).
test('stickman-vertical: a frame inside a scene is the same drawn first or after another scene', {skip: browserSkip, timeout: 300000}, async () => {
  const first = await kit.renderFrames('stickman-vertical', {frames: [535], once: true});
  const after = await kit.renderFrames('stickman-vertical', {frames: [229, 535], once: true});
  // The numbers tell missing speed lines (mean moves) from a different edge of a stroke (it does not).
  const {hash: a, png: _a, ...alone} = first.frames[0];
  const {hash: b, png: _b, ...later} = after.frames[1];
  assert.equal(a, b, `drawn first ${JSON.stringify(alone)}, drawn later ${JSON.stringify(later)}`);
});

// The cause of the last failure of the test above, checked on every machine: a limb moved with translate3d becomes a
// texture turned on the emulated graphics card, and its edges then depend on what the browser drew before.
test('stickman figures move with plain 2D transforms', {skip: browserSkip, timeout: 120000}, async () => {
  const session = await kit.openEngine('stickman-vertical', {});
  try {
    const styles = await session.page.evaluate(async () => {
      await window.__framemotion.engine.seekFrame(535);
      return [...document.querySelectorAll('#root *')].map((el) => el.style?.transform ?? '').filter(Boolean);
    });
    assert.ok(styles.length > 5, 'the figure is moving');
    assert.deepEqual(styles.filter((t) => t.includes('3d')), []);
  } finally { await session.close(); }
});

test('a painted place stands behind the figures, moves with the camera, and only one scene grains the picture', {skip: browserSkip, timeout: 180000}, async () => {
  const session = await kit.openEngine('stickman-reel', {});
  try {
    const at = (f) => session.page.evaluate(async (frame) => {
      await window.__framemotion.engine.seekFrame(frame);
      const here = [...document.querySelectorAll('section.clip')].find((s) => s.style.visibility === 'visible');
      const grain = [...document.querySelectorAll('.sm-stage > svg')].filter((s) => s.querySelector('feTurbulence') && getComputedStyle(s).display !== 'none');
      return {planes: [...here.querySelectorAll('.sm-decor > g > g[transform]')].map((g) => g.getAttribute('transform')), grain: grain.length, own: grain.every((g) => here.contains(g))};
    }, f);
    const a = await at(10), b = await at(70);
    assert.ok(a.planes.length >= 4, 'several planes of depth');
    assert.notDeepEqual(a.planes, b.planes, 'the planes follow the camera');
    // a filter paints even in a hidden scene: the grain of every later scene once lay over the picture as grey fog
    assert.deepEqual([a.grain, a.own], [1, true]);
  } finally { await session.close(); }
  await assert.rejects(kit.renderFrames('stickman-hello', {frames: [0], params: {place: 'moon'}}), /place/);
});

test('short words never match a longer prefix, exact matches win the search window', () => {
  const SM = loadSM();
  const vo = new SM.VoCues({vo: 'a sun', voStart: 0, voDuration: 2});
  const take = ['and', 'a', 'sunset', 'sun'].map((word, i) => ({word, start: i / 2, end: i / 2 + .3}));
  assert.equal(SM.applyWordTimes(vo, take), 2);
  assert.equal(vo.words[0].a, .5);
  assert.equal(vo.words[1].a, 1.5);
});

test('crowded captions finish before the next onset and merge ties', () => {
  const SM = loadSM();
  function run(gap) {
    const chunks = [{text: 'one', a: 0, b: .05}, {text: 'two', a: gap, b: gap + .1}];
    const scene = {vo: {text: 'one two', chunks: () => chunks}, H: 900, W: 500, u: 1, _col: String,
      text: text => ({text, el: {style: {}}, in(t, _, d) { this.arrive = t + d; }, out(t, _, d) { this.leave = t; this.end = t + d; }})};
    return SM.Scene.prototype.reelCaptions.call(scene);
  }
  const [a] = run(.08);
  assert.ok(a.arrive <= a.leave + 1e-9 && a.end <= .08);
  assert.equal(run(0)[0].text, 'one two');
  assert.equal(run(.5)[0].end, .48);
});
