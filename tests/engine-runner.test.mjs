// The shared engine renderer: offline routing, safe file serving and frame checks.
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {BUILDERS} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';

const {ENGINES_ROOT, isEngineUrl, resolveInside} = kit;
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = playwright ? false : 'engines: Playwright is not installed';

test('only the engines origin itself counts as local', () => {
  assert.equal(isEngineUrl('http://framemotion.local/photoreal/lens.mjs'), true);
  for (const url of ['http://framemotion.local.example.com/x', 'http://framemotion.local:8080/x',
    'https://framemotion.local/x', 'ws://framemotion.local/x', 'http://user@evil.test/', 'not a url', 'data:text/plain,x']) {
    assert.equal(isEngineUrl(url), false, url);
  }
});

test('file serving refuses traversal, malformed escapes and symlinks that leave the folder', (t) => {
  assert.equal(resolveInside(ENGINES_ROOT, '/../../SKILL.md'), null);
  assert.equal(resolveInside(ENGINES_ROOT, '/%2e%2e/%2e%2e/SKILL.md'), null);
  assert.equal(resolveInside(ENGINES_ROOT, '/%E0%A4%A'), null, 'a malformed escape is a 404, not a crash');
  assert.equal(resolveInside(ENGINES_ROOT, '/kit/%00x'), null);
  assert.equal(resolveInside(ENGINES_ROOT, '/photoreal/lens.mjs'), path.join(fs.realpathSync(ENGINES_ROOT), 'photoreal/lens.mjs'));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-root-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  fs.writeFileSync(path.join(root, 'inside.txt'), 'ok');
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-outside-'));
  t.after(() => fs.rmSync(outside, {recursive: true, force: true}));
  fs.writeFileSync(path.join(outside, 'secret.txt'), 'no');
  fs.symlinkSync(path.join(outside, 'secret.txt'), path.join(root, 'outside.txt'));
  assert.equal(resolveInside(root, '/outside.txt'), null);
  // Audit 2026-11-29 (F-05): a symlink whose target does not exist (on macOS /etc/hostname is absent) is refused too.
  fs.symlinkSync(path.join(outside, 'missing.txt'), path.join(root, 'dangling.txt'));
  assert.equal(resolveInside(root, '/dangling.txt'), null);
  assert.equal(resolveInside(root, '/inside.txt'), path.join(fs.realpathSync(root), 'inside.txt'));
});

/** A throwaway engines folder: the kit copied in, plus small canvas engines written by the test. */
function fixtureRoot(t, engines) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-engines-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  fs.cpSync(path.join(ENGINES_ROOT, 'kit'), path.join(root, 'kit'), {recursive: true});
  const entries = [];
  for (const [id, seekBody] of Object.entries(engines)) {
    fs.mkdirSync(path.join(root, id));
    fs.writeFileSync(path.join(root, id, 'index.html'), `<!doctype html><canvas id="c" width="64" height="64"></canvas>
<script type="module">
import {defineEngine} from '/kit/engine-kit.mjs';
const canvas = document.getElementById('c'), g = canvas.getContext('2d');
const engine = defineEngine({id: '${id}', width: 64, height: 64, fps: 10, duration: 1, seek(t) { ${seekBody} }});
window.__framemotion = {engine, canvas, ready: true};
</script>`);
    entries.push({id, page: `${id}/index.html`, size: {width: 64, height: 64}, fps: 10, duration: 1});
  }
  fs.writeFileSync(path.join(root, 'engines.json'), JSON.stringify({schema: 'framemotion-engines/1', engines: entries}));
  return root;
}

const drawRamp = `g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.fillRect(0, 0, 8 + Math.round(t * 50), 64);`;

test('a film reuses Chromium with isolated pages and retires incompatible idle browsers', {skip: browserSkip, timeout: 120000}, async (t) => {
  const root = fixtureRoot(t, {first: drawRamp, second: drawRamp, cpu: drawRamp});
  const file = path.join(root, 'engines.json');
  const reg = JSON.parse(fs.readFileSync(file, 'utf8'));
  reg.engines[2].raster = 'cpu';
  fs.writeFileSync(file, JSON.stringify(reg));
  let last;
  await assert.rejects(kit.withBrowsers(async (browsers) => {
    const open = (id) => kit.openEngine(id, {root, browsers});
    const [a, b] = await Promise.all([open('first'), open('second')]);
    assert.equal(a.browser, b.browser);
    assert.notEqual(a.page.context(), b.page.context());
    await a.page.evaluate(() => localStorage.setItem('title', 'first'));
    assert.equal(await b.page.evaluate(() => localStorage.getItem('title')), null);
    await a.close();
    await a.close();
    assert.equal(await b.page.evaluate(() => window.__framemotion.engine.id), 'second');
    const cpu = await open('cpu');
    assert.notEqual(cpu.browser, b.browser);
    assert.ok(b.browser.isConnected());
    await cpu.close();
    assert.ok(!cpu.browser.isConnected());
    await b.close();
    const again = await open('first');
    assert.equal(again.browser, b.browser);
    assert.equal(await again.page.evaluate(() => localStorage.getItem('title')), null);
    await again.close();
    const next = await open('cpu');
    assert.ok(!b.browser.isConnected());
    last = next.browser;
    throw new Error('film interrupted');
  }), /film interrupted/);
  assert.ok(!last.isConnected(), 'interrupted films leave no process running');
});

