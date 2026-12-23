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

  // ---- manga grounds: behind every hit its own printed page (colour field, halftone, speed lines), cut in with the hit
  const hits = SPEC.hits ?? [];
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const p = hex(a), q = hex(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join(',')})`; };
  const INK = '#17123f', PAPER = '#fbf8f1', SUN = '#ffd43b', SKY = '#4fc3ff', VIOLET = '#4a3fd0', AC = SPEC.accent;
  // kind -> field, halftone ink, line colour, which way the lines run
  const PAGE = {
    focus: [PAPER, mix(AC, PAPER, .45), INK, 'in'], impact: [SUN, mix('#ff9f1c', SUN, .1), INK, 'in'], slash: [AC, mix(AC, '#ffffff', .4), '#ffffff', 'cut'],
    bolt: [INK, VIOLET, SKY, 'down'], dash: [SKY, mix(SKY, '#ffffff', .5), '#ffffff', 'along'], slam: [mix(AC, SUN, .5), mix(AC, SUN, .15), INK, 'up'],
    flash: [VIOLET, mix(VIOLET, AC, .6), '#ffffff', 'in'], aura: [INK, mix(INK, AC, .55), AC, 'up'],
  };
  const hash = (n) => { const v = Math.sin(n * 127.1 + SPEC.seed * 3.7) * 43758.5453; return v - Math.floor(v); };
  function page(c, h, t) {
    const [field, dots, line, run] = PAGE[h.kind], k = Math.min(1, Math.max(0, (t - h.t) / .16)), out = 1 - (1 - k) ** 3, far = Math.hypot(W, H), least = Math.min(W, H);
    const x = h.x * zoom, y = h.y * zoom, boil = Math.floor((t - h.t) * fps / 2 + 1e-6);   // the drawing is redrawn on twos
    c.fillStyle = field; c.fillRect(0, 0, W, H);
    // halftone: dots on a turned grid, large at the edges and gone at the hit
    const step = least / 34, turn = Math.PI / 8, cs = Math.cos(turn), sn = Math.sin(turn), n = Math.ceil(far / step);
    c.fillStyle = dots; c.beginPath();
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const px = W / 2 + (i * cs - j * sn) * step, py = H / 2 + (i * sn + j * cs) * step;
      if (px < -step || py < -step || px > W + step || py > H + step) continue;
      const d = run === 'in' || run === 'cut' ? Math.hypot(px - x, py - y) / far * 1.5 : run === 'down' ? 1 - py / H : run === 'along' ? Math.abs(py - y) / H * 1.7 : py / H;
      const r = step * .74 * Math.min(1, Math.max(0, d - .12 - .10 * (1 - out)));
      if (r > .6) { c.moveTo(px + r, py); c.arc(px, py, r, 0, Math.PI * 2); }
    }
    c.fill();
    // speed lines: ink wedges that reach for the hit and never cover it
    c.fillStyle = line; c.beginPath();
    const wedge = (ax, ay, bx, by, w) => { const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * w / 2, ny = (bx - ax) / l * w / 2; c.moveTo(ax + nx, ay + ny); c.lineTo(bx, by); c.lineTo(ax - nx, ay - ny); c.closePath(); };
    const settle = .62 + .38 * Math.exp(-(t - h.t) * 2.6);   // long at the hit, then drawn back to the edges
    for (let i = 0; i < 64; i++) {
      const a = hash(i + boil * 71), b = hash(i * 3.3 + boil * 13 + 9), w = least * (.004 + .020 * b * b);
      if (run === 'in' || run === 'cut') { const q = (i + a * .8) / 64 * Math.PI * 2, inner = least * (run === 'cut' ? .52 : .46) * (1 + b * .5) / settle * .8; wedge(x + Math.cos(q) * far, y + Math.sin(q) * far, x + Math.cos(q) * inner, y + Math.sin(q) * inner, w * 2.4); }
      else if (i < 34) {
        const len = (.18 + .34 * b) * settle;
        if (run === 'along') { const yy = a * H, away = Math.abs(yy - y) / H; if (away > .06) wedge(-20, yy, W * (len + away), yy, w); }
        else { const xx = a * W, up = run === 'up'; wedge(xx, up ? H + 20 : -20, xx + (run === 'down' ? W * .05 : 0), up ? H * (1 - len) : H * len, w * 1.3); }
      }
    }
    c.fill();
    if (run === 'cut') {   // the blade splits the page: the far half slides in the second colour
      c.save(); c.globalAlpha = 1; c.fillStyle = INK; c.beginPath(); const s = far * .012 * (1 - k * .55); c.moveTo(-20, y + (x + 20) * .55 - s); c.lineTo(W + 20, y - (W + 20 - x) * .55 - s * .2); c.lineTo(W + 20, y - (W + 20 - x) * .55 + s * .2); c.lineTo(-20, y + (x + 20) * .55 + s); c.closePath(); c.fill(); c.restore();
    }
  }
  function mangaGround(t) {
    let i = -1; for (let j = 0; j < hits.length; j++) if (hits[j].t <= t + 1e-6) i = j;
    const h = hits[Math.max(0, i)], since = t - h.t;
    if (i > 0 && since < 3 / 24) {   // the new page is torn in along a slant
      page(g, hits[i - 1], t); const k = Math.min(1, (since + 1 / fps) / (3 / 24)), at = -W * .4 + (W * 1.8) * k;
      g.save(); g.beginPath(); g.moveTo(-10, -10); g.lineTo(at + W * .2, -10); g.lineTo(at - W * .2, H + 10); g.lineTo(-10, H + 10); g.closePath(); g.clip(); page(g, h, t); g.restore();
    } else page(g, h, t);
    // the classic impact frames: two drawings in negative
    if (['impact', 'slam', 'bolt'].includes(h.kind) && since >= 3 / 24 && since < 3 / 24 + 1.5 / 24) { g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.restore(); }
  }

  const bg = SPEC.background === 'manga' ? null : SPEC.background === 'paper' ? '#fbf8f1' : SPEC.background === 'none' ? null : SPEC.background;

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
    if (SPEC.background === 'manga') mangaGround(t);
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    const layer = doc.querySelector('canvas.sakuga-fx');
    if (layer && layer.width) g.drawImage(layer, 0, 0, W, H);
    host.replaceChildren();
  };
  window.__ready = true;
})();
