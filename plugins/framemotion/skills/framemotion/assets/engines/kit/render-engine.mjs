#!/usr/bin/env node
// Render frames of any registered FrameMotion engine in headless Chromium and check them.
// Files reach the page through Playwright's request routing from this engines folder only:
// there is no HTTP server, and nothing a page sends can run a command or read outside it.
//
//   node kit/render-engine.mjs --engine photoreal-demo [--frames 0,30,59] [--out DIR]
//                              [--params '{"samples":16}'] [--gpu] [--allow-flat] [--allow-critique] [--once]
//   --frames all renders every frame (for an MP4); --once skips the repeat check.
//   --blur 8 [--shutter 0.5] averages 8 moments of the open shutter: motion blur for any engine (see BLUR below).
//   A registry "critique" names a page function that checks the film itself (the launch films);
//   its FAILs stop the command (exit 5) unless --allow-critique.
//   A page with checks.brokenPixels (NaN or infinity in its float picture) is asked after every frame: exit 6.
//
// The engine page must set window.__framemotion = {engine, canvas, ready: true, checks?}
// where engine comes from defineEngine() and canvas is what it draws on. A frame is
// drawn again after a different one and must match byte for byte (the engine is a pure function of time); of a
// list longer than 24 frames, 24 evenly spread ones are drawn again.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {LIGHT} from './light.mjs';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {buildForRender, hasLemoFilm} from './render-inputs.mjs';
import {subframeTimes} from './engine-kit.mjs';
import {trackFaults} from './follow.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ENGINES_ROOT = path.resolve(here, '..');
const ORIGIN = 'http://framemotion.local';
const TYPES = {'.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.hdr': 'image/vnd.radiance',
  '.ktx2': 'image/ktx2', '.bin': 'application/octet-stream'};
