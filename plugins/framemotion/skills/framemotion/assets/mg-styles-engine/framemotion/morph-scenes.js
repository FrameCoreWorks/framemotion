// FrameMotion's paper world for the shape-morph film (upstream 08-morph). The film keeps its one shape and all of its
// timing; every colour field gets a cut-paper place behind the shape, in sheets that lie over each other with soft
// shadows and move at different speeds. Everything is a function of t. Colours are mixed from the film's own palette,
// so the `colors` setting recolours the world too.
window.FM_MORPH = ({C, mix, W, H, cues}) => {
  const cl = (x) => Math.max(0, Math.min(1, x)), out = (x) => 1 - (1 - cl(x)) ** 3, lerp = (a, b, u) => a + (b - a) * u;
  const back = (x) => { const u = cl(x) - 1; return 1 + 2.2 * u * u * u + 1.2 * u * u; };
  const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const TAU = 2 * Math.PI, WHITE = '#ffffff', BLACK = '#000000';
  // one sheet of paper: a path with a soft shadow under it and a thin light edge on top
  const sheet = (g, fill, path, {blur = 26, dy = 12, dark = .24, edge = .16} = {}) => {
    const p = new Path2D(); path(p);
    g.save(); g.shadowColor = `rgba(20,14,30,${dark})`; g.shadowBlur = blur; g.shadowOffsetY = dy; g.fillStyle = fill; g.fill(p); g.restore();
    if (edge) { g.save(); g.clip(p); g.strokeStyle = `rgba(255,255,255,${edge})`; g.lineWidth = 3; g.stroke(p); g.restore(); }
  };
  const cloud = (g, fill, x, y, s, o) => sheet(g, fill, (p) => {
    // a single outline: flat foot, three arcs on top
    p.arc(x - 120 * s, y - 5 * s, 55 * s, Math.PI * .5, Math.PI * 1.42);
    p.arc(x - 25 * s, y - 45 * s, 82 * s, Math.PI * 1.08, Math.PI * 1.8); p.arc(x + 98 * s, y - 8 * s, 58 * s, Math.PI * 1.3, Math.PI * .5);
    p.closePath();
  }, o);
  const wave = (g, fill, y, amp, len, ph, o) => sheet(g, fill, (p) => {
    p.moveTo(-420, H + 420); p.lineTo(-420, y);
    for (let x = -420; x <= W + 420; x += 12) p.lineTo(x, y - amp * (.5 + .5 * Math.cos((x / len) * TAU + ph)) ** 1.7);
    p.lineTo(W + 420, H + 420); p.closePath();
  }, o);

  const scenes = [
    // 0: a morning table. Window light crosses the wall, the cup stands on the table.
    (g, t) => {
      const wall = mix(C.cream, C.mari, .13), drift = t * 26;
      g.fillStyle = wall; g.fillRect(-420, -420, W + 840, H + 840);
      g.save(); g.transform(1, .1, -.34, 1, 330 + drift, -60);
      g.fillStyle = mix(wall, WHITE, .62);
      for (const [x, y] of [[250, 30], [520, 30], [250, 330], [520, 330]]) g.fillRect(x, y, 244, 274);
      g.restore();
      // the plant's shadow sways across the light
      g.save(); g.globalAlpha = .13; g.fillStyle = C.ink; g.translate(1330 + drift * .5, 740); g.rotate(-.1 + .02 * Math.sin(t * 1.9));
      for (let i = 0; i < 9; i++) { g.save(); g.rotate(-1.15 + i * .27 + .02 * Math.sin(t * 2.2 + i)); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(46, -200, 0, -400 - 60 * rnd(i)); g.quadraticCurveTo(-46, -200, 0, 0); g.fill(); g.restore(); }
      g.restore();
      sheet(g, mix(C.mari, C.cream, .42), (p) => p.rect(-420, 700, W + 840, 900), {dy: -10, blur: 40, dark: .14});
      g.fillStyle = mix(C.mari, C.cream, .3); for (let i = 0; i < 4; i++) g.fillRect(-420, 760 + i * i * 22 + i * 26, W + 840, 3 + i);
      const e = back((t - .34) / .4);
      if (e > 0) { g.save(); g.translate(950, 728); g.scale(e, e); sheet(g, mix(C.cream, WHITE, .5), (p) => p.ellipse(0, 0, 270, 34, 0, 0, TAU), {dark: .34, blur: 34, dy: 16}); g.restore(); }
    },
    // 1: sunrise. Paper rings and rays turn around the sun, hills wait below.
    (g, t) => {
      const u = t - 1.62, c = [960, 468];
      g.fillStyle = mix(C.mari, WHITE, .1); g.fillRect(-420, -420, W + 840, H + 840);
      g.save(); g.translate(...c); g.rotate(u * .16);
      g.fillStyle = mix(C.mari, WHITE, .3); g.beginPath();
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16; g.moveTo(0, 0); g.arc(0, 0, 1700, a, a + TAU / 32); g.closePath(); } g.fill(); g.restore();
      [[430, .2], [330, .4], [235, .62]].forEach(([r, w], i) => { const e = back((u - .12 - i * .07) / .5); if (e <= 0) return;
        sheet(g, mix(C.mari, WHITE, w), (p) => { const n = 28, R = r * e; for (let k = 0; k <= 280; k++) { const a = k / 280 * TAU + (i % 2 ? -1 : 1) * u * .2, q = R + 9 * Math.cos(a * n); k ? p.lineTo(c[0] + q * Math.cos(a), c[1] + q * Math.sin(a)) : p.moveTo(c[0] + q * Math.cos(a), c[1] + q * Math.sin(a)); } p.closePath(); }, {dark: .2}); });
      [[820, 150, 1500, .28, .4], [900, 130, 1100, .45, 2.1], [985, 95, 860, .62, 4]].forEach(([y, a, l, m, ph], i) => {
        const rise = (1 - out((u - .08 * i) / .6)) * 260; wave(g, mix(C.mari, C.verm, m), y + rise + 60, a, l, ph + u * .12 * (i + 1), {dy: -8, dark: .2}); });
    },
    // 2: sunset. Long strips of cloud and far islands stand behind the setting sun.
    (g, t) => {
      const u = t - 2.45, c = [960, 560];
      g.fillStyle = mix(C.verm, C.mari, .16); g.fillRect(-420, -420, W + 840, H + 840);
      [[760, .3], [560, .42], [390, .58], [255, .76]].forEach(([r, w], i) => { const R = r * back((u - .1 - i * .06) / .6) * (1 + .012 * Math.sin(t * 3 + i)); if (R > 0) sheet(g, mix(C.verm, C.mari, w), (p) => p.arc(c[0], c[1], R, 0, TAU), {dark: .13, blur: 34}); });
      [[330, 170, 760, .06, 34], [1340, 118, 640, .02, -26], [1560, 290, 560, .1, 40], [140, 330, 520, .12, -30], [1130, 60, 420, .16, 22]].forEach(([x, y, w, m, v]) =>
        sheet(g, mix(C.verm, C.ink, m), (p) => p.roundRect(x - w / 2 + v * u * 1.6, y, w, 44, 22), {dark: .22}));
      [[250, 470, 210, .3], [1650, 560, 270, .38], [520, 300, 120, .46]].forEach(([x, w, h, m]) => sheet(g, mix(C.verm, C.ink, m), (p) => {
        p.moveTo(x - w, H + 420); p.lineTo(x - w, 620); p.quadraticCurveTo(x - w * .45, 560 - h * .7, x - w * .1, 580 - h); p.quadraticCurveTo(x + w * .2, 560 - h * .95, x + w * .42, 580 - h * .45); p.quadraticCurveTo(x + w * .7, 560 - h * .2, x + w, 620); p.lineTo(x + w, H + 420); p.closePath(); }, {dark: .2}));
    },
    // 3: the sea, and once it has flooded the frame, the sky the gull and the paper plane cross.
    (g, t) => {
      const k = cl((t - cues.wipes.flood - .02) / .36), sky = k * k * (3 - 2 * k), v = t - 3.98;
      g.fillStyle = mix(C.ultra, WHITE, .02 + .1 * sky); g.fillRect(-420, -420, W + 840, H + 840);
      if (sky < 1) { g.save(); g.translate(0, 900 * sky);
        [[650, 20, 250, .1, 1.5], [735, 28, 330, .0, -1.1], [835, 36, 430, .14, .9], [950, 46, 560, .28, -.7]].forEach(([y, a, l, m, s], i) => wave(g, i < 1 ? mix(C.ultra, WHITE, m) : mix(C.ultra, C.ink, m), y, a, l, t * s * 2.4 + i * 1.7, {dy: -7, blur: 22, dark: .3}));
        g.restore(); }
      if (sky > 0) { const up = (1 - sky) * 900, run = v * v * 26 + v * 90;
        // far to near: lighter and faster, then two dark sheets right at the camera (the caption stands on them)
        g.fillStyle = mix(C.ultra, WHITE, .16); g.beginPath(); g.arc(960, 424 + up * .5, 330, 0, TAU); g.fill();
        g.fillStyle = mix(C.ultra, WHITE, .24); g.beginPath(); g.arc(960, 424 + up * .5, 215, 0, TAU); g.fill();
        [[240, 230, .8, .2, .5], [1560, 170, .9, .24, .5], [980, 90, .62, .18, .4], [1900, 420, 1, .3, .8], [420, 610, 1.1, .34, .8], [1420, 800, 1.5, .4, 1.3], [2350, 720, 1.4, .38, 1.3], [160, 940, 1.8, -.12, 2], [1130, 1030, 2.1, -.2, 2.3], [2250, 1020, 2.2, -.2, 2.3]].forEach(([x, y, s, m, p]) =>
          cloud(g, m < 0 ? mix(C.ultra, C.ink, -m) : mix(C.ultra, WHITE, m), x - run * p, y + up * (.6 + .3 * p), s, {dark: .2 + .05 * p, blur: 18 + 10 * p, dy: 8 + 6 * p})); }
    },
    // 4: the pin lands on a map and a paper town stands up around it, nearest streets first.
    (g, t) => {
      const u = t - 6.4, gy = 642, horizon = 250;
      g.fillStyle = mix(C.cream, C.ultra, .16); g.fillRect(-420, -420, W + 840, H + 840);
      sheet(g, mix(C.cream, C.mari, .1), (p) => p.rect(-420, horizon, W + 840, 1300), {dy: -6, dark: .1});
      // a ground plane seen from above: map metres (x, z) to the picture
      const P = (x, z) => { const s = 1000 / (1000 + z); return [960 + x * s, horizon + (gy - horizon) * s, s]; };
      const quad = (x0, x1, z0, z1) => { const p = new Path2D(); [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(([x, z], i) => { const q = P(x, z); i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]); }); p.closePath(); return p; };
      const cell = 300, road = 62;
      for (let j = 9; j >= -2; j--) for (let i = -9; i <= 9; i++) { const n = i * 31 + j * 17, z0 = j * cell + road / 2, x0 = i * cell + road / 2;
        g.fillStyle = rnd(n) < .2 ? mix(C.mari, C.cream, .5) : rnd(n) < .3 ? mix(C.ultra, C.cream, .72) : mix(C.cream, C.ink, .07); g.fill(quad(x0, x0 + cell - road, Math.max(z0, -560), Math.max(z0 + cell - road, -560))); }
      for (let j = 8; j >= -2; j--) for (const i of [-8, 8, -7, 7, -6, 6, -5, 5, -4, 4, -3, 3, -2, 2, -1, 1, 0]) { const n = i * 31 + j * 17 + 5; if (rnd(n - 5) < .3) continue;
        const cx = i * cell + cell / 2, cz = j * cell + cell / 2, d = Math.hypot(cx, cz); if (d < 330 || cz < -430) continue;
        const e = back((u - .03 - d / 5200) / .3); if (e <= 0) continue;
        const w = 88 + 40 * rnd(n + 1), h = (110 + 230 * rnd(n + 2)) * Math.min(1, .45 + d / 1500) * e * (cz < 0 ? .5 : 1), a = P(cx - w, cz - w), b = P(cx + w, cz - w), c2 = P(cx + w, cz + w), a2 = P(cx - w, cz + w), hh = h * a[2], hb = h * a2[2];
        const pick = Math.floor(rnd(n + 3) * 5), base = [mix(C.verm, C.cream, .22), mix(C.ultra, C.cream, .3), mix(C.mari, C.cream, .12), mix(C.cream, WHITE, .4), mix(C.ink, C.cream, .3)][pick];
        g.save(); g.globalAlpha = .16; g.fillStyle = C.ink; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] + hh * .55, b[1] + hh * .1); g.lineTo(c2[0] + hb * .55, c2[1] + hb * .1); g.lineTo(c2[0], c2[1]); g.fill(); g.restore();
        const poly = (col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach((q, k) => k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
        if (cx + w < 0) poly(mix(base, BLACK, .2), [b, c2, [c2[0], c2[1] - hb], [b[0], b[1] - hh]]); else if (cx - w > 0) poly(mix(base, BLACK, .2), [a, a2, [a2[0], a2[1] - hb], [a[0], a[1] - hh]]);
        poly(mix(base, WHITE, .3), [[a[0], a[1] - hh], [b[0], b[1] - hh], [c2[0], c2[1] - hb], [a2[0], a2[1] - hb]]);
        poly(base, [a, b, [b[0], b[1] - hh], [a[0], a[1] - hh]]);
        g.fillStyle = pick === 3 ? mix(C.ultra, C.cream, .5) : mix(base, C.cream, .55); const ww = (b[0] - a[0]) / 7, rows = Math.floor(hh / (ww * 1.7)); for (let r = 0; r < rows; r++) for (let q = 0; q < 3; q++) g.fillRect(a[0] + ww * (1 + q * 2), a[1] - hh + ww * (.8 + r * 1.7), ww, ww * .9); }
    },
    // 5: heart after heart in deeper paper, each beat pushes them outwards.
    (g, t) => {
      const u = t - 7.23, beat = cues.heartbeat.reduce((a, b) => a + (t > b ? Math.exp(-(t - b) * 9) : 0), 0);
      const heart = (p, s) => { const X = 960, Y = 545; p.moveTo(X, Y + 150 * s); p.bezierCurveTo(X - 250 * s, Y - 20 * s, X - 190 * s, Y - 190 * s, X - 92 * s, Y - 175 * s); p.bezierCurveTo(X - 40 * s, Y - 168 * s, X - 8 * s, Y - 130 * s, X, Y - 100 * s); p.bezierCurveTo(X + 8 * s, Y - 130 * s, X + 40 * s, Y - 168 * s, X + 92 * s, Y - 175 * s); p.bezierCurveTo(X + 190 * s, Y - 190 * s, X + 250 * s, Y - 20 * s, X, Y + 150 * s); p.closePath(); };
      g.fillStyle = mix(C.verm, C.ink, .34); g.fillRect(-420, -420, W + 840, H + 840);
      const n = 7, flow = u * .9; for (let i = n; i >= 0; i--) { const k = i + 1 - (flow % 1), s = 1.18 * 1.42 ** k * (1 + .05 * beat * (1 + i * .3)), step = i - Math.floor(flow);
        sheet(g, mix(mix(C.verm, C.ink, .02 + .042 * k), C.mari, step & 1 ? .1 : 0), (p) => heart(p, s), {dark: .34, blur: 34, dy: 14}); }
    },
    null,
  ];
  const zoomIn = (t) => t < 5.35 ? 1.34 : t < 5.75 ? lerp(1.34, 1.06, out((t - 5.35) / .4)) : t < 6.3 ? 1.06 : t < 7.95 ? lerp(1.06, 1.34, out((t - 6.3) / .3)) : lerp(1.34, 1, ((k) => k * k * (3 - 2 * k))(cl((t - 7.95) / .5)));
  return {
    scene: (i, t, g) => { if (scenes[i]) { g.save(); scenes[i](g, t); g.restore(); } },
    zoom: zoomIn,
    // the shape itself is a sheet too: its shadow on the world behind it
    shadow: (g, t, path) => { const a = 1 - cl((t - 7.95) / .3); if (a <= 0) return; g.save(); g.shadowColor = `rgba(20,14,30,${.36 * a})`; g.shadowBlur = 38; g.shadowOffsetX = 10; g.shadowOffsetY = 26; g.fillStyle = 'rgba(20,14,30,1)'; g.fill(path, 'evenodd'); g.restore(); },
  };
};
