// FrameMotion's film reader for the Bot Avatar engine: a film of cues (what the bot does, how it feels, where it
// looks, where it stands) checked and put in time order, the avatar looked up, and the voice turned into an
// envelope that the player's talking state follows. Original FrameCore Works code (Apache-2.0); runs in Node.
// The renderer itself is the open-bot-avatar package (MIT, Dominik Scholz), used unchanged from node_modules.
import fs from 'node:fs';
import path from 'node:path';

export const STATES = ['idle', 'thinking', 'working', 'waiting', 'blocked', 'done', 'talking', 'listening', 'nodding'];
export const MOODS = ['neutral', 'happy'];
const HEX = /^#[0-9a-fA-F]{6}$/;
const KEYS = new Set(['at', 'beat', 'state', 'mood', 'look', 'turn', 'place', 'color', 'eye_color', 'ease', 'say', 'note']);
/** Envelope samples per second: finer than any frame rate a film uses, so every frame reads its own value. */
export const ENVELOPE_RATE = 120;

const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/**
 * Check a film and put its cues in time order. Times are seconds (`at`) or beats (`beat`, with the film's `bpm`
 * and `first_beat`). Throws a message that names the cue at fault.
 */
export function resolveFilm(film) {
  if (!film || typeof film !== 'object' || Array.isArray(film)) throw new Error('a film is a JSON object');
  if (!Array.isArray(film.cues) || !film.cues.length) throw new Error('a film needs "cues", a list of at least one cue');
  if (film.cues.length > 2000) throw new Error('a film holds at most 2000 cues');
  const bpm = film.bpm, firstBeat = film.first_beat ?? 0;
  if (bpm !== undefined && !num(bpm, 20, 400)) throw new Error('bpm is a number from 20 to 400');
  if (!num(firstBeat, 0, 3600)) throw new Error('first_beat is seconds from 0 to 3600');
  const cues = film.cues.map((c, i) => {
    const where = `cue ${i + 1}`;
    if (!c || typeof c !== 'object' || Array.isArray(c)) throw new Error(`${where} is not an object`);
    for (const k of Object.keys(c)) if (!KEYS.has(k)) throw new Error(`${where}: unknown key "${k}" (known: ${[...KEYS].join(', ')})`);
    let t;
    if (c.beat !== undefined) {
      if (bpm === undefined) throw new Error(`${where}: "beat" needs the film's "bpm"`);
      if (!num(c.beat, 0, 100000)) throw new Error(`${where}: beat is a number of beats from 0`);
      t = firstBeat + c.beat * 60 / bpm;
    } else {
      if (!num(c.at, 0, 3600)) throw new Error(`${where}: "at" is seconds from 0 to 3600 (or give "beat")`);
      t = c.at;
    }
    if (c.state !== undefined && !STATES.includes(c.state)) throw new Error(`${where}: state is one of ${STATES.join(', ')}`);
    if (c.mood !== undefined && !MOODS.includes(c.mood)) throw new Error(`${where}: mood is neutral or happy`);
    if (c.look !== undefined && c.look !== null && !(Array.isArray(c.look) && c.look.length === 2 && c.look.every((v) => num(v, -1, 1)))) {
      throw new Error(`${where}: look is [x, y], each from -1 to 1 (x right, y down), or null to let the eyes wander again`);
    }
    if (c.turn !== undefined && !(c.turn && num(c.turn.yaw ?? 0, -90, 90) && num(c.turn.pitch ?? 0, -60, 60))) {
      throw new Error(`${where}: turn is {"yaw": degrees -90..90, "pitch": degrees -60..60}`);
    }
    if (c.place !== undefined && !(c.place && num(c.place.x ?? 0.5, -1, 2) && num(c.place.y ?? 0.5, -1, 2) && num(c.place.size ?? 0.6, 0.02, 4))) {
      throw new Error(`${where}: place is {"x", "y"} as parts of the frame (0..1, centre of the bot) and "size" as a part of the shorter side`);
    }
    for (const k of ['color', 'eye_color']) if (c[k] !== undefined && !HEX.test(c[k])) throw new Error(`${where}: ${k} is a #rrggbb colour`);
    if (c.ease !== undefined && !num(c.ease, 0, 30)) throw new Error(`${where}: ease is seconds from 0 to 30`);
    if (c.say !== undefined && !(typeof c.say === 'string' && c.say.length <= 2000)) throw new Error(`${where}: say is a text of at most 2000 characters`);
    if (c.say !== undefined && c.state !== 'talking') throw new Error(`${where}: "say" belongs on a talking cue`);
    return {...c, t: +t.toFixed(6), i};
  }).sort((a, b) => a.t - b.t || a.i - b.i);
  const last = cues[cues.length - 1].t;
  const seconds = film.seconds ?? Math.ceil((last + 2) * 10) / 10;
  if (!num(seconds, 0.1, 3600)) throw new Error('seconds is the film length, 0.1 to 3600');
  return {cues, seconds};
}

