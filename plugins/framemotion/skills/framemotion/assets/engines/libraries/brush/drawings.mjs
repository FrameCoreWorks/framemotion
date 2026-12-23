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
    /** A pencil line that goes behind other shapes: only the parts outside every polygon of `behind` are drawn. */
    hidden(from, to, points, behind, options = {}) {
      const runs = []; let run = [];
      for (const p of smooth(points, options.curve === 0 ? 0 : 6)) { if (behind.some((q) => inside(p, q))) { if (run.length > 2) runs.push(run); run = []; } else run.push(p); }
      if (run.length > 2) runs.push(run);
      return runs.map((q) => this.line(from, to, thin(q), options));
    },
    /** Hatching inside a shape, revealed left to right. */
    hatch: (from, to, points, {gap = 8, angle = 35, colour = '#3b4a78', weight = 0.7} = {}) => ({from, to,
      draw: revealed((b) => { b.noFill(); b.noStroke(); b.hatchStyle('2B', colour, weight * u); b.hatch(gap * u, angle); b.polygon(points.map(at)); b.noHatch(); }, box(points))}),
  };
}

/** Points on a smooth (Catmull-Rom) curve through `points`; n = 0 only fills straight lines in. */
const smooth = (points, n) => points.flatMap((p1, i) => {
  if (i === points.length - 1) return [p1];
  const p0 = points[i - 1] ?? p1, p2 = points[i + 1], p3 = points[i + 2] ?? p2, m = n || 8;
  return Array.from({length: m}, (_, j) => { const t = j / m; return [0, 1].map((a) => n === 0 ? p1[a] + (p2[a] - p1[a]) * t
    : 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3)); });
});
const thin = (points) => points.filter((_, i) => i % 3 === 0 || i === points.length - 1);
const inside = ([x, y], poly) => poly.reduce((on, [ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length]; return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !on : on; }, false);
/** A pointed leaf from (x, y), `l` long, `w` wide, turned by `a` (0 = up), bent by `bend`; with its middle vein. */
const leaf = (x, y, l, w, a, bend = 0) => {
  const rib = Array.from({length: 9}, (_, i) => { const q = i / 8, t = a + bend * q; return [x + Math.sin(t) * l * q, y - Math.cos(t) * l * q, t]; });
  const side = (sgn) => rib.map(([px, py, t], i) => { const h = sgn * w * Math.sin(Math.PI * (i / 8) ** 0.8); return [px + Math.cos(t) * h, py + Math.sin(t) * h]; });
  return {shape: [...side(1), ...side(-1).reverse().slice(1)], rib: rib.slice(0, 8).map(([px, py]) => [px, py])};
};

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

/** The size of one drawing unit and half the page in units: the picture always reaches all four edges. */
const page = (w, h, tall) => { const u = Math.min(w / 540, h / tall); return {u, X: w / 2 / u, Y: h / 2 / u}; };

