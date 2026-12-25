// FrameMotion's driver for the fluid engine (src/fluid.js, adapted from WebGL Fluid Simulation, MIT, Copyright (c)
// 2017 Pavel Dobryakov): a film of emitters and bursts splats dye and force into the simulation, which is stepped
// in fixed 1/60 s steps from 0, so every frame is a function of its time only. Original FrameCore Works code
// (Apache-2.0). Loaded after fluid.js as a classic script, so it shares its top-level bindings (config, step,
// render, splat, dye, velocity ...).
//
// Moving forward continues the simulation from the last frame drawn (the same steps in the same order as a run
// from 0); a frame before it starts again from 0. Looks: "ink" (ink spreading in water, drawn on paper: the
// simulation runs on black with the complementary colour and the frame is inverted and tinted), "smoke"
// (smoke on a dark ground, lit from both sides) and "neon" (upstream's glowing colours with bloom).
(() => {
  'use strict';
  const SPEC = window.FLUID_SPEC;   // {film, width, height, fps, seed, look, background, paper}
  const W = SPEC.width, H = SPEC.height, fps = SPEC.fps;
  const sub = Math.max(1, Math.round(60 / fps)), dt = 1 / (fps * sub);
  const film = SPEC.film;
  (film.emitters ?? []).forEach((e, i) => {
    if (!(Number(e.from) < Number(film.seconds))) throw new RangeError(`fluid: emitter ${i} starts outside the film`);
  });
  (film.bursts ?? []).forEach((b, i) => {
    if (!(Number(b.t) < Number(film.seconds))) throw new RangeError(`fluid: burst ${i} starts outside the film`);
    if (b.colours?.length === 0) throw new RangeError(`fluid: burst ${i} has an empty colours array`);
  });
  const out = document.getElementById('c');
  out.width = W; out.height = H;
  const g = out.getContext('2d');

  const LOOKS = {
    ink: {SHADING: true, BLOOM: false, SUNRAYS: false, DENSITY_DISSIPATION: 0.15, VELOCITY_DISSIPATION: 0.6, CURL: 18, PRESSURE: 0.8, SPLAT_RADIUS: 0.2},
    smoke: {SHADING: true, BLOOM: false, SUNRAYS: true, SUNRAYS_WEIGHT: 0.6, DENSITY_DISSIPATION: 0.55, VELOCITY_DISSIPATION: 0.35, CURL: 24, PRESSURE: 0.8, SPLAT_RADIUS: 0.3},
    neon: {SHADING: true, BLOOM: true, SUNRAYS: true, DENSITY_DISSIPATION: 1, VELOCITY_DISSIPATION: 0.2, CURL: 30, PRESSURE: 0.8, SPLAT_RADIUS: 0.25},
  };
  const look = SPEC.look;
  Object.assign(config, LOOKS[look], film.config ?? {}, {SIM_RESOLUTION: SPEC.sim, DYE_RESOLUTION: SPEC.dye, PAUSED: false, COLORFUL: false, TRANSPARENT: false, BACK_COLOR: {r: 0, g: 0, b: 0}});
  if (!ext.supportLinearFiltering) { config.SHADING = false; config.BLOOM = false; config.SUNRAYS = false; }
  updateKeywords();

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // dye for a colour: on paper the simulation holds the complement, which the final inversion turns back
  const dyeOf = (colour, strength) => {
    const [r, gg, b] = hex(colour);
    const c = look === 'ink' ? [1 - r, 1 - gg, 1 - b] : [r, gg, b];
    return {r: c[0] * strength, g: c[1] * strength, b: c[2] * strength};
  };

  let seed = SPEC.seed;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // An emitter splats every step from `from` to `to`: at (x, y) in parts of the frame (0..1, y up from the
  // bottom is upstream's; the film gives y down from the top), moving to `to_at` if given, pushing along
  // `angle` (degrees, 0 = right, 90 = up) with `force`, its direction swaying by `sway` degrees `sway_hz` times a second.
  function emit(e, s) {
    const span = Math.max(1e-6, e.to - e.from), p = Math.min(1, Math.max(0, (s - e.from) / span));
    const [x0, y0] = e.at, [x1, y1] = e.to_at ?? e.at;
    const x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p;
    const a = ((e.angle ?? 90) + (e.sway ?? 0) * Math.sin(2 * Math.PI * (e.sway_hz ?? 0.5) * s + (e.phase ?? 0))) * Math.PI / 180;
    const f = e.force ?? 800;
    const r = config.SPLAT_RADIUS;
    config.SPLAT_RADIUS = e.radius ?? r;
    splat(x, 1 - y, Math.cos(a) * f, Math.sin(a) * f, dyeOf(e.colour ?? '#ffffff', e.strength ?? 0.15));
    config.SPLAT_RADIUS = r;
  }
  // A burst: `count` splats around (x, y) at time t, in random directions (seeded), like upstream's random splats.
  function burst(b) {
    for (let i = 0; i < (b.count ?? 8); i++) {
      const a = rand() * 2 * Math.PI, d = (b.spread ?? 0.05) * rand();
      const f = (b.force ?? 1500) * (0.4 + 0.6 * rand());
      const r = config.SPLAT_RADIUS;
      config.SPLAT_RADIUS = b.radius ?? r;
      const colour = Array.isArray(b.colours) ? b.colours[i % b.colours.length] : (b.colour ?? '#ffffff');
      splat(b.at[0] + Math.cos(a) * d, 1 - (b.at[1] + Math.sin(a) * d), Math.cos(a) * f, Math.sin(a) * f, dyeOf(colour, b.strength ?? 0.4));
      config.SPLAT_RADIUS = r;
    }
  }

  const emitters = film.emitters ?? [], bursts = [...(film.bursts ?? [])].sort((a, b) => a.t - b.t);
  let done = -1, nextBurst = 0;
  function reset() {
    dye = null; velocity = null;   // initFramebuffers makes fresh, empty targets when these are null
    initFramebuffers();
    seed = SPEC.seed; for (let i = 0; i < 8; i++) rand();
    done = 0; nextBurst = 0;
  }
  function advanceTo(steps) {
    for (; done < steps; done++) {
      const s = done * dt;
      while (nextBurst < bursts.length && bursts[nextBurst].t <= s + 1e-9) burst(bursts[nextBurst++]);
      for (const e of emitters) if (s >= e.from && s < e.to) emit(e, s);
      step(dt);
    }
  }

  // Smoke is seen by the light it catches: two lamps outside the frame, each lighting the side of a curl that faces
  // it. The far side darkens by the smoke that stands in the way (the same picture, blurred and shifted to the lamp).
  const LAMPS = look === 'smoke' ? [[SPEC.light_left, -1, 0.3], [SPEC.light_right, 1, 0.52]].filter(([colour]) => colour && colour !== 'none') : [];
  const sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); };
  const lit = LAMPS.length ? sheet() : null, unit = Math.min(W, H) / 1080;
  const rgba = (h, a) => `rgba(${hex(h).map((v) => Math.round(v * 255)).join(',')},${a})`;
  const beam = (c, [colour, side, at], strong, soft) => {
    const x = side < 0 ? -0.12 * W : 1.12 * W, y = at * H, glow = c.createRadialGradient(x, y, 0, x, y, 1.15 * Math.max(W, H * 0.8));
    glow.addColorStop(0, rgba(colour, strong)); glow.addColorStop(0.45, rgba(colour, soft)); glow.addColorStop(1, rgba(colour, 0));
    c.fillStyle = glow; c.fillRect(0, 0, W, H);
  };
  function lamps() {
    g.globalCompositeOperation = 'lighter';
    for (const lamp of LAMPS) {
      const side = lamp[1];
      lit.globalCompositeOperation = 'copy'; lit.filter = 'brightness(2.3) contrast(1.1)'; lit.drawImage(canvas, 0, 0, W, H);
      lit.globalCompositeOperation = 'multiply';
      for (const [far, blur, dark] of [[16, 9, 1.5], [70, 46, 1.9]]) {
        lit.filter = `brightness(${dark}) blur(${(blur * unit).toFixed(2)}px) invert(1)`;
        // drawn larger than the frame, so its blurred edge never shows
        lit.drawImage(canvas, -W * 0.1 - side * far * unit, -H * 0.1 + far * 0.35 * unit, W * 1.2, H * 1.2);
      }
      lit.filter = 'none';
      lit.save(); lit.globalCompositeOperation = 'multiply';
      const x = side < 0 ? 0 : W, shade = lit.createLinearGradient(x, 0, W - x, 0);
      shade.addColorStop(0, lamp[0]); shade.addColorStop(0.3, lamp[0]); shade.addColorStop(0.78, '#0a0a0c');
      lit.fillStyle = shade; lit.fillRect(0, 0, W, H); lit.restore();
      g.drawImage(lit.canvas, 0, 0);
      beam(g, lamp, 0.2, 0.055);   // the air itself, faintly
    }
    g.globalAlpha = 0.22; g.drawImage(canvas, 0, 0, W, H); g.globalAlpha = 1;   // what the room gives back
    g.globalCompositeOperation = 'source-over';
  }

  const paper = SPEC.paper, dish = look === 'ink' && SPEC.water !== 'flat' ? window.inkDish(W, H, paper) : null;
  function present(t) {
    render(null);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.filter = 'none';
    g.clearRect(0, 0, W, H);
    if (dish) {
      dish.draw(canvas, t);
      g.drawImage(dish.canvas, 0, 0);
    } else if (look === 'ink') {
      g.filter = 'invert(1)';
      g.drawImage(canvas, 0, 0, W, H);
      g.filter = 'none';
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = paper; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    } else {
      if (SPEC.background !== 'none') { g.fillStyle = SPEC.background; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; }
      if (LAMPS.length) return lamps();
      g.drawImage(canvas, 0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    }
  }

  const ready = new Promise((resolve) => {
    const wait = () => (ditheringTexture.width > 1 ? resolve() : setTimeout(wait, 20));
    wait();
  });

  window.FILM_INFO = {W, H, FPS: fps, frames: Math.round(film.seconds * fps)};
  window.renderFrameAt = async (t) => {
    await ready;
    const steps = Math.round(Math.max(0, t) * fps) * sub;
    if (done < 0 || steps < done) reset();
    advanceTo(steps);
    present(steps * dt);
  };
  window.__ready = true;
})();
