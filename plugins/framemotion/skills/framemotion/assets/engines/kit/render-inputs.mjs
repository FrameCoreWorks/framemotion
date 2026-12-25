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
  const replace = Object.fromEntries(pairs.map(([key, text]) => [key,
    entry.id === 'mg-aurora-glass' && key === 'Aurora' ? text.normalize('NFC') : text]));
  if (!Object.entries(replace).some(([key, value]) => key !== value && names.has(value))) return {...params, replace};
  const token = randomUUID();
  const slots = Object.keys(replace).map((key, i) => [key, `__fm_${token}_${i}__`]);
  return {...params, replace: Object.fromEntries([...slots, ...slots.map(([key, id]) => [id, replace[key]])])};
}

// clip.js consumes only these paths. Protect filename-like copy before staging so
// a label cannot cause a read, even if a real picture happens to have the same name.
function artValues(entry, root, params) {
  const file = params.spec ? path.resolve(fs.existsSync(params.spec) ? process.cwd() : root, params.spec)
    : path.resolve(root, entry.build.clip);
  let source = {};
  if (params.spec) {
    try { source = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch { throw new RangeError(`${entry.id}: cannot read JSON spec ${file}`); }
  }
  const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const merge = (a, b) => plain(a) && plain(b) ? Object.fromEntries([...Object.entries(a),
    ...Object.entries(b).map(([key, value]) => [key, merge(a[key], value)])]) : b;
  const saved = new Map();
  const visit = (v, field) => {
    if (Array.isArray(v)) return v.map((x, i) => visit(x, field + '.' + i));
    if (plain(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, visit(x, field ? field + '.' + k : k)]));
    if (typeof v !== 'string' || !/\.(png|jpe?g|webp|gif|svg|mp4|webm)$/i.test(v) || /^[a-z]+:/i.test(v) || path.isAbsolute(v)) return v;
    if (/^(cues\.\d+\.(image|frames\.\d+)|data\.(image|character\.frames\..+))$/.test(field)) {
      if (!fs.statSync(path.resolve(path.dirname(file), v), {throwIfNoEntry: false})?.isFile()) {
        throw new RangeError(`${entry.id}: ${field} has no file ${v} beside ${file}.`);
      }
      return v;
    }
    const token = `__fm_copy_${randomUUID()}__`;
    saved.set(token, v);
    return token;
  };
  const values = visit(merge(source, params.values ?? {}), '');
  return {params: saved.size ? {...params, values} : params, saved};
}

function checkMap(root, params) {
  let spec = {};
  if (params.spec) {
    const file = path.resolve(fs.existsSync(params.spec) ? process.cwd() : root, params.spec);
    try { spec = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch { throw new RangeError(`reels-map-route: cannot read JSON spec ${file}`); }
  }
  const {template, locale, words, mood} = {...spec, ...params.values};
  if (template && (locale != null || words != null || mood != null))
    throw new RangeError('reels-map-route: a custom template must supply its own labels and lighting. Remove locale, words and mood or use the stock template.');
}

export async function buildForRender(entry, root, params = {}) {
  const {tool, style, film, clip} = entry.build;
  if (tool === 'lemo' && (params.film || film) &&
      !fs.existsSync(path.resolve(root, '../lemo-engine/styles', style, 'demo/film.js'))) {
    throw new RangeError(`${entry.id}: this style has no film.js entry. Use its text settings or choose a style with a demo/film.js.`);
  }
  if (tool === 'reels' && style === 'map-route') checkMap(root, params);
  const input = tool === 'art' && clip ? artValues(entry, root, params) : {params: labels(entry, params)};
  const built = await buildEntry(entry, root, input.params);
  if (!input.saved?.size) return built;
  try {
    const page = path.join(built.dir, built.page);
    let html = fs.readFileSync(page, 'utf8');
    for (const [token, value] of input.saved) {
      const key = JSON.stringify(token);
      if (!html.includes(key)) throw new Error(`${entry.id}: lost a caption in the built page.`);
      html = html.replaceAll(key, () => JSON.stringify(value).replace(/</g, '\\u003c'));
    }
    fs.writeFileSync(page, html);
    return built;
  } catch (e) {
    fs.rmSync(built.dir, {recursive: true, force: true});
    throw e;
  }
}
