// The collage engine through FrameMotion's builder: an unknown film stops the build, the built page loads nothing from
// outside (GSAP and every Google Fonts face come from the engines folder), a wrong frame size is named, a frame is a
// function of its time in any order (the stop-motion boil follows t), and a layer switch changes the frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {BUILDERS} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';

const ENGINES = path.resolve(import.meta.dirname, '../plugins/framemotion/skills/framemotion/assets/engines');
const entry = JSON.parse(fs.readFileSync(path.join(ENGINES, 'engines.json'), 'utf8')).engines.find((e) => e.id === 'collage');
const modules = fs.existsSync(path.join(ENGINES, 'node_modules', '@fontsource', 'bodoni-moda', 'package.json'));
let playwright = true;
try { await kit.loadPlaywright(); } catch { playwright = false; }
const browserSkip = !modules ? 'engines: npm ci in assets/engines first' : playwright ? false : 'engines: Playwright is not installed';

test('the build stops on an unknown film or a wrong size, and the page loads nothing from outside', {skip: modules ? false : 'engines: npm ci in assets/engines first'}, async () => {
  await assert.rejects(BUILDERS.collage({...entry, build: {tool: 'collage', film: 'no-such'}}, ENGINES), /no collage film/);
  await assert.rejects(BUILDERS.collage(entry, ENGINES, {folder: '/no/such/folder'}), /no collage film/);
  await assert.rejects(BUILDERS.collage(entry, ENGINES, {width: 1920, height: 1080}), /the film is 1080x1920/);
  const built = await BUILDERS.collage(entry, ENGINES, {});
  try {
    const html = fs.readFileSync(path.join(built.dir, built.page), 'utf8');
    assert.doesNotMatch(html, /(?:src|href)="https?:/);
    assert.match(html, /<script src="\/node_modules\/gsap\/dist\/gsap\.min\.js"><\/script>/);
    for (const css of html.matchAll(/href="\/node_modules\/(@fontsource\/[^"]+)"/g)) {
      assert.ok(fs.existsSync(path.join(ENGINES, 'node_modules', css[1])), css[1]);
    }
    assert.match(html, /@fontsource\/bodoni-moda\/800-italic\.css/);
    assert.match(html, /window\.renderFrame = \(t\) => \{ if \(t === 0\) tl\.seek\(1e-3, false\); tl\.seek\(t, false\); \}/);
    assert.match(html, /force3D: false/);
    assert.doesNotMatch(html, /force3D\s*:\s*true/);
    assert.ok(fs.existsSync(path.join(built.dir, 'film/sfx.json')));
    assert.ok(!fs.existsSync(path.join(built.dir, 'kit/eye.jpg')));
  } finally { fs.rmSync(built.dir, {recursive: true, force: true}); }
});

test('collage names a broken picture or face instead of exporting a substitute', {skip: browserSkip, timeout: 120000}, async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'collage-assets-'));
  t.after(() => fs.rmSync(folder, {recursive: true, force: true}));
  const draw = (content) => {
    fs.writeFileSync(path.join(folder, 'index.html'), `<!doctype html><html><body>
      <div style="font:60px Display">Title</div>${content}
      <script>window.__timelines = {main: {duration: () => 1, seek() {}, pause() {}}};</script>
    </body></html>`);
    return kit.renderFrames('collage', {params: {folder}, frames: [0], once: true});
  };
  fs.writeFileSync(path.join(folder, 'title.woff2'), 'broken');
  fs.writeFileSync(path.join(folder, 'shot.png'), 'broken');
  await assert.rejects(draw('<style>@font-face {font-family: Display; src:url(title.woff2)}</style>'), /font.*Display/);
  await assert.rejects(draw('<img src="shot.png" alt="Still">'), /picture.*shot\.png/);
  assert.ok(!(await draw('<img alt="placeholder">')).frames[0].flat);
});

test('collage time-zones: a frame does not depend on the frames drawn before it', {skip: browserSkip, timeout: 900000}, async () => {
  const seen = new Map();
  for (const frames of [[300, 90, 200], [90, 200, 300], [200]]) {
    const r = await kit.renderFrames('collage', {frames});
    assert.deepEqual(r.blocked, []);
    for (const f of r.frames) {
      assert.equal(f.deterministic, true, `frame ${f.frame} drawn twice`);
      assert.ok(!f.flat, `frame ${f.frame} is flat`);
      if (seen.has(f.frame)) assert.equal(f.hash, seen.get(f.frame), `frame ${f.frame} after ${frames.join(', ')}`);
      else seen.set(f.frame, f.hash);
    }
  }
});

test('collage time-zones: the type layer can be turned off', {skip: browserSkip, timeout: 900000}, async () => {
  const all = await kit.renderFrames('collage', {frames: [300], once: true});
  const off = await kit.renderFrames('collage', {frames: [300], params: {layers_off: ['type']}, once: true});
  assert.notEqual(off.frames[0].hash, all.frames[0].hash);
  assert.ok(all.engine.duration > 14 && all.engine.duration < 15);
});
