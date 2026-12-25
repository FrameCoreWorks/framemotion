// Lyric-sync engine: word-timed lyrics and the beat grid, read at any song time.
//
// Adapted from mexicat/pdoom-video at fa164b74fd0b26a99375715b619c55b4a0fb3d05, app/src/engine/lyrics.ts and the
// beat-grid part of app/src/engine/audio.ts (MIT License, Copyright (c) 2026 Giacomo Magnanini; full text in
// ../LICENSE). Changed for FrameMotion: TypeScript to JavaScript; reads FrameMotion's lyric timing JSON
// (motion-sync/lyric_timing.py: lines of {text, start, end, words: [{text, start, end}]}, bpm, first_beat) as
// well as {w} words; the beat grid is built from a tempo and first beat when no beat list is given; the
// loudness envelopes and onsets are left out; words are checked (ordered, non-negative, inside their line).

export const smart = (s) => s
  .replace(/(^|[\s([{—-])"/g, '$1“').replace(/"/g, '”')
  .replace(/(^|[\s([{—-])'/g, '$1‘').replace(/'/g, '’');

export class Lyrics {
  constructor(json) {
    if (!json || !Array.isArray(json.lines) || !json.lines.length) throw new Error('timing: no lines (expected {"lines": [{"text", "words": [{"text", "start", "end"}]}]})');
    this.lines = json.lines.map((l, li) => {
      const raw = Array.isArray(l.words) && l.words.length ? l.words : null;
      if (!raw) throw new Error(`timing: line ${li + 1} has no words`);
      const words = raw.map((w, wi) => {
        const text = smart(String(w.text ?? w.w ?? '')).trim();
        const start = Number(w.start), end = Number(w.end);
        if (!text) throw new Error(`timing: line ${li + 1}, word ${wi + 1} is empty`);
        if (!(start >= 0) || !(end >= start)) throw new Error(`timing: line ${li + 1}, word "${text}" has no valid start and end`);
        return {w: text, start, end, syl: w.syl, line: li, index: wi, gi: 0};
      });
      for (let i = 1; i < words.length; i++) {
        if (words[i].start < words[i - 1].start) throw new Error(`timing: line ${li + 1}, "${words[i].w}" starts before "${words[i - 1].w}"`);
      }
      const start = Math.min(Number(l.start ?? words[0].start), words[0].start);
      const end = Math.max(Number(l.end ?? words[words.length - 1].end), words[words.length - 1].end);
      return {i: li, text: words.map((w) => w.w).join(' '), start, end, words};
    });
    for (let i = 1; i < this.lines.length; i++) {
      if (this.lines[i].start < this.lines[i - 1].start) throw new Error(`timing: line ${i + 1} starts before line ${i}`);
    }
    this.words = this.lines.flatMap((l) => l.words);
    this.words.forEach((w, i) => { w.gi = i; });
  }

  get end() { return this.lines[this.lines.length - 1].end; }

  /** The line being sung at t, or null in a gap. */
  lineAt(t) { return this.lines.find((l) => t >= l.start && t < l.end) ?? null; }
  /** The most recent line that started at or before t. */
  lastLine(t) {
    let best = null;
    for (const l of this.lines) if (l.start <= t) best = l;
    return best;
  }
  wordAt(t) { return this.words.find((w) => t >= w.start && t < w.end) ?? null; }

  /** Sung progress of a word: 0 before, 1 after, linear inside (piecewise over syllables when given). */
  static wordProgress(w, t) {
    if (t <= w.start) return 0;
    if (t >= w.end) return 1;
    if (Array.isArray(w.syl) && w.syl.length > 1) {
      const n = w.syl.length;
      for (let i = 0; i < n; i++) {
        const [a, b] = w.syl[i];
        if (t < a) return i / n;
        if (t < b) return (i + (t - a) / Math.max(1e-3, b - a)) / n;
      }
      return 1;
    }
    return (t - w.start) / Math.max(1e-3, w.end - w.start);
  }

  /** [start, end] seconds per character of a line's text (spaces take the gap between words). */
  static charTimes(line) {
    const out = [];
    line.words.forEach((w, wi) => {
      const chars = Array.from(w.w), n = chars.length, d = Math.max(1e-3, w.end - w.start);
      chars.forEach((_, ci) => out.push([w.start + (d * ci) / n, w.start + (d * (ci + 1)) / n]));
      if (wi + 1 < line.words.length) out.push([w.end, w.end]);
    });
    return out;
  }
}

/** The beat grid: given beat times, or a constant tempo from a first beat. Bars come from downbeats or a meter. */
export class BeatGrid {
  constructor({beats = null, downbeats = null, bpm = 0, firstBeat = 0, beatsPerBar = 4, until = 0} = {}) {
    function times(name, list) {
      if (!Array.isArray(list) || list.some((v, i) => !Number.isFinite(v) || (i && v <= list[i - 1])))
        throw new RangeError(`timing: ${name} must be finite, strictly increasing seconds`);
    }
    if (downbeats != null) times('downbeats', downbeats);
    if (beats != null) times('beats', beats);
    if (!Number.isInteger(beatsPerBar) || beatsPerBar < 1) throw new RangeError('timing: invalid meter');
    if (beats?.length) {
      if (beats.length < 2) throw new RangeError('timing: need at least two beats');
      this.beats = beats.slice();
      this.bpm = 60 * (this.beats.length - 1) / (this.beats[this.beats.length - 1] - this.beats[0]);
    } else {
      if (!(bpm > 0) || ![bpm, firstBeat, until].every(Number.isFinite)) throw new Error('timing: no beat grid (give "bpm" and "first_beat", or a "beats" list)');
      const period = 60 / bpm, n = Math.max(2, Math.ceil((until - firstBeat) / period) + 2);
      // back from the first beat to 0 so the grid covers a lead-in too
      const back = Math.max(0, Math.floor(firstBeat / period));
      this.beats = Array.from({length: n + back}, (_, i) => firstBeat + (i - back) * period);
      this.bpm = bpm;
      this.firstIndex = back;
    }
    if (!(this.bpm > 0) || !Number.isFinite(this.bpm)) throw new RangeError('timing: invalid beat spacing');
    this.beatsPerBar = beatsPerBar;
    this.firstIndex ??= 0;
    this.downbeats = Array.isArray(downbeats) && downbeats.length >= 2 ? downbeats.map(Number)
      : this.beats.filter((_, i) => (i - this.firstIndex) % beatsPerBar === 0);
  }

  /** Continuous beat index (fractional between beats, extrapolated outside). */
  beatAt(t) {
    const b = this.beats;
    if (t <= b[0]) return (t - b[0]) / (b[1] - b[0]);
    if (t >= b[b.length - 1]) return b.length - 1 + (t - b[b.length - 1]) / (b[b.length - 1] - b[b.length - 2]);
    let lo = 0, hi = b.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m] <= t) lo = m; else hi = m; }
    return lo + (t - b[lo]) / (b[hi] - b[lo]);
  }

  /** Time of a (fractional) beat index. */
  timeOfBeat(i) {
    const b = this.beats, n = b.length, period = (b[n - 1] - b[0]) / (n - 1);
    if (i <= 0) return b[0] + i * period;
    if (i >= n - 1) return b[n - 1] + (i - (n - 1)) * period;
    const k = Math.floor(i);
    return b[k] + (b[k + 1] - b[k]) * (i - k);
  }

  /** Continuous bar index from the downbeats. */
  barAt(t) {
    const d = this.downbeats;
    if (d.length < 2) return this.beatAt(t) / this.beatsPerBar;
    if (t <= d[0]) return (t - d[0]) / (d[1] - d[0]);
    if (t >= d[d.length - 1]) return d.length - 1 + (t - d[d.length - 1]) / (d[d.length - 1] - d[d.length - 2]);
    let lo = 0, hi = d.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m] <= t) lo = m; else hi = m; }
    return lo + (t - d[lo]) / (d[hi] - d[lo]);
  }

  nearestBeat(t) { return this.timeOfBeat(Math.round(this.beatAt(t))); }
  nearestDownbeat(t) { return this.downbeats.reduce((b, d) => (Math.abs(d - t) < Math.abs(b - t) ? d : b), this.downbeats[0]); }
  /** The last beat (or downbeat) at or before t. */
  beatBefore(t) { return this.timeOfBeat(Math.floor(this.beatAt(t) + 1e-9)); }
  downbeatBefore(t) {
    let best = null;
    for (const d of this.downbeats) if (d <= t + 1e-9) best = d;
    return best ?? this.beatBefore(t);
  }
}

