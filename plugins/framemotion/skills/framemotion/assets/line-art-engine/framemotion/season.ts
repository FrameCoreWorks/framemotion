// FrameMotion's seasons and camera for the village example (original FrameCore Works code, Apache-2.0; the example
// itself is upstream's and stays as it is). Winter lays snow on the roofs, the street and the boat's canal wall and lets
// it fall; rain falls in sheets, rings the water and streaks the street with light. The camera leans in to the tea house.
import { el, f, type Vec } from '../lib/ink.ts';

const W = 960, H = 480, q = new URLSearchParams(location.search);
const season = q.get('season') || 'spring', camera = q.get('camera') || 'push', length = Number(q.get('length')) || 20;
const svg = document.querySelector('#village svg') as SVGSVGElement;
let s = 97; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 6; i++) rnd();
const wrap = (v: number, n: number) => ((v % n) + n) % n;
const soft = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (t * (t * 6 - 15) + 10); };

// upstream's layers, in its own order: back, birds, ground, houses, front, cat, walkers, canal, boat, willow, petals
const groups = [...svg.children].filter((n) => n.tagName === 'g') as SVGGElement[];
const scene = groups.find((g) => g.getAttribute('filter'))!, glow = groups[groups.length - 1];
const [, , ground, houses] = [...scene.children] as SVGGElement[];
const petals = scene.children[10] as SVGGElement;
const kill = () => {
  petals.style.display = 'none';
  for (const n of glow.querySelectorAll('[fill="url(#v-fly)"], [fill="#f1ffb4"]')) (n as SVGElement).style.display = 'none';
};

// how light the picture is now, read from the paper the example sets on every step: 0 night, 1 day
const paper = (): number[] => (svg.style.getPropertyValue('--paper').match(/\d+/g) ?? ['250', '246', '236']).map(Number);
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
const light = (p: number[]) => soft((p[0] * .21 + p[1] * .72 + p[2] * .07 - 45) / 150);

const draws: ((t: number) => void)[] = [];

if (season === 'winter') {
  kill();
  const snow: SVGElement[] = [];
  const blanket = (g: Element, d: string) => {
    const n = el('path', { d, stroke: 'currentColor', 'stroke-width': .55, 'stroke-linejoin': 'round' }, g); snow.push(n); return n;
  };
  // a drift: its top edge as given, its lower edge hanging in uneven lobes
  const drift = (top: Vec[], drop: (k: number) => number, lobe = 11, flare = 0) => {
    const a = top[0], b = top[top.length - 1], n = Math.max(3, Math.round((b[0] - a[0]) / lobe)), low: string[] = [];
    let px = b[0] + flare, py = b[1] + drop(1) * .5;
    low.push(`L${f(px)} ${f(py)}`);
    for (let i = n - 1; i >= 0; i--) {
      const k = i / n, x = a[0] - flare + (b[0] - a[0] + flare * 2) * k + (i ? (rnd() - .5) * lobe * .5 : 0), y = a[1] + (b[1] - a[1]) * k + drop(k) * (.72 + rnd() * .5);
      low.push(`Q${f((x + px) / 2)} ${f(Math.max(y, py) + 1.5 + rnd() * 3)} ${f(x)} ${f(y)}`); px = x; py = y;
    }
    return 'M' + top.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + low.join('') + 'Z';
  };
  const roofs = [[12, 242, 218, 184, 28], [14, 240, 274, 262, 6], [230, 438, 204, 168, 26], [232, 436, 272, 260, 6], [476, 710, 228, 196, 24], [478, 708, 268, 256, 5], [700, 952, 256, 214, 44]];
  for (const [x0, x1, eave, ridge, inset] of roofs) {
    const tall = eave - ridge, a = x0 + inset - 5, b = x1 - inset + 5;
    // on the ridge and down the upper tiles, then a lip of snow along the eave
    blanket(houses, drift([[a, ridge - 4], [a + 6, ridge - 9], [(a + b) / 2, ridge - 9.6], [b - 6, ridge - 9], [b, ridge - 4]], () => (tall > 20 ? tall * .55 : 7), tall > 20 ? 17 : 13, tall > 20 ? inset * .5 : 1));
    if (tall > 20) blanket(houses, drift([[x0 + 1, eave - 5.5], [x0 + 12, eave - 6.4], [(x0 + x1) / 2, eave - 5.2], [x1 - 12, eave - 6.4], [x1 - 1, eave - 5.5]], () => 5, 13));
  }
  // the street and the canal wall
  const edge = Array.from({ length: 41 }, (_, i) => { const x = W + 10 - (i + 1) * 24; return `Q${f(x + 12)} ${f(385.5 + rnd() * 3)} ${f(x)} ${f(382.6 + rnd() * 1.4)}`; }).join('');
  const street = blanket(ground, `M-10 345L${W + 10} 345L${W + 10} 383${edge}L-10 345Z`);
  street.setAttribute('stroke-width', '.7');
  const tracks = el('g', { fill: 'none', stroke: 'currentColor', 'stroke-width': .5, 'stroke-linecap': 'round', opacity: .35 }, ground);
  for (let i = 0; i < 70; i++) { const x = rnd() * W, y = 353 + rnd() * 27; el('path', { d: `M${f(x)} ${f(y)}q${f(5 + rnd() * 9)} ${f(-1.2 - rnd())} ${f(12 + rnd() * 16)} 0` }, tracks); }
  const veil = el('rect', { x: -10, y: -10, width: W + 20, height: H + 20, fill: '#5b6f93' }, svg); svg.insertBefore(veil, glow);
  // three depths of flakes, falling with a sway; the near ones are out of focus
  const air = el('g', { 'pointer-events': 'none' }, svg);
  const flakes = Array.from({ length: 260 }, (_, i) => { const z = i < 150 ? .55 : i < 236 ? 1 : 2.3; return { z, x: rnd() * 1000, y: rnd() * 520, p: rnd() * 6.28, w: .5 + rnd() * .8, n: el('circle', { r: f((1 + rnd() * .7) * z), opacity: z > 2 ? .4 : z < .6 ? .75 : .95 }, air) }; });
  draws.push((t) => {
    const p = paper(), k = light(p), white = mix([134, 149, 190], [250, 252, 255], k);
    veil.setAttribute('opacity', f(k * .17));
    for (const n of snow) n.setAttribute('fill', white);
    air.setAttribute('fill', mix([222, 230, 250], [255, 255, 255], k));
    air.setAttribute('stroke', k > .4 ? `rgba(60,70,100,${f(.45 * k)})` : 'none'); air.setAttribute('stroke-width', '.3');
    for (const a of flakes) {
      const x = wrap(a.x + t * 9 * a.z + Math.sin(t * a.w + a.p) * 9 * a.z, 1000) - 20, y = wrap(a.y + t * (17 + a.w * 7) * a.z, 520) - 20;
      a.n.setAttribute('cx', f(x)); a.n.setAttribute('cy', f(y));
    }
  });
}

