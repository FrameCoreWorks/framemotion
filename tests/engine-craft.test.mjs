// Helpers for engines of one's own (kit/craft.mjs), the starters and new-engine.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import * as craft from '../plugins/framemotion/skills/framemotion/assets/engines/kit/craft.mjs';
import {retime} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/adapters.mjs';
import {defineEngine} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/engine-kit.mjs';
import {newEngine} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/new-engine.mjs';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';

const {ENGINES_ROOT} = kit;
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const near = (a, b, e = 1e-9, m) => assert.ok(Math.abs(a - b) <= e, m ?? `${a} is not ${b}`);

test('a track holds outside its keys, hits every key and takes arrays', () => {
  const x = craft.track([[1, 10], [2, 20], [4, 0]]);
  assert.deepEqual([0, 1, 2, 4, 9].map(x), [10, 10, 20, 0, 0]);
  assert.deepEqual(craft.track([[0, [0, 2]], [1, [4, 6], craft.ease.linear]])(0.5), [2, 4]);
  assert.throws(() => craft.track([[1, 0], [1, 2]]), RangeError);
});

test('the swipe example carries a single gesture through release', async () => {
  const guide = fs.readFileSync(path.join(ENGINES_ROOT, '../../references/engine-building.md'), 'utf8');
  const code = guide.split('```js\n').slice(1).map(s => s.split('```')[0]).find(s => s.includes('function handoff('));
  assert.ok(code);
  const kitUrl = new URL('../plugins/framemotion/skills/framemotion/assets/engines/kit/craft.mjs', import.meta.url).href;
  const {handoff} = await import('data:text/javascript,' + encodeURIComponent(code.replace('../kit/craft.mjs', kitUrl)));
  const swipe = handoff(0, 18, 30, 90, 240);
  assert.deepEqual(swipe(35), {finger: 90, edge: 240});
  assert.deepEqual(swipe(18), {finger: 90, edge: 90});
  assert.deepEqual(swipe(-1), {finger: 0, edge: 0});
  for (let f = 1; f <= 30; f++) {
    const {finger, edge} = swipe(f);
    near(finger, f <= 18 ? edge : 90);
    assert.ok(edge > swipe(f - 1).edge);
  }
  const h = 1e-4, speed = (90 - swipe(18 - h).edge) / h;
  assert.ok(speed > 0);
  near(speed, (swipe(18 + h).edge - 90) / h, 0.001);
});

test('a spring starts at from, ends at to, and is smooth across critical damping', () => {
  for (const damping of [0.4, 1, 1.6]) {
    assert.equal(craft.spring(0, {from: 3, to: 5, damping}), 3);
    near(craft.spring(12, {from: 3, to: 5, damping}), 5, 1e-6);
  }
  near(craft.spring(0.13, {damping: 0.9999}), craft.spring(0.13, {damping: 1}), 1e-3);
  near(craft.spring(0.13, {damping: 1.0001}), craft.spring(0.13, {damping: 1}), 1e-3);
  // It obeys its own equation: x'' = -w²(x - to) - 2·damping·w·x'
  const o = {hz: 2, damping: 0.5}, h = 1e-4, w = 4 * Math.PI, f = (t) => craft.spring(t, o), t = 0.21;
  near((f(t + h) - 2 * f(t) + f(t - h)) / h ** 2, -w * w * (f(t) - 1) - w * (f(t + h) - f(t - h)) / (2 * h), 1e-2);
});

test('a comparison label fits between both counts through its widest pose or needs its own line', async () => {
  const guide = fs.readFileSync(path.join(ENGINES_ROOT, '../../references/engine-building.md'), 'utf8');
  const code = guide.split('```js\n').slice(1).map(s => s.split('```')[0]).find(s => s.includes('function changeX('));
  assert.ok(code);
  const {changeX} = await import('data:text/javascript,' + encodeURIComponent(code));
  assert.equal(changeX([140, 120], [380, 100], 96, 8), 260);
  const a = [80, 130], b = [300, 60];
  const x = changeX(a, b, 105, 10);
  assert.equal(x, changeX(b, a, 105, 10));
  near(x - 105 / 2, 145 + 10);
  near(x + 105 / 2, 270 - 10);
  assert.equal(changeX(a, b, 106, 10), null);
  assert.equal(changeX([0, 20], [8, 10], 1, 0), null);
});