// Chromium flags that keep a page offline even if a request slipped past routing: every host name
// resolves to nothing, and no proxy or background service may reach out.
const OFFLINE_ARGS = ['--host-resolver-rules=MAP * ~NOTFOUND', '--no-proxy-server', '--disable-background-networking',
  '--disable-component-update', '--disable-domain-reliability', '--disable-sync', '--no-pings',
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp'];   // no WebRTC over UDP: routes cover HTTP and WebSockets only
/** Bundled engines' own clock functions, by registry adapter name. */
const ADAPTERS = {renderFrame: 'renderFrame', renderFrameAt: 'renderFrameAt', seek: 'seek'};
const SOFTWARE_GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
// Without a GPU, a 2D canvas that Chromium moves between its emulated-GPU and CPU rasterizers draws thin lines
// and text edges a level apart, so a frame could depend on the frames drawn before it (seen in the Art engine).
// Keeping 2D canvases on the CPU makes them repeat byte for byte in any order.
const SOFTWARE_2D = ['--disable-accelerated-2d-canvas'];
// An engine whose registry entry says "raster": "cpu" also has its page rastered on the CPU: emulated-GPU raster
// caches path masks, and the edges of rotated or clipped shapes (the collage engine's torn paper) then came out a
// level apart depending on the frames drawn before, more often on a busy machine. It stays per engine because
// css-doodle's rings, which repeat only in order, stop repeating with it. The page is also put
// together on the CPU: on an M4 Mac the GPU compositor kept black, noisy or old tiles from another moment in a phone's
// or a laptop's frame (kaventro) and, with one raster thread alone, in a Stickman film. The graphics card did not cure
// it (laptop, 5 of 6 runs), and these pages have no WebGL to speed up, so --gpu leaves them here. One thread and whole
// tiles keep single edge pixels from differing by a level. On Linux these two flags change no pixel.
const CPU_RASTER = ['--disable-gpu-rasterization', '--disable-partial-raster', '--num-raster-threads=1', '--disable-gpu-compositing'];
/** Chromium flags that decide where an engine's page is drawn. */
export const drawingArgs = (entry, gpu = false, platform = process.platform) => {
  if (entry.raster === 'cpu') return [...SOFTWARE_GL, ...SOFTWARE_2D, ...CPU_RASTER];
  return gpu ? gpuArgs(platform) : [...SOFTWARE_GL, ...SOFTWARE_2D];
};

// Playwright's headless Chromium on a Mac keeps drawing with SwiftShader until Metal is named (measured on an M4).
/** Flags that put the drawing on this computer's graphics card. */
export const gpuArgs = (platform = process.platform) => (platform === 'darwin' ? ['--use-angle=metal'] : []);

/** What every page of the kit runs with on a computer without a graphics card: offline, software drawing. */
export const BROWSER_ARGS = [...OFFLINE_ARGS, '--ignore-gpu-blocklist', ...SOFTWARE_GL, ...SOFTWARE_2D];

/** True only for the engines folder's own origin: scheme, host and port must all match. */
export function isEngineUrl(url) {
  try { return new URL(url).origin === ORIGIN; } catch { return false; }
}

/** The row of the registry's settings table for an entry's builder: films filled from a spec file have their own. */
export function settingsRow(entry) {
  const tool = entry.build?.tool;
  return tool && (entry.build.spec || entry.build.clip) ? `${tool}/spec` : tool;
}

/**
 * The engine registry of an engines folder (this one by default; tests pass their own). Settings that every engine
 * or every film of one builder takes are written once, in "settings"; here each entry gets them in its params.
 */
export function registry(root = ENGINES_ROOT) {
  const reg = JSON.parse(fs.readFileSync(path.join(root, 'engines.json'), 'utf8'));
  if (reg.settings) {
    for (const e of reg.engines) {
      const shared = {...reg.settings.all, ...(e.light !== undefined ? {light: {...reg.settings.lit.light, default: e.light}} : {}), ...(e.frame ? reg.settings.fitted : {}), ...reg.settings[settingsRow(e)]};
      // The pixel samples name their rooms in build.bg / bg2 as well as offering flat backdrops.
      if (e.build?.tool === 'pixel' && shared.background?.enum) {
        const rooms = reg.engines.filter((r) => r.build?.tool === 'pixel').flatMap((r) => [r.build.bg, r.build.bg2]).filter(Boolean);
        shared.background = {...shared.background, enum: [...new Set([...shared.background.enum, ...rooms])]};
      }
      if (e.build?.tool === 'lemo' && !hasLemoFilm(root, e.build.style)) delete shared.film;
      if (e.params?.duration) delete shared.length;   // its own duration setting already says how long it is
      for (const [name, spec] of Object.entries(shared)) shared[name] = {...spec, shared: true};
      e.params = {...shared, ...e.params};
    }
  }
  return reg;
}

const ratio = (w, h) => { const g = (a, b) => (b ? g(b, a % b) : a); const d = g(w, h); return `${w / d}:${h / d}`; };

/**
 * The size an engine draws at when a film of width x height is asked for. "frame": "fitted" marks a film whose
 * layout is fixed: it draws at its own size and the renderer fits the picture into the frame. "frame": ["9:16", ...]
 * lists the formats a film lays out itself, at its own short side. Without "frame" the engine draws any size.
 */
export function drawSize(entry, {width, height} = {}) {
  const own = entry.size, asked = {width: width ?? own.width, height: height ?? own.height};
  if (!entry.frame || (asked.width === own.width && asked.height === own.height)) return asked;
  const name = ratio(asked.width, asked.height);
  if (Array.isArray(entry.frame) && entry.frame.includes(name)) {
    const [a, b] = name.split(':').map(Number), short = Math.min(own.width, own.height), even = (n) => Math.round(n / 2) * 2;
    return a === b ? {width: short, height: short} : a < b ? {width: short, height: even(short * b / a)} : {width: even(short * a / b), height: short};
  }
  return {width: own.width, height: own.height};
}

/** Playwright from this folder, a global install (NODE_PATH) or the Animate engine's pinned copy. */
export async function loadPlaywright() {
  try { return await import('playwright'); } catch {}
  const candidates = [path.join(ENGINES_ROOT, 'package.json'), path.resolve(ENGINES_ROOT, '../animate-engine/package.json')];
  for (const from of candidates) {
    try { return createRequire(from)('playwright'); } catch {}
  }
  try { return createRequire(import.meta.url)('playwright'); } catch {}
  throw new Error('Playwright is not installed: install it (see the engines README) or run npm ci in assets/animate-engine.');
}

/** Resolve a request path inside the engines folder, or null when it would leave it. */
export function resolveInside(root, urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch { return null; }   // malformed escapes are a 404
  if (rel.includes('\0')) return null;
  const base = fs.realpathSync(root);
  const file = path.resolve(base, rel.replace(/^\/+/, ''));
  if (!file.startsWith(base + path.sep)) return null;
  try { fs.lstatSync(file); } catch { return file; }                // nothing there: the server answers 404
  let real;
  try { real = fs.realpathSync(file); } catch { return null; }       // a dangling symlink is refused
  return real.startsWith(base + path.sep) ? real : null;            // a symlink may not lead outside
}

/**
 * Check settings against the entry's declared params. width and height are always allowed;
 * an entry without params accepts any JSON object (bundled engines read their own settings).
 */
export function validateParams(entry, params) {
  if (params === null || typeof params !== 'object' || Array.isArray(params)) throw new TypeError('params must be a JSON object.');
  // Torph lays out and moves individual letters. Compose combining marks
  // before counting the word and before the page separates its letters.
  if (entry.id === 'torph-text' && Array.isArray(params.words)) {
    params = {...params, words: params.words.map((word) => typeof word === 'string' ? word.normalize('NFC') : word)};
  }
  for (const key of ['width', 'height']) {
    if (key in params && !(Number.isInteger(params[key]) && params[key] >= 16 && params[key] <= 8192)) {
      throw new RangeError(`${key} must be an integer in [16, 8192].`);
    }
  }
  if (!entry.params) return params;
  for (const [key, value] of Object.entries(params)) {
    if (key === 'width' || key === 'height') continue;
    const spec = Object.hasOwn(entry.params, key) ? entry.params[key] : undefined;
    if (!spec) throw new RangeError(`${entry.id} has no setting "${key}" (known: ${Object.keys(entry.params).join(', ')}).`);
    const ok = {integer: Number.isInteger(value), number: Number.isFinite(value), boolean: typeof value === 'boolean', string: typeof value === 'string',
      object: value !== null && typeof value === 'object' && !Array.isArray(value), array: Array.isArray(value)}[spec.type];
    if (!ok) throw new TypeError(`${entry.id}.${key} must be ${spec.type}.`);
    if (spec.enum && !spec.enum.includes(value)) throw new RangeError(`${entry.id}.${key} must be one of: ${spec.enum.join(', ')}.`);
    if (spec.type === 'string' && spec.maxLength !== undefined && [...value].length > spec.maxLength) {
      throw new RangeError(`${entry.id}.${key} must have at most ${spec.maxLength} characters.`);
    }
    if (spec.type === 'array') {
      if ((spec.minItems !== undefined && value.length < spec.minItems) || (spec.maxItems !== undefined && value.length > spec.maxItems)) {
        throw new RangeError(`${entry.id}.${key} must have ${spec.minItems ?? 0} to ${spec.maxItems ?? 'any'} items.`);
      }
      if (spec.items && !value.every((v) => typeof v === spec.items && (spec.items !== 'string' || spec.maxLength === undefined || [...v].length <= spec.maxLength))) {
        throw new TypeError(`${entry.id}.${key} must hold ${spec.items} items${spec.maxLength ? ` of at most ${spec.maxLength} characters` : ''}.`);
      }
      continue;
    }
    if ((spec.min !== undefined && value < spec.min) || (spec.max !== undefined && value > spec.max)) {
      throw new RangeError(`${entry.id}.${key} must be in [${spec.min ?? '-inf'}, ${spec.max ?? 'inf'}].`);
    }
  }
  return params;
}

/**
 * An engine with its way chosen. Any engine takes the setting "way": the id of one of its ways (registry
 * entries with method_of naming it), which then draws the film; "way" is not passed on to the page.
 * A way can also be opened by its own id, as before.
 */
export function resolveWay(engines, id, params = {}) {
  const entry = engines.find((e) => e.id === id);
  if (!entry) throw new Error(`Unknown engine "${id}"; see engines.json.`);
  if (params === null || typeof params !== 'object' || !('way' in params)) return {entry, params};
  const {way, ...rest} = params;
  const ways = engines.filter((e) => e.method_of === entry.id);
  if (way === entry.id || way === 'default') return {entry, params: rest};
  const chosen = ways.find((e) => e.id === way);
  if (!chosen) throw new RangeError(`${entry.id} has no way "${way}" (its ways: ${ways.map((e) => e.id).join(', ') || 'none'}; "default" is the engine itself).`);
  return {entry: chosen, params: rest};
}

/**
 * An engine with a style table ("styles": a JSON file from the engines folder, as the anidoodle engine has) is one
 * registry entry whose `style` setting picks a row: the row's film, folder, size, fps and duration replace the
 * entry's for this render. A new style is one row in that file (and its film), with no change to the registry.
 * A user's own styles live outside the package: FRAMEMOTION_STYLES names a JSON file of the same shape
 * ({"styles": {...}}) whose rows are added to the table; their `folder` is read from that file's folder.
 */
export function resolveStyle(entry, params, root = ENGINES_ROOT, own = process.env.FRAMEMOTION_STYLES) {
  if (!entry.styles) return entry;
  const table = {...JSON.parse(fs.readFileSync(path.resolve(root, entry.styles), 'utf8')).styles};
  if (own) {
    const file = path.resolve(own);
    for (const [name, row] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).styles ?? {})) {
      table[name] = row.folder ? {...row, folder: path.resolve(path.dirname(file), row.folder)} : row;
    }
  }
  const name = params.style ?? entry.params?.style?.default;
  const row = table[name];
  if (!row) throw new RangeError(`${entry.id} has no style "${name}" (its styles: ${Object.keys(table).join(', ')}).`);
  // A scene of your own (`scene`, an SVG written from a description) drawn in this style's way: FrameMotion's scene
  // film, at the frame size asked for (no letterbox), 10 s (8 s of drawing, then a hold) unless `length` says otherwise.
  if (params.scene) {
    if (row.film === 'motifDraw') throw new RangeError(`${entry.id}: a scene is drawn in one of the styles, not in "motif" (motif draws a single picture or logo).`);
    if (row.folder && !row.scene) throw new RangeError(`${entry.id}: the style "${name}" has no scene look ("scene" in its styles.json row); see the README, A scene from words.`);
    const sfps = 30, sfilm = 10, sfrom = params.from ?? 0;
    if (!(sfrom < sfilm - 1 / sfps)) throw new RangeError(`${entry.id}: a scene is ${sfilm} s long; from ${sfrom} s nothing is left.`);
    const sdur = Math.round((params.length || sfilm - sfrom) * sfps) / sfps;
    if (!(Number.isFinite(sdur) && sdur > 0)) throw new RangeError(`${entry.id}: length must cover at least one frame.`);
    return {...entry, size: {width: params.width ?? entry.size.width, height: params.height ?? entry.size.height}, fps: sfps, duration: sdur,
      build: {...entry.build, film: 'sceneDraw', folder: '../anidoodle-engine/scene', from: sfrom, rate: (sfilm - sfrom) / sdur, brightness: params.brightness ?? 1, contrast: params.contrast ?? 1, sceneStyle: name, ...(row.scene ? {sceneLook: row.scene} : {})}};
  }
  const fps = row.fps ?? entry.fps, film = row.duration ?? entry.duration;
  // Timing: the render opens at the style's own `start` (the first moment with a mark, so a reel does not open on
  // blank paper) plus `from` seconds; `blank_start` opens at the film's frame 0 instead. `length` (0 = the film's
  // own pace) fits the rest into that many seconds. Tone: `brightness` and `contrast` multiply the style's own.
  const from = (params.blank_start ? 0 : row.start ?? 0) + (params.from ?? 0);
  if (!(from < film - 1 / fps)) throw new RangeError(`${entry.id}: the style "${name}" is ${film} s long; from ${from} s nothing is left.`);
  const duration = Math.round((params.length || film - from) * fps) / fps;
  if (!(Number.isFinite(duration) && duration > 0)) throw new RangeError(`${entry.id}: length must cover at least one frame.`);
  const tone = {brightness: (row.brightness ?? 1) * (params.brightness ?? 1), contrast: (row.contrast ?? 1) * (params.contrast ?? 1)};
  return {...entry, size: row.size ?? entry.size, fps, duration,
    build: {...entry.build, film: row.film, ...(row.folder ? {folder: row.folder} : {}), from, rate: (film - from) / duration, ...tone}};
}

