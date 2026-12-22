#!/usr/bin/env node
// Start an engine of your own in the workspace copy of the engines folder: a working scene, registered and ready to
// render, which you then turn into your film.
//
//   node kit/new-engine.mjs night-harbour --from shader [--size 1080x1920] [--seconds 6] [--fps 30]
//   --from: 2d (type, shapes, particles), 3d (three.js, studio light), shader (per pixel: water, fog, glow)
//
// Guide: references/engine-building.md. Original FrameCore Works code (Apache-2.0).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function newEngine(id, {from = '2d', size = '1080x1920', seconds, fps = 30, root = ROOT} = {}) {
  const starters = JSON.parse(fs.readFileSync(path.join(root, 'starter/starters.json'), 'utf8'));
  const start = Object.hasOwn(starters, from) ? starters[from] : null;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id ?? '')) throw new RangeError('Name the engine in small letters, digits and hyphens, such as night-harbour.');
  if (!start) throw new RangeError(`--from must be one of: ${Object.entries(starters).map(([k, s]) => `${k} (${s.about})`).join('; ')}.`);
  const [width, height] = /^\d+x\d+$/.test(size) ? size.split('x').map(Number) : [];
  if (!(width >= 16 && height >= 16 && width <= 8192 && height <= 8192)) throw new RangeError('--size is width x height, such as 1080x1920.');
  const duration = Number(seconds ?? start.seconds), rate = Number(fps);
  if (!(duration > 0 && duration <= 600)) throw new RangeError('--seconds must be above 0 and at most 600.');
  if (!(rate > 0 && rate <= 240)) throw new RangeError('--fps must be above 0 and at most 240.');
  if (fs.existsSync(path.resolve(root, '../../SKILL.md'))) {
    throw new RangeError('This is the installed plugin, which updates overwrite. Copy the engines folder to the project first (cp -R <this folder> engines), run npm ci --ignore-scripts there, then start from the copy.');
  }
  const registryFile = path.join(root, 'engines.json'), registry = JSON.parse(fs.readFileSync(registryFile, 'utf8')), folder = path.join(root, id);
  if (registry.engines.some((e) => e.id === id) || fs.existsSync(folder)) throw new RangeError(`"${id}" is taken: choose another name.`);

  let scene = fs.readFileSync(path.join(root, 'starter', start.file), 'utf8');
  for (const [a, b] of [[`id: 'starter-${from}'`, `id: '${id}'`], [/width = \d+, height = \d+, fps = \d+, duration = \d+/, `width = ${width}, height = ${height}, fps = ${rate}, duration = ${duration}`]]) {
    const next = scene.replace(a, b);
    if (next === scene && !scene.includes(b)) throw new Error(`The starter ${start.file} no longer has ${a}.`);
    scene = next;
  }
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, 'scene.mjs'), scene);
  fs.copyFileSync(path.join(root, 'starter/index.html'), path.join(folder, 'index.html'));
  registry.engines.push({id, title: id, about: start.about, status: 'experimental', kind: start.kind, page: `${id}/index.html`,
    size: {width, height}, fps: rate, duration, sources: [], blocks: [], params: {seed: {type: 'integer', default: 1, min: 0, max: 4294967295, about: 'another roll of the same dice'}, ...start.params}});
  fs.writeFileSync(registryFile, `${JSON.stringify(registry, null, 2)}\n`);
  const last = Math.round(duration * rate) - 1;
  return {folder, scene: path.join(folder, 'scene.mjs'), frames: [0, Math.round(last * 0.3), Math.round(last * 0.6), last]};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [id, ...rest] = process.argv.slice(2), options = {};
  try {
    for (let i = 0; i < rest.length; i += 2) {
      const key = rest[i].replace(/^--/, '');
      if (!['from', 'size', 'seconds', 'fps'].includes(key) || rest[i + 1] === undefined) throw new RangeError('Usage: node kit/new-engine.mjs <name> --from 2d|3d|shader [--size 1080x1920] [--seconds 6] [--fps 30]');
      options[key] = rest[i + 1];
    }
    const made = newEngine(id, options);
    console.log(`Made ${made.scene}\nCheck frames: node kit/render-engine.mjs --engine ${id} --frames ${made.frames.join(',')} --out frames\nThe settings are in engines.json under "${id}"; the time, the size and the subject are in scene.mjs.`);
  } catch (e) {
    if (!(e instanceof RangeError)) throw e;
    console.error(e.message); process.exit(2);
  }
}