test('particles follow launch, gravity and drag at any moment asked for', () => {
  const cloud = craft.createParticles({seed: 4, count: 1, gravity: [0, 10, 0], spawn: () => ({at: 1, life: 2, x: 5, vx: 3, vy: -4})});
  assert.deepEqual([0.5, 3].map((t) => cloud.at(t).length), [0, 0]);
  const p = cloud.at(2)[0];
  near(p.x, 8); near(p.y, 1); near(p.k, 0.5);
  const slow = craft.createParticles({seed: 4, count: 1, drag: 3, spawn: () => ({life: 99, vx: 6})});
  near(slow.at(50)[0].x, 2, 1e-6, 'drag stops it after speed / drag');
  const many = {seed: 9, count: 20, spawn: (rng) => ({life: 1, x: rng.next()})};
  assert.deepEqual(craft.createParticles(many).at(0.5), craft.createParticles(many).at(0.5));
});

test('a stepped simulation gives the same state in any order', () => {
  const make = () => craft.createStepper({init: () => ({x: 1, v: 0}), hz: 60, keep: 0.5, step(s, t, dt) { s.v -= 40 * s.x * dt; s.x += s.v * dt; }});
  const forward = make(), jumpy = make(), times = [0, 0.4, 1, 1.7, 2.5];
  const want = times.map((t) => ({...forward.at(t)}));
  for (const i of [4, 0, 3, 3, 1, 2]) assert.deepEqual({...jumpy.at(times[i])}, want[i]);
});

test('a moving comparison labels the two distances only while the evidence is still', async () => {
  const guide = fs.readFileSync(path.join(ENGINES_ROOT, '../../references/motion-craft.md'), 'utf8');
  const code = guide.split('```js\n').slice(1).map(s => s.split('```')[0]).find(s => s.includes('function compareAt('));
  assert.ok(code);
  const kitUrl = new URL('../plugins/framemotion/skills/framemotion/assets/engines/kit/craft.mjs', import.meta.url).href;
  const {compareAt} = await import('data:text/javascript,' + encodeURIComponent(code.replace('../kit/craft.mjs', kitUrl)));
  const at = compareAt(15, 180, 359, 524, 12, 24);
  let previous = 0;
  for (let f = 0; f < 720; f++) {
    const {travel, read} = at(f);
    assert.ok(previous <= travel && travel <= 24);
    previous = travel;
    assert.equal(read, f >= 524 ? 24 : f >= 180 && f <= 359 ? 12 : null);
    if (read !== null) assert.equal(travel, read);
  }
  const turns = f => [12, 24].map(teeth => at(f).travel / teeth);
  assert.deepEqual(turns(719), [2, 1]);
  assert.deepEqual(turns(214), [1, .5]);
  assert.deepEqual(turns(0), [0, 0]);
  assert.equal(compareAt(2, 7, 10, 18, 3, 11)(9).read, 3);
});

test('noise is seeded, bounded and continuous', () => {
  const a = craft.createNoise(1), b = craft.createNoise(1), c = craft.createNoise(2);
  let differs = false;
  for (let i = 0; i < 300; i++) {
    const x = i * 0.37, y = i * 0.11, v = a.n2(x, y);
    assert.equal(v, b.n2(x, y)); differs ||= v !== c.n2(x, y);
    assert.ok(Math.abs(v) <= 1 && Math.abs(a.fbm(x, y)) <= 1);
    near(a.n2(x + 1e-5, y), v, 1e-3);
  }
  assert.ok(differs);
});

