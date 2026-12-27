#!/usr/bin/env node
// Join scenes from different engines into one film (film-plan/1), on one clock, size and frame rate.
//
//   node kit/compose.mjs plan.json --out film.mp4 [--work DIR] [--gpu] [--once] [--allow-flat] [--allow-critique]
//   node kit/compose.mjs plan.json --sheet seams.png     every cut and one picture per scene, without the film
//
// Each scene is rendered by its own engine at the engine's size and frame rate, then retimed to the
// film's frame rate (output frame k shows the engine frame nearest to start + k / fps), fitted to the
// film's size (cover crops, contain pads with the film's background) and encoded. Scenes are joined
// with a straight cut, or a short ffmpeg crossfade (transition_in) where the plan asks for one. An
// optional audio file is laid under the whole film. Nothing is downloaded; ffmpeg must be on PATH.
//
// A plan with a "look", "carriers", "layers", "blur" or one of the seams of finish.mjs is a film made of several
// engines on purpose: they share a palette, a lens, layers inside one shot and movement across a cut, and the report
// has a "cohesion" list of what still falls apart. How to plan one: references/mixing-engines.md.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {registry, followTrack, renderFailure, renderFrames, resolveWay, whiteJumps, withBrowsers, ENGINES_ROOT} from './render-engine.mjs';
import {SEAMS, groundOf, openFinisher, paletteParams, colorDistance, lookProblems, seamProblems, layerProblems, carrierProblems} from './finish.mjs';

export const SCHEMA = 'film-plan/1';
// ffmpeg xfade names allowed for transition_in (a straight cut needs no entry).
export const TRANSITIONS = ['fade', 'fadeblack', 'fadewhite', 'dissolve', 'wipeleft', 'wiperight', 'wipeup', 'wipedown',
  'slideleft', 'slideright', 'slideup', 'slidedown', 'circleopen', 'circleclose', 'smoothleft', 'smoothright'];
const isSeam = (type) => typeof type === 'string' && Object.hasOwn(SEAMS, type);

/** True for a plan that needs the finishing pass; any other plan is joined by ffmpeg alone, as before. */
export function isMixed(plan) {
  return Boolean(plan?.look || plan?.carriers?.length || plan?.blur || (Array.isArray(plan?.scenes) && plan.scenes.some((s) =>
    s?.layers?.length || s?.blur || s?.clip !== undefined || s?.image !== undefined || isSeam(s?.transition_in?.type))));
}

// Keep the rational spelling for FFmpeg and reports. Only seconds arithmetic uses a Number.
function filmClock(value) {
  const match = typeof value === 'string' && /^(\d+)\/(\d+)$/.exec(value);
  const [num, den] = match ? [Number(match[1]), Number(match[2])]
    : typeof value === 'number' ? [value, 1] : [value?.num, value?.den];
  if (![num, den].every((x) => Number.isInteger(x) && x > 0 && x <= 2147483647) || num < den || num > 120 * den) return null;
  return {fps: num / den, rate: den === 1 ? num : `${num}/${den}`};
}

// The mapping helpers also accept the numeric quotient used internally for time arithmetic.
function numericFps(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  const clock = filmClock(value);
  if (!clock) throw new RangeError('Invalid film frame rate');
  return clock.fps;
}

