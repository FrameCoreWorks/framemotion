// Films from several engines (film-plan/1): the plan check, the retiming, and one real three-engine film.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import * as kit from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {validatePlan, frameMap, fitFilter, compose, isMixed, timeline, frameAt, cohesion, deliver} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/compose.mjs';
import {recolour, groundOf, paletteParams, colorDistance, openFinisher} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/finish.mjs';

const EXAMPLE = new URL('../plugins/framemotion/skills/framemotion/assets/engines/kit/film-plan.example.json', import.meta.url);
const plan = (scenes, extra = {}) => ({schema: 'film-plan/1', fps: 30, size: {width: 540, height: 960}, scenes, ...extra});

let ready = true;
try { await kit.loadPlaywright(); await import('../plugins/framemotion/skills/framemotion/assets/engines/node_modules/torph/dist/index.mjs'); } catch { ready = false; }
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const skip = ready && hasFfmpeg ? false : 'engines: Playwright, the library packages or ffmpeg are not installed';

test('the example plan is valid and a broken plan says what is wrong in plain sentences', () => {
  assert.deepEqual(validatePlan(JSON.parse(fs.readFileSync(EXAMPLE, 'utf8'))), []);
  const errors = validatePlan({schema: 'film-plan/1', fps: 0, size: {width: 541, height: 960}, scenes: [
    {engine: 'no-such-engine', duration: 1},
    {engine: 'torph-text', duration: 1, transition_in: {type: 'spin', duration: 2}, fit: 'stretch'}]});
  for (const part of ['fps must be', 'size.width must be an even', 'unknown engine "no-such-engine"', 'transition_in.type must be one of',
    'shorter than both scenes', 'fit must be cover or contain']) {
    assert.ok(errors.some((e) => e.includes(part)), `${part}: ${errors.join(' | ')}`);
  }
  assert.ok(validatePlan(plan([{engine: 'torph-text', duration: 1, transition_in: {type: 'fade', duration: 0.2}}]))
    .some((e) => e.includes('first scene has no transition')));
  assert.ok(validatePlan(plan([{engine: 'photoreal-demo', start: 5, duration: 1}])).some((e) => e.includes('past the end')));
});

test('a plan lists usable sources and a named transition before starting a render', () => {
  const scene = {engine: 'torph-text', duration: 1};
  assert.match(validatePlan(plan({})).join(), /scenes must list/);
  for (const [key, file] of [['image', '  '], ['clip', '']]) {
    assert.match(validatePlan(plan([{[key]: file, duration: 1}])).join(), /must name a file/);
  }
  assert.match(validatePlan(plan([scene], {audio: {file: ''}})).join(), /audio.file/);
  const cut = {...scene, transition_in: {type: 'constructor', duration: 0.3}};
  assert.match(validatePlan(plan([scene, cut])).join(), /transition_in.type/);
  assert.equal(isMixed(plan([scene, cut])), false);
});

test('a layer must reach a frame of its scene on the film clock', () => {
  const problems = (times) => validatePlan(plan([{image: 'room.png', duration: 1, layers: [{image: 'word.png', ...times}]}]));
  for (const times of [{from: 0.001, to: 0.002}, {from: 1}, {from: 1.2, to: 2}]) {
    assert.match(problems(times).join(), /scene 1, layer 1.*frame/);
  }
  assert.match(problems({from: ' '}).join(), /from must be/);
  assert.deepEqual(problems({from: 29 / 30, to: 1}), []);
  assert.deepEqual(problems({from: 0.5, to: 2}), []);
});

test('retiming takes the nearest engine frame and holds the last one', () => {
  assert.deepEqual(frameMap({duration: 0.1}, 30, 60, 100), [0, 2, 4]);
  assert.deepEqual(frameMap({duration: 0.2}, 30, 24, 100), [0, 1, 2, 2, 3, 4]);
  assert.deepEqual(frameMap({start: 1, duration: 0.1}, 30, 30, 32), [30, 31, 31]);
  assert.match(fitFilter('contain', 1080, 1920, '#101010'), /pad=1080:1920.*color=0x101010/);
  assert.match(fitFilter('cover', 1080, 1920), /crop=1080:1920/);
});

