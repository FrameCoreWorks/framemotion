// Ready drawings (ours) for the p5.brush engine. Each returns the paper colour and items; an item
// is drawn from `from` to `to` (fractions of the film) with k going 0 to 1. Strokes are revealed by a
// clip that grows with k, so the stroke itself is always drawn whole and its grain stays put; colour
// comes in as paint that gets stronger. Everything is done by 0.85, so the finished drawing holds.
// The canvas has its origin in the middle, like p5's WEBGL mode.

/** A stroke revealed left to right (or top to bottom) through a growing clip. */
function revealed(drawStroke, box, vertical = false) {
  return (b, k) => {
    const [x1, y1, x2, y2] = box;
    b.clip(vertical ? [x1, y1, x2, y1 + (y2 - y1) * k] : [x1, y1, x1 + (x2 - x1) * k, y2]);
    drawStroke(b);
    b.noClip();
  };
}

const INK = '#2f2a26';

/** Pencil and paint in the drawing's own units: u is one unit in pixels, x0 and y0 its origin. */
function tools(u, x0 = 0, y0 = 0) {
  const at = ([x, y]) => [x0 + x * u, y0 + y * u];
  const box = (points, pad = 14) => {
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    return [...at([Math.min(...xs) - pad, Math.min(...ys) - pad]), ...at([Math.max(...xs) + pad, Math.max(...ys) + pad])];
  };
  return {
    /** A pencil line through the points; drawn left to right, or top to bottom with `down`. */
    line: (from, to, points, {pencil = '2B', weight = 1.3, colour = INK, curve = 0.5, down = false} = {}) => ({from, to,
      draw: revealed((b) => { b.noFill(); b.set(pencil, colour, weight * u); b.spline(points.map(at), curve); }, box(points), down)}),
    /** A watercolour shape: the paint gets stronger as k grows. */
    paint: (from, to, points, colour, strength = 120, bleed = 0.12) => ({from, to, draw: (b, k) => {
      b.noStroke(); b.fill(colour, strength * k); b.fillBleed(bleed); b.fillTexture(0.45, 0.35);
      b.polygon(points.map(at)); b.noFill();
    }}),
    /** Hatching inside a shape, revealed left to right. */
    hatch: (from, to, points, {gap = 8, angle = 35, colour = '#3b4a78', weight = 0.7} = {}) => ({from, to,
      draw: revealed((b) => { b.noFill(); b.noStroke(); b.hatchStyle('2B', colour, weight * u); b.hatch(gap * u, angle); b.polygon(points.map(at)); b.noHatch(); }, box(points))}),
  };
}

const ring = (cx, cy, rx, ry, n = 28, from = 0, to = 2 * Math.PI) =>
  Array.from({length: n + 1}, (_, i) => { const a = from + (to - from) * i / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });

/** A pear's outline: a round belly that narrows into a rounded neck. */
const pear = (cx, cy, r, lean = 0) => {
  const smooth = (x) => { const c = Math.min(Math.max(x, 0), 1); return c * c * (3 - 2 * c); };
  const half = (y) => {   // half the width at height y (1 = bottom, -1.6 = top), in belly radii
    const belly = y > -1 ? Math.sqrt(1 - y * y) : 0, neck = 0.4 * Math.sqrt(Math.max(0, 1 - Math.max(0, (-1.2 - y) / 0.4) ** 2));
    const q = smooth((y + 1.15) / 0.95);
    return y > -0.2 ? belly : neck + (0.98 - neck) * q;
  };
  const ys = Array.from({length: 19}, (_, i) => -0.3 - 1.3 * Math.cos(Math.PI * i / 18));
  const side = (sign) => ys.map((y) => [cx + sign * r * half(y) + lean * r * Math.max(0, -y), cy + r * y]);
  return [...side(1), ...side(-1).reverse()];
};