if (season === 'rain') {
  kill();
  const veil = el('rect', { x: -10, y: -10, width: W + 20, height: H + 20 }, svg); svg.insertBefore(veil, glow);
  // wet street: every lit doorway runs down the paving
  const wet = el('g', { style: 'mix-blend-mode:screen' }, svg);
  const shine = el('linearGradient', { id: 'fm-wet', x1: 0, y1: 0, x2: 0, y2: 1 }, svg.querySelector('defs')!);
  for (const [o, a] of [['0', .75], ['.5', .3], ['1', 0]] as [string, number][]) el('stop', { offset: o, 'stop-color': '#ffc06a', 'stop-opacity': a }, shine);
  const runs = [[78, 26], [212, 4], [312, 26], [446, 10], [530, 60], [680, 36], [748, 22], [872, 38]].flatMap(([x, w]) => Array.from({ length: 5 }, () => ({ x: x + (rnd() - .5) * w * 1.6, w: 1.5 + rnd() * w * .22, h: 22 + rnd() * 16, p: rnd() * 6.28, n: el('rect', { y: 346, fill: 'url(#fm-wet)' }, wet) })));
  const rings = Array.from({ length: 46 }, (_, i) => ({ far: i < 18, p: rnd(), v: 1.1 + rnd() * .7, k: 1 + Math.floor(rnd() * 900), n: el('ellipse', { fill: 'none', stroke: 'currentColor', 'stroke-width': .6 }, svg) }));
  const air = el('g', { 'pointer-events': 'none', 'stroke-linecap': 'round' }, svg);
  const drops = Array.from({ length: 230 }, (_, i) => { const z = i < 130 ? .6 : i < 205 ? 1 : 1.9; return { z, x: rnd() * 1080, y: rnd() * 560, n: el('path', { 'stroke-width': f(.45 + z * .4), opacity: z > 1.5 ? .22 : z < .7 ? .38 : .55 }, air) }; });
  const cell = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  draws.push((t) => {
    const p = paper(), k = light(p);
    veil.setAttribute('fill', '#3c4a63'); veil.setAttribute('opacity', f(.08 + k * .13));
    wet.setAttribute('opacity', f(1 - k * .85));
    air.setAttribute('stroke', mix([196, 212, 240], [74, 84, 104], k));
    for (const r of runs) { const w = r.w * (1 + .3 * Math.sin(t * 5 + r.p)); r.n.setAttribute('x', f(r.x - w / 2 + Math.sin(t * 3 + r.p) * .8)); r.n.setAttribute('width', f(w)); r.n.setAttribute('height', f(r.h)); }
    for (const d of drops) {
      const v = 430 * d.z ** .5, y = wrap(d.y + t * v, 560) - 40, x = wrap(d.x - t * v * .16, 1080) - 40, l = 11 + 10 * d.z;
      d.n.setAttribute('d', `M${f(x)} ${f(y)}l${f(l * .16)} ${f(-l)}`);
    }
    for (const r of rings) {
      const u = t * r.v + r.p, n = Math.floor(u), a = u - n, size = (r.far ? 5 : 11) * a;
      r.n.setAttribute('cx', f(cell(r.k, n) * W)); r.n.setAttribute('cy', f(r.far ? 350 + cell(n, r.k) * 30 : 405 + cell(n, r.k) * 70));
      r.n.setAttribute('rx', f(size)); r.n.setAttribute('ry', f(size * .3)); r.n.setAttribute('opacity', f((1 - a) * .7));
    }
  });
}

if (camera === 'push') draws.push((t) => {
  // from the whole street to the tea house, slow at both ends; the frame never leaves the drawing
  const k = soft((t - length * .08) / (length * .84)), z = 1 + k * .78, w = W / z, h = H / z;
  const x = Math.min(W - w, Math.max(0, 480 + k * 122 - w / 2)), y = Math.min(H - h, Math.max(0, 240 + k * 58 - h / 2));
  svg.setAttribute('viewBox', `${x.toFixed(3)} ${y.toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)}`);
});

const draw = (t: number) => { for (const d of draws) d(t); };
const step = window.__step;
if (step) { draw(0); window.__step = (n = 1) => { const t = step(n); draw(t); return t; }; }
