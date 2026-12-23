#!/usr/bin/env node
/**
 * phone-copy.mjs: a small copy of a finished film for looking at on a phone.
 *
 * A master with grain, glass or confetti is easily 40 MB for a quarter of a minute, and a chat
 * preview on a phone may refuse to open it. The copy keeps the picture and the sound, at most
 * 720 pixels on the short side and about 2.5 Mbit/s, and starts playing before it is all loaded.
 * The master is never touched.
 *
 *   node kit/phone-copy.mjs film.mp4 [film-phone.mp4]
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

/** film.mp4 -> film-phone.mp4, next to it. */
export const phoneName = (file) => path.join(path.dirname(file), `${path.basename(file, path.extname(file))}-phone.mp4`);

export function phoneCopy(file, out = phoneName(file)) {
  if (path.resolve(file) === path.resolve(out)) throw new Error('The phone copy needs a name of its own: it must not replace the film.');
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-map', '0:v:0', '-map', '0:a:0?',
    '-vf', "scale='if(lt(iw,ih),min(iw,720),-2)':'if(lt(iw,ih),-2,min(ih,720))':flags=lanczos",
    '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '23', '-maxrate', '2500k', '-bufsize', '5000k',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out], {encoding: 'utf8'});
  if (r.error) throw new Error(`ffmpeg is not available: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`The phone copy failed: ${r.stderr.trim().slice(-600)}`);
  const mb = (f) => Math.round(fs.statSync(f).size / 1e5) / 10;
  return {file: path.resolve(out), megabytes: mb(out), film_megabytes: mb(file)};
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, out] = process.argv.slice(2);
  if (!file) { console.error('Usage: node kit/phone-copy.mjs film.mp4 [film-phone.mp4]'); process.exit(2); }
  console.log(JSON.stringify(phoneCopy(file, out), null, 2));
}