test('nothing leaves the page: lookalike hosts, other ports and WebSockets all fail', {skip: browserSkip, timeout: 120000}, async (t) => {
  const root = fixtureRoot(t, {'net-probe': drawRamp});
  const {page, close} = await kit.openEngine('net-probe', {root});
  try {
    const result = await page.evaluate(async () => {
      const tryFetch = (url) => fetch(url).then((r) => `status ${r.status}`, () => 'blocked');
      const trySocket = (url) => new Promise((resolve) => {
        let ws;
        try { ws = new WebSocket(url); } catch { resolve('blocked'); return; }
        ws.onopen = () => resolve('open');
        ws.onerror = () => resolve('blocked');
        ws.onclose = () => resolve('blocked');
        setTimeout(() => resolve('timeout'), 5000);
      });
      return {
        own: await tryFetch('/engines.json'),
        lookalike: await tryFetch('http://framemotion.local.example.com/x'),
        port: await tryFetch('http://framemotion.local:8080/x'),
        https: await tryFetch('https://example.com/'),
        socket: await trySocket('ws://example.com/'),
        ownSocket: await trySocket('ws://framemotion.local/'),
        beacon: navigator.sendBeacon('https://example.com/b', 'x'),
      };
    });
    assert.equal(result.own, 'status 200', 'the engines folder itself is served');
    for (const key of ['lookalike', 'port', 'https', 'socket', 'ownSocket']) assert.equal(result[key], 'blocked', `${key}: ${result[key]}`);
  } finally { await close(); }
});

test('the runner fails on an error after start and flags a flat frame', {skip: browserSkip, timeout: 120000}, async (t) => {
  const root = fixtureRoot(t, {
    'late-error': `${drawRamp} if (t > 0.5) throw new Error('boom at ' + t);`,
    'async-error': `${drawRamp} if (t > 0.5) setTimeout(() => { throw new Error('async boom'); }, 0);`,
    'flat-frame': `g.fillStyle = '#336'; g.fillRect(0, 0, 64, 64);`,
    'good-ramp': drawRamp,
    'missing-file': `${drawRamp} if (t > 0.5 && !window.asked) { window.asked = true; const img = new Image(); img.src = '/missing-file/logo.png'; }`,
  });
  await assert.rejects(kit.renderFrames('late-error', {root, frames: [0, 9]}), /boom at 0\.9/);
  await assert.rejects(kit.renderFrames('async-error', {root, frames: [0, 9, 0]}), /async boom/);
  await assert.rejects(kit.renderFrames('missing-file', {root, frames: [0, 9, 0]}), /404 \/missing-file\/logo\.png/);
  const flat = await kit.renderFrames('flat-frame', {root, frames: [0]});
  assert.equal(flat.frames[0].flat, true);
  const good = await kit.renderFrames('good-ramp', {root, frames: [0, 9]});
  assert.ok(good.frames.every((f) => f.deterministic && !f.flat));
});

test('the repeat check draws every frame again after a different one', () => {
  assert.deepEqual(kit.repeatPlan([0, 30, 59], 60), [{at: 1}, {at: 0}, {at: 2}]);
  assert.deepEqual(kit.repeatPlan([30], 60), [{at: 0, via: 0}]);
  assert.deepEqual(kit.repeatPlan([0], 60), [{at: 0, via: 30}]);
  assert.deepEqual(kit.repeatPlan([0], 1), [{at: 0}], 'a one-frame film has nothing to put in between');
  const all = kit.repeatPlan(Array.from({length: 300}, (_, i) => i), 300);
  assert.equal(all.length, kit.REPEAT_LIMIT);
  assert.equal(all.at(-1).at, 299);
});

test('state left over from another frame is caught, also for one frame and for a whole film', {skip: browserSkip, timeout: 120000}, async (t) => {
  // Draws the same picture twice in a row, but a frame drawn after a later one keeps that one's mark.
  const root = fixtureRoot(t, {'left-over': `${drawRamp} window.seen = Math.max(window.seen ?? 0, t); g.fillStyle = '#f00'; g.fillRect(0, 60, Math.round(window.seen * 60), 4);`});
  for (const frames of [[2, 9], [0], 'all']) {
    const report = await kit.renderFrames('left-over', {root, frames});
    assert.ok(report.frames.some((f) => f.deterministic === false), `frames ${frames}`);
  }
});

test('the runner refuses a page whose engine differs from its registry entry', {skip: browserSkip, timeout: 120000}, async (t) => {
  const root = fixtureRoot(t, {'size-check': drawRamp});
  const registryFile = path.join(root, 'engines.json');
  const reg = JSON.parse(fs.readFileSync(registryFile, 'utf8'));
  reg.engines[0].fps = 24;
  fs.writeFileSync(registryFile, JSON.stringify(reg));
  await assert.rejects(kit.renderFrames('size-check', {root, frames: [0]}), /fps 10 differs from registry 24/);
});

test('engine settings are checked against the registry before a browser starts', () => {
  const entry = kit.registry().engines.find((e) => e.id === 'photoreal-demo');
  assert.doesNotThrow(() => kit.validateParams(entry, {samples: 32, aperture: 0, width: 270, height: 480}));
  assert.throws(() => kit.validateParams(entry, {sampels: 32}), /no setting "sampels"/);
  assert.throws(() => kit.validateParams(entry, {samples: 1.5}), TypeError);
  assert.throws(() => kit.validateParams(entry, {samples: 100000}), RangeError);
  assert.throws(() => kit.validateParams(entry, {width: 4}), RangeError);
  assert.throws(() => kit.validateParams(entry, []), TypeError);
});

test('an engine whose renderFrame draws later is captured after it has drawn', {skip: browserSkip, timeout: 120000}, async (t) => {
  const root = fixtureRoot(t, {});
  fs.mkdirSync(path.join(root, 'slow-draw'));
  fs.writeFileSync(path.join(root, 'slow-draw', 'index.html'), `<!doctype html><canvas id="c" width="64" height="64"></canvas>
<script>
const g = document.getElementById('c').getContext('2d');
window.renderFrame = async (t) => {
  await new Promise((r) => setTimeout(r, 30));   // a font or image that loads first, like a kaventro film
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.fillRect(0, 0, 8 + Math.round(t * 50), 64);
};
</script>`);
  const registryFile = path.join(root, 'engines.json');
  const reg = JSON.parse(fs.readFileSync(registryFile, 'utf8'));
  reg.engines.push({id: 'slow-draw', page: 'slow-draw/index.html', adapter: 'renderFrame', capture: '#c', size: {width: 64, height: 64}, fps: 10, duration: 1});
  fs.writeFileSync(registryFile, JSON.stringify(reg));
  const report = await kit.renderFrames('slow-draw', {root, frames: [0, 5, 9]});
  for (const f of report.frames) assert.ok(f.mean > 20 && !f.flat, `frame ${f.frame} was captured before it was drawn (mean ${f.mean})`);
  assert.ok(report.frames[2].mean > report.frames[0].mean);
});

