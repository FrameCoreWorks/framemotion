// FrameMotion's player for the bundled Sakuga VFX core: a cue sheet of anime effects (impact stars, smoke,
// slashes, bolts, speed lines, brushed katakana sound words) drawn frame by frame as a pure function of time.
// Original FrameCore Works code (Apache-2.0). The core (core.js, MIT, Copyright (c) 2026 Justin Finkelman) is
// loaded unchanged.
//
// Every frame loads the core into a fresh iframe, so nothing carries over from the frame drawn before: the
// core's clock is paused, Math.random inside the iframe is seeded, and the cues are fired on the core's own
// clock while it is stepped from 0 to the frame's time in equal steps (the same steps for every frame).
// The iframe is the stage: W / zoom by H / zoom CSS pixels drawn at devicePixelRatio = zoom, so every effect
// is zoom times larger and still crisp. Cue positions and sizes are in stage pixels.
(() => {
  'use strict';
  const SPEC = window.SAKUGA_SPEC;   // {film: {cues}, width, height, fps, seconds, zoom, background, theme, accent, palette, seed, onTwos}
  const W = SPEC.width, H = SPEC.height, fps = SPEC.fps, zoom = SPEC.zoom;
  const SW = Math.round(W / zoom), SH = Math.round(H / zoom);
  const sub = Math.max(1, Math.ceil(60 / fps)), dt = 1 / (fps * sub);   // about 1/60 s, an exact part of a frame
  const cues = [...SPEC.film.cues].map((c, i) => ({...c, i})).sort((a, b) => a.t - b.t || a.i - b.i);
  const seconds = SPEC.seconds;
  const core = document.getElementById('core-source').textContent;

  const canvas = document.getElementById('c');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:0;top:0;width:${SW}px;height:${SH}px;overflow:hidden;visibility:hidden`;
  document.body.appendChild(host);

  const bg = SPEC.background === 'paper' ? '#fbf8f1' : SPEC.background === 'none' ? null : SPEC.background;

  // The preamble runs in the iframe before the core: a seeded random stream, motion allowed (the core drops
  // every effect under prefers-reduced-motion), and the zoom as the device pixel ratio.
  const preamble = `
    (function () {
      let s = ${SPEC.seed};
      for (let i = 0; i < 8; i++) s = (s * 16807) % 2147483647;
      Math.random = function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      const mm = window.matchMedia.bind(window);
      window.matchMedia = function (q) {
        if (/prefers-reduced-motion/.test(q)) return {matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}};
        return mm(q);
      };
      Object.defineProperty(window, 'devicePixelRatio', {get: function () { return ${zoom}; }});
    })();`;

  function freshStage() {
    return new Promise((resolve, reject) => {
      host.replaceChildren();
      const frame = document.createElement('iframe');
      frame.style.cssText = `border:0;width:${SW}px;height:${SH}px;display:block`;
      frame.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent;overflow:hidden}</style></head><body></body></html>';
      frame.onload = () => {
        try {
          const win = frame.contentWindow, doc = frame.contentDocument;
          const run = (code) => { const s = doc.createElement('script'); s.textContent = code; doc.body.appendChild(s); };
          run(preamble);
          run(core);
          const fx = win.SakugaFX;
          if (!fx) throw new Error('Sakuga core did not start');
          fx.paused = true;
          Object.assign(fx.tune, {theme: SPEC.theme, accent: SPEC.accent, onTwos: SPEC.onTwos});
          fx.applyTune();
          Object.assign(fx.P, SPEC.palette);   // a brand's own ink, line and fills over the theme
          resolve({win, doc, fx});
        } catch (e) { reject(e); }
      };
      host.appendChild(frame);
    });
  }

  function fire(fx, cue) {
    const fn = fx[cue.fx];
    if (typeof fn !== 'function') throw new Error(`Sakuga: unknown effect "${cue.fx}"`);
    const args = [...(cue.args ?? [])];
    if (cue.fx === 'sfx') {
      // a sound word: args [word, x, y], opts {size, rot, life, style: "hollow" | "dotted"}
      const {style, ...opts} = cue.opts ?? {};
      const look = style === 'hollow' ? fx.hollow() : style === 'dotted' ? fx.dotted() : {};
      return fn(args[0], args[1], args[2], {...look, ...opts});
    }
    return fn(...args, {...(cue.opts ?? {})});
  }

  window.FILM_INFO = {W, H, FPS: fps, frames: Math.round(seconds * fps)};
  window.renderFrameAt = async (t) => {
    const {doc, fx} = await freshStage();
    const steps = Math.round(Math.max(0, t) * fps) * sub;
    let next = 0;
    for (let i = 0; i < steps; i++) {
      const now = i * dt + 1e-9;
      while (next < cues.length && cues[next].t <= now) fire(fx, cues[next++]);
      fx.advance(dt);
    }
    // cues on the frame's own time (a film may open on one at 0 s), drawn at their first moment
    while (next < cues.length && cues[next].t <= steps * dt + 1e-9) fire(fx, cues[next++]);
    fx.advance(0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    const layer = doc.querySelector('canvas.sakuga-fx');
    if (layer && layer.width) g.drawImage(layer, 0, 0, W, H);
    host.replaceChildren();
  };
  window.__ready = true;
})();
