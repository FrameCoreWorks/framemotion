// gl-transitions as a FrameMotion engine: one shader from shaders/ (unchanged copies of
// gl-transitions/gl-transitions, MIT, two shaders BSD; authors in each file's header) between
// two pictures, drawn as a pure function of time. Our wrapper code is FrameCore Works (Apache-2.0).
//
// A shader's settings are its `uniform T name; // = default` lines. The wrapper turns each one
// into a constant with the default or the value passed in `settings`, so every frame is exact.
import {defineEngine, createRng} from '../kit/engine-kit.mjs';

const UNIFORM = /^\s*uniform\s+(bool|int|float|vec2|vec3|vec4|ivec2|ivec3|ivec4)\s+(\w+)\s*;?\s*(?:\/\/\s*=\s*(.+?)\s*;?\s*$|\/\*\s*=\s*(.+?)\s*\*\/\s*;?\s*$)/;
const SAMPLER = /^\s*uniform\s+sampler2D\s+(\w+)/m;

/** A default as written after `// =`, without a trailing `;` or a second comment (`0.4 ; // if 0.0, ...`). */
const cleanDefault = (text) => text.split(/;|\/\//)[0].trim();

/** A setting given as text must be a plain GLSL literal: a number, true/false or vecN(numbers). */
const NUMBER = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?';
const LITERAL = new RegExp(`^(?:${NUMBER}|true|false|i?vec[234]\\(\\s*${NUMBER}(?:\\s*,\\s*${NUMBER}){0,3}\\s*\\))$`, 'i');

/** The settings a shader declares: {name: {type, default}} in source order. */
export function shaderSettings(source) {
  const out = {};
  for (const line of source.split('\n')) {
    const m = line.match(UNIFORM);
    if (m) out[m[2]] = {type: m[1], default: cleanDefault(m[3] ?? m[4])};
  }
  return out;
}

/** A GLSL literal of `type` for a JSON value (number, boolean or array). */
export function glslValue(type, value) {
  if (typeof value === 'string') {
    if (!LITERAL.test(value.trim())) throw new TypeError(`setting text must be a number, true/false or vecN(numbers), got "${value}"`);
    const text = value.trim();
    return new RegExp(`^${NUMBER}$`, 'i').test(text) ? glslValue(type, Number(text)) : text;
  }
  const num = (v, int) => {
    if (!Number.isFinite(v)) throw new TypeError(`setting values must be finite numbers, got ${v}`);
    if (int) return String(Math.round(v));
    const text = String(v);   // 1e+21 is already a float literal; 2 needs to become 2.0
    return /[.e]/i.test(text) ? text : `${text}.0`;
  };
  if (type === 'bool') return value ? 'true' : 'false';
  if (type === 'int') return num(value, true);
  if (type === 'float') return num(value, false);
  const int = type.startsWith('i');
  const n = Number(type.at(-1));
  const list = Array.isArray(value) ? value : Array(n).fill(value);
  if (list.length !== n) throw new RangeError(`${type} needs ${n} values`);
  return `${type}(${list.map((v) => num(v, int)).join(', ')})`;
}

/**
 * A default as a GLSL constant of its type. The upstream player sets uniforms from JavaScript, so a
 * file may write `float x; // = 1`; a constant needs `1.0`, so plain numbers are retyped.
 */
export function defaultLiteral(type, literal) {
  if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(literal)) return glslValue(type, Number(literal));
  return literal;
}

/** The full fragment shader: the gl-transitions wrapper around an unchanged transition source. */
export function buildFragment(source, settings = {}) {
  if (SAMPLER.test(source)) throw new Error('This transition needs an extra texture (a displacement or luma map); it is not supported yet.');
  const declared = shaderSettings(source);
  for (const key of Object.keys(settings)) {
    if (!declared[key]) throw new RangeError(`unknown setting "${key}" (known: ${Object.keys(declared).join(', ') || 'none'})`);
  }
  const body = source.split('\n').map((line) => {
    const m = line.match(UNIFORM);
    if (!m) return line;
    const value = Object.hasOwn(settings, m[2]) ? glslValue(m[1], settings[m[2]]) : defaultLiteral(m[1], cleanDefault(m[3] ?? m[4]));
    return `const ${m[1]} ${m[2]} = ${value};`;
  }).join('\n');
  return `precision highp float;
uniform sampler2D uFrom, uTo;
uniform float progress, ratio;
varying vec2 vUv;
vec4 getFromColor(vec2 uv) { return texture2D(uFrom, uv); }
vec4 getToColor(vec2 uv) { return texture2D(uTo, uv); }
${body}
void main() { gl_FragColor = transition(vUv); }`;
}