test('three engines with different clocks join into one film at the film size and frame rate', {skip}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-compose-'));
  const out = path.join(dir, 'film.mp4');
  const report = await compose(plan([
    {engine: 'torph-text', duration: 0.5},
    {engine: 'paper-shader', duration: 0.5, transition_in: {type: 'fade', duration: 0.2}},
    {engine: 'launch-type', duration: 0.5, fit: 'contain'}], {background: '#101010'}), {out, work: path.join(dir, 'work')});
  assert.equal(report.scenes[2].engine_fps, 60);
  // an engine that can lay itself out draws at the film's own frame instead of being cropped into it
  assert.deepEqual(report.scenes[0].engine_size, [540, 960]);
  assert.equal(report.film.frames, 39);   // 15 + 15 + 15 frames, minus a 0.2 s (6 frame) crossfade
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height,r_frame_rate,nb_frames', '-of', 'json', out], {encoding: 'utf8'});
  const s = JSON.parse(probe.stdout).streams[0];
  assert.deepEqual([s.width, s.height, s.r_frame_rate, Number(s.nb_frames)], [540, 960, '30/1', 39]);
  assert.ok(report.scenes.every((sc) => sc.flat_frames.length === 0));
  fs.rmSync(dir, {recursive: true, force: true});
});

const LOOK = {ground: '#f4efe6', ink: '#1b1a22', accent: '#e4482b'};

test('a plan for a mixed film is checked in plain sentences and an old plan stays on the old path', () => {
  assert.equal(isMixed(JSON.parse(fs.readFileSync(EXAMPLE, 'utf8'))), false);
  const mixed = plan([
    {engine: 'fluid-ink', duration: 1, layers: [{engine: 'launch-type', key: 'ground', from: 0.2, fade: 0.1}]},
    {engine: 'reels-graph', duration: 1, transition_in: {type: 'match', duration: 0.3, from: [0.5, 0.5, 0.2], to: [0.1, 0.6, 0.05]}}],
  {look: LOOK, blur: 8, carriers: [{shape: 'dot', color: 'accent', keys: [[0, 0.5, 0.5, 0.1], [1, 0.1, 0.6, 0.05]]}]});
  assert.equal(isMixed(mixed), true);
  assert.deepEqual(validatePlan(mixed), []);
  const says = (p, part) => assert.ok(validatePlan(p).some((e) => e.includes(part)), `${part}: ${validatePlan(p).join(' | ')}`);
  says({...mixed, look: {...LOOK, ink: 'black'}}, 'look.ink must be #rrggbb');
  says({...mixed, look: {...LOOK, sepia: 1}}, 'look has no setting "sepia"');
  says({...mixed, blur: 200}, 'blur must be');
  says({...mixed, carriers: [{shape: 'dot', keys: [[1, 0.5, 0.5, 0.1], [0, 0.1, 0.6, 0.05]]}]}, 'rising times');
  says(plan([mixed.scenes[0], {...mixed.scenes[1], transition_in: {type: 'match', duration: 0.3}}]), 'transition_in.from must be');
  says(plan([{engine: 'fluid-ink', clip: 'a.mp4', duration: 1}]), 'give one of engine, clip or image');
  says(plan([{...mixed.scenes[0], layers: [{engine: 'launch-type', blend: 'burn', to: 0}]}]), 'blend must be one of');
  says({...mixed, scenes: [mixed.scenes[0], {engine: 'reels-graph', duration: 1, transition_in: {type: 'fade', duration: 0.3}}]}, 'uses the seams');
});

test('the timeline overlaps two scenes by the seam and says how far through it a frame is', () => {
  const t = timeline(plan([{engine: 'fluid-ink', duration: 1}, {engine: 'reels-graph', duration: 1, transition_in: {type: 'iris', duration: 0.2}}]));
  assert.equal(t.total, 54);
  assert.deepEqual(frameAt(t, 23), {scene: 0});
  const at = frameAt(t, 24);
  assert.deepEqual([at.scene, at.next, at.k > 0 && at.k < 0.1], [0, 1, true]);
  assert.deepEqual(frameAt(t, 30), {scene: 1});
});