test('text fits its box, stays balanced and keeps one-letter Polish words with the next', () => {
  const ctx = {font: '', measureText(s) { return {width: s.length * parseFloat(this.font) * 0.5}; }};
  const fit = craft.fitText(ctx, 'Światło w porcie i na wodzie', {font: (px) => `${px}px x`, width: 400, height: 300, max: 200});
  ctx.font = `${fit.size}px`;
  for (const line of fit.lines) {
    assert.ok(ctx.measureText(line).width <= 400.5, line);
    assert.doesNotMatch(line, /(^|\s)\S$/u, 'no line ends with a one-letter word');
  }
  assert.ok(fit.height <= 300.5);
  assert.equal(fit.lines.join(' ').replaceAll('\u00a0', ' '), 'Światło w porcie i na wodzie');
});

test('the match cut example keeps both ends of a sloping line in view', async () => {
  const guide = fs.readFileSync(path.join(ENGINES_ROOT, '../../references/engine-building.md'), 'utf8');
  const code = guide.split('```js\n').slice(1).map(s => s.split('```')[0]).find(s => s.includes('function matchLine('));
  assert.ok(code);
  const {matchLine} = await import('data:text/javascript,' + encodeURIComponent(code));
  const from = [[-1, 3], [6, 5]], to = [[72, 12], [27, 58]];
  const [a, b, c, d, e, f] = matchLine(...from, ...to);
  from.forEach(([x, y], i) => {
    near(a * x + c * y + e, to[i][0]);
    near(b * x + d * y + f, to[i][1]);
  });
  near(a * a + b * b, c * c + d * d);
  near(a * c + b * d, 0);
  assert.ok(a * d - b * c > 0, 'a reflection would reverse lettering');
  assert.throws(() => matchLine(from[0], from[0], ...to), /distinct/);
  assert.throws(() => matchLine(...from, to[0], to[0]), /distinct/);
});

test('safe box, camera distance and colour mixing', () => {
  const tall = craft.safeBox(1080, 1920);
  near(tall.x, 90); near(tall.y, 268.8); near(tall.y + tall.height, 1248);
  near(craft.fitDistance({width: 1, height: 2, fov: 90, aspect: 1, fill: 1}), 1);
  assert.equal(craft.mixColor('#ff0000', '#0000ff', 0), '#ff0000');
  assert.equal(craft.mixColor('#808080', '#808080', 0.3), '#808080');
  assert.notEqual(craft.mixColor('#ff0000', '#0000ff', 0.5), '#800080', 'mixed by eye (OKLab), not by numbers');
});

test('a slow tail holds the actual last picture when the source ends between frames', () => {
  for (const [fps, duration] of [[30, 1.02], [30, 1.049], [25, 1.06], [24, 0.05]]) {
    const film = defineEngine({id: 'x', width: 16, height: 16, fps, duration, seek: (t) => t});
    const last = film.totalFrames - 1;
    for (const slow of [retime(film, {speed: 0.25}), retime(film, {length: 5})]) {
      assert.equal(slow.seekFrame(slow.totalFrames - 1), film.seekFrame(last));
      assert.equal(slow.sourceFrame(slow.totalFrames - 1), last);
      if (last) assert.ok(slow.seekFrame(1) > 0 && slow.seekFrame(1) < 1 / fps);
    }
  }
});

test('events keep their place in the picture when the film is retimed', () => {
  const film = defineEngine({id: 'x', width: 16, height: 16, fps: 10, duration: 4, events: [{t: 2, sound: 'tick'}], seek() {}});
  assert.deepEqual(retime(film, {speed: 2}).events, [{t: 1, sound: 'tick'}]);
  assert.deepEqual(retime(film, {length: 8}).events, [{t: 4, sound: 'tick'}]);
  assert.equal(kit.soundHits([{t: 1.23456, sound: 'tick', label: 'a "lamp" $x'}, {t: 2, sound: 'boom'}]), '--hit "1.235:tick:a lamp x" --hit "2:boom"');
});

