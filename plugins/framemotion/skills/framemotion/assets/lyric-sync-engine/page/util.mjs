// Lyric-sync engine: small maths helpers. Every value is a pure function of time.
//
// Adapted from mexicat/pdoom-video, app/src/engine/util.ts at fa164b74fd0b26a99375715b619c55b4a0fb3d05
// (MIT License, Copyright (c) 2026 Giacomo Magnanini; full text in ../LICENSE).
// Changed for FrameMotion: TypeScript to JavaScript, only the helpers this engine uses.

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const ease = {
  linear: (t) => t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  outBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
};

/** Clamped eased progress of x through [a, b]. */
export const prog = (x, a, b, fn = ease.linear) => fn(clamp((x - a) / (b - a)));

/** Exponential decay after an event at t0: 1 at t0, half-life hl seconds, 0 before. */
export const pulse = (t, t0, hl = 0.12) => (t < t0 ? 0 : Math.pow(0.5, (t - t0) / hl));

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Cumulative arc lengths of a polyline. */
export function polylineLengths(pts) {
  const L = new Float32Array(pts.length);
  for (let i = 1; i < pts.length; i++) L[i] = L[i - 1] + dist(pts[i - 1], pts[i]);
  return L;
}

/** Linear-light RGB from #rrggbb (sRGB decode), for GL uniforms. */
export function hexToLinear(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
}

/** CSS rgba() from #rrggbb and an alpha. */
export function rgba(hex, a = 1) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
