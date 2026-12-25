// FrameMotion's adapter for the bundled sprite-stacking viewer (scripts/viewer.html, MIT, Copyright (c) 2026
// Daniel White), which is loaded unchanged: it reads the viewer's own state and drawing functions, stops its
// clock, and draws one frame as a pure function of time. Original FrameCore Works code (Apache-2.0).
//
// renderFrameAt(t) sets the angle (a turntable) and the explode phase from t, calls the viewer's
// drawFrame() and copies its canvas, scaled up by whole pixels, into the centre of the film frame.
// Only the clear-weather modes are used: rain and snow in the viewer advance on the wall clock.
(() => {
  'use strict';
  const SPEC = window.STACK_SPEC;   // {width, height, fps, seconds, mode, turns, start_angle, squash, time_of_day, sun, outline, shadow, background, ground, scale, fill}
  const W = SPEC.width, H = SPEC.height;
  const out = document.createElement('canvas');
  out.id = 'fm';
  out.width = W; out.height = H;
  out.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483000';
  document.body.appendChild(out);
  const g = out.getContext('2d');
  const view = document.getElementById('view');

  // the viewer's clock must not move anything: no autoplay, clear weather
  state.playing = false;
  state.weather = 'clear';
  state.mode = SPEC.mode;
  state.squash = SPEC.squash;
  state.timeOfDay = SPEC.time_of_day;
  state.sunAngle = SPEC.sun;
  state.outline = SPEC.outline;
  state.shadow = SPEC.shadow;

  let scale = 0;

  window.FILM_INFO = {W, H, FPS: SPEC.fps, frames: Math.round(SPEC.seconds * SPEC.fps)};

  const renderFrameAt = async (t) => {
    const p = Math.min(1, Math.max(0, t / SPEC.seconds));
    state.playing = false;
    state.mode = SPEC.mode;
    state.angle = (((SPEC.start_angle + 360 * SPEC.turns * p) % 360) + 360) % 360;
    if (SPEC.mode === 'exploded') { state.playing = true; state.explodePhase = 2 * Math.PI * SPEC.explodes * p; }
    state.scale = 1;
    // on a ground the lamps' light is laid over it here, so the viewer does not mix it into its own empty stage
    const lamps = state.vol.lightPools;
    if (SPEC.ground !== 'none') state.vol.lightPools = [];
    drawFrame();
    state.vol.lightPools = lamps;
    state.playing = false;
    state.dirty = false;
    const env = getLightingEnv(state.timeOfDay, state.sunAngle);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    if (SPEC.background === 'none') g.clearRect(0, 0, W, H);
    else { g.fillStyle = SPEC.background === 'scene' ? env.bgHex : SPEC.background; g.fillRect(0, 0, W, H); }
    // Fit the object, not the viewer's padded canvas: its footprint is the slice diagonal squashed by the pitch,
    // lifted one pixel a slice (more when exploded). The scale is a whole number, fixed for the whole film.
    const v = state.vol, diag = Math.ceil(Math.hypot(v.w, v.h)) + 6;
    const room = SPEC.mode === 'exploded' ? 3.4 : 1;
    const objW = diag, objH = diag * state.squash + (v.n - 1) * room;
    if (!scale) {
      scale = SPEC.scale || Math.max(1, Math.floor(Math.min(W * SPEC.fill / objW, H * SPEC.fill / objH)));
    }
    const ground = SPEC.ground;
    if (ground !== 'none') {
      // the viewer's own pixel ground (street or meadow) under the object, turning with it
      const rad = state.angle * Math.PI / 180;
      const tile = getDioramaGroundTex(ground, env), side = tile.width - 2;   // without the plinth's dark rim, so tiles meet
      g.translate(Math.round(W / 2), Math.round(H / 2 + (v.n - 1) * room / 2 * scale));
      g.scale(scale, scale * state.squash);
      g.rotate(rad);
      const reach = Math.ceil(Math.hypot(W, H / state.squash) / scale / side / 2 + 0.5);
      for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) g.drawImage(tile, 1, 1, side, side, (i - 0.5) * side, (j - 0.5) * side, side + 0.02, side + 0.02);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.imageSmoothingEnabled = false;
      if (env.emisGlow > 0.04) {
        // lamps close together (a tail light is several) share one pool: the brightest wins, so the road never burns white
        const pool = document.createElement('canvas'); pool.width = W; pool.height = H;
        const q = pool.getContext('2d'); q.globalCompositeOperation = 'lighten';
        const ca = Math.cos(rad), sa = Math.sin(rad), gy = H / 2 + (v.n - 1) * room / 2 * scale, R = 11;
        for (const l of lamps) for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
          const d = Math.hypot(x, y / state.squash) / R;
          if (d >= 1) continue;
          const f = env.emisGlow * (d < 0.5 ? 0.42 : d < 0.78 ? 0.24 : 0.11);
          q.fillStyle = `rgb(${l.r * f},${l.g * f},${l.b * f})`;
          q.fillRect(Math.round(W / 2 + (l.x * ca - l.y * sa + x) * scale), Math.round(gy + ((l.x * sa + l.y * ca) * state.squash + y) * scale), scale, scale);
        }
        g.globalCompositeOperation = 'lighter'; g.drawImage(pool, 0, 0);
        g.globalCompositeOperation = 'source-over';
      }
      // the viewer paints its shadow in one pale colour for an empty stage: on a ground it is a see-through dark
      const c = view.getContext('2d'), px = c.getImageData(0, 0, view.width, view.height), p32 = new Uint32Array(px.data.buffer);
      const dark = env.shPacked >>> 0, empty = packABGR(env.bgR, env.bgG, env.bgB) >>> 0;
      for (let i = 0; i < p32.length; i++) { if (p32[i] === dark) p32[i] = packABGR(12, 14, 34, 118); else if (p32[i] === empty) p32[i] = 0; }
      c.putImageData(px, 0, 0);
    }
    const w = view.width * scale, h = view.height * scale;
    // the object's centre in the viewer's canvas: the middle column, half-way between the ground's far edge and the top slice
    const cy = scratch.baseY - (v.n - 1) * room / 2;
    const cx = view.width / 2;
    g.drawImage(view, Math.round(W / 2 - cx * scale), Math.round(H / 2 - cy * scale), w, h);
  };
  // The runner watches for renderFrameAt. Publish it only once the viewer has a volume.
  const deadline = performance.now() + 30000;
  function ready() {
    if (state.vol) {
      window.renderFrameAt = renderFrameAt;
      window.__ready = true;
    } else if (performance.now() >= deadline) {
      throw new Error('sprite-stack: no volume after 30 seconds. Check the stack images and layer order.');
    } else setTimeout(ready, 20);
  }
  ready();
})();
