// FrameMotion's adapter for the bundled sprite-stacking viewer (scripts/viewer.html, MIT, Copyright (c) 2026
// Daniel White), which is loaded unchanged: it reads the viewer's own state and drawing functions, stops its
// clock, and draws one frame as a pure function of time. Original FrameCore Works code (Apache-2.0).
//
// renderFrameAt(t) sets the angle (a turntable) and the explode phase from t, calls the viewer's
// drawFrame() and copies its canvas, scaled up by whole pixels, into the centre of the film frame.
// Only the clear-weather modes are used: rain and snow in the viewer advance on the wall clock.
(() => {
  'use strict';
  const SPEC = window.STACK_SPEC;   // {width, height, fps, seconds, mode, turns, start_angle, squash, time_of_day, sun, outline, shadow, background, scale, fill}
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
  const ready = () => new Promise((resolve) => { const wait = () => (state.vol ? resolve() : setTimeout(wait, 20)); wait(); });

  window.renderFrameAt = async (t) => {
    await ready();
    const p = Math.min(1, Math.max(0, t / SPEC.seconds));
    state.playing = false;
    state.mode = SPEC.mode;
    state.angle = (((SPEC.start_angle + 360 * SPEC.turns * p) % 360) + 360) % 360;
    if (SPEC.mode === 'exploded') { state.playing = true; state.explodePhase = 2 * Math.PI * SPEC.explodes * p; }
    state.scale = 1;
    drawFrame();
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
    const w = view.width * scale, h = view.height * scale;
    // the object's centre in the viewer's canvas: the middle column, half-way between the ground's far edge and the top slice
    const cy = scratch.baseY - (v.n - 1) * room / 2;
    const cx = view.width / 2;
    g.drawImage(view, Math.round(W / 2 - cx * scale), Math.round(H / 2 - cy * scale), w, h);
  };
  window.__ready = true;
})();