/** A workspace copy with only what the starters load. */
function workspace(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-own-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  for (const part of ['kit', 'photoreal', 'starter', 'node_modules/three/build', 'node_modules/three/examples/jsm/geometries', 'node_modules/@fontsource-variable/inter']) {
    const from = path.join(ENGINES_ROOT, part);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(root, part), {recursive: true});
  }
  fs.writeFileSync(path.join(root, 'engines.json'), JSON.stringify({schema: 'framemotion-engines/1', settings: {all: {}}, engines: []}));
  return root;
}

test('the worked bar score drives contact, weight and rebound on a seekable clock', async (t) => {
  const root = workspace(t);
  const example = (file, language, marker) => fs.readFileSync(path.join(ENGINES_ROOT, '../../references', file), 'utf8')
    .split('```' + language + '\n').slice(1).map(s => s.split('```')[0]).find(s => s.includes(marker));
  const score = example('own-sound.md', 'python', 'bars.hit(');
  const run = spawnSync('python3', ['-B', '-c', score], {cwd: root, encoding: 'utf8',
    env: {...process.env, PYTHONPATH: path.resolve(ENGINES_ROOT, '../motion-sound')}});
  assert.equal(run.status, 0, run.stderr);
  assert.ok(fs.statSync(path.join(root, 'bars.wav')).size > 44);
  const song = JSON.parse(fs.readFileSync(path.join(root, 'sound.json'), 'utf8'));
  const file = path.join(root, 'starter/stroke.mjs');
  fs.writeFileSync(file, example('engine-building.md', 'js', 'function stroke('));
  const {strikes} = await import(pathToFileURL(file).href);
  const taps = strikes(song, 62);
  assert.equal(taps.length, 3);
  assert.deepEqual(strikes(song, 63), []);
  const at = f => taps[0](f / song.fps);
  const frames = [0, 12, 16, 17, 18, 19, 50];
  const poses = frames.map(at);
  assert.deepEqual(frames.reverse().map(at).reverse(), poses);
  assert.ok(at(12).tip < 0);
  assert.ok(at(18).tip - at(17).tip > at(17).tip - at(16).tip);
  assert.deepEqual(at(18), {tip: 1, bend: 0});
  assert.ok(at(19).tip < 1 && at(19).bend > 0 && at(19).bend > taps[1](41 / song.fps).bend);
  assert.equal(taps[1](40 / song.fps).tip, 1);  // 1.3333 s in the export
  song.events[1].t += 4 / song.fps;
  const later = strikes(song, 62)[1];
  assert.ok(later(40 / song.fps).tip < 1);
  assert.equal(later(44 / song.fps).tip, 1);
});

test('new-engine refuses bad names, taken names and the installed plugin', (t) => {
  const root = workspace(t);
  assert.throws(() => newEngine('My Film', {root}), /small letters/);
  assert.throws(() => newEngine('x', {root, from: '4d'}), /--from/);
  assert.throws(() => newEngine('x', {root, size: 'big'}), /--size/);
  assert.throws(() => newEngine('x', {root, seconds: 0}), /--seconds/);
  assert.throws(() => newEngine('kit', {root}), /taken/);
  assert.throws(() => newEngine('x', {}), /installed plugin/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'engines.json'))).engines.length, 0);
  newEngine('night', {root});
  assert.throws(() => newEngine('night', {root}), /taken/);
  const cli = spawnSync('node', [path.join(root, 'kit/new-engine.mjs'), 'BAD'], {encoding: 'utf8'});
  assert.equal(cli.status, 2); assert.match(cli.stderr, /small letters/);
});