// A smaller copy of a pixel sample must show the same logical grid. Keep explicit whole-pixel
// choices, custom effects and different shapes. Zero explicitly asks the player for an automatic fit.
export function pixelSample(entry, params) {
  const {build, size} = entry;
  if (build?.tool !== 'pixel' || !build.scale || (params.fx && params.fx !== build.fx)) return entry;
  const w = params.width ?? size.width, h = params.height ?? size.height;
  const k = build.scale * w / size.width;
  if (params.scale === 0) {
    const {scale, ...auto} = build;
    return {...entry, build: auto};
  }
  if (params.scale !== undefined || w >= size.width || w * size.height !== h * size.width || !Number.isInteger(k)) return entry;
  return {...entry, build: {...build, scale: k}};
}

/** Share a Chromium process only for one film and only between pages with the same drawing flags.
 * Each page gets a fresh offline context, including its own routes, storage and service worker policy. */
export async function withBrowsers(render) {
  const browsers = new Map();
  try { return await render(browsers); }
  finally {
    await Promise.all([...browsers.values()].map(({launch}) => launch.then((browser) => browser.close(), () => {})));
  }
}

export async function drawingContext(options, browsers, args = BROWSER_ARGS) {
  const {chromium} = await loadPlaywright();
  const key = JSON.stringify(args);
  let slot = browsers?.get(key);
  if (!slot) {
    // Retire idle processes before changing raster flags. Record the pending
    // launch before awaiting it, so simultaneous scenes share one process.
    const retired = [];
    for (const [other, slot] of browsers ?? []) {
      if (slot.users) continue;
      browsers.delete(other);
      retired.push(slot.launch.then((browser) => browser.close()));
    }
    slot = {users: 0, launch: Promise.all(retired).then(() => chromium.launch({args}))};
    browsers?.set(key, slot);
  }
  slot.users++;
  let browser, context, closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    try { await context?.close(); }
    finally {
      slot.users--;
      if (!slot.users && (!browsers || browsers.size > 1 || !browser?.isConnected())) {
        browsers?.delete(key);
        await browser?.close();
      }
    }
  };
  try {
    browser = await slot.launch;
    context = await browser.newContext(options);
    return {browser, context, close};
  } catch (error) {
    await close();
    throw error;
  }
}