test('a film takes the palette of the whole reel: ground, ink and accent land in place and hues stay apart', () => {
  const own = ['#111018', '#ffc21a', '#f6f4ee', '#ff4f2e', '#2ec4b6'], out = recolour(own, LOOK, '#111018');
  assert.equal(out['#111018'], LOOK.ground);
  assert.ok(colorDistance(out['#f6f4ee'], LOOK.ink) < 0.03);
  assert.ok(colorDistance(out['#ffc21a'], LOOK.accent) < 0.02);
  const strong = ['#ffc21a', '#ff4f2e', '#2ec4b6'].map((c) => out[c]);
  for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) assert.ok(colorDistance(strong[a], strong[b]) > 0.08, `${strong[a]} ${strong[b]}`);
  assert.ok(colorDistance(recolour(own, {...LOOK, second: '#2438e8'}, '#111018')['#ff4f2e'], '#2438e8') < 0.02);
  // A film that floods the frame with an accent for one beat still stands on its paper.
  assert.equal(groundOf(['#f4eee3', '#16151b', '#2438e8'], ['#2438e8', '#2438e8', '#f0eadf']), '#f4eee3');
  const mine = paletteParams({id: 'reels-graph', params: {}}, LOOK, {values: {label: 'x'}}, undefined, {accent: '#2f7cf6'});
  assert.deepEqual(mine, {values: {label: 'x', accent: LOOK.accent}});
  assert.deepEqual(paletteParams({id: 'x', params: {background: {type: 'string', default: '#000000'}}}, LOOK, {background: '#123456'}), {});
});

test('the cohesion report names a flash on a bare cut, a medium that changes with nothing carried and a foreign ground', () => {
  const cut = (type, a, b, extra = {}) => ({scene: 2, type, before: {light: a}, after: {light: b}, ...extra});
  assert.equal(cohesion([cut('cut', 0.9, 0.85)], []).length, 0);
  assert.match(cohesion([cut('cut', 0.1, 0.9)], [])[0], /brightness jumps/);
  assert.match(cohesion([cut('cut', 0.9, 0.9, {media: ['fluid', 'launch'], carried: false})], [])[0], /medium changes/);
  assert.equal(cohesion([cut('match', 0.9, 0.9, {media: ['fluid', 'launch'], carried: false})], []).length, 0);
  assert.match(cohesion([], [{ground: '#2ec4b6', share: 0.6}], LOOK)[0], /none of the film's own colours/);
});

test('the finisher keeps a still through a moving shot and releases the frames that have passed', {skip, timeout: 120000}, async () => {
  const {page, close} = await kit.openEngine('meme-inserts', {params: {width: 160, height: 90}});
  try {
    const counts = await page.evaluate(async () => {
      const {finish} = await import('/kit/finish-page.mjs');
      finish.setup({width: 160, height: 90, fps: 24, background: '#000000'});
      const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
      canvas.width = canvas.height = 32;
      const still = canvas.toDataURL();
      const gl = WebGL2RenderingContext.prototype;
      const live = new Set(), upload = gl.texImage2D, remove = gl.deleteTexture;
      let stillReads = 0;
      gl.texImage2D = function (...args) {
        if (args.at(-1).src === still) stillReads++;
        live.add(this.getParameter(this.TEXTURE_BINDING_2D));
        return upload.apply(this, args);
      };
      gl.deleteTexture = function (texture) {
        live.delete(texture);
        return remove.call(this, texture);
      };
      for (let frame = 0; frame < 16; frame++) {
        g.fillStyle = 'rgb(' + frame * 10 + ',0,0)'; g.fillRect(0, 0, 32, 32);
        await finish.draw({a: [{file: still}, {file: canvas.toDataURL(), opacity: 0.5}], frame, time: frame / 24});
      }
      return {stillReads, kept: live.size};
    });
    assert.deepEqual(counts, {stillReads: 1, kept: 2});
  } finally { await close(); }
});

test('a held stack keeps its glow while the lens moves, and a fade or seam invalidates it', {skip, timeout: 120000}, async () => {
  const {page, close} = await kit.openEngine('meme-inserts', {params: {width: 160, height: 90}});
  try {
    const result = await page.evaluate(async () => {
      const {finish} = await import('/kit/finish-page.mjs');
      const look = {ground: '#111111', ink: '#ffffff', accent: '#ffa060', weave: 1, grain: 0.8, vignette: 0, halation: 0.8, paper: 0};
      finish.setup({width: 160, height: 90, fps: 24, background: look.ground, look});
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = 160; c.height = 90;
      g.fillStyle = '#606060'; g.fillRect(0, 0, 160, 90);
      const base = {file: c.toDataURL()};
      g.fillStyle = '#ffffff'; g.fillRect(40, 20, 40, 40);
      const file = c.toDataURL(), gl = WebGL2RenderingContext.prototype, draw = gl.drawArrays;
      let passes;
      gl.drawArrays = function (...args) { passes++; return draw.apply(this, args); };
      const render = async (frame, opacity = 1, extra = {}) => {
        passes = 0;
        const {png} = await finish.draw({a: [base, {file, opacity}], frame, time: frame / 24, ...extra});
        return {png, passes};
      };
      const start = await render(0), hold = await render(1), faded = await render(1, 0.5);
      const restored = await render(1);
      await render(1, 1, {b: [base], seam: {type: 'iris'}, k: 0.5});
      const again = await render(1);
      const mark = {carriers: [{shape: 'dot', keys: [[2 / 24, 0.25, 0.5, 0.2], [3 / 24, 0.75, 0.5, 0.2]]}]};
      const before = await render(1, 1, mark), first = await render(2, 1, mark), last = await render(3, 1, mark);
      const after = await render(4, 1, mark), end = await render(4, 1, mark);
      const shown = first.png !== (await render(2)).png && last.png !== (await render(3)).png;
      return {moved: start.png !== hold.png, faded: faded.png !== hold.png, same: restored.png === hold.png && again.png === hold.png,
        shown, hidden: before.png === hold.png && before.passes === 1 && after.png === end.png && end.passes === 1,
        reused: hold.passes, rebuilt: restored.passes > 1 && again.passes > 1};
    });
    assert.deepEqual(result, {moved: true, faded: true, same: true, shown: true, hidden: true, reused: 1, rebuilt: true});
  } finally { await close(); }
});

test('even and odd layer counts keep both sides of a seam intact through the carriers', {skip}, async (t) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-layers-'));
  t.after(() => fs.rmSync(work, {recursive: true, force: true}));
  const [red, blue] = ['red', 'blue'].map((colour) => {
    const file = path.join(work, colour + '.png');
    const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `color=c=${colour}:s=32x32`, '-frames:v', '1', file], {encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    return {file};
  });
  const finisher = await openFinisher({width: 160, height: 90, work});
  t.after(() => finisher.close());
  const carriers = ['dot', 'ring'].map(shape => ({shape, keys: [[0, 0.2, 0.2, 0.1], [1, 0.8, 0.8, 0.1]]}));
  const draw = (a, b, stats) => finisher.draw({a, b, stats, carriers, seam: {type: 'iris'}, k: 0.4, frame: 10, time: 1 / 3});
  const ref = await draw([red], [blue]);
  assert.ok(ref.stats.light > 0);
  assert.notDeepEqual((await draw([blue], [red])).png, ref.png);
  // Adding a fully covered layer changes which target holds the picture.
  for (const [a, b] of [[[blue, red], [blue]], [[red], [red, blue]], [[blue, red], [red, blue]]]) {
    const shot = await draw(a, b, false);
    assert.equal(shot.stats, null);
    assert.deepEqual(shot.png, ref.png);
  }
});