/** Problems with a plan, as plain sentences; an empty list means it can be rendered. */
export function validatePlan(plan, reg = registry(), {sheet = false} = {}) {
  const errors = [];
  const ids = new Map(reg.engines.map((e) => [e.id, e]));
  if (plan?.schema !== SCHEMA) errors.push(`schema must be "${SCHEMA}"`);
  if (!filmClock(plan?.fps)) errors.push('fps must be 1 to 120 as an integer, a fraction such as 30000/1001 or {num, den}');
  const {width, height} = plan?.size ?? {};
  for (const [k, v] of [['width', width], ['height', height]]) {
    if (!Number.isInteger(v) || v < 16 || v > 7680 || v % 2) errors.push(`size.${k} must be an even whole number from 16 to 7680`);
  }
  if (plan?.background !== undefined && !/^#[0-9a-fA-F]{6}$/.test(plan.background)) errors.push('background must be #rrggbb');
  const inputs = Array.isArray(plan?.scenes) ? plan.scenes : [];
  if (!inputs.length) errors.push('scenes must list at least one scene');
  errors.push(...lookProblems(plan?.look), ...carrierProblems(plan?.carriers));
  if (plan?.blur !== undefined && !(Number.isInteger(plan.blur) && plan.blur >= 0 && plan.blur <= 64)) errors.push('blur must be a whole number of samples from 0 to 64 (8 is usual)');
  // A scene or a layer draws one thing: an engine, a finished clip or a picture.
  const source = (s, where) => {
    const kinds = ['engine', 'clip', 'image'].filter((k) => s?.[k] !== undefined);
    if (kinds.length > 1) { errors.push(`${where}: give one of engine, clip or image, not ${kinds.join(' and ')}`); return false; }
    if (s?.clip !== undefined || s?.image !== undefined) {
      const file = s[kinds[0]];
      if (typeof file !== 'string' || !file.trim()) errors.push(`${where}: ${kinds[0]} must name a file`);
      if (s.params !== undefined) errors.push(`${where}: params belong to an engine`);
    } else {
      const entry = ids.get(s?.engine);
      if (!entry) { errors.push(`${where}: unknown engine "${s?.engine}"`); return false; }
      // A style, replacement film or timing setting can change the end. Check the actual page below.
      const dynamic = entry.styles || ['way', 'film', 'spec', ...Object.keys(entry.params ?? {}).filter((k) => entry.params[k].timing)]
        .some((k) => s.params?.[k] !== undefined);
      const end = !dynamic && typeof entry.duration === 'number' ? entry.duration : Infinity;
      if ((s.start ?? 0) >= end) errors.push(`${where}: start ${s.start} s is past the end of ${s.engine} (${end} s)`);
      if (s.params !== undefined && (s.params === null || typeof s.params !== 'object' || Array.isArray(s.params))) errors.push(`${where}: params must be an object`);
    }
    if (s.start !== undefined && !(Number.isFinite(s.start) && s.start >= 0)) errors.push(`${where}: start must be 0 or more seconds`);
    if (s.fit !== undefined && !['cover', 'contain'].includes(s.fit)) errors.push(`${where}: fit must be cover or contain`);
    if (s.blur !== undefined && !(Number.isInteger(s.blur) && s.blur >= 0 && s.blur <= 64)) errors.push(`${where}: blur must be a whole number of samples from 0 to 64`);
    if (s.match !== undefined && !(s.match >= 0 && s.match <= 1)) errors.push(`${where}: match must be from 0 to 1`);
    return true;
  };
  inputs.forEach((s, i) => {
    const where = `scene ${i + 1}`;
    if (!source(s, where)) return;
    if (!(Number.isFinite(s.duration) && s.duration > 0)) errors.push(`${where}: duration must be more than 0 seconds`);
    if (s.layers !== undefined && !Array.isArray(s.layers)) errors.push(`${where}: layers must be a list`);
    else (s.layers ?? []).forEach((l, n) => {
      if (source(l, `${where}, layer ${n + 1}`)) errors.push(...layerProblems(l).map((e) => `${where}, layer ${n + 1}: ${e}`));
    });
    const t = s.transition_in;
    if (t !== undefined) {
      if (i === 0) errors.push(`${where}: the first scene has no transition in`);
      if (!TRANSITIONS.includes(t?.type) && !isSeam(t?.type)) errors.push(`${where}: transition_in.type must be one of ${[...Object.keys(SEAMS), ...TRANSITIONS].join(', ')}`);
      if (isSeam(t?.type)) errors.push(...seamProblems(t).map((e) => `${where}: ${e}`));
      const prev = inputs[i - 1];
      if (!(Number.isFinite(t?.duration) && t.duration > 0) || t.duration >= Math.min(s.duration ?? 0, prev?.duration ?? 0)) {
        errors.push(`${where}: transition_in.duration must be more than 0 and shorter than both scenes`);
      }
    }
  });
  // The seams of the finishing pass and ffmpeg's crossfades are joined by different code: one film uses one kind.
  if (isMixed(plan) && inputs.some((s) => TRANSITIONS.includes(s?.transition_in?.type))) errors.push(`a film with a look, layers, carriers, blur or a seam uses the seams ${Object.keys(SEAMS).join(', ')} or straight cuts`);
  if (plan?.audio !== undefined && (typeof plan.audio?.file !== 'string' || !plan.audio.file.trim())) errors.push('audio.file must name a sound file');
  if (!errors.length) {
    const {scenes, total} = timeline(plan);
    scenes.forEach(({frames, seam, layers}, i) => {
      if (!Number.isSafeInteger(frames) || frames < 1) errors.push(`scene ${i + 1}: duration must cover at least one frame`);
      // FFmpeg numbers pictures and counts a padded hold with signed integers.
      if (!sheet && frames > 0x7fffffff) errors.push(`scene ${i + 1}: ${frames} frames are too many for one sequence. Check the duration in seconds or split the scene.`);
      layers?.forEach(({from, to}, n) => {
        if (from >= Math.min(to, frames)) errors.push(`scene ${i + 1}, layer ${n + 1}: from and to must cover at least one frame of the scene`);
      });
      if (!plan.scenes[i].transition_in) return;
      const previous = scenes[i - 1];
      if (!seam || seam >= frames || seam >= previous.frames) {
        errors.push(`scene ${i + 1}: transition must occupy whole frames and be shorter than both scenes`);
      } else if (seam + previous.seam > previous.frames) {
        errors.push(`scene ${i + 1}: transitions overlap on the frame grid`);
      }
    });
    if (!sheet && !errors.length && total > 0x7fffffff && isMixed(plan)) {
      errors.push(`The finished film has ${total} frames. Split it into shorter sequences.`);
    }
  }
  return errors;
}

// A representational error at a half-frame must not turn a steady pan into a hold and a jump.
const nearest = (tick) => Math.round(tick + Math.abs(tick) * Number.EPSILON * 2);
const sourceIndex = (start, k, filmFps, engineFps, count) =>
  Math.min(count - 1, nearest(start * engineFps + k * (engineFps / filmFps)));

/** Engine frame shown at each film frame of a scene (nearest frame, held at the end). */
export function frameMap(scene, filmFps, engineFps, engineFrames) {
  filmFps = numericFps(filmFps);
  const n = scene.frames ?? nearest(scene.duration * filmFps);
  if (n > 0xffffffff) throw new RangeError(`${n} frames cannot fit in one frame map. Check the duration in seconds.`);
  const start = scene.start ?? 0;
  return Array.from({length: n}, (_, k) => sourceIndex(start, k, filmFps, engineFps, engineFrames));
}

// RGB to BT.709, tagged as such: FFmpeg would use BT.601 and players would show other colours in HD.
const BT709 = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv';
const BT709_TAGS = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];

