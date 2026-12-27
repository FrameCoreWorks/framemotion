// Meme inserts: short reaction overlays and cards drawn in code (FrameCore Works' own, Apache-2.0).
// Every insert is a pure function of time: draw(ctx, t, s) paints the state at t seconds from the
// settings s alone. Random choices come from the seed and the frame number, never from a clock.
// Nothing here copies a known meme's picture, character or film still: these are generic
// reaction devices (slammed words, captions, focus lines, a pointer, pixel shades) in our own drawing.
import {createRng} from '../kit/engine-kit.mjs';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const outCubic = (k) => 1 - (1 - k) ** 3;
const outBack = (k, s = 1.9) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
const inCubic = (k) => k ** 3;

/** Fit text into a box: the largest size up to maxSize that fits maxLines lines of maxWidth. */
export function fitText(ctx, text, family, maxWidth, maxSize, maxLines = 2) {
  // The typewriter paints its single line verbatim, including spaces.
  const words = maxLines === 1 ? [String(text)] : String(text).split(/\s+/).filter(Boolean);
  for (let size = Math.max(12, Math.round(maxSize)); size >= 1; size -= Math.max(1, Math.round(size * 0.04))) {
    ctx.font = `${size}px ${family}`;
    const lines = [];
    let line = '';
    let fits = true;
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (ctx.measureText(next).width <= maxWidth) { line = next; continue; }
      // The first word on the new line may itself be wider than the box.
      if (!line || lines.length + 1 >= maxLines || ctx.measureText(w).width > maxWidth) { fits = false; break; }
      lines.push(line);
      line = w;
    }
    if (line) lines.push(line);
    if (fits && lines.length <= maxLines) return {size, lines};
  }
  throw new RangeError('meme-inserts: text does not fit even at 1px. Shorten it or increase the frame width.');
}

/** Words with a thick outline: the outline first, the fill on top (round joins, no spikes). */
function outlinedLines(ctx, fit, family, x, y, {fill, stroke, strokeRatio = 0.14, lineGap = 1.02, align = 'center'}) {
  ctx.font = `${fit.size}px ${family}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  const step = fit.size * lineGap;
  const top = y - ((fit.lines.length - 1) * step) / 2;
  fit.lines.forEach((line, i) => {
    if (stroke) {
      ctx.lineWidth = fit.size * strokeRatio;
      ctx.strokeStyle = stroke;
      ctx.strokeText(line, x, top + i * step);
    }
    ctx.fillStyle = fill;
    ctx.fillText(line, x, top + i * step);
  });
}

/** A #rrggbb colour moved towards white (k > 0) or black (k < 0); any other colour comes back as it is. */
export function shade(hex, k) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const to = k > 0 ? 255 : 0, a = Math.abs(k);
  return `#${[1, 3, 5].map((i) => Math.round(lerp(Number.parseInt(hex.slice(i, i + 2), 16), to, a)).toString(16).padStart(2, '0')).join('')}`;
}