test('a mixed film: layers, a seam, a carrier and the shared look come out as one MP4, and its sheet without one', {skip}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-mixed-')), out = path.join(dir, 'film.mp4');
  const film = plan([
    {engine: 'launch-shapes', start: 1, duration: 0.4, layers: [{engine: 'launch-type', start: 2, key: 'ground', box: [0.1, 0.05, 0.8, 0.3], opacity: 0.9}]},
    {engine: 'launch-charts', start: 3, duration: 0.4, transition_in: {type: 'match', duration: 0.2, from: [0.5, 0.45, 0.2], to: [0.5, 0.5, 0.3]}}],
  {size: {width: 270, height: 480}, look: LOOK, carriers: [{shape: 'dot', color: 'accent', keys: [[0, 0.2, 0.2, 0.1], [0.6, 0.8, 0.8, 0.1]]}]});
  const report = await compose(film, {out, work: path.join(dir, 'work')});
  assert.equal(report.film.frames, 18);
  for (const scene of report.scenes) for (const source of [scene, ...scene.layers]) {
    assert.equal(source.checked, true);
    assert.deepEqual(source.critique.filter((c) => c.status === 'FAIL'), []);
  }
  assert.deepEqual(report.scenes.map((s) => s.recoloured), [true, true]);
  assert.equal(report.scenes[0].layers[0].engine, 'launch-type');
  assert.ok(report.cuts[0].light.every((l) => l > 0.7), JSON.stringify(report.cuts));   // dark films stand on the light ground now
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height,nb_frames', '-of', 'json', out], {encoding: 'utf8'});
  const s = JSON.parse(probe.stdout).streams[0];
  assert.deepEqual([s.width, s.height, Number(s.nb_frames)], [270, 480, 18]);
  const sheet = path.join(dir, 'seams.png'), seams = await compose(film, {sheet, work: path.join(dir, 'sheet')});
  assert.ok(fs.statSync(sheet).size > 10000);
  assert.equal(seams.out, undefined);
  // The same frame comes out the same whichever of the two asked for it.
  assert.ok(fs.readFileSync(path.join(report.work, 'film/00008.png')).equals(fs.readFileSync(path.join(seams.work, 'film/00008.png'))));
  fs.rmSync(dir, {recursive: true, force: true});
});