export async function openEngine(id, {params: given = {}, gpu = false, root = ENGINES_ROOT, browsers} = {}) {
  const resolved = resolveWay(registry(root).engines, id, given);
  const params = validateParams(resolved.entry, resolved.params);
  const entry = resolveStyle(resolved.entry, params, root);
  // A setting marked "file" names a file of the user's: the page gets an address that serves that one file.
  const named = Object.entries(entry.params ?? {}).filter(([key, spec]) => spec.file && params[key]);
  const files = new Map(named.map(([key]) => {
    const file = path.resolve(params[key]);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new RangeError(`${entry.id}.${key}: no such file: ${file}`);
    return [`/_file/${key}${path.extname(file)}`, {key, file}];
  }));
  // The builder and the page see the size the engine draws at; the frame asked for is composed when it is captured.
  const {width, height} = drawSize(entry, params);
  const drawn = {...params, ...('width' in params || 'height' in params ? {width, height} : {}), ...Object.fromEntries([...files].map(([url, {key}]) => [key, url]))};
  // Build first: a failed build (a missing folder) must not leave a browser running.
  const built = entry.build ? await buildForRender(pixelSample(entry, drawn), root, drawn) : null;
  let drawing;
  const close = async () => {
    try { await drawing?.close(); }
    finally { if (built) fs.rmSync(built.dir, {recursive: true, force: true}); }
  };
  try {
    const args = [...OFFLINE_ARGS, '--ignore-gpu-blocklist', ...drawingArgs(entry, gpu)];
    drawing = await drawingContext({viewport: {width, height}, serviceWorkers: 'block', acceptDownloads: false}, browsers, args);
    const {browser, context} = drawing;
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    // A page that fails while starting (a wrong setting) reports it at once instead of after the timeout.
    const failed = new Promise((resolve) => { page.once('pageerror', resolve); });
    // Missing files are reported by the router below with their path; the browser's own
    // "Failed to load resource" line carries no path, so it is not counted twice.
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
    const optional = new Set(entry.optional ?? []);
    const blocked = new Set();   // outside requests the page tried; they never leave, the report lists them
    // One handler for every request of the whole context (pages, workers, iframes): the engines
    // origin is served from disk, everything else is refused. WebSockets are closed at once.
    await context.routeWebSocket(() => true, (ws) => ws.close({code: 1008, reason: 'offline'}));
    await context.route(() => true, async (route) => {
      const url = route.request().url();
      if (!isEngineUrl(url)) { if (!url.startsWith('data:')) blocked.add(url); return route.abort('blockedbyclient'); }
      const urlPath = new URL(url).pathname;
      const file = files.has(urlPath) ? files.get(urlPath).file : built && urlPath.startsWith('/_build/')
        ? resolveInside(built.dir, urlPath.slice('/_build'.length))
        : resolveInside(root, urlPath);
      if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        const rel = built && urlPath.startsWith('/_build/') ? urlPath.slice('/_build/'.length) : urlPath.slice(1);
        if (!optional.has(rel)) errors.push(`404 ${urlPath}`);
        return route.fulfill({status: 404, body: ''});
      }
      return route.fulfill({status: 200, contentType: TYPES[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file)});
    });
    const query = new URLSearchParams({...(built?.query ?? {}), params: JSON.stringify({...drawn, width, height})});
    const pagePath = built ? `_build/${built.page}` : entry.page;
    await page.goto(`${ORIGIN}/${pagePath}?${query}`);
    if (ADAPTERS[entry.adapter]) {
      const fn = ADAPTERS[entry.adapter];
      await Promise.race([page.waitForFunction((name) => typeof window[name] === 'function', fn, {timeout: 120000}), failed]).catch(() => {});
      // A page may report its own size and timing (kaventro films set window.FILM_INFO); the
      // adapter uses those, so the runner's registry check catches a registry that disagrees.
      await page.addScriptTag({type: 'module', content: `
        import {fromRenderFrame} from '/kit/adapters.mjs';
        const info = window.FILM_INFO;
        const spec = info ? {id: ${JSON.stringify(entry.id)}, width: info.W, height: info.H, fps: info.FPS, duration: info.frames / info.FPS}
          : ${JSON.stringify({id: entry.id, width, height, fps: entry.fps, duration: entry.duration})};
        const canvas = ${JSON.stringify(entry.capture ?? null)} ? document.querySelector(${JSON.stringify(entry.capture ?? 'canvas')}) : null;
        window.__framemotion = {engine: fromRenderFrame({...spec, renderFrame: window[${JSON.stringify(fn)}]}), canvas, element: ${JSON.stringify(entry.screenshot ?? null)}, ready: true};
      `});
    }
    await Promise.race([page.waitForFunction(() => window.__framemotion?.ready === true, null, {timeout: 120000}), failed]).catch(() => {});
    await page.evaluate(COMPOSE);
    await page.evaluate(AVERAGE);
    if (errors.length) { throw new Error(`Engine page errors: ${errors.join(' | ')}`); }
    // Web fonts and the first layout must settle before frame 0, or frame 0 differs from its repeat.
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
    const ready = await page.evaluate(() => window.__framemotion?.ready === true);
    if (!ready) { throw new Error('Engine page never set window.__framemotion.ready'); }
    await fitFrame(page, entry, params, {width, height});
    // studio light (kit/light.mjs) on the finished picture, for the engines that draw flat
    const light = entry.light === undefined ? 0 : params.light ?? entry.params.light.default;
    if (light > 0) await page.evaluate(`${LIGHT} window.__fmLightAmount = ${Number(light)};`);
    if (entry.css_animations === 'seeked') seekedAnimationPages.add(page);
    if (entry.transparent) {
      // A film made to lie over footage: drop every background (a template's preview checkerboard
      // too) and capture with an alpha channel. Only screenshot pages can do this.
      if (!entry.screenshot) { throw new Error(`${entry.id}: transparent needs a screenshot element`); }
      await page.addStyleTag({content: `html, body, ${entry.screenshot} { background: transparent !important; }`});
    }
    // A page with a selectable background (Torph) clears its own stage.
    // Keep Chromium from putting an opaque white page behind it.
    if (entry.transparent || (entry.screenshot && params.background === 'transparent')) transparentPages.add(page);
    return {entry, size: {width, height}, browser, page, errors, blocked, close};
  } catch (error) {
    await close();
    throw error;
  }
}

/**
 * Give the page the pace and the frame asked for. `speed` and `length` retime the engine (an engine that has either
 * setting itself keeps its own). A film of a fixed layout drawn at another size than the frame leaves a fit in
 * window.__fmFit, which the capture applies: contain shows the whole picture over a soft, darkened copy of itself
 * that fills the frame, cover fills the frame and crops around focus_x, focus_y, follow moves a window with the action
 * (kit/follow.mjs; the default for a wide bundled film in a narrower frame).
 */
async function fitFrame(page, entry, params, drawn) {
  const shared = (key, none) => (entry.params?.[key]?.shared ? params[key] ?? none : none);
  const pace = {speed: shared('speed', 1), length: shared('length', 0)};
  // The film's own second, before it is retimed: a follow track is written in it.
  if (entry.frame) await page.evaluate(async () => {
    const {defineEngine} = await import('/kit/engine-kit.mjs');
    const follow = await import('/kit/follow.mjs'), film = window.__framemotion.engine;
    window.__fmFollow = follow;
    window.__framemotion.engine = defineEngine({...film, seek: (t) => { window.__fmSecond = t; return film.seek(t); }});
  });
  if (pace.speed !== 1 || pace.length > 0) {
    await page.evaluate(async (p) => {
      const {retime} = await import('/kit/adapters.mjs');
      window.__framemotion.engine = retime(window.__framemotion.engine, p);
    }, pace);
  }
  if (!entry.frame) return;
  // A film of the user's own may have another size than the bundled one: the page knows it.
  const {width, height} = await page.evaluate(() => { const e = window.__framemotion.engine; return {width: e.width, height: e.height}; });
  const mine = params.film !== undefined || params.spec !== undefined;
  if (mine && (width !== drawn.width || height !== drawn.height)) await page.setViewportSize({width, height});
  const frame = {width: params.width ?? (mine ? width : entry.size.width), height: params.height ?? (mine ? height : entry.size.height)};
  if (frame.width === width && frame.height === height) return;
  const track = params.fit === 'contain' || params.fit === 'cover' ? null : followTrack(entry, params, frame, {width, height}, mine);
  if (params.fit === 'follow' && !track) throw new RangeError(`${entry.id}: fit follow needs a frame narrower than the film and a track (kit/follow.json has the bundled films'; give your own film's with "track")`);
  await page.evaluate((f) => { window.__fmFit = f; }, {...frame, fit: track ? 'follow' : params.fit === 'cover' ? 'cover' : 'contain', track, x: params.focus_x ?? 0.5, y: params.focus_y ?? 0.5,
    plain: Boolean(entry.transparent)});
}

/** The follow track for this film and frame, or null when the film is shown another way. */
export function followTrack(entry, params, frame, drawn = entry.size, mine = false) {
  if (frame.width / frame.height >= drawn.width / drawn.height * 0.999 || entry.transparent) return null;
  if (!params.track && (mine || params.film !== undefined)) return null;   // a bundled track belongs to the bundled film
  const track = params.track ? JSON.parse(fs.readFileSync(params.track, 'utf8')) : bundledTracks()[entry.id];
  if (!track) return null;
  const faults = trackFaults(track);
  if (faults.length) throw new RangeError(`${entry.id}: the track has faults: ${faults.join('; ')}`);
  return track;
}
let tracks = null;
/** The tracks of the bundled films, by engine id. */
export const bundledTracks = () => (tracks ??= JSON.parse(fs.readFileSync(new URL('follow.json', import.meta.url), 'utf8')).tracks);