test('a request outside the engines folder fails the render unless the entry allows it', {skip: browserSkip, timeout: 120000}, async (t) => {
  const asks = `${drawRamp} if (!window.asked) { window.asked = true; const s = document.createElement('script'); s.src = 'https://cdn.example.com/lib.js'; document.head.append(s); }`;
  const root = fixtureRoot(t, {'asks-outside': asks});
  await assert.rejects(kit.renderFrames('asks-outside', {root, frames: [0]}), /asked for files outside.*cdn\.example\.com\/lib\.js/);
  const registryFile = path.join(root, 'engines.json');
  const reg = JSON.parse(fs.readFileSync(registryFile, 'utf8'));
  reg.engines[0].allowed_blocked = ['https://cdn.example.com/lib.js'];
  fs.writeFileSync(registryFile, JSON.stringify(reg));
  const report = await kit.renderFrames('asks-outside', {root, frames: [0]});
  assert.deepEqual(report.blocked, ['https://cdn.example.com/lib.js']);
});

test('a missing local picture requested on the last draw fails even in a single pass', {skip: browserSkip, timeout: 120000}, async (t) => {
  const root = fixtureRoot(t, {'missing-last': `${drawRamp} if (t > 0.8) new Image().src = '/last-picture.png';`});
  await assert.rejects(kit.renderFrames('missing-last', {root, frames: [0, 9], once: true}), /404 .*last-picture\.png/);
});

/** The first pixel of a PNG and its colour type (6 = RGBA), read without an image library. */
function firstPixel(file) {
  const png = fs.readFileSync(file);
  const colourType = png[25];
  const chunks = [];
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at), type = png.toString('ascii', at + 4, at + 8);
    if (type === 'IDAT') chunks.push(png.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(chunks));
  return {colourType, rgba: [...raw.subarray(1, 5)]};   // every PNG filter leaves the first pixel of row 0 as is
}

test('transparent Torph keeps the letters and leaves the corners clear in the saved PNG', {skip: browserSkip, timeout: 120000}, async (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-letters-'));
  t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  for (const style of [{style: 'letters'}, {finish: 'metal'}, {finish: 'gloss'}, {finish: 'flat'}]) {
    const params = {...style, width: 181, height: 321, background: 'transparent', words: ['Źdźbło', 'Żółć']};
    const report = await kit.renderFrames('torph-text', {params, frames: [34], out, once: true});
    assert.ok(!report.frames[0].flat, 'the word is visible');
    const {colourType, rgba} = firstPixel(path.join(out, 'torph-text-00034.png'));
    assert.equal(colourType, 6);
    assert.equal(rgba[3], 0);
  }
});

test('the kaventro overlay film is captured with a transparent background', {skip: browserSkip, timeout: 180000}, async (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-overlay-'));
  t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  const report = await kit.renderFrames('kaventro-overlay', {frames: [240], out, once: true});
  assert.ok(!report.frames[0].flat, 'the lower third is drawn');
  const {colourType, rgba} = firstPixel(path.join(out, 'kaventro-overlay-00240.png'));
  assert.equal(colourType, 6, 'PNG with an alpha channel');
  assert.equal(rgba[3], 0, 'the corner is fully transparent (no preview checkerboard)');
});

test('bundled engines render from a workspace copy when their folders sit next to engines', {skip: browserSkip, timeout: 240000}, async (t) => {
  const assets = path.dirname(ENGINES_ROOT);
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-workspace-'));
  t.after(() => fs.rmSync(workspace, {recursive: true, force: true}));
  const engines = path.join(workspace, 'engines');
  fs.cpSync(ENGINES_ROOT, engines, {recursive: true, filter: (src) => !src.split(path.sep).includes('node_modules')});
  fs.symlinkSync(path.join(ENGINES_ROOT, 'node_modules'), path.join(engines, 'node_modules'));   // a workspace has run npm ci
  for (const name of ['kaventro-engine', 'hairline', 'anatomy-engine']) fs.cpSync(path.join(assets, name), path.join(workspace, name), {recursive: true});
  for (const [id, frame] of [['kaventro-blank', 360], ['hairline-spice-rack', 120], ['anatomy-svg', 119]]) {
    const report = await kit.renderFrames(id, {root: engines, frames: [frame], once: true});
    assert.ok(!report.frames[0].flat, `${id} draws from the workspace copy`);
  }
  fs.rmSync(path.join(workspace, 'kaventro-engine'), {recursive: true});
  await assert.rejects(kit.renderFrames('kaventro-blank', {root: engines, frames: [0], once: true}), /needs the folder "kaventro-engine" next to "engines"/);
});

test('the stickman engine shows one clip at a time and repeats every frame', {skip: browserSkip, timeout: 240000}, async () => {
  // Frames inside four clips of the reel sample (hook, steam, mechanism) and the very last frame.
  const report = await kit.renderFrames('stickman-reel', {frames: [30, 400, 900, 1214]});
  for (const f of report.frames) {
    assert.ok(f.deterministic, `frame ${f.frame} repeats byte for byte`);
    assert.ok(!f.flat, `frame ${f.frame} is drawn`);
  }
  assert.equal(new Set(report.frames.map((f) => f.hash)).size, 4, 'each clip shows its own scene');
});

