// A sheet of fluted glass in front of the shader (ours, Apache-2.0). Each flute is a lens: it bends what is behind it, splits
// the colours a little, carries a highlight from a slow lamp and darkens at the seam. Drawn from the shader's finished picture
// and the time alone, so a frame is always the same.
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D pic; uniform vec2 size; uniform float flutes, tilt, phase, seed, strength;
in vec2 uv; out vec4 o;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 at(vec2 p) { p = abs(p); p = 1.0 - abs(1.0 - p); return texture(pic, p).rgb; }
void main() {
  float least = min(size.x, size.y); vec2 p = (uv - 0.5) * size / least;
  float c = cos(tilt), s = sin(tilt); vec2 across = vec2(c, s), along = vec2(-s, c);
  float bow = 0.012 * sin(dot(p, along) * 3.1 + 1.0);                       // hand-drawn glass is never quite straight
  float x = (dot(p, across) + bow) * flutes, id = floor(x), f = (x - id) * 2.0 - 1.0;
  float bend = f * (0.55 + 0.45 * f * f), wob = hash(vec2(id, 7.0)) - 0.5;
  vec3 col = vec3(0.0), w = vec3(0.0);
  for (int i = 0; i < 7; i++) { float q = float(i) / 6.0;
    float push = strength * (bend * (2.35 + 0.62 * (q - 0.5)) + wob * 0.9) / flutes;
    vec3 k = vec3(1.0 - smoothstep(0.0, 0.62, q), 1.0 - abs(q - 0.5) * 2.0, smoothstep(0.38, 1.0, q)) + 0.03;
    col += at(uv + (across * push + along * push * 0.12) * least / size) * k; w += k; }
  col /= w;
  // the surface: a normal from the flute's curve, one soft lamp that drifts, a thin bright line and a seam
  vec3 n = normalize(vec3(across * f * 0.95 * strength, 1.0));
  vec3 lamp = normalize(vec3(0.75 * cos(phase) - 0.2, -0.85 + 0.25 * sin(phase * 0.8), 0.72));
  float spec = pow(max(dot(n, normalize(lamp + vec3(0.0, 0.0, 1.0))), 0.0), 90.0);
  float along_ = 0.55 + 0.45 * sin(dot(p, along) * 2.2 + id * 0.35 + phase);
  float l = dot(col, vec3(0.3, 0.59, 0.11));
  col *= mix(1.0, 0.80 + 0.34 * smoothstep(-1.0, 0.7, -f), strength);
  col += strength * spec * along_ * (0.16 + 0.75 * l) * mix(vec3(1.0), col / max(l, 0.05), 0.35);
  float seam = smoothstep(1.0, 0.90, abs(f)); col *= mix(1.0, 0.55 + 0.45 * seam, strength);
  col += strength * 0.10 * smoothstep(0.80, 0.90, f) * smoothstep(1.0, 0.93, f) * (0.3 + l);
  vec2 v = (uv - 0.5) * vec2(1.0, 1.0); col *= 1.0 - 0.75 * strength * smoothstep(0.30, 0.85, length(v));
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.35 * strength);
  col += (hash(gl_FragCoord.xy + seed * 17.13) - 0.5) * 0.030;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
const VERTEX = `#version 300 es
out vec2 uv; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;

/** createGlass({width, height, flutes, tilt, strength}) returns {canvas, draw(source, phase, frame)}. */
export function createGlass({width, height, flutes = 13, tilt = 0, strength = 1}) {
  const canvas = Object.assign(document.createElement('canvas'), {width, height});
  const gl = canvas.getContext('webgl2', {preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false});
  if (!gl) throw new Error('fluted glass needs WebGL 2; use "finish": "plain"');
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`fluted glass: ${gl.getShaderInfoLog(s)}`);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const u = (n) => gl.getUniformLocation(program, n);
  gl.viewport(0, 0, width, height); gl.uniform2f(u('size'), width, height); gl.uniform1f(u('flutes'), flutes);
  gl.uniform1f(u('tilt'), tilt * Math.PI / 180); gl.uniform1f(u('strength'), strength);
  const phase = u('phase'), seed = u('seed');
  return {canvas, draw(source, at, frame) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.uniform1f(phase, at); gl.uniform1f(seed, frame % 977 + 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
  }};
}
