#!/usr/bin/env node
// The paper sounds of a papercraft film as WAV files: every hinge that rises or folds in the film logs a paper flap
// (time, size, pan, distance), and the kit's own synthesiser renders them offline (paper-sound.js renderOffline), with
// the film's score when the film sets one (H.setMusicRenderer). Same film, same settings, same sound: nothing is
// random. Original FrameCore Works code (Apache-2.0).
//
//   node ../papercraft-engine/tools/paper-audio.mjs --out DIR [--params '{"title":"..."}'] [--seconds 10]
//
// Run it from the engines folder (or anywhere: it finds the kit next to it). It writes DIR/paper.wav (the flaps) and,
// when the film has a score, DIR/music.wav, plus DIR/paper-events.json (each flap's time, for a sound layer or a mix).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const kit = await import(path.resolve(here, '../../engines/kit/render-engine.mjs'));

const args = process.argv.slice(2), opt = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const out = opt('--out');
if (!out) { console.error('Usage: node paper-audio.mjs --out DIR [--params JSON] [--seconds N] [--engine papercraft]'); process.exit(2); }
const params = JSON.parse(opt('--params') ?? '{}');
const {page, close, entry} = await kit.openEngine(opt('--engine') ?? 'papercraft', {params});
try {
  const result = await page.evaluate(async (want) => {
    const P = window.__papercraft, info = window.FILM_INFO;
    const seconds = want || (info ? info.frames / info.FPS : 10);
    P.restart(); P.step(seconds, 60);   // play the whole film on its fixed clock: every cue fires and logs its flaps
    const events = P.flapEvents.map((e) => ({t: +e.t.toFixed(4), up: e.up, size: +e.size.toFixed(3), pan: +e.pan.toFixed(3), distance: +e.distance.toFixed(2)}));
    const audio = await P.renderAudio(seconds);
    return {seconds, events, ...audio};
  }, Number(opt('--seconds')) || 0);
  fs.mkdirSync(out, {recursive: true});
  const written = [];
  for (const [key, name] of [['paperWavB64', 'paper.wav'], ['musicWavB64', 'music.wav']]) {
    if (!result[key]) continue;
    fs.writeFileSync(path.join(out, name), Buffer.from(result[key], 'base64')); written.push(name);
  }
  fs.writeFileSync(path.join(out, 'paper-events.json'), JSON.stringify({engine: entry.id, seconds: result.seconds, sampleRate: result.sampleRate, events: result.events}, null, 2) + '\n');
  console.log(JSON.stringify({out, seconds: result.seconds, flaps: result.flapCount, files: [...written, 'paper-events.json']}));
} finally { await close(); }
