// Lyric-sync engine: the film, drawn in layers. Original FrameCore Works code (Apache-2.0); it uses the
// stroke fonts, lyric timing, beat grid and film look adapted from mexicat/pdoom-video (MIT, see ../LICENSE).
//
// One page per lyric line, cut on the beat grid. Each layer is its own function with a switch (`layers_off`):
//   background  the colour of the paper or the dark ground (post.mjs paints it)
//   stage       the light behind the words: haze and a lamp that finds a new place for every line, dust, the
//               user's picture when there is one; on paper the fibres and the daylight (post.mjs)
//   words       the line's words, appearing word by word as they are sung (or all at once, dim, in karaoke)
//   highlight   the word being sung, in the accent colour, on the glow layer that blooms
//   beat        a small push on every beat, a bigger one on the bar, and the bar counter (plotter look)
//   pen         the glowing pen point that writes the plotter look's strokes
//   post        bloom, halation, aberration, vignette and grain (post.mjs)
// Every frame is a pure function of the song time: no state is carried between frames.
import {Lyrics} from './lyrics.mjs';
import {strokeText, drawStrokeText, writtenLength, penAt} from './stroke.mjs';
import {ease, prog, pulse, rgba} from './util.mjs';

export const LAYERS = ['background', 'stage', 'words', 'highlight', 'beat', 'pen', 'post'];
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

/**
 * Set a line like a poster: every row fills the measure, so short words come out big and the line has a loud and
 * a quiet part. All ways to break the line into at most `maxRows` rows are tried; the winner fills the box best
 * without one row shouting down the others.
 */