/**
 * The avatar: a built-in example of open-bot-avatar (controller, barbell, mug, lightbulb, chat, sprout,
 * watering-can), a gallery name (gallery.json beside this folder), a JSON file, or a definition object.
 */
export function readAvatar(value, {engineDir, enginesRoot, lib}) {
  let def = null;
  if (value && typeof value === 'object') def = value;
  else if (typeof value === 'string' && /^[a-z0-9-]+$/.test(value)) {
    def = lib.getExample(value) ?? null;
    if (!def) {
      const gallery = JSON.parse(fs.readFileSync(path.join(engineDir, 'gallery.json'), 'utf8'));
      def = gallery.avatars.find((a) => a.id === value) ?? null;
    }
    if (!def) {
      const known = [...lib.examples.map((a) => a.id), ...JSON.parse(fs.readFileSync(path.join(engineDir, 'gallery.json'), 'utf8')).avatars.map((a) => a.id)];
      throw new Error(`no avatar "${value}" (built in: ${known.join(', ')}; or a path to a definition JSON)`);
    }
  } else if (typeof value === 'string') {
    const file = path.resolve(enginesRoot, value);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`no avatar file "${value}"`);
    if (fs.statSync(file).size > 256 * 1024) throw new Error(`"${value}" is over 256 KB; a definition is one path and the eyes`);
    try { def = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(`"${value}" is not JSON`); }
  } else throw new Error('avatar is a name, a path to a definition JSON or a definition object');
  const result = lib.validateAvatar(def);
  if (!result.ok) throw new Error(`the avatar is not a valid definition: ${result.errors.join('; ')}`);
  return result.value;
}

/** Loudness of a WAV file (PCM 8/16/24/32-bit or 32-bit float, any channels) as 0..1 at ENVELOPE_RATE per second. */
export function wavEnvelope(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') throw new Error('the voice is not a WAV file');
  let p = 12, fmt = null, data = null;
  while (p + 8 <= buffer.length) {
    const id = buffer.toString('ascii', p, p + 4), size = buffer.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = {format: buffer.readUInt16LE(p + 8), channels: buffer.readUInt16LE(p + 10), rate: buffer.readUInt32LE(p + 12), bits: buffer.readUInt16LE(p + 22)};
    if (id === 'data') data = {start: p + 8, size: Math.min(size, buffer.length - p - 8)};
    p += 8 + size + (size & 1);
  }
  if (!fmt || !data) throw new Error('the WAV file has no fmt or data chunk');
  const format = fmt.format === 0xfffe ? (fmt.bits === 32 ? 3 : 1) : fmt.format;   // WAVE_FORMAT_EXTENSIBLE: PCM or float by size
  const width = fmt.bits / 8;
  if (!((format === 1 && [1, 2, 3, 4].includes(width)) || (format === 3 && width === 4))) throw new Error(`the WAV is ${fmt.bits}-bit format ${fmt.format}; use PCM or 32-bit float`);
  const read = format === 3 ? (o) => buffer.readFloatLE(o)
    : width === 1 ? (o) => (buffer[o] - 128) / 128
    : width === 2 ? (o) => buffer.readInt16LE(o) / 32768
    : width === 3 ? (o) => buffer.readIntLE(o, 3) / 8388608
    : (o) => buffer.readInt32LE(o) / 2147483648;
  const frame = width * fmt.channels, count = Math.floor(data.size / frame);
  const hop = fmt.rate / ENVELOPE_RATE, window = Math.max(1, Math.round(fmt.rate * 0.03));   // 30 ms RMS
  const out = [];
  for (let k = 0; k * hop < count; k++) {
    const mid = Math.round(k * hop), a = Math.max(0, mid - (window >> 1)), b = Math.min(count, a + window);
    let sum = 0;
    for (let s = a; s < b; s++) {
      let v = 0;
      for (let ch = 0; ch < fmt.channels; ch++) v += read(data.start + s * frame + ch * width);
      v /= fmt.channels; sum += v * v;
    }
    out.push(Math.sqrt(sum / Math.max(1, b - a)));
  }
  return normalise(out);
}

