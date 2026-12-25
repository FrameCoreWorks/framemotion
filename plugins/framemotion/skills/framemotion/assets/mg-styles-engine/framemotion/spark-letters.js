// FrameMotion's letters for the hand-inked film (upstream 05-cel-boil). The author's film ends with two Chinese
// characters written stroke by stroke by sparks; this is a full alphabet of the same kind, so the sparks can write
// your word. Every letter is a list of strokes in writing order: [x, y] or [x, y, 1] for a sharp corner, y from 0
// (cap height) to 1 (baseline). Pure data and arithmetic: no canvas, no clock, no random.
const o = (x, y, rx, ry, a0, a1, n = 8) => Array.from({length: n + 1}, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; });

export const LETTERS = {
  A: {w: .7, s: [[[.35, 0], [0, 1]], [[.35, 0], [.7, 1]], [[.13, .66], [.57, .64]]]},
  B: {w: .6, s: [[[0, 0], [0, 1]], [[0, 0, 1], [.3, .01], [.5, .1], [.52, .26], [.4, .42], [.18, .47], [0, .47, 1]], [[0, .47, 1], [.34, .49], [.58, .61], [.61, .8], [.48, .95], [.26, 1], [0, 1, 1]]]},
  C: {w: .66, s: [o(.36, .5, .36, .5, -48, -312, 12)]},
  D: {w: .64, s: [[[0, 0], [0, 1]], [[0, 0, 1], [.32, .02], [.57, .22], [.63, .5], [.57, .79], [.32, .98], [0, 1, 1]]]},
  E: {w: .54, s: [[[0, 0], [0, 1]], [[0, 0], [.54, 0]], [[0, .49], [.44, .48]], [[0, 1], [.55, 1]]]},
  F: {w: .54, s: [[[0, 0], [0, 1]], [[0, 0], [.54, 0]], [[0, .49], [.43, .48]]]},
  G: {w: .7, s: [[...o(.36, .5, .36, .5, -48, -340, 12), [.7, .56, 1], [.42, .56]]]},
  H: {w: .62, s: [[[0, 0], [0, 1]], [[.62, 0], [.62, 1]], [[0, .5], [.62, .48]]]},
  I: {w: .04, s: [[[.02, 0], [.02, 1]]]},
  J: {w: .46, s: [[[.44, 0], [.44, .66], [.36, .93], [.16, 1], [0, .84]]]},
  K: {w: .6, s: [[[0, 0], [0, 1]], [[.56, 0], [.03, .56]], [[.2, .42], [.6, 1]]]},
  L: {w: .5, s: [[[0, 0], [0, 1, 1], [.5, 1]]]},
  M: {w: .82, s: [[[.02, 1], [.04, 0]], [[.04, 0], [.41, .66, 1], [.78, 0]], [[.78, 0], [.81, 1]]]},
  N: {w: .64, s: [[[0, 1], [0, 0]], [[0, 0], [.64, 1]], [[.64, 1], [.64, 0]]]},
  O: {w: .74, s: [o(.37, .5, .37, .5, -100, -462, 14)]},
  P: {w: .58, s: [[[0, 0], [0, 1]], [[0, 0, 1], [.32, .01], [.54, .12], [.58, .29], [.5, .47], [.28, .56], [0, .56, 1]]]},
  Q: {w: .76, s: [o(.37, .5, .37, .5, -100, -462, 14), [[.45, .7], [.76, 1.05]]]},
  R: {w: .6, s: [[[0, 0], [0, 1]], [[0, 0, 1], [.33, .01], [.54, .11], [.58, .27], [.48, .44], [.28, .52], [0, .52, 1]], [[.24, .54], [.61, 1]]]},
  S: {w: .56, s: [[[.53, .13], [.4, .02], [.22, 0], [.05, .1], [.03, .28], [.16, .43], [.4, .55], [.54, .72], [.5, .9], [.32, 1], [.13, .98], [0, .85]]]},
  T: {w: .64, s: [[[0, 0], [.64, 0]], [[.32, 0], [.32, 1]]]},
  U: {w: .62, s: [[[0, 0], [0, .62], [.09, .9], [.31, 1], [.53, .9], [.62, .62], [.62, 0]]]},
  V: {w: .68, s: [[[0, 0], [.34, 1]], [[.68, 0], [.34, 1]]]},
  W: {w: .96, s: [[[0, 0], [.22, 1, 1], [.48, .28]], [[.48, .28], [.74, 1, 1], [.96, 0]]]},
  X: {w: .64, s: [[[.02, 0], [.63, 1]], [[.62, 0], [0, 1]]]},
  Y: {w: .66, s: [[[0, 0], [.33, .5]], [[.66, 0], [.33, .5]], [[.33, .5], [.33, 1]]]},
  Z: {w: .6, s: [[[.02, 0], [.6, 0, 1], [0, 1, 1], [.61, 1]]]},
  0: {w: .62, s: [o(.31, .5, .31, .5, -100, -462, 14)]},
  1: {w: .26, s: [[[0, .2], [.22, 0, 1], [.22, 1]]]},
  2: {w: .58, s: [[[.02, .24], [.1, .06], [.3, 0], [.5, .08], [.55, .28], [.42, .5], [0, 1, 1], [.58, 1]]]},
  3: {w: .56, s: [[[.02, .12], [.2, 0], [.42, .04], [.51, .22], [.4, .42], [.2, .47, 1], [.44, .54], [.56, .74], [.45, .94], [.22, 1], [0, .88]]]},
  4: {w: .64, s: [[[.42, 0], [0, .68, 1], [.64, .68]], [[.46, .3], [.46, 1]]]},
  5: {w: .57, s: [[[.52, 0], [.07, 0, 1], [.03, .44, 1], [.28, .38], [.5, .5], [.57, .7], [.45, .93], [.22, 1], [0, .89]]]},
  6: {w: .58, s: [[[.47, .02], [.2, .22], [.02, .56], [.06, .86], [.29, 1], [.52, .88], [.57, .68], [.45, .49], [.26, .46], [.05, .6]]]},
  7: {w: .56, s: [[[0, 0], [.56, 0, 1], [.2, 1]]]},
  8: {w: .58, s: [[[.29, .46], [.09, .34], [.08, .12], [.29, 0], [.5, .12], [.49, .34], [.29, .46], [.04, .6], [.03, .86], [.29, 1], [.55, .86], [.54, .6], [.29, .46]]]},
  9: {w: .58, s: [[[.11, .98], [.38, .78], [.56, .44], [.52, .14], [.29, 0], [.06, .12], [.01, .32], [.13, .51], [.32, .54], [.53, .4]]]},
  '!': {w: .04, s: [[[.02, 0], [.02, .64]], [[.02, .95], [.02, .99]]]},
  '?': {w: .5, s: [[[0, .18], [.14, .02], [.36, .02], [.5, .2], [.42, .4], [.24, .54], [.24, .67]], [[.24, .95], [.24, .99]]]},
  '.': {w: .04, s: [[[.02, .95], [.02, .99]]]},
  '-': {w: .36, s: [[[0, .54], [.36, .53]]]},
  '&': {w: .72, s: [[[.72, 1], [.18, .36], [.14, .13], [.3, 0], [.46, .12], [.4, .32], [.1, .58], [.02, .8], [.16, .98], [.38, .97], [.66, .56]]]},
  "'": {w: .04, s: [[[.03, 0], [.01, .18]]]},
};
// Polish letters: the base letter and its mark. Capital marks sit over the cap height, tails under the baseline.
const acute = (x) => [[x + .1, -.3], [x - .04, -.17]], tail = (x) => [[x, 1], [x - .1, 1.13], [x - .02, 1.24], [x + .1, 1.2]];
for (const [k, base, mark] of [['Ą', 'A', tail(.68)], ['Ć', 'C', acute(.38)], ['Ę', 'E', tail(.48)], ['Ł', 'L', [[-.14, .6], [.27, .36]]], ['Ń', 'N', acute(.32)],
  ['Ó', 'O', acute(.37)], ['Ś', 'S', acute(.28)], ['Ź', 'Z', acute(.31)], ['Ż', 'Z', [[.3, -.22], [.31, -.2]]]]) LETTERS[k] = {w: LETTERS[base].w, s: [...LETTERS[base].s, mark]};

