// Several shader passes in one picture (WebGL 2): draw into a floating-point target, read it in the next pass, and
// find broken numbers before they become a white blot. Original FrameCore Works code (Apache-2.0). No clock, network
// or process access; the caller owns the canvas. How to use it: references/engine-building.md, "Several passes".
const VERTEX = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

/**
 * createPasses(gl) returns:
 *   program(fragment, vertex?)       a compiled shader; a mistake throws with the shader's own message
 *   target(width, height, options?)  a picture to draw into: 16-bit float by default ({bits: 8 | 16 | 32}, {smooth: false} for exact texels)
 *   draw(program, into, uniforms)    fills `into` (null = the canvas). A uniform is a number, a list of 1 to 4 numbers, {int}, a target
 *                                    (bound as a sampler2D), or {array, size} for arrays of vectors. A name the shader
 *                                    dropped because nothing uses it is skipped.
 *   broken(target)                   how many pixels hold NaN or infinity: 0 in a healthy picture
 */
export function createPasses(gl) {
  if (!(gl instanceof WebGL2RenderingContext)) throw new TypeError('createPasses needs a WebGL 2 context.');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This graphics driver cannot draw into float targets.');
  gl.getExtension('OES_texture_float_linear');
  gl.bindVertexArray(gl.createVertexArray());

  function program(fragment, vertex = VERTEX) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`Shader: ${gl.getShaderInfoLog(shader)}`);
      gl.attachShader(p, shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Shader link: ${gl.getProgramInfoLog(p)}`);
    const uniforms = new Map();
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const {name, type, size} = gl.getActiveUniform(p, i);
      uniforms.set(name.replace(/\[0\]$/, ''), {at: gl.getUniformLocation(p, name), type, size});
    }
    return {program: p, uniforms};
  }

  function target(width, height, {bits = 16, smooth = true} = {}) {
    const format = {8: gl.RGBA8, 16: gl.RGBA16F, 32: gl.RGBA32F}[bits];
    if (!format) throw new RangeError('bits must be 8, 16 or 32.');
    const texture = gl.createTexture(), frame = gl.createFramebuffer(), filter = smooth ? gl.LINEAR : gl.NEAREST;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`A ${width}x${height} target with ${bits} bits cannot be drawn into here.`);
    return {width, height, bits, texture, frame};
  }

  function set({at, type, size}, name, value, unit) {
    if (value?.texture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, value.texture); gl.uniform1i(at, unit); return unit + 1; }
    if (type === gl.INT || type === gl.BOOL || type === gl.SAMPLER_2D) { gl.uniform1i(at, value?.int ?? Number(value)); return unit; }
    const list = value?.array ?? (typeof value === 'number' ? [value] : value), n = value?.size ?? list.length / (value?.array ? size : 1);
    if (!list?.length || ![1, 2, 3, 4].includes(n) || !list.every(Number.isFinite)) throw new TypeError(`Uniform ${name} needs finite numbers (got ${JSON.stringify(value)}).`);
    gl[`uniform${n}fv`](at, list);
    return unit;
  }

  function draw(shader, into, uniforms = {}) {
    for (const v of Object.values(uniforms)) if (into && v === into) throw new Error('A pass cannot read the target it draws into: use two and swap them.');
    gl.bindFramebuffer(gl.FRAMEBUFFER, into?.frame ?? null);
    gl.viewport(0, 0, into?.width ?? gl.drawingBufferWidth, into?.height ?? gl.drawingBufferHeight);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(shader.program);
    let unit = 0;
    for (const [name, value] of Object.entries(uniforms)) if (shader.uniforms.has(name)) unit = set(shader.uniforms.get(name), name, value, unit);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function broken(t) {
    const px = new Float32Array(t.width * t.height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame);
    gl.readPixels(0, 0, t.width, t.height, gl.RGBA, gl.FLOAT, px);
    let count = 0;
    for (let i = 0; i < px.length; i += 4) if (!Number.isFinite(px[i] + px[i + 1] + px[i + 2])) count += 1;
    return count;
  }
  return {program, target, draw, broken};
}