/** ffmpeg filter that fits a picture into the film's size. */
export function fitFilter(fit, width, height, background = '#000000') {
  const bg = background.replace('#', '0x');
  return fit === 'contain'
    ? `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=${bg},setsar=1`
    : `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1`;
}

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
  if (r.error) throw new Error(`ffmpeg is not available: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.trim().slice(-800)}`);
  return r.stdout;
}

// The duration check also catches a missing file or audio track. Run it before
// drawing any scenes and read only as much sound as the film can use.
function soundLength(plan, planDir, seconds) {
  if (!plan.audio) return null;
  const audio = path.resolve(planDir, plan.audio.file);
  try {
    const heard = ffmpeg(['-i', audio, '-map', '0:a:0', '-t', seconds.toFixed(4), '-progress', 'pipe:1', '-f', 'null', '-']);
    const length = Number([...heard.matchAll(/^out_time_us=(\d+)/gm)].at(-1)?.[1]) / 1e6;
    if (!(length > 0)) throw new Error('No audio samples to play.');
    return length;
  } catch (error) {
    throw new Error(`audio.file "${plan.audio.file}": ${error.message}`, {cause: error});
  }
}

/** Lay the sound under the film. The picture decides the length: short music ends in silence, long music stops with the film. */
export function deliver(plan, video, out, planDir, seconds, length = soundLength(plan, planDir, seconds)) {
  fs.mkdirSync(path.dirname(path.resolve(out)), {recursive: true});
  if (plan.audio) {
    const audio = path.resolve(planDir, plan.audio.file);
    ffmpeg(['-i', video, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'apad', '-c:a', 'aac', '-b:a', '256k', '-t', seconds.toFixed(4), out]);
    if (length < seconds - 0.1) return `the sound ends at ${length.toFixed(2)} s and the film at ${seconds.toFixed(2)} s: the end is silent; write music to the film's length`;
  } else {
    fs.copyFileSync(video, out);
  }
  return null;
}

/** Where every scene starts and which film frames lie inside a seam, in frames. */
export function timeline(plan) {
  plan = {...plan, fps: numericFps(plan.fps)};
  const scenes = [];
  // Sum unrounded spans with compensation so small errors do not move half-frame ties.
  let at = 0, error = 0, end = 0;
  const advance = (seconds) => {
    const delta = seconds * plan.fps - error, next = at + delta;
    error = (next - at) - delta;
    at = next;
    return nearest(at);
  };
  plan.scenes.forEach((s, i) => {
    const first = i && s.transition_in ? advance(-s.transition_in.duration) : end;
    const seam = end - first;
    // A layer ending at the scene boundary must cover its last frame even when
    // earlier fractional cuts made this scene one frame longer than usual.
    const boundary = (seconds) => nearest(at + (seconds * plan.fps - error)) - first;
    const layers = s.layers?.map((l) => ({
      from: boundary(l.from ?? 0), to: l.to === undefined ? Infinity : boundary(l.to),
    }));
    end = advance(s.duration);
    scenes.push({first, frames: end - first, seam, ...(layers ? {layers} : {})});
  });
  return {scenes, total: end};
}

export function joinFilter(plan, line, fps) {
  // Concat uses microseconds and cannot infer the length of a single-frame clip.
  // Count the joined frames on the film clock before another cut or crossfade.
  const clock = `settb=1/(${fps}),setpts=N`;
  let filter = '';
  let last = '[0:v]';
  plan.scenes.slice(1).forEach((s, j) => {
    const i = j + 1;
    const t = s.transition_in;
    const label = `[v${i}]`;
    if (t) {
      const {first, seam} = line.scenes[i];
      filter += `${last}${clock}[left${i}];[${i}:v]${clock}[right${i}];`;
      filter += `[left${i}][right${i}]xfade=transition=${t.type}:duration=${(seam / fps).toFixed(6)}:offset=${(first / fps).toFixed(6)}${label};`;
    } else {
      filter += `${last}[${i}:v]concat=n=2:v=1:a=0,${clock}${label};`;
    }
    last = label;
  });
  return {filter, last};
}

/** What is on screen at a film frame: the scene, and the next one with 0..1 of the way through the seam. */
export function frameAt({scenes}, f) {
  let i = scenes.length - 1;
  while (i > 0 && f < scenes[i].first) i -= 1;
  const {first, seam} = scenes[i];
  return seam && f < first + seam ? {scene: i - 1, next: i, k: (f - first + 0.5) / seam} : {scene: i};
}

function checkStart(source, engine, name) {
  if ((source.start ?? 0) >= engine.duration) throw new RangeError(`${name}: start ${source.start} s is past the end of ${engine.id} (${engine.duration} s)`);
}