/** Scale to 0..1 by the 95th percentile and drop the noise floor, so a quiet take still opens the mouth. */
function normalise(values) {
  const sorted = values.filter((v) => v > 0).sort((a, b) => a - b);
  const top = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] || sorted[sorted.length - 1] : 1;
  const floor = top * 0.08;
  return values.map((v) => +Math.min(1, Math.max(0, (v - floor) / Math.max(1e-9, top - floor))).toFixed(3));
}

/** Rough syllables of a word in any Latin-script language: groups of vowels, at least one. */
const syllables = (word) => Math.max(1, (word.toLowerCase().match(/[aeiouyąęóàáâäãåæèéêëìíîïòôöõøùúûüÿ]+/g) || []).length);

/**
 * An estimated envelope for talking cues that carry their words (`say`) when there is no recorded voice: one
 * pulse per syllable (a quick rise and a slower fall), a short pause after a comma and a longer one after a full
 * stop, spread over the cue until the next state cue. Pulse shape after the listening ripple of Open Bot Kit
 * (MIT, Fred Bergwitz), written anew. Estimated, never measured: say so when it is delivered.
 */
export function estimateEnvelope(cues, seconds) {
  const n = Math.ceil(seconds * ENVELOPE_RATE) + 1;
  const out = new Float64Array(n);
  const stateCues = cues.filter((c) => c.state !== undefined);
  for (const c of cues) {
    if (c.state !== 'talking' || !c.say) continue;
    const next = stateCues.find((s) => s.t > c.t);
    const end = Math.min(seconds, next ? next.t : seconds);
    const units = [];
    for (const token of c.say.split(/\s+/).filter(Boolean)) {
      for (let s = 0; s < syllables(token); s++) units.push({pulse: true});
      units.push({gap: /[.!?…]$/.test(token) ? 3 : /[,;:]$/.test(token) ? 1.5 : 0.4});
    }
    const total = units.reduce((sum, u) => sum + (u.pulse ? 1 : u.gap), 0);
    const step = Math.min(0.26, (end - c.t) / Math.max(1, total));
    let at = c.t;
    for (const u of units) {
      if (!u.pulse) { at += u.gap * step; continue; }
      for (let k = Math.floor(at * ENVELOPE_RATE); k < n && k / ENVELOPE_RATE < Math.min(end, at + step * 3); k++) {
        const x = k / ENVELOPE_RATE - at;
        const v = x < 0.04 ? x / 0.04 : Math.exp(-(x - 0.04) / 0.11);
        out[k] = Math.max(out[k], v);
      }
      at += step;
    }
  }
  return Array.from(out, (v) => +v.toFixed(3));
}

/** A voice for the talking state: a WAV file (measured) or a JSON envelope {rate, values} written earlier. */
export function readVoice(value, enginesRoot) {
  const file = path.resolve(enginesRoot, value);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`no voice file "${value}"`);
  if (fs.statSync(file).size > 512 * 1024 * 1024) throw new Error(`"${value}" is over 512 MB`);
  const buffer = fs.readFileSync(file);
  if (path.extname(file).toLowerCase() === '.json') {
    const env = JSON.parse(buffer.toString('utf8'));
    if (!Number.isFinite(env?.rate) || !(env.rate > 0) || !Array.isArray(env.values) || !env.values.length) throw new Error(`"${value}" is not an envelope {rate, values}`);
    return {rate: env.rate, values: env.values.map((v, i) => {
      if (!Number.isFinite(v)) throw new Error(`"${value}": envelope sample ${i} must be a number`);
      return Math.min(1, Math.max(0, v));
    }), source: 'envelope file'};
  }
  return {rate: ENVELOPE_RATE, values: wavEnvelope(buffer), source: 'measured from ' + path.basename(file)};
}
