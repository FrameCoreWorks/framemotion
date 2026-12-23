// FrameMotion's cue sheet for the Sakuga VFX core: turns a film (cues and moves, placed in seconds or on beats,
// sized in stage pixels or in parts of the frame) into the flat list of core calls the player fires.
// Original FrameCore Works code (Apache-2.0). Node and browser.
//
// A film: {"seconds": 6, "bpm": 120, "first_beat": 0.5, "beats": [...], "cues": [...]}
// A cue:  {"t": 1.2 | "beat": 4, "offset": 0.05, "fx": "burst", "args": ["50%w", "40%h"], "opts": {"r": "20%m"}}
// A move: {"t": 1.2 | "beat": 4, "move": "impact", "at": ["50%w", "50%h"], "to": [...], "word": "don", "scale": 1.2}
// Lengths: a number is stage pixels (the stage is width / zoom by height / zoom); "N%w", "N%h" and "N%m" are N %
// of the stage's width, height or shorter side, so one film fits 1:1, 9:16 and 16:9.

/** The ready-made moves: each is a few core effects in a tested order, sized for a 432-pixel stage. */
export const MOVES = {
  impact: 'a hit: flash, impact star, rays, chips and a smoke plume, the sound word on the hit (default ドン)',
  slash: 'a sword cut: a Z slash, a seam slash and an ink burst (default シャキン)',
  bolt: 'lightning from at to to, a flash where it lands (default バチ)',
  entrance: 'a title or object arrives at at: focus lines, a wind spear, an afterimage dash and a glint (no word by default)',
  flash: 'a sparkle: a star nova and two glints (default キラーン, dotted)',
  slam: 'a ground slam at at: a smoke wall, rays and chips (default ズドン)',
  dash: 'a dash from at to to along one line: afterimages, a wind spear and brake dust (default シュン)',
  aura: 'a power-up: an aura swirl with glints (no word by default)',
};

const WORDS = {impact: 'don', slash: 'shakin', bolt: 'bachi', flash: 'kiraan', slam: 'zudon', dash: 'shun'};

export function length(value, stage) {
  if (typeof value === 'number') return value;
  const m = typeof value === 'string' && value.match(/^(-?\d+(?:\.\d+)?)%([whm])$/);
  if (!m) return value;
  const base = m[2] === 'w' ? stage.w : m[2] === 'h' ? stage.h : Math.min(stage.w, stage.h);
  return +(Number(m[1]) / 100 * base).toFixed(3);
}

function beatTime(film, beat) {
  if (Array.isArray(film.beats) && film.beats.length) {
    const i = Math.floor(beat), f = beat - i, b = film.beats;
    if (i < 0 || i >= b.length) throw new RangeError(`beat ${beat} is outside the film's ${b.length} beats`);
    return i + 1 < b.length ? b[i] + f * (b[i + 1] - b[i]) : b[i];
  }
  if (Number(film.bpm) > 0) return (Number(film.first_beat) || 0) + beat * 60 / Number(film.bpm);
  throw new RangeError('a cue on a beat needs the film\'s "beats" list or "bpm" (and "first_beat")');
}

function timeOf(film, cue, where) {
  const base = cue.beat !== undefined ? beatTime(film, Number(cue.beat)) : Number(cue.t);
  const t = base + (Number(cue.offset) || 0);
  if (!(t >= 0)) throw new RangeError(`${where} needs "t" (seconds) or "beat"`);
  return t;
}

function point(value, stage, where) {
  if (!Array.isArray(value) || value.length !== 2) throw new RangeError(`${where} needs a point [x, y]`);
  return value.map((v) => { const n = length(v, stage); if (typeof n !== 'number' || !Number.isFinite(n)) throw new RangeError(`${where}: ${JSON.stringify(v)} is not a length`); return n; });
}

