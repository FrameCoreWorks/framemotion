// Studio light: a drawn picture (flat colours, big type, a chart, a phone) set in a lit room. Original FrameCore Works
// code (Apache-2.0). It runs in the engine's page, on the finished picture, for the engines whose registry entry has
// "light"; the setting `light` turns it up, down or off (0). Nothing in the picture moves and no edge is touched:
//   lamp    one soft lamp that travels a slow closed path, brighter near, falling off to the corners
//   spill   what is bright lights the dark around it; what stands on a pale ground drops a soft shadow below it
//   haze    air in the dark parts, in the picture's own colour near the lamp and the opposite temperature away from it
//   grain   fine, quiet, new on every frame: it also keeps the gradients from banding
// Every value comes from the pixel, its surroundings and the film's own time, never from the frame before, and nothing
// is decided per film ("the ground is black"), so a wipe from orange to black changes the light as smoothly as the picture.

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D pic; uniform vec2 size; uniform float phase, amount, seed;
in vec2 uv; out vec4 outColor;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float cloud(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// a smooth blur from the picture's own mip levels: twelve points on a golden spiral, so no box shows
vec3 soft(vec2 at, float radius) {
  float lod = max(0.0, log2(radius * 0.7)); vec3 s = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 12.0), k = exp(-r * r * 1.6);
    s += textureLod(pic, at + vec2(cos(a), sin(a)) * r * radius / size, lod).rgb * k; w += k; }
  return s / w;
}
vec3 encode(vec3 c) { return mix(12.92 * c, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec4 src = textureLod(pic, uv, 0.0);
  vec3 c = src.rgb;
  float least = min(size.x, size.y);
  vec2 p = uv * size / least, full = size / least;
  float a = phase * 6.2831853;
  vec2 lamp = full * vec2(0.5 + 0.26 * cos(a + 2.4), 0.34 + 0.16 * sin(a + 2.4));
  vec3 room = soft(mix(uv, vec2(0.5), 0.35), least * 0.42);
  float bright = smoothstep(0.10, 0.45, luma(room));        // a pale room or a dark one, and everything between
  float d = length((p - lamp) * vec2(1.0, 0.9)), key = exp(-d * d * 1.5);
  // the lamp falls on everything alike, so colours keep their hue and their order
  vec3 col = c * mix(1.0, mix(0.70, 1.10, key), amount * mix(0.75, 0.5, bright));
  // Each soft pass takes twelve samples. Skip only terms with exactly zero weight.
  // Both spill and haze use wide, and both vanish when bright reaches one.
  // spill: only onto what is darker than its surroundings
  vec3 wide = vec3(0.0);
  if (bright < 1.0) {
    vec3 near = soft(uv, least * 0.045);
    wide = soft(uv, least * 0.16);
    vec3 glow = max(near - c, 0.0) * 0.07 + max(wide - c, 0.0) * 0.15;
    col += glow * amount * (1.0 - bright);
  }
  // shadow: only on what is paler than what stands above it, lit from above
  float pale = smoothstep(0.25, 0.6, luma(c));
  if (bright > 0.0 && pale > 0.0) {
    vec3 under = min(soft(uv - vec2(0.0, 0.022) * least / size, least * 0.03) - c, 0.0) * 0.20 + min(soft(uv - vec2(0.0, 0.05) * least / size, least * 0.09) - c, 0.0) * 0.22;
    col += under * amount * bright * pale;
  }
  // haze in the dark parts
  float dark = (1.0 - bright) * smoothstep(0.12, 0.0, luma(c));
  if (dark > 0.0) {
    vec3 hue = wide * 0.6 + room; float m = max(hue.r, max(hue.g, hue.b));
    hue = m > 1e-4 ? hue / m : vec3(0.8);
    float grey = 1.0 - smoothstep(0.05, 0.4, 1.0 - min(hue.r, min(hue.g, hue.b)));   // grey air looks like fog: thin it
    float warm = smoothstep(-0.12, 0.12, hue.r - hue.b);
    vec3 cool = mix(vec3(1.0, 0.42, 0.18), vec3(0.16, 0.30, 0.80), warm);
    float air = smoothstep(0.2, 0.8, cloud(p * 1.6 + vec2(cos(a), sin(a)) * 0.35 + 5.0));
    col += dark * amount * (hue * key * (0.004 + 0.026 * air) * mix(1.0, 0.4, grey) + cool * exp(-pow(length(p - (full - lamp)), 2.0) * 1.8) * (0.003 + 0.020 * air));
  }
  vec3 o = encode(clamp(col, 0.0, 1.0));
  float l = luma(o), g = (hash(gl_FragCoord.xy + seed * 17.13) - 0.5) * 0.65 + (hash(floor(gl_FragCoord.xy * 0.5) + seed * 5.7) - 0.5) * 0.35;
  o += g * amount * 0.045 * (0.5 + 1.2 * l * (1.0 - l)) ;
  outColor = vec4(clamp(o, 0.0, 1.0), src.a);
}`;

/** Runs in the page: window.__fmLight(canvas or image, w, h) gives the lit picture; window.__fmMoment is the frame's own time. */
export const LIGHT = `window.__fmLight = (() => {
  let gl = null, canvas, at;
  const start = () => {
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2', {preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false});
    if (!gl) throw new Error('studio light needs WebGL 2; set "light": 0 to render without it');
    const make = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('studio light: ' + gl.getShaderInfoLog(s)); return s; };
    const program = gl.createProgram();
    gl.attachShader(program, make(gl.VERTEX_SHADER, '#version 300 es\\nout vec2 uv; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }'));
    gl.attachShader(program, make(gl.FRAGMENT_SHADER, ${JSON.stringify(FRAGMENT)}));
    gl.linkProgram(program); gl.useProgram(program);
    at = Object.fromEntries(['size', 'phase', 'amount', 'seed'].map((n) => [n, gl.getUniformLocation(program, n)]));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  return (source, w, h) => {
    if (!gl) start();
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    const m = window.__fmMoment ?? {phase: 0, frame: 0};
    gl.uniform2f(at.size, w, h); gl.uniform1f(at.phase, m.phase); gl.uniform1f(at.amount, window.__fmLightAmount); gl.uniform1f(at.seed, m.frame % 977 + 1);
    // Cover clips the finished light to a window. Keep the complete input
    // and mip chain for all the soft taps, but shade only what will be seen.
    const f = window.__fmFit;
    if (f?.fit === 'cover') {
      const scale = Math.max(f.width / w, f.height / h);
      const fw = f.width / scale, fh = f.height / scale;
      // Keep a border for drawImage's high quality reconstruction filter.
      const pad = Math.ceil(8 / Math.min(1, scale));
      const left = (w - fw) * f.x, bottom = (h - fh) * (1 - f.y);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.floor(left) - pad, Math.floor(bottom) - pad, Math.ceil(fw) + 2 * pad + 1, Math.ceil(fh) + 2 * pad + 1);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (f?.fit === 'cover') gl.disable(gl.SCISSOR_TEST);
    return canvas;
  };
})();`;