/** Keep the source checks in the report. A failed source must stop before a layer can hide the mistake. */
export function sourceChecks(drawn, name, checks, filmFrame) {
  const failure = renderFailure(drawn, checks);
  if (failure) {
    const f = failure.frames[0];
    const where = f ? `, film frame ${filmFrame(f.frame)}` : '';
    throw Object.assign(new Error(`${name} (${drawn.engine.id}${where}): ${failure.message}`), {code: failure.code});
  }
  const repeated = drawn.frames.filter((f) => f.deterministic === true).map((f) => f.frame);
  return {repeated, checked: repeated.length > 0, critique: drawn.critique ?? [],
    white_jumps: whiteJumps(drawn.frames), flat_frames: drawn.frames.filter((f) => f.flat && !f.flatExpected).map((f) => f.frame)};
}

/** Frames of one scene or layer, drawn at the film's rate: a list of files by scene frame number. */
async function drawSource(s, {name, pick, span, plan, dir, gpu, root, browsers, reg, planDir, report, checks, first}) {
  const {fps, rate} = filmClock(plan.fps);
  const {width, height} = plan.size, folder = path.join(dir, name);
  fs.mkdirSync(folder, {recursive: true});
  if (s.image) {
    const file = path.join(folder, 'image.png');
    ffmpeg(['-i', path.resolve(planDir, s.image), '-frames:v', '1', file]);
    return () => file;
  }
  if (s.clip) {
    const file = path.resolve(planDir, s.clip), info = clipInfo(file);
    const needed = pick(), count = needed?.length ?? span;
    const input = ['-ss', String(s.start ?? 0), '-i', file];
    // Sheets request a few sorted frames, sometimes hours apart. Select after
    // converting to the film clock, then number the PNGs consecutively.
    const length = needed ? needed.at(-1) + 1 : count, sparse = info.streams && length !== count;
    // The full image2 sequence starts at the first picture for a lone video
    // stream. With other tracks it pads back to zero, after fps conversion.
    const clock = `fps=${rate}` + (sparse && info.streams > 1 ? `,fps=${rate}:start_time=0` : '');
    const select = sparse ? `,select='${needed.map((k) => `eq(n,${k})`).join('+')}',setpts=N` : '';
    ffmpeg([...input, '-vf', clock + select, '-frames:v', String(sparse ? count : length), path.join(folder, '%05d.png')]);
    let have = fs.readdirSync(folder).filter((f) => f.endsWith('.png')).length;
    if (sparse && have < count) {
      // A short clip holds its last frame. Keep a single file for that
      // picture so grading counts it just once, even across several holds.
      const start = have ? needed[have - 1] + 1 : 0;
      const tail = path.join(folder, `${String(have + 1).padStart(5, '0')}.png`);
      // Stamp every remaining picture at zero. Only a copy of the last
      // picture will have a positive timestamp. Ask for two copies because
      // the first can also start at zero. Encode one PNG for the whole tail.
      const last = 'setpts=0,tpad=stop_mode=clone:stop=2,select=gt(pts\\,0),setpts=N';
      ffmpeg([...input, '-vf', `${clock},trim=start_frame=${start},${last}`, '-frames:v', '1', '-update', '1', tail]);
      if (fs.existsSync(tail)) have++;
    }
    const uneven = cadence(info.rate, fps);
    if (uneven) report.cadence = uneven;
    if (!have) throw new Error(`${s.clip} has no picture at ${s.start ?? 0} s.`);
    return (k) => path.join(folder, `${String(Math.min(sparse ? needed.indexOf(k) : k, have - 1) + 1).padStart(5, '0')}.png`);
  }
  // The engine lays itself out for the film's frame when it can; a fixed layout is fitted by the scene's own `fit`.
  const {entry} = resolveWay(reg.engines, s.engine, s.params ?? {});
  let params = sceneParams(entry, s, {width, height}, fps);
  // a layer whose ground turns clear needs that ground flat, so the studio light stays off for it
  if (entry.light !== undefined && s.key && params.light === undefined) params.light = 0;
  const sourceFrame = (engine, k) => sourceIndex(s.start ?? 0, k, fps, engine.fps, engine.totalFrames);
  const frames = (engine, ticks) => {
    checkStart(s, engine, name);
    // Requested times are increasing. A hold can occupy many film frames
    // but needs just one picture, including at the end of a short source.
    const list = [];
    for (let i = 0; i < (ticks?.length ?? span); i++) {
      const f = sourceFrame(engine, ticks ? ticks[i] : i);
      if (f !== list.at(-1)) list.push(f);
      if (f === engine.totalFrames - 1) break;
    }
    return list;
  };
  if (plan.look && plan.look.recolor !== false && s.recolor !== false) {
    let ground;
    if (entry.colors?.length && !s.params?.colors && s.params?.film === undefined) {   // which of its colours fills the picture is measured, not guessed
      const look = path.join(folder, 'probe');
      const three = (engine) => {
        // Use the same three source pictures to choose the palette for a
        // sheet and a film. A sheet only draws the selected frames below.
        const all = frames(engine, null);
        return [...new Set([all[0], all[all.length >> 1], all.at(-1)])];
      };
      await renderFrames(s.engine, {frames: three, out: look, params: entry.light === undefined ? params : {...params, light: 0}, gpu, root, browsers, once: true});
      const seen = [];
      for (const f of fs.readdirSync(look)) seen.push((await report.finisher.measure([path.join(look, f)])).ground);
      ground = groundOf(entry.colors, seen);
    }
    const spec = entry.build?.spec ? path.join(root, entry.build.spec) : null;
    const mine = paletteParams(entry, plan.look, s.params ?? {}, ground, spec && fs.existsSync(spec) ? JSON.parse(fs.readFileSync(spec, 'utf8')) : null);
    params = {...params, ...mine};
    report.recoloured = Object.keys(mine).some((k) => k !== 'values');
    report.accented = Boolean(mine.values);
    if (mine.colors) report.colors = mine.colors;
  }
  const needed = pick(), count = needed?.length ?? span;
  const tick = (i) => needed ? needed[i] : i;
  const drawn = await renderFrames(s.engine, {frames: (engine) => frames(engine, needed), out: folder, params, gpu, root, browsers, once: checks.once, blur: s.blur ?? plan.blur ?? 0, shutterFps: fps});
  const {engine} = drawn;
  const uneven = cadence(engine.fps, fps);
  const quality = sourceChecks(drawn, name, checks, (f) => {
    let i = 0;
    while (i < count && sourceFrame(engine, tick(i)) < f) i++;
    return first + tick(i);
  });
  Object.assign(report, {engine_fps: engine.fps, ...(uneven ? {cadence: uneven} : {}), engine_size: [engine.width, engine.height], engine_frames: drawn.frames.length, ...quality});
  return (k) => path.join(folder, `${entry.id}-${String(sourceFrame(engine, k)).padStart(5, '0')}.png`);
}

