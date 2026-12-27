import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {frameMap, joinFilter, timeline, validatePlan} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/compose.mjs';

const plan = (fps, scenes) => ({schema: 'film-plan/1', fps, size: {width: 64, height: 64}, scenes});
const shot = (duration, transition_in) => ({engine: 'lyric-sync', duration, transition_in});

test('round each absolute cut once, including the lengths used for plain frame maps', () => {
  for (const fps of [24, 25, 30, 50, 60]) {
    const film = plan(fps, Array.from({length: 100}, () => shot(60 / 126)));
    const line = timeline(film);
    assert.equal(line.total, Math.round(6000 * fps / 126));
    for (const [i, {first, frames}] of line.scenes.entries()) {
      assert.equal(first, Math.round(i * 60 * fps / 126));
      const map = frameMap({...film.scenes[i], frames}, fps, 30, 300);
      assert.equal(first + map.length, Math.round((i + 1) * 60 * fps / 126));
    }
  }
  assert.equal(timeline(plan(30, Array(99).fill(shot(0.05)))).total, 149);
});

test('overlap starts and ends come from the same clock as the cuts', () => {
  for (const type of ['fade', 'iris']) {
    const film = plan(30, Array.from({length: 50}, (_, i) => shot(0.43, i ? {type, duration: 0.08} : undefined)));
    const line = timeline(film);
    for (const [i, {first, frames, seam}] of line.scenes.entries()) {
      assert.equal(first, Math.round(i * 35 * 30 / 100));
      assert.equal(first + frames, Math.round((i * 35 + 43) * 30 / 100));
      if (i) assert.equal(first + seam, Math.round(((i - 1) * 35 + 43) * 30 / 100));
    }
  }
});

test('a scene or transition that vanishes on the frame grid fails before drawing', () => {
  for (const scenes of [[shot(0.001)], [shot(1), shot(1, {type: 'fade', duration: 0.001})],
    [shot(1), shot(1, {type: 'fade', duration: 0.99})]]) {
    assert.ok(validatePlan(plan(30, scenes)).some((e) => /frame/.test(e)));
  }
});

test('catch a duration too long for a full sequence while allowing sparse sheets and real long films', () => {
  const long = plan(30, [shot(5e8)]);
  assert.match(validatePlan(long).join(), /scene 1.*15000000000 frames/);
  assert.deepEqual(validatePlan(long, undefined, {sheet: true}), []);
  assert.throws(() => frameMap(shot(5e8), 30, 25, 1500), /15000000000 frames/);
  const mix = plan(30, [{image: 'first.png', duration: 5e7}, {image: 'last.png', duration: 5e7}]);
  assert.match(validatePlan(mix).join(), /finished film.*3000000000 frames/);
  assert.deepEqual(validatePlan(plan(30, [shot(3600)])), []);
});

test('successive transitions can touch without asking for three scenes at once', () => {
  for (const type of ['fade', 'iris']) {
    const fade = (duration) => shot(1, {type, duration});
    assert.deepEqual(validatePlan(plan(30, [shot(1), fade(.5), fade(.5)])), []);
    assert.ok(validatePlan(plan(30, [shot(1), fade(.5), fade(.6)])).some((e) => /overlap/.test(e)));
  }
});

test('a cut before a fade and four single frames encode to their planned lengths',
  {skip: spawnSync('ffmpeg', ['-version'], {stdio: 'ignore'}).status !== 0}, () => {
    for (const scenes of [[shot(.43), shot(.43), shot(.43, {type: 'fade', duration: .08}), shot(.43)],
      [shot(1), shot(1, {type: 'fade', duration: .5}), shot(1, {type: 'fade', duration: .5})],
      Array(4).fill(shot(.034))]) {
      const film = plan(30, scenes), line = timeline(film);
      const {filter, last} = joinFilter(film, line, 30);
      const inputs = line.scenes.flatMap(({frames}) => ['-f', 'lavfi', '-i', `color=s=32x32:r=30,trim=end_frame=${frames}`]);
      const result = spawnSync('ffmpeg', ['-v', 'error', ...inputs, '-filter_complex', filter.replace(/;$/, ''),
        '-map', last, '-r', '30', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], {stdio: ['ignore', 'pipe', 'pipe']});
      assert.equal(result.status, 0, result.stderr?.toString());
      assert.equal(result.stdout.length / (32 * 32), line.total);
    }
  });

test('ties go forward without duplicate ticks on an offset source', () => {
  for (const [fps, start] of [[30, .35], [50, .15], [60, .175]]) {
    const first = Math.round(fps * start);
    assert.deepEqual(frameMap({duration: 1, start}, fps, fps, 500),
      Array.from({length: fps}, (_, i) => i + first));
    assert.equal(frameMap({duration: 1, start: start - 1e-7}, fps, fps, 500)[0], first - 1);
  }
  assert.deepEqual(frameMap({duration: 10}, 60, 30, 1000),
    Array.from({length: 600}, (_, i) => Math.round(i / 2)));
});

test('layers share the absolute cut clock at both edges', () => {
  for (const fps of [30, '30000/1001']) {
    const scene = {...shot(.04), layers: [{from: 0, to: .04}, {from: .02}]};
    const {scenes} = timeline(plan(fps, [shot(.04), shot(.04), scene]));
    assert.equal(scenes[2].frames, 2);
    assert.deepEqual(scenes[2].layers, [{from: 0, to: 2}, {from: 1, to: Infinity}]);
  }
});