test('a teardown frame repeats and does not depend on the frames drawn before it', {skip: browserSkip, timeout: 240000}, async () => {
  // The watch sample: assembled, labelled and exploded, the board out under its own camera, closed.
  const forward = await kit.renderFrames('teardown-watch', {frames: [0, 120, 210, 323]});
  for (const f of forward.frames) {
    assert.ok(f.deterministic, `frame ${f.frame} repeats byte for byte`);
    assert.ok(!f.flat, `frame ${f.frame} is drawn`);
  }
  assert.equal(new Set(forward.frames.map((f) => f.hash)).size, 4);
  const back = await kit.renderFrames('teardown-watch', {frames: [323, 210, 120, 0], once: true});
  const hash = (r) => Object.fromEntries(r.frames.map((f) => [f.frame, f.hash]));
  assert.deepEqual(hash(back), hash(forward));
});

test('a launch film draws Polish letters and its frames do not depend on the frames drawn before it', {skip: browserSkip || (process.env.CI ? 'KNOWN-CI-ONLY (owner-approved 2026-11-18): differs on the GitHub runner, passes locally; fix tracked in its own PR. Runs everywhere else.' : false), timeout: 240000}, async () => {
  // FrameMotion's Polish sample of the kinetic type style at 9:16: the lockup, the hook with Ł and Ż, Ś, the lockup again.
  const forward = await kit.renderFrames('launch-type-pl', {frames: [0, 131, 348, 479]});
  for (const f of forward.frames) {
    assert.ok(f.deterministic, `frame ${f.frame} repeats byte for byte`);
    assert.ok(!f.flat, `frame ${f.frame} is drawn`);
  }
  assert.equal(forward.engine.width, 1080);
  assert.equal(forward.engine.height, 1920);
  assert.deepEqual(forward.critique.filter((c) => c.status === 'FAIL'), [], 'the engine\'s own check passes (letter gaps, margins, loop)');
  const back = await kit.renderFrames('launch-type-pl', {frames: [479, 348, 131, 0], once: true});
  const hash = (r) => Object.fromEntries(r.frames.map((f) => [f.frame, f.hash]));
  assert.deepEqual(hash(back), hash(forward));
});

test('the accent in DZIŚ clears GOTOWE in square, portrait and wide Polish launch films', {skip: browserSkip, timeout: 180000}, async () => {
  for (const [width, height] of [[224, 224], [180, 225], [320, 180]]) {
    const r = await kit.renderFrames('launch-type-pl', {frames: [348], params: {width, height, light: 0}, once: true});
    assert.deepEqual(r.critique.filter((c) => c.status === 'FAIL' || c.name.startsWith('cramped: READY / TODAY')), [], `${width}x${height}`);
    assert.ok(!r.frames[0].flat);
  }
});

test('the cartoon stage stays balanced at 4:5', {skip: browserSkip, timeout: 120000}, async () => {
  const r = await kit.renderFrames('launch-cartoon', {frames: [146], params: {width: 180, height: 225, light: 0}, once: true});
  assert.deepEqual(r.critique.filter((c) => c.status === 'FAIL' || c.name === 'composition'), []);
  assert.ok(!r.frames[0].flat);
});

test('the launch-particles camera keeps a fitted name inside the live area', {skip: browserSkip, timeout: 120000}, async () => {
  const r = await kit.renderFrames('launch-particles', {frames: [190], params: {width: 180, height: 320, light: 0, replace: {ACME: 'KROPLA'}}, once: true});
  assert.deepEqual(r.critique.filter((c) => c.status === 'FAIL'), []);
  assert.ok(!r.frames[0].flat);
});

test('the 4:5 lower third keeps the name, role and sample tag clear of the feed controls', {skip: browserSkip, timeout: 120000}, async () => {
  const r = await kit.renderFrames('launch-overlays', {frames: [120], params: {width: 240, height: 300}, once: true});
  assert.deepEqual(r.critique, []);
  assert.ok(!r.frames[0].flat);
});

test('long portrait chart headings leave the right margin clear', {skip: browserSkip, timeout: 120000}, async () => {
  const replace = {'CUPS PER DAY': 'FILIŻANKI DZIENNIE', 'OAT MILK LEADS.': 'OWSIANE PROWADZI.'};
  const params = {width: 180, height: 320, light: 0, replace};
  const r = await kit.renderFrames('launch-charts', {frames: [320, 514], params, once: true});
  assert.deepEqual(r.critique.filter((c) => c.status === 'FAIL'), []);
  assert.ok(r.frames.every(f => !f.flat));
});

test('the launch card fits pasted names using the actual gaps between letters', {skip: browserSkip, timeout: 120000}, async () => {
  for (const word of ['ŻÓŁĆ', 'READY']) {
    const r = await kit.renderFrames('launch-type', {frames: [456], params: {width: 224, height: 224, light: 0, replace: {ACME: word}}, once: true});
    assert.deepEqual(r.critique.filter((c) => c.status === 'FAIL'), [], word);
    assert.ok(!r.frames[0].flat);
  }
});

test('a longer launch name settles before the last frame of the loop', {skip: browserSkip, timeout: 120000}, async () => {
  const params = {width: 320, height: 180, light: 0, replace: {ACME: 'THE MORNING AFTER'}};
  const r = await kit.renderFrames('launch-type', {frames: [0, 479], params, once: true});
  assert.deepEqual(r.critique.filter(c => c.status === 'FAIL'), []);
  assert.equal(r.frames[0].hash, r.frames[1].hash);
});

test('a fitted launch title leaves room for hinted glyphs', {skip: browserSkip, timeout: 120000}, async () => {
  const params = {width: 224, height: 224, light: 0, replace: {ACME: 'VA VA VA'}};
  const r = await kit.renderFrames('launch-type', {frames: [0], params, once: true});
  assert.deepEqual(r.critique.filter(c => c.status === 'FAIL'), []);
  assert.ok(!r.frames[0].flat);
});