/** The text in capitals; a letter the film cannot write stops the film with a clear message. */
export function writable(text) {
  const up = text.toUpperCase(), bad = [...new Set([...up])].filter((ch) => ch !== ' ' && !LETTERS[ch]);
  if (bad.length) throw new RangeError(`the sparks cannot write ${bad.join(' ')} (they know A-Z, 0-9, Polish letters and ! ? . - & ')`);
  return up;
}

/** The size of a line of small letters: 74 px, or less when the line is long. */
export const lineSize = (text) => Math.min(74, 700 / [...writable(text)].reduce((a, ch) => a + (ch === ' ' ? .55 : LETTERS[ch].w + .37), 0));

/**
 * The strokes of one word or line, in the film's own format, and where each letter stands.
 * The word is as large as the badge allows; the sparks write it between `from` and `to` seconds.
 */
export function wordStrokes(text, {width = 850, height = 288, cx = 960, cy = 428, gap = .27, from = 7.21, to = 8.3} = {}) {
  if (!text.trim()) throw new RangeError("the sparks need a visible word");
  const word = [...writable(text)], strokes = [], places = [];
  let x = 0;
  for (const ch of word) { if (ch === ' ') { x += .42; continue; } const L = LETTERS[ch]; places.push({ch, L, x}); x += L.w + gap; }
  const total = x - gap, S = Math.min(height, width / (total + .2));
  places.forEach((p, ci) => p.L.s.forEach((P, si) => strokes.push({k: 'h', ci, si, first: si === 0, P: P.map(([a, b, c]) => [a - p.L.w / 2 + .5, b, c])})));
  const step = (to - from) / strokes.length, dur = Math.max(.1, Math.min(.24, step * 1.7));
  strokes.forEach((s, i) => { s.t0 = from + i * step; s.dur = dur; });
  return {S, strokes, places: places.map((p, i) => ({x: cx + (p.x + p.L.w / 2 - total / 2) * S, y: cy + (i % 2 ? 7 : -7), r: [-.045, .03, -.02, .04, -.035][i % 5], S}))};
}