const VERTEX = 'attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }';
const easings = {
  linear: (x) => x,
  inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
};

/** Two built-in pictures, drawn in code, so the engine needs no files: a lake at sunrise and a city at night. */
export function drawDefaultPicture(canvas, which) {
  const g = canvas.getContext('2d');
  const {width: w, height: h} = canvas;
  const u = Math.min(w, h) / 1080, day = which === 'from';
  const rng = createRng(day ? 21 : 48), r = (a, b) => a + (b - a) * rng.next();
  const layer = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const ramp = (y0, y1, stops) => { const s = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([at, c]) => s.addColorStop(at, c)); return s; };
  const glow = (c, x, y, rx, ry, colour, a) => {
    c.save(); c.translate(x, y); c.scale(1, ry / rx);
    const s = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    s.addColorStop(0, `rgba(${colour}, ${a})`); s.addColorStop(0.35, `rgba(${colour}, ${a * 0.42})`); s.addColorStop(1, `rgba(${colour}, 0)`);
    c.fillStyle = s; c.fillRect(-rx, -rx, 2 * rx, 2 * rx); c.restore();
  };
  // long soft clouds, lit along their lower edge
  const clouds = (n, y0, y1, dark, lit, a) => {
    const [sheet, c] = layer();
    for (let i = 0; i < n; i++) {
      const x = r(-0.1, 1.1) * w, y = h * r(y0, y1), wide = r(160, 520) * u, tall = r(9, 30) * u;
      for (let j = 0; j < 9; j++) {
        const px = x + r(-1, 1) * wide * 0.8, py = y + r(-1, 1) * tall, q = r(0.3, 1);
        glow(c, px, py, wide * q * 0.55, tall * q, dark, 0.5 * a);
        glow(c, px + 8 * u, py + tall * 0.75, wide * q * 0.42, tall * 0.45 * q, lit, 0.55 * a);
      }
    }
    g.drawImage(sheet, 0, 0);
  };
  const water = h * 0.68;
  // what stands above the waterline, mirrored, pulled into streaks and broken by ripples that grow towards us
  const mirror = (stretch, shade, clear = 0) => {
    const [flip, m] = layer(); m.translate(0, 2 * water); m.scale(1, -1); m.drawImage(canvas, 0, 0);
    if (clear) { m.filter = `blur(${clear * u}px)`; m.beginPath(); m.rect(0, 0, w, h * 0.53); m.clip(); m.drawImage(canvas, 0, 0); }   // the sun itself becomes a soft light on the water
    const [streak, s] = layer(), depth = h - water;
    s.filter = `blur(${0.8 * u}px)`; s.globalAlpha = 1 / 7;
    for (let i = 0; i < 7; i++) { s.globalAlpha = 1 / (i + 1); s.drawImage(flip, 0, (i - 3) * stretch * u); }
    const strip = Math.max(1, Math.round(2 * u));
    for (let y = 0; y < depth; y += strip) {
      const q = y / depth, sway = (0.35 * Math.sin(y / ((4 + 12 * q) * u)) + r(-1, 1) * r(0, 1)) * (2 + 24 * q) * u;
      g.drawImage(streak, 0, water + y * 0.92, w, strip, sway, water + y, w, strip);
    }
    g.fillStyle = ramp(water, h, shade); g.fillRect(0, water, w, depth);
  };
  // light bleeding out of the brightest parts, then the fall-off of a lens and a little grain
  const develop = (cut, bloom, vignette) => {
    const [sheet, c] = layer(); c.filter = `brightness(${cut}) contrast(2.6)`; c.drawImage(canvas, 0, 0);
    g.save(); g.globalCompositeOperation = 'screen';
    [[7, 0.6], [26, 0.5], [80, 0.42]].forEach(([blur, a]) => { g.filter = `blur(${blur * u}px)`; g.globalAlpha = a * bloom; g.drawImage(sheet, 0, 0); });
    g.restore();
    const far = Math.hypot(w, h) / 2, v = g.createRadialGradient(w / 2, h * 0.47, far * 0.42, w / 2, h * 0.5, far);
    v.addColorStop(0, 'rgba(4, 5, 18, 0)'); v.addColorStop(1, `rgba(4, 5, 18, ${vignette})`);
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    const tile = document.createElement('canvas'); tile.width = tile.height = 256;
    const t = tile.getContext('2d'), px = t.createImageData(256, 256);
    for (let i = 0; i < px.data.length; i += 4) { const v2 = rng.next() * 255; px.data[i] = px.data[i + 1] = px.data[i + 2] = v2; px.data[i + 3] = 13; }
    t.putImageData(px, 0, 0);
    g.save(); g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(tile, 'repeat'); g.fillRect(0, 0, w, h); g.restore();
  };
  const pine = (c, x, y, tall) => {
    c.beginPath(); c.moveTo(x, y - tall);
    const rows = 9, side = (s) => { for (let k = 1; k <= rows; k++) { const q = s > 0 ? k / rows : (rows - k + 1) / rows, half = tall * 0.21 * q * (0.8 + 0.4 * rng.next());
      if (s > 0) { c.lineTo(x + half, y - tall * (1 - q) + tall * 0.03); c.lineTo(x + half * 0.42, y - tall * (1 - q)); }
      else { c.lineTo(x - half * 0.42, y - tall * (1 - q)); c.lineTo(x - half, y - tall * (1 - q) + tall * 0.03); } } };
    side(1); c.lineTo(x + tall * 0.012, y); c.lineTo(x - tall * 0.012, y); side(-1); c.closePath(); c.fill();
  };

  if (day) {   // sunrise: ridges one behind another with mist between them, pines, a still lake
    g.fillStyle = ramp(0, water, [[0, '#1b2b5c'], [0.32, '#6d5590'], [0.56, '#d9777c'], [0.76, '#ffb27a'], [1, '#ffe4b4']]); g.fillRect(0, 0, w, h);
    const sx = w * 0.63, sy = h * 0.455;
    glow(g, sx, sy, 1100 * u, 700 * u, '255, 196, 130', 0.6);
    clouds(17, 0.05, 0.37, '74, 58, 112', '255, 170, 140', 0.55);
    glow(g, sx, sy, 380 * u, 380 * u, '255, 236, 190', 0.95);
    g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(sx, sy, 62 * u, 0, 7); g.fill();
    ['#e2a08e', '#bf7a85', '#8d567a', '#573a66', '#2a2349'].forEach((colour, k) => {
      const base = h * (0.52 + 0.038 * k), tall = (230 - 30 * k) * u, p = [r(0, 6), r(0, 6), r(0, 6), r(0, 6)], steep = 1.7 + 0.45 * k;
      const top = (x) => { const q = x / (1080 * u); let s = 0, a = 0.52, f = steep;   // sharp crests: folded sines, finer and finer
        for (let i = 0; i < 6; i++) { s += a * (1 - Math.abs(Math.sin(q * f + p[i % 4] * (i + 1)))); a *= 0.46; f *= 2.13; } return base - tall * (s - 0.3); };
      const face = g.createLinearGradient(0, base - tall, 0, base + 90 * u);
      face.addColorStop(0, colour); face.addColorStop(1, ['#ffd9b0', '#f3b7a0', '#d18d92', '#8d5f83', '#3a2c58'][k]);
      g.fillStyle = face; g.beginPath(); g.moveTo(0, water);
      for (let x = 0; x <= w + 2 * u; x += 2 * u) g.lineTo(x, top(x));
      g.lineTo(w, water); g.fill();
      if (k > 2) { g.fillStyle = k > 3 ? '#1c1838' : '#4a3260'; for (let x = r(0, 20) * u; x < w; x += r(k > 3 ? 9 : 5, k > 3 ? 30 : 15) * u) pine(g, x, top(x) + 6 * u, r(0.5, 1) * (k > 3 ? 92 : 44) * u); }
      if (k < 4) for (let i = 0; i < 9; i++) glow(g, r(0, 1) * w, base + r(0, 70) * u, r(240, 520) * u, r(18, 46) * u, '255, 214, 178', 0.30 - 0.04 * k);
    });
    mirror(5, [[0, 'rgba(255, 190, 150, 0.16)'], [0.25, 'rgba(70, 48, 96, 0.28)'], [1, 'rgba(12, 14, 40, 0.86)']], 130);
    glow(g, sx, 2 * water - sy, 260 * u, 330 * u, '255, 196, 140', 0.5);
    for (let i = 0; i < 150; i++) {   // the sun's path
      const q = (i / 150) ** 1.7, y = water + (h - water) * q + 2 * u, half = (10 + 120 * q) * u * r(0.2, 1);
      g.fillStyle = `rgba(255, 226, 176, ${(0.85 * (1 - q) ** 1.4 * r(0.4, 1)).toFixed(3)})`;
      g.beginPath(); g.ellipse(sx + r(-1, 1) * (26 + 120 * q) * u, y, half, (1 + 3.4 * q) * u, 0, 0, 7); g.fill();
    }
    for (let i = 0; i < 12; i++) glow(g, r(0, 1) * w, water + r(-14, 14) * u, r(200, 460) * u, r(10, 24) * u, '255, 220, 190', 0.3);
    g.fillStyle = '#0c0b20';   // the near bank, out of the light
    for (const [x, t] of [[-0.02, 760], [0.1, 560], [0.2, 380], [1.02, 500], [0.93, 330]]) pine(g, x * w, h * 1.01, t * u);
    g.strokeStyle = '#0c0b20'; g.lineCap = 'round';
    for (let i = 0; i < 90; i++) { const x = r(0, 1) * w, t = r(40, 170) * u, bend = r(-26, 40) * u; g.lineWidth = r(1.4, 3.6) * u; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, h - t * 0.6, x + bend, h - t); g.stroke(); }
    develop(0.62, 0.62, 0.5);
  } else {   // night: towers in haze, signs, lamps along the bank, all of it again in the river
    g.fillStyle = ramp(0, water, [[0, '#050818'], [0.42, '#101c49'], [0.74, '#3b3f86'], [0.9, '#8a5a9a'], [1, '#d98a86']]); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(214, 226, 255, ${r(0.1, 0.8).toFixed(3)})`; const d = r(0.7, 2.4) * u; g.beginPath(); g.arc(r(0, w), r(0, h * 0.42), d / 1.4, 0, 7); g.fill(); }
    const mx = w * 0.27, my = h * 0.215;
    clouds(10, 0.2, 0.42, '44, 48, 104', '142, 120, 190', 0.5);
    glow(g, mx, my, 420 * u, 420 * u, '150, 180, 255', 0.5);
    const disc = g.createRadialGradient(mx - 20 * u, my - 18 * u, 0, mx, my, 62 * u); disc.addColorStop(0, '#ffffff'); disc.addColorStop(1, '#c6d6ff');
    g.fillStyle = disc; g.beginPath(); g.arc(mx, my, 60 * u, 0, 7); g.fill();
    g.fillStyle = 'rgba(120, 142, 205, 0.35)'; for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(0, 0.8), d = (8 + 4.4 * i) * u; g.beginPath(); g.arc(mx + Math.cos(a) * d, my + Math.sin(a) * d, r(3, 11) * u, 0, 7); g.fill(); }
    const signs = ['255, 74, 150', '66, 224, 255', '255, 168, 64', '150, 110, 255'];
    [['#454b90', '#7a6aa6', 0.16, 96, 820, 5], ['#2a3170', '#4d4a8c', 0.3, 130, 700, 7], ['#161d4c', '#2c2f68', 0.44, 165, 560, 9], ['#080c26', '#12173c', 0.5, 210, 380, 12]].forEach(([top, foot, lit, wide, tall, pane], k) => {
      for (let x = -r(10, 60) * u; x < w;) {
        const bw = Math.round(r(0.5, 1) * wide * u), peak = 1 - 0.55 * Math.abs((x + bw / 2) / w - 0.6), bh = r(0.45, 1) * tall * peak * u, y = water - bh;
        const face = g.createLinearGradient(x, y, x + bw * 0.4, water); face.addColorStop(0, top); face.addColorStop(1, foot);
        g.fillStyle = face; g.fillRect(x, y, bw, bh);
        const kind = rng.next();
        if (kind > 0.66) { g.fillRect(x + bw * 0.2, y - 34 * u, bw * 0.6, 35 * u); g.fillRect(x + bw * 0.34, y - 62 * u, bw * 0.32, 30 * u); }
        else if (kind > 0.4) { g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x + bw * r(0.3, 0.7), y - r(30, 80) * u); g.lineTo(x + bw, y + 1); g.fill(); }
        if (kind > 0.55) { const ax = x + bw / 2, ah = r(60, 130) * u; g.fillRect(ax - 1.4 * u, y - ah, 2.8 * u, ah); glow(g, ax, y - ah, 26 * u, 26 * u, '255, 70, 70', 0.9); }
        g.fillStyle = 'rgba(160, 180, 255, 0.16)'; g.fillRect(x, y, 2.4 * u, bh);   // the edge the moon finds
        const sx = pane * 1.75 * u, sy = pane * 2.3 * u, warm = rng.next() > 0.3;
        for (let yy = y + sy; yy < water - sy * 1.4; yy += sy) {
          const floor = rng.next(), office = floor > 0.88 ? 0.95 : floor < 0.2 ? 0.04 : lit;
          for (let xx = x + sx * 0.7; xx < x + bw - sx * 1.1; xx += sx) {
            const on = rng.next() < office, v = rng.next();
            g.fillStyle = on ? (v > 0.86 ? `rgba(150, 226, 255, ${(0.5 + 0.5 * v).toFixed(2)})` : warm ? `rgba(255, ${(178 + 50 * v) | 0}, ${(96 + 70 * v) | 0}, ${(0.45 + 0.55 * v).toFixed(2)})` : `rgba(255, 236, 200, ${(0.35 + 0.5 * v).toFixed(2)})`) : 'rgba(8, 12, 40, 0.32)';
            g.fillRect(xx, yy, pane * u, pane * 1.35 * u);
          }
        }
        if (k > 0 && rng.next() > 0.58) {   // an upright sign on the wall
          const c = signs[(rng.next() * 4) | 0], sw = r(16, 26) * u, sh = Math.min(bh * 0.5, r(90, 220) * u), px = x + bw - sw * 0.7, py = y + bh * r(0.12, 0.3);
          glow(g, px + sw / 2, py + sh / 2, sh * 1.1, sh * 1.3, c, 0.42);
          g.fillStyle = '#0a0d24'; g.fillRect(px, py, sw, sh); g.strokeStyle = `rgb(${c})`; g.lineWidth = 3 * u; g.strokeRect(px, py, sw, sh);
          g.fillStyle = '#ffffff'; for (let yy = py + 11 * u; yy < py + sh - 14 * u; yy += 21 * u) { g.fillStyle = `rgb(${c})`; g.fillRect(px + sw * 0.26, yy, sw * 0.48, r(4, 11) * u); }
        }
        x += bw + r(-6, 12) * u;
      }
      if (k < 3) for (let i = 0; i < 12; i++) glow(g, r(0, 1) * w, water - r(0, 170 - 40 * k) * u, r(260, 560) * u, r(60, 150) * u, k ? '110, 92, 190' : '220, 130, 170', 0.15);
    });
    g.fillStyle = '#060922'; g.fillRect(0, water - 13 * u, w, 14 * u);
    for (let x = 34 * u; x < w; x += 92 * u) { g.fillStyle = '#060922'; g.fillRect(x - 1.5 * u, water - 56 * u, 3 * u, 46 * u); glow(g, x, water - 58 * u, 62 * u, 62 * u, '255, 206, 130', 0.85); g.fillStyle = '#fff6df'; g.beginPath(); g.arc(x, water - 58 * u, 5 * u, 0, 7); g.fill(); }
    mirror(13, [[0, 'rgba(8, 12, 44, 0.12)'], [0.5, 'rgba(6, 10, 38, 0.38)'], [1, 'rgba(3, 5, 20, 0.86)']]);
    develop(0.72, 0.72, 0.55);
  }
  return canvas;
}

/** Draw a picture into the canvas so that it covers the frame (centred, the overflow cropped). */
export async function drawPictureFile(canvas, url) {
  const img = new Image(); img.src = url; await img.decode();
  const {width: w, height: h} = canvas, s = Math.max(w / img.width, h / img.height);
  canvas.getContext('2d').drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
  return canvas;
}

/**
 * createTransition({canvas, transition, source, settings, width, height, fps, hold, length, ease, from, to})
 * Holds the first picture for `hold` seconds, runs the transition over `length` seconds, holds the second.
 */
export function createTransition({canvas, transition, source, settings = {}, width = 1080, height = 1920, fps = 30,
  hold = 0.25, length = 1, ease = 'inOut', from, to}) {
  if (!easings[ease]) throw new RangeError(`ease must be one of ${Object.keys(easings).join(', ')}`);
  canvas.width = width; canvas.height = height;
  const gl = canvas.getContext('webgl', {preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false});
  if (!gl) throw new Error('WebGL is not available');
  const compile = (type, text) => {
    const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${transition}: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, buildFragment(source, settings)));
  gl.bindAttribLocation(program, 0, 'aPos');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`${transition}: ${gl.getProgramInfoLog(program)}`);
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = (unit, image) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  texture(0, from); texture(1, to);
  gl.uniform1i(gl.getUniformLocation(program, 'uFrom'), 0);
  gl.uniform1i(gl.getUniformLocation(program, 'uTo'), 1);
  gl.uniform1f(gl.getUniformLocation(program, 'ratio'), width / height);
  const uProgress = gl.getUniformLocation(program, 'progress');
  const duration = hold * 2 + length;
  const progressAt = (t) => easings[ease](Math.min(1, Math.max(0, (t - hold) / length)));
  const engine = defineEngine({
    id: 'gl-transition', width, height, fps, duration,
    seek(t) {
      gl.viewport(0, 0, width, height);
      gl.uniform1f(uProgress, progressAt(t));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.finish();
    },
  });
  return {engine, canvas, progressAt};
}