test('short launch edits leave room for accents, the next line and the credit', {skip: browserSkip, timeout: 120000}, async () => {
  for (const [id, width, height, frame, replace] of [
    ['launch-type-pl', 224, 224, 339, {GOTOWE: 'JUŻ', 'DZIŚ.': 'TU.'}],
    ['launch-type', 224, 224, 340, {READY: 'PĄK'}],
    ['launch-type', 320, 180, 235, {'MORNING.': 'Hej'}],
    ['launch-type', 180, 320, 340, {READY: 'g', 'TODAY.': 'y'}],
  ]) {
    const params = {width, height, light: 0, replace};
    const r = await kit.renderFrames(id, {frames: [frame], params, once: true});
    assert.deepEqual(r.critique.filter(c => c.status === 'FAIL' || /^cramped: (READY|MORNING) /.test(c.name)), [], JSON.stringify(replace));
    assert.ok(!r.frames[0].flat);
  }
});

test('a launch card can omit the URL while the wipe still needs a word', {skip: browserSkip, timeout: 120000}, async () => {
  const render = replace => kit.renderFrames('launch-type', {
    frames: [0, 479], params: {width: 320, height: 180, light: 0, replace}, once: true,
  });
  const r = await render({'EXAMPLE.COM': ''});
  assert.deepEqual(r.critique.filter(c => c.status === 'FAIL'), []);
  assert.ok(!r.frames[0].flat);
  assert.equal(r.frames[0].hash, r.frames[1].hash);
  await assert.rejects(render({'MORNING.': ''}), /word for the wipe/);
  await assert.rejects(render({'READY': '', 'TODAY.': ''}), /Keep a line of text/);
});

test('the two upstream launch demos that fill the measure stay inside the live area with no allowance', {skip: browserSkip, timeout: 240000}, async () => {
  // On Linux Chromium hinted ink comes out ~1.5-2.5 px wider than the fit expects; the registry's build edits
  // set SORTED and TOTAL 8 px narrower than the measure, so their own check passes without critique_allowed.
  const films = kit.registry().engines.filter((e) => e.build?.tool === 'launch');
  assert.deepEqual(films.filter((e) => e.critique_allowed).map((e) => e.id), [], 'no launch film needs a critique allowance');
  for (const id of ['launch-type', 'launch-charts']) {
    const report = await kit.renderFrames(id, {frames: [0], once: true});
    assert.deepEqual(report.critique.filter((c) => c.status === 'FAIL'), [], `${id}: the engine's own check passes`);
  }
});

test('every launch build edit matches its bundled film exactly once', () => {
  for (const entry of kit.registry().engines.filter((e) => e.build?.tool === 'launch' && e.build.edits)) {
    const folder = entry.build.film ? path.resolve(ENGINES_ROOT, entry.build.film) : path.join(ENGINES_ROOT, '..', 'launch-engine', 'styles', entry.build.style, 'templates');
    const html = fs.readFileSync(path.join(folder, 'film.html'), 'utf8');
    for (const [from] of entry.build.edits) assert.equal(html.split(from).length, 2, `${entry.id}: "${from}" occurs once`);
  }
});

for (const [id, frames] of [['launch-3d', [110, 330]], ['launch-globe', [240, 700]], ['launch-particles', [150, 290]], ['launch-pixel', [150, 330]], ['launch-photo', [250, 545]], ['launch-overlays', [60, 150]], ['launch-story', [430, 620]], ['animate-starter', [40, 150]], ['kaventro-mobile', [200, 480]], ['kaventro-desktop', [260, 700]], ['kaventro-story', [330, 800]], ['kaventro-overlay', [130, 240]]]) {
  test(`${id}: its finish repeats whatever was drawn before it, flat is another picture, another word is refused`, {skip: browserSkip, timeout: 240000}, async () => {
    const first = await kit.renderFrames(id, {frames, once: true}), back = await kit.renderFrames(id, {frames: [...frames].reverse(), once: true});
    const hash = (r, f) => r.frames.find((x) => x.frame === f).hash;
    for (const f of frames) assert.equal(hash(first, f), hash(back, f), `frame ${f}`);
    const flat = await kit.renderFrames(id, {frames: frames.slice(0, 1), params: {finish: 'flat'}, once: true});
    assert.notEqual(hash(flat, frames[0]), hash(first, frames[0]));
    await assert.rejects(kit.renderFrames(id, {frames: [0], params: {finish: 'no-such'}}), /finish/);
  });
}

test('a launch film\'s planned one-colour wipe is a listed flat frame, not a failed draw', {skip: browserSkip, timeout: 240000}, async () => {
  const report = await kit.renderFrames('launch-shapes', {frames: [300], once: true});
  assert.ok(report.frames[0].flat && report.frames[0].flatExpected);
  await assert.rejects(kit.renderFrames('launch-shapes', {frames: [600], once: true}), /has 600 frames \(0 to 599\)/);
});

test('an engine whose settings choose its length opens at the length the registry promises when none is given', {skip: browserSkip, timeout: 240000}, async () => {
  // Found on a Mac 2026-12-24: reanimate's page still opened another example than the registry's default, so it never started.
  // The file itself, without the settings every engine shares. Anidoodle's styles carry their own lengths and tests.
  const sized = JSON.parse(fs.readFileSync(path.join(ENGINES_ROOT, 'engines.json'), 'utf8')).engines.filter((e) => typeof e.duration === 'number' && !e.styles && Object.entries(e.params ?? {}).some(([k, v]) => !['speed', 'fps'].includes(k) && v.timing));
  assert.ok(sized.some((e) => e.id === 'reanimate'));
  for (const e of sized) assert.equal((await kit.renderFrames(e.id, {frames: [], once: true})).engine.duration, e.duration, e.id);
});

test('an overlay may be empty between its titles, but not in every frame asked for', {skip: browserSkip, timeout: 120000}, async () => {
  const report = await kit.renderFrames('kaventro-overlay', {frames: [192, 407], once: true});
  assert.deepEqual(report.frames.map((f) => [f.flat, Boolean(f.flatExpected)]), [[false, false], [true, true]]);
  const empty = await kit.renderFrames('kaventro-overlay', {frames: [407], once: true});
  assert.ok(empty.frames[0].flat && !empty.frames[0].flatExpected);
});

