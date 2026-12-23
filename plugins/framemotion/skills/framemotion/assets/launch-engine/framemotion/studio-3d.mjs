// The studio finish of the launch-3d engine (FrameCore Works code, Apache-2.0). Upstream's film draws every object
// with one matte light on a flat ground. These edits, made while the page is built, give the same film a studio:
// softboxes that every surface reflects, metal where the film asks for high gloss, a polished floor that mirrors
// the objects, a pool of light and soft shadows. Geometry, springs, camera, words and palette stay the film's.
export const STUDIO_3D = [
  ['uniform sampler2DShadow uSh;\nout vec4 o;', `uniform sampler2DShadow uSh; uniform sampler2D uRef; uniform vec2 uSize; uniform float uMirror;
out vec4 o;
float slab(vec2 p, vec2 at, vec2 half_, float soft){ vec2 d = abs(p - at) - half_; return (1.0 - smoothstep(-soft, soft, d.x)) * (1.0 - smoothstep(-soft, soft, d.y)); }
// what a surface sees when it looks along d: a dark room in the ground's colour, a wide softbox overhead, a tall one on
// each side and the lit floor below
vec3 room(vec3 d, float rough){
  float soft = 0.05 + rough * 0.9;
  vec3 wall = uBg * mix(0.5, min(2.6, 0.9 / max(uBg.r, max(uBg.g, uBg.b))), smoothstep(-0.5, 0.9, d.y)) + vec3(0.012);
  vec3 c = d.y < 0.0 ? mix(wall, min(uBg * 2.2, vec3(0.9)), smoothstep(0.0, 0.6, -d.y)) : wall;
  if (d.y > 0.02) c += vec3(1.0, 0.97, 0.93) * 2.6 * slab(d.xz / d.y, vec2(0.1, 0.35), vec2(1.5, 0.42), soft);
  if (d.x < -0.02) c += vec3(1.0, 0.93, 0.85) * 1.7 * slab(vec2(d.z, d.y) / -d.x, vec2(0.5, 0.45), vec2(0.3, 0.8), soft);
  if (d.x > 0.02) c += vec3(0.78, 0.88, 1.0) * 1.5 * slab(vec2(d.z, d.y) / d.x, vec2(0.35, 0.4), vec2(0.18, 0.9), soft);
  return c;
}`],
  ['  if (uFloor > 0.5) { o = vec4(srgb(uBg * (1.0 - uShadowK * (1.0 - sh))), 1.0); return; }', `  if (uFloor > 0.5) {
    float far = length(vW.xz), pool = exp(-far * far / 46.0);
    float wide = 0.0;
    for (int i = 0; i < 6; i++) for (int j = 0; j < 6; j++) { vec3 p = vL.xyz / vL.w * 0.5 + 0.5; wide += texture(uSh, vec3(p.xy + (vec2(float(i), float(j)) - 2.5) * 2.6 * uTexel, p.z - 0.0012)); }
    float top = max(uBg.r, max(uBg.g, uBg.b));   // a pale ground has less room to brighten
    vec3 lit = uBg * mix(mix(0.55, 0.86, top), clamp(0.92 / top, 1.0, 2.9), pool) * (1.0 - uShadowK * 1.35 * (1.0 - wide / 36.0) * smoothstep(20.0, 6.0, far));
    vec3 V = normalize(uCam - vW);
    float fres = 0.16 + 0.6 * pow(1.0 - max(V.y, 0.0), 4.0);
    vec4 r = vec4(0.0);
    for (int i = 0; i < 12; i++) { float a = float(i) * 2.399963, q = sqrt((float(i) + 0.5) / 12.0) * 0.011; r += textureLod(uRef, gl_FragCoord.xy / uSize + vec2(cos(a), sin(a)) * q * vec2(uSize.y / uSize.x, 1.0), 1.5); }
    r /= 12.0;
    lit += fres * pow(r.rgb, vec3(2.2)) * smoothstep(0.0, 0.5, r.a);
    o = vec4(srgb(lit), 1.0); return;
  }
  if (uMirror > 0.5 && vW.y < 0.0) discard;`],
  ['  c += vec3(spec * 0.85 + rim);                          // white light added: lighter, never a new hue', `  float metal = smoothstep(0.5, 0.62, uGloss) * 0.8, rough = mix(0.6, 0.06, sqrt(uGloss));
  float graze = pow(1.0 - max(dot(N, V), 0.0), 5.0), low = mix(0.64, 1.0, smoothstep(-0.1, 1.1, vW.y + max(N.y, 0.0)));
  vec3 seen = room(reflect(-V, N), rough);
  c = c * mix(1.0, 0.34, metal) * low;
  c += seen * mix(vec3(0.05 + 0.5 * graze) * (0.4 + uGloss), mix(uC, vec3(1.0), graze) * 0.95, metal) * low;
  c += vec3(spec * 0.35 + rim * 0.5);
  c = c / (1.0 + max(max(max(c.r, c.g), c.b) - 0.8, 0.0) * 0.55);   // highlights roll off instead of clipping to a patch`],
  ['  G.shN = 1024;', `  // the floor's mirror: the objects upside down, at half size, with smaller copies for the blur
  G.mw = Math.round(W / 2); G.mh = Math.round(H / 2);
  G.mTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G.mTex); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, G.mw, G.mh);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const md = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, md); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, G.mw, G.mh);
  G.mFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, G.mFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.mTex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, md);
  G.shN = 2048;`],
  ['  const bg = rgbOf(PAL.bg).map((v) => v / 255);', '  const bg = linOf(PAL.bg).map((v, i, all) => { v *= 0.55 + 0.31 * Math.max(...all); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; });'],
  ["gl.uniform1i(u.uSh, 0);\n", `gl.uniform1i(u.uSh, 0);
  gl.uniform1i(u.uRef, 1); gl.uniform2f(u.uSize, W, H);
  const solids = () => {
    gl.uniform1f(u.uFloor, 0);
    for (const d of draws) {
      const o = d.Ob.spec;
      gl.uniformMatrix4fv(u.uM, false, d.M); gl.uniformMatrix3fv(u.uNM, false, m4.normal(d.M));
      gl.uniform1f(u.uGloss, o.gloss != null ? o.gloss : 0.35); gl.uniform1f(u.uToon, o.toon ? 1 : 0);
      d.cp.gl.forEach((m, i) => { gl.uniform3fv(u.uC, i === 1 ? d.Ob.side : d.Ob.color); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); });
    }
  };
  if (WORLD.floor !== false) {
    const y = (WORLD.floor || {}).y || 0;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.mFb); gl.viewport(0, 0, G.mw, G.mh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(u.uVP, false, m4.mul(cam.vp, m4.trs([0, 2 * y, 0], [0, 0, 0], [1, -1, 1]))); gl.uniform3f(u.uCam, cam.eye[0], 2 * y - cam.eye[1], cam.eye[2]); gl.uniform1f(u.uMirror, 1);
    solids();
    gl.uniform1f(u.uMirror, 0); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uCam, cam.eye);
    gl.bindTexture(gl.TEXTURE_2D, G.mTex); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.viewport(0, 0, W, H);
  }
`],
];
