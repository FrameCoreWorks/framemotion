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
  const words = String(text).split(/\s+/).filter(Boolean);
  for (let size = Math.round(maxSize); size >= 12; size -= Math.max(1, Math.round(size * 0.04))) {
    ctx.font = `${size}px ${family}`;
    const lines = [];
    let line = '';
    let fits = true;
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (ctx.measureText(next).width <= maxWidth) { line = next; continue; }
      if (!line) { fits = false; break; }   // one word wider than the box: try a smaller size
      lines.push(line);
      line = w;
    }
    if (line) lines.push(line);
    if (fits && lines.length <= maxLines) return {size, lines};
  }
  ctx.font = `12px ${family}`;
  return {size: 12, lines: [String(text)]};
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

/** Rays from a point to beyond the frame, as filled thin wedges (anime focus or speed lines). */
function focusLines(ctx, s, cx, cy, {count, inner, alpha, rng, color}) {
  const far = Math.hypot(s.width, s.height);
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng.range(-0.6, 0.6) * (Math.PI / count);
    const spread = rng.range(0.004, 0.018);
    const start = inner * rng.range(0.85, 1.6);
    ctx.globalAlpha = alpha * rng.range(0.55, 1);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * start, cy + Math.sin(a) * start);
    ctx.lineTo(cx + Math.cos(a - spread) * far, cy + Math.sin(a - spread) * far);
    ctx.lineTo(cx + Math.cos(a + spread) * far, cy + Math.sin(a + spread) * far);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A frame-stepped random stream: the same seed and frame step always give the same numbers. */
const stepRng = (s, t, perSecond) => createRng(((s.seed >>> 0) + Math.floor(t * perSecond + 1e-6) * 7919) >>> 0);