function expand(move, t, stage, where) {
  const k = (Number(move.scale) || 1) * Math.min(stage.w, stage.h) / 432;
  const [x, y] = point(move.at, stage, where);
  const word = move.word === undefined ? WORDS[move.move] : move.word;
  // a sound word stays whole inside the frame, however low or wide the frame is for the move
  const inside = (v, half, side) => (2 * half > side ? side / 2 : Math.min(side - half, Math.max(half, v)));
  const sfx = (dt, wx, wy, size, style) => (word ? [{t: t + dt, fx: 'sfx', args: [word, +inside(wx, 0.56 * size * k, stage.w).toFixed(3), +inside(wy, 0.34 * size * k + 8, stage.h).toFixed(3)], opts: {size: size * k, life: 0.95, ...(style ? {style} : {})}}] : []);
  const at = (dt, fx, args, opts = {}) => ({t: t + dt, fx, args, opts});
  switch (move.move) {
    case 'impact': return [
      at(0, 'impactFlash', [x, y], {r: 120 * k, life: 0.4}),
      at(0, 'burst', [x, y], {r: 92 * k, spikes: 14, life: 0.46}),
      at(0.05, 'impactRays', [x, y], {innerR: 80 * k, outerR: 260 * k, life: 0.5}),
      at(0.1, 'shards', [x, y], {n: 10, speed: 260 * k, size: 8 * k, life: 0.9}),
      at(0.15, 'smokePlume', [x, y + 16 * k], {startR: 80 * k, len: 200 * k, headR: 50 * k, life: 1}),
      ...sfx(0.05, x + 50 * k, y - 104 * k, 150),
    ];
    case 'slash': return [
      at(0, 'zSlash', [x, y, 300 * k, 84 * k], {life: 0.4}),
      at(0.04, 'seamSlash', [x, y, 260 * k], {life: 0.2}),
      at(0.08, 'inkBurst', [x, y], {r: 150 * k, spikes: 18, life: 0.5}),
      ...sfx(0.1, x, y - 112 * k, 150),
    ];
    case 'bolt': {
      const [x2, y2] = point(move.to, stage, where);
      return [
        at(0, 'kutsunaBolt', [x, y, x2, y2], {width: 12 * k, jag: 30 * k, branches: 3, life: 0.6}),
        at(0.05, 'impactFlash', [x2, y2], {r: 90 * k, life: 0.34}),
        ...sfx(0.1, (x + x2) / 2 - 60 * k, (y + y2) / 2, 120, 'hollow'),
      ];
    }
    case 'entrance': return [
      // the lines come from outside the frame, whatever its shape: as far as its farthest corner
      at(0, 'focusLines', [x, y], {rx: 160 * k, ry: 110 * k, outer: Math.max(440 * k, 1.05 * Math.hypot(Math.max(x, stage.w - x), Math.max(y, stage.h - y))), n: 56, life: 0.6}),
      at(0, 'windSpear', [x - 170 * k, y], {dir: 1, len: 170 * k, thick: 9 * k, life: 0.36}),
      at(0.05, 'afterimageDash', [x - 180 * k, x + 20 * k, y + 40 * k], {w: 70 * k, h: 36 * k, r: 18 * k, life: 0.42}),
      at(0.28, 'kira', [x + 120 * k, y - 50 * k], {r: 14 * k, life: 0.6}),
      ...sfx(0.1, x + 100 * k, y - 100 * k, 110, 'hollow'),
    ];
    case 'flash': return [
      at(0, 'starNova', [x, y], {r: 130 * k, life: 0.55}),
      at(0.08, 'kira', [x - 90 * k, y - 60 * k], {r: 12 * k, life: 0.6}),
      at(0.16, 'kira', [x + 100 * k, y + 50 * k], {r: 10 * k, life: 0.6}),
      ...sfx(0.05, x, y + 104 * k, 130, 'dotted'),
    ];
    case 'slam': return [
      at(0, 'groundSlamSmoke', [x, y], {halfW: 200 * k, height: 150 * k, life: 0.9}),
      at(0, 'impactRays', [x, y - 20 * k], {innerR: 70 * k, outerR: 230 * k, life: 0.44}),
      at(0.06, 'shards', [x, y - 10 * k], {n: 9, speed: 240 * k, size: 7 * k, life: 0.85}),
      ...sfx(0.05, x, y - 200 * k, 170),
    ];
    case 'dash': {
      const [x2] = point(move.to ?? [x + 240 * k, y], stage, where);
      return [
        at(0, 'afterimageDash', [x, x2, y], {w: 70 * k, h: 36 * k, r: 18 * k, life: 0.42}),
        at(0, 'windSpear', [x, y - 30 * k], {dir: x2 >= x ? 1 : -1, len: Math.abs(x2 - x) * 0.7, thick: 8 * k, life: 0.32}),
        at(0.3, 'brakeDust', [x2, y + 20 * k], {dir: x2 >= x ? 1 : -1, scale: k, life: 0.52}),
        ...sfx(0.08, (x + x2) / 2, y - 90 * k, 110, 'hollow'),
      ];
    }
    case 'aura': return [
      at(0, 'auraSwirl', [x, y, 92 * k], {life: 0.72}),
      at(0.2, 'kira', [x - 70 * k, y - 90 * k], {r: 12 * k, life: 0.6}),
      at(0.35, 'kira', [x + 80 * k, y - 40 * k], {r: 10 * k, life: 0.6}),
    ];
    default: throw new RangeError(`${where}: unknown move "${move.move}" (known: ${Object.keys(MOVES).join(', ')})`);
  }
}

