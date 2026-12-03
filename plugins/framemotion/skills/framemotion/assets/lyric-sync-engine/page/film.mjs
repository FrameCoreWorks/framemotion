// Lyric-sync engine: the film, drawn in layers. Original FrameCore Works code (Apache-2.0); it uses the
// stroke fonts, lyric timing, beat grid and film look adapted from mexicat/pdoom-video (MIT, see ../LICENSE).
//
// One page per lyric line, cut on the beat grid. Each layer is its own function with a switch (`layers_off`):
//   background  the paper or the dark ground
//   words       the line's words, appearing word by word as they are sung (or all at once, dim, in karaoke)
//   highlight   the word being sung, in the accent colour, on the glow layer that blooms
//   beat        a small push on every beat, a bigger one on the bar, and the bar counter (plotter look)
//   pen         the glowing pen point that writes the plotter look's strokes
//   post        bloom, halation, aberration, vignette and grain (post.mjs)
// Every frame is a pure function of the song time: no state is carried between frames.
import {Lyrics} from './lyrics.mjs';
import {strokeText, drawStrokeText, writtenLength, penAt} from './stroke.mjs';
import {ease, prog, pulse, rgba} from './util.mjs';

export const LAYERS = ['background', 'words', 'highlight', 'beat', 'pen', 'post'];
export const LOOKS = ['plotter', 'pop', 'karaoke'];

export const THEMES = {
  dark: {bg: '#0A0A0B', fg: '#EEE9DF', dim: '#5E5B57', accent: '#FF4D12'},
  paper: {bg: '#EEE9DF', fg: '#0A0A0B', dim: '#9C978F', accent: '#E0400B'},
};

/** The safe area for text: 9:16 keeps text out of the top 14 % and bottom 35 % (platform UI); wide frames keep a margin. */
export function safeArea(width, height, safe = null) {
  const vertical = height > width * 1.2;
  const s = safe ?? (vertical ? {top: 0.14, bottom: 0.35, side: 90 / 1080} : {top: 0.1, bottom: 0.14, side: 0.07});
  const side = s.side * width;
  return {x: side, y: s.top * height, w: width - 2 * side, h: height * (1 - s.top - s.bottom)};
}

/**
 * Lay a line out in rows inside a box: the largest size (down to a floor) at which the words wrap into at most
 * `maxRows` rows that fit the box. `measure(text, size)` gives a width in px.
 */
export function layoutLine(words, box, measure, {maxRows = 3, maxSize = 0, minSize = 18, lineGap = 1.18, align = 'center'} = {}) {
  let size = maxSize || Math.min(box.h / 1.4, box.w / 4);
  const wrap = (widths, space, limit) => {
    const rows = [[]];
    let x = 0;
    widths.forEach((ww, i) => {
      const row = rows[rows.length - 1];
      const need = row.length ? x + space + ww : ww;
      if (need > limit && row.length) { rows.push([i]); x = ww; } else { row.push(i); x = need; }
    });
    return rows;
  };
  for (; size >= minSize; size *= 0.94) {
    const space = measure(' ', size);
    const widths = words.map((w) => measure(w.w, size));
    if (Math.max(...widths) > box.w) continue;
    let rowsIdx = wrap(widths, space, box.w);
    const height = rowsIdx.length * size * lineGap;
    if (rowsIdx.length <= maxRows && height <= box.h) {
      // balance the rows: the narrowest measure that keeps the same number of rows (no lone last word)
      let lo = Math.max(...widths), hi = box.w;
      for (let k = 0; k < 24 && hi - lo > 0.5; k++) {
        const mid = (lo + hi) / 2;
        if (wrap(widths, space, mid).length <= rowsIdx.length) hi = mid; else lo = mid;
      }
      rowsIdx = wrap(widths, space, hi);
      const rows = rowsIdx.map((r) => r.map((i) => ({word: words[i], w: widths[i]})));
      const out = [];
      const top = box.y + (box.h - height) / 2;
      const rowWidths = rows.map((row) => row.reduce((a, c) => a + c.w, 0) + space * (row.length - 1));
      const widest = Math.max(...rowWidths);
      rows.forEach((row, ri) => {
        // centred rows, or (align 'left') rows flush left in a block centred as a whole: words that appear one by
        // one then start where the line will start, instead of drifting from a centre they do not know yet
        let x0 = align === 'left' ? box.x + (box.w - widest) / 2 : box.x + (box.w - rowWidths[ri]) / 2;
        const baseline = top + (ri + 0.78) * size * lineGap;
        for (const cell of row) { out.push({word: cell.word, x: x0, y: baseline, w: cell.w, row: ri}); x0 += cell.w + space; }
      });
      return {size, cells: out, rows: rows.length, height, top};
    }
  }
  throw new Error(`the line "${words.map((w) => w.w).join(' ')}" does not fit the frame at ${minSize} px; split it into shorter lines in the timing file`);
}

