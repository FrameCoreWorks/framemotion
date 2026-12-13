#!/usr/bin/env node
// Takumi plates: draw one still picture (a cover, a title card, a poster, a social plate) from a JSON spec,
// with no browser. Original FrameCore Works code (Apache-2.0). Uses @takumi-rs/core (MIT OR Apache-2.0, kane50613)
// from the engines folder's node_modules (npm ci --ignore-scripts there first), unchanged.
//
//   node plate.mjs render <spec.json> --out <file.png|.webp|.jpg> [--engines <engines folder>]
//   node plate.mjs check  <spec.json>
//
// A spec is {"width", "height", "fonts": [{"file", "name", "weight"}], "root": <Takumi node tree>}. Write the root
// as {"type":"container","style":{...CSS...},"children":[...]} with "text" and "image" nodes. Fonts and images are
// files (relative to the spec, or inside the engines folder's node_modules, e.g. "@fontsource/inter/files/...").
// Nothing is fetched: a spec that names an http(s) address is refused.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [, , command, ...rest] = process.argv;
const opts = {};
const files = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) opts[rest[i].slice(2)] = rest[++i];
  else files.push(rest[i]);
}
const fail = (message, code = 2) => { console.error(message); process.exit(code); };
if (!['render', 'check'].includes(command) || files.length !== 1) {
  fail('usage: node plate.mjs render <spec.json> --out <file.png|.webp|.jpg> [--engines <folder>]\n       node plate.mjs check <spec.json>');
}
const specPath = path.resolve(files[0]);
let spec;
try { spec = JSON.parse(fs.readFileSync(specPath, 'utf8')); } catch (e) { fail(`${specPath}: ${e.message}`); }

const problems = [];
const dimension = (name) => { if (!Number.isInteger(spec[name]) || spec[name] < 16 || spec[name] > 8192) problems.push(`"${name}" is a whole number of pixels from 16 to 8192`); };
dimension('width'); dimension('height');
if (!spec.root || typeof spec.root !== 'object' || !['container', 'text', 'image'].includes(spec.root.type)) problems.push('"root" is a Takumi node: {"type": "container" | "text" | "image", ...}');
if (/\bhttps?:\/\/|\/\/[\w.-]+\.\w{2,}\//i.test(JSON.stringify(spec))) problems.push('the spec names a web address: plates are drawn offline, so use files');
const imageSrcs = new Set();
(function walk(node) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'image' && typeof node.src === 'string' && !node.src.startsWith('data:')) imageSrcs.add(node.src);
  for (const child of node.children ?? []) walk(child);
})(spec.root);
const enginesRoot = path.resolve(opts.engines ?? path.join(here, '..', 'engines'));
const find = (name) => {
  const candidates = [path.resolve(path.dirname(specPath), name), path.join(enginesRoot, 'node_modules', name)];
  return candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
};
for (const font of spec.fonts ?? []) if (!font.file || !find(font.file)) problems.push(`font file not found: ${font.file}`);
for (const src of imageSrcs) if (!find(src)) problems.push(`image file not found: ${src}`);
if (problems.length) fail(`${path.basename(specPath)}:\n- ${problems.join('\n- ')}`, 1);
if (command === 'check') { console.log(`${path.basename(specPath)}: ok (${spec.width}x${spec.height}, ${(spec.fonts ?? []).length} fonts, ${imageSrcs.size} images)`); process.exit(0); }

if (!opts.out) fail('render needs --out <file.png|.webp|.jpg>');
const formats = {'.png': 'png', '.webp': 'webp', '.jpg': 'jpeg', '.jpeg': 'jpeg'};
const format = formats[path.extname(opts.out).toLowerCase()];
if (!format) fail('--out ends in .png, .webp or .jpg');
const pkg = path.join(enginesRoot, 'node_modules/@takumi-rs/core');
if (!fs.existsSync(pkg)) fail(`@takumi-rs/core is not installed in ${enginesRoot}: run "npm ci --ignore-scripts" there (or pass --engines <folder>).`);
const {Renderer} = await import(pathToFileURL(path.join(pkg, 'dist/export.mjs')).href);
const renderer = new Renderer();
const fonts = (spec.fonts ?? []).map((f) => ({name: f.name, weight: f.weight, style: f.style, data: fs.readFileSync(find(f.file))}));
const images = [...imageSrcs].map((src) => ({src, data: fs.readFileSync(find(src))}));
const png = await renderer.render(spec.root, {width: spec.width, height: spec.height, format, quality: spec.quality ?? 90, fonts, images});
fs.mkdirSync(path.dirname(path.resolve(opts.out)), {recursive: true});
fs.writeFileSync(opts.out, png);
console.log(`${opts.out}: ${spec.width}x${spec.height} ${format}, ${png.length} bytes`);