/** The film's hits, for the manga ground: which effect sets the page, when and where. Effects within 0.25 s are one hit. */
const HIT = {focusLines: 'focus', impactFlash: 'impact', burst: 'impact', zSlash: 'slash', seamSlash: 'slash', kutsunaBolt: 'bolt', groundSlamSmoke: 'slam', starNova: 'flash', afterimageDash: 'dash', auraSwirl: 'aura'};
export function hitsOf(cues, stage) {
  const hits = [];
  for (const c of cues) {
    const kind = HIT[c.fx];
    if (!kind || (hits.length && c.t - hits.at(-1).t < 0.25)) continue;
    const a = c.args.map(Number);
    const at = c.fx === 'kutsunaBolt' ? [a[2], a[3]] : c.fx === 'afterimageDash' ? [(a[0] + a[1]) / 2, a[2]] : [a[0], a[1]];
    hits.push({t: c.t, kind, x: Number.isFinite(at[0]) ? at[0] : stage.w / 2, y: Number.isFinite(at[1]) ? at[1] : stage.h / 2});
  }
  return hits.length ? hits : [{t: 0, kind: 'focus', x: stage.w / 2, y: stage.h / 2}];
}

/** The flat, time-sorted list of core calls for a film on a stage of {w, h} stage pixels. */
export function resolveFilm(film, stage) {
  if (!film || !Array.isArray(film.cues) || !film.cues.length) throw new RangeError('a film needs "cues"');
  const seconds = Number(film.seconds);
  if (!(seconds > 0 && seconds <= 120)) throw new RangeError('a film needs "seconds" from 0 to 120');
  const out = [];
  film.cues.forEach((cue, i) => {
    const where = `cue ${i}`;
    const t = timeOf(film, cue, where);
    if (cue.move !== undefined) out.push(...expand(cue, t, stage, where));
    else {
      if (typeof cue.fx !== 'string' || !/^[a-zA-Z]+$/.test(cue.fx)) throw new RangeError(`${where} needs "fx" (an effect name) or "move"`);
      if (cue.args !== undefined && !Array.isArray(cue.args)) throw new RangeError(`${where}: "args" is a list`);
      const opts = Object.fromEntries(Object.entries(cue.opts ?? {}).map(([key, v]) => [key, length(v, stage)]));
      out.push({t, fx: cue.fx, args: (cue.args ?? []).map((v) => length(v, stage)), opts});
    }
  });
  for (const c of out) if (c.t > seconds) throw new RangeError(`an effect at ${c.t.toFixed(2)} s starts after the film's end (${seconds} s)`);
  return {seconds, cues: out.map((c, i) => ({...c, i})).sort((a, b) => a.t - b.t || a.i - b.i)};
}