/** Runs in the page: the drawn picture composed into the frame asked for (see fitFrame). */
export const COMPOSE = `// A silhouette can be black on clear. Two different hues can also have the same brightness.
window.__fmHasDetail = (px) => {
  const p = new Uint32Array(px.buffer, px.byteOffset, px.byteLength >> 2);
  for (let i = 1; i < p.length; i++) if (p[i] !== p[0]) return true;
  return false;
};
window.__fmCompose = (source, w, h) => {
  if (window.__fmLightAmount) {
    // The light paints an empty frame too, so whether anything was drawn is asked of the picture before it.
    if (!window.__fmDrawn) {
      const raw = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
      raw.canvas.width = w; raw.canvas.height = h; raw.drawImage(source, 0, 0, w, h);
      const px = raw.getImageData(0, 0, w, h).data;
      window.__fmDrawn = window.__fmHasDetail(px);
    }
    source = window.__fmLight(source, w, h);
  }
  const f = window.__fmFit;
  if (!f) return source;
  const out = document.createElement('canvas');
  out.width = f.width; out.height = f.height;
  const g = out.getContext('2d', {willReadFrequently: true});
  g.imageSmoothingQuality = 'high';
  const put = (k, x, y) => g.drawImage(source, x, y, w * k, h * k);
  const cover = Math.max(f.width / w, f.height / h), contain = Math.min(f.width / w, f.height / h);
  if (f.fit === 'follow') {
    const p = window.__fmFollow.placeWindow(window.__fmFollow.windowAt(f.track, window.__fmSecond ?? 0), w, h, f);
    if (p.full) { g.drawImage(source, p.left, 0, p.width, h, 0, 0, f.width, f.height); return out; }
    // what the window cannot fill is its own picture out of focus, and the edge between them is soft
    const fill = Math.max(f.width / p.width, f.height / h) * 1.12, blur = Math.round(f.height / 34);
    g.filter = 'blur(' + blur + 'px) brightness(0.95)';
    put(fill, f.width / 2 - (p.left + p.width / 2) * fill, (f.height - h * fill) / 2);
    g.filter = 'none';
    const sharp = document.createElement('canvas'), s = sharp.getContext('2d'), high = Math.round(p.height);
    sharp.width = f.width; sharp.height = high; s.imageSmoothingQuality = 'high';
    s.drawImage(source, p.left, 0, p.width, h, 0, 0, f.width, high);
    const soft = Math.min(0.12, (f.height - high) / 2 / high * 0.4), fade = s.createLinearGradient(0, 0, 0, high);
    for (const [at, a] of [[0, 0], [soft * 0.5, 0.5], [soft, 1], [1 - soft, 1], [1 - soft * 0.5, 0.5], [1, 0]]) fade.addColorStop(at, 'rgba(0,0,0,' + a + ')');
    s.globalCompositeOperation = 'destination-in'; s.fillStyle = fade; s.fillRect(0, 0, f.width, high);
    g.drawImage(sharp, 0, Math.round(p.top));
    return out;
  }
  if (f.fit === 'cover') {
    put(cover, (f.width - w * cover) * f.x, (f.height - h * cover) * f.y);
    return out;
  }
  if (cover / contain > 1.002 && !f.plain) {
    const wide = cover * 1.12;   // past the edges, so the blur has no soft border inside the frame
    g.filter = 'blur(' + Math.round(Math.max(f.width, f.height) / 40) + 'px) brightness(0.55)';
    put(wide, (f.width - w * wide) / 2, (f.height - h * wide) / 2);
    g.filter = 'none';
  }
  put(contain, (f.width - w * contain) * f.x, (f.height - h * contain) * f.y);
  return out;
};`;

/**
 * Draw a frame and measure it in the page: a hash of every pixel (FNV-1a over RGBA), and the mean,
 * min and max brightness, and the share of pure white. The PNG travels to Node only when it is saved (PNG encoding is slow).
 * Pages without a canvas are captured as a screenshot of their element.
 */
const warmed = new WeakSet();
const transparentPages = new WeakSet();   // pages captured with an alpha channel
const seekedAnimationPages = new WeakSet();   // pages whose seek sets CSS animations itself
/** A short stable id of a frame's pixels (canvas pages hash in the page; screenshots are hashed here). */
const hashOf = (h) => (h.length <= 16 ? h : crypto.createHash('sha256').update(h).digest('hex').slice(0, 16));

/**
 * BLUR: motion blur for any engine, without a change in the engine. A frame is the average, in linear light, of
 * `samples` moments spread over the open shutter. Drawn moments that all look the same are not averaged (a hold stays
 * sharp), and a frame inside whose shutter the picture jumps once between two still states (animation on twos, a cut)
 * keeps the state of its own moment, so stepped work gets no ghosts.
 */
export const AVERAGE = `window.__fmAverage = (() => {
  const linear = new Float32Array(256).map((_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const srgb = new Uint8ClampedArray(4096).map((_, i) => { const v = i / 4095; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); });
  const same = (a, b) => { const p = new Uint32Array(a.data.buffer), q = new Uint32Array(b.data.buffer); for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false; return true; };
  const out = (data) => { const c = document.createElement('canvas'); c.width = data.width; c.height = data.height; c.getContext('2d', {willReadFrequently: true}).putImageData(data, 0, 0); return c; };
  // Consume each picture as it arrives. Equal endpoints can hide a flash.
  // Delay the accumulator until the first change so holds cost only comparisons.
  window.__fmShutter = (n) => {
    let i = 0, first, prev, mid, sum, jumps = 0;
    const add = (d) => { const px = d.data; for (let i = 0; i < px.length; i += 4) { const a = px[i + 3] / 255; sum[i] += linear[px[i]] * a; sum[i + 1] += linear[px[i + 1]] * a; sum[i + 2] += linear[px[i + 2]] * a; sum[i + 3] += a; } };
    const push = (d) => {
      if (!i) first = d;
      if (i === (n >> 1)) mid = d;
      if (i && jumps < 2 && prev !== d && !same(prev, d)) jumps++;
      if (jumps && !sum) {
        sum = new Float32Array(first.data.length);
        for (let j = 0; j < i; j++) add(first);
      }
      if (sum) add(d);
      prev = d;
      i++;
    };
    const finish = () => {
      if (!jumps || (n > 3 && jumps === 1)) return {picture: out(jumps ? mid : first), used: 1};
      const done = new ImageData(first.width, first.height), px = done.data;
      for (let i = 0; i < px.length; i += 4) {
        const a = sum[i + 3]; if (!a) continue;
        for (let c = 0; c < 3; c++) px[i + c] = srgb[Math.round(Math.min(1, sum[i + c] / a) * 4095)];
        px[i + 3] = Math.round((a / n) * 255);
      }
      return {picture: out(done), used: n};
    };
    return {push, finish};
  };
  // Canvas engines draw all moments without leaving the page.
  return async (look, n, times) => {
    const shutter = window.__fmShutter(n);
    let pixels;
    for (let i = 0; i < n; i++) {
      // At an end of the film the shutter can clamp several samples to
      // the same time. Add their full weights but light and read them once.
      if (!i || !times || times[i] !== times[i - 1]) {
        const pic = await look(i), g = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
        g.canvas.width = pic.width; g.canvas.height = pic.height; g.drawImage(pic, 0, 0);
        pixels = g.getImageData(0, 0, pic.width, pic.height);
      }
      shutter.push(pixels);
    }
    return shutter.finish();
  };
})();`;