/** How much of the seam one open shutter covers: a whip and a dive smear on purpose, a match only as a camera would. */
const SMEAR = {whip: 1.1, zoom: 0.8, match: 0.5, iris: 0, ink: 0, tear: 0};

/** The hand a scene is drawn by: the folder of its engine's guide, as `menu.py cast` counts media; a clip or a picture is its own. */
function medium(reg, s) {
  const e = reg.engines.find((x) => x.id === s.engine);
  if (!e) return s.clip ? 'clip' : 'image';
  return e.readme.startsWith('libraries/') ? e.id : path.basename(path.dirname(e.readme)).replace(/-engine$/, '');
}

/** What a viewer would notice as "two different films", from the numbers of the finished frames. */
export function cohesion(cuts, scenes, look) {
  const out = [];
  for (const c of cuts) {
    if (c.type === 'cut' && Math.abs(c.before.light - c.after.light) > 0.4) {
      out.push(`cut into scene ${c.scene}: the brightness jumps from ${c.before.light} to ${c.after.light}, which reads as a flash; keep it only on a hit, else bring the grounds together or use a seam`);
    }
  }
  for (const c of cuts) {
    if (c.type === 'cut' && c.media && c.media[0] !== c.media[1] && !c.carried) {
      out.push(`cut into scene ${c.scene}: the medium changes from ${c.media[0]} to ${c.media[1]} and nothing crosses the cut; carry a shape (carriers), match the subject (transition_in "match") or cut on a hit in the sound`);
    }
  }
  if (look) scenes.forEach((s, i) => {
    const d = Math.min(...['ground', 'ink', 'accent', 'second'].filter((k) => look[k]).map((k) => colorDistance(look[k], s.ground)));
    if (d > 0.16 && s.share > 0.3) out.push(`scene ${i + 1}: ${Math.round(s.share * 100)}% of its picture is ${s.ground}, none of the film's own colours; set its background, raise "match", or keep it as the one deliberate exception`);
  });
  return out;
}

/** Run the jobs a few at a time: every scene has a page of its own, and a machine has only so many cores. */
async function together(jobs, n = Math.max(1, Math.min(3, os.availableParallelism() - 1))) {
  let next = 0;
  const done = await Promise.allSettled(Array.from({length: n}, async () => {
    try {
      while (next < jobs.length) await jobs[next++]();
    } catch (error) {
      // Let active pages close, but no later scene can rescue this film.
      next = jobs.length;
      throw error;
    }
  }));
  const failed = done.find((d) => d.status === 'rejected');
  if (failed) throw failed.reason;
}

