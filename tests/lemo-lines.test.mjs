import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {registry, ENGINES_ROOT} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/render-engine.mjs';
import {buildEntry} from '../plugins/framemotion/skills/framemotion/assets/engines/kit/builders.mjs';

async function demo(style) {
  const e = registry().engines.find(e => e.id === 'lemo-' + style);
  const b = await buildEntry(e, ENGINES_ROOT, {});
  try { return fs.readFileSync(path.join(b.dir, 'styles', style, 'demo/film.js'), 'utf8'); }
  finally { fs.rmSync(b.dir, {recursive: true, force: true}); }
}

test('a Swiss statement can stand alone', async () => {
  const code = await demo('swiss-motion');
  const line = text => vm.runInNewContext('let LINES; ' +
    code.slice(code.indexOf('const LAYOUT'), code.indexOf('export const subs')).replace('export function', 'function') +
    "setLines([{id: 'l1', text}], {l1: 4}); LINES[0]", {text});
  assert.equal(line('Łódź').big, 'Łódź');
  assert.equal(line('🌱 Go').big, '🌱 Go');
  assert.equal(line('One. Two').big, 'Two');
});

test('whiteboard finds a whole Polish token before a prefix, keeps stems and rejects empty tokens', async () => {
  const code = await demo('whiteboard');
  const find = vm.runInNewContext(code.slice(code.indexOf('const norm ='), code.indexOf('const atS =')) + 'at',
    {words: {v: [['x', 0], ['łąźmy', .5], ['łąź', 1], ['metrów', 2]]}, VO: {v: 0}});
  assert.equal(find('v', 'ŁĄŹ'.normalize('NFD')), 1);
  assert.equal(find('v', 'metr'), 2);
  assert.throws(() => find('v', '!'), /empty/);
});