for (const from of ['2d', '3d', 'shader']) {
  test(`the ${from} starter draws, repeats and names its sounds`, {skip: playwright ? false : 'engines: Playwright is not installed'}, async (t) => {
    const root = workspace(t);
    const {frames} = newEngine(`own-${from}`, {root, from, size: '270x480', seconds: 3, fps: 24});
    assert.equal(frames.at(-1), 71);
    const params = {samples: 2, title: 'Żółta łódź w porcie', hits: [0.2, 0.5]};
    const report = await kit.renderFrames(`own-${from}`, {root, frames: [12, 40, 71], params});
    assert.equal(report.engine.width, 270); assert.equal(report.engine.totalFrames, 72);
    assert.deepEqual(report.frames.map((f) => [f.deterministic, f.flat]), [[true, false], [true, false], [true, false]]);
    assert.equal(report.sound.events[0].t, 0.2);
    assert.match(report.sound.hits, /^--hit "0\.2:\w+:/);
    const still = await kit.renderFrames(`own-${from}`, {root, frames: [71], once: true, params: {...params, layers_off: ['type', 'look']}});
    assert.notEqual(still.frames[0].hash, report.frames[2].hash, 'layers can be switched off');
  });
}

test('a first-beat knock and a clear 2D overlay survive reverse seeks', {skip: !playwright}, async (t) => {
  const root = workspace(t);
  newEngine('own-knock', {root, from: '2d', size: '270x480', seconds: 12});
  for (const params of [{hits: [0, 0.25, 0.5]}, {}, {background: 'transparent', layers_off: ['background', 'look']}]) {
    const report = await kit.renderFrames('own-knock', {root, frames: [0, 1, 15, 16, 42, 90], params});
    assert.ok(report.frames.every((f) => f.deterministic), JSON.stringify(report.frames));
    assert.equal(report.frames[4].flat, false);
    if (params.background) assert.equal(report.frames[0].flat, true);
  }
});

/** A workspace copy has no Playwright of its own: its command line gets the folder this checkout loads it from. */
function playwrightFolders() {
  for (const from of [path.join(ENGINES_ROOT, 'package.json'), path.resolve(ENGINES_ROOT, '../animate-engine/package.json')]) {
    try { return [path.dirname(path.dirname(createRequire(from).resolve('playwright/package.json')))]; } catch {}
  }
  return [];
}

test('a frame with broken numbers is counted, and one far whiter than the rest is named', {skip: playwright ? false : 'engines: Playwright is not installed'}, async (t) => {
  assert.deepEqual(kit.whiteJumps([{frame: 0, white: 0}, {frame: 5, white: 0.4}, {frame: 9, white: 0.01}]), [5]);
  assert.deepEqual(kit.whiteJumps([{frame: 0, white: 0.9}, {frame: 5, white: 0.9}, {frame: 9, white: 0.91}]), []);
  const root = workspace(t);
  const {scene} = newEngine('own-broken', {root, from: 'shader', size: '270x480', seconds: 1, fps: 10});
  const healthy = await kit.renderFrames('own-broken', {root, frames: [5], once: true, params: {samples: 1}});
  assert.equal(healthy.frames[0].broken, 0);
  const source = fs.readFileSync(scene, 'utf8'), hurt = source.replace('colour = vec4(sum / float(uSamples), 1.0);', 'colour = vec4(sum / float(uSamples) * sqrt(uSize.x - 200.0 - gl_FragCoord.x), 1.0);');
  assert.notEqual(hurt, source);
  fs.writeFileSync(scene, hurt);
  const cli = spawnSync('node', [path.join(root, 'kit/render-engine.mjs'), '--engine', 'own-broken', '--frames', '5', '--once', '--params', '{"samples":1}'],
    {encoding: 'utf8', env: {...process.env, NODE_PATH: [...playwrightFolders(), process.env.NODE_PATH].filter(Boolean).join(path.delimiter)}});
  assert.equal(cli.status, 6, cli.stderr);
  assert.match(cli.stderr, /NaN or infinity.*frame 5: \d+ pixels/);
});

test('flow carries the speed through a pose, keeps every key and never leaves the keys', () => {
  const keys = [[0, 0], [1, 4], [2, 9], [3, 9], [4, 0]], x = craft.flow(keys), e = 1e-4;
  for (const [t, v] of keys) assert.ok(Math.abs(x(t) - v) < 1e-9, `key ${t}`);
  const speed = (t) => (x(t + e) - x(t - e)) / (2 * e);
  assert.ok(speed(1) > 3, 'it moves through the pose at 1 s');
  assert.ok(Math.abs(speed(1 - 2 * e) - speed(1 + 2 * e)) < 0.05, 'without a jump of speed');
  for (let t = -1; t <= 5; t += 0.01) assert.ok(x(t) >= -1e-9 && x(t) <= 9 + 1e-9);
  assert.equal(x(2.5), 9, 'two equal keys are a hold');
  assert.deepEqual(craft.flow([[0, [0, 2]], [1, [4, 6]]])(0.5), [2, 4]);
  assert.equal(craft.flow([[1, 7]])(3), 7);
});

test('the phrase example retimes the travel while preserving the accents and the loop join', async () => {
  const guide = fs.readFileSync(path.join(ENGINES_ROOT, '../../references/engine-building.md'), 'utf8');
  const code = guide.split('```js\n').slice(1).map(s => s.split('```')[0]).find(s => s.includes('function phrase('));
  assert.ok(code);
  const kitUrl = new URL('../plugins/framemotion/skills/framemotion/assets/engines/kit/craft.mjs', import.meta.url).href;
  const {phrase} = await import('data:text/javascript,' + encodeURIComponent(code.replace('../kit/craft.mjs', kitUrl)));
  const hits = [43, 109, 184], lead = phrase(300, hits, 5);
  for (const f of [0, 1, ...hits, 299, 300]) near(lead(f), f);
  for (const f of hits) near(lead(f + 5) - lead(f - 5), 20);
  for (let f = 300; f > 0; f -= 0.25) assert.ok(lead(f) > lead(f - 0.25));
  for (const frames of [[8], [285, 292], [100, 90], [24, 44]]) {
    assert.throws(() => phrase(300, frames, 5), RangeError);
  }
});

test('alive stays small, depends on the time only and reaches the next link later', () => {
  for (let t = 0; t < 20; t += 0.05) assert.ok(Math.abs(craft.alive(t, {seed: 3})) <= 1);
  assert.equal(craft.alive(4.2, {seed: 3}), craft.alive(4.2, {seed: 3}));
  assert.ok(Math.abs(craft.alive(2.24, {seed: 3, link: 2, lag: 0.12}) - craft.alive(2, {seed: 3})) < 1e-9);
  assert.notEqual(craft.alive(1, {seed: 3}), craft.alive(1, {seed: 4}));
});

test('each starter is inspectable and stays out of search until proved', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-menu-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const root = path.join(dir, 'engines');
  for (const part of ['starter', 'menu.py', 'engines.json', 'kit/follow.json']) {
    fs.cpSync(path.join(ENGINES_ROOT, part), path.join(root, part), {recursive: true});
  }
  fs.cpSync(path.join(ENGINES_ROOT, '../style-finder'), path.join(dir, 'style-finder'), {recursive: true});
  const run = (...args) => {
    const r = spawnSync('python3', ['-B', 'menu.py', ...args], {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  assert.throws(() => newEngine('tiny', {root, seconds: 0.01}), /one frame/);
  for (const from of ['2d', '3d', 'shader']) {
    const id = `sun-stitch-${from}`;
    newEngine(id, {root, from});
    const e = kit.registry(root).engines.at(-1);
    assert.ok(e.provisional && fs.existsSync(path.join(root, e.readme)));
    assert.match(run('show', id), /scene|guide/);
    assert.throws(() => kit.validateParams(e, {title: 'X'.repeat(61)}), /60 characters/);
    assert.ok(run('--json').includes(id));
  }
  assert.ok(!run('pick', 'sun stitch', '--json').includes('sun-stitch-'));
});
