#!/usr/bin/env node
// Bot Avatar tools: check a definition (and draw a preview), or make the web widget, a bot for a site.
// Original FrameCore Works code (Apache-2.0). Uses open-bot-avatar (MIT, Dominik Scholz) from the engines
// folder's node_modules (npm ci there first), unchanged.
//
//   node avatar.mjs check <definition.json> [--svg preview.svg] [--state working] [--mood happy] [--color #rrggbb]
//   node avatar.mjs widget --out <folder> [--avatar lightbulb|<definition.json>] [--color #rrggbb] [--eye-color #rrggbb]
//                          [--material flat|glass|fluffy] [--no-follow] [--engines <engines folder>]
//
// check exits 0 when the definition is valid, 1 with the reasons when not. widget writes <folder>/bot-avatar.js
// (the package and a small helper bundled into one file, no network, no other file) and <folder>/index.html (a
// page that shows the bot in a corner, following the pointer, with buttons for its states).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {readAvatar} from './cues.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const engineDir = path.resolve(here, '..');
const [, , command, ...rest] = process.argv;
const opts = {};
const files = [];
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a === '--no-follow') opts.follow = false;
  else if (a.startsWith('--')) opts[a.slice(2)] = rest[++i];
  else files.push(a);
}
const enginesRoot = path.resolve(opts.engines ?? path.join(engineDir, '..', 'engines'));
const pkg = path.join(enginesRoot, 'node_modules/open-bot-avatar');
if (!fs.existsSync(pkg)) {
  console.error(`open-bot-avatar is not installed in ${enginesRoot}: run "npm ci --ignore-scripts" there (or pass --engines <folder>).`);
  process.exit(2);
}
const lib = await import(pathToFileURL(path.join(pkg, 'dist/index.js')).href);
const hex = (v, name) => {
  if (v !== undefined && !/^#[0-9a-fA-F]{6}$/.test(v)) { console.error(`${name} is a #rrggbb colour`); process.exit(2); }
  return v;
};

if (command === 'check') {
  if (files.length !== 1) { console.error('usage: node avatar.mjs check <definition.json> [--svg preview.svg]'); process.exit(2); }
  let def;
  try { def = JSON.parse(fs.readFileSync(files[0], 'utf8')); } catch (e) { console.error(`${files[0]}: ${e.message}`); process.exit(1); }
  const result = lib.validateAvatar(def);
  if (!result.ok) { for (const e of result.errors) console.error(`- ${e}`); process.exit(1); }
  if (opts.svg) {
    const svg = lib.renderAvatarSvg(result.value, {size: 512, state: opts.state, mood: opts.mood, color: hex(opts.color, '--color')});
    fs.writeFileSync(opts.svg, svg);
  }
  console.log(JSON.stringify(result.value));
} else if (command === 'widget') {
  if (!opts.out) { console.error('usage: node avatar.mjs widget --out <folder> [--avatar name|file] [--material flat|glass|fluffy]'); process.exit(2); }
  const material = opts.material ?? 'flat';
  if (!['flat', 'glass', 'fluffy'].includes(material)) { console.error('--material is flat, glass or fluffy'); process.exit(2); }
  let avatar;
  try { avatar = readAvatar(opts.avatar ?? 'lightbulb', {engineDir, enginesRoot: process.cwd(), lib}); } catch (e) { console.error(e.message); process.exit(1); }
  const own = JSON.parse(fs.readFileSync(path.join(engineDir, 'gallery.json'), 'utf8')).colors?.[avatar.id];
  const config = {avatar, color: hex(opts.color, '--color') ?? own ?? '#ff6a1a', eyeColor: hex(opts['eye-color'], '--eye-color') ?? '#151515', material, followPointer: opts.follow !== false};
  // The helper: one mount call that takes the config above, and state(name, mood) for the site's events.
  const entry = `
    import {mountAvatar} from 'open-bot-avatar/dom';
    ${material === 'flat' ? '' : `import {${material}} from 'open-bot-avatar/materials/${material}';`}
    const STATES = ['idle', 'thinking', 'working', 'waiting', 'blocked', 'done'];
    function mount(el, c) {
      const bot = mountAvatar(el, {definition: c.avatar, color: c.color, eyeColor: c.eyeColor, followPointer: c.followPointer,
        ${material === 'flat' ? '' : `material: ${material},`} label: c.label ?? c.avatar.name});
      return {
        state(state, mood) { bot.update({state: STATES.includes(state) ? state : 'idle', mood: mood === 'happy' ? 'happy' : 'neutral'}); },
        update: (o) => bot.update(o),
        destroy: () => bot.destroy(),
      };
    }
    window.FrameMotionBot = {mount, STATES};`;
  const {build} = await import(pathToFileURL(path.join(enginesRoot, 'node_modules/esbuild/lib/main.js')).href);
  const out = await build({stdin: {contents: entry, resolveDir: enginesRoot, loader: 'js'}, bundle: true, minify: true, write: false,
    format: 'iife', target: 'es2020', logLevel: 'silent', nodePaths: [path.join(enginesRoot, 'node_modules')], legalComments: 'inline'});
  const banner = '/*! open-bot-avatar 0.5.2, MIT License, Copyright (c) 2026 Dominik Scholz. Bundled by FrameMotion (Apache-2.0). */\n';
  fs.mkdirSync(opts.out, {recursive: true});
  fs.writeFileSync(path.join(opts.out, 'bot-avatar.js'), banner + out.outputFiles[0].text);
  const page = fs.readFileSync(path.join(engineDir, 'web/widget.html'), 'utf8');
  const marked = /\/\*__BOT_CONFIG__\*\/[\s\S]*?\/\*__END__\*\//;
  if (!marked.test(page)) { console.error('web/widget.html has lost its config marker'); process.exit(1); }
  fs.writeFileSync(path.join(opts.out, 'index.html'), page.replace(marked, () => `/*__BOT_CONFIG__*/${JSON.stringify(config).replace(/</g, '\\u003c')}/*__END__*/`));
  console.log(`wrote ${path.join(opts.out, 'bot-avatar.js')} and index.html (${avatar.id}, ${material})`);
} else {
  console.error('usage: node avatar.mjs check <definition.json> [--svg preview.svg] | widget --out <folder> [--avatar ...]');
  process.exit(2);
}
