// Ink in a real dish of water: the last step of the "ink" look. Original FrameCore Works code (Apache-2.0).
// The simulation gives how much ink stands over each point. This pass puts that ink into water over a sheet of paper:
// the water's moving surface bends what lies below and throws a web of light on the paper, the ink soaks up light by its
// thickness, throws a soft shadow away from the lamp and catches a thin bright rim on the side that faces it.
// Everything comes from t. window.inkDish(width, height, paper) -> {canvas, draw(source, t)}.
(() => {
  'use strict';
  const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
  const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D ink; uniform vec2 size; uniform vec3 paper; uniform float t;
const float TAU = 6.2831853;
// the water: a few slow waves; xy = slope, z = height
vec3 water(vec2 p){
  vec3 w = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float f = float(i), a = f * 2.4 + 0.6, k = 5.0 + f * 3.1, s = 0.55 + 0.13 * f, amp = 0.5 / (1.0 + f * 0.75);
    vec2 d = vec2(cos(a), sin(a)); float ph = dot(p, d) * k + t * s * 1.4 + f * 1.7;
    w.xy += d * cos(ph) * k * amp; w.z += sin(ph) * amp;
  }
  return w * vec3(0.05, 0.05, 1.0);
}
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// the web of light: bright threads run where two slowly crossing swells are equally high
float thread(vec2 p, float s){
  p += 0.35 * vec2(noise(p * 1.3 + s * 0.4), noise(p * 1.3 + 7.0 - s * 0.3));
  float a = noise(p + vec2(s, s * 0.6)), b = noise(p * 1.07 + vec2(5.2 - s * 0.7, 1.3 + s * 0.8));
  return exp(-abs(a - b) * 15.0) * (0.35 + 0.9 * noise(p * 0.7 + 3.0));
}
float web(vec2 p){ return thread(p * 5.2, t * 0.3) + 0.55 * thread(p.yx * 8.5 + 4.0, t * 0.36); }
vec3 dye(vec2 p, float lod){ return textureLod(ink, clamp(p, 0.0, 1.0), lod).rgb; }
float thick(vec3 d){ return dot(d, vec3(0.3333)); }
vec3 linear(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  float unit = min(size.x, size.y); vec2 asp = size / unit, p = (uv - 0.5) * asp, toUv = 1.0 / asp;
  vec3 w = water(p);
  vec2 bent = uv + w.xy * 0.011 * toUv;
  vec2 lamp = normalize(vec2(-0.62, 0.78));                 // the lamp stands up and to the left
  float base = log2(unit / 1080.0);
  // paper: fibres, the lamp's fall-off, the web of light
  vec2 g = p * 1080.0;
  float grain = noise(g * vec2(0.11, 0.35)) * 0.5 + noise(g * vec2(0.4, 0.12) + 9.0) * 0.3 + noise(g * 0.8) * 0.2;
  float lit = 1.13 - 0.3 * smoothstep(0.1, 1.25, length(p - lamp * 0.62));
  // the shadow lies on the paper, a little away from the ink, and softens with distance
  vec2 off = -lamp * toUv;
  float shade = thick(dye(bent + off * 0.022, 4.5 + base)) * 0.55 + thick(dye(bent + off * 0.05, 6.0 + base)) * 0.75;
  vec3 sheet = linear(paper) * (1.0 + 0.09 * (grain - 0.5)) * lit * mix(vec3(1.0), vec3(0.42, 0.5, 0.66), clamp(shade * 0.95, 0.0, 0.85));
  float net = web(p + w.xy * 0.03);
  sheet *= 0.9 + 0.26 * net * (1.0 - clamp(shade * 1.2, 0.0, 0.85));
  // the ink: light passes it twice, so thin veils stay clear and thick folds go deep
  vec3 d = dye(bent, base), k = clamp(d, 0.0, 0.94);
  vec3 c = sheet * pow(1.0 - k, vec3(1.75));
  // relief: the ink body is lit from the lamp's side
  float e = 2.2 / 1080.0;
  float hx = thick(dye(bent + vec2(e, 0) * toUv, 1.2 + base)) - thick(dye(bent - vec2(e, 0) * toUv, 1.2 + base));
  float hy = thick(dye(bent + vec2(0, e) * toUv, 1.2 + base)) - thick(dye(bent - vec2(0, e) * toUv, 1.2 + base));
  float face = dot(vec2(-hx, -hy), lamp) * 3.4, body = smoothstep(0.03, 0.4, thick(d));
  vec3 tint = pow(1.0 - k, vec3(0.45));
  c += tint * body * max(face, 0.0) * 0.62;
  c *= 1.0 - body * clamp(-face, 0.0, 0.5) * 0.8;
  // the surface: a broad sheen and a few sharp glints of the lamp
  vec3 n = normalize(vec3(-w.xy * 0.55, 1.0)), h = normalize(vec3(lamp * 0.42, 1.0) + vec3(p * -0.35, 0.0));
  float s = max(dot(n, h), 0.0);
  c += vec3(1.0, 0.98, 0.94) * (0.05 * pow(s, 24.0) + 0.5 * pow(s, 900.0) * smoothstep(0.2, 0.9, noise(p * 9.0 + t * 0.3)));
  c *= 1.0 - 0.2 * smoothstep(0.45, 0.95, length((uv - 0.5) * vec2(1.0, 1.0)) * 1.25);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  o = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
  window.inkDish = (W, H, paper) => {
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const gl = canvas.getContext('webgl2', {preserveDrawingBuffer: true, antialias: false});
    if (!gl) throw new Error('the water of the ink look needs WebGL 2; set "water": "flat"');
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('ink dish: ' + gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(prog, n);
    gl.uniform2f(u('size'), W, H); gl.uniform3f(u('paper'), ...[1, 3, 5].map((i) => parseInt(paper.slice(i, i + 2), 16) / 255)); gl.uniform1i(u('ink'), 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.viewport(0, 0, W, H);
    return {canvas, draw(source, t) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1f(u('t'), t); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
    }};
  };
})();
