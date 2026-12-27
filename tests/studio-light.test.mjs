// Studio light (assets/engines/kit/light.mjs): what it may change in a picture and what it must leave alone.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const ENGINES = path.join(path.dirname(fileURLToPath(import.meta.url)), '../plugins/framemotion/skills/framemotion/assets/engines');
const kit = await import(path.join(ENGINES, 'kit/render-engine.mjs'));
const {LIGHT} = await import(path.join(ENGINES, 'kit/light.mjs'));
const skip = await kit.loadPlaywright().then(() => false, () => 'Playwright is not installed');
const lit = kit.registry().engines.filter((e) => e.light !== undefined);

test('only engines that ask for it get the light setting', () => {
  assert.ok(lit.length >= 10);
  for (const e of kit.registry().engines) {
    assert.equal(e.params?.light !== undefined && e.params.light.about.startsWith('studio light'), e.light !== undefined, e.id);
    if (e.light !== undefined) { assert.equal(e.params.light.default, e.light); assert.ok(!e.transparent, `${e.id}: a clear ground cannot be lit`); }
  }
});

test('skipping zero-weight light terms matches evaluating all of them on the same driver', {skip}, async (t) => {
  const {chromium} = await kit.loadPlaywright();
  const browser = await chromium.launch({args: kit.BROWSER_ARGS});
  t.after(() => browser.close());
  const page = await browser.newPage();
  // Compare every pixel to the full calculation, including at the edge of a wipe.
  let guards = 0;
  const full = LIGHT.replace(/if \((?:bright|dark) [^{}]+?\) \{/g, () => { guards++; return 'if (true) {'; });
  assert.equal(guards, 3);
  await page.evaluate(full);
  await page.evaluate(() => { window.reference = window.__fmLight; });
  await page.evaluate(LIGHT);
  const matches = await page.evaluate(() => {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = 127; c.height = 75;
    window.__fmLightAmount = 1;
    window.__fmMoment = {frame: 45, phase: 0.37};
    return ['#080716', '#fff9ec', '#898989'].map((ground) => {
      x.fillStyle = ground; x.fillRect(0, 0, c.width, c.height);
      const ramp = x.createLinearGradient(0, 0, c.width, 0);
      ramp.addColorStop(0, '#000'); ramp.addColorStop(1, '#fff');
      x.fillStyle = ramp; x.fillRect(0, 10, c.width, 25);
      x.fillStyle = '#ff6200'; x.fillRect(40, 20, 15, 40);
      const picture = (draw) => draw(c, c.width, c.height).toDataURL();
      return picture(window.__fmLight) === picture(window.reference);
    });
  });
  assert.deepEqual(matches, [true, true, true]);
});

test('cover lights the visible window and keeps the full-frame filtering at its edges', {skip}, async (t) => {
  const {chromium} = await kit.loadPlaywright();
  const browser = await chromium.launch({args: kit.BROWSER_ARGS});
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.evaluate(kit.COMPOSE + LIGHT);
  const results = await page.evaluate(() => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    const boxes = [], proto = WebGL2RenderingContext.prototype, draw = proto.drawArrays;
    proto.drawArrays = function (...args) {
      if (this.isEnabled(this.SCISSOR_TEST)) boxes.push([...this.getParameter(this.SCISSOR_BOX)]);
      return draw.apply(this, args);
    };
    const matches = [];
    for (const [w, h, width, height, x, y] of [[241, 95, 39, 85, 1, 0], [85, 243, 103, 34, 0, 0.23]]) {
      c.width = w; c.height = h;
      g.fillStyle = '#281433'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff4c0';
      for (let i = 0; i < w + h; i += 9) { g.fillRect(i, 0, 3, h); g.fillRect(0, i, w, 4); }
      const fit = {width, height, fit: 'cover', x, y};
      window.__fmLightAmount = 1;
      window.__fmFit = fit;
      const crop = window.__fmCompose(c, w, h).toDataURL();
      window.__fmFit = null;
      const whole = window.__fmCompose(c, w, h);
      window.__fmFit = fit;
      window.__fmLightAmount = 0;
      matches.push(crop === window.__fmCompose(whole, w, h).toDataURL());
    }
    return {boxes, matches};
  });
  assert.deepEqual(results.matches, [true, true]);
  assert.equal(results.boxes.length, 2);
  assert.ok(results.boxes[0][2] < 120 && results.boxes[1][3] < 120);
});

test('a lit frame repeats, whatever was drawn before it, and 0 turns the light off', {skip, timeout: 600000}, async () => {
  const seen = new Map();
  for (const frames of [[300, 60], [60, 300]]) {
    const r = await kit.renderFrames('launch-shapes', {frames});
    for (const f of r.frames) {
      assert.equal(f.deterministic, true);
      if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame)); else seen.set(f.frame, f.hash);
    }
  }
  const off = await kit.renderFrames('launch-shapes', {frames: [60, 300], params: {light: 0}, once: true});
  for (const f of off.frames) assert.notEqual(f.hash, seen.get(f.frame));
});

test('the light moves no edge: letters stand where the engine drew them and stay readable', {skip, timeout: 600000}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-light-'));
  try {
    const {chromium} = await kit.loadPlaywright();
    const file = async (light) => {
      const out = path.join(dir, String(light));
      await kit.renderFrames('launch-type', {frames: [230], params: {light}, out, once: true});
      return `data:image/png;base64,${fs.readFileSync(path.join(out, fs.readdirSync(out).find((f) => f.endsWith('.png')))).toString('base64')}`;
    };
    const [flat, room] = await Promise.all([file(0), file(1)]);
    const browser = await chromium.launch({args: kit.BROWSER_ARGS});
    try {
      const page = await browser.newPage();
      const {moved, letters, ground} = await page.evaluate(async (urls) => {
        const [a, b] = await Promise.all(urls.map(async (url) => {
          const img = new Image(); img.src = url; await img.decode();
          const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
          const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data;
        }));
        const l = (d, i) => Math.max(d[i], d[i + 1], d[i + 2]);
        let moved = 0, letters = 255, ground = 0;
        for (let i = 0; i < a.length; i += 4) {
          if (l(a, i) > 200 && l(b, i) < 150) moved++;
          if (l(a, i) < 20) { ground = Math.max(ground, l(b, i)); if (l(b, i) > 150) moved++; }
          if (l(a, i) > 240) letters = Math.min(letters, l(b, i));
        }
        return {moved, letters, ground};
      }, [flat, room]);
      assert.equal(moved, 0);
      assert.ok(letters - ground > 60, `the dimmest letter (${letters}) stays clear of the brightest ground (${ground})`);
    } finally { await browser.close(); }
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