async function capture(page, frame, {png = false, times = null, sample, repeat = false} = {}) {
  const result = await page.evaluate(async ({f, png, times, time}) => {
    const fm = window.__framemotion;
    if (!fm.canvas && times) {
      window.__fmExposure = window.__fmShutter(times.length);
      return null;
    }
    let used = 1, c;
    const e = fm.engine;
    window.__fmDrawn = false;
    window.__fmMoment = {frame: f, phase: e?.duration > 0 && e?.fps > 0 ? (f / e.fps / e.duration) % 1 : 0};
    if (times) {
      const average = await window.__fmAverage(async (i) => {
        await fm.engine.seek(times[i]);
        return window.__fmCompose(fm.canvas, fm.canvas.width, fm.canvas.height);
      }, times.length, times);
      c = average.picture; used = average.used;
    } else {
      if (time !== undefined) await fm.engine.seek(time);
      else await fm.engine.seekFrame(f);   // a page's seek may be async (fonts, images); the frame is drawn when it settles
      if (!fm.canvas) return {selector: fm.element || 'body', raw: !window.__fmFit && !window.__fmLightAmount};
      c = window.__fmCompose(fm.canvas, fm.canvas.width, fm.canvas.height);
    }
    const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
    ctx.canvas.width = c.width; ctx.canvas.height = c.height; ctx.drawImage(c, 0, 0);
    const px = ctx.getImageData(0, 0, c.width, c.height).data;
    let h = 0x811c9dc5, sum = 0, min = 255, max = 0, white = 0;
    const words = new Uint32Array(px.buffer, px.byteOffset, px.byteLength >> 2);
    for (let i = 0; i < words.length; i++) {
      h = Math.imul(h ^ words[i], 16777619) >>> 0;
      const v = words[i], l = ((v & 255) + ((v >>> 8) & 255) + ((v >>> 16) & 255)) / 3;
      sum += l; if (l < min) min = l; if (l > max) max = l; if (l >= 254) white += 1;
    }
    return {hash: h.toString(16), mean: +(sum / words.length).toFixed(2), min, max, white: +(white / words.length).toFixed(4), drawn: (!window.__fmLightAmount || window.__fmDrawn) && window.__fmHasDetail(px), broken: fm.checks?.brokenPixels?.() ?? undefined, wipeCovered: window.__fmWipeCovered, ...(times ? {samples: used} : {}), png: png ? c.toDataURL('image/png') : null};
  }, {f: frame, png, times, time: sample?.time});
  if (result?.hash) return result;
  if (times) return captureBlurredElement(page, frame, times, png);
  const {selector, raw} = result;
  const target = page.locator(selector).first();
  // The first screenshot and the first canvas the page makes for measuring change how Chromium
  // rasterises the page afterwards (anti-aliasing of SVG strokes, seen on the Hairline example),
  // so one throwaway screenshot and measurement come first and frame 0 repeats like every other.
  const measure = (buffer, copies = 0) => page.evaluate(async ({url, copies}) => {
    const img = new Image(); img.src = url; await img.decode();
    const ctx = document.createElement('canvas').getContext('2d');
    const pic = window.__fmCompose(img, img.width, img.height);
    ctx.canvas.width = pic.width; ctx.canvas.height = pic.height; ctx.drawImage(pic, 0, 0);
    const data = ctx.getImageData(0, 0, pic.width, pic.height), px = data.data;
    const drawn = (!window.__fmLightAmount || window.__fmDrawn) && window.__fmHasDetail(px);
    if (copies) {
      for (let i = 0; i < copies; i++) window.__fmExposure.push(data);
      return {drawn};
    }
    let sum = 0, min = 255, max = 0, white = 0;
    for (let i = 0; i < px.length; i += 4) { const l = (px[i] + px[i + 1] + px[i + 2]) / 3; sum += l; if (l < min) min = l; if (l > max) max = l; if (l >= 254) white += 1; }
    return {mean: +(sum / (px.length / 4)).toFixed(2), min, max, white: +(white / (px.length / 4)).toFixed(4), drawn, fitted: pic === img ? null : pic.toDataURL('image/png')};
  }, {url: `data:image/png;base64,${buffer.toString('base64')}`, copies});
  // Playwright's 'disabled' jumps finite CSS animations to their end; a page whose seek pauses
  // and places its own CSS animations (registry "css_animations": "seeked") keeps them as set.
  // A large element page (a 1080x1920 Stickman reel) can take longer than Playwright's default 30 s to settle on a
  // busy machine without a GPU; a slow frame is still a frame, so wait longer before calling it a failure.
  const shotOptions = {animations: seekedAnimationPages.has(page) ? 'allow' : 'disabled', omitBackground: transparentPages.has(page), timeout: 120000};
  if (!warmed.has(page)) {
    warmed.add(page);
    await measure(await target.screenshot(shotOptions));
    await page.evaluate(({f, time}) => {
      const {engine} = window.__framemotion;
      return time === undefined ? engine.seekFrame(f) : engine.seek(time);
    }, {f: frame, time: sample?.time});
  }
  // Chromium re-rasterises only the region that changed since the last paint, and the anti-aliasing of an SVG
  // stroke can then differ by a few levels from a full raster (Hairline spice rack: frame 0 after frame 120,
  // 285 pixels, at most 26 of 255). Hiding the element for one painted frame invalidates its whole area, so every
  // screenshot is a full raster whatever was drawn before it (visibility, unlike display, keeps CSS animations).
  // A scene whose own style says `visibility: visible` stays painted under a hidden parent, and Chromium then left out
  // lines that had moved into view (stickman-vertical drawn from frame 535: no speed lines), so those scenes are hidden
  // too. Only a style written on the element counts: css-doodle's host is made visible by its own style sheet, and hiding
  // it as well made CI draw its rings differently each time.
  await page.evaluate((sel) => new Promise((resolve) => {
    const el = document.querySelector(sel);
    const was = [[el, el.style.getPropertyValue('visibility'), el.style.getPropertyPriority('visibility')]];
    el.style.visibility = 'hidden';
    for (const child of el.querySelectorAll('*')) {
      if (child.style?.visibility !== 'visible') continue;
      was.push([child, child.style.getPropertyValue('visibility'), child.style.getPropertyPriority('visibility')]);
    }
    for (const [child] of was.slice(1)) child.style.setProperty('visibility', 'hidden', 'important');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const [child, value, priority] of was) child.style.setProperty('visibility', value, priority);
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }));
  }), selector);
  const shot = await target.screenshot(shotOptions);
  if (sample) return measure(shot, sample.copies);
  // The repeat checks the same PNG hash. Only fitted or lit screenshots
  // have more drawing to do. A native one needs no second trip to the page.
  if (repeat && raw) return {hash: shot.toString('base64')};
  const dataUrl = `data:image/png;base64,${shot.toString('base64')}`;
  const {fitted, ...stats} = await measure(shot);
  return {hash: fitted ?? shot.toString('base64'), ...stats, png: png ? fitted ?? dataUrl : null};
}

