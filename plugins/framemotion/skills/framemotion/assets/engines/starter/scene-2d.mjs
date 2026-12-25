// A flat scene drawn on a 2D canvas: words land with weight and the last one throws sparks.
// Original FrameCore Works starter (Apache-2.0). Replace the subject; keep the shape: settings in, layers, seek(t).
import {defineEngine, subframeTimes} from '../kit/engine-kit.mjs';
import {clamp, createNoise, createParticles, ease, fitText, mixColor, pulse, safeBox, smoothstep, spring} from '../kit/craft.mjs';

const FONT = (px) => `900 ${px}px "Inter Variable"`;

export async function createScene({canvas, width = 1080, height = 1920, fps = 30, duration = 4, seed = 1, title = 'ONE IDEA LANDS',
  accent = '#ff5a1f', ink = '#f4efe6', background = '#14110f', hits = [], samples = 8, layers_off = []}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d'), u = Math.min(width, height) / 1080;   // one unit = 1 px of a 1080 frame
  const on = (layer) => !layers_off.includes(layer);
  await document.fonts.load(FONT(100), title);

  // --- worked out once: everything that does not change from frame to frame
  const box = safeBox(width, height);
  const fit = fitText(g, title, {font: FONT, width: box.width, height: box.height * 0.8, max: 330 * u, leading: 0.98});
  const words = [];
  g.font = FONT(fit.size);
  fit.lines.forEach((line, row) => {
    let x = box.x;
    for (const text of line.split(' ')) {
      words.push({text, x, y: box.y + (box.height - fit.height) / 2 + (row + 0.8) * fit.lineHeight, w: g.measureText(text).width});
      x += g.measureText(`${text} `).width;
    }
  });
  // One moment per word: the user's own (beats of the music, in seconds) or an even pace.
  const moments = words.map((_, i) => hits[i] ?? 0.5 + i * 0.4), last = moments.at(-1), end = words.at(-1);
  const sparks = createParticles({seed, count: 90, gravity: [0, 2600 * u, 0], drag: 2.2, spawn: (rng) => {
    const a = rng.range(-Math.PI, 0), v = rng.range(500, 2600) * u;
    return {at: last, life: rng.range(0.5, 1.3), x: end.x + rng.next() * end.w, y: end.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rng.range(4, 13) * u};
  }});
  const noise = createNoise(seed);
  const paper = grainTile(seed);

  // --- the layers, lowest first; each takes the time and nothing else
  function drawBackground(t) {
    g.fillStyle = background; g.fillRect(0, 0, width, height);
    const x = width * (0.5 + 0.25 * noise.n1(t * 0.25)), y = height * (0.3 + 0.1 * noise.n1(t * 0.2 + 9));
    const glow = g.createRadialGradient(x, y, 0, x, y, Math.max(width, height) * 0.75);
    glow.addColorStop(0, mixColor(background, accent, 0.22 + 0.2 * pulse(t, [last], {decay: 0.8}))); glow.addColorStop(1, background);
    g.fillStyle = glow; g.fillRect(0, 0, width, height);
  }
  function drawWords(t) {
    g.font = FONT(fit.size); g.textBaseline = 'alphabetic';
    words.forEach((word, i) => {
      const since = t - moments[i] + 0.12;                       // it leaves early, so it arrives on the moment
      if (since <= 0) return;
      const drop = on('motion') ? 1 - spring(since, {hz: 2.6, damping: 0.62}) : 0;
      g.save();
      g.globalAlpha = smoothstep(0, 0.08, since);
      g.translate(word.x, word.y - drop * fit.size * 0.9);
      g.rotate(drop * -0.05);
      g.fillStyle = i === words.length - 1 ? accent : ink;
      g.fillText(word.text, 0, 0);
      g.restore();
    });
  }
  function drawSparks(t) {
    for (const s of sparks.at(t)) {
      g.globalAlpha = 1 - ease.inCubic(s.k);
      g.fillStyle = s.i % 3 ? accent : ink;
      g.beginPath(); g.arc(s.x, s.y, s.p.size * (1 - 0.6 * s.k), 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawAt(t) {
    // A knock can expose a strip above the moving paper. Start every sample on clean paper.
    g.clearRect(0, 0, width, height);
    if (on('background')) { g.fillStyle = background; g.fillRect(0, 0, width, height); }
    g.save();
    if (on('motion')) {                                          // a slow push, and a small knock on every landing
      const push = 1 + 0.035 * ease.outCubic(clamp(t / duration)), knock = pulse(t, moments, {decay: 0.25}) * 7 * u;
      g.translate(width / 2, height / 2 + knock); g.scale(push, push); g.translate(-width / 2, -height / 2);
    }
    if (on('background')) drawBackground(t); else { g.fillStyle = background; g.fillRect(-width, -height, width * 3, height * 3); }
    if (on('type')) drawWords(t);
    if (on('sparks')) drawSparks(t);
    g.restore();
  }

  // Motion blur: the picture is the average of several moments inside the open shutter.
  const sum = document.createElement('canvas'); sum.width = width; sum.height = height;
  const s = sum.getContext('2d');
  return defineEngine({
    id: 'starter-2d', width, height, fps, duration,
    // What the sound needs to know: the renderer's report lists these moments.
    events: [...moments.map((t, i) => ({t, sound: i === words.length - 1 ? 'impact' : 'landing', label: `${words[i].text} lands`}))],
    seek(t) {
      const times = subframeTimes(Math.round(t * fps), {fps, samples: on('motion') ? samples : 1, duration});
      s.clearRect(0, 0, width, height);
      times.forEach((time, i) => {
        drawAt(time);
        s.globalAlpha = 1 / (i + 1);                             // a running average: 1, 1/2, 1/3 ...
        s.drawImage(canvas, 0, 0);
      });
      g.clearRect(0, 0, width, height);
      g.drawImage(sum, 0, 0);
      if (on('look')) {
        g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.16;
        const f = Math.round(t * fps);                           // the grain moves by the frame number, not by a clock
        g.translate(-((f * 97) % 256), -((f * 57) % 256)); g.fillStyle = g.createPattern(paper, 'repeat');
        g.fillRect(0, 0, width + 256, height + 256); g.restore();
      }
    },
  });
}

function grainTile(seed) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), image = g.createImageData(256, 256);
  let a = seed + 1;
  for (let i = 0; i < image.data.length; i += 4) {
    a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x9e3779b9 | 0;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = 128 + ((a >>> 24) - 128) * 0.7; image.data[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return c;
}