async function composeMixed(plan, {out, dir, gpu, root, browsers, planDir, reg, sheet, checks}) {
  const {fps, rate} = filmClock(plan.fps);
  const {width, height} = plan.size, line = timeline(plan), report = {film: {fps: rate, width, height}, scenes: []};
  fs.mkdirSync(dir, {recursive: true});
  const plain = plan.scenes.some((s) => TRANSITIONS.includes(s.transition_in?.type));
  if (plain) throw new Error(`--sheet shows straight cuts and the seams ${Object.keys(SEAMS).join(', ')}; ffmpeg crossfades are joined later.`);
  const sound = sheet ? null : soundLength(plan, planDir, line.total / fps);
  const last = line.total - 1;
  let list, needs;
  if (sheet) {   // both sides of every cut, five moments of every seam, three of every scene
    const wanted = new Set();
    line.scenes.forEach(({first, frames, seam}, i) => {
      if (i) for (const f of seam ? [first - 1, first + Math.floor(seam * 0.3), first + Math.floor(seam * 0.5), first + Math.floor(seam * 0.7), first + seam] : [first - 2, first - 1, first, first + 1, first + 6]) wanted.add(Math.min(last, Math.max(0, f)));
      for (const p of [0.2, 0.55, 0.85]) wanted.add(Math.min(last, first + Math.round(frames * p)));
    });
    list = [...wanted].sort((a, b) => a - b);
    needs = plan.scenes.map(() => []);
    for (const f of list) {
      const {scene, next} = frameAt(line, f);
      needs[scene].push(f - line.scenes[scene].first);
      if (next !== undefined) needs[next].push(f - line.scenes[next].first);
    }
  }
  const finisher = await openFinisher({width, height, look: plan.look, work: dir, fps, background: plan.background ?? plan.look?.ground ?? '#000000', root, browsers});
  try {
    const drawn = [];
    await together(plan.scenes.map((s, i) => async () => {
      const stack = [];
      const row = {engine: s.engine ?? s.clip ?? s.image, frames: line.scenes[i].frames, transition_in: s.transition_in ?? null, layers: []};
      for (const [n, l] of [s, ...(s.layers ?? [])].entries()) {
        const part = n ? {engine: l.engine ?? l.clip ?? l.image} : row;
        Object.defineProperty(part, 'finisher', {value: finisher, enumerable: false});
        const {from, to} = n ? line.scenes[i].layers[n - 1] : {from: 0, to: Infinity};
        // Only a sheet has gaps. A full render needs every tick of each
        // layer in range, including the overlap on both sides of a seam.
        const needed = sheet ? needs[i].filter((k) => k >= from && k < to).map((k) => k - from) : null;
        const span = Math.min(to, row.frames) - from;
        const count = needed ? needed.length : span;
        if (n) row.layers.push(part);
        if (!count) { part.checked = false; continue; }
        // A sheet needs the film's own reference pictures for the grade
        // and the colour key. A recoloured engine normally has zero match,
        // so decide after its palette has been chosen.
        const amount = () => l.match ?? (part.recoloured ? 0 : part.accented ? 0.2 : undefined);
        const references = () => l.key === 'ground' || (!n && plan.look && plan.look.match !== 0 && amount() !== 0)
          ? [0, Math.floor(span / 2), span - 1] : [];
        const pick = () => needed && [...new Set([...needed, ...references()])].sort((a, b) => a - b);
        const file = await drawSource(l, {name: `scene-${String(i + 1).padStart(2, '0')}${n ? `-layer-${n}` : ''}`, pick, span, plan, dir, gpu, root, browsers, reg, planDir, report: part, checks, first: line.scenes[i].first + from});
        // Three frames say how dark and light the source is; the grade then moves those ends to the film's.
        const sample = references();
        const some = (sample.length ? sample : [needed?.[0] ?? 0]).map(file);
        const measured = plan.look && (!n || l.key === 'ground') ? await finisher.measure([...new Set(some)]) : null;
        const key = l.key === 'ground' ? measured?.ground ?? (await finisher.measure(some)).ground : l.key;
        stack.push({l, from, to, file, key, grade: measured && !n ? {low: measured.low, high: measured.high, amount: amount()} : null});
      }
      report.scenes[i] = row;
      drawn[i] = (k) => stack.filter((x) => k >= x.from && k < x.to).map(({l, from, to, file, key, grade}, n) => {
        const fade = Math.round((l.fade ?? 0) * fps), edge = n && fade ? Math.min(1, (k - from + 1) / fade, to === Infinity ? 1 : (to - k) / fade) : 1;
        return {file: file(k - from), blend: l.blend, opacity: (l.opacity ?? 1) * edge, box: l.box, fit: l.fit, key, grade};
      });
    }));
    const carriers = (plan.carriers ?? []).map((c, i) => {
      if (c.shape !== 'image') return c;
      const file = path.join(dir, `carrier-${i + 1}.png`);
      ffmpeg(['-i', path.resolve(planDir, c.file), '-frames:v', '1', file]);
      return {...c, file};
    });
    const film = path.join(dir, 'film'), stats = new Map();
    fs.mkdirSync(film, {recursive: true});
    const name = (f) => path.join(film, `${String(f).padStart(5, '0')}.png`);
    // The report reads only the two sides of each cut and, with a look, a scene sample.
    const bound = (f) => Math.min(last, Math.max(0, f));
    const samples = new Set();
    line.scenes.forEach(({first, frames, seam}, i) => {
      if (i) { samples.add(bound(first - 1)); samples.add(bound(first + seam)); }
      if (plan.look) samples.add(bound(first + Math.round(frames * 0.55)));
    });
    for (let i = 0; i < (list?.length ?? line.total); i++) {
      const f = list ? list[i] : i;
      const {scene, next, k} = frameAt(line, f), seam = next !== undefined ? plan.scenes[next].transition_in : null;
      const shot = await finisher.draw({a: drawn[scene](f - line.scenes[scene].first), b: seam ? drawn[next](f - line.scenes[next].first) : null, seam,
        k, span: seam ? SMEAR[seam.type] / line.scenes[next].seam : 0, frame: f, time: f / fps, carriers, stats: samples.has(f)});
      fs.writeFileSync(name(f), shot.png);
      if (shot.stats) stats.set(f, shot.stats);
    }
    const near = (f) => stats.get(bound(f));
    const cuts = line.scenes.slice(1).map(({first, seam}, i) => ({scene: i + 2, type: plan.scenes[i + 1].transition_in?.type ?? 'cut', at: +(first / fps).toFixed(3), before: near(first - 1), after: near(first + seam),
      media: [medium(reg, plan.scenes[i]), medium(reg, plan.scenes[i + 1])], carried: (plan.carriers ?? []).some((c) => c.keys[0][0] < first / fps && c.keys.at(-1)[0] > first / fps)}));
    const middles = line.scenes.map(({first, frames}) => near(first + Math.round(frames * 0.55)));
    report.cuts = cuts.map(({before, after, media, carried, ...c}) => ({...c, light: [before.light, after.light], ground: [before.ground, after.ground]}));
    report.cohesion = cohesion(cuts, middles, plan.look);
    report.film.duration = line.total / fps;
    report.film.frames = line.total;
    report.checks = checks;
    report.work = dir;
    if (sheet) {
      const rows = [];
      line.scenes.forEach(({first, frames, seam}, i) => {
        const s = plan.scenes[i], at = (list) => list.map((f) => name(Math.min(last, Math.max(0, f))));
        if (i) rows.push({label: `${report.cuts[i - 1].at.toFixed(2)} s: ${report.cuts[i - 1].type} into scene ${i + 1}`,
          files: at(seam ? [first - 1, first + Math.floor(seam * 0.3), first + Math.floor(seam * 0.5), first + Math.floor(seam * 0.7), first + seam] : [first - 2, first - 1, first, first + 1, first + 6])});
        rows.push({label: `scene ${i + 1}: ${[report.scenes[i].engine, ...report.scenes[i].layers.map((l) => l.engine)].join(' + ')}, ${s.duration} s`, files: at([0.2, 0.55, 0.85].map((p) => first + Math.round(frames * p)))});
      });
      fs.mkdirSync(path.dirname(path.resolve(sheet)), {recursive: true});
      fs.writeFileSync(sheet, await finisher.sheet(rows));
      report.sheet = path.resolve(sheet);
      return report;
    }
    const video = path.join(dir, 'video.mp4');
    ffmpeg(['-framerate', String(rate), '-i', path.join(film, '%05d.png'), '-frames:v', String(line.total), '-vf', BT709, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', ...BT709_TAGS, '-crf', '15', '-preset', 'slow', '-r', String(rate), '-movflags', '+faststart', video]);
    report.audio_note = deliver(plan, video, out, planDir, line.total / fps, sound);
    report.out = path.resolve(out);
    return report;
  } finally { await finisher.close(); }
}

/** Choose the scene or layer clock before probing. An authored rate always wins. An engine marked "clock": "film" draws
 * from seconds, so it can draw a new picture for every frame of the film; simulations step by fps and keep their own. */
export function sceneParams(entry, scene, {width, height}, fps) {
  const params = scene.params ?? {}, limits = entry.params?.fps, whole = Math.round(fps);
  const film = entry.clock === 'film' && limits && Math.abs(fps - whole) < 0.1 && entry.fps % whole !== 0 && whole >= limits.min && whole <= limits.max;
  const follows = entry.frame === 'fitted' && scene.fit === undefined && !scene.box && !scene.key && followTrack(entry, params, {width, height});
  return {...(entry.frame === 'fitted' && !follows ? {} : {width, height}), ...(film ? {fps: whole} : {}), ...params};
}

/** What a viewer sees when a source has fewer or other pictures a second than the film; null when every film frame has its own. */
export function cadence(own, fps) {
  const near = (x) => Math.abs(x - Math.round(x)) < 0.005 * x;
  if (!(own > 0) || near(own / fps) && own / fps > 0.5) return null;
  const film = +fps.toFixed(2), source = +own.toFixed(2);
  if (near(fps / own)) return `${source} pictures a second in a film at ${film}: each stays for ${Math.round(fps / own)} frames, evenly`;
  return `${source} pictures a second in a film at ${film}: the steps are uneven, look at slow movement`;
}

function clipInfo(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=avg_frame_rate:format=nb_streams', '-of', 'json', file], {encoding: 'utf8'});
  if (r.status !== 0) return {};   // no probe: keep the full sequence
  const {streams, format} = JSON.parse(r.stdout);
  const [num, den] = (streams?.[0]?.avg_frame_rate ?? '').split('/').map(Number);
  return {rate: num / den, streams: format?.nb_streams};
}

/** Render a plan to an MP4. Returns a report with each scene's engine, frames and timing. */
export async function compose(plan, {out, work = null, gpu = false, root = ENGINES_ROOT, planDir = process.cwd(), sheet = null, once = false, allowFlat = false, allowCritique = false} = {}) {
  const reg = registry(root);
  const errors = validatePlan(plan, reg, {sheet});
  if (errors.length) throw new Error(`The film plan is not valid:\n- ${errors.join('\n- ')}`);
  const checks = {once, allowFlat, allowCritique};
  // A previous run can be longer. Numbered clips, probes and mixed frames must start empty.
  if (work != null) fs.mkdirSync(work, {recursive: true});
  const dir = fs.mkdtempSync(path.join(work ?? os.tmpdir(), 'framemotion-film-'));
  const render = isMixed(plan) || sheet ? composeMixed : composePlain;
  return withBrowsers((browsers) => render(plan, {out, dir, gpu, root, browsers, planDir, reg, sheet, checks}));
}

async function composePlain(plan, {out, dir, gpu, root, browsers, planDir, reg, checks}) {
  const {once} = checks;
  const {fps, rate} = filmClock(plan.fps);
  const {width, height} = plan.size;
  const report = {film: {fps: rate, width, height}, scenes: []};
  const clips = [];
  const line = timeline(plan);
  const sound = soundLength(plan, planDir, line.total / fps);
  for (const [i, scene] of plan.scenes.entries()) {
    const sceneDir = path.join(dir, `scene-${String(i + 1).padStart(2, '0')}`);
    fs.mkdirSync(sceneDir, {recursive: true});
    const {entry} = resolveWay(reg.engines, scene.engine, scene.params ?? {}), {id} = entry;   // files carry the name of the way that drew them
    const params = sceneParams(entry, scene, plan.size, fps);
    let map;
    const frames = (engine) => {
      checkStart(scene, engine, `scene ${i + 1}`);
      map = frameMap({...scene, frames: line.scenes[i].frames}, fps, engine.fps, engine.totalFrames);
      return [...new Set(map)];
    };
    const rendered = await renderFrames(scene.engine, {frames, out: sceneDir, params, gpu, root, browsers, once});
    const quality = sourceChecks(rendered, `scene ${i + 1}`, checks, (f) => line.scenes[i].first + map.indexOf(f));
    // Clone a held last picture after fitting it, without copying and decoding the
    // same PNG again for each tick. Keep every tick on the film clock.
    let count = map.length;
    while (count > 1 && map[count - 1] === map[count - 2]) count--;
    const hold = count < map.length ? `,tpad=stop_mode=clone:stop=${map.length - count}` : '';
    // image2 can read consecutive source frames in place, including a trimmed scene.
    let first = map[0];
    let sequence = path.join(sceneDir, `${id}-%05d.png`);
    if (map.at(-1) >= 2147483647 || map.some((f, k) => k < count && f !== first + k)) {
      const seq = path.join(sceneDir, 'seq');
      fs.mkdirSync(seq, {recursive: true});
      for (let k = 0; k < count; k++) fs.copyFileSync(path.join(sceneDir, `${id}-${String(map[k]).padStart(5, '0')}.png`),
        path.join(seq, `${String(k).padStart(5, '0')}.png`));
      first = 0;
      sequence = path.join(seq, '%05d.png');
    }
    const clip = path.join(dir, `scene-${String(i + 1).padStart(2, '0')}.mp4`);
    ffmpeg(['-framerate', String(rate), '-start_number', String(first), '-i', sequence, '-frames:v', String(map.length), '-vf', `${fitFilter(scene.fit ?? 'cover', width, height, plan.background)},${BT709}${hold}`,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', ...BT709_TAGS, '-crf', '16', '-r', String(rate), clip]);
    clips.push(clip);
    const uneven = cadence(rendered.engine.fps, fps);
    report.scenes.push({engine: scene.engine, engine_fps: rendered.engine.fps, ...(uneven ? {cadence: uneven} : {}), engine_size: [rendered.engine.width, rendered.engine.height],
      frames: map.length, engine_frames: rendered.frames.length, ...quality, transition_in: scene.transition_in ?? null});
  }
  // Join: a chain of cuts and crossfades. Each crossfade overlaps the two scenes, so the film is
  // shorter than the sum of the scenes by the transitions' lengths.
  const inputs = clips.flatMap((c) => ['-i', c]);
  const offset = line.total / fps;
  const {filter, last} = joinFilter(plan, line, fps);
  const video = path.join(dir, 'video.mp4');
  if (clips.length === 1) fs.copyFileSync(clips[0], video);
  else ffmpeg([...inputs, '-filter_complex', filter.replace(/;$/, ''), '-map', last, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', ...BT709_TAGS, '-crf', '16', '-r', String(rate), video]);
  report.audio_note = deliver(plan, video, out, planDir, offset, sound);
  report.film.duration = offset;
  report.film.frames = line.total;
  report.out = path.resolve(out);
  report.checks = checks;
  report.work = dir;
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const planPath = args.find((a, i) => !a.startsWith('--') && !['--out', '--work', '--sheet'].includes(args[i - 1]));
  const opt = (k) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
  if (!planPath || !(opt('out') || opt('sheet'))) { console.error('Usage: node kit/compose.mjs plan.json --out film.mp4 | --sheet seams.png [--work DIR] [--gpu]'); process.exit(2); }
  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
  const errors = validatePlan(plan, undefined, {sheet: opt('sheet')});
  if (errors.length) { console.error(`The film plan is not valid:\n- ${errors.join('\n- ')}`); process.exit(3); }
  const report = await compose(plan, {out: opt('out'), work: opt('work'), sheet: opt('sheet'), gpu: args.includes('--gpu'),
    once: args.includes('--once'), allowFlat: args.includes('--allow-flat'), allowCritique: args.includes('--allow-critique'),
    planDir: path.dirname(path.resolve(planPath))}).catch((error) => {
    if (![3, 4, 5, 6].includes(error.code)) throw error;
    console.error(error.message);
    process.exit(error.code);
  });
  console.log(JSON.stringify(report, null, 2));
  if (report.scenes.some((s) => [s, ...(s.layers ?? [])].some((l) => l.flat_frames?.length))) console.error('Some scene frames are flat (one colour): check them before delivery.');
  report.scenes.forEach((s, i) => [s, ...(s.layers ?? [])].forEach((l) => l.cadence && console.error(`Frame rate: scene ${i + 1}, ${l.engine}: ${l.cadence}.`)));
  if (report.audio_note) console.error(`Sound: ${report.audio_note}.`);
  for (const line of report.cohesion ?? []) console.error(`Cohesion: ${line}`);
}
