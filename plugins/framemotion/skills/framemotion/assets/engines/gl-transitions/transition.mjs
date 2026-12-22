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

/** Two built-in pictures, drawn in code, so the engine needs no files: warm discs and cool bands. */
export function drawDefaultPicture(canvas, which) {
  const g = canvas.getContext('2d');
  const {width: w, height: h} = canvas;
  const u = Math.min(w, h) / 1080, day = which === 'from';
  const rng = createRng(day ? 21 : 48), r = (a, b) => a + (b - a) * rng.next();
  const fill = (...stops) => { const s = g.createLinearGradient(0, 0, 0, h); stops.forEach(([at, c]) => s.addColorStop(at, c)); return s; };
  const glow = (x, y, size, colour) => {
    const s = g.createRadialGradient(x, y, 0, x, y, size);
    s.addColorStop(0, colour); s.addColorStop(1, colour.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = s; g.fillRect(x - size, y - size, 2 * size, 2 * size);
  };
  if (day) {   // sunrise over mountain ridges and a lake
    g.fillStyle = fill([0, '#28406f'], [0.3, '#b8678a'], [0.5, '#ffb27a'], [0.62, '#ffe2b0']); g.fillRect(0, 0, w, h);
    const sx = w * 0.62, sy = h * 0.47;
    glow(sx, sy, 620 * u, 'rgba(255, 226, 160, 0.75)');
    g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(sx, sy, 92 * u, 0, 7); g.fill();
    const shore = h * 0.7;
    ['#d98c86', '#a3607a', '#6b456c', '#38305a'].forEach((colour, k) => {
      const base = h * (0.53 + 0.04 * k), tall = (210 - 26 * k) * u, a = r(0, 6), b = r(0, 6), c = r(0, 6);
      g.fillStyle = colour; g.beginPath(); g.moveTo(0, shore);
      for (let x = 0; x <= w + 4 * u; x += 4 * u) {
        const q = x / (1080 * u);
        g.lineTo(x, base - tall * (0.5 * Math.abs(Math.sin(q * (2.1 + 0.5 * k) + a)) + 0.3 * Math.abs(Math.sin(q * 5.3 + b)) + 0.07 * Math.sin(q * 23 + c)));
      }
      g.lineTo(w, shore); g.fill();
      const mist = g.createLinearGradient(0, base - 60 * u, 0, shore);
      mist.addColorStop(0, 'rgba(255, 214, 170, 0)'); mist.addColorStop(1, `rgba(255, 214, 170, ${0.34 - 0.07 * k})`);
      g.fillStyle = mist; g.fillRect(0, base - 60 * u, w, shore - base + 60 * u);
    });
    const lake = g.createLinearGradient(0, shore, 0, h);
    lake.addColorStop(0, '#f3a57f'); lake.addColorStop(0.35, '#8d5a80'); lake.addColorStop(1, '#1d2547');
    g.fillStyle = lake; g.fillRect(0, shore, w, h - shore);
    for (let i = 0; i < 90; i++) {   // the sun's path on the water
      const q = i / 90, y = shore + (h - shore) * q * q + 3 * u, half = (26 + 210 * q) * u * r(0.3, 1);
      g.fillStyle = `rgba(255, 232, 186, ${0.75 * (1 - q)})`;
      g.fillRect(sx + r(-40, 40) * u * (0.4 + q) - half, y, half * 2, (2 + 5 * q) * u);
    }
  } else {   // a city at night, reflected in a river
    g.fillStyle = fill([0, '#070b22'], [0.45, '#17265a'], [0.68, '#4a4f92']); g.fillRect(0, 0, w, h);
    g.fillStyle = '#dfe8ff';
    for (let i = 0; i < 150; i++) { g.globalAlpha = r(0.2, 0.9); const d = r(1, 3.4) * u; g.fillRect(r(0, w), r(0, h * 0.5), d, d); }
    g.globalAlpha = 1;
    glow(w * 0.27, h * 0.24, 330 * u, 'rgba(170, 196, 255, 0.4)');
    g.fillStyle = '#eef3ff'; g.beginPath(); g.arc(w * 0.27, h * 0.24, 70 * u, 0, 7); g.fill();
    const bank = h * 0.7;
    [['#2a3570', 0.2, 230], ['#18204d', 0.55, 190], ['#0b1130', 0.8, 150]].forEach(([colour, lit, wide], k) => {
      for (let x = -40 * u; x < w;) {
        const bw = Math.round(r(0.55, 1) * wide * u), bh = Math.round(r(0.45, 1) * (640 - 150 * k) * u), top = bank - bh;
        g.fillStyle = colour; g.fillRect(x, top, bw, bh);
        if (rng.next() > 0.6) g.fillRect(x + bw / 2 - 2 * u, top - 60 * u, 4 * u, 60 * u);
        const step = 26 * u;
        for (let yy = top + 20 * u; yy < bank - 20 * u; yy += step * 1.3) for (let xx = x + 14 * u; xx < x + bw - 20 * u; xx += step) {
          if (rng.next() > lit * 0.6) continue;
          g.fillStyle = rng.next() > 0.25 ? `rgba(255, 205, 120, ${r(0.45, 1)})` : `rgba(150, 220, 255, ${r(0.4, 0.9)})`;
          g.fillRect(xx, yy, 11 * u, 16 * u);
        }
        x += bw + r(0, 14) * u;
      }
    });
    const depth = h - bank;   // the river: the bank mirrored, darkened, broken by ripples
    const mirror = document.createElement('canvas'); mirror.width = w; mirror.height = Math.max(1, Math.round(depth));
    const m = mirror.getContext('2d'); m.translate(0, bank); m.scale(1, -1); m.drawImage(canvas, 0, 0);
    const strip = Math.max(1, Math.round(5 * u));
    for (let y = 0; y < mirror.height; y += strip) g.drawImage(mirror, 0, y, w, strip, Math.sin(y / (17 * u)) * (3 + 14 * y / depth) * u, bank + y, w, strip);
    const dark = g.createLinearGradient(0, bank, 0, h);
    dark.addColorStop(0, 'rgba(10, 16, 48, 0.35)'); dark.addColorStop(1, 'rgba(6, 9, 28, 0.85)');
    g.fillStyle = dark; g.fillRect(0, bank, w, depth);
    g.fillStyle = 'rgba(150, 175, 255, 0.55)'; g.fillRect(0, bank - 1.5 * u, w, 3 * u);   // the waterline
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
