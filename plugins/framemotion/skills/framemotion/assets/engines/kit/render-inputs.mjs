// Preserve typed input when preparing a temporary engine page. The engine files stay read-only.
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {buildEntry} from './builders.mjs';

// The source patcher visits replacements in key order. If one label can turn into
// another key, name all original slots first and fill the slots only at the end.
// Keep the builder's own translation pass and its missing-key checks.
function labels(entry, params) {
  if (!params.replace) return params;
  const pairs = Object.entries(params.replace);
  const names = new Set(pairs.map(([key]) => key));
  for (const [key, text] of pairs) {
    if (typeof text !== 'string' || /[\r\n]|<\/script|\$\{/i.test(text)) {
      throw new RangeError(`${entry.id}: use one literal line for replace[${JSON.stringify(key)}] or provide a custom film.`);
    }
  }
  const replace = params.replace;
  if (!Object.entries(replace).some(([key, value]) => key !== value && names.has(value))) return {...params, replace};
  const token = randomUUID();
  const slots = Object.keys(replace).map((key, i) => [key, `__fm_${token}_${i}__`]);
  return {...params, replace: Object.fromEntries([...slots, ...slots.map(([key, id]) => [id, replace[key]])])};
}

export async function buildForRender(entry, root, params = {}) {
  return buildEntry(entry, root, labels(entry, params));
}