export const DRAWINGS = {
  /** A steaming cup and two pears on a table: pencil lines, watercolour, hatched shadows. */
  'still-life'({width: w, height: h}) {
    const {line, paint, hatch} = tools(Math.min(w / 540, h / 620), 0, Math.min(60, h * 0.05));
    const cup = [[-205, -70], [-200, 40], [-184, 108], [-150, 140], [-90, 140], [-56, 108], [-40, 40], [-35, -70]];
    const handle = [[-40, -36], [2, -46], [24, -10], [10, 42], [-48, 66]];
    const big = pear(96, 58, 82, 0.12), small = pear(196, 92, 50, -0.25);
    const table = 146;
    return {paper: '#f6f1e8', items: [
      paint(0.42, 0.62, [[-262, table - 8], [262, table - 12], [256, table + 96], [-250, table + 104]], '#c79a6b', 70, 0.2),
      paint(0.34, 0.56, [[-250, -250], [40, -268], [250, -240], [240, -20], [-20, -40], [-255, -20]], '#9fc3cf', 48, 0.35),
      paint(0.4, 0.6, cup, '#c4573a', 150, 0.08),
      paint(0.46, 0.64, ring(-120, -70, 82, 17), '#5a3524', 170, 0.04),
      paint(0.44, 0.66, big, '#a9b43c', 150, 0.1),
      paint(0.52, 0.72, pear(74, 82, 44, 0.05), '#d9a13a', 95, 0.2),
      paint(0.5, 0.7, small, '#cfae3e', 150, 0.1),
      hatch(0.6, 0.8, [[-196, table + 2], [30, table + 2], [66, table + 34], [-150, table + 34]]),
      hatch(0.64, 0.84, [[40, table + 2], [236, table + 2], [262, table + 30], [84, table + 34]]),
      hatch(0.6, 0.8, [[-92, -40], [-48, -40], [-60, 96], [-96, 126]], {gap: 7, angle: 60, colour: '#7a2c1c', weight: 0.6}),
      line(0.0, 0.14, [[-262, table], [-90, table - 3], [80, table + 2], [262, table - 2]], {weight: 1.6}),
      line(0.05, 0.2, cup, {weight: 1.7, down: true}),
      line(0.12, 0.24, ring(-120, -70, 85, 19), {weight: 1.4}),
      line(0.18, 0.28, handle, {weight: 1.7}), line(0.2, 0.3, [[-41, -14], [-8, -22], [2, -4], [-6, 24], [-45, 38]], {weight: 1.2}),
      line(0.2, 0.36, big, {weight: 1.6, down: true}), line(0.3, 0.36, [[112, -72], [115, -96], [126, -118]], {weight: 2, down: true}),
      line(0.28, 0.42, small, {weight: 1.5, down: true}), line(0.36, 0.42, [[177, 13], [174, -2], [165, -14]], {weight: 1.8, down: true}),
      paint(0.66, 0.78, [[126, -120], [160, -146], [196, -138], [166, -116]], '#5f8a4a', 140, 0.08),
      line(0.36, 0.44, [[126, -120], [158, -144], [196, -138], [164, -116], [126, -120]], {weight: 1.2}),
      ...[-158, -120, -82].map((x, i) => line(0.66 + 0.04 * i, 0.8 + 0.02 * i, [[x, -106], [x + 13, -138], [x - 10, -172], [x + 9, -208], [x - 2, -236]],
        {pencil: 'HB', weight: 1.1, colour: '#8d8a86'})),
    ]};
  },
  /** Mountains over a lake with pines and a low sun: loose watercolour, then pencil. */
  landscape({width: w, height: h}) {
    const u = Math.min(w, h) / 540, half = w / 2 / u - 24;
    const {line, paint, hatch} = tools(u, 0, h * 0.02);
    const ridge = (y, tall, seed) => Array.from({length: 23}, (_, i) => {
      const q = i / 22;
      return [-half + 2 * half * q, y - tall * (0.55 * Math.abs(Math.sin(q * 5.2 + seed)) + 0.33 * Math.abs(Math.sin(q * 11.7 + 2 * seed)))];
    });
    const back = ridge(-10, 190, 0.7), front = ridge(40, 110, 2.6), shore = 70, end = 250;
    const under = (points, y) => [...points, [half, y], [-half, y]];
    const pine = (x, y, s) => ({crown: [[x, y - 120 * s], [x + 16 * s, y - 84 * s], [x + 9 * s, y - 84 * s], [x + 27 * s, y - 46 * s], [x + 15 * s, y - 46 * s], [x + 36 * s, y - 6 * s],
      [x - 36 * s, y - 6 * s], [x - 15 * s, y - 46 * s], [x - 27 * s, y - 46 * s], [x - 9 * s, y - 84 * s], [x - 16 * s, y - 84 * s], [x, y - 120 * s]], trunk: [[x, y - 8 * s], [x, y + 14 * s]]});
    const pines = [pine(-half + 60, 104, 1.5), pine(-half + 118, 92, 1.05), pine(half - 70, 112, 1.7)];
    return {paper: '#f7f2e7', items: [
      paint(0.2, 0.45, [[-half, -330], [half, -340], [half, -120], [-half, -110]], '#8fb7cf', 62, 0.3),
      paint(0.26, 0.5, [[-half, -170], [half, -180], [half, -40], [-half, -30]], '#f0b27a', 62, 0.3),
      paint(0.3, 0.48, ring(half * 0.28, -186, 40, 40), '#e8633a', 170, 0.06),
      paint(0.34, 0.56, under(back, 40), '#7f8fb8', 110, 0.08),
      paint(0.42, 0.62, under(front, shore), '#4f7f79', 130, 0.08),
      paint(0.48, 0.68, [[-half, shore], [half, shore], [half, end], [-half, end + 6]], '#6fa3bd', 85, 0.15),
      paint(0.56, 0.72, [[half * 0.28 - 26, shore + 8], [half * 0.28 + 26, shore + 8], [half * 0.28 + 40, end - 20], [half * 0.28 - 44, end - 26]], '#f0a070', 70, 0.25),
      ...pines.map((p, i) => paint(0.56 + 0.04 * i, 0.74 + 0.03 * i, p.crown, '#2f5d46', 165, 0.06)),
      line(0.0, 0.2, back, {weight: 1.5, curve: 0.1}), line(0.1, 0.3, front, {weight: 1.5, curve: 0.1}),
      line(0.2, 0.32, [[-half, shore], [-60, shore + 3], [90, shore - 2], [half, shore + 1]], {weight: 1.5}),
      line(0.22, 0.34, ring(half * 0.28, -186, 42, 42), {weight: 1.2}),
      ...pines.flatMap((p, i) => [line(0.3 + 0.04 * i, 0.44 + 0.04 * i, p.crown, {weight: 1.3, curve: 0, down: true}), line(0.42, 0.5, p.trunk, {weight: 2.4, down: true})]),
      ...[100, 128, 160, 200].map((y, i) => line(0.6 + 0.04 * i, 0.74 + 0.03 * i, [[-half * (0.5 - 0.1 * i), y], [0, y + 3], [half * (0.3 + 0.13 * i), y - 1]], {pencil: 'HB', weight: 1, colour: '#40607a'})),
      hatch(0.64, 0.84, under(front.slice(12), shore), {gap: 9, angle: 50, colour: '#24433f', weight: 0.6}),
    ]};
  },
};