/** The exit every insert shares: a quick shrink and fade over its last `out` seconds. */
const exitK = (t, s, out = 0.18) => 1 - inCubic(seg(t, s.duration - out, s.duration));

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
        focusLines(ctx, s, cx, cy, {count: 64, inner: 360 * s.u, alpha: 0.55 * ex * clamp(k), rng: stepRng(s, t, 12), color: s.ink});
      }
      const fit = fitText(ctx, s.text, s.family, s.width * 0.84, 230 * s.u, 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.06);
      ctx.scale(scale * (0.6 + 0.4 * ex), scale * (0.6 + 0.4 * ex));
      ctx.globalAlpha = clamp(seg(t, 0, 0.05)) * ex;
      outlinedLines(ctx, fit, s.family, 0, 0, {fill: s.accent, stroke: s.ink, strokeRatio: 0.16});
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
      const lines = [[s.text, 0, s.safeTop + 0.06], [s.text2, 0.7, s.safeBottom - 0.07]];
      for (const [text, at, y] of lines) {
        if (!text || t < at) continue;
        const k = outBack(seg(t, at, at + 0.22), 2.2);
        const fit = fitText(ctx, text.toUpperCase(), s.family, s.width * 0.88, 150 * s.u, 2);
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
      const g = ctx.createRadialGradient(s.width / 2, s.height / 2, 0, s.width / 2, s.height / 2, Math.hypot(s.width, s.height) / 2);
      g.addColorStop(0, s.cardLight);
      g.addColorStop(1, s.cardDark);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s.width, s.height);
      // Rays turn slowly: their angle is a function of t, so any frame order gives the same picture.
      ctx.save();
      ctx.translate(s.width / 2, s.height / 2);
      ctx.rotate(t * 0.35);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      const far = Math.hypot(s.width, s.height);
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
      const k = outBack(seg(t, 0.12, 0.45), 2.0) * exitK(t, s, 0.22);
      const fit = fitText(ctx, s.text, s.family, s.width * 0.82, 210 * s.u, 3);
      ctx.save();
      ctx.translate(s.width / 2, s.height * lerp(s.safeTop, s.safeBottom, 0.5));
      ctx.rotate(-0.04 + 0.02 * Math.sin(t * 3));
      ctx.scale(k, k);
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowOffsetY = 14 * s.u;
      outlinedLines(ctx, fit, s.family, 0, 0, {fill: s.cardInk, stroke: s.ink, strokeRatio: 0.1});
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
      focusLines(ctx, s, cx, cy, {count: 90, inner, alpha: 0.9 * k, rng: stepRng(s, t, 15), color: s.lines});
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
      ctx.globalAlpha = ex;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          const v = rows[r][c];
          if (v === '0') continue;
          ctx.fillStyle = v === '2' ? '#ffffff' : '#000000';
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
      const fit = fitText(ctx, s.text, s.marker, s.width * 0.6, 120 * s.u, 2);
      ctx.font = `${fit.size}px ${s.marker}`;
      const half = Math.max(...fit.lines.map((l) => ctx.measureText(l).width)) / 2 + fit.size * 0.2;
      const margin = s.width * 0.06;
      const lx = clamp(tx + (right ? 1 : -1) * 300 * s.u, margin + half, s.width - margin - half);
      const ly = clamp(ty - 420 * s.u, s.safeTop * s.height + 80 * s.u, s.safeBottom * s.height);
      const draw = outCubic(seg(t, 0.0, 0.4));
      const sx = lx, sy = ly + fit.lines.length * fit.size * 0.55 + 24 * s.u, ex2 = tx + (right ? -1 : 1) * -30 * s.u, ey = ty - 70 * s.u;
      const mx = (sx + ex2) / 2 + (right ? -1 : 1) * 160 * s.u, my = (sy + ey) / 2;
      const q = (k) => [(1 - k) ** 2 * sx + 2 * (1 - k) * k * mx + k * k * ex2, (1 - k) ** 2 * sy + 2 * (1 - k) * k * my + k * k * ey];
      ctx.globalAlpha = ex;
      ctx.strokeStyle = s.accent;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 16 * s.u;
      ctx.beginPath();
      const n = 40;
      for (let i = 0; i <= Math.round(n * draw); i++) {
        const [x, y] = q(i / n);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (draw >= 1) {
        const [ax, ay] = q(1), [bx, by] = q(0.9);
        const a = Math.atan2(ay - by, ax - bx);
        ctx.beginPath();
        for (const side of [-1, 1]) {
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax - Math.cos(a + side * 0.55) * 60 * s.u, ay - Math.sin(a + side * 0.55) * 60 * s.u);
        }
        ctx.stroke();
      }
      if (t >= 0.45) {
        const k = outBack(seg(t, 0.45, 0.7), 2.4);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(-0.07);
        ctx.scale(k, k);
        outlinedLines(ctx, fit, s.marker, 0, 0, {fill: s.accent, stroke: '#ffffff', strokeRatio: 0.12});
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
        x: cx + i * 230 * s.u * s.scale + rng.range(-30, 30) * s.u,
        y: cy - (i === 0 ? 300 : 210) * s.u * s.scale + rng.range(-25, 25) * s.u,
        size: (i === 0 ? 260 : 190) * s.u * s.scale,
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
        outlinedLines(ctx, {size: m.size, lines: [s.text]}, s.family, 0, 0, {fill: s.accent, stroke: s.ink, strokeRatio: 0.12});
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
      const type = (text, at, perChar) => text.slice(0, Math.floor(clamp((t - at) / perChar, 0, text.length)));
      const box = (text, y, size, font, always = false) => {
        if (!text && !always) return;   // the first box shows its cursor block from frame 0
        ctx.font = `${size}px ${font}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const w = ctx.measureText(text).width;
        const x = s.width * 0.08;
        ctx.fillStyle = 'rgba(0,0,0,0.78)';
        ctx.fillRect(x - 18 * s.u, y - size * 0.75, w + 36 * s.u, size * 1.5);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(text, x, y);
      };
      const fit1 = fitText(ctx, s.text, s.mono, s.width * 0.8, 64 * s.u, 1);
      const fit2 = fitText(ctx, s.text2 || ' ', s.mono, s.width * 0.8, 56 * s.u, 1);
      box(type(s.text, 0.12, 0.035), s.safeBottom * s.height - 120 * s.u, fit1.size, s.mono, true);
      box(type(s.text2 || '', 0.9, 0.04), s.safeBottom * s.height - 20 * s.u, fit2.size, s.mono);
      ctx.globalAlpha = 1;
    },
  },
};

export const INSERT_NAMES = Object.keys(INSERTS);