test('a missing score or a file with no audio fails before the first scene', {skip: hasFfmpeg ? false : 'ffmpeg is not installed'}, async (t) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-sound-'));
  t.after(() => fs.rmSync(work, {recursive: true, force: true}));
  const silent = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=64x64:r=30:d=0.2', path.join(work, 'silent.mp4')]);
  assert.equal(silent.status, 0);
  const empty = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'anullsrc', '-frames:a', '0', path.join(work, 'empty.wav')]);
  assert.equal(empty.status, 0);
  for (const [file, blur] of [['missing.wav', 0], ['silent.mp4', 1], ['empty.wav', 0]]) {
    const film = plan([{engine: 'meme-inserts', duration: 0.25}], {audio: {file}, blur});
    await assert.rejects(compose(film, {work, planDir: work, out: path.join(work, 'cut.mp4')}), (err) =>
      err.message.includes('audio.file') && err.message.includes(file));
    assert.ok(!fs.readdirSync(work, {recursive: true}).some((p) => p.includes('scene-')));
  }
});

test('music shorter than the film never cuts the picture, and longer music stops with it', {skip: hasFfmpeg ? false : 'ffmpeg is not installed'}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-audio-')), video = path.join(dir, 'video.mp4');
  spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=64x64:r=30:d=2', '-pix_fmt', 'yuv420p', video]);
  for (const [seconds, short] of [[0.5, true], [4, false]]) {
    const file = `music-${seconds}.wav`, out = path.join(dir, `film-${seconds}.mp4`);
    spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `sine=d=${seconds}`, path.join(dir, file)]);
    const note = deliver({audio: {file}}, video, out, dir, 2);
    assert.equal(Boolean(note), short, String(note));
    const seen = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_type,nb_read_frames,duration', '-of', 'json', out], {encoding: 'utf8'}).stdout).streams;
    assert.equal(Number(seen.find((x) => x.codec_type === 'video').nb_read_frames), 60);
    assert.ok(Math.abs(Number(seen.find((x) => x.codec_type === 'audio').duration) - 2) < 0.05);
  }
  fs.rmSync(dir, {recursive: true, force: true});
});

test('a plain film can use one way of an engine that has several', {skip}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-way-'));
  const report = await compose(plan([{engine: 'launch-shapes', start: 1, duration: 0.1, params: {way: 'mg-flat-vector'}}], {size: {width: 270, height: 480}}),
    {out: path.join(dir, 'film.mp4'), work: path.join(dir, 'work')});
  assert.equal(report.film.frames, 3);
  fs.rmSync(dir, {recursive: true, force: true});
});

test('a shorter revision never encodes a tail from the same work folder', {skip}, async (t) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-revise-'));
  t.after(() => fs.rmSync(work, {recursive: true, force: true}));
  const out = path.join(work, 'review.mp4');
  for (const mixed of [false, true]) {
    let previous;
    for (const n of [8, 3]) {
      const scene = {engine: 'meme-inserts', params: {insert: 'focus-lines', background: '#142036'}, duration: n / 30};
      const r = await compose(plan([scene], {size: {width: 144, height: 256}, blur: mixed ? 1 : 0}), {work, out});
      assert.equal(path.dirname(r.work), work);
      assert.notEqual(previous, r.work);
      previous = r.work;
      const seen = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=nb_read_frames', '-of', 'json', out], {encoding: 'utf8'});
      assert.equal(Number(JSON.parse(seen.stdout).streams[0].nb_read_frames), n);
    }
  }
});