test('the graphics card is named on a Mac, where headless Chromium otherwise keeps drawing in software', () => {
  assert.deepEqual(kit.gpuArgs('darwin'), ['--use-angle=metal']);
  assert.deepEqual(kit.gpuArgs('linux'), []);
});

test('a page drawn on the processor is also put together there, with --gpu too, so no old tile stays in a frame', () => {
  const phone = kit.registry().engines.find((e) => e.id === 'kaventro-mobile');
  for (const gpu of [false, true]) {
    const args = kit.drawingArgs(phone, gpu, 'darwin');
    for (const flag of ['--num-raster-threads=1', '--disable-partial-raster', '--disable-gpu-compositing']) assert.ok(args.includes(flag), flag);
    assert.ok(!args.includes('--use-angle=metal'));
  }
  assert.deepEqual(kit.drawingArgs({}, true, 'darwin'), ['--use-angle=metal']);
  assert.ok(!kit.drawingArgs({}).includes('--disable-gpu-compositing'));
});

test('a cutaway film draws its shadow noise from a fixed seed, so every start gives the same picture', {timeout: 120000}, async () => {
  // Contact shadows take their noise from Math.random when the page loads. Two whole starts were compared by hand
  // (2026-12-24, equal); here the page is only built, since one frame takes minutes on a CI machine.
  const entry = kit.registry().engines.find((e) => e.id === 'cutaway-piranha');
  const built = await BUILDERS.cutaway(entry, ENGINES_ROOT);
  try {
    const html = fs.readFileSync(path.join(built.dir, built.page), 'utf8');
    const seed = html.indexOf('Math.random = () =>'), film = html.indexOf('<script type="module">');
    assert.ok(seed > 0 && seed < film, 'the seed is set before the film runs');
  } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
});

test('every engine takes the shared settings, and a fixed layout is fitted into another format', () => {
  const byId = new Map(kit.registry().engines.map((e) => [e.id, e]));
  for (const e of byId.values()) {
    assert.ok(e.params.speed, `${e.id} takes speed`);
    assert.ok(e.params.length || e.params.duration, `${e.id} takes a length`);
    if (e.frame) assert.ok(e.params.fit, `${e.id}: a fixed layout takes fit`);
  }
  assert.ok(byId.get('launch-shapes').params.replace && byId.get('reels-graph').params.values, 'words or spec values of a film');
  const tall = {width: 1080, height: 1920};
  assert.deepEqual(kit.drawSize(byId.get('mg-morph'), tall), byId.get('mg-morph').size, 'a fixed layout draws at its own size');
  assert.deepEqual(kit.drawSize(byId.get('launch-shapes'), {width: 720, height: 1280}), tall, 'a film that lays itself out keeps its own short side');
  assert.deepEqual(kit.drawSize(byId.get('launch-shapes'), {width: 1000, height: 300}), byId.get('launch-shapes').size, 'a format it does not know is fitted');
  assert.deepEqual(kit.drawSize({size: tall}, {width: 640, height: 640}), {width: 640, height: 640});
});

test('speed and length change the clock, not the pictures', async () => {
  const {retime} = await import('../plugins/framemotion/skills/framemotion/assets/engines/kit/adapters.mjs');
  const {defineEngine} = await import('../plugins/framemotion/skills/framemotion/assets/engines/kit/engine-kit.mjs');
  const seen = [];
  const film = defineEngine({id: 'x', width: 16, height: 16, fps: 10, duration: 4, seek: (t) => { seen.push(+t.toFixed(3)); }});
  const fast = retime(film, {speed: 2}), long = retime(film, {length: 8});
  assert.equal(fast.duration, 2);
  assert.equal(long.duration, 8);
  fast.seek(1); long.seek(1); fast.seek(2);
  assert.deepEqual(seen, [2, 0.5, 3.9], 'the end is the film\'s last frame, not past it');
});

test('a film takes the user\'s words, colours and format, and a word it does not have stops the render', {skip: browserSkip, timeout: 240000}, async () => {
  const at = {frames: [60], once: true};
  const [own, words, tall] = await Promise.all([
    kit.renderFrames('launch-shapes', at),
    kit.renderFrames('launch-shapes', {...at, params: {replace: {'DONE.': 'GOTOWE, ŻÓŁW.'}}}),
    kit.renderFrames('mg-morph', {...at, params: {width: 1080, height: 1920, speed: 2}})]);
  assert.equal(own.engine.width, 1080);
  assert.notEqual(words.frames[0].hash, own.frames[0].hash, 'the title changed');
  assert.equal(tall.engine.height, 1920);
  assert.ok(!tall.frames[0].flat);
  await assert.rejects(kit.renderFrames('launch-shapes', {...at, params: {replace: {NOPE: 'x'}}}), /no sample text or colour "NOPE"/);
  await assert.rejects(kit.renderFrames('launch-shapes', {...at, params: {colors: {red: '#ffffff'}}}), /#rrggbb/);
  await assert.rejects(kit.renderFrames('reels-graph', {...at, params: {values: {nope: 1}}}), /the spec has no nope/);
});

test('the first frame of a GSAP film is the same before and after a later one', {skip: browserSkip, timeout: 240000}, async () => {
  for (const id of ['collage', 'reels-graph']) {
    const hash = (r) => r.frames.at(-1).hash;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'first-frame-')), outs = ['first', 'back'].map((n) => path.join(dir, n));
    const [first, back] = await Promise.all([[0], [40, 0]].map((frames, i) => kit.renderFrames(id, {frames, once: true, out: outs[i]})));
    if (hash(back) !== hash(first)) {   // say how far apart the pictures are: a level at an edge is raster, more is the film's clock
      const [a, b] = outs.map((o) => execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(o, `${id}-00000.png`), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {maxBuffer: 1 << 28}));
      let count = 0, most = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) { count += 1; most = Math.max(most, d); } }
      assert.fail(`${id}: frame 0 differs after frame 40 in ${count} colour values, at most ${most} of 255`);
    }
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('every word and colour the registry lists for a film is really in it', {timeout: 240000}, async (t) => {
  const {buildEntry} = await import('../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs');
  if (!fs.existsSync(path.join(ENGINES_ROOT, 'node_modules', 'gsap'))) return t.skip('engines: npm ci was not run');
  const same = (list = []) => Object.fromEntries(list.map((v) => [v, v]));
  for (const e of kit.registry().engines.filter((e) => e.words || e.colors)) {
    const built = await buildEntry(e, ENGINES_ROOT, {replace: same(e.words), colors: same(e.colors)});   // throws on one it cannot find
    fs.rmSync(built.dir, {recursive: true, force: true});
  }
});