export const DRAWINGS = {
  /** A morning windowsill: a steaming cup and two pears on a checked cloth, a plant, hills behind the glass. */
  'still-life'({width: w, height: h}) {
    const {u, X, Y} = page(w, h, 800), T = tools(u, 0, 0), {line, paint, hatch} = T;
    const table = 176, top = -Y + 54, L = -X + 34, R = X - 34, sill = 4;
    const cup = [[-214, 18], [-210, 120], [-196, 184], [-166, 214], [-98, 214], [-66, 184], [-52, 120], [-48, 18]];
    const handleOut = [[-52, 48], [-10, 40], [16, 78], [4, 130], [-58, 152]], handleIn = [[-52, 72], [-20, 66], [-6, 86], [-14, 114], [-55, 128]];
    const big = pear(112, 140, 78, 0.1), small = pear(208, 170, 52, -0.22), pot = [[34, 34], [44, 128], [136, 128], [148, 34]];
    const leaves = [[84, 34, 210, 25, -0.1, -0.25], [80, 34, 178, 24, -0.55, -0.5], [92, 34, 188, 25, 0.35, 0.45], [74, 36, 140, 22, -1.0, -0.6], [104, 36, 146, 22, 0.85, 0.7], [90, 34, 128, 20, 0.12, 0.3]].map((a) => leaf(...a));
    const front = [cup, big, small], behind = [...front, pot, ...leaves.map((q) => q.shape)];
    const hill = (y, a, k, f) => Array.from({length: 17}, (_, i) => { const x = L + (R - L) * i / 16; return [x, y - a * Math.sin(x / k + f) - 8 * Math.sin(x / 31 + f)]; });
    const far = hill(-130, 34, 120, 0.6), near = hill(-72, 24, 95, 2.4);
    const checks = [];
    for (let i = 0; i < 3; i++) checks.push(paint(0.5 + 0.03 * i, 0.68 + 0.03 * i, [[-X - 10, 236 + i * 62], [X + 10, 232 + i * 62], [X + 10, 258 + i * 66], [-X - 10, 262 + i * 66]], '#5b83b5', 95, 0.05));
    for (let i = -3; i <= 3; i++) checks.push(paint(0.52 + 0.02 * (i + 3), 0.7 + 0.02 * (i + 3), [[i * 88 - 14, 218], [i * 88 + 14, 218], [i * 116 + 20, Y + 10], [i * 116 - 20, Y + 10]], '#5b83b5', 80, 0.05));
    return {paper: '#f6f1e8', items: [
      paint(0.2, 0.42, [[L, top], [R, top], [R, -90], [L, -80]], '#7db4d2', 125, 0.05),
      paint(0.24, 0.44, ring(-120, top + 118, 44, 44), '#f4a94c', 150, 0.1),
      paint(0.26, 0.46, [[L + 6, -230], [R - 6, -250], [R - 6, -130], [L + 6, -120]], '#f7b98a', 90, 0.12),
      paint(0.3, 0.5, [...far, ...[...near].reverse()], '#8fae8a', 135, 0.05),
      paint(0.34, 0.54, [...near, [R, sill], [L, sill]], '#6f9a62', 150, 0.05),
      paint(0.34, 0.54, [[-X - 10, sill + 6], [X + 10, sill + 2], [X + 10, table + 40], [-X - 10, table + 44]], '#d9b48a', 95, 0.06),
      ...checks,
      paint(0.4, 0.6, cup, '#cf5236', 190, 0.05), paint(0.44, 0.62, [[-100, 24], [-52, 24], [-60, 150], [-74, 190], [-104, 206]], '#8a2c22', 110, 0.2),
      paint(0.44, 0.62, [...handleOut, ...[...handleIn].reverse()], '#cf5236', 190, 0.03),
      paint(0.46, 0.62, ring(-131, 18, 80, 16), '#4a2a1c', 210, 0.03),
      ...leaves.flatMap((q, i) => [paint(0.42 + 0.025 * i, 0.58 + 0.025 * i, q.shape, ['#3f7a4e', '#4f8f56', '#356b4c'][i % 3], 175, 0.05)]),
      paint(0.44, 0.62, pot, '#c98a5a', 170, 0.05), paint(0.48, 0.66, [[104, 40], [146, 40], [134, 124], [108, 126]], '#7d4a30', 100, 0.15),
      paint(0.48, 0.66, big, '#a9b93a', 190, 0.05), paint(0.54, 0.72, pear(132, 160, 46, 0.05), '#d9762e', 105, 0.25),
      paint(0.52, 0.7, small, '#e0b23a', 190, 0.05), paint(0.58, 0.74, ring(222, 186, 26, 24), '#c8553a', 95, 0.3),
      paint(0.56, 0.72, [[-200, 212], [-60, 212], [20, 232], [-120, 240]], '#5a5f86', 120, 0.2), paint(0.58, 0.74, [[60, 212], [250, 214], [X, 236], [120, 238]], '#5a5f86', 120, 0.2),
      hatch(0.62, 0.8, [[-104, 40], [-58, 40], [-68, 170], [-102, 200]], {gap: 7, angle: 62, colour: '#5c1c14', weight: 0.7}),
      hatch(0.64, 0.82, [[60, 214], [246, 216], [262, 236], [110, 236]], {gap: 7, angle: 30, colour: '#3b4a78', weight: 0.7}),
      hatch(0.62, 0.8, [[-196, 214], [-66, 214], [6, 232], [-120, 236]], {gap: 7, angle: 30, colour: '#3b4a78', weight: 0.7}),
      // the window, then everything in front of it
      ...[[L, top, L, sill], [R, top, R, sill], [L + 12, top + 12, L + 12, sill], [R - 12, top + 12, R - 12, sill], [-6, top + 12, -6, sill], [6, top + 12, 6, sill]].flatMap(([a, b, c, d], i) =>
        T.hidden(0.0 + 0.01 * i, 0.14 + 0.01 * i, Array.from({length: 24}, (_, j) => [a + 1.2 * Math.sin(j * 1.3 + i), b + (d - b) * j / 23]), behind, {weight: i < 2 ? 1.7 : 1.1, down: true})),
      ...[[top, 1.7], [top + 12, 1.1], [-206, 1.1], [-196, 1.1]].flatMap(([y, weight]) => T.hidden(0.02, 0.16, Array.from({length: 20}, (_, j) => [L + (R - L) * j / 19, y + 1.2 * Math.sin(j * 1.1 + y)]), behind, {weight})),
      ...[sill, sill + 10].flatMap((y) => T.hidden(0.06, 0.18, Array.from({length: 20}, (_, j) => [-X + 2 * X * j / 19, y + Math.sin(j)]), front.concat([pot]), {weight: 1.6})),
      ...T.hidden(0.1, 0.24, far, behind, {weight: 0.9}), ...T.hidden(0.12, 0.26, near, behind, {weight: 1.1}),
      line(0.12, 0.26, cup, {weight: 1.9, down: true}), line(0.18, 0.28, ring(-131, 18, 83, 18), {weight: 1.6}), line(0.2, 0.3, handleOut, {weight: 1.8}), line(0.22, 0.3, handleIn, {weight: 1.3}),
      ...T.hidden(0.16, 0.28, [...pot, pot[0]], [big, small, cup], {weight: 1.6, curve: 0, down: true}),
      ...leaves.flatMap((q, i) => [...T.hidden(0.2 + 0.02 * i, 0.32 + 0.02 * i, q.shape, [...front, pot, ...leaves.slice(i + 1).map((o) => o.shape)], {weight: 1.3, down: true}),
        ...T.hidden(0.26 + 0.02 * i, 0.36 + 0.02 * i, q.rib, [...front, pot, ...leaves.slice(i + 1).map((o) => o.shape)], {weight: 0.8, down: true})]),
      ...T.hidden(0.26, 0.4, big, [small], {weight: 1.8, down: true}), line(0.34, 0.4, [[126, 16], [129, -4], [140, -22]], {weight: 2.4, down: true}),
      line(0.3, 0.44, small, {weight: 1.7, down: true}), line(0.38, 0.44, [[190, 88], [186, 74], [176, 62]], {weight: 2.1, down: true}),
      ...[-176, -134, -92].map((x, i) => line(0.68 + 0.03 * i, 0.82 + 0.015 * i, Array.from({length: 9}, (_, j) => [x + (9 + 2 * j) * Math.sin(j * 0.85 + i), -8 - j * 24]), {pencil: 'HB', weight: 1.6, colour: '#fbf7ee', down: true})),
    ]};
  },
  /** Evening by a mountain lake: snow peaks, a cabin with a lit window, its reflection, tall pines in front. */
  landscape({width: w, height: h}) {
    const {u, X, Y} = page(w, h, 800), T = tools(u, 0, 0), {line, paint, hatch} = T, n = 40;
    const jag = (q, s) => Math.abs(((q * 7 + s) % 2 + 2) % 2 - 1);
    const range = (y, tall, s, rough) => Array.from({length: n + 1}, (_, i) => { const q = i / n * 2 * X / 540; return [-X - 6 + (2 * X + 12) * i / n, y - tall * (0.72 * jag(q * 0.42, s) ** 0.9 + 0.2 * jag(q * 1.9, s * 2.3) + rough * jag(q * 5.3, s))]; });
    const shore = 96, peaks = range(-50, 290, 0.35, 0.09), hills = range(20, 110, 1.1, 0.06), bank = range(shore - 6, 34, 0.2, 0.05);
    const strip = (a, b) => [...a, ...[...b].reverse()];
    // snow hangs from the ridge: deep on the summits, thin on the saddles, with a torn lower edge
    const high = Math.min(...peaks.map((p) => p[1])), snow = strip(peaks, peaks.map(([x, y], i) => [x, y + Math.max(2, (1 - (y - high) / 190) * 78) * (0.65 + 0.5 * (i % 2))]));
    const pine = (x, y, s, tiers = 6) => { const side = (sg) => Array.from({length: tiers}, (_, j) => { const q = (j + 1) / tiers, wd = 11 + 48 * q; return [[x + sg * wd * s, y - (1 - q) * 210 * s - 4 * s], [x + sg * wd * 0.5 * s, y - (1 - q) * 210 * s - 12 * s]]; }).flat();
      return {crown: [[x, y - 232 * s], ...side(1).slice(0, -1), ...side(-1).slice(0, -1).reverse(), [x, y - 232 * s]]}; };
    const pines = [pine(-X + 56, Y - 120, 1.9), pine(-X + 158, Y - 84, 1.25), pine(X - 60, Y - 96, 2.15), pine(X - 168, Y - 58, 1.05)], small = [-150, -116, -84, 132, 160].map((x, i) => pine(x, shore - 2, [0.32, 0.42, 0.3, 0.44, 0.33][i], 4));
    const crowns = pines.map((p) => p.crown), wall = [[-14, 92], [-14, 54], [58, 54], [58, 92]], roof = [[-26, 56], [4, 22], [46, 22], [70, 56]], hut = [wall, roof], sunX = 92, sunY = -Y + 150;
    const ground = [[-X - 10, Y - 150], [-X + 90, Y - 132], [-60, Y - 84], [40, Y - 70], [X - 120, Y - 92], [X + 10, Y - 128], [X + 10, Y + 10], [-X - 10, Y + 10]];
    const flip = (points, k = 0.82) => points.map(([x, y], i) => [x + 3 * Math.sin(i * 2.1), shore + (shore - y) * k + 6]);
    const ripples = Array.from({length: 11}, (_, i) => { const y = shore + 22 + i * (Y - shore - 60) / 10, l = 40 + 13 * i, x = 130 * Math.sin(i * 2.4); return T.hidden(0.62 + 0.012 * i, 0.76 + 0.012 * i, Array.from({length: 9}, (_, j) => [x - l + 2 * l * j / 8, y + 2.2 * Math.sin(j * 1.7 + i)]), crowns, {pencil: 'HB', weight: 1.2, colour: '#3d5f7c'}); }).flat();
    return {paper: '#f7f2e7', items: [
      paint(0.14, 0.4, [[-X - 10, -Y - 10], [X + 10, -Y - 10], [X + 10, -Y + 230], [-X - 10, -Y + 250]], '#5f86b8', 125, 0.12),
      paint(0.18, 0.42, [[-X - 10, -Y + 170], [X + 10, -Y + 130], [X + 10, -110], [-X - 10, -100]], '#f29a6b', 80, 0.35),
      paint(0.22, 0.44, [[-X - 10, -210], [X + 10, -230], [X + 10, -40], [-X - 10, -30]], '#f7c56a', 85, 0.3),
      paint(0.24, 0.42, ring(sunX, sunY, 38, 38), '#e8523a', 190, 0.05),
      paint(0.28, 0.5, strip(peaks, hills), '#7d86b4', 160, 0.04), paint(0.32, 0.52, strip(peaks.map(([x, y], i) => [x, y + 40 + 22 * (i % 3)]), hills), '#4f5c93', 95, 0.12),
      paint(0.36, 0.56, strip(hills, bank), '#4b7a80', 170, 0.05), paint(0.4, 0.58, [...bank, [X + 6, shore + 4], [-X - 6, shore + 4]], '#2f5a4c', 190, 0.05),
      paint(0.4, 0.6, [[-X - 10, shore + 4], [X + 10, shore + 4], [X + 10, Y + 10], [-X - 10, Y + 10]], '#5c93b5', 130, 0.06),
      paint(0.44, 0.64, [...flip(hills, 0.7), [X, shore + 6], [-X, shore + 6]], '#2f5f77', 120, 0.12),
      ...Array.from({length: 7}, (_, i) => paint(0.46 + 0.02 * i, 0.64 + 0.02 * i, ring(sunX - 60 + 9 * Math.sin(i * 2.3), shore + 40 + i * 24, 34 - 2.5 * i + 8 * (i % 2), 5.5), '#ea7a45', 150, 0.12)),
      paint(0.44, 0.6, wall, '#8a4a30', 210, 0.02), paint(0.46, 0.62, roof, '#3a2b34', 220, 0.02), paint(0.5, 0.66, flip(wall), '#6b3f34', 110, 0.1),
      ...small.map((p, i) => paint(0.44 + 0.01 * i, 0.6 + 0.01 * i, p.crown, '#1f4a3c', 210, 0.03)),
      ...pines.map((p, i) => paint(0.52 + 0.03 * i, 0.7 + 0.03 * i, p.crown, ['#1d4438', '#2a5a45', '#1a3d36', '#2f6249'][i], 230, 0.03)),
      paint(0.6, 0.76, ground, '#1c3d31', 240, 0.05),
      ...T.hidden(0.0, 0.18, peaks, [...hut, ...crowns], {weight: 1.7, curve: 0}), ...T.hidden(0.12, 0.3, snow.slice(n + 1), [...hut, ...crowns], {weight: 0.8, curve: 0.05, colour: '#5a628c'}),
      ...T.hidden(0.08, 0.24, hills, [...hut, ...crowns], {weight: 1.4, curve: 0.05}), ...T.hidden(0.14, 0.26, [[-X, shore + 2], [-X / 2, shore + 5], [0, shore + 2], [X / 2, shore + 5], [X, shore + 2]], crowns, {weight: 1.6}),
      line(0.16, 0.26, ring(sunX, sunY, 40, 40), {weight: 1.2}), line(0.2, 0.3, [...wall, wall[0]], {weight: 1.5, curve: 0}), line(0.22, 0.32, [...roof, roof[0]], {weight: 1.7, curve: 0}),
      ...small.flatMap((p, i) => T.hidden(0.24 + 0.01 * i, 0.34 + 0.01 * i, p.crown, [...hut, ...crowns], {weight: 0.9, curve: 0, down: true})),
      ...pines.flatMap((p, i) => [...T.hidden(0.26 + 0.03 * i, 0.44 + 0.03 * i, p.crown, [...crowns.filter((_, j) => j > i), ground], {weight: 1.6, curve: 0, down: true})]),
      ...ripples,
      hatch(0.64, 0.82, strip(hills.slice(24), bank.slice(24)), {gap: 8, angle: 50, colour: '#1f3f4a', weight: 0.7}),
    ]};
  },
};