test('a failed scene stops the queue while an active scene finishes', {skip}, async (t) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-stop-'));
  t.after(() => fs.rmSync(work, {recursive: true, force: true}));
  t.mock.method(os, 'availableParallelism', () => 3);   // two scene workers
  fs.writeFileSync(path.join(work, 'bad.png'), 'broken image');
  fs.writeFileSync(path.join(work, 'ok.ppm'), 'P6\n1 1\n255\nred');
  const scene = {image: 'ok.ppm', duration: 1};
  const film = plan([{...scene, image: 'bad.png'}, scene, scene]);
  await assert.rejects(compose(film, {work, planDir: work, sheet: path.join(work, 'review.png')}), /ffmpeg failed/);
  const dir = path.join(work, fs.readdirSync(work).find((f) => f.startsWith('framemotion-film-')));
  assert.ok(fs.existsSync(path.join(dir, 'scene-02/image.png')));
  assert.ok(!fs.existsSync(path.join(dir, 'scene-03')));
});

test('a mixed sheet and full film agree on layer offsets, repeated ticks and both sides of a seam', {skip, timeout: 120000}, async (t) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-ticks-'));
  t.after(() => fs.rmSync(work, {recursive: true, force: true}));
  const shot = (fps, background) => ({engine: 'meme-inserts', start: 0.25, params: {fps, insert: 'focus-lines', length: 0.5, background}});
  const film = plan([
    {...shot(24, '#163648'), duration: 0.44, layers: [{...shot(12, '#104238'), opacity: 0.5, from: 0.08, to: 0.4}]},
    {...shot(24, '#583416'), duration: 0.44, transition_in: {type: 'iris', duration: 0.16}},
  ], {fps: 25, size: {width: 160, height: 90}});
  const full = await compose(film, {work, out: path.join(work, 'full.mp4')});
  assert.equal(full.film.frames, 18);
  assert.equal(full.scenes[0].engine_frames, 6);
  assert.equal(full.scenes[0].layers[0].engine_frames, 3);
  const sheet = await compose(film, {work, sheet: path.join(work, 'review.png')});
  const samples = fs.readdirSync(path.join(sheet.work, 'film')).sort();
  assert.ok(samples.includes('00008.png') && samples.includes('00011.png'));
  for (const f of samples) {
    assert.ok(fs.readFileSync(path.join(full.work, 'film', f)).equals(fs.readFileSync(path.join(sheet.work, 'film', f))), f);
  }
});

test('the finisher allocates full-size targets only when a layer, marker or seam needs them', {skip, timeout: 120000}, async () => {
  const {page, close} = await kit.openEngine('meme-inserts', {params: {width: 160, height: 90}});
  try {
    const counts = await page.evaluate(async () => {
      const {finish} = await import('/kit/finish-page.mjs');
      const gl = WebGL2RenderingContext.prototype, allocate = gl.texStorage2D;
      let full = 0;
      gl.texStorage2D = function (...args) {
        if (args[3] === 160 && args[4] === 90) full++;
        return allocate.apply(this, args);
      };
      finish.setup({width: 160, height: 90, fps: 25, background: '#111111'});
      const a = [{file: window.__framemotion.canvas.toDataURL()}];
      const render = async (extra) => {
        await finish.draw({a, frame: 1, time: 0.04, ...extra});
        return full;
      };
      const marker = {carriers: [{shape: 'dot', keys: [[0, 0, 0, 0.2], [1, 1, 1, 0.2]]}]};
      const seam = {b: a, seam: {type: 'iris'}, k: 0.5};
      return [await render({}), await render(marker), await render({a: [...a, ...a]}), await render(seam), await render(seam)];
    });
    assert.deepEqual(counts, [1, 2, 2, 3, 3]);
  } finally { await close(); }
});

test('a sheet chooses the launch palette from the same source frames as the movie', {skip, timeout: 120000}, async (t) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-swatches-'));
  t.after(() => fs.rmSync(work, {recursive: true, force: true}));
  // The cut opens on ink. The sheet's three visible samples fall on yellow.
  const scene = {engine: 'launch-shapes', start: 2.35, duration: 2.8, params: {light: 0}};
  const look = {ground: '#160e23', ink: '#eee9ef', accent: '#db3825', match: 1, grain: 0};
  const film = plan([scene], {fps: 3, size: {width: 224, height: 224}, look});
  const full = await compose(film, {work, out: path.join(work, 'film.mp4'), once: true});
  const sheet = await compose(film, {work, sheet: path.join(work, 'sheet.png'), once: true});
  assert.deepEqual(sheet.scenes[0].colors, full.scenes[0].colors);
  assert.equal(sheet.scenes[0].engine_frames, 3);
  for (const f of fs.readdirSync(path.join(sheet.work, 'film'))) {
    assert.ok(fs.readFileSync(path.join(sheet.work, 'film', f)).equals(fs.readFileSync(path.join(full.work, 'film', f))), f);
  }
});