test('launch-particles: a word of the user\'s own replaces the sample in the tall film too, on one line', async () => {
  const {BUILDERS} = await import('../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs');
  const {dir, page} = await BUILDERS.launch(kit.registry().engines.find((e) => e.id === 'launch-particles'), ENGINES_ROOT, {width: 1080, height: 1920, replace: {ACME: 'KROPLA'}});
  const html = fs.readFileSync(path.join(dir, page), 'utf8');
  assert.match(html, /text: 'KROPLA', font: 'display', cap: 184, fit: 848/);
  assert.ok(!html.includes("'AC\\nME'"));
});

test('faces without Polish letters give way to one that has them, never to a serif inside the word', async () => {
  const {BUILDERS} = await import('../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs');
  const entry = kit.registry().engines.find((e) => e.id === 'launch-cartoon');
  const faces = async (params) => {
    const {dir} = await BUILDERS.launch(entry, ENGINES_ROOT, params);
    return fs.readdirSync(path.join(dir, 'film/fonts')).filter((f) => f.endsWith('.woff2')).sort().join(' ');
  };
  assert.match(await faces({}), /fredoka-latin-600.*lilita-one-latin-400/);
  const polish = await faces({replace: {'ACME NOTES': 'ŻÓŁTA GĘŚ'}});
  assert.match(polish, /outfit-latin-600.*outfit-latin-900/);
  assert.match(polish, /outfit-latin-ext-900/);
  assert.doesNotMatch(polish, /fredoka|lilita/);
});

test('a failed page build cleans up only its own files, including inline gesture input', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-builds-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const before = process.env.TMPDIR;
  process.env.TMPDIR = dir;
  try {
    const entry = kit.registry().engines.find((e) => e.id === 'word-gestures');
    const [good] = await Promise.all([
      BUILDERS.gestures(entry, ENGINES_ROOT, {boards: [{act: 'press', word: 'Łódź'}]}),
      assert.rejects(BUILDERS.gestures(entry, ENGINES_ROOT, {boards: [{act: 'missing'}]}), /does not exist/),
    ]);
    assert.ok(fs.existsSync(path.join(good.dir, good.page)));
    assert.equal(fs.existsSync(path.join(good.dir, 'film.json')), false);
    fs.rmSync(good.dir, {recursive: true, force: true});
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally {
    if (before === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = before;
  }
});

test('Animate leaves a seeked export frame alone between captures', {skip: browserSkip, timeout: 120000}, async () => {
  const {page, close} = await kit.openEngine('animate-starter', {params: {width: 180, height: 320, finish: 'flat'}});
  try {
    const stable = await page.evaluate(async () => {
      const {engine, canvas} = window.__framemotion;
      await engine.seekFrame(72);
      const saved = canvas.toDataURL();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return canvas.toDataURL() === saved;
    });
    assert.equal(stable, true);
  } finally { await close(); }
});

test('the gesture preview draws its poster, the renderer waits for the first seek', {skip: browserSkip, timeout: 120000}, async () => {
  const params = {width: 90, height: 160, boards: [{act: 'press', word: 'Łódź'}]};
  const {page, close} = await kit.openEngine('word-gestures', {params});
  try {
    const {idle, first} = await page.evaluate(async () => {
      await window.ready;
      const {canvas, engine} = window.__framemotion;
      const idle = canvas.toDataURL();
      await engine.seekFrame(0);
      return {idle, first: canvas.toDataURL()};
    });
    assert.notEqual(idle, first);
    const url = new URL(page.url());
    url.searchParams.delete('export');
    await page.goto(url.href);
    const poster = await page.evaluate(async () => {
      await window.ready;
      return document.getElementById('film').toDataURL();
    });
    assert.equal(first, poster);
  } finally { await close(); }
});

test('one gesture frame has the same pixels inside a later export part', {skip: browserSkip, timeout: 120000}, async () => {
  const params = {width: 90, height: 160, fps: 60, boards: [{act: 'press', word: 'TURN'}]};
  const {page, close} = await kit.openEngine('word-gestures', {params});
  try {
    const picture = (t) => page.evaluate(async (t) => {
      await window.renderFrame(t);
      return document.getElementById('film').toDataURL();
    }, t);
    const url = new URL(page.url());
    const whole = await picture(74 / 60);
    url.searchParams.set('first', '70');
    await page.goto(url.href);
    assert.ok(await picture(4 / 60) === whole);
  } finally { await close(); }
});

test('a moving gesture background takes consecutive pictures at a half-frame boundary', {skip: browserSkip, timeout: 120000}, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-beat-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const clip = path.join(dir, 'cut.mp4');
  const colors = "color=green:s=64x96:r=60:d=3,drawbox=c=red:t=fill:enable='eq(n,118)',drawbox=c=blue:t=fill:enable='gte(n,119)'";
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', colors, '-pix_fmt', 'yuv420p', clip]);
  const boards = [{act: 'press', word: 'TURN', world: 'ink'}, {act: 'peel', word: 'OPEN', world: {clip}}];
  const {page, close} = await kit.openEngine('word-gestures', {params: {width: 90, height: 160, fps: 60, bpm: 96, boards}});
  try {
    const hues = await page.evaluate(async () => {
      const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
      const result = [];
      // The clip starts at 157.5. At 274, 275 and 276 the nearest frames are 117, 118 and 119.
      for (const f of [274, 275, 276]) {
        await window.renderFrame(f / 60);
        ctx.drawImage(document.getElementById('film'), 0, 0);
        const [r, g, b] = ctx.getImageData(10, 10, 1, 1).data;
        result.push(r > g && r > b ? 'red' : g > b ? 'green' : 'blue');
      }
      return result;
    });
    assert.deepEqual(hues, ['green', 'red', 'blue']);
  } finally { await close(); }
});