/**
 * The edit: one page per lyric line, cut on the beat grid. A page starts on the last beat (or downbeat with
 * snap "bar") at or before its first word, never after the word and never before the previous page; snap
 * "none" cuts a fixed lead before the word. The last page holds to the end. Ported from the cut rule of the
 * upstream timeline (scene windows anchored to lyric lines and snapped to the beat grid).
 */
export function makePages(lyrics, grid, {snap = 'beat', lead = 0.08, tol = 0.02, from = 0, end = Infinity} = {}) {
  const pages = [];
  for (const line of lyrics.lines) {
    const s = line.words[0].start;
    let cut = snap === 'bar' ? grid.downbeatBefore(s + tol) : snap === 'beat' ? grid.beatBefore(s + tol) : s - lead;
    // a bar cut more than a bar early, or a cut inside the previous line's singing, falls back to the beat
    const prev = pages[pages.length - 1];
    if (prev && cut < prev.line.end - 1e-6) cut = snap === 'none' ? Math.max(prev.line.end, s - lead) : Math.max(grid.beatBefore(s + tol), prev.line.end);
    if (prev && cut <= prev.start) cut = Math.min(s, prev.line.end);
    pages.push({line, start: Math.max(from, Math.min(cut, s)), end: end});
  }
  for (let i = 0; i + 1 < pages.length; i++) pages[i].end = pages[i + 1].start;
  return pages;
}