test('a review sheet grades and keys the same colours as the finished film', {skip, timeout: 120000}, async (t) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-colour-'));
  t.after(() => fs.rmSync(work, {recursive: true, force: true}));
  // The three visible frames on the sheet have a yellow field. The movie's
  // first, middle and last frames have a blue one.
  const clip = path.join(work, 'colour.mp4');
  const source = "color=#19345A:s=160x90:r=25:d=1,drawbox=c=#F1D870:t=fill:enable='between(n,3,9)+between(n,14,22)',drawbox=c=red:t=fill:x=45:y=20:w=70:h=50";
  const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', source, '-c:v', 'libx264', clip], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
  for (const keyed of [false, true]) {
    const scene = keyed ? {clip, start: 0.4, duration: 1, layers: [{clip, key: 'ground'}]} : {clip, duration: 1};
    const look = keyed ? undefined : {ground: '#160e23', ink: '#eee9ef', accent: '#db3825', match: 1};
    const film = plan([scene], {fps: 25, size: {width: 160, height: 90}, look});
    const full = await compose(film, {work, out: path.join(work, 'film.mp4')});
    const sheet = await compose(film, {work, sheet: path.join(work, 'review.png')});
    const frames = fs.readdirSync(path.join(sheet.work, 'film')).sort();
    assert.deepEqual(frames, ['00005.png', '00014.png', '00021.png']);
    for (const f of frames) {
      assert.ok(fs.readFileSync(path.join(sheet.work, 'film', f)).equals(fs.readFileSync(path.join(full.work, 'film', f))), f);
    }
  }
});

test('without a look the lens still dithers half tones at the requested frame', {skip, timeout: 120000}, async () => {
  const {page, close} = await kit.openEngine('meme-inserts', {params: {width: 160, height: 90}});
  try {
    const result = await page.evaluate(async () => {
      const {finish} = await import('/kit/finish-page.mjs');
      finish.setup({width: 160, height: 90, fps: 24, background: '#000000'});
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = 160; c.height = 90;
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 160, 90);
      const a = [{file: c.toDataURL(), opacity: 0.5}];
      const draw = async (frame) => (await finish.draw({a, frame, time: frame / 24})).png;
      const start = await draw(0), next = await draw(1), back = await draw(0);
      const image = new Image(); image.src = start; await image.decode();
      g.drawImage(image, 0, 0);
      const red = g.getImageData(0, 0, 160, 90).data.filter((_, i) => i % 4 === 0);
      return [start === back, start !== next, Math.max(...red) - Math.min(...red)];
    });
    assert.deepEqual(result, [true, true, 1]);
  } finally { await close(); }
});

test('a long portrait review keeps its last row and a short sheet keeps its size', {skip, timeout: 120000}, async () => {
  const {page, close} = await kit.openEngine('meme-inserts', {params: {width: 160, height: 90}});
  try {
    const sizes = await page.evaluate(async () => {
      const {finish} = await import('/kit/finish-page.mjs');
      finish.setup({width: 16, height: 320, fps: 24, background: '#000000'});
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = 16; c.height = 320;
      const row = color => {
        g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
        return {label: 'test', files: [c.toDataURL()]};
      };
      const blue = row('blue'), red = row('red');
      const check = async (count) => {
        const img = new Image();
        img.src = await finish.sheet([...Array(count - 1).fill(blue), red]);
        await img.decode();
        g.drawImage(img, 14, img.height - 22, 1, 1, 0, 0, 1, 1);
        return [img.height, g.getImageData(0, 0, 1, 1).data[0]];
      };
      return [await check(3), await check(143)];
    });
    assert.deepEqual(sizes[0], [1390, 255]);
    assert.ok(sizes[1][0] > 64000 && sizes[1][0] <= 65535);
    assert.equal(sizes[1][1], 255);
  } finally { await close(); }
});