test('a gesture film file supplies its own frame rate including a half-frame tail', {skip: browserSkip, timeout: 120000}, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-clock-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const film = path.join(dir, 'film.json');
  fs.writeFileSync(film, JSON.stringify({fps: 25, blur: 1, boards: [{act: 'press', word: 'Łódź'}]}));
  const report = await kit.renderFrames('word-gestures', {params: {film, width: 180, height: 320}, frames: ({totalFrames}) => [0, totalFrames - 1]});
  assert.equal(report.engine.fps, 25);
  assert.deepEqual(report.frames.map((f) => [f.frame, f.deterministic]), [[0, true], [62, true]]);
});

test('a very long source can be sampled even when all its frames cannot fit in one list', {skip: browserSkip, timeout: 120000}, async (t) => {
  const root = fixtureRoot(t, {long: drawRamp});
  const file = path.join(root, 'long', 'index.html');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('duration: 1,', 'duration: 500000000,'));
  const reg = path.join(root, 'engines.json');
  const data = JSON.parse(fs.readFileSync(reg, 'utf8'));
  data.engines[0].duration = 'page';
  fs.writeFileSync(reg, JSON.stringify(data));
  await assert.rejects(kit.renderFrames('long', {root, frames: 'all'}), /5000000000 frames.*frame numbers/);
  const sample = await kit.renderFrames('long', {root, frames: [0, 4999999999]});
  assert.deepEqual(sample.frames.map((f) => f.frame), [0, 4999999999]);
});

test('the native screenshot repeat catches drift without decoding the same PNG back into the page', {skip: browserSkip}, async (t) => {
  const root = fixtureRoot(t, {poster: drawRamp + "if (++window.count > 4) { g.fillStyle = '#f00'; g.fillRect(0, 0, 8, 8); }"});
  const file = path.join(root, 'poster', 'index.html');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('engine, canvas, ready', "engine, element: '#c', ready").replace('</script>', `
    document.body.style.margin = 0;
    window.count = 0;
    let images = 0;
    window.Image = class extends Image {
      constructor() {
        super();
        if (++images > 4) throw new Error('more than the warmup and three measurements');
      }
    };
  </script>`));
  const r = await kit.renderFrames('poster', {root, frames: [0, 3, 9]});
  assert.deepEqual(r.frames.map(f => f.deterministic), [false, false, false]);
  assert.ok(r.frames.every(f => !f.flat));
});

test('element blur decodes each picture once and keeps the weight of clamped moments', {skip: browserSkip, timeout: 120000}, async (t) => {
  const stripes = "g.fillStyle = '#234'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.fillRect(0, 0, 4 + Math.round(t * 60), 64);";
  const root = fixtureRoot(t, {direct: stripes, screen: 'window.seeks++; ' + stripes});
  const file = path.join(root, 'screen', 'index.html');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('engine, canvas, ready', "engine, element: '#c', ready").replace('</script>', `
    document.body.style.margin = 0;
    window.seeks = 0;
    let images = 0;
    window.Image = class extends Image {
      constructor() {
        super();
        if (++images > window.seeks) throw new Error('the shutter decoded a screenshot twice');
      }
    };
  </script>`));
  const render = async (id) => {
    const report = await kit.renderFrames(id, {root, frames: [0, 4, 9], blur: 8, shutter: 1});
    assert.ok(report.frames.every((f) => f.deterministic));
    return report.frames.map(({hash, samples}) => [hash, samples]);
  };
  assert.deepEqual(await render('screen'), await render('direct'));
});

test('choose frames once from the actual page, without priming the scene at frame zero', {skip: browserSkip}, async (t) => {
  const root = fixtureRoot(t, {'late-start': `if (!t) throw new Error('unwanted probe'); g.clearRect(0, 0, 64, 64); g.fillRect(0, 0, t * 10, 1);`});
  let calls = 0;
  const report = await kit.renderFrames('late-start', {root, frames: ({totalFrames}) => {
    calls++;
    return [1, totalFrames - 1];
  }});
  assert.equal(calls, 1);
  assert.deepEqual(report.frames.map((f) => [f.frame, f.deterministic]), [[1, true], [9, true]]);
  assert.deepEqual((await kit.renderFrames('late-start', {root, frames: []})).frames, []);
});

test('declared string limits, empty durations and the two Anidoodle length paths', async () => {
  const {defineEngine} = await import('../plugins/framemotion/skills/framemotion/assets/engines/kit/engine-kit.mjs');
  const make = (duration) => defineEngine({id: 'tiny', width: 64, height: 64, fps: 30, duration, seek() {}});
  for (const sec of [0.01, Infinity, '1']) assert.throws(() => make(sec), /duration/);
  assert.equal(make(0.017).totalFrames, 1);
  const entries = kit.registry().engines, e = entries.find((x) => x.id === 'anidoodle');
  for (const extra of [{}, {scene: 'scene.svg'}]) {
    assert.throws(() => kit.resolveStyle(e, {...extra, length: 0.01}), /one frame/);
    assert.equal(kit.resolveStyle(e, {...extra, length: 0.017}).duration, 1 / 30);
    assert.ok(kit.resolveStyle(e, {...extra, length: 0}).duration > 0);
  }
  const meme = entries.find((x) => x.id === 'meme-inserts');
  kit.validateParams(meme, {text: '💡'.repeat(80)});
  assert.throws(() => kit.validateParams(meme, {text: 'x'.repeat(81)}), /80 characters/);
});