/** A blurred frame of a page without a canvas: a screenshot per moment, averaged in the page. */
async function captureBlurredElement(page, frame, times, png) {
  // The screenshot has already been decoded for fitting. Accumulate those
  // pixels in the page instead of sending a batch of PNGs back for a second decode.
  let drawn = false;
  for (let i = 0; i < times.length;) {
    const time = times[i];
    let end = i + 1;
    while (times[end] === time) end++;
    const shot = await capture(page, frame, {sample: {time, copies: end - i}});
    drawn ||= shot.drawn;
    i = end;
  }
  const averaged = await page.evaluate((png) => {
    const {picture, used} = window.__fmExposure.finish();
    delete window.__fmExposure;
    const px = picture.getContext('2d').getImageData(0, 0, picture.width, picture.height).data;
    const words = new Uint32Array(px.buffer);
    let h = 0x811c9dc5, sum = 0, min = 255, max = 0, white = 0;
    for (let i = 0; i < words.length; i++) {
      h = Math.imul(h ^ words[i], 16777619) >>> 0;
      const v = words[i], l = ((v & 255) + ((v >>> 8) & 255) + ((v >>> 16) & 255)) / 3;
      sum += l; if (l < min) min = l; if (l > max) max = l; if (l >= 254) white += 1;
    }
    return {hash: h.toString(16), mean: +(sum / words.length).toFixed(2), min, max, white: +(white / words.length).toFixed(4), drawn: window.__fmHasDetail(px), samples: used, png: png ? picture.toDataURL('image/png') : null};
  }, png);
  return {...averaged, drawn: averaged.drawn && drawn !== false};
}

/**
 * Frames whose share of pure white stands out from the rest (over 2 % of the picture more than the middle frame):
 * a flash or a white card is fine, a NaN blot in a shader looks the same in the numbers. The list says where to look.
 */
export function whiteJumps(frames) {
  if (frames.length < 3) return [];
  const usual = frames.map((f) => f.white).sort((a, b) => a - b)[Math.floor((frames.length - 1) / 2)];
  return frames.filter((f) => f.white > usual + 0.02).map((f) => f.frame);
}