test('a clip sheet keeps only the sampled frames and holds the real last picture', {skip}, async (t) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-clip-'));
  t.after(() => fs.rmSync(work, {recursive: true, force: true}));
  const video = path.join(work, 'video.mp4'), delayed = path.join(work, 'delayed.mp4');
  const generate = (file, options) => {
    const r = spawnSync('ffmpeg', ['-v', 'error', ...options, '-f', 'lavfi', '-i', 'testsrc2=s=160x90:r=25:d=1',
      '-c:v', 'libx264', '-fps_mode', 'passthrough', file], {encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
  };
  generate(video, []);
  generate(delayed, ['-f', 'lavfi', '-i', 'anullsrc=d=1.4', '-itsoffset', '0.4']);
  // At 0.76 the first sample is the final picture, leaving an empty tail.
  // At 0.96 the final picture is the only one and must come from the tail.
  for (const [clip, start, count] of [[video, 0.01, 3], [video, 0.6, 2], [video, 0.76, 1], [video, 0.96, 1], [delayed, 0, 3]]) {
    const film = plan([{clip, start, duration: 1}], {fps: 25, size: {width: 160, height: 90}});
    const sheet = await compose(film, {work, sheet: path.join(work, 'review.png')});
    const full = await compose(film, {work, out: path.join(work, 'film.mp4')});
    const samples = fs.readdirSync(path.join(sheet.work, 'film')).sort();
    assert.deepEqual(samples, ['00005.png', '00014.png', '00021.png']);
    for (const file of samples) {
      assert.deepEqual(fs.readFileSync(path.join(sheet.work, 'film', file)), fs.readFileSync(path.join(full.work, 'film', file)));
    }
    assert.equal(fs.readdirSync(path.join(sheet.work, 'scene-01')).length, count);
  }
});

test('a trim reads the original PNGs once and a tail hold still reaches the film', {skip}, async (t) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-trim-'));
  t.after(() => fs.rmSync(work, {recursive: true, force: true}));
  const scene = {engine: 'meme-inserts', start: 0.3, params: {insert: 'focus-lines', background: '#142036', length: 0.4}};
  const out = path.join(work, 'cut.mp4');
  const faster = {...scene, params: {...scene.params, fps: 60}, duration: 7 / 30};
  const report = await compose(plan([{...scene, duration: 3 / 30}, {...scene, duration: 5 / 30}, faster],
    {size: {width: 144, height: 256}}), {work, out});
  for (const name of ['scene-01', 'scene-02']) {
    assert.deepEqual(fs.readdirSync(path.join(report.work, name)).sort(),
      [9, 10, 11].map(f => `meme-inserts-${String(f).padStart(5, '0')}.png`));
  }
  assert.deepEqual(report.scenes.map(s => s.repeated), [[9, 10, 11], [9, 10, 11], [18, 20, 22, 23]]);
  const dir = path.join(report.work, 'scene-03');
  for (const [k, source] of [18, 20, 22, 23].entries()) {
    assert.deepEqual(fs.readFileSync(path.join(dir, 'seq', `0000${k}.png`)),
      fs.readFileSync(path.join(dir, `meme-inserts-000${source}.png`)));
  }
  const seen = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=nb_read_frames', '-of', 'json', out], {encoding: 'utf8'});
  assert.equal(Number(JSON.parse(seen.stdout).streams[0].nb_read_frames), 15);
});

test('automatic launch palettes keep small text legible without rewriting supplied colours', () => {
  const entries = kit.registry().engines;
  for (const [id, small] of [['launch-type', '#b8ff00'], ['launch-type-pl', '#b8ff00'],
    ['launch-shapes', '#ffc21a'], ['launch-charts', '#a8998a'], ['launch-overlays', '#ffb224']]) {
    const entry = entries.find((e) => e.id === id);
    const auto = paletteParams(entry, LOOK).colors;
    assert.ok(auto[small] && auto[small] !== (recolour(entry.colors, LOOK)[small] ?? small), id);
    assert.equal(paletteParams(entry, LOOK, {colors: {[small]: '#cccccc'}}).colors, undefined);
    assert.equal(paletteParams(entry, LOOK, {film: 'mine'}).colors, undefined);
  }
});

test('the mixed example end card passes its own critique and covers the cut', {skip}, async () => {
  const example = JSON.parse(fs.readFileSync(new URL('mixed-film.example.json', EXAMPLE)));
  const scene = example.scenes.at(-1);
  const entry = kit.registry().engines.find((e) => e.id === scene.engine);
  const params = {...example.size, ...scene.params, ...paletteParams(entry, example.look, scene.params)};
  const report = await kit.renderFrames(scene.engine, {params, frames: ({fps, totalFrames}) =>
    [Math.round(scene.start * fps), totalFrames - 1]});
  assert.equal(kit.renderFailure(report), null);
  assert.ok(report.engine.duration + 1e-9 >= scene.start + scene.duration);
});