/** Solid letters: a block of depth under the word, its outline, a lit face and a band of gloss. */
function blockLines(ctx, fit, family, x, y, {fill, ink, depth = 0.13, strokeRatio = 0.13, lineGap = 1.06}) {
  ctx.font = `${fit.size}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  const step = fit.size * lineGap, top = y - ((fit.lines.length - 1) * step) / 2;
  const d = fit.size * depth, layers = Math.max(4, Math.ceil(d / 1.5));
  const each = (fn) => fit.lines.forEach((line, i) => fn(line, top + i * step));
  // Every line's block goes down before any line's face, so a line never covers the face above it.
  ctx.lineWidth = fit.size * strokeRatio;
  ctx.strokeStyle = ink;
  for (let n = layers; n >= 0; n--) each((line, ly) => ctx.strokeText(line, x + (d * 0.45 * n) / layers, ly + (d * n) / layers));
  for (let n = layers; n > 0; n--) {
    ctx.fillStyle = shade(fill, -0.62 + 0.24 * (1 - n / layers));
    each((line, ly) => ctx.fillText(line, x + (d * 0.45 * n) / layers, ly + (d * n) / layers));
  }
  each((line, ly) => {
    const g = ctx.createLinearGradient(0, ly - fit.size * 0.45, 0, ly + fit.size * 0.42);
    g.addColorStop(0, shade(fill, 0.55));
    g.addColorStop(0.46, fill);
    g.addColorStop(0.5, shade(fill, -0.1));
    g.addColorStop(1, shade(fill, -0.26));
    ctx.fillStyle = g;
    ctx.fillText(line, x, ly);
  });
}

/** Rays from a point to beyond the frame, as filled thin wedges (anime focus or speed lines). */
function focusLines(ctx, s, cx, cy, {count, inner, alpha, rng, color}) {
  const reach = far(s);
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng.range(-1.6, 1.6) * (Math.PI / count);
    const heavy = rng.range(0, 1) < 0.22;   // a few heavy strokes among many thin ones, as a pen draws them
    const spread = heavy ? rng.range(0.016, 0.034) : rng.range(0.003, 0.011);
    const start = inner * (heavy ? rng.range(1.05, 1.5) : rng.range(0.85, 1.9));
    ctx.globalAlpha = alpha * rng.range(0.55, 1);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * start, cy + Math.sin(a) * start);
    ctx.lineTo(cx + Math.cos(a - spread) * reach, cy + Math.sin(a - spread) * reach);
    ctx.lineTo(cx + Math.cos(a + spread) * reach, cy + Math.sin(a + spread) * reach);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const far = (s) => Math.hypot(s.width, s.height);

/** Where a ray from a point leaves the frame. */
function edge(s, x, y, a) {
  const c = Math.cos(a), d = Math.sin(a);
  const k = Math.min(c > 0 ? (s.width - x) / c : c < 0 ? -x / c : Infinity, d > 0 ? (s.height - y) / d : d < 0 ? -y / d : Infinity);
  return [x + c * k, y + d * k];
}

/** A frame-stepped random stream: the same seed and frame step always give the same numbers. */
const stepRng = (s, t, perSecond) => createRng(((s.seed >>> 0) + Math.floor(t * perSecond + 1e-6) * 7919) >>> 0);

/** The exit every insert shares: a quick shrink and fade over its last `out` seconds. */
const exitK = (t, s, out = 0.18) => 1 - inCubic(seg(t, s.duration - out, s.duration));
const letters = new Intl.Segmenter(undefined, {granularity: 'grapheme'});

// Each insert: default length (seconds), whether it covers the whole frame, the sound cues it
// expects (seconds from its start, a kind the sound tools know) and its drawing.
export const INSERTS = {
  'slam-text': {
    about: 'words slam into the frame with a shake and speed lines, hold, then snap away',
    length: 2.0, cover: false, text: 'WAIT WHAT?!',
    cues: [{t: 0.12, kind: 'impact'}, {t: 1.82, kind: 'whoosh'}],
    draw(ctx, t, s) {
      const land = 0.12;
      const k = outBack(seg(t, 0, land), 1.4);
      const scale = t < land ? lerp(3.2, 1, outCubic(seg(t, 0, land))) : 1 + 0.06 * Math.exp(-(t - land) * 9) * Math.cos((t - land) * 42);
      const shake = t >= land ? Math.exp(-(t - land) * 7) : 0;
      const rng = stepRng(s, t, 30);
      const dx = shake * rng.range(-1, 1) * 28 * s.u, dy = shake * rng.range(-1, 1) * 28 * s.u;
      const ex = exitK(t, s);
      const cx = s.x * s.width + dx, cy = s.y * s.height + dy;
      if (t >= land * 0.6) {
        focusLines(ctx, s, cx, cy, {count: 96, inner: 400 * s.u, alpha: 0.55 * ex * clamp(k), rng: stepRng(s, t, 12), color: s.ink});
      }
      // Splinters fly out from under the word on the hit and slow down in the air.
      if (t >= land && t < land + 0.6) {
        const bits = createRng((s.seed ^ 0x51a3) >>> 0), age = t - land;
        for (let i = 0; i < 26; i++) {
          const a = bits.range(0, Math.PI * 2), far = bits.range(300, 720) * s.u * outCubic(seg(age, 0, 0.6)), size = bits.range(10, 34) * s.u * (1 - seg(age, 0.15, 0.6));
          const px = cx + Math.cos(a) * (s.width * 0.22 + far), py = cy + Math.sin(a) * (120 * s.u + far * 0.8) + 500 * s.u * age * age;
          const turn = a + age * bits.range(-9, 9);
          ctx.fillStyle = i % 3 ? s.accent : s.ink;
          ctx.beginPath();
          for (const [k2, m] of [[0, 1], [2.3, 0.7], [4, 0.9]]) ctx.lineTo(px + Math.cos(turn + k2) * size * m, py + Math.sin(turn + k2) * size * m);
          ctx.closePath();
          ctx.fill();
        }
      }
      const fit = fitText(ctx, s.text, s.family, s.width * 0.84, 300 * s.u, 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.06);
      ctx.scale(scale * (0.6 + 0.4 * ex), scale * (0.6 + 0.4 * ex));
      ctx.globalAlpha = clamp(seg(t, 0, 0.05)) * ex;
      blockLines(ctx, fit, s.family, 0, 0, {fill: s.accent, ink: s.ink});
      ctx.restore();
      ctx.globalAlpha = 1;
    },
  },
  'impact-caption': {
    about: 'a top line and a bottom line in heavy outlined capitals, each popping in, the classic caption meme layout',
    length: 2.6, cover: false, text: 'ME BEFORE COFFEE', text2: 'ME AFTER COFFEE',
    cues: [{t: 0.0, kind: 'pop'}, {t: 0.7, kind: 'pop'}],
    draw(ctx, t, s) {
      const ex = exitK(t, s);
      const lines = [[s.text, 0, s.safeTop + 0.08], [s.text2, 0.7, s.safeBottom - 0.09]];
      for (const [text, at, y] of lines) {
        if (!text || t < at) continue;
        const k = outBack(seg(t, at, at + 0.22), 2.2);
        const fit = fitText(ctx, text.toUpperCase(), s.family, s.width * 0.88, 190 * s.u, 2);
        ctx.save();
        ctx.translate(s.width / 2, y * s.height);
        ctx.scale(k * ex, k * ex);
        outlinedLines(ctx, fit, s.family, 0, 0, {fill: '#ffffff', stroke: '#000000', strokeRatio: 0.18});
        ctx.restore();
      }
    },
  },
  'time-card': {
    about: 'a full-frame title card ("3 hours later") on turning rays, bouncing in and out',
    length: 2.2, cover: true, text: '3 HOURS LATER',
    cues: [{t: 0.0, kind: 'whoosh'}, {t: 0.3, kind: 'pop'}],
    draw(ctx, t, s) {
      const W = s.width, H = s.height, far = Math.hypot(W, H);
      const cx = W / 2, cy = H * lerp(s.safeTop, s.safeBottom, 0.5);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, far * 0.62);
      g.addColorStop(0, shade(s.cardLight, 0.25));
      g.addColorStop(0.4, s.cardLight);
      g.addColorStop(1, s.cardDark);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Rays turn slowly: their angle is a function of t, so any frame order gives the same picture.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.35);
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * far, Math.sin(a) * far);
        ctx.lineTo(Math.cos(a + Math.PI / 36) * far, Math.sin(a + Math.PI / 36) * far);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // Printed dots grow towards the edges, as on a comic page.
      const cell = 30 * s.u;
      ctx.fillStyle = shade(s.cardDark, -0.25);
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      for (let row = 0; row * cell < H + cell; row++) {
        for (let x = (row % 2) * cell / 2; x < W + cell; x += cell) {
          const y = row * cell, rad = cell * 0.62 * clamp((Math.hypot(x - cx, y - cy) / far - 0.3) / 0.45);
          if (rad > 0.6) { ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, Math.PI * 2); }
        }
      }
      ctx.fill();
      ctx.globalAlpha = 1;
      // A clock behind the words: its hands race on and brake to a stop while the words are read.
      const ex = exitK(t, s, 0.22), R = Math.min(W * 0.4, H * 0.33), pop = outBack(seg(t, 0, 0.3), 1.5) * ex;
      const run = 1 - (1 - seg(t, 0.05, 1.35)) ** 3, minutes = 3 * 60 * run;
      // It sits a little high, so the hands stay in sight above the words.
      ctx.save();
      ctx.translate(cx, cy - R * 0.3);
      ctx.scale(pop, pop);
      ctx.fillStyle = 'rgba(60,20,0,0.28)';
      ctx.beginPath(); ctx.arc(R * 0.05, R * 0.09, R * 1.03, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = s.ink;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.03, 0, Math.PI * 2); ctx.fill();
      const face = ctx.createRadialGradient(-R * 0.3, -R * 0.4, 0, 0, 0, R);
      face.addColorStop(0, '#fffdf4');
      face.addColorStop(1, '#f1dfb6');
      ctx.fillStyle = face;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.95, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = s.ink;
      ctx.lineCap = 'round';
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
        ctx.lineWidth = R * (big ? 0.035 : 0.01);
        ctx.beginPath();
        ctx.moveTo(Math.sin(a) * R * (big ? 0.78 : 0.85), -Math.cos(a) * R * (big ? 0.78 : 0.85));
        ctx.lineTo(Math.sin(a) * R * 0.88, -Math.cos(a) * R * 0.88);
        ctx.stroke();
      }
      const hand = (a, len, w, color) => {
        ctx.strokeStyle = color; ctx.lineWidth = R * w;
        ctx.beginPath(); ctx.moveTo(-Math.sin(a) * R * 0.12, Math.cos(a) * R * 0.12); ctx.lineTo(Math.sin(a) * R * len, -Math.cos(a) * R * len); ctx.stroke();
      };
      const hour = ((9 * 60 + minutes) / 720) * Math.PI * 2, minute = (minutes / 60) * Math.PI * 2;
      // The fast hand leaves a fan behind it while it runs.
      const speed = 1 - seg(t, 0.05, 1.35);
      if (speed > 0.02 && t > 0.05) {
        ctx.fillStyle = s.cardDark;
        ctx.globalAlpha = 0.35 * speed;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * 0.74, minute - Math.PI / 2 - 1.5 * speed, minute - Math.PI / 2); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      }
      hand(hour, 0.5, 0.075, s.ink);
      hand(minute, 0.74, 0.05, s.cardDark);
      ctx.fillStyle = s.ink;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      const k = outBack(seg(t, 0.12, 0.45), 2.0) * ex;
      const fit = fitText(ctx, s.text, s.family, W * 0.86, 250 * s.u, 3);
      ctx.save();
      ctx.translate(cx, cy + R * 0.42);
      ctx.rotate(-0.05 + 0.012 * Math.sin(t * 3));
      ctx.scale(k, k);
      blockLines(ctx, fit, s.family, 0, 0, {fill: s.cardInk, ink: s.ink, depth: 0.12, strokeRatio: 0.16});
      ctx.restore();
    },
  },
  'focus-lines': {
    about: 'anime focus lines close in on a point and flicker; optional words under it',
    length: 1.6, cover: false, text: '',
    cues: [{t: 0.0, kind: 'riser'}],
    draw(ctx, t, s) {
      const k = (0.25 + 0.75 * outCubic(seg(t, 0, 0.25))) * exitK(t, s, 0.2);
      const cx = s.x * s.width, cy = s.y * s.height;
      const inner = lerp(900, 300, outCubic(seg(t, 0, 0.35))) * s.u;
      focusLines(ctx, s, cx, cy, {count: 150, inner, alpha: 0.9 * k, rng: stepRng(s, t, 15), color: s.lines});
      if (s.text) {
        const fit = fitText(ctx, s.text, s.family, s.width * 0.8, 130 * s.u, 2);
        ctx.globalAlpha = k;
        outlinedLines(ctx, fit, s.family, s.width / 2, Math.min(cy + 330 * s.u, s.safeBottom * s.height), {fill: '#ffffff', stroke: s.ink});
        ctx.globalAlpha = 1;
      }
    },
  },
  'pixel-shades': {
    about: 'chunky pixel sunglasses slide down onto a face and land with a bounce; optional words below',
    length: 2.6, cover: false, text: '',
    cues: [{t: 1.0, kind: 'click'}],
    draw(ctx, t, s) {
      // 24 x 6 pixel grid drawn as squares: lenses with a light glint, a bridge and two temples.
      const rows = [
        '111111111111111111111111',
        '011222211111111222211110',
        '001222111100001222111100',
        '001111111000000111111100',
        '000111110000000011111000',
        '000011100000000001110000',
      ];
      const px = 18 * s.u * s.scale;
      const w = rows[0].length * px, h = rows.length * px;
      const land = 1.0;
      const fall = outBack(seg(t, 0, land), 1.3);
      const tx = s.x * s.width - w / 2, ty = s.y * s.height - h / 2;
      const y = lerp(Math.min(ty - s.height * 0.3, -h * 0.4), ty, fall);   // already peeking in on frame 0
      const ex = exitK(t, s);
      ctx.globalAlpha = ex * 0.28 * seg(t, land * 0.5, land);   // their shadow on the face
      ctx.fillStyle = '#000000';
      rows.forEach((row, r) => [...row].forEach((v, c) => { if (v !== '0') ctx.fillRect(Math.round(tx + (c + 0.5) * px), Math.round(ty + (r + 1) * px), Math.ceil(px), Math.ceil(px)); }));
      ctx.globalAlpha = ex;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          const v = rows[r][c];
          if (v === '0') continue;
          // Black steps down to blue-black in the lenses; a glint runs across them once they have landed.
          const run = (t - land - 0.12) * 60 - (c + r * 1.2);
          const glint = r > 0 && t > land && run > 0 && run < 3;
          ctx.fillStyle = v === '2' || glint ? '#ffffff' : r === 0 ? '#2b2b33' : r === 1 ? '#0b0b10' : (c + r) % 2 ? '#10131f' : '#05060a';
          ctx.fillRect(Math.round(tx + c * px), Math.round(y + r * px), Math.ceil(px), Math.ceil(px));
        }
      }
      if (s.text && t >= land) {
        const k = outBack(seg(t, land, land + 0.25), 2);
        const fit = fitText(ctx, s.text.toUpperCase(), s.family, s.width * 0.86, 140 * s.u, 2);
        ctx.save();
        ctx.translate(s.width / 2, Math.min(ty + h + 260 * s.u, s.safeBottom * s.height));
        ctx.scale(k, k);
        outlinedLines(ctx, fit, s.family, 0, 0, {fill: '#ffffff', stroke: '#000000', strokeRatio: 0.16});
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  },
  'doom-vignette': {
    about: 'a dramatic moment: the edges close in dark and red on two heartbeats, then let go',
    length: 2.0, cover: false, text: '',
    cues: [{t: 0.05, kind: 'boom'}, {t: 0.65, kind: 'boom'}],
    draw(ctx, t, s) {
      const beat = (at) => Math.exp(-Math.max(0, t - at) * 6) * (t >= at ? 1 : 0);
      const pulse = Math.max(beat(0.05), beat(0.65));
      const close = outCubic(seg(t, 0, 0.4)) * exitK(t, s, 0.35);
      const cx = s.x * s.width, cy = s.y * s.height;
      const r0 = Math.min(s.width, s.height) * lerp(0.75, 0.3 - 0.06 * pulse, close);
      const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, Math.hypot(s.width, s.height) * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.35, `rgba(70,0,0,${0.55 * close})`);
      g.addColorStop(1, `rgba(0,0,0,${0.95 * close})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s.width, s.height);
      // Veins grow in from the edges and swell on each beat.
      const veins = createRng((s.seed ^ 0x7e11) >>> 0), reach = far(s) * 0.5;
      ctx.lineCap = 'round';
      for (let i = 0; i < 22; i++) {
        const a = ((i + veins.range(-0.35, 0.35)) / 22) * Math.PI * 2;
        const [ex0, ey0] = edge(s, cx, cy, a);
        const branch = (x, y, dir, len, w, depth) => {
          for (let n = 0; n < 9; n++) {
            dir += veins.range(-0.42, 0.42);
            const grown = clamp(close * 1.25 - (n + (3 - depth) * 4) / 16) > 0;
            const nx = x + Math.cos(dir) * len, ny = y + Math.sin(dir) * len, wide = w * (1 - n / 10) * (1 + 0.7 * pulse);
            const clear = clamp(Math.hypot(nx - cx, ny - cy) / (Math.min(s.width, s.height) * 0.52) - 0.75);   // the face stays free
            if (grown && clear > 0) {
              ctx.strokeStyle = `rgba(${Math.round(120 + 90 * pulse)},0,8,${(0.8 * close * clamp(clear * 3) * (1 - n / 12)).toFixed(3)})`;
              ctx.lineWidth = wide;
              ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
            }
            if (depth > 1 && n % 3 === 1) branch(nx, ny, dir + veins.range(0.4, 0.9) * (n % 2 ? 1 : -1), len * 0.7, w * 0.55, depth - 1);
            x = nx; y = ny;
          }
        };
        branch(ex0, ey0, a + Math.PI, reach * veins.range(0.025, 0.055), veins.range(7, 15) * s.u, 3);
      }
      ctx.fillStyle = `rgba(200,0,0,${0.22 * pulse * close})`;
      ctx.fillRect(0, 0, s.width, s.height);
      if (s.text) {
        const fit = fitText(ctx, s.text, s.family, s.width * 0.84, 140 * s.u, 2);
        ctx.globalAlpha = close;
        outlinedLines(ctx, fit, s.family, s.width / 2, s.safeBottom * s.height - 40 * s.u, {fill: '#ff2a2a', stroke: '#000000'});
        ctx.globalAlpha = 1;
      }
    },
  },
  'pointer-label': {
    about: 'a hand-drawn arrow draws itself towards a point and a marker label pops ("that\'s me")',
    length: 2.2, cover: false, text: "THAT'S ME",
    cues: [{t: 0.0, kind: 'whoosh'}, {t: 0.45, kind: 'pop'}],
    draw(ctx, t, s) {
      const ex = exitK(t, s);
      const tx = s.x * s.width, ty = s.y * s.height;
      // The label sits on the roomier side of the target, inside the safe area.
      const right = tx <= s.width / 2;
      const fit = fitText(ctx, s.text, s.marker, s.width * 0.6, 160 * s.u, 2);
      ctx.font = `${fit.size}px ${s.marker}`;
      const half = Math.max(...fit.lines.map((l) => ctx.measureText(l).width)) / 2 + fit.size * 0.2;
      const margin = s.width * 0.06;
      const lx = clamp(tx + (right ? 1 : -1) * 300 * s.u, margin + half, s.width - margin - half);
      const ly = clamp(ty - 430 * s.u - (fit.lines.length - 1) * fit.size, s.safeTop * s.height + 80 * s.u, s.safeBottom * s.height);
      const draw = outCubic(seg(t, 0.0, 0.4));
      const sx = lx, sy = ly + fit.lines.length * fit.size * 0.55 + 24 * s.u, ex2 = tx + (right ? -1 : 1) * -30 * s.u, ey = ty - 70 * s.u;
      const mx = (sx + ex2) / 2 + (right ? -1 : 1) * 0.42 * Math.abs(sy - ey), my = lerp(sy, ey, 0.4);
      const q = (k) => [(1 - k) ** 2 * sx + 2 * (1 - k) * k * mx + k * k * ex2, (1 - k) ** 2 * sy + 2 * (1 - k) * k * my + k * k * ey];
      ctx.globalAlpha = ex;
      // A marker stroke: thin where it starts, full at the head, with an ink edge that reads on any footage.
      const n = 40, end = n * draw, head = draw >= 1 ? outBack(seg(t, 0.4, 0.52), 2.4) : 0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const [ax, ay] = q(1), [bx, by] = q(0.86), a = Math.atan2(ay - by, ax - bx);
      for (const [color, extra] of [[s.ink, 18 * s.u], [s.accent, 0]]) {
        ctx.strokeStyle = color;
        for (let i = 0; i < end; i++) {
          const [x0, y0] = q(i / n), [x1, y1] = q(Math.min(i + 1, end) / n);
          ctx.lineWidth = lerp(12, 26, i / n) * s.u + extra;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
        if (head > 0) {
          ctx.lineWidth = 26 * s.u + extra;
          ctx.beginPath();
          ctx.moveTo(ax - Math.cos(a + 0.62) * 96 * s.u * head, ay - Math.sin(a + 0.62) * 96 * s.u * head);
          ctx.lineTo(ax, ay);
          ctx.lineTo(ax - Math.cos(a - 0.62) * 96 * s.u * head, ay - Math.sin(a - 0.62) * 96 * s.u * head);
          ctx.stroke();
        }
      }
      if (t >= 0.45) {
        const k = outBack(seg(t, 0.45, 0.7), 2.4);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(-0.07);
        ctx.scale(k, k);
        outlinedLines(ctx, fit, s.marker, 0, 0, {fill: s.accent, stroke: s.ink, strokeRatio: 0.2});
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  },
  'question-marks': {
    about: 'question marks pop up around a head one by one and wobble (confused)',
    length: 2.2, cover: false, text: '?',
    cues: [{t: 0.0, kind: 'pop'}, {t: 0.18, kind: 'pop'}, {t: 0.36, kind: 'pop'}],
    draw(ctx, t, s) {
      const rng = createRng(s.seed >>> 0);
      const cx = s.x * s.width, cy = s.y * s.height;
      const ex = exitK(t, s);
      const marks = [-1, 0, 1].map((i, n) => ({
        at: n * 0.18,
        x: cx + i * 270 * s.u * s.scale + rng.range(-30, 30) * s.u,
        y: cy - (i === 0 ? 300 : 210) * s.u * s.scale + rng.range(-25, 25) * s.u,
        size: (i === 0 ? 330 : 240) * s.u * s.scale,
        tilt: i * 0.25 + rng.range(-0.1, 0.1),
        phase: rng.range(0, Math.PI * 2),
      }));
      for (const m of marks) {
        if (t < m.at) continue;
        const k = outBack(seg(t, m.at, m.at + 0.22), 2.6) * ex;
        ctx.save();
        ctx.translate(m.x, m.y + Math.sin(t * 6 + m.phase) * 8 * s.u);
        ctx.rotate(m.tilt + Math.sin(t * 5 + m.phase) * 0.08);
        ctx.scale(k, k);
        blockLines(ctx, {size: m.size, lines: [s.text]}, s.family, 0, 0, {fill: s.accent, ink: s.ink});
        ctx.restore();
      }
    },
  },
  'record-scratch': {
    about: 'the freeze-frame moment: a white flash, a frame border and a typed "*record scratch*" label',
    length: 2.6, cover: false, text: '*record scratch*', text2: 'Yep. That\'s me.',
    cues: [{t: 0.0, kind: 'scratch'}, {t: 0.9, kind: 'click'}],
    draw(ctx, t, s) {
      const ex = exitK(t, s, 0.25);
      ctx.fillStyle = `rgba(255,255,255,${0.85 * Math.exp(-t * 14)})`;
      ctx.fillRect(0, 0, s.width, s.height);
      const b = 26 * s.u;
      ctx.globalAlpha = ex;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = b * 0.35;
      ctx.strokeRect(b, b, s.width - 2 * b, s.height - 2 * b);
      // The record: it is playing, the needle drags it back, and it stands still for the rest of the freeze.
      const R = Math.min(s.width, s.height) * 0.46, rx = s.width - R * 0.42, ry = s.height - R * 0.36;
      const jerk = 0.9 * Math.sin(Math.min(t, 0.42) / 0.42 * Math.PI * 1.5) * Math.exp(-t * 2.2) - 0.5 * outCubic(seg(t, 0, 0.42));
      ctx.save();
      ctx.translate(rx, ry + (1 - outBack(seg(t, 0, 0.18), 1.2)) * R * 0.7 + (1 - ex) * R * 0.6);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(-R * 0.03, R * 0.05, R * 1.02, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0d0d10';
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = Math.max(1, 1.6 * s.u);
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = `rgba(255,255,255,${i % 6 === 0 ? 0.02 : 0.09})`;
        ctx.beginPath(); ctx.arc(0, 0, R * (0.4 + 0.022 * i), 0, Math.PI * 2); ctx.stroke();
      }
      // Light stays where the lamp is; the label and the scratch turn with the record.
      const sheen = ctx.createConicGradient(-0.6, 0, 0);
      for (const [at, a] of [[0, 0], [0.07, 0.34], [0.14, 0], [0.5, 0], [0.57, 0.22], [0.64, 0], [1, 0]]) sheen.addColorStop(at, `rgba(255,255,255,${a})`);
      ctx.fillStyle = sheen;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.98, 0, Math.PI * 2); ctx.arc(0, 0, R * 0.36, 0, Math.PI * 2, true); ctx.fill();
      ctx.rotate(jerk);
      ctx.fillStyle = s.accent;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(s.accent, -0.45);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * 0.34, -2.6, -1.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * 0.34, 0.54, 1.74); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5 * s.u;
      ctx.beginPath();
      const drag = seg(t, 0.02, 0.2);
      for (let i = 0; i <= 12 * drag; i++) { const a = -2.5 + i * 0.035, rad = R * (0.96 - i * 0.043) + (i % 2 ? 9 : -9) * s.u; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
      ctx.stroke();
      ctx.fillStyle = '#0d0d10';
      ctx.beginPath(); ctx.arc(0, 0, R * 0.035, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // Keep the cue, then leave one second to read the whole line before the fade.
      const type = (text, at, perChar) => {
        if (!text || t < at) return '';
        const end = s.duration - 0.25 - 1;
        if (t >= end) return text;
        const chars = [...letters.segment(text)];
        const step = Math.min(perChar, (end - at) / chars.length);
        return text.slice(0, chars[Math.floor((t - at) / step)]?.index);
      };
      const box = (text, y, size, font, always, paper, ink, tilt) => {
        if (!text && !always) return;   // the first box shows its cursor block from frame 0
        ctx.font = `${size}px ${font}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const w = ctx.measureText(text).width;
        const x = s.width * 0.08;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(-20 * s.u, -size * 0.66, w + 56 * s.u, size * 1.56);
        ctx.fillStyle = paper;
        ctx.fillRect(-28 * s.u, -size * 0.8, w + 56 * s.u, size * 1.56);
        ctx.fillStyle = ink;
        ctx.fillText(text, 0, 0);
        ctx.restore();
      };
      const fit1 = fitText(ctx, s.text, s.mono, s.width * 0.8, 88 * s.u, 1);
      const fit2 = fitText(ctx, s.text2 || ' ', s.mono, s.width * 0.8, 76 * s.u, 1);
      box(type(s.text, 0.12, 0.035), s.safeBottom * s.height - 190 * s.u, fit1.size, s.mono, true, '#111114', '#ffffff', -0.03);
      box(type(s.text2 || '', 0.9, 0.04), s.safeBottom * s.height - 50 * s.u, fit2.size, s.mono, false, s.accent, '#111114', 0.015);
      ctx.globalAlpha = 1;
    },
  },
};

export const INSERT_NAMES = Object.keys(INSERTS);
