// The place the confetti falls in (ours, Apache-2.0): a dark hall with two coloured spotlights, air in their beams, a
// crowd of far lights out of focus and a polished floor. Built from the background colour and the time alone.
import {createRng} from '../../kit/engine-kit.mjs';

const rgb = (css) => { const g = new OffscreenCanvas(1, 1).getContext('2d'); g.fillStyle = css; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); };

/** A hall is dark: on a pale ground (paper, white) the colour is the design and stays as it is. */
export const isDark = (css) => { const [r, g, b] = rgb(css); return 0.3 * r + 0.59 * g + 0.11 * b < 96; };

export function createStage({width: w, height: h, seed = 1, background, lights = ['#ff8a4a', '#4a7dff'], beams = 1}) {
  const u = Math.min(w, h) / 1080, floor = h * 0.8, base = rgb(background), tones = lights.map(rgb), rng = createRng((seed ^ 0x51a9e) >>> 0);
  const r = (a, b) => a + (b - a) * rng.next(), rgba = (c, a) => `rgba(${c.map((v) => Math.round(v)).join(', ')}, ${a})`;
  const bokeh = Array.from({length: 46}, () => ({x: r(0, 1) * w, y: floor - r(0.01, 0.2) * h, s: r(8, 34) * u, c: tones[rng.next() > 0.5 ? 1 : 0], a: r(0.05, 0.22), p: r(0, 6.28), v: Math.round(r(1, 4))}));
  const dust = Array.from({length: 130}, () => ({x: r(0, 1), y: r(0, 1), z: r(0.3, 1), p: r(0, 6.28)}));
  const grain = new OffscreenCanvas(256, 256), gg = grain.getContext('2d'), px = gg.createImageData(256, 256);
  for (let i = 0; i < px.data.length; i += 4) { px.data[i] = px.data[i + 1] = px.data[i + 2] = rng.next() * 255; px.data[i + 3] = 14; }
  gg.putImageData(px, 0, 0);
  const half = new OffscreenCanvas(Math.ceil(w / 4), Math.ceil(h / 4)), b = half.getContext('2d');   // the beams are soft: a quarter of the size is enough
  const lamps = [{x: 0.1, aim: 0.66, c: tones[0], p: 0}, {x: 0.9, aim: 0.34, c: tones[1], p: 2.1}];
  const aim = (l, t) => l.aim + 0.07 * Math.sin(t * 0.8 + l.p);

  return {
    behind(g, t) {
      const wall = g.createLinearGradient(0, 0, 0, floor);
      wall.addColorStop(0, rgba(base.map((v) => v * 0.55), 1)); wall.addColorStop(1, rgba(base.map((v, i) => v * 0.9 + (tones[0][i] + tones[1][i]) * 0.055), 1));
      g.fillStyle = wall; g.fillRect(0, 0, w, h);
      for (const d of bokeh) { g.fillStyle = rgba(d.c, (d.a * (0.75 + 0.25 * Math.sin(t * d.v + d.p))).toFixed(3)); g.beginPath(); g.arc(d.x, d.y, d.s, 0, 7); g.fill(); }
      const ground = g.createLinearGradient(0, floor, 0, h);
      ground.addColorStop(0, rgba(base.map((v, i) => v * 0.7 + (tones[0][i] + tones[1][i]) * 0.05), 1)); ground.addColorStop(1, rgba(base.map((v) => v * 0.35), 1));
      g.fillStyle = ground; g.fillRect(0, floor, w, h - floor);
      for (const d of bokeh) { g.fillStyle = rgba(d.c, (d.a * 0.35).toFixed(3)); g.beginPath(); g.ellipse(d.x, 2 * floor - d.y + d.s, d.s * 0.8, d.s * 2.6, 0, 0, 7); g.fill(); }
      b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, half.width, half.height); b.scale(0.25, 0.25); b.globalCompositeOperation = 'lighter';
      for (const l of lamps) {
        const x0 = l.x * w, y0 = -0.03 * h, x1 = aim(l, t) * w, y1 = floor + 0.085 * h, spread = 0.27 * w;
        for (const [k, a] of [[1, 0.10], [0.72, 0.12], [0.42, 0.16]]) {
          const s = b.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, rgba(l.c.map((v) => v * 0.4 + 153), a * 2.6)); s.addColorStop(0.3, rgba(l.c, a * 1.4)); s.addColorStop(1, rgba(l.c, a * 0.35));
          b.fillStyle = s; b.beginPath(); b.moveTo(x0 - 14 * u, y0); b.lineTo(x0 + 14 * u, y0); b.lineTo(x1 + spread * k, y1); b.lineTo(x1 - spread * k, y1); b.fill();
        }
        b.save(); b.translate(x1, y1); b.scale(1, 0.24); const p = b.createRadialGradient(0, 0, 0, 0, 0, spread * 1.02);
        p.addColorStop(0, rgba(l.c.map((v) => v * 0.7 + 76), 0.75)); p.addColorStop(0.6, rgba(l.c, 0.3)); p.addColorStop(1, rgba(l.c, 0)); b.fillStyle = p; b.beginPath(); b.arc(0, 0, spread * 1.02, 0, 7); b.fill(); b.restore();
      }
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = beams; g.filter = `blur(${11 * u}px)`; g.drawImage(half, 0, 0, w, h); g.filter = 'none'; g.globalAlpha = 1;
      for (const d of dust) {   // air: a mote is seen only where a beam crosses it
        const x = ((d.x + 0.012 * Math.sin(t * 0.7 + d.p) + t * 0.006 * d.z) % 1) * w, y = ((d.y + t * 0.012 * d.z) % 1) * floor;
        let a = 0; for (const l of lamps) { const q = y / floor, c = (l.x + (aim(l, t) - l.x) * q) * w; a += Math.max(0, 1 - Math.abs(x - c) / (0.25 * w * q + 12 * u)); }
        a *= beams; if (a > 0.02) { g.fillStyle = `rgba(255, 240, 220, ${(Math.min(1, a) * 0.6 * d.z).toFixed(3)})`; g.beginPath(); g.arc(x, y, (0.9 + 2.2 * d.z) * u, 0, 7); g.fill(); }
      }
      g.restore();
    },
    /** What falls, seen again in the polished floor; `picture` holds the pieces alone. */
    floor(g, picture) {
      g.save(); g.beginPath(); g.rect(0, floor, w, h - floor); g.clip(); g.globalAlpha = 0.28; g.filter = `blur(${5 * u}px)`;
      g.translate(0, 2 * floor); g.scale(1, -1); g.drawImage(picture, 0, 0); g.restore();
    },
    front(g) {
      const far = Math.hypot(w, h) / 2, v = g.createRadialGradient(w / 2, h * 0.52, far * 0.45, w / 2, h / 2, far);
      v.addColorStop(0, 'rgba(0, 0, 0, 0)'); v.addColorStop(1, 'rgba(0, 0, 0, 0.5)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
      g.save(); g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, w, h); g.restore();
    },
  };
}