export function layoutPoster(words, box, measure, {maxRows = 4, maxSize, minSize = 26, lineGap = 1.02, spread = 2.1} = {}) {
  const unit = 100, space = measure(' ', unit) / unit;
  const widths = words.map((w) => measure(w.w, unit) / unit);
  const n = words.length;
  let best = null;
  const consider = (cuts) => {
    const rows = cuts.map((from, i) => ({from, to: cuts[i + 1] ?? n}));
    let sizes = rows.map(({from, to}) => {
      let w = space * (to - from - 1);
      for (let k = from; k < to; k++) w += widths[k];
      return Math.min(maxSize, box.w / w);
    });
    const low = Math.min(...sizes);
    sizes = sizes.map((s) => Math.min(s, low * spread));
    const tall = sizes.reduce((a, s) => a + s * lineGap, 0), fit = Math.min(1, box.h / tall);
    sizes = sizes.map((s) => s * fit);
    if (Math.min(...sizes) < minSize) return;
    let ink = 0;
    rows.forEach(({from, to}, i) => { for (let k = from; k < to; k++) ink += widths[k] * sizes[i] * sizes[i]; });
    // a row of one tiny word ("a", "w") made huge reads wrong: it costs
    const lonely = rows.filter(({from, to}) => to - from === 1 && words[from].w.replace(/[^\p{L}\p{N}]/gu, '').length < 3).length;
    const score = ink * (1 - 0.3 * lonely);
    if (!best || score > best.score * 1.0001) best = {score, rows, sizes, tall: tall * fit};
  };
  const walk = (cuts) => {
    consider(cuts);
    if (cuts.length < maxRows) for (let c = cuts[cuts.length - 1] + 1; c < n; c++) walk([...cuts, c]);
  };
  walk([0]);
  if (!best) throw new Error(`the line "${words.map((w) => w.w).join(' ')}" does not fit the frame at ${minSize} px; split it into shorter lines in the timing file`);
  const cells = [], top = box.y + (box.h - best.tall) / 2;
  let y = top;
  best.rows.forEach(({from, to}, row) => {
    const size = best.sizes[row], baseline = y + size * lineGap * 0.8;
    let x = box.x;
    for (let k = from; k < to; k++) { cells.push({word: words[k], x, y: baseline, w: widths[k] * size, row, size}); x += (widths[k] + space) * size; }
    y += size * lineGap;
  });
  return {size: Math.min(...best.sizes), cells, rows: best.rows.length, height: best.tall, top};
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
  const maxSize = Math.min(box.h / 1.3, (stroke ? 0.16 : 0.15) * Math.min(width, height) * (height > width ? 1.25 : 1.6));
  const poster = opts.setting !== 'even' && opts.look !== 'karaoke';
  const layouts = pages.map((p) => {
    const words = p.line.words.map((w) => ({...w, w: caseOf(w.w)}));
    const lay = poster ? layoutPoster(words, box, measure, {maxSize: Math.min(box.h / 1.3, maxSize * 2)})
      : layoutLine(words, box, measure, {maxSize, align: opts.look === 'karaoke' ? 'center' : 'left', maxRows: opts.look === 'karaoke' && height > width ? 4 : 3});
    for (const cell of lay.cells) cell.size ??= lay.size;
    if (stroke) {
      for (const cell of lay.cells) {
        cell.st = strokeText(cell.word.w, opts.stroke_font, cell.size);
        if (cell.st.missing.length) throw new Error(`the stroke font "${opts.stroke_font}" cannot write ${cell.st.missing.join(' ')} (in "${cell.word.w}"); use look "pop" or "karaoke"`);
        cell.times = Lyrics.charTimes({words: [cell.word]});
      }
    }
    return lay;
  });

  const spare = () => { const e = page2d.canvas.ownerDocument.createElement('canvas'); e.width = width; e.height = height; return e.getContext('2d'); };
  const ghost = spare(), g2 = spare(); // the leaving line, and a glow layer nobody shows

  const pageAt = (s) => {
    for (let i = pages.length - 1; i >= 0; i--) if (s >= pages[i].start) return i;
    return -1;
  };

  // ---- layer: background
  // The ground and its light are painted by the film look, under the page (see `scene` below and post.mjs).
  function background(c) { c.clearRect(0, 0, width, height); }

  /** What the light behind the words does at song time s: which line it belongs to and how hard the beat hits. */
  function scene(s) {
    const i = Math.max(0, pageAt(s)), since = pages.length ? s - pages[i].start : 0;
    const b = grid.beatBefore(s), d = grid.downbeatBefore(s);
    // the lamp moves to a new place for each line, in golden-angle steps so neighbours are never alike
    const place = (k) => ({x: 0.5 + 0.34 * Math.cos(k * 2.39996 + 0.7), y: 0.5 + 0.3 * Math.sin(k * 2.39996 + 0.7)});
    const k = prog(since, 0, 0.7, ease.inOutCubic), from = place(i - 1), to = place(i);
    return {ground: off.has('background') ? '#000000' : theme.bg, on: !off.has('stage'), paper: opts.theme === 'paper', accent: theme.accent,
      lamp: [from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k],
      beat: off.has('beat') ? 0 : pulse(s, b, 0.14) * (Math.abs(b - d) < 1e-6 ? 1 : 0.45), time: s};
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
    c.textBaseline = 'alphabetic'; g.textBaseline = 'alphabetic';
    for (const cell of lay.cells) {
      const w = cell.word, p = Lyrics.wordProgress(w, s), current = s >= w.start && s < w.end;
      c.font = fillFont(cell.size); g.font = fillFont(cell.size);
      if (opts.look === 'pop') {
        if (s < w.start) continue;
        const a = prog(s, w.start, w.start + 0.08), k = prog(s, w.start, w.start + 0.2, ease.outBack);
        const scale = 0.86 + 0.14 * k, dy = (1 - prog(s, w.start, w.start + 0.18, ease.outCubic)) * cell.size * 0.18;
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
            ctx.beginPath(); ctx.rect(cell.x - cell.size, cell.y - cell.size * 1.2, cell.size + cell.w * p, cell.size * 1.8); ctx.clip();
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
    // one pen writes the whole line: its width follows the line, not each row
    const lw = Math.max(2, (lay.cells.reduce((a, cell) => a + cell.size, 0) / lay.cells.length) * 0.07);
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
      const r = pen.lw * 2.1;
      const grad = g.createRadialGradient(pen.x, pen.y, 0, pen.x, pen.y, r * 2.4);
      grad.addColorStop(0, rgba('#FFFFFF', 1)); grad.addColorStop(0.25, rgba(theme.accent, 0.9)); grad.addColorStop(1, rgba(theme.accent, 0));
      g.fillStyle = grad; g.beginPath(); g.arc(pen.x, pen.y, r * 2.4, 0, Math.PI * 2); g.fill();
      g.restore();
      c.fillStyle = theme.fg; c.beginPath(); c.arc(pen.x, pen.y, pen.lw * 0.9, 0, Math.PI * 2); c.fill();
    }
  }

  const LEAVE = 0.32; // seconds the line before takes to go, once the new page has begun

  /** Draw song time s into the two 2D layers (the page and the glow); the caller uploads and joins them. */
  function draw(s) {
    const c = page2d, g = glow2d;
    c.setTransform(1, 0, 0, 1, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, width, height);
    background(c);
    const i = pageAt(s);
    const push = beat(c, s);
    if (i < 0) return;
    // the line before does not vanish: it rises, thins out and is gone before it can be read against the new one
    const gone = i > 0 ? prog(s, pages[i].start, pages[i].start + LEAVE) : 1;
    if (gone < 1) {
      const k = ease.outCubic(gone), prev = layouts[i - 1], end = pages[i].start - 1e-4;
      for (const ctx of [c, g]) { ctx.save(); ctx.globalAlpha = 1; ctx.translate(0, -height * 0.05 * k); }
      ghost.setTransform(1, 0, 0, 1, 0, 0); ghost.clearRect(0, 0, width, height);
      if (stroke) strokeWords(ghost, g2, prev, Math.max(end, prev.cells.at(-1).word.end)); else fillWords(ghost, g2, prev, Math.max(end, prev.cells.at(-1).word.end));
      c.globalAlpha = (1 - k) * 0.55;
      c.drawImage(ghost.canvas, 0, 0);
      for (const ctx of [c, g]) ctx.restore();
    }
    const lay = layouts[i];
    const cx = width / 2, cy = lay.top + lay.height / 2;
    for (const ctx of [c, g]) { ctx.translate(cx, cy); ctx.scale(push, push); ctx.translate(-cx, -cy); }
    if (stroke) strokeWords(c, g, lay, s); else fillWords(c, g, lay, s);
  }

  return {draw, scene, layouts, theme, box, pageAt};
}
