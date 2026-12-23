// Effect stacks from pixi-filters and one of our own (blast). Each returns its filters and at(t, f), which sets every
// time-driven value from the time t and the frame number f alone (no state carried between frames).
// Pixel sizes are written for a 540-pixel frame and multiplied by k (shorter side / 540), so a
// 1080×1920 reel looks like the preview. Random steps count from f, never from a rounded t.

const smooth = (x) => { const c = Math.min(Math.max(x, 0), 1); return c * c * (3 - 2 * c); };

export const EFFECTS = {
  /** A ring of distortion from the centre, twice. */
  shockwave(F, {width, height, k}) {
    const wave = new F.ShockwaveFilter({center: {x: width / 2, y: height / 2}, amplitude: 28 * k, wavelength: 140 * k,
      brightness: 1.15, speed: 420 * k, radius: -1});
    return {filters: [wave], at(t) { wave.time = t % 2; }};   // the ring leaves the frame in about 1.2 s
  },
  /** The same blast as light through glass: a wall of thick air that bends, splits and lights the picture as it passes. */
  blast(F, {width, height, k, PIXI}) {
    const blast = PIXI.Filter.from({
      gl: {vertex: PIXI.defaultFilterVert, fragment: `precision highp float;
        in vec2 vTextureCoord; out vec4 finalColor;
        uniform sampler2D uTexture; uniform vec4 uInputSize; uniform vec4 uInputClamp;
        uniform vec2 uCentre; uniform float uRadius, uWidth, uPower, uFlash, uScale;
        vec3 at(vec2 px) { return texture(uTexture, clamp(px * uInputSize.zw, uInputClamp.xy, uInputClamp.zw)).rgb; }
        void main() {
          vec2 px = vTextureCoord * uInputSize.xy, d = px - uCentre; float r = length(d); vec2 n = d / max(r, 1.0);
          // the front is steep outside and long inside, with two weaker ones behind it
          float bend = 0.0, edge = 0.0;
          for (int i = 0; i < 3; i++) { float x = (r - uRadius + float(i) * uWidth * 1.7) / uWidth, a = i == 0 ? 1.0 : i == 1 ? 0.42 : 0.18;
            float s = x > 0.0 ? exp(-x * x * 9.0) : exp(-x * x * 1.6);
            bend += a * s * (x > 0.0 ? 1.0 : cos(x * 2.4)); edge += a * exp(-x * x * 60.0); }
          float push = bend * uPower;
          vec3 c = vec3(0.0), w = vec3(0.0);
          for (int i = 0; i < 9; i++) { float q = float(i) / 8.0; vec3 k = vec3(1.0 - smoothstep(0.0, 0.6, q), 1.0 - abs(q - 0.5) * 2.0, smoothstep(0.4, 1.0, q)) + 0.02;
            c += at(px - n * push * (0.72 + 0.62 * q)) * k; w += k; }
          c /= w;
          float lit = dot(c, vec3(0.3, 0.59, 0.11));
          c *= 1.0 + 1.5 * bend * uPower / (46.0 * uScale);                                    // the picture brightens as the front reaches it
          c += edge * uPower / (46.0 * uScale) * mix(vec3(0.35, 0.62, 1.0), vec3(1.0, 0.86, 0.7), lit) * 0.55;
          float core = exp(-r * r / (uScale * uScale * 5200.0)), halo = exp(-r / (uScale * 120.0));
          float ray = pow(abs(cos(atan(d.y, d.x) * 3.0 + 0.4)), 40.0) * exp(-r / (uScale * 150.0));
          c += uFlash * (vec3(1.0, 0.97, 0.9) * core * 2.2 + vec3(0.62, 0.78, 1.0) * halo * 0.75 + vec3(0.8, 0.9, 1.0) * ray * 0.8);
          c = c / (1.0 + max(max(c.r, max(c.g, c.b)) - 1.0, 0.0));
          finalColor = vec4(c, 1.0);
        }`},
      resources: {blast: {uCentre: {value: new Float32Array([width / 2, height * 0.42]), type: 'vec2<f32>'}, uRadius: {value: 0, type: 'f32'},
        uWidth: {value: 78 * k, type: 'f32'}, uPower: {value: 0, type: 'f32'}, uFlash: {value: 0, type: 'f32'}, uScale: {value: k, type: 'f32'}}},
    });
    const u = blast.resources.blast.uniforms, reach = Math.hypot(width, height) * 0.62;
    return {filters: [blast], at(t) {
      const x = t % 2 - 0.22, go = Math.max(0, x), out = 1 - Math.exp(-go * 1.9);   // a breath in, then fast and slowing down
      u.uRadius = x < 0 ? 60 * k * (1 - smooth(1 + x / 0.22)) : out * reach * 1.25;
      u.uPower = x < 0 ? -20 * k * smooth(1 + x / 0.22) : 46 * k * Math.exp(-go * 1.5) * Math.min(1, go * 14 + 0.2);
      u.uFlash = x < 0 ? 0.25 * smooth(1 + x / 0.22) : Math.exp(-go * 7);
    }};
  },
  /** Light rays that drift, with a soft bloom. */
  godrays(F, {k}) {
    const rays = new F.GodrayFilter({angle: 25, gain: 0.55, lacunarity: 2.6, parallel: true, time: 0, alpha: 1});
    const bloom = new F.AdvancedBloomFilter({threshold: 0.6, bloomScale: 0.6, brightness: 1, blur: 6 * k, quality: 6});
    return {filters: [rays, bloom], at(t) { rays.time = t * 0.6; }};
  },
  /** An old screen: lines, curvature, noise and a slow roll. */
  crt(F, {k, fps, seed}) {
    const crt = new F.CRTFilter({curvature: 3, lineWidth: 2 * k, lineContrast: 0.35, noise: 0.25, noiseSize: 1.2 * k,
      vignetting: 0.35, vignettingAlpha: 0.8, vignettingBlur: 0.3});
    // New noise 24 times a second, from the seed.
    return {filters: [crt], at(t, f) { crt.time = t * 4; crt.seed = ((Math.floor((f * 24) / fps) + seed) * 0.618034) % 1; }};
  },
  /** Digital glitch slices with a colour split that builds and settles. */
  glitch(F, {k}) {
    const glitch = new F.GlitchFilter({slices: 12, offset: 0, direction: 0, fillMode: 2, average: false,
      red: {x: 0, y: 0}, green: {x: 0, y: 0}, blue: {x: 0, y: 0}});
    return {filters: [glitch], at(t) {
      const amount = smooth(t / 1.2) * (1 - smooth((t - 2.6) / 1.2));
      glitch.offset = 60 * k * amount;
      glitch.red = {x: -8 * k * amount, y: 2 * k * amount};
      glitch.blue = {x: 8 * k * amount, y: -2 * k * amount};
      glitch.refresh();   // new random slices; Math.random is seeded by the caller
    }};
  },
};
