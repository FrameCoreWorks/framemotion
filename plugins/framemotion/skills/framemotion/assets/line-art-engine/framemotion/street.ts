// FrameMotion's street for the walker example (original FrameCore Works code, Apache-2.0; the example itself is
// upstream's and stays as it is). The camera walks with the man past a row of inked houses on a wash of autumn light.
import { el, pen, shape, blot, paint, f, INK, type Vec } from '../lib/ink.ts';
import { gait } from '../lib/gait.ts';

const W = 480, H = 240, GROUND = 196, SCALE = 1.25, HOLD = 196, LEN = 1080;
const svg = document.querySelector('#stage svg') as SVGSVGElement;
const fig = svg.querySelector('g[style*="cursor"]') as SVGGElement;
const scene = fig.parentElement as unknown as SVGGElement;
for (const n of [...scene.children]) if (n !== fig) (n as SVGElement).style.display = 'none';
const defs = svg.querySelector('defs')!;
let s = 71; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 6; i++) rnd();
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

const stops = (id: string, tag: 'linearGradient' | 'radialGradient', at: Record<string, string | number>, list: [string, string, number][]) => {
  const g = el(tag, { id, ...at }, defs); for (const [offset, c, o] of list) el('stop', { offset, 'stop-color': c, 'stop-opacity': o }, g); return `url(#${id})`;
};
// a pen line that is never quite straight
const hand = (pts: Vec[], close = false) => pts.map((p, i) => {
  if (!i) return `M${f(p[0])} ${f(p[1])}`; const q = pts[i - 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]), k = Math.min(.7, l * .012);
  return `Q${f((p[0] + q[0]) / 2 + (rnd() - .5) * k * 2)} ${f((p[1] + q[1]) / 2 + (rnd() - .5) * k * 2)} ${f(p[0])} ${f(p[1])}`;
}).join(' ') + (close ? 'Z' : '');
const line = (g: Element, w: number, ...pts: Vec[]) => { const n = pen(g, w); n.setAttribute('d', hand(pts)); return n; };
const area = (g: Element, colour: string, w: number, ...pts: Vec[]) => { const n = paint(g, colour, w); n.setAttribute('d', hand([...pts, pts[0]], true)); return n; };
const wash = (g: Element, colour: string, o: number, ...pts: Vec[]) => el('path', { d: 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z', fill: colour, opacity: o }, g);

const under = el('g', {}); svg.insertBefore(under, scene);
el('rect', { x: -40, y: 0, width: W + 80, height: H, fill: stops('fm-sky', 'linearGradient', { x1: 0, y1: 0, x2: 0, y2: 1 }, [['0', '#b9cbd2', .85], ['.45', '#ecdcc0', .75], ['.8', '#f3c48e', .85], ['1', '#f0b883', .5]]) }, under);
el('circle', { cx: 356, cy: 92, r: 130, fill: stops('fm-sun', 'radialGradient', {}, [['0', '#fff3d2', 1], ['.16', '#ffe6b0', .85], ['1', '#ffd9a0', 0]]) }, under);
el('circle', { cx: 356, cy: 92, r: 15, fill: '#fffaf0', stroke: INK, 'stroke-width': .5 }, under);

// far roofs in thin ink, then the row the man walks past
const row = (id: string, build: (g: SVGGElement) => void) => { const one = el('g', { id }, defs); build(one); const g = el('g', {}, under); for (const k of [0, 1]) el('use', { href: `#${id}`, x: k * LEN }, g); return g; };
const far = row('fm-far', (g) => {
  for (let x = 0; x < LEN;) {
    const w = 26 + rnd() * 40, h = 46 + rnd() * 48, top = GROUND - h, end = Math.min(LEN, x + w), tone = pick(['#c9b79f', '#bfb4a8', '#d2bd9c', '#b7b3ac']);
    const pts: Vec[] = rnd() > .4 ? [[x, GROUND], [x, top], [(x + end) / 2, top - 9 - rnd() * 10], [end, top], [end, GROUND]] : [[x, GROUND], [x, top], [end, top], [end, GROUND]];
    wash(g, tone, .8, ...pts); line(g, .35, ...pts.slice(1, -1));
    for (let y = top + 8; y < GROUND - 10; y += 10) for (let q = x + 5; q < end - 5; q += 8) if (rnd() > .45) el('rect', { x: f(q), y: f(y), width: 2.6, height: 4, fill: rnd() > .7 ? '#f7cf7f' : '#8f8577', opacity: .75 }, g);
    if (rnd() > .6) line(g, .35, [x + w * .3, top], [x + w * .3, top - 14]);
    x = end;
  }
});
const lampAt: number[] = [], walls = ['#dcc3a1', '#c98f6f', '#b9b9a4', '#e3cfae', '#a9aeb0', '#cfa47f'];
const near = row('fm-row', (g) => {
  const widths = [96, 78, 118, 70, 104, 88, 124, 82, 98, 112, 110]; let x = 0; const k = LEN / widths.reduce((a, b) => a + b);
  widths.forEach((ww, i) => {
    const w = ww * k, h = 104 + rnd() * 44, top = GROUND - h, colour = walls[(i * 5 + 1) % walls.length], shop = i % 3 !== 1, end = x + w;
    // roof first, then the wall over it
    if (i % 2) { area(g, '#7f5a49', .8, [x - 3, top], [x + 8, top - 24], [end - 8, top - 24], [end + 3, top]); for (let q = x + 6; q < end - 4; q += 7) line(g, .3, [q, top - 1], [q + (q < x + w / 2 ? 3 : -3), top - 22]); }
    const cx = x + w * (.2 + .5 * rnd()); area(g, '#9a6a55', .7, [cx, top - (i % 2 ? 16 : 0)], [cx, top - 36], [cx + 9, top - 36], [cx + 9, top - (i % 2 ? 16 : 0)]); line(g, .9, [cx - 1.5, top - 36], [cx + 10.5, top - 36]);
    area(g, colour, .9, [x, GROUND], [x, top], [end, top], [end, GROUND]);
    wash(g, '#5b4a55', .13, [x + .6, GROUND], [x + .6, top], [x + w * .22, top], [x + w * .12, GROUND]);   // the side away from the sun
    area(g, '#efe2c8', .6, [x - 2, top], [x - 2, top - 5], [end + 2, top - 5], [end + 2, top]);
    for (let n = 0; n < 16; n++) { const bx = x + 5 + rnd() * (w - 16), by = top + 8 + rnd() * (h - 60); line(g, .28, [bx, by], [bx + 5, by]); if (rnd() > .5) line(g, .28, [bx + 2, by + 2.4], [bx + 7, by + 2.4]); }
    const cols = Math.max(2, Math.round(w / 32)), gap = w / cols;
    for (let y = top + 12; y < GROUND - 62; y += 32) for (let c = 0; c < cols; c++) {
      const wx = x + gap * (c + .5) - 6.5, lit = rnd() > .5;
      area(g, lit ? '#fbd27c' : '#7d8a92', .7, [wx, y], [wx, y + 20], [wx + 13, y + 20], [wx + 13, y]);
      line(g, .5, [wx + 6.5, y], [wx + 6.5, y + 20]); line(g, .5, [wx, y + 8], [wx + 13, y + 8]);
      if (lit) wash(g, '#fff1c9', .6, [wx + 1, y + 9], [wx + 1, y + 19], [wx + 6, y + 19], [wx + 6, y + 9]); else line(g, .3, [wx + 2, y + 17], [wx + 5.5, y + 10]);
      area(g, '#efe2c8', .5, [wx - 2, y + 20], [wx - 2, y + 22.6], [wx + 15, y + 22.6], [wx + 15, y + 20]);
      if (i % 2 === 0) { area(g, '#5f7468', .5, [wx - 5.6, y], [wx - 5.6, y + 20], [wx - .8, y + 20], [wx - .8, y]); area(g, '#5f7468', .5, [wx + 13.8, y], [wx + 13.8, y + 20], [wx + 18.6, y + 20], [wx + 18.6, y]); }
    }
    const dx = x + w * (i % 2 ? .16 : .70);
    area(g, pick(['#4f5f58', '#6d3f35', '#3f4b57']), .8, [dx, GROUND], [dx, GROUND - 39], [dx + 17, GROUND - 39], [dx + 17, GROUND]); line(g, .4, [dx + 3, GROUND - 5], [dx + 3, GROUND - 22], [dx + 14, GROUND - 22], [dx + 14, GROUND - 5], [dx + 3, GROUND - 5]);
    area(g, '#f9cf7a', .5, [dx + 3, GROUND - 35], [dx + 3, GROUND - 26], [dx + 14, GROUND - 26], [dx + 14, GROUND - 35]); el('circle', { cx: f(dx + 14.4), cy: GROUND - 17, r: .9, fill: INK }, g);
    if (shop) {
      const a = i % 2 ? x + w * .42 : x + w * .08, b = i % 2 ? x + w * .92 : x + w * .60, stripes = Math.round((b - a) / 7), red = pick(['#b3412d', '#47685f', '#b8862f']);
      area(g, '#f6cb79', .8, [a + 2, GROUND - 10], [a + 2, GROUND - 38], [b - 2, GROUND - 38], [b - 2, GROUND - 10]); wash(g, '#fff0c4', .65, [a + 4, GROUND - 12], [a + 4, GROUND - 30], [a + (b - a) * .45, GROUND - 30], [a + (b - a) * .3, GROUND - 12]);
      for (let q = a + 7; q < b - 8; q += 8) { const t = 4 + rnd() * 9; area(g, pick(['#7b5a43', '#8d9a86', '#b3412d', '#efe2c8']), .4, [q, GROUND - 11], [q, GROUND - 11 - t], [q + 5, GROUND - 11 - t], [q + 5, GROUND - 11]); }
      line(g, .5, [a + (b - a) / 2, GROUND - 10], [a + (b - a) / 2, GROUND - 38]);
      for (let q = 0; q < stripes; q++) { const p = a + (b - a) * q / stripes, r2 = a + (b - a) * (q + 1) / stripes; const n = paint(g, q % 2 ? '#f5ead2' : red, .5); n.setAttribute('d', `M${f(p + 1)} ${GROUND - 48} L${f(r2 + (q === stripes - 1 ? -1 : 0))} ${GROUND - 48} L${f(r2 + 1.5)} ${GROUND - 37} Q${f((p + r2) / 2 + 1)} ${GROUND - 32} ${f(p - .5)} ${GROUND - 37}Z`); }
    }
    if (i % 2 === 0) lampAt.push(end - 4);
    x = end;
  });
  // lamps and bare trees stand at the kerb, in front of the walls
  for (const l of lampAt) {
    area(g, '#2f3336', .7, [l - 1.3, GROUND], [l - .8, 74], [l + .8, 74], [l + 1.3, GROUND]); area(g, '#2f3336', .6, [l - 3.4, GROUND], [l - 2.2, GROUND - 13], [l + 2.2, GROUND - 13], [l + 3.4, GROUND]);
    area(g, '#ffe2a0', .8, [l - 4, 73], [l - 6, 58], [l + 6, 58], [l + 4, 73]); area(g, '#2f3336', .6, [l - 7, 58], [l, 50], [l + 7, 58]);
    el('circle', { cx: f(l), cy: 66, r: 30, fill: 'url(#fm-lamp)' }, g);
    const tx = l + 46, tree = (px: number, py: number, a: number, len: number, w: number, d: number): void => {
      const qx = px + Math.sin(a) * len, qy = py - Math.cos(a) * len; line(g, w, [px, py], [qx, qy]);
      if (d) { tree(qx, qy, a - .3 - rnd() * .3, len * (.66 + rnd() * .16), w * .66, d - 1); tree(qx, qy, a + .28 + rnd() * .34, len * (.62 + rnd() * .18), w * .66, d - 1); }
      if (d < 3) for (let n = 0; n < 3; n++) el('ellipse', { cx: f(qx + (rnd() - .5) * 13), cy: f(qy + (rnd() - .5) * 11), rx: 2.1, ry: 1.2, fill: pick(['#c4552f', '#d98a35', '#b3412d', '#dba94b']), stroke: INK, 'stroke-width': .25, transform: `rotate(${f(rnd() * 180)} ${f(qx)} ${f(qy)})` }, g);
    };
    tree(tx, GROUND, (rnd() - .5) * .14, 34, 3.4, 4);
  }
});
stops('fm-lamp', 'radialGradient', {}, [['0', '#ffe9ae', .75], ['1', '#ffd98a', 0]]);
// pavement, its slabs, the road and the light that lies on it
const floor = el('g', {}, under), slabs = el('g', {}, under);
el('rect', { x: -40, y: GROUND, width: W + 80, height: 12, fill: '#e6d5b6' }, floor); el('rect', { x: -40, y: GROUND + 12, width: W + 80, height: 40, fill: '#a79c91' }, floor);
el('rect', { x: -40, y: GROUND + 12, width: W + 80, height: 40, fill: stops('fm-road', 'linearGradient', { x1: 0, y1: 0, x2: 1, y2: 0 }, [['0', '#5c5560', .35], ['.72', '#f6c587', .55], ['1', '#c9a27c', .3]]) }, floor);
for (const y of [GROUND, GROUND + 12]) line(floor, .9, [-40, y], [W + 40, y]);
for (let x = -64; x < W + 96; x += 32) { line(slabs, .5, [x, GROUND], [x - 5, GROUND + 12]); if (Math.round(x / 32) % 2) line(slabs, .4, [x + 6, GROUND + 24], [x + 20, GROUND + 24]); line(slabs, .3, [x + 12, GROUND + 33], [x + 19, GROUND + 33]); }
const shade = el('ellipse', { rx: 34, ry: 3, fill: '#3b2f3c', opacity: .32 }, under);

const leaves = Array.from({ length: 26 }, (_, i) => ({ x: rnd() * 560, y: rnd() * 260, z: .5 + rnd() * .9, p: rnd() * 6.28, n: el('path', { d: 'M-3 0Q0 -2.4 3.4 0Q0 2.4 -3 0Z', fill: pick(['#c4552f', '#d98a35', '#b3412d', '#dba94b']), stroke: INK, 'stroke-width': .35 }, svg) }));
const speed = gait({ kind: 'walk' }).speed * SCALE, wrap = (v: number, n: number) => ((v % n) + n) % n;

const draw = (t: number) => {
  const at = Number(/translate\((-?[\d.]+)/.exec(fig.getAttribute('transform') ?? '')?.[1] ?? 120), walked = speed * t;
  scene.setAttribute('transform', `translate(${f(HOLD - at)} 0)`);
  far.setAttribute('transform', `translate(${f(-wrap(walked * .3 + 60, LEN))} 0)`);
  near.setAttribute('transform', `translate(${f(-wrap(walked + 20, LEN))} 0)`);
  slabs.setAttribute('transform', `translate(${f(-wrap(walked, 64))} 0)`);
  shade.setAttribute('cx', f(HOLD - 22)); shade.setAttribute('cy', f(GROUND + 1.6));
  for (const l of leaves) {
    const x = wrap(l.x - walked * l.z - t * 20 * l.z + Math.sin(t * 1.7 + l.p) * 9, 560) - 40, y = wrap(l.y + t * 24 * l.z + Math.sin(t * 2.3 + l.p) * 5, 260) - 10;
    l.n.setAttribute('transform', `translate(${f(x)} ${f(y)}) rotate(${f((t * 90 + l.p * 57) * (l.p > 3 ? 1 : -1))}) scale(${f(l.z)} ${f(l.z * (.35 + .65 * Math.abs(Math.sin(t * 3 + l.p))))})`);
  }
};
// it follows the example's own clock: every step of the walk, then the street around it
const step = window.__step;
if (step) { draw(0); window.__step = (n = 1) => { const t = step(n); draw(t); return t; }; }
void H; void shape; void blot;
