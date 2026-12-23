import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {phoneCopy, phoneName} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/phone-copy.mjs';

const skip = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0 ? false : 'ffmpeg is not installed';
const run = (cmd, args) => { const r = spawnSync(cmd, args, {encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr); return r.stdout; };

test('a heavy vertical film gets a light copy with its sound and length, and stays as it was', {skip}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-copy-'));
  try {
    const film = path.join(dir, 'film.mp4');
    run('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1080x1920:r=30:d=2,noise=alls=40:allf=t', '-f', 'lavfi', '-i', 'sine=d=2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '15', '-pix_fmt', 'yuv420p', '-c:a', 'aac', film]);
    const before = fs.readFileSync(film);
    const copy = phoneCopy(film);
    assert.equal(copy.file, phoneName(film));
    assert.ok(copy.megabytes < 3 && copy.megabytes < copy.film_megabytes / 4, JSON.stringify(copy));
    const {streams, format} = JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,pix_fmt:format=duration', '-of', 'json', copy.file]));
    assert.deepEqual([streams[0].codec_name, streams[0].width, streams[0].height, streams[0].pix_fmt, streams[1].codec_name], ['h264', 720, 1280, 'yuv420p', 'aac']);
    assert.ok(Math.abs(Number(format.duration) - 2) < 0.1);
    const head = fs.readFileSync(copy.file);
    assert.ok(head.indexOf('moov') < head.indexOf('mdat'), 'the index comes first, so a phone can start at once');
    assert.ok(before.equals(fs.readFileSync(film)), 'the film itself is untouched');
    assert.throws(() => phoneCopy(film, film), /name of its own/);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('a small silent landscape film is not enlarged', {skip}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-copy-'));
  try {
    const film = path.join(dir, 'small.mp4');
    run('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=30:d=1', '-pix_fmt', 'yuv420p', film]);
    const out = phoneCopy(film).file;
    assert.equal(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out]).trim(), '640,360');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