export function createFilm({width, height, grid, pages, opts, page2d, glow2d}) {
  const theme = {...THEMES[opts.theme], ...(opts.background ? {bg: opts.background} : {}), ...(opts.accent ? {accent: opts.accent} : {})};
  const off = new Set(opts.layers_off ?? []);
  const box = safeArea(width, height);
  const stroke = opts.look === 'plotter';
  const fillFont = (size) => `${size}px "LyricFill"`;
  const measure = stroke
    ? (text, size) => (text === ' ' ? size * 0.32 : strokeText(text, opts.stroke_font, size).width)
    : (text, size) => { page2d.font = fillFont(size); return page2d.measureText(text).width; };
  const caseOf = (s) => (opts.uppercase ? s.toLocaleUpperCase() : s);

  // Precompute every page's layout (sizes, rows, stroke outlines); nothing here depends on time.
  const maxSize = Math.min(box.h / 1.3, (stroke ? 0.16 : 0.13) * Math.min(width, height) * (height > width ? 1.25 : 1.6));
  const layouts = pages.map((p) => {
    const words = p.line.words.map((w) => ({...w, w: caseOf(w.w)}));
    const lay = layoutLine(words, box, measure, {maxSize, align: opts.look === 'karaoke' ? 'center' : 'left'});
    if (stroke) {
      for (const cell of lay.cells) {
        cell.st = strokeText(cell.word.w, opts.stroke_font, lay.size);
        if (cell.st.missing.length) throw new Error(`the stroke font "${opts.stroke_font}" cannot write ${cell.st.missing.join(' ')} (in "${cell.word.w}"); use look "pop" or "karaoke"`);
        cell.times = Lyrics.charTimes({words: [cell.word]});
      }
    }
    return lay;
  });

  const pageAt = (s) => {
    for (let i = pages.length - 1; i >= 0; i--) if (s >= pages[i].start) return i;
    return -1;
  };

  // ---- layer: background
  function background(c) {
    c.fillStyle = off.has('background') ? '#000000' : theme.bg;
    c.fillRect(0, 0, width, height);
  }

  // ---- layer: beat. Returns the push (a scale) for this moment and draws the bar counter in the plotter look.
  function beat(c, s) {
    if (off.has('beat')) return 1;
    const b = grid.beatBefore(s), d = grid.downbeatBefore(s);
    const onBar = Math.abs(b - d) < 1e-6;
    const push = 1 + pulse(s, b, 0.09) * (onBar ? 0.03 : 0.01);
    if (stroke) {
      const per = grid.beatsPerBar, idx = ((Math.round(grid.beatAt(s + 1e-6) - grid.firstIndex) % per) + per) % per;
      const r = Math.max(3, Math.min(width, height) * 0.006), gap = r * 4;
      const x0 = box.x, y0 = Math.max(r * 2, box.y - r * 4);
      for (let i = 0; i < per; i++) {
        c.fillStyle = i === idx ? rgba(theme.fg, 0.9) : rgba(theme.dim, 0.6);
        c.beginPath(); c.arc(x0 + i * gap, y0, i === idx ? r * 1.2 : r * 0.8, 0, Math.PI * 2); c.fill();
      }
    }
    return push;
  }

  // ---- layers: words and highlight (fill fonts)
  function fillWords(c, g, lay, s) {
    c.font = fillFont(lay.size); g.font = fillFont(lay.size);
    c.textBaseline = 'alphabetic'; g.textBaseline = 'alphabetic';
    for (const cell of lay.cells) {
      const w = cell.word, p = Lyrics.wordProgress(w, s), current = s >= w.start && s < w.end;
      if (opts.look === 'pop') {
        if (s < w.start) continue;
        const a = prog(s, w.start, w.start + 0.08), k = prog(s, w.start, w.start + 0.2, ease.outBack);
        const scale = 0.86 + 0.14 * k, dy = (1 - prog(s, w.start, w.start + 0.18, ease.outCubic)) * lay.size * 0.18;
        const draw = (ctx, color) => {
          ctx.save();
          ctx.translate(cell.x + cell.w / 2, cell.y + dy);
          ctx.scale(scale, scale);
          ctx.fillStyle = color; ctx.globalAlpha = a;
          ctx.fillText(w.w, -cell.w / 2, 0);
          ctx.restore();
        };
        if (!off.has('words')) draw(c, current && !off.has('highlight') ? theme.accent : theme.fg);
        if (current && !off.has('highlight')) draw(g, rgba(theme.accent, 0.55 * (1 - p * 0.4)));
      } else {
        // karaoke: the line waits dim; a wipe paints each word as it is sung
        if (!off.has('words')) { c.fillStyle = rgba(theme.dim, 0.9); c.fillText(w.w, cell.x, cell.y); }
        if (p > 0) {
          const clipTo = (ctx, fn) => {
            ctx.save();
            ctx.beginPath(); ctx.rect(cell.x - lay.size, cell.y - lay.size * 1.2, lay.size + cell.w * p, lay.size * 1.8); ctx.clip();
            fn(ctx); ctx.restore();
          };
          if (!off.has('words')) clipTo(c, (ctx) => { ctx.fillStyle = current && !off.has('highlight') ? theme.accent : theme.fg; ctx.fillText(w.w, cell.x, cell.y); });
          if (current && !off.has('highlight')) clipTo(g, (ctx) => { ctx.fillStyle = rgba(theme.accent, 0.5); ctx.fillText(w.w, cell.x, cell.y); });
        }
      }
    }
  }

  // ---- layers: words, highlight and pen (stroke fonts, written while sung)
  function strokeWords(c, g, lay, s) {
    const lw = Math.max(1.5, lay.size * 0.045);
    let pen = null;
    for (const cell of lay.cells) {
      const w = cell.word;
      if (s <= w.start) continue;
      const len = writtenLength(cell.st, cell.times, s);
      const current = s < w.end;
      c.save(); c.translate(cell.x, cell.y);
      c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = current && !off.has('highlight') ? theme.accent : theme.fg;
      if (!off.has('words')) drawStrokeText(c, cell.st, len);
      c.restore();
      if (current && !off.has('highlight')) {
        g.save(); g.translate(cell.x, cell.y);
        g.lineWidth = lw * 1.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = rgba(theme.accent, 0.45);
        drawStrokeText(g, cell.st, len);
        g.restore();
      }
      if (current) {
        const head = penAt(cell.st, len);
        if (head) pen = {x: cell.x + head.x, y: cell.y + head.y, lw};
      }
    }
    // the pen point: a hot core with a soft ring, only while a word is being written
    if (pen && !off.has('pen')) {
      g.save();
      const r = pen.lw * 3.2;
      const grad = g.createRadialGradient(pen.x, pen.y, 0, pen.x, pen.y, r * 2.4);
      grad.addColorStop(0, rgba('#FFFFFF', 1)); grad.addColorStop(0.25, rgba(theme.accent, 0.9)); grad.addColorStop(1, rgba(theme.accent, 0));
      g.fillStyle = grad; g.beginPath(); g.arc(pen.x, pen.y, r * 2.4, 0, Math.PI * 2); g.fill();
      g.restore();
      c.fillStyle = theme.fg; c.beginPath(); c.arc(pen.x, pen.y, pen.lw * 0.9, 0, Math.PI * 2); c.fill();
    }
  }

  /** Draw song time s into the two 2D layers (the page and the glow); the caller uploads and joins them. */
  function draw(s) {
    const c = page2d, g = glow2d;
    c.setTransform(1, 0, 0, 1, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, width, height);
    background(c);
    const i = pageAt(s);
    const push = beat(c, s);
    if (i < 0) return;
    const lay = layouts[i];
    const cx = width / 2, cy = lay.top + lay.height / 2;
    for (const ctx of [c, g]) { ctx.translate(cx, cy); ctx.scale(push, push); ctx.translate(-cx, -cy); }
    if (stroke) strokeWords(c, g, lay, s); else fillWords(c, g, lay, s);
  }

  return {draw, layouts, theme, box, pageAt};
}