/** `--hit TIME:SOUND:label` arguments of motion-sound/footage.py for an engine's events. */
export function soundHits(events) {
  // Preserve every event in the report. Only footage.py's vocabulary is valid on its command line.
  const supported = new Set(['whoosh', 'landing', 'click', 'release', 'tick', 'impact', 'boom', 'riser', 'shimmer']);
  return events.filter(({sound}) => supported.has(sound)).map(({t, sound, label}) => `--hit "${+t.toFixed(3)}:${sound}${label ? `:${String(label).replace(/["\\\\`$]/g, '')}` : ''}"`).join(' ');
}

/** Spread of a frame below this (0..255 brightness) counts as flat: nothing was drawn. */
export const FLAT_SPREAD = 1;

/** A longer list repeats this many of its frames, evenly spread; a shorter one repeats them all. */
export const REPEAT_LIMIT = 24;

/**
 * Which frames are drawn again, in what order, for the repeat check. A frame drawn twice in a row hides state left
 * over from other frames, so each repeat comes after a different frame than the first time: the list is walked
 * backwards, and its last frame comes at the end. `at` is a place in the list; `via` is a frame to pass through
 * first, for a list that has nothing else to put in between.
 */
export function repeatPlan(list, totalFrames, limit = REPEAT_LIMIT) {
  const last = list.length - 1;
  const picked = list.length <= limit ? list.map((_, i) => i)
    : [...new Set(Array.from({length: limit}, (_, k) => Math.round(k * last / (limit - 1))))];
  const order = [...picked.slice(0, -1).reverse(), picked.at(-1)];
  let drawn = list[last];
  return order.map((at) => {
    const same = list[at] === drawn;
    drawn = list[at];
    const other = drawn === 0 ? Math.floor(totalFrames / 2) : 0;
    return same && other !== drawn ? {at, via: other} : {at};
  });
}

/**
 * Render and check frames. Throws when the page reports an error at any point or when the
 * page's engine differs from its registry entry (id, size, fps). Each frame records whether it
 * repeated byte for byte after another frame was drawn (deterministic; null when it was not checked) and whether it is flat (one colour, usually a failed draw).
 */
export async function renderFrames(id, {frames, out = null, params = {}, gpu = false, root = ENGINES_ROOT, once = false, blur = 0, shutter = 0.5, shutterFps = null, browsers} = {}) {
  if (!Number.isInteger(blur) || blur < 0 || blur > 64) throw new RangeError('blur must be a whole number of samples from 0 (off) to 64.');
  if (!(shutter > 0 && shutter <= 1)) throw new RangeError('shutter must be above 0 and at most 1 (0.5 is a 180 degree shutter).');
  const {entry, size, page, errors, blocked, close} = await openEngine(id, {params, gpu, root, browsers});
  const fail = (where) => { if (errors.length) throw new Error(`Engine page errors ${where}: ${errors.join(' | ')}`); };
  try {
    const info = await page.evaluate(() => { const e = window.__framemotion.engine; return {id: e.id, fps: e.fps, totalFrames: e.totalFrames, width: e.width, height: e.height, duration: e.duration}; });
    if (!Number.isSafeInteger(info.totalFrames) || info.totalFrames < 1) throw new RangeError(`${entry.id}: the page has no usable frames.`);
    const retimed = Object.keys(params).some((key) => entry.params?.[key]?.timing);
    const mine = params.film !== undefined || params.spec !== undefined;   // the user's own film sets its own size and length
    // "duration": "page" takes the length the page reports (a Stickman film timed from its voice lines).
    const expected = {id: entry.id, fps: retimed ? undefined : entry.fps, duration: retimed || mine || entry.duration === 'page' ? undefined : entry.duration,
      width: mine && entry.frame ? undefined : size.width, height: mine && entry.frame ? undefined : size.height};
    for (const [key, value] of Object.entries(expected)) {
      if (value !== undefined && info[key] !== value) throw new Error(`Page engine ${key} ${info[key]} differs from registry ${value}`);
    }
    // From here on the size is the frame the pictures are saved at, also when a fixed layout was fitted into it.
    Object.assign(info, await page.evaluate(() => { const f = window.__fmFit; return f ? {width: f.width, height: f.height} : {}; }));
    // A composer chooses source frames from the page's own clock. This saves a separate
    // build, launch and frame-zero capture, including for sources with a page-defined duration.
    if (typeof frames === 'function') frames = frames({...info});
    if (frames === 'all' && info.totalFrames > 0xffffffff) {
      throw new RangeError(`${entry.id}: ${info.totalFrames} frames cannot fit in one list. Check the duration in seconds or give individual frame numbers.`);
    }
    const list = frames === 'all' ? Array.from({length: info.totalFrames}, (_, i) => i)
      : frames ?? [...new Set([0, Math.floor(info.totalFrames / 2), info.totalFrames - 1])];
    const outside = list.filter((f) => !Number.isInteger(f) || f < 0 || f >= info.totalFrames);
    if (outside.length) throw new Error(`${entry.id} has ${info.totalFrames} frames (0 to ${info.totalFrames - 1}); not a frame: ${outside.join(', ')}`);
    // flat_frames belongs to the original scene clock. Use the same rounding and end clamp as seek.
    const expectedFlats = new Set(entry.flat_frames?.length && retimed
      ? await page.evaluate(({frames, flat}) => {
        const e = window.__framemotion.engine;
        return frames.filter((f) => flat.includes(e.sourceFrame?.(f) ?? f));
      }, {frames: list, flat: entry.flat_frames})
      : entry.flat_frames);
    const report = {engine: info, frames: []};
    // The last moment an engine may draw is its last frame: past it a film may already be blank.
    const moments = (frame) => (blur < 2 ? null : subframeTimes(frame, {fps: info.fps, samples: blur, duration: (info.totalFrames - 1) / info.fps,
      shutter: Math.min(1, shutter * info.fps / (shutterFps ?? info.fps))}));
    // Moments the engine names for the sound, ready to paste after `footage.py contract film.mp4 --out sound.json`.
    const events = await page.evaluate(() => (window.__framemotion.engine.events ?? []).map(({t, sound, label}) => ({t, sound, label})));
    if (events.length) report.sound = {events, hits: soundHits(events)};
    // An engine with its own quality check (the launch films' critique: letter gaps, margins, contrast,
    // the loop) runs it once; its failures go into the report, and the command line stops on them.
    if (entry.critique) {
      const checks = await page.evaluate((name) => window[name]().map(({name, status, detail}) => ({name, status, detail: String(detail ?? '')})), entry.critique);
      fail('in its own check');
      const known = new Set(entry.critique_allowed ?? []);
      report.critique = checks.filter((c) => c.status !== 'PASS').map((c) => (known.has(c.name) ? {...c, allowed: true} : c));
    }
    for (const frame of list) {
      const t0 = Date.now();
      const {hash, png, drawn, wipeCovered, ...stats} = await capture(page, frame, {png: Boolean(out), times: moments(frame)});
      const seconds = (Date.now() - t0) / 1000;
      fail(`at frame ${frame}`);
      report.frames.push({frame, seconds, hash: hashOf(hash), deterministic: null, flat: drawn === undefined ? stats.max - stats.min < FLAT_SPREAD : !drawn,
        ...((entry.id === 'pixel-slash-wipe' && wipeCovered !== undefined ? wipeCovered : expectedFlats.has(frame))
          ? {flatExpected: true} : {}), ...stats});
      if (out) {
        fs.mkdirSync(out, {recursive: true});
        fs.writeFileSync(path.join(out, `${entry.id}-${String(frame).padStart(5, '0')}.png`), Buffer.from(png.split(',')[1], 'base64'));
      }
    }
    // An overlay is empty between its titles; only one that draws in none of the frames asked for has failed.
    if (entry.transparent && report.frames.some((f) => !f.flat)) for (const f of report.frames) if (f.flat) f.flatExpected = true;
    if (!once && list.length) {
      for (const {at, via} of repeatPlan(list, info.totalFrames)) {
        const {frame} = report.frames[at];
        if (via !== undefined) await page.evaluate((f) => window.__framemotion.engine.seekFrame(f), via);
        const again = await capture(page, frame, {times: moments(frame), repeat: true});
        fail(`at frame ${frame} (repeat)`);
        if (again.broken) report.frames[at].broken = Math.max(report.frames[at].broken ?? 0, again.broken);
        report.frames[at].deterministic = hashOf(again.hash) === report.frames[at].hash;
      }
    }
    // A blocked request may change the picture (a missing library, font or image), so it fails
    // the render unless the registry entry lists it as known and harmless (allowed_blocked).
    // The browser reports requests in turn and a little later than the page makes them: one more request, for the
    // page itself, comes back only after those before it, so the last of them is not missed on a busy machine.
    await page.evaluate(() => fetch(location.href, {cache: 'no-store'}).then(() => {}, () => {}));
    fail('after the last frame');
    report.blocked = [...blocked];
    const allowed = new Set(entry.allowed_blocked ?? []);
    const unexpected = report.blocked.filter((url) => !allowed.has(url));
    if (unexpected.length) {
      throw new Error(`${entry.id} asked for files outside the engines folder (blocked, the picture may be wrong): ` +
        `${unexpected.join(', ')}. Bundle them, or list a harmless one in the entry's allowed_blocked.`);
    }
    return report;
  } finally {
    await close();
  }
}

// The command and the composer must agree about a failed source, even inside a layer.
export function renderFailure(report, {allowFlat = false, allowCritique = false} = {}) {
  const bad = report.frames.filter((f) => f.deterministic === false);
  const broken = report.frames.filter((f) => f.broken);
  const flat = report.frames.filter((f) => f.flat && !f.flatExpected);
  const failed = (report.critique ?? []).filter((c) => c.status === 'FAIL' && !c.allowed);
  const at = (list) => list.map((f) => f.frame).join(', ');
  if (bad.length) return {code: 3, frames: bad, message: `Different pixels on repeat at frame(s) ${at(bad)}.`};
  if (broken.length) return {code: 6, frames: broken, message: `Broken numbers (NaN or infinity) in ${broken.map((f) => `frame ${f.frame}: ${f.broken} pixels`).join(', ')}. Check division by zero and negative square roots.`};
  if (failed.length && !allowCritique) return {code: 5, frames: [], message: `The engine's own check failed:\n${failed.map((c) => `  ${c.name}: ${c.detail}`).join('\n')}\nFix the film, or pass --allow-critique for a draft.`};
  if (flat.length && !allowFlat) return {code: 4, frames: flat, message: `A frame is flat (one colour) at ${at(flat)}. Pass --allow-flat when that is intended, such as a fade from black.`};
  return null;
}

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].replace(/^--/, '');
    const flags = {gpu: 'gpu', 'allow-flat': 'allowFlat', once: 'once', 'allow-critique': 'allowCritique'};
    if (key in flags) { o[flags[key]] = true; continue; }
    const value = argv[++i];
    if (key === 'frames') o.frames = value === 'all' ? 'all' : value.split(',').map(Number);
    else if (key === 'params') o.params = JSON.parse(value);
    else if (key === 'blur' || key === 'shutter') o[key] = Number(value);
    else o[key] = value;
  }
  return o;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = parseArgs(process.argv.slice(2));
  if (!o.engine) { console.error('Usage: node kit/render-engine.mjs --engine <id> [--frames 0,30] [--out DIR] [--params JSON] [--gpu] [--allow-flat] [--allow-critique] [--blur 8] [--once]'); process.exit(2); }
  if (!o.gpu) {
    const entry = JSON.parse(fs.readFileSync(path.join(ENGINES_ROOT, 'engines.json'), 'utf8')).engines.find((e) => e.id === o.engine);
    if (entry?.gpu_recommended) console.error(`${o.engine} is heavy in software rendering (from about 30 s to minutes a frame); pass --gpu on a machine with a graphics card.`);
  }
  // A wrong setting (an unknown style, way or value) is a short message, not a stack trace.
  const report = await renderFrames(o.engine, o).catch((e) => {
    if (e instanceof RangeError) { console.error(e.message); process.exit(2); }
    throw e;
  });
  console.log(JSON.stringify(report, null, 2));
  const jumps = whiteJumps(report.frames);
  if (jumps.length) console.error(`Much more pure white than in the other frames: ${jumps.join(', ')}. Look at them: a flash or a white card is fine, a white blot is a mistake.`);
  const failure = renderFailure(report, o);
  if (failure) { console.error(failure.message); process.exit(failure.code); }
}
