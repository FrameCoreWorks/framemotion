/* Gesture kit: a reel in which one glass control per board does what the word says.
 * window.GESTURE_ACTS is acts.json, window.GESTURE_FILM is the film (README.md). gestures.py puts both into the page.
 * Everything is a function of t: any frame can be drawn on its own. */
(() => {
  'use strict';
  const FILM = window.GESTURE_FILM, ACTS = window.GESTURE_ACTS.acts;
  const query = new URLSearchParams(location.search);
  const [FW, FH] = FILM.size, BEAT = 60 / FILM.bpm;
  const PLAIN = FILM.plain;                                                         // one flat ground for the whole film: things are dark, their light is the colour
  const BLUR = Number(query.get('blur') || FILM.blur || 8), FPS = FILM.fps || 60, SHUTTER = 0.5 / FPS;

  // ------------------------------------------------------------ the stage: everything is laid out round (540, CY), 1080 wide
  const CY = 800, KNOB = 1080, TALL = FH / FW > 1.6;
  const K = Math.min(FW / 1080, FH / (TALL ? 1920 : 1010));                        // frame pixels in one unit of the stage
  const MID = [540, TALL ? 960 : 855];                                             // the point of the stage in the middle of the frame
  const HALF = [FW / K / 2, FH / K / 2], COVER = Math.hypot(HALF[0], HALF[1]) + 420;  // a circle this large covers the frame from any control

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const mix = (a, b, u) => a + (b - a) * u;
  const outCubic = u => 1 - Math.pow(1 - u, 3), inCubic = u => u * u * u;
  const inOut = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  // A spring from 0 to 1: f swings per second, z damping (1 = nothing left over). ring: the swing around 0 after a hit.
  const spring = (t, f = 2.2, z = 0.5) => {
    if (t <= 0) return 0;
    const w = 2 * Math.PI * f, d = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t));
  };
  const ring = (t, f = 3, z = 5) => t <= 0 ? 0 : Math.exp(-z * t) * Math.sin(2 * Math.PI * f * t);

  // ------------------------------------------------------------ type
  const ink = document.createElement('canvas'), pen = ink.getContext('2d', { willReadFrequently: true });
  const font = px => `700 ${px}px "Display", system-ui, sans-serif`;
  const set_ = px => { pen.font = font(px); pen.letterSpacing = `${(-0.018 * px).toFixed(2)}px`; };   // large type is set a little tighter
  const width = (s, px) => { set_(px); return pen.measureText(s).width; };
  const fit = (s, max, px) => Math.min(px, px * max / width(s, px));               // the largest size at which it fits
  const type = (str, x, y, px, sx = 1, sy = 1, alpha = 1) => {
    if (alpha <= 0) return;
    pen.save(); pen.globalAlpha *= alpha; set_(px); pen.textAlign = 'center'; pen.textBaseline = 'alphabetic';
    pen.translate(x, y); pen.scale(sx, sy); pen.fillText(str, 0, px * 0.34); pen.restore();
  };

  // The same line, its letters rising one after another from time t = 0.
  const rise = (str, x, y, px, t, sx = 1, sy = 1) => {
    const all = width(str, px), each = Math.min(0.03, 0.22 / str.length);
    if (t > each * str.length + 0.5) return type(str, x, y, px, sx, sy);
    [...str].forEach((ch, i, a) => {
      const from = width(a.slice(0, i).join(''), px), to = width(a.slice(0, i + 1).join(''), px), u = outCubic(seg(t, each * i, each * i + 0.42));
      type(ch, x + sx * ((from + to) / 2 - all / 2), y + sy * px * 0.42 * (1 - u), px, sx, sy, seg(t, each * i, each * i + 0.2));
    });
  };
  const stroke = (points, wide, u = 1, colour = '#fff') => {   // a line icon, drawn on as u goes from 0 to 1
    if (u <= 0) return;
    const long = points.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - points[i][0], q[1] - points[i][1]), 0);
    pen.save(); pen.strokeStyle = colour; pen.lineWidth = wide; pen.lineCap = pen.lineJoin = 'round'; if (u < 1) pen.setLineDash([long * u, long * 2]);
    pen.beginPath(); points.forEach((q, i) => pen[i ? 'lineTo' : 'moveTo'](...q)); pen.stroke(); pen.restore();
  };

  // ------------------------------------------------------------ the acts. t: seconds on this board; c: word, D (length), hit (seconds of each hit), last, from (where the last touch was)
  const blank = c => ({
    pal0: c.world, pal1: c.next, zoom0: [540, CY, 1 + 0.03 * c.t, c.n], zoom1: [540, CY, 1, c.n + 1], hole: [540, CY, -10], wave: [540, CY, 0, 0],
    box: [540, CY, 1080, 600], ink: [0, 1], bodies: [], glass: [1, 0, 1, 0], tint: c.accent, accent: c.accent, more: c.more, lens: [0, 0, 1, 1], lensOpt: [1, 0, 1, -10], lensLit: 0,
    spin: [540, CY, 0], blade: [0, 0, 0, 0], flood: [9000, 0], card: [0, 0, 0, 0], split: [0, 0], mute: 1, sign: [0, 0, 9000, 0], eat: 0, flash: 0, jag: 0, fx: 0, fa: [0, 0, 0, 0], poly: [], draw: () => {},
  });
  // The way out most acts share: the next world opens from the point that was touched.
  const leave = (s, c, x, y, long = 0.4) => {
    if (c.last) return 0;
    const u = seg(c.t, c.D - long, c.D);
    s.hole = [x, y, u > 0 ? COVER * Math.pow(u, 2.1) + 60 * u : -10]; s.wave = [x, y, s.hole[2], 80 * seg(s.hole[2], 60, 320) * (1 - u)]; s.eat = 1;
    return u;
  };
  // A word arrives: from a blur to sharp in 0.4 s. A control grows out of the last point of touch.
  const arrive = (s, t, at = 0, long = 0.4, soft = 5) => { const u = outCubic(seg(t, at, at + long)); s.ink = [soft * (1 - u), seg(t, at, at + long * 0.5)]; return u; };
  const grown = (c, x, y, at = 0) => { const u = spring(c.t - at, 1.9, 0.62); return [mix(c.from[0], x, u), mix(c.from[1], y, u), Math.max(0, u)]; };

  // Pieces the acts share. Green ink is drawn in the colour of the light (accent).
  const LIT = '#0f0', LIT2 = '#00f', LIT3 = '#0ff', ON = '#ff0';   // ON: type on a painted colour
  const box = (x, y, w, h, r, lit = 0, turn = 0) => [x, y, w, h, r, 0, lit, 0, turn], disc = (x, y, r, lit = 0) => [x, y, r, r, r, 0, lit], hollow = (x, y, r, wall, lit = 0) => [x, y, r, r, r, wall, lit];
  const heart = (x, y, z, lit = 0) => [[x, y + z * 0.1, z, z, 0.1, 0, lit, 4]], bubble = (x, y, w, h, side, lit = 0) => [x, y, w, h, h * 0.8, 0, lit, 3, 0, side];   // side: 1 = the tail is on the right
  const glow = u => PLAIN ? 1.9 * u : 0;   // glass that stays clear in a colourful film takes the colour in a plain one
  const cap = (x, y, r, h, lit = 0, turn = 0, cut = 0, round = 26) => [x, y, r, h, round, 0, lit, 5, turn, cut];
  const jigsaw = (x, y, z, r, sides, lit = 0, turn = 0) => [x, y, z, z, r, 0, lit, 6, turn, sides[0] + 3 * sides[1] + 9 * sides[2] + 27 * sides[3]];   // sides right, below, left, above: 0 socket, 1 straight, 2 knob
  const wheel = (x, y, z, high, hole, teeth, lit = 0, turn = 0) => [x, y, z, high, 0, 0, lit, 7, turn, hole, teeth];
  const TIP = -0.5, SOLID = -0.95;   // light below 0 is white: a fingertip one sees through, a solid knob
  const line = (points, wide, u = 1, colour = '#fff', alpha = 1) => { pen.save(); pen.globalAlpha *= alpha; stroke(points, wide, u, colour); pen.restore(); };
  const tick = (x, y, z, u, wide = z * 0.24) => stroke([[x - z * 0.46, y + z * 0.02], [x - z * 0.12, y + z * 0.36], [x + z * 0.5, y - z * 0.36]], wide, u);
  const arc = (x, y, r, from, to, wide, colour = '#fff', alpha = 1) => { if (to <= from || r <= 0) return; pen.save(); pen.globalAlpha *= alpha; pen.lineWidth = wide; pen.lineCap = 'round'; pen.strokeStyle = colour; pen.beginPath(); pen.arc(x, y, r, from, to); pen.stroke(); pen.restore(); };
  // Every letter by itself: how(i, n) says where it is moved, how it is turned and scaled, how visible it is and in which ink.
  const letters = (str, x, y, px, how) => {
    const all = width(str, px), list = [...str]; let left = x - all / 2;
    list.forEach((ch, i) => {
      const to = x - all / 2 + width(list.slice(0, i + 1).join(''), px), home = (left + to) / 2, v = how(i, list.length, home) || {};
      pen.save(); pen.fillStyle = v.ink || '#fff'; pen.translate(home + (v.dx || 0), y + (v.dy || 0)); pen.rotate(v.turn || 0); type(ch, 0, 0, px, v.sx ?? 1, v.sy ?? 1, v.a ?? 1); pen.restore(); left = to;
    });
  };
  const mono = (str, x, y, px) => { set_(px); const w = Math.max(...[...'0123456789'].map(d => width(d, px))), one = ch => /\d/.test(ch) ? w : width(ch, px), all = [...str].reduce((v, ch) => v + one(ch), 0); let at = x - all / 2; for (const ch of str) { type(ch, at + one(ch) / 2, y, px); at += one(ch); } };
  const spelled = word => [...word.replace(/(?<=.)\.$/, '')];   // a full stop gets no tile of its own
  const noise = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };   // the same "chance" on every frame
  // Words drawn in stage units: 350 is the top and 1360 the bottom of what every format shows.
  const stage = (s, f, all) => { const h = all ? Math.ceil(HALF[1] * 2) : 1010, y = all ? MID[1] : 855; s.box = [540, y, 1080, h]; s.draw = () => { pen.save(); pen.translate(0, h / 2 - y); f(); pen.restore(); }; };

  const draw = {
    press(c) {
      const s = blank(c), t = c.t, down = c.hit.down, up = down + 0.16;
      const held = outCubic(seg(t, down, down + 0.09)) * (1 - spring(t - up, 3.2, 0.35)), k = held - 0.25 * Math.sin(Math.PI * seg(t, down - 0.28, down));
      const [x, y, inn] = grown(c, 540, CY, 0.02), size = fit(c.word, 700, 190), run = c.last ? 0 : seg(t, up, c.D - 0.05), R = COVER * (0.2 * run + 0.8 * run * run), gone = c.last ? 0 : seg(t, up + 0.1, up + 0.34);
      arrive(s, t, 0.08);
      s.bodies = [[x, y + 10 * k, mix(60, 452, inn) * (1 - 0.055 * k), mix(60, 178, inn) * (1 - 0.13 * k), 178]];
      s.tint = '#ffffff'; s.glass = [1, seg(t, 0.02, 0.12) * (1 - gone), 1 + 0.05 * clamp(inn) - 0.10 * k, 0.3 * Math.max(PLAIN && t > down ? 1 : 0, held)];
      s.hole = [540, CY, run > 0 ? R : -10]; s.wave = [540, CY, R, 105 * seg(R, 60, 320) * (1 - run)];
      s.draw = () => type(c.word, 540, 300 + 10 * k, size, (1 + 0.03 * k) * (1 + 0.25 * gone), (1 - 0.10 * k) * (1 + 0.25 * gone), 1 - gone);
      return s;
    },

    switch(c) {
      const s = blank(c), t = c.t, snap = c.hit.snap, ty = CY + 260, on = t > snap + 0.7;
      const go = seg(t, snap - 0.13, snap), x = mix(-1, 1, go * go * (3 - 2 * go)) - 0.10 * Math.sin(Math.PI * seg(t, snap - 0.42, snap - 0.13)) + 0.09 * ring(t - snap, 3.4, 7);
      const speed = Math.sin(Math.PI * go), inn = grown(c, 540, ty, 0.1)[2], tx = 540 + 122 * x, run = seg(t, snap - 0.03, snap + 0.55);
      arrive(s, t);
      if (on) s.pal0 = c.then; else { s.pal1 = c.then; s.mute = 0; s.hole = [tx, ty, run > 0 ? COVER * run * run + 90 * run : -10]; s.wave = [tx, ty, Math.max(0, s.hole[2]), 60 * Math.sin(Math.PI * run)]; }
      s.zoom1 = on ? s.zoom1 : s.zoom0;
      s.bodies = [[540, ty, 262 * Math.max(0.3, inn), 138 * Math.max(0.3, inn), 138]]; s.tint = '#ffffff'; s.glass = [1, seg(t, 0.12, 0.25), 1, 0.4 * seg(t, snap - 0.05, snap + 0.1)];
      s.lens = [tx, ty, 106 * inn * (1 + 0.42 * speed) + 1, 106 * inn * (1 - 0.16 * speed) + 1]; s.lensOpt = [Math.min(s.lens[2], s.lens[3]), seg(t, 0.16, 0.3), 1.02, -10]; s.lensLit = PLAIN ? SOLID : 0;
      if (on) leave(s, c, tx, ty);
      s.draw = () => {
        const px = fit(c.word, 860, 210), all = width(c.word, px); let left = 540 - all / 2;
        [...c.word].forEach((ch, i) => {
          const w = width(c.word.slice(0, i + 1), px) - width(c.word.slice(0, i), px), u = spring(t - snap - 0.02 - Math.min(0.035, 0.3 / c.word.length) * i, 1.9, 0.42);
          type(ch, left + w / 2, 210 - 30 * Math.sin(Math.PI * clamp(u)), px, 1, Math.abs(Math.cos(Math.PI * u))); left += w;
        });
      };
      return s;
    },

    zoom(c) {
      const s = blank(c), t = c.t, M = 1.8, fill = c.hit.fill, px = fit(c.word, 460, 125), open = c.hit.glide, glide = inOut(seg(t, open - 0.05, fill - 0.2));
      const grow = seg(t, fill, fill + 0.62), full = grow >= 1, g = grow * grow * (3 - 2 * grow), v = Math.sin(Math.PI * glide), wide = inOut(seg(t, fill - 0.2, fill + 0.28)), [fx, fy, inn] = grown(c, 300, CY, 0.05);
      const x = mix(mix(fx, 780, glide), 540, wide), r = 215 * clamp(inn, 0.05, 1.2) - 22 * Math.sin(Math.PI * seg(t, fill - 0.12, fill + 0.1)) + (COVER + 200) * Math.pow(g, 1.6);
      const slow = 1 + 0.045 * Math.max(0, t - fill - 0.62), away = c.last ? 0 : inCubic(seg(t, c.D - 0.42, c.D - 0.1));
      if (full) { s.pal0 = c.then; s.zoom0 = [540, CY, M * 0.62 * slow * (1 + 0.3 * away), c.n + 1]; leave(s, c, 540, CY, 0.36); s.ink = [6 * away, 1 - away]; }
      else {
        s.pal1 = c.then; s.mute = 0; s.zoom1 = [540, CY, 0.62, c.n + 1]; arrive(s, t, 0.05);
        s.lens = [x, mix(fy, CY, glide), r * (1 + 0.10 * v), r * (1 - 0.06 * v)];
        s.lensOpt = [Math.min(s.lens[2], s.lens[3]), seg(t, 0.05, 0.15), M, (COVER * 1.1 / M + 200) * Math.pow(seg(t, fill - 0.1, fill + 0.62), 1.7) - 10];
        const R = s.lens[3], rim = 26 + 0.05 * Math.max(0, R - 215), c_ = Math.SQRT1_2, hold = (R + rim + 104); s.bodies = [[s.lens[0], s.lens[1], s.lens[2] + rim, R + rim, R + rim, rim, 0], [s.lens[0] + (hold + s.lens[2] - R) * c_, s.lens[1] + hold * c_, 112, 34, 32, 0, 1.85, 0, Math.PI / 4]]; s.glass = [10, s.lensOpt[1], 1.0, 0];   // the frame and the handle of the glass
      }
      s.draw = () => type(c.word, 540, 300, px * (full ? M * slow * (1 + 0.9 * away) : 1));
      return s;
    },

    join(c) {
      const s = blank(c), t = c.t, meet = c.hit.meet, cut = c.half ?? Math.max(1, Math.round(c.word.length * 0.4)), a = c.word.slice(0, cut), b = c.word.slice(cut);
      const px = fit(c.word, 700, 200), all = width(c.word, px), wa = width(a, px), split = 540 - all / 2 + wa, near = seg(t, 0.05, meet);
      const gap = near < 1 ? mix(HALF[0] + 20, 46, 1 - Math.pow(1 - near, 2.2)) * (1 - inCubic(near)) : 0, hit = t - meet, wob = ring(hit, 2.6, 4.2);
      const over = 178 * clamp(spring(hit, 2.4, 0.6), 0, 1.2), sq = 0.07 * wob, half = 172 * (1 + sq), wide = 452 * (1 - sq * 0.6);
      const L = [540 - wide - gap, split + over * 0.9 - gap], R = [split - over * 0.9 + gap, 540 + wide + gap];
      // Once the two drops are one, it is one body: two that overlap would keep a bump where they meet.
      s.bodies = hit < 1 ? [L, R].map(([l, r]) => [(l + r) / 2, CY, Math.max(120, (r - l) / 2), half * (0.9 + 0.1 * near), 172]) : [[540, CY, wide, half, 172]];
      s.glass = [Math.max(1, 110 * (1 - inOut(seg(hit, 0, 0.95)))), seg(t, 0.05, 0.17), 1.04, glow(seg(hit, 0, 0.15))];
      leave(s, c, 540, CY);
      s.draw = () => {
        pen.save(); pen.translate(540, 300); pen.scale(1 - sq * 0.6, 1 + sq); pen.translate(-540, -300);
        type(a, split - wa / 2 - gap, 300, px); type(b, split + (all - wa) / 2 + gap, 300, px); pen.restore();
      };
      return s;
    },

    // The knob does not turn in the picture, the picture turns with the knob.
    turn(c) {
      const s = blank(c), t = c.t, at = c.hit.turn, once = spring(t - at, 1.05, 0.72), wind = c.last ? 0 : seg(t, c.D - 0.6, c.D), [x, y, inn] = grown(c, 540, KNOB);
      const angle = 2 * Math.PI * once - 0.16 * Math.sin(Math.PI * seg(t, at - 0.3, at)) - 0.2 * Math.sin(Math.PI * clamp(wind * 1.6)) + 0.9 * Math.PI * Math.pow(wind, 3.5);
      s.spin = [540, KNOB, angle]; s.bodies = [[x, y, 190 * inn + 1, 190 * inn + 1, 200]]; s.glass = [1, seg(t, 0, 0.1), 1.04 + 0.05 * Math.sin(Math.PI * clamp(once)), glow(seg(t, at, at + 0.15))];
      s.box = [540, 860, 1080, 1000]; const come = outCubic(seg(t, 0.05, 0.45)); leave(s, c, 540, KNOB, 0.34);
      s.draw = () => {
        rise(c.word, 540, 310, fit(c.word, 800, 250), t);
        for (let i = 0; i < 24; i++) { pen.save(); pen.translate(540, KNOB - 360); pen.rotate(i * Math.PI / 12); pen.globalAlpha = (i ? 0.55 : 1) * seg(come * 24, i, i + 3); pen.beginPath(); pen.roundRect(-4, -246, 8, i % 6 ? 18 : 30, 4); pen.fill(); pen.restore(); }
        pen.beginPath(); pen.roundRect(540 - 9, KNOB - 360 - 122, 18, 62, 9); pen.fill();
      };
      return s;
    },

    // The choice is the first word of the list; the drum always stops on it.
    pick(c) {
      const s = blank(c), t = c.t, list = c.list, n = list.length, land = c.hit.land, run = seg(t, 0.1, land), Y = CY + 90;
      const at = Math.max(1, Math.round(12 / n)) * n * (1 - Math.pow(1 - run, 2.6)) - 0.16 * ring(t - land, 3, 8), sure = outCubic(seg(t, land + 0.12, land + 0.3)), pop = 1 + 0.05 * ring(t - land - 0.12, 2.6, 6);
      const o1 = c.last ? 0 : seg(t, c.D - 0.45, c.D), o = o1 * o1 * (3 - 2 * o1), [x, y, inn] = grown(c, 540, Y);
      s.bodies = [[x, y, mix(60, 440, inn) * pop, mix(60, 112, inn) * pop, 112]]; s.glass = [1, seg(t, 0, 0.1), 1.12, 1.9 * sure]; 
      if (o1 > 0) { s.lens = [540, Y, 440 + (COVER - 440) * o, 112 + (COVER - 112) * o]; s.lensOpt = [112 + 200 * o, 1, 1, (COVER + 300) * Math.pow(o1, 0.8) - 10]; }
      s.box = [540, CY, 1080, 1300];
      s.draw = () => {
        rise(c.word, 540, 650 - 345, fit(c.word, 800, 200), t);
        for (let i = -3; i <= 3; i++) {
          const k = Math.round(at) + i, u = (k - at) * 0.54; if (Math.abs(u) > 1.45) continue;
          const w = list[((k % n) + n) % n], mid = Math.abs(k - at) < 0.5;
          type(w, 540, Y - CY + 650 + 345 * Math.sin(u), fit(w, 640, 124), 0.75 + 0.25 * Math.cos(u), Math.cos(u), Math.pow(Math.cos(u), 1.5) * (mid ? 1 : 0.62 * (1 - 0.5 * sure)));
        }
      };
      return s;
    },

    cut(c) {
      const s = blank(c), t = c.t, at = c.hit.cut, run = inOut(seg(t, at, at + 0.34)), slope = -0.16, part = c.last ? 0 : inCubic(seg(t, c.D - 0.45, c.D)), slip = spring(t - at - 0.24, 2.2, 0.5), side = 540 - HALF[0];
      const back = Math.sin(Math.PI * seg(t, at - 0.22, at)), wait = outCubic(seg(t, 0.1, 0.45)), start = Math.max(60, side + 60), x = mix(mix(c.from[0], start, wait) - 34 * back, 540 + HALF[0] + 160, run);
      s.lens = [x, mix(c.from[1], CY + (x - 540) * slope, Math.max(wait, run)), 120 * (1 + 0.35 * Math.sin(Math.PI * run)) * Math.max(0.02, wait), 120 * (1 - 0.12 * Math.sin(Math.PI * run)) * Math.max(0.02, wait)];
      s.lensOpt = [Math.min(s.lens[2], s.lens[3]), t > 0.1 && run < 1 ? 1 : 0, 1.3, -10]; s.lensLit = 1.3;
      s.blade = [slope, t > at ? 24 + (COVER + 100) * part : 0, t > at ? 48 * slip : 0, run >= 1 ? 9000 : x];
      s.draw = () => rise(c.word, 540, 300, fit(c.word, 820, 330), t);
      return s;
    },

    // One drop becomes two, four, eight; with every split the word has more rows. At the end the drops run together again.
    multiply(c) {
      const s = blank(c), t = c.t, step = [c.hit.one, c.hit.two, c.hit.three].map(a => spring(t - a, 2.3, 0.55)), fly = c.last ? 0 : inOut(seg(t, c.D - 0.55, c.D - 0.2)), [x, y, inn] = grown(c, 540, CY, 0.1);
      const r = (mix(150, 96, clamp(step[0])) - 14 * clamp(step[1]) - 18 * clamp(step[2])) * Math.max(0.02, inn) * (1 + 0.2 * fly), bit = (i, k) => (i >> k & 1 ? 1 : -1);
      for (let i = 0; i < 8; i++) {
        if ([0, 1, 2].some(k => bit(i, k) > 0 && step[k] <= 0)) continue;
        s.bodies.push([x + bit(i, 0) * 235 * step[0] * (1 - fly), y + (bit(i, 1) * 308 * step[1] + bit(i, 2) * 103 * step[2] + 10 * Math.sin(t * 2.2 + i * 1.7)) * (1 - fly), r, r, r]);
      }
      s.glass = [70, seg(t, 0.1, 0.2), mix(1.32, 1.12, clamp(step[1])), glow(seg(t, c.hit.one, c.hit.one + 0.12))]; s.box = [540, MID[1], 1080, Math.ceil(HALF[1] * 2)]; leave(s, c, 540, CY, 0.3);
      s.draw = () => {
        const px = fit(c.word, 860, 215), y0 = CY - MID[1] + s.box[3] / 2; rise(c.word, 540, y0, px, t);
        [1, 2, 5].forEach((far, i) => { if (step[i] > 0) for (let k = [1, 2, 3][i]; k <= far; k++) for (const d of [-1, 1]) type(c.word, 540, y0 + d * 205 * mix(k - 1, k, step[i]), px, 1, clamp(step[i]), 0.36 * clamp(step[i])); });
      };
      return s;
    },

    // Liquid of the next world rises in a glass, turns the letters over in colour, then runs over and fills the frame.
    level(c) {
      const s = blank(c), t = c.t, at = c.hit.rise, H = 230, up = outCubic(seg(t, at, at + 0.9)), over = c.last ? 0 : seg(t, c.D - 0.5, c.D - 0.03), [x, y, inn] = grown(c, 540, CY), k = ring(t - at - 0.55, 2.2, 4);
      s.bodies = [[x, y, mix(60, 452, inn) * (1 - 0.012 * k), mix(60, H, inn) * (1 + 0.03 * k), 130]]; s.glass = [1, seg(t, 0, 0.1) * (1 - (PLAIN ? seg(over, 0.2, 0.42) : seg(over, 0.4, 0.8))), 1.03, 0];
      s.pal1 = c.next; s.mute = 0; s.zoom1 = [540, CY, 1, c.n + 1]; const come = arrive(s, t, 0.05), gone = seg(t, c.D - 0.3, c.D - 0.06), top = MID[1] - HALF[1] - 60, low = MID[1] + HALF[1] + 60;
      if (over <= 0) s.flood = [mix(CY + H + 40, CY - H * 0.62, up) - 14 * k, 1]; else s.flood = [Math.min(mix(low, top, inOut(over)), mix(CY - H * 0.62, CY - H - 40, clamp(over * 2))), over < 0.45 ? 2 : 3, mix(low, top, inOut(over)), 0];
      s.ink = [s.ink[0] + 5 * gone, s.ink[1] * (1 - gone)];
      s.draw = () => { const z = (0.9 + 0.1 * come) * (1 + 0.10 * up); type(c.word, 540, 300, fit(c.word, 610, 210), z, z); };
      return s;
    },

    // Two words for one thing: the glass bar is pushed across, first half way, then all the way.
    compare(c) {
      const s = blank(c), t = c.t, { half, over } = c.hit, a = inOut(seg(t, 0.12, half)), b = inOut(seg(t, over - 0.06, over + 0.5)), L = 540 - HALF[0] - 120, R = 540 + HALF[0] + 120, on = b >= 1, Y = CY + 250;
      const x = mix(mix(L, 540, a), R, b) - 24 * Math.sin(Math.PI * seg(t, over - 0.3, over - 0.05)), grip = 1 - 0.12 * Math.sin(Math.PI * seg(t, over - 0.25, over + 0.5));
      if (on) { s.pal0 = c.then; leave(s, c, 540, CY); } else { s.pal1 = c.then; s.mute = 0; s.split = [x, 1]; }
      s.zoom1 = on ? s.zoom1 : s.zoom0; s.box = [540, CY, 1080, 900];
      { const top = MID[1] - HALF[1] - 60, low = MID[1] + HALF[1] + 60, gap = 82 * grip - 6; s.bodies = on ? [] : [box(x, (top + Y - gap) / 2, 5, (Y - gap - top) / 2, 5, SOLID), box(x, (low + Y + gap) / 2, 5, (low - Y - gap) / 2, 5, SOLID)]; } s.glass = [1, on ? 0 : 1, 1, 0];
      s.lens = [x, Y, 82 * grip, 82 * grip]; s.lensOpt = [82 * grip, on ? 0 : seg(t, 0, 0.1), 1.0, -10]; s.lensLit = SOLID;
      s.draw = () => {
        const cut = (from, to, f) => { pen.save(); pen.beginPath(); pen.rect(from, 0, to - from, 900); pen.clip(); f(); pen.restore(); }, big = w => fit(w, 860, 300), small = w => fit(w, 400, 150);
        if (!on) cut(x, 1080, () => type(c.word, mix(540, 800, a), 450, mix(big(c.word), small(c.word), a), 1, 1, seg(t, 0, 0.15)));
        cut(0, on ? 1080 : x, () => type(c.to, mix(280, 540, b), 450, mix(small(c.to), big(c.to), b)));
        if (!on) for (const d of [-1, 1]) stroke([[x + d * 22, 700 - 20], [x + d * 42, 700], [x + d * 22, 700 + 20]], 10, 1, LIT);
      };
      return s;
    },

    // A line is typed into a glass field and sent with its button.
    type(c) {
      const s = blank(c), t = c.t, send = c.hit.send, [x, y, inn] = grown(c, 540, CY), bx = 540 + 452 - 104, sent = outCubic(seg(t, send, send + 0.09)) * (1 - spring(t - send - 0.12, 3, 0.4)), go = seg(t, c.D - 0.42, c.D - 0.08);
      const letters = [...c.word], shown = Math.round(letters.length * seg(t, 0.35, send - 0.4)), px = fit(c.word, 610, 104), text = letters.slice(0, shown).join('');
      s.bodies = [[x, y, mix(60, 452, inn), mix(60, 104, inn) * (1 - 0.03 * sent), 104]]; s.glass = [1, seg(t, 0, 0.1), 1.02, 0];
      { const R = 72 * spring(t - 0.22, 2.4, 0.5) * (1 - 0.14 * sent) * (1 - (c.last ? 0 : inCubic(go))); s.lens = [mix(x, bx, clamp(inn)), y, R, R]; s.lensOpt = [Math.max(R, 1), R > 2 ? 1 : 0, 1.0, -10]; } s.lensLit = 0.35 + 1.4 * seg(t, send - 0.45, send - 0.25);
      if (!PLAIN) s.glass[1] *= 1 - (c.last ? 0 : go); leave(s, c, bx, CY, 0.36);
      s.draw = () => {
        const left = 540 - 452 + 66, up = c.last ? 0 : go;
        pen.save(); pen.globalAlpha = 1 - up; set_(px); pen.textAlign = 'left'; pen.fillText(text, left, 300 + px * 0.34 - 90 * inCubic(up));
        if (t > 0.2 && (seg(t, 0.35, send - 0.4) % 1 > 0 || (t * 1.9) % 1 < 0.55) && t < send) pen.fillRect(left + (text ? width(text, px) : 0) + 10, 300 - px * 0.48, 7, px * 0.96);
        pen.restore();
        const k = seg(t, 0.35, 0.55); pen.save(); pen.globalAlpha = 1 - (c.last ? 0 : go); stroke([[bx, 300 + 26], [bx, 300 - 26]], 11, k); stroke([[bx - 22, 300 - 5], [bx, 300 - 27], [bx + 22, 300 - 5]], 11, k); pen.restore();
        if (c.sub) rise(c.sub, 540, 100, fit(c.sub, 780, 84), t);
      };
      return s;
    },

    // The digits of a number roll behind a glass bar and stop from left to right.
    count(c) {
      const s = blank(c), t = c.t, land = c.hit.land, [x, y, inn] = grown(c, 540, CY), hit = t - land, pop = 1 + 0.035 * ring(hit, 2.6, 6), chars = [...c.word], digits = chars.filter(ch => /\d/.test(ch)).length;
      s.bodies = [[x, y, mix(60, 452, inn) * pop, mix(60, 176, inn) * pop, 110]]; s.glass = [1, seg(t, 0, 0.1), 1.02, 1.5 * outCubic(seg(hit, 0, 0.2)) * (c.lit === false ? 0 : 1)];
      s.box = [540, CY, 1080, 900]; leave(s, c, 540, CY);
      s.draw = () => {
        const wide = px => { set_(px); return Math.max(...[...'0123456789'].map(d => width(d, px))); }, one = px => ch => /\d/.test(ch) ? wide(px) : width(ch, px);
        const total = chars.reduce((a, ch) => a + one(100)(ch), 0), px = Math.min(240, 690 / total * 100); let left = 540 - total * px / 200, n = 0;
        pen.save(); pen.beginPath(); pen.roundRect(540 - 440, 450 - 158, 880, 316, 96); pen.clip();
        for (const ch of chars) {
          const w = one(px)(ch), mid = left + w / 2; left += w;
          if (!/\d/.test(ch)) { type(ch, mid, 450, px, 1, 1, seg(t, 0.1, 0.3)); continue; }
          const end = land - 0.11 * (digits - 1 - n), u = seg(t, 0.08, end), turns = Number(ch) + 10 * (1 + (n++ % 3)), at = turns * (1 - Math.pow(1 - u, 3)) - 0.06 * ring(t - end, 3, 9), low = Math.floor(at);
          for (const k of [low, low + 1]) type(String(((k % 10) + 10) % 10), mid, 450 + (k - at) * px * 1.12, px, 1, 1, seg(t, 0.05, 0.2) * (1 - seg(Math.abs(k - at), 0.35, 0.8)));
        }
        pen.restore();
        if (c.sub) rise(c.sub, 540, 450 + 268, fit(c.sub, 820, 92), t - 0.25);
      };
      return s;
    },

    // Three things are ticked off, one a beat.
    check(c) {
      const s = blank(c), t = c.t, hits = [c.hit.one, c.hit.two, c.hit.three], rows = [-30, 145, 320], B = 58, left = Math.min(230, 500 - Math.max(...c.list.map(w => width(w, Math.min(...c.list.map(v => fit(v, 660, 124)))))) / 2);
      const px = Math.min(...c.list.map(v => fit(v, 660, 124))); s.box = [540, CY, 1080, 1200]; s.glass = [1, seg(t, 0.05, 0.15), 1.0, 0];
      s.bodies = rows.map((dy, i) => { const u = Math.max(0.02, spring(t - 0.1 - 0.08 * i, 2.2, 0.6)), k = 1 + 0.16 * ring(t - hits[i], 3, 6); return [left, CY + dy, B * u * k, B * u * k, 20, 0, 1.9 * outCubic(seg(t, hits[i], hits[i] + 0.12))]; });
      leave(s, c, left, CY + rows[2]);
      s.draw = () => {
        rise(c.word, 540, 600 - 270, fit(c.word, 860, 200), t);
        rows.forEach((dy, i) => {
          const y = 600 + dy, u = outCubic(seg(t, 0.12 + 0.08 * i, 0.5 + 0.08 * i)); pen.save(); pen.globalAlpha = u * mix(0.6, 1, seg(t, hits[i], hits[i] + 0.12)); set_(px); pen.textAlign = 'left'; pen.fillText(c.list[i], left + B + 34 + 40 * (1 - u), y + px * 0.34); pen.restore();
          stroke([[left - 23, y + 1], [left - 6, y + 19], [left + 25, y - 18]], 12, outCubic(seg(t, hits[i], hits[i] + 0.2)));
        });
      };
      return s;
    },

    // Three, two, one: a glass ring empties; at zero it opens.
    countdown(c) {
      const s = blank(c), t = c.t, hits = [c.hit.three, c.hit.two, c.hit.one, c.hit.go], Y = CY + 70, k = hits.filter(h => t >= h).length - 1, since = t - hits[Math.max(0, k)], [x, y, inn] = grown(c, 540, Y);
      const go = seg(t, hits[3], c.D), R = 262 * inn * (1 + 0.03 * ring(since, 3, 7)) + (c.last ? 0 : COVER * 1.1 * Math.pow(go, 1.8)), tick = clamp((t - hits[0]) / (hits[3] - hits[0]));
      s.bodies = [[x, y, R + 4, R + 4, R + 4, 58 * Math.min(1, inn)]]; s.glass = [1, seg(t, 0, 0.1), 1.0, glow(seg(go, 0, 0.1))]; s.box = [540, CY, 1080, 1100];
      if (!c.last && go > 0) { s.hole = [540, Y, R - 52]; s.wave = [540, Y, R, 40 * (1 - go)]; }
      s.draw = () => {
        rise(c.word, 540, 550 - 372, fit(c.word, 840, 170), t); if (go > 0) return;
        const turn = 1 - tick; pen.save(); pen.lineWidth = 20; pen.lineCap = 'round'; pen.strokeStyle = PLAIN ? LIT : '#fff'; pen.globalAlpha = seg(t, 0.2, 0.45); pen.beginPath(); pen.arc(x, y - CY + 550, Math.max(1, R - 25), -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.max(0.001, turn)); pen.stroke(); pen.restore();
        const n = k < 0 ? 3 : 3 - k, u = k < 0 ? outCubic(seg(t, 0.12, 0.4)) : spring(since + 0.04, 2.6, 0.55); if (n > 0) type(String(n), x, y - CY + 550, 320, 0.6 + 0.4 * u, 0.6 + 0.4 * u, clamp(u * 1.5));
      };
      return s;
    },

    // A bubble with the word in it is blown up in three breaths and bursts.
    pop(c) {
      const s = blank(c), t = c.t, burst = c.hit.pop, gone = seg(t, burst, c.D), puffs = [c.hit.one, c.hit.two, c.hit.three].map(h => spring(t - h, 2.1, 0.42)), [x, y, inn] = grown(c, 540, CY);
      const r = (190 * inn + 88 * (puffs[0] + puffs[1] + puffs[2])) * (1 + 0.05 * seg(t, burst - 0.2, burst)), wob = 0.05 * (ring(t - c.hit.one, 2.8, 4) + ring(t - c.hit.two, 2.8, 4) + ring(t - c.hit.three, 2.8, 4)), px = fit(c.word, 610, 240) * r / 470;
      if (t < burst || c.last) s.bodies = [[x, y, r * (1 + wob), r * (1 - wob), r]];
      else for (let i = 0; i < 9; i++) { const a = i * 2 * Math.PI / 9 + 0.5 * Math.sin(i * 7), far = r + (420 + 160 * Math.sin(i * 5)) * outCubic(gone), q = (30 + 16 * Math.sin(i * 3)) * (1 - gone); if (q > 9) s.bodies.push([x + Math.cos(a) * far, y + Math.sin(a) * far, q, q, 99]); }
      s.glass = [1, seg(t, 0, 0.1), 1.05, glow(1)]; s.box = [540, CY, 1080, 1080]; arrive(s, t, 0.08, 0.3);
      if (!c.last && t >= burst) { s.hole = [540, CY, r * 0.92 + COVER * Math.pow(gone, 1.7)]; s.wave = [540, CY, s.hole[2], 90 * (1 - gone)]; }
      s.draw = () => { if (t < burst || c.last) type(c.word, 540, 540, px, 1 + wob, 1 - wob); };
      return s;
    },

    // The whole picture is a card: it is picked up and thrown aside, the next one lies under it.
    swipe(c) {
      const s = blank(c), t = c.t, push = c.hit.push, up = outCubic(seg(t, push - 0.55, push - 0.2)) * (c.last ? 1 - inOut(seg(t, push + 0.2, push + 0.6)) : 1), go = c.last ? 0 : seg(t, push, c.D - 0.04), away = go * go * (3 - 2 * go), pull = 30 * Math.sin(Math.PI * seg(t, push - 0.22, push + 0.04));
      const dx = pull - (HALF[0] * 2 + 520) * away, turn = 0.02 * up - 0.30 * away; s.card = [dx, -60 * away, turn, 1 - 0.13 * up];
      const show = seg(t, push - 0.75, push - 0.6) * (1 - seg(go, 0.5, 0.8)) * (c.last ? up : 1), hx = 540 + 250 + dx * 0.9, r = 74 * (1 - 0.12 * up); s.lens = [hx, CY + 260 - 50 * away, r * (1 + 0.5 * Math.sin(Math.PI * go)), r]; s.lensOpt = [r, show, 1.12, -10]; s.lensLit = TIP;
      s.zoom1 = s.zoom1; s.box = [540, CY, 1080, 900];
      s.draw = () => { const lines = c.word.split('\n'), px = Math.min(...lines.map(l => fit(l, 860, 250))); lines.forEach((l, i) => rise(l, 540, 450 + (i - (lines.length - 1) / 2) * px * 1.02, px, t - 0.08 * i)); if (c.sub) rise(c.sub, 540, 450 + lines.length * px * 0.55 + 60, fit(c.sub, 780, 64), t - 0.3); };
      return s;
    },

    // A padlock: the key turns, the shackle jumps out of the body and swings aside, light comes on inside.
    unlock(c) {
      const s = blank(c), t = c.t, at = c.hit.open, turn = inOut(seg(t, at - 0.34, at - 0.06)), up = spring(t - at, 2.9, 0.42), aside = spring(t - at - 0.10, 1.7, 0.5), k = ring(t - at, 3.4, 6);
      const [x, y, inn] = grown(c, 540, 905), z = Math.max(0.02, inn), X = x + 5 * Math.sin((t - at) * 70) * Math.sin(Math.PI * seg(t, at - 0.34, at - 0.02)), Y = y + 12 * k, tube = 27 * Math.min(1, z);
      const W = 208 * z, H = 168 * z * (1 - 0.03 * k), R = 124 * z, lean = 0.30 * aside, foot = [X + R, Y - H + 30], arm = 128 * z + 74 * up;   // it leans round its right leg, which stays in the body
      const turned = (vx, vy) => [foot[0] + vx * Math.cos(lean) - vy * Math.sin(lean), foot[1] + vx * Math.sin(lean) + vy * Math.cos(lean)], [ax, ay] = turned(-R, -arm);
      const sure = outCubic(seg(t, at, at + 0.18));
      s.bodies = [[ax, ay, R, R, tube, 0, 0, 1, lean, arm, arm - 26 * up], [X, Y, W, H, 62 * Math.min(1, z), 0, 1.9 * sure]]; s.glass = [1, seg(t, 0, 0.1), 1.02, 0]; leave(s, c, 540, 905);
      stage(s, () => {
        rise(c.word, 540, 1240, fit(c.word, 820, 210), t);
        pen.save(); pen.translate(X, Y - 6); pen.scale(Math.min(1, z), Math.min(1, z)); pen.rotate(Math.PI / 2 * turn); pen.beginPath(); pen.arc(0, -26, 34, 0, 7); pen.fill(); pen.beginPath(); pen.moveTo(-13, -10); pen.lineTo(13, -10); pen.lineTo(21, 62); pen.arc(17, 64, 5, 0, Math.PI / 2); pen.lineTo(-17, 69); pen.arc(-17, 64, 5, Math.PI / 2, Math.PI); pen.closePath(); pen.fill(); pen.restore();
      });
      return s;
    },

    // A stretch of another scene (a film, a picture, another engine), with or without a line on it.
    scene(c) {
      if (c.word) return draw.say({ ...c, glass: c.glass ?? true, low: c.low ?? true });
      const s = blank(c); s.zoom0[2] = 1; if (!c.last) leave(s, c, ...point(c)); return s;
    },

    say(c) {
      const s = blank(c), t = c.t, lines = c.word.split('\n'), px = Math.min(...lines.map(l => fit(l, c.glass ? 720 : 860, lines.length > 2 ? 170 : 230))), step = px * 1.02, h = lines.length * step + (c.sub ? 90 : 0), Y = c.low ? CY + 260 : CY;
      const [x, y, inn] = grown(c, 540, Y), u = c.last ? 0 : seg(t, c.D - 0.4, c.D - 0.1); s.box = [540, Y, 1080, 900];
      if (c.glass) { s.bodies = [[x, y, mix(60, 452, inn), mix(60, h / 2 + 56, inn), 110]]; s.glass = [1, seg(t, 0, 0.1), 1.02, 0]; }
      leave(s, c, ...(c.at ? point(c) : [540, Y])); arrive(s, t, c.glass ? 0.12 : 0);
      s.draw = () => {
        lines.forEach((l, i) => { const k = outCubic(seg(t, 0.09 * i, 0.09 * i + 0.45)); type(l, 540, 450 - h / 2 + step * (i + 0.5) + 60 * (1 - k), px, 1, 1, k); });
        if (c.sub) type(c.sub, 540, 450 + h / 2 - 32, fit(c.sub, 740, 54), 1, 1, seg(t, 0.35, 0.6));
      };
      return s;
    },

    // The name grows from the bones of its letters in clear glass, waits empty for a breath, then the colours of the film are poured in.
    sign(c) {
      const s = blank(c), t = c.t, at = c.hit.pour, pour = seg(t, at, at + 1.15), full = seg(t, at + 1.05, at + 1.35);
      s.zoom0[2] = 1 + 0.02 * t; s.glass = [1, seg(t, 0, 0.08), 1, 0];
      s.sign = [1, t, mix(1200, 320, inOut(pour) * 0.35 + 0.65 * pour), pour * (0.6 + 0.5 * Math.exp(-3 * Math.max(0, t - at - 1.15)) * full)];
      s.box = [540, 1150, 1080, 300]; s.ink = [4 * (1 - full), full];
      s.draw = () => c.sub && type(c.sub, 540, 150 + 24 * (1 - outCubic(full)), fit(c.sub, 860, 66));
      return s;
    },
  };
  // `at` of a scene: a place in the frame as shares of its width and height, for a way out that starts on something in the picture.
  const point = c => c.at ? [MID[0] + (c.at[0] * 2 - 1) * HALF[0], MID[1] + (c.at[1] * 2 - 1) * HALF[1]] : [540, CY];
  // The acts in acts/*.js. They get the tools of this file and return acts like the ones above.
  const TOOLS = { FILM, CY, MID, HALF, COVER, clamp, seg, mix, outCubic, inCubic, inOut, spring, ring, pen, set_, width, fit, type, rise, stroke, blank, leave, arrive, grown, stage, point, LIT, LIT2, LIT3, ON, PLAIN, glow, TIP, SOLID, cap, jigsaw, wheel, box, disc, hollow, heart, bubble, line, tick, arc, letters, mono, noise, spelled };
  for (const more of window.GESTURE_MORE || []) Object.assign(draw, more(TOOLS));
  // Where the hand was when a board ended ("touch" in acts.json): the next control grows from there.
  const TOUCH = Object.fromEntries(Object.entries(ACTS).filter(([, a]) => a.touch).map(([k, a]) => [k, a.touch]));

  // ------------------------------------------------------------ the film: boards on the beat
  let clock = 0;
  const boards = FILM.boards.map((b, i, all) => {
    const start = clock, D = b.length * BEAT; clock += D;
    const hit = Object.fromEntries(Object.entries(ACTS[b.act].hits).map(([k, v]) => [k, (v + ((ACTS[b.act].arrives || []).includes(k) ? 0 : b.extra)) * BEAT]));
    return { ...b, n: i, start, D, hit, last: i === all.length - 1, next: all[i + 1]?.world ?? b.world, from: i ? (all[i - 1].at ? point(all[i - 1]) : TOUCH[all[i - 1].act] || [540, CY]) : [540, CY] };
  });
  const DUR = clock;
  const scene = t => { const b = boards.findLast(x => t >= x.start) || boards[0]; return draw[b.act]({ ...b, t: t - b.start }); };

  // ------------------------------------------------------------ the picture
  const canvas = document.getElementById('film');
  canvas.width = Math.round(innerWidth * devicePixelRatio); canvas.height = Math.round(innerHeight * devicePixelRatio);
  const W = canvas.width, H = canvas.height, gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  gl.getExtension('EXT_color_buffer_float');
  const VERT = `#version 300 es
    void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  // One program for each thing that can happen to the whole picture (FX): together they would take minutes to compile.
  const FRAG = effect => `#version 300 es
    #define FX ${effect}
    precision highp float;
    out vec4 frag;
    uniform float time, weight, unit;       // unit: how much of the stage one drawn pixel covers
    uniform vec4 stage;                     // middle of the frame on the stage, drawn size
    uniform vec3 pal0[5], pal1[5];          // the world now, the world to come: four tones and the colour of type
    uniform vec4 zoom0, zoom1;              // centre, size and pattern of the background
    uniform vec4 photo0, photo1;            // a picture instead of tones: shown, aspect, dark (or, below 0, white) veil
    uniform sampler2D image0, image1;
    uniform vec4 hole3, flood4;
    uniform vec4 card;                      // the whole picture as a card: moved, turned, size (0 = not a card)
    uniform vec2 split;                     // left of x the next world shows: x, on
    uniform vec4 wave;                      // a ring that bends the picture: centre, radius, strength
    uniform sampler2D text;                 // the words, alpha only
    uniform vec4 box;                       // where that picture lies on the stage: centre, size
    uniform vec2 ink;                       // blur level, opacity
    uniform int count;                      // how many glass bodies there are
    uniform vec4 a[14]; uniform float ar[14], ah[14], al[14]; // glass bodies: centre, half size; corner radius; thickness if hollow; own light
    uniform vec4 ak[14];                    // shape (0 box, 1 shackle, 2 outline in poly), turned by, right and left leg of a shackle
    uniform vec2 poly[12]; uniform int polys; // the outline of shape 2, or the way a finger has wiped
    uniform float eat, flash;               // eat: the opening of the next world also takes the control away; flash: white over everything
    uniform vec4 fa;    // numbers of the effect. FX: 1 zip, 2 peel, 3 shatter, 4 frost, 5 spotlight, 6 scan, 7 card turned over
    uniform float jag;                      // the cut of a blade torn instead of sliced
    uniform vec4 glass;                     // melt distance, opacity, magnification, lit from inside
    uniform vec3 tint2, tint3;              // two more colours for an act that needs them (fireworks)
    uniform vec3 tint;                      // the colour of that light
    uniform float lensLit; uniform vec4 lens; uniform vec4 lensOpt;// one more glass above: centre, half size; corner, opacity, magnification, how far the next world has opened inside
    uniform vec3 spin;                      // the world turned round a point: centre, angle
    uniform vec4 blade;                     // the world cut along a line: slope, half gap, slip, how far the cutter got (x)
    uniform float mute;                     // 1: the next world has no words yet
    uniform sampler2D letters, logo;        // the sign: distance to its outline, order of the letter; its own colours
    uniform vec4 sign_;                     // the sign: shown, time since it began to grow, level of the liquid (y), light
    uniform vec4 rest; uniform vec3 face, faceLit; // a plain film (rest.w 1): the colour of things at rest, of the type on them, of the type on them once lit
    uniform float own;                      // 1: the sign is filled with its own colours
    uniform vec3 liquid[5];
    const vec4 SIGN = vec4(540.0, 740.0, 1080.0, 800.0);

    float melt(float x, float y, float k) { float h = max(k - abs(x - y), 0.0) / k; return min(x, y) - h * h * k * 0.25; }
    float body(vec2 p, vec4 b, float r) { vec2 q = abs(p - b.xy) - b.zw + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    vec2 turned(vec2 v, float w) { float co = cos(w), si = sin(w); return mat2(co, -si, si, co) * v; }
    float outline(vec2 p) {                  // signed distance to the outline in poly
      float d = dot(p - poly[0], p - poly[0]), s = 1.0;
      for (int i = 0, j = polys - 1; i < polys; j = i, i++) {
        vec2 e = poly[j] - poly[i], w = p - poly[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0); d = min(d, dot(b, b));
        bvec3 c = bvec3(p.y >= poly[i].y, p.y < poly[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s;
      }
      return s * sqrt(d);
    }
    float heartOf(vec2 p) {                  // one outline of two lobes and two long bowed sides, so no seam runs through it
      const vec2 C = vec2(0.36, 0.30), D = vec2(-0.843, 0.677), N = vec2(0.0, 0.553), T = vec2(0.0, -0.8);   // lobe, side, notch, tip
      p = vec2(sqrt(p.x * p.x + 0.0015), -p.y) / 0.93; vec2 v = p - C, a = N - C, b = C - D, t = T - D, w = p - D;
      float d = a.x * v.y - a.y * v.x < 0.0 && b.x * v.y - b.y * v.x > 0.0 ? length(v) - 0.44 : t.x * w.y - t.y * w.x < 0.0 ? length(p - T) : max(length(w) - 1.7, -length(p - N));
      return d * 0.93 - 0.055;
    }
    float bubble(vec2 p, int i) {            // a speech bubble: the underside runs on into the tail, a round bite gives it its hook
      vec2 v = p - a[i].xy; v.x *= ak[i].z; float k = a[i].w / 100.0; vec2 q = v - a[i].zw + 74.0 * k; float tip = length(q - vec2(112.0, 54.0) * k);
      if (q.x < 0.0 || q.y < 0.0) { float d = body(p, a[i], 74.0 * k); return d > 0.0 ? min(d, tip) : d; }
      float under = length(q + vec2(0.0, 256.0 * k)) - 330.0 * k, bite = 58.0 * k - length(q - vec2(132.0 * k, 0.0)), h = max(16.0 * k - abs(under - bite), 0.0);
      return max(max(under, bite) + h * h / (64.0 * k), q.x > 112.0 * k ? min(q.x - 74.0 * k, tip) : -1e4);
    }
    float cap(vec2 p, int i) {               // a disc cut off by a level line: a dome, a bowl when turned over, a sun behind the horizon
      vec2 v = p - a[i].xy; v.y *= a[i].z / a[i].w; vec2 q = vec2(length(v) - a[i].z, v.y - ak[i].z) + ar[i];
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ar[i];
    }
    float side(vec2 v, float z, float r, float way) {   // a piece of a jigsaw: a rounded square; way holds its four sides as digits: 0 a socket, 1 straight, 2 a knob
      vec2 q = abs(v) - z + r; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      vec2 to = vec2(1.0, 0.0);
      for (int n = 0; n < 4; n++) {
        float kind = mod(way + 0.01, 3.0) - 1.01; way = floor((way + 0.01) / 3.0);
        if (abs(kind) > 0.5) { float up = sign(kind); d = up * melt(up * d, length(v - to * z * (1.0 + 0.19 * up)) - z * (0.305 - 0.005 * up), z * 0.26); }
        to = vec2(-to.y, to.x);
      }
      return d;
    }
    float part(vec2 p, int i) {
      if (ak[i].x > 0.5 || ak[i].y != 0.0) p = a[i].xy + turned(p - a[i].xy, ak[i].y);
      if (ak[i].x > 6.5) {   // a toothed wheel: ak.z its hole, ak.w the number of teeth
        vec2 v = p - a[i].xy; float step_ = 6.2831853 / ak[i].w, w = atan(v.y, v.x), n = length(v); w = mod(w + step_ * 0.5, step_) - step_ * 0.5; vec2 q = abs(n * vec2(cos(w), sin(w)) - vec2(a[i].z, 0.0));
        float slope = 0.16 * (n * cos(w) - a[i].z), tooth = length(max(q - vec2(a[i].w - 9.0, a[i].z * 0.185 - slope - 9.0), 0.0)) - 9.0;
        return -melt(-melt(n - a[i].z, tooth, 16.0), n - ak[i].z, 4.0);
      }
      if (ak[i].x > 5.5) return side(p - a[i].xy, a[i].z, ar[i], ak[i].z);
      if (ak[i].x > 4.5) return cap(p, i);
      if (ak[i].x > 3.5) return heartOf((p - a[i].xy) / a[i].z) * a[i].z;
      if (ak[i].x > 2.5) return bubble(p, i);
      if (ak[i].x > 1.5) return outline((p - a[i].xy) / a[i].z) * a[i].z - ar[i];
      if (ak[i].x > 0.5) { vec2 v = p - a[i].xy; return (v.y < 0.0 ? abs(length(v) - a[i].z) : length(vec2(abs(v.x) - a[i].z, max(v.y - (v.x > 0.0 ? ak[i].z : ak[i].w), 0.0)))) - ar[i]; }
      float d = body(p, a[i], ar[i]); return ah[i] == 0.0 ? d : abs(d + ah[i] * 0.5) - ah[i] * 0.5; }
    float rimOf(int i) { return ak[i].x > 2.5 && ak[i].x < 3.5 ? 28.0 * a[i].w / 100.0 : ak[i].x > 1.5 ? min(46.0, a[i].z * 0.24) : ak[i].x > 0.5 ? ar[i] * 0.8 : ah[i] != 0.0 ? ah[i] * 0.42 : min(58.0, min(a[i].z, a[i].w) * 0.28); }
    float begun;                             // the shadow of the sign comes softly, not letter by letter with an edge
    float letter(vec2 p) {
      vec3 v = textureLod(letters, clamp((p - SIGN.xy) / SIGN.zw + 0.5, 0.002, 0.998), 0.0).rgb; begun = smoothstep(0.02, 0.36, sign_.y - v.b * 0.075);
      float u = max(sign_.y - v.g * 0.075, 0.0);     // each letter swells from its own bones, with one small overshoot
      return v.r + 46.0 * exp(-7.0 * u) * cos(9.0 * u);
    }
    int top;                                 // where bodies do not melt: the uppermost one under this point
    float bodies(vec2 p, int from, int to) {
      if (sign_.x > 0.0) return letter(p);
      float d = 1e4;
      for (int i = from; i < to; i++) { float q = part(p, i); if (q < 1.0) top = i; d = i == from ? q : glass.x < 1.5 ? min(max(d, -q), q) : melt(d, q, glass.x); }   // no melting: a later body lies on the earlier ones
      return d;
    }
    // Sheets of paper lying on each other: bands of tone with a soft shadow at each edge. Or a picture that fills the frame.
    vec3 ground(vec3 pal[5], vec4 z, vec4 photo, sampler2D image, vec2 p) {
      if (rest.w > 0.5 && photo.x < 0.5) return pal[0];
      p = z.xy + (p - z.xy) / z.z;
      if (photo.x > 0.5) {
        vec2 full = stage.zw * unit, uv = (p - stage.xy) / full; float frame = full.x / full.y;
        uv *= photo.y > frame ? vec2(frame / photo.y, 1.0) : vec2(1.0, photo.y / frame);
        vec3 seen = textureLod(image, uv + 0.5, 0.0).rgb; return photo.z < 0.0 ? mix(seen, vec3(1.0), -photo.z) : seen * (1.0 - photo.z);   // below 0: a white veil
      }
      float lean = 0.34 + 0.30 * sin(z.w * 2.4), h = p.y * 0.84 + (p.x - 540.0) * lean + 120.0 * sin(p.x / 290.0 + time * 0.5 + z.w) + 66.0 * sin((p.x + p.y) / 205.0 - time * 0.38 + z.w);
      float v = h / 235.0 + 16.0, i = floor(v), f = v - i, px = 1.2 * unit / 235.0;
      vec3 c = mix(pal[int(mod(i + 3.0, 4.0))], pal[int(mod(i, 4.0))], smoothstep(-px, px, f));
      float shade = 0.20 * exp(-f * 30.0) + 0.20 * exp(-f * 6.5);                       // contact, then a soft fall-off
      return mix(c, c * c * 0.75, shade * 1.5) + 0.13 * exp((f - 1.0) * 70.0) + 0.045 * exp((f - 1.0) * 9.0);   // the lit edge of the sheet above
    }
    vec2 open_;                              // how far the glass has bent this point: an opening and a liquid are not seen bent
    float within;                            // 1 inside the vessel that a liquid fills
    vec2 readAt;                             // the point of the words that was drawn last
    float inside, paper; vec3 faceNow;              // 1 while the inside of a thing is drawn: in a plain film the type on it has its own colour
    vec2 slip;                               // glass bends the ground far more than the words: how far the words lie from the bent point
    float word(vec2 p) {
      vec2 uv = (p - box.xy) / box.zw + 0.5;
      if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
      vec2 v = textureLod(text, uv, ink.x).rg; return max(v.r, v.g) * ink.y;
    }
    // The words on a ground. Green ink without red is drawn in the colour of the light (accent).
    vec3 written(vec3 c, vec3 type, vec2 p, float soft, float keep) {
      readAt = p + slip; vec2 uv = (readAt - box.xy) / box.zw + 0.5;
      if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return c;
      vec3 v = textureLod(text, uv, ink.x + soft).rgb * ink.y * keep;
      float both = min(v.g, v.b), most = max(v.g, v.b);   // blue ink: the second colour, cyan: the third
      vec3 hue = v.b < 0.004 ? tint : (tint * (v.g - both) + tint2 * (v.b - both) + tint3 * both) / max(most, 0.001);
      return mix(mix(c, hue, max(most - v.r, 0.0)), rest.w > 0.5 ? mix(mix(type, faceNow, inside), faceLit, clamp((v.r - v.b) / max(v.r, 0.01), 0.0, 1.0)) : mix(type, faceNow, inside * paper), v.r);
    }
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float rough(float x) { float i = floor(x), f = x - i; return mix(hash(vec2(i, 3.0)), hash(vec2(i + 1.0, 3.0)), f * f * (3.0 - 2.0 * f)) * 2.0 - 1.0; }
    // Broken glass: sectors round the blow, crossed by straight chords. x, y: which piece; z: distance to its border.
    vec3 piece(vec2 v) {
      float r = length(v), w = atan(v.y, v.x) / 6.2831853 + 0.5; w += 0.021 * sin(w * 18.849556 + 1.0) + 0.013 * sin(w * 31.415927 + 2.0);
      float x = w * 11.0, near = fract(x) - 0.5, flat_ = r * cos(near * 0.5712);
      float k = flat_ < 120.0 ? 0.0 : flat_ < 300.0 ? 1.0 : flat_ < 600.0 ? 2.0 : 3.0;
      x += 0.5 * mod(k, 2.0); near = fract(x) - 0.5; flat_ = r * cos(near * 0.5712);
      return vec3(k, mod(floor(x), 11.0), min((0.5 - abs(near)) * 0.5712 * r, min(abs(flat_ - 120.0), min(abs(flat_ - 300.0), abs(flat_ - 600.0)))));
    }
    float swash(float x) { return 13.0 * sin(x / 74.0 + time * 5.0) + 8.0 * sin(x / 41.0 - time * 7.0); }
    // What a finger or a tool does to the whole picture. Returns a finished colour, or w = 0 and a moved p.
    vec4 effect(vec2 p, inout vec2 q, inout float m, inout float dark) {
      vec2 full = 0.5 * stage.zw * unit;
      #if FX == 1
      {           // zip: fa = middle, how far it is open (y), how wide it stands
        float h = fa.y - p.y, open = h > 0.0 ? fa.z * (1.0 - exp(-h / 330.0)) * (1.0 + 0.0004 * h) : 0.0, side = p.x < fa.x ? -1.0 : 1.0, e = abs(p.x - fa.x) - open;
        q.x -= side * open * exp(-max(e, 0.0) / 210.0);
        m = max(m, smoothstep(1.2, -1.2, e)); dark = 1.0 - 0.55 * exp(e / 40.0) * step(e, 0.0);
        float tooth = smoothstep(0.42, 0.5, abs(fract(p.y / 26.0 + (side > 0.0 ? 0.5 : 0.0)) - 0.5) * 2.0), hem = h > 0.0 ? step(-13.0, e) * step(e, 9.0) : step(e, 13.0);
        float metal = hem * tooth;
        vec3 c = mix(ground(pal0, zoom0, photo0, image0, q), vec3(0.0), 0.34 * exp(-max(e, 0.0) / 30.0) * step(0.0, e) * step(e, 200.0));
        if (metal > 0.0) return vec4(mix(vec3(0.62, 0.64, 0.70), vec3(1.0), smoothstep(0.1, 0.9, fract(p.y / 13.0))), 1.0);
        if (e > 0.0 && e < 200.0) return vec4(written(c, pal0[4], q, 0.0, 1.0) + 0.16 * exp(-pow((e - 34.0) / 3.0, 2.0)), 1.0);
      }
      #elif FX == 2
      {    // peel: fa = place of the fold along its direction, that direction, radius of the roll
        vec2 u = vec2(cos(fa.y), sin(fa.y)); float s = dot(p - stage.xy, u), x = s - fa.x, R = fa.z;
        if (x > R) { m = 1.0; dark = 1.0 - 0.5 * exp(-(x - R) / 70.0); return vec4(0.0); }
        float th = x > 0.0 ? asin(x / R) : 0.0, back = x > 0.0 ? R * (3.14159265 - th) : 3.14159265 * R - x; vec2 b = p + u * (fa.x + back - s);
        vec2 over = abs(b - stage.xy) - full;
        if (max(over.x, over.y) < 0.0) {     // the back of the sheet: pale, lit along the roll, the print shining through
          vec3 c = mix(written(ground(pal0, zoom0, photo0, image0, b), pal0[4], b, 1.0, 0.8), rest.w > 0.5 ? tint : vec3(0.97), rest.w > 0.5 ? 0.94 : 0.80);
          float bow = x > 0.0 ? cos(th) : 1.0; return vec4(c * (0.62 + 0.38 * bow) + 0.10 * exp(-pow((x + 30.0) / 46.0, 2.0)), 1.0);
        }
        if (x > 0.0) q = p + u * (fa.x + R * th - s);
        dark = x > 0.0 ? 1.0 - 0.5 * (1.0 - cos(th)) : 1.0 - 0.42 * exp(-max(max(over.x, over.y), 0.0) / 60.0) * smoothstep(-700.0, 0.0, x);
        m = 0.0; return vec4(written(ground(pal0, zoom0, photo0, image0, q), pal0[4], q, 0.0, 1.0) * dark, 1.0);
      }
      #elif FX == 3
      {    // shatter: fa = the blow, reach of the cracks, time since it gave way (below 0: still holding)
        vec2 v = p - fa.xy;
        if (fa.w < 0.0) {
          vec3 k = piece(v); float in_ = smoothstep(fa.z, fa.z - 160.0, length(v)); if (in_ <= 0.0) return vec4(0.0);
          float tilt = hash(k.xy + 5.0) - 0.5; q = p + in_ * 11.0 * vec2(tilt, hash(k.xy + 9.0) - 0.5);
          vec3 c = written(ground(pal0, zoom0, photo0, image0, q), pal0[4], q, 0.0, 1.0) * (1.0 + 0.22 * tilt * in_);
          return vec4(c + in_ * (0.75 * exp(-k.z * k.z / 3.5) - 0.16 * exp(-pow((k.z - 5.0) / 3.0, 2.0))) + in_ * 0.35 * exp(-dot(v, v) / 700.0), 1.0);
        }
        float shade = 0.0;
        for (int k = 0; k < 4; k++) for (int j = 0; j < 11; j++) {
          vec2 id = vec2(k, j); float w = (float(j) + 0.5 - 0.5 * mod(float(k), 2.0)) / 11.0 * 6.2831853 - 3.14159265, r = k == 0 ? 80.0 : k == 1 ? 210.0 : k == 2 ? 450.0 : 850.0;
          float go = max(fa.w - 0.035 * float(k), 0.0), h1 = hash(id + 1.0), h2 = hash(id + 7.0), big = 1.0 + go * (k == 3 ? 0.35 : 0.5 + 1.2 * h1);
          vec2 out_ = vec2(cos(w), sin(w)), mid = fa.xy + out_ * r, now = mid + out_ * go * (k == 3 ? 900.0 : 380.0 + 700.0 * h2) + vec2(0.0, 3300.0 * go * go);
          vec2 b = mid + turned((p - now) / big, go * (h1 - 0.5) * 7.0); vec3 at_ = piece(b - fa.xy);
          vec2 edge = abs(b - stage.xy) - full; if (at_.x == id.x && at_.y == id.y && max(edge.x, edge.y) < 0.0) { vec3 c = written(ground(pal0, zoom0, photo0, image0, b), pal0[4], b, 0.0, 1.0) * (1.0 + (h2 - 0.6) * (rest.w > 0.5 ? 0.6 : 1.0) * min(go * 5.0, 0.6)); return vec4(c + 0.7 * exp(-at_.z * at_.z / 7.0), 1.0); }
        }
        m = 1.0;
      }
      #elif FX == 4
      {    // frost: fa = how far along the finger is (0 to 1), half the width of its trace, how thick the frost is
        float d = 1e4, from = 0.0, end = fa.x * float(polys - 1);
        for (int i = 0; i < polys - 1; i++) { float u = clamp(end - float(i), 0.0, 1.0); if (u <= 0.0) break; vec2 e = (poly[i + 1] - poly[i]) * u, w = p - poly[i]; d = min(d, length(w - e * clamp(dot(w, e) / max(dot(e, e), 1.0), 0.0, 1.0))); }
        d += 7.0 * rough(p.x / 31.0) + 5.0 * rough(p.y / 23.0 + 40.0);
        float ice = fa.z * smoothstep(fa.y - 7.0, fa.y + 7.0, d); if (ice <= 0.0) return vec4(0.0);
        vec3 c = vec3(0.0); float turn_ = 6.2831853 * hash(floor(p * 1.5));
        for (int i = 0; i < 7; i++) { float w = turn_ + float(i) * 2.399; vec2 b = p + vec2(cos(w), sin(w)) * 15.0 * sqrt(float(i) + 0.5) * 1.5; c += written(ground(pal0, zoom0, photo0, image0, b), pal0[4], b, 3.6, 0.62); }
        c = mix(c / 7.0, vec3(0.93, 0.96, 1.0), 0.42) + 0.05 * (hash(floor(p / 2.0)) - 0.5);
        vec3 clear = written(ground(pal0, zoom0, photo0, image0, p), pal0[4], p, 0.0, 1.0);
        return vec4(mix(clear, c, ice) + 0.34 * fa.z * exp(-pow((d - fa.y - 5.0) / 6.0, 2.0)) * step(0.001, fa.x), 1.0);
      }
      #elif FX == 7
      {    // a card turned over: fa = angle, size
        float co = cos(fa.x), si = sin(fa.x), F = 2300.0; vec2 v = (p - stage.xy) / fa.y; float X = v.x * F / (co * F - v.x * si), k = 1.0 + X * si / F; vec2 b = vec2(X, v.y * k);
        bool behind = co < 0.0; float e = k > 0.0 ? body(b, vec4(0.0, 0.0, full), 90.0 * smoothstep(1.0, 0.95, fa.y)) : 1e4;
        vec3 base = ground(pal1, zoom1, photo1, image1, p) * (rest.w > 0.5 ? 1.0 : 0.30); base *= 1.0 - (rest.w > 0.5 ? 0.3 : 0.5) * exp(-max(e, 0.0) / 60.0);
        vec2 b2 = stage.xy + vec2(behind ? -b.x : b.x, b.y);
        vec3 c = behind ? written(ground(pal1, zoom1, photo1, image1, b2), pal1[4], b2, 0.0, 1.0) : written(ground(pal0, zoom0, photo0, image0, b2), pal0[4], b2, 0.0, 1.0);
        float face = abs(co); c = c * mix(rest.w > 0.5 ? 0.84 : 0.55, 1.0, face) + 0.30 * exp(-pow((v.x + v.y * 0.35 - 1500.0 * (co - 0.1)) / 170.0, 2.0)) * si * si;   // a streak of light runs over it as it turns
        return vec4(mix(c + 0.45 * exp(-e * e / 9.0) * smoothstep(1.0, 0.97, fa.y), base, smoothstep(-1.2, 1.2, e)), 1.0);
      }
      #endif
      return vec4(0.0);
    }
    vec3 world(vec2 p, float next) {
      vec2 h = p + open_; readAt = vec2(-9e4);
      vec2 r = p - wave.xy; float l = length(r) + 1e-3, w = (l - wave.z) / 95.0;
      p -= r / l * wave.w * w * exp(-w * w);
      float m = max(smoothstep(1.5, -1.5, length(p - lens.xy) - next), smoothstep(1.5, -1.5, length(h - hole3.xy) - hole3.z)), dark = 1.0;
      if (flood4.y > 0.5) {
        float f = smoothstep(-1.5, 1.5, h.y - flood4.x - swash(h.x)) * within;
        if (flood4.y > 2.5) f = 0.0;
        if (flood4.y > 1.5) f = max(f, smoothstep(-1.5, 1.5, h.y - flood4.z - 2.2 * swash(h.x)));
        m = max(m, f);
      }
      if (split.y > 0.5) m = max(m, smoothstep(1.2, -1.2, p.x - split.x));
      vec2 q = p;
      float lift = 1e4, fibre = 0.0;
      if (card.w > 0.0) {
        float co = cos(card.z), si = sin(card.z); vec2 half_ = 0.5 * stage.zw * unit;
        q = p - stage.xy - card.xy; q = stage.xy + mat2(co, -si, si, co) * q / card.w;
        lift = body(q, vec4(stage.xy, half_), 90.0 * smoothstep(1.0, 0.95, card.w));
        if (card.w < 0.9999 || card.x != 0.0) m = max(m, smoothstep(-0.8, 0.8, lift)); else lift = 1e4;
      }
      if (blade.y > 0.0) {
        vec2 along = normalize(vec2(1.0, blade.x)), n = vec2(-along.y, along.x);
        float done = smoothstep(0.0, 260.0, blade.w - p.x), k = dot(p - vec2(540.0, 800.0), n) + jag * (0.62 * rough(p.x / 47.0) + 0.38 * rough(p.x / 13.0)), g = blade.y * done, side = k < 0.0 ? -1.0 : 1.0;
        m = max(m, smoothstep(1.2, -1.2, abs(k) - g) * smoothstep(0.5, 3.0, g)); dark = 1.0 - 0.45 * exp(-(k + g) / 26.0) * step(-g, k) * step(0.5, g);
        q -= side * (n * g + along * blade.z * done);
        if (jag > 0.0 && k < 0.0 && g > 0.5) fibre = smoothstep(-15.0 - 9.0 * rough(p.x / 19.0 + 60.0), -12.0 - 9.0 * rough(p.x / 19.0 + 60.0), k + g) * step(k + g, 0.0);   // torn paper shows its white core
      }
      if (spin.z != 0.0) { float co = cos(spin.z), si = sin(spin.z); q = spin.xy + mat2(co, -si, si, co) * (q - spin.xy); }
      vec4 whole = effect(p, q, m, dark);
      if (whole.w > 0.5 && m < 1.0) {
        if (hole3.z <= 0.0) return whole.rgb;
        return mix(whole.rgb, ground(pal1, zoom1, photo1, image1, p), max(smoothstep(1.5, -1.5, length(h - hole3.xy) - hole3.z), 0.0)) + 0.4 * exp(-pow((length(h - hole3.xy) - hole3.z) / 3.0, 2.0));
      }
      vec3 c = vec3(0.0);
      if (m < 1.0) {
        float keep = 1.0;
        #if FX == 6
        if (q.y > fa.x) { vec2 g = fract(q / 15.0) - 0.5; keep = 0.45 + 0.50 * smoothstep(0.32, 0.22, length(g)); keep *= step(length(g), 0.40); }   // not yet read by the scanner: only dots
        #endif
        c += (1.0 - m) * mix(written(ground(pal0, zoom0, photo0, image0, q), pal0[4], q, 0.0, keep), vec3(0.98), fibre);
      }
      if (lift > 0.0 && lift < 9e3) dark *= 1.0 - 0.42 * exp(-lift / 46.0);
      if (m > 0.0) c += m * dark * (mute > 0.5 ? ground(pal1, zoom1, photo1, image1, p) : written(ground(pal1, zoom1, photo1, image1, p), pal1[4], p, 0.0, 1.0));
      if (hole3.z > 0.0) {   // the edge of the opening: a lit rim, and the picture above throws a shadow into it
        float e = length(h - hole3.xy) - hole3.z;
        if (e < 0.0) c = mix(c, c * c * 0.7, 0.55 * exp(e / 30.0));
        c += 0.40 * exp(-e * e / 9.0);
        if (rest.w > 0.5) c = mix(c, tint, smoothstep(1.5, -1.5, e) * smoothstep(-1.5, 1.5, e + min(hole3.z * 0.6, 150.0)));   // white opens on white: a ring of colour carries the change
      }
      if (flood4.y > 0.5 && flood4.y < 2.5) { float e = h.y - flood4.x - swash(h.x); c += 0.45 * exp(-e * e / 10.0) * within; }
      if (rest.w > 0.5 && flood4.y > 1.5) { float e = h.y - flood4.z - 2.2 * swash(h.x); c = mix(c, tint, smoothstep(-1.5, 1.5, e) * smoothstep(620.0, 617.0, e)); }   // and it runs over the frame as a band
      if (lift < 9e3) c += 0.35 * exp(-lift * lift / 8.0);
      #if FX == 5
      { float l5 = length(p - fa.xy) - fa.z; c *= mix(1.0, 0.055 + 0.945 * smoothstep(46.0, -46.0, l5) * (1.0 + 0.22 * exp(-pow((l5 + 40.0) / 44.0, 2.0))), fa.w); }   // a lamp in the dark
      #elif FX == 6
      if (fa.w > 0.0) { float y = p.y - fa.x, in_ = smoothstep(fa.z, fa.z - 90.0, abs(p.x - 540.0)); c = mix(c, tint, fa.w * in_ * (0.42 * exp(y / 70.0) * step(y, 0.0) + 0.9 * exp(-y * y / 30.0))) + fa.w * in_ * 0.6 * exp(-y * y / 6.0); }
      #endif
      return c;
    }
    // The rim of a thick piece of glass turns the picture over; the middle leaves it almost alone.
    vec2 bend(vec2 p, vec2 c, vec2 n, float d, float band, float mag, float colour) {
      float s = 1.0 - clamp(-d / band, 0.0, 1.0);
      return c + (p - c) / mag - n * pow(s, 2.6) * band * 1.55 * colour;
    }
    vec2 calm(vec2 p, vec2 c, vec2 n, float d, float band, float mag) { return bend(p, c, n, d, band, mag, 0.09 / mag); }   // the same for words: they lean at the rim, they never fold
    float light(vec2 n, float d) {
      float side = dot(n, normalize(vec2(-0.55, -0.83))), up = max(side, 0.0), down = max(-side, 0.0);
      float line = exp(-pow(d + 2.4, 2.0) / 5.0) * (0.16 + 0.95 * pow(up, 1.5) + 0.62 * pow(down, 3.0));   // the bright edge
      float bevel = 0.30 * exp(d / 15.0) * up * up + 0.20 * exp(d / 26.0) * pow(down, 3.0);               // light caught inside it
      return line + bevel - 0.11 * exp(-pow(d + 9.0, 2.0) / 30.0) * (1.0 - side * side);                  // the thickness of the wall
    }
    // The colours of the film poured into the sign, in layers that keep drifting up; or the logo's own colours.
    float poured(vec2 p, float soft) { return smoothstep(-soft, soft, p.y - sign_.z - swash(p.x)); }
    vec3 liquidAt(vec2 p) {
      if (own > 0.5) return textureLod(logo, (p - SIGN.xy) / SIGN.zw + 0.5, 0.0).rgb;
      float v = (p.y + 34.0 * sin(p.x / 170.0 + time * 0.9) + 16.0 * sin(p.x / 77.0 - time * 0.7)) / 128.0 + time * 0.22, i = floor(v), f = v - i;
      vec3 c = mix(liquid[int(mod(i + 4.0, 5.0))], liquid[int(mod(i, 5.0))], smoothstep(-0.01, 0.01, f));
      return c * (1.0 - 0.16 * exp(-f * 8.0)) + 0.06 * f * f;
    }
    vec3 lower(vec2 p, float next) {
      vec2 outer = slip, n = vec2(1e-5); float d = 1e4, under = 1e4; int over = -1; within = 0.0;
      if (count > 0 || sign_.x > 0.0) for (int k = flood4.y > 0.5 ? -1 : 0; k < 6; k++) {   // one place that asks for the shapes: every further one makes the program start later
        vec2 o = k == -1 ? open_ : k == 0 ? vec2(0.0) : k == 1 ? vec2(0.0, -26.0) : k == 2 ? vec2(1.5, 0.0) : k == 3 ? vec2(-1.5, 0.0) : k == 4 ? vec2(0.0, 1.5) : vec2(0.0, -1.5);
        bool one = k > 1 && over >= 0; top = -1; float v = bodies(p + o, one ? over : 0, one ? over + 1 : count);   // a body that lies on others keeps its own shape
        if (k == -1) within = step(v, 0.0); else if (k == 0) { d = v; if (glass.x < 1.5) over = top; } else if (k == 1) { under = v; if (d > 220.0 && under > 220.0) break; } else n += o * v;
      }
      vec3 c = world(p, next);
      float shown = glass.y * smoothstep(-1.5, 1.5, length(p - lens.xy) - next) * mix(1.0, smoothstep(-1.5, 1.5, length(p - hole3.xy) - hole3.z), eat);   // a control does not follow into the next world
      if (shown <= 0.0 || (d > 220.0 && under > 220.0)) return c;
      bool sign = sign_.x > 0.0;
      n = normalize(n);
      float near_ = smoothstep(220.0, 110.0, d);   // both fade out before they are cut off
      float fall = near_ * 0.55 * exp(-max(under, 0.0) / 40.0) + 0.35 * exp(-max(d, 0.0) / 9.0); if (rest.w > 0.5) fall *= 0.7; if (sign) { letter(p); fall *= begun; }
      float print = word(readAt); vec2 out_ = open_;
      c = mix(c, c * c * 0.55, shown * fall * smoothstep(-1.0, 1.0, d) * (1.0 - 0.75 * print));
      if (sign && sign_.w > 0.0) {
        vec3 g = own > 0.5 ? liquidAt(p - n * max(d + 6.0, 0.0)) : (liquidAt(p) + liquidAt(p + vec2(0.0, 45.0)) + liquidAt(p - vec2(0.0, 45.0))) / 3.0;
        c += sign_.w * poured(p, 34.0) * g * 0.27 * exp(-max(d, 0.0) / 42.0);
      }
      // Each body bends the picture round its own middle with its own rim; where two melt, so do these. Thin glass has a thin rim: it must not reach the words.
      vec2 mid = vec2(0.0); float band = 0.0, tall = 0.0, sum = 0.0, warm = 0.0, lit = glass.w, halo = 0.0, milk = 0.0, under_ = 0.0, own_ = d, soft = max(glass.x * 0.28, 5.0);
      if (!sign) for (int i = 0; i < count; i++) {
        float q = part(p, i), w = exp(-clamp((q - d) / soft, 0.0, 40.0));
        if (glass.x < 1.5) { float on = smoothstep(1.0, -1.0, q); if (q < 1.0 || i == 0) { mid = vec2(0.0); band = tall = sum = under_ = 0.0; w = 1.0; own_ = q; } else { w = 0.0; under_ = max(under_, exp(-q / 11.0)); } lit = mix(lit, max(glass.w, al[i]), on); milk = mix(milk, max(-al[i], 0.0), on); }
        mid += w * a[i].xy; band += w * rimOf(i); warm += w * max(al[i], 0.0); tall += w * (ak[i].x > 0.5 ? a[i].z : a[i].w); sum += w;
        if (al[i] > 0.0) { if (glass.x >= 1.5) lit = max(lit, al[i] * smoothstep(1.0, -1.0, q)); halo = max(halo, al[i] * exp(-max(q, 0.0) / 60.0)); }
      }
      if (sign) { mid = a[0].xy; band = 30.0; tall = 1.0; } else { mid /= sum; band /= sum; tall /= sum; if (glass.x >= 1.5) lit = max(lit, warm / sum); }   // the neck between two lit bodies is lit too
      if (d > -1.0 && halo > 0.0) {   // a lit body lights the paper round it: light is added on a dark ground, a pale one takes its colour; the words stay clean
        vec3 near = mix(c, tint * 1.08, 0.22 * near_ * min(halo, 2.0) * shown * (1.0 - print)); c = mix(max(near, c), near, smoothstep(0.5, 0.85, dot(c, vec3(0.3, 0.6, 0.1))));
      }
      if (d > 1.0) return c;
      if (over < 0) own_ = d;
      float mask = d; d = own_;
      if (rest.w > 0.5 && flood4.y > 0.5 && flood4.y < 2.5) lit = max(lit, 1.9 * smoothstep(-1.5, 1.5, p.y - flood4.x - swash(p.x)));   // in a plain film the liquid is the colour itself
      vec2 pg = calm(p, mid, n, d, band, glass.z) + outer; vec3 g; inside = 1.0; faceNow = sign ? pal0[4] : mix(face, faceLit, smoothstep(0.35, 0.6, lit)); paper = step(0.6, milk) * step(0.4, dot(pal0[4], vec3(0.3, 0.6, 0.1))); if (milk > 0.6) faceNow = rest.w > 0.5 ? rest.rgb : vec3(0.08, 0.086, 0.12);   // pale type on white paper turns dark
      for (int i = 0; i < 3; i++) { vec2 b = bend(p, mid, n, d, band, glass.z, 0.93 + 0.07 * float(i)); slip = pg - b; open_ = out_ + p - b; g[i] = world(b, next)[i]; }
      slip = outer; open_ = out_; inside = 0.0; print = word(readAt);
      float high = clamp((p.y - mid.y) / tall, -1.0, 1.0);
      vec3 lamp = tint * (1.04 - 0.22 * high) * (0.90 + 0.18 * dot(g, vec3(0.3, 0.6, 0.1))) + 0.10 * pow(max(-high, 0.0), 2.0);   // light from inside: brighter at the top, the world still shines through
      if (rest.w > 0.5) g = mix(g, rest.rgb * (1.10 - 0.34 * high) + 0.05 * pow(max(-high, 0.0), 2.0), 1.0 - print);
      g = mix(mix(g, vec3(1.0), rest.w > 0.5 ? 0.0 : 0.07), lamp, min(0.85 * lit, 0.95) * (1.0 - print));
      if (milk > 0.0) g = mix(g, vec3(0.99 - 0.09 * max(high, 0.0)), milk * (1.0 - print * step(0.8, milk)));   // solid white: a knob
      if (sign) { float full = poured(p, 1.5); g = mix(rest.w > 0.5 ? g : g + 0.05, liquidAt(p), full); g += vec3(0.9) * full * exp(-pow((p.y - sign_.z - swash(p.x)) / 7.0, 2.0)); }
      if (!sign) g += 0.055 * pow(max(-high, 0.0), 2.0) * (1.0 - g);   // sheen of the upper half
      g *= 1.0 - 0.34 * under_;
      return mix(c, g + light(n, d), shown * smoothstep(1.0, -1.0, mask));
    }
    void main() {
      vec2 p = stage.xy + (vec2(gl_FragCoord.x, stage.w - gl_FragCoord.y) - 0.5 * stage.zw) * unit;
      vec3 c = vec3(0.0);
      float d = lensOpt.y > 0.0 ? body(p, lens, lensOpt.x) : 1e4;
      vec2 e = vec2(1.5, 0.0), n = d < 1.0 ? normalize(vec2(body(p + e.xy, lens, lensOpt.x) - body(p - e.xy, lens, lensOpt.x), body(p + e.yx, lens, lensOpt.x) - body(p - e.yx, lens, lensOpt.x)) + 1e-5) : vec2(0.0, 1.0);
      float milk = max(-lensLit, 0.0), band = min(min(lens.z, lens.w) * (lensOpt.x < 0.45 * lens.w ? 0.17 : 0.46), 120.0); vec3 g = vec3(0.0);
      for (int i = 0; i < 4; i++) {          // first the picture itself, then what the lens shows of it, one colour at a time (a loop keeps the program small)
        if (i == 0 ? d <= -1.0 && lensOpt.y > 0.999 && hole3.z <= 0.0 : d >= 1.0) continue;
        vec2 b = i == 0 || milk > 0.0 ? p : bend(p, lens.xy, n, d, band, lensOpt.z, (0.84 + 0.08 * float(i)) * (count > 0 ? 0.5 : 1.0)); slip = i == 0 || milk > 0.0 ? vec2(0.0) : calm(p, lens.xy, n, d, band, lensOpt.z) - b; open_ = p - b;
        vec3 seen = lower(b, i == 0 ? -10.0 : lensOpt.w);
        if (i == 0) c = seen; else g[i - 1] = seen[i - 1];
      }
      if (lensOpt.y > 0.0) c *= 1.0 - 0.34 * lensOpt.y * exp(-max(body(p - vec2(0.0, 22.0), lens, lensOpt.x), 0.0) / 30.0) * smoothstep(-1.0, 1.0, d) * mix(1.0, smoothstep(-1.5, 1.5, length(p - hole3.xy) - hole3.z), eat);
      if (d < 1.0) {
        if (rest.w > 0.5 && milk <= 0.0) g = mix(g, rest.rgb, 0.55 * exp(-d * d / 14.0));   // a clear lens on a plain ground needs a dark rim
        g = mix(mix(g, vec3(1.0), 0.05), tint, 0.5 * clamp(lensLit, 0.0, 1.9) * (1.0 - word(readAt)));
        if (milk > 0.0) { float low = clamp((p.y - lens.y) / lens.w, 0.0, 1.0); g = mix(g, vec3(0.99 - 0.09 * low), milk * (1.0 - word(readAt) * step(0.8, milk))); if (rest.w > 0.5 && milk < 0.8) g = mix(g, rest.rgb, 0.42); }   // white: a knob (0.95) or a fingertip (0.5)
        c = mix(c, g + light(n, d) * (milk > 0.0 ? 0.6 : 1.1), lensOpt.y * smoothstep(1.0, -1.0, d) * mix(1.0, smoothstep(-1.5, 1.5, length(p - hole3.xy) - hole3.z), eat));
      }
      frag = vec4(mix(c, vec3(1.0), flash) * weight, 1.0);
    }`;
  // Average of the sub-frames, with a fixed dither against banding.
  const OUT = `#version 300 es
    precision highp float; out vec4 frag; uniform sampler2D sum; uniform float plain; uniform vec3 size;   // size: drawn width, height, number of the frame
    float grain(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    void main() { vec3 c = texelFetch(sum, ivec2(gl_FragCoord.xy), 0).rgb;
      // One lamp over the whole film, from the upper left, and a little grain.
      vec2 v = gl_FragCoord.xy / size.xy - 0.5; float lamp = dot(v, normalize(vec2(-0.55, 0.83)));
      if (plain < 0.5) c *= 1.0 + 0.13 * lamp - 0.20 * dot(v, v);
      float g = grain(floor(gl_FragCoord.xy * 1080.0 / min(size.x, size.y) / 1.5) + 17.0 * mod(size.z, 97.0)) - 0.5; c += (1.0 - plain) * g * 0.022 * (0.4 + c * (1.0 - c) * 2.4);
      float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); frag = vec4(c + (n - 0.5) / 255.0, 1.0); }`;
  const build = source => {
    const program = gl.createProgram();
    for (const [kind, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, source]]) {
      const shader = gl.createShader(kind); gl.shaderSource(shader, code); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program); return program;
  };
  const films = {}, out = build(OUT); let film, places;
  const use = effect => { films[effect] ??= { program: build(FRAG(effect)), places: {} }; ({ program: film, places } = films[effect]); gl.useProgram(film); };
  const at = name => places[name] ??= gl.getUniformLocation(film, name);
  const set = (name, v) => { if (typeof v === 'number') gl.uniform1f(at(name), v); else gl[`uniform${v.length}fv`](at(name), v); };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const texture = (unit, filter, wrap) => {
    const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x);
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, filter);
    for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, wrap);
    return x;
  };
  const words = texture(0, gl.LINEAR, gl.CLAMP_TO_EDGE), sign = texture(1, gl.LINEAR, gl.CLAMP_TO_EDGE), logo = texture(4, gl.LINEAR, gl.CLAMP_TO_EDGE);
  const empty = texture(2, gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const sum = texture(5, gl.NEAREST, gl.CLAMP_TO_EDGE), target = gl.createFramebuffer();
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum, 0);

  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Picture not loaded: ${src}`)); i.src = src; });
  const photos = {};
  // A world can be a film: window.GESTURE_CLIPS has its frames. It starts to play when the world is first seen.
  const clips = window.GESTURE_CLIPS || {}, seen = {};
  for (const b of boards) { if (clips[b.world]) (seen[b.world] ??= []).push(Math.max(0, b.start - 0.5)); if (clips[b.then]) (seen[b.then] ??= []).push(b.start + Math.min(...Object.values(b.hit)) - 0.1); }
  const playing = {};
  async function prepare(t) {
    const b = boards.findLast(x => t + 1e-6 >= x.start) || boards[0];
    for (const name of new Set([b.world, b.then, b.next])) {
      if (!clips[name]) continue;
      const from = seen[name].findLast(x => t + 1e-6 >= x) ?? seen[name][0];
      // At 96 bpm a five-beat board ends on frame 187.5 at 60 fps.
      // Subtracting seconds can turn 117.5 into 117.49999999999999.
      const tick = (t - from) * FPS;
      const i = clamp(Math.round(tick + Number.EPSILON * (t + from) * FPS), 0, clips[name].length - 1);
      if (playing[name] === i) continue;
      const img = await load(clips[name][i]); playing[name] = i;
      if (!photos[name]) photos[name] = { id: texture(2, gl.LINEAR, gl.CLAMP_TO_EDGE), spec: [1, img.naturalWidth / img.naturalHeight, FILM.worlds[name].shade, 0] };
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, photos[name].id); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    }
  }
  const show = async t => { await prepare(t); frame(t); };
  async function loadPhotos() {
    for (const [name, w] of Object.entries(FILM.worlds)) if (w.image) {
      const img = await load(w.image), id = texture(2, gl.LINEAR, gl.MIRRORED_REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      photos[name] = { id, spec: [1, img.naturalWidth / img.naturalHeight, w.shade, 0] };
    }
  }
  // The sign as a distance field: how far each point is from the outline, and which letter it belongs to.
  async function buildSign() {
    const b = FILM.boards.find(x => x.act === 'sign'); if (!b) return;
    const SW = 1080, SH = 800, c = document.createElement('canvas'); c.width = SW; c.height = SH;
    const x = c.getContext('2d', { willReadFrequently: true }), order = new Float32Array(SW * SH);
    if (b.logo) {
      const img = await load(b.logo), k = Math.min(850 / img.naturalWidth, 520 / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
      x.drawImage(img, (SW - w) / 2, (SH - h) / 2, w, h);
      for (let i = 0; i < order.length; i++) order[i] = Math.max(0, ((i % SW) - (SW - w) / 2) / w * 7);
    } else {
      x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
      const rows = b.word.split('\n'), size = rows.map(w => fit(w, 850, rows.length > 2 ? 230 : 330)); let n = 0, y = SH / 2 - size.reduce((s, v) => s + v * 0.95, 0) / 2, top = 0;
      rows.forEach((w, row) => {
        const px = size[row], left = SW / 2 - width(w, px) / 2, base = y + px * 0.82, bottom = row === rows.length - 1 ? SH : Math.round(base + px * 0.13); let from = 0;
        x.font = font(px); x.fillText(w, left, base);
        [...w].forEach((_, i) => {
          const to = i === w.length - 1 ? SW : Math.round(left + width(w.slice(0, i + 1), px));
          for (let j = top; j < bottom; j++) order.fill(n, j * SW + from, j * SW + to);
          from = to; n++;
        });
        y += px * 0.95; top = bottom;
      });
    }
    const pixels = x.getImageData(0, 0, SW, SH), INF = 1e9;
    if (![...Array(SW * SH).keys()].some(i => pixels.data[i * 4 + 3] > 127)) throw new Error('The sign is empty');
    const field = inside => {   // exact squared distances, columns then rows (Felzenszwalb and Huttenlocher)
      const g = new Float64Array(SW * SH); for (let i = 0; i < g.length; i++) g[i] = (pixels.data[i * 4 + 3] > 127) === inside ? 0 : INF;
      const line = (o, step, len) => {
        const f = new Float64Array(len), v = new Int32Array(len), z = new Float64Array(len + 1); let k = 0;
        for (let q = 0; q < len; q++) f[q] = g[o + q * step];
        z[0] = -Infinity; z[1] = Infinity;
        for (let q = 1; q < len; q++) {
          let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1);
          k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
        }
        k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; g[o + q * step] = (q - v[k]) ** 2 + f[v[k]]; }
      };
      for (let i = 0; i < SW; i++) line(i, SW, SH); for (let j = 0; j < SH; j++) line(j * SW, 1, SW);
      return g;
    };
    const o2 = field(true), i2 = field(false), raw = new Float32Array(SW * SH).map((_, i) => Math.sqrt(o2[i]) - Math.sqrt(i2[i])), data = new Float32Array(SW * SH * 4);
    let soft = order;   // away from the letters the order runs over smoothly, so that no shadow is cut off where the next letter begins
    for (let turn = 0; turn < 4; turn++) {
      const next = new Float32Array(SW * SH), [step, len, across, rows] = turn % 2 ? [SW, SH, 1, SW] : [1, SW, SW, SH], R = 48;
      for (let l = 0; l < rows; l++) { const o = l * across, v = q => soft[o + clamp(q, 0, len - 1) * step]; let sum = 0; for (let q = -R; q <= R; q++) sum += v(q); for (let q = 0; q < len; q++) { next[o + q * step] = sum / (2 * R + 1); sum += v(q + R + 1) - v(q - R); } }
      soft = next;
    }
    for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {   // smoothed a little, or the bones of the letters would crease the glass
      let s = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) s += raw[clamp(j + dy, 0, SH - 1) * SW + clamp(i + dx, 0, SW - 1)];
      const o = (j * SW + i) * 4; data[o] = s / 25; data[o + 1] = mix(order[j * SW + i], soft[j * SW + i], clamp(s / 25 / 7)); data[o + 2] = soft[j * SW + i];
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sign); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SW, SH, 0, gl.RGBA, gl.FLOAT, data);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, logo); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }

  const useWorld = (i, name) => {
    const w = FILM.worlds[name], ph = photos[name];
    gl.uniform3fv(at(`pal${i}`), [...w.tones, w.type].flatMap(rgb)); set(`photo${i}`, ph ? ph.spec : [0, 1, 0, 0]);
    gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, ph ? ph.id : empty); gl.uniform1i(at(`image${i}`), 2 + i);
  };
  function pass(t, weight) {
    const s = scene(t), k = Math.min(Math.max(1, 2 * W / FW), 2400 / s.box[3]);   // a small draft does not need large type
    ink.width = Math.round(1080 * k); ink.height = Math.round(s.box[3] * k);
    pen.fillStyle = '#000'; pen.fillRect(0, 0, ink.width, ink.height); pen.setTransform(k, 0, 0, k, 0, 0); pen.fillStyle = '#fff'; s.draw();
    use(s.fx);
    useWorld(0, s.pal0); useWorld(1, s.pal1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sign); gl.uniform1i(at('letters'), 1);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, logo); gl.uniform1i(at('logo'), 4);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, words);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform3fv(at('liquid'), FILM.liquid.flatMap(rgb));
    set('time', t); set('weight', weight); set('unit', FW / W / K); set('stage', [...MID, W, H]); set('tint', rgb(PLAIN && s.tint === '#ffffff' ? s.accent : s.tint)); set('tint2', rgb(s.more[0])); set('tint3', rgb(s.more[1])); set('rest', PLAIN ? [...rgb(PLAIN.rest), 1] : [0, 0, 0, 0]); set('face', rgb(PLAIN ? PLAIN.face : '#ffffff')); set('faceLit', rgb(PLAIN ? PLAIN.lit[s.accent] ?? '#ffffff' : '#ffffff')); set('sign_', s.sign); set('own', FILM.own ? 1 : 0);
    set('hole3', [...s.hole, 0]); set('flood4', [...s.flood, 0, 0].slice(0, 4));
    if (PLAIN && s.tint === '#ffffff') s.glass[3] = Math.min(1.9, s.glass[3] * 4.6);   // where a colourful film turns the lamp white, a plain one turns the colour on
    for (const name of ['card', 'split', 'lensLit', 'zoom0', 'zoom1', 'wave', 'box', 'ink', 'glass', 'lens', 'lensOpt', 'spin', 'blade', 'mute']) set(name, s[name]);
    set('eat', s.eat); set('flash', s.flash); set('jag', s.jag); set('fa', s.fa);
    const line = s.poly.slice(0, 12); gl.uniform1i(at('polys'), line.length); if (line.length) gl.uniform2fv(at('poly'), line.flat());
    // A body: middle, half size, corner, wall if hollow, own light, shape (0 box, 1 shackle, 2 outline), turned by, right leg, left leg.
    const b = s.bodies.filter(v => v[2] > 0.5 && v[3] > 0.5); if (b.length > 14) throw new Error('More than 14 glass bodies');
    gl.uniform1i(at('count'), b.length);
    if (b.length) { gl.uniform4fv(at('a'), b.flatMap(v => v.slice(0, 4))); gl.uniform1fv(at('ar'), b.map(v => Math.min(v[4], v[2], v[3]))); gl.uniform1fv(at('ah'), b.map(v => v[5] || 0)); gl.uniform1fv(at('al'), b.map(v => v[6] || 0)); gl.uniform4fv(at('ak'), b.flatMap(v => [v[7] || 0, v[8] || 0, v[9] || 0, v[10] || 0])); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(t) {
    gl.viewport(0, 0, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    // Sub-frames stay on one board: a cut is a cut.
    const b = boards.findLast(x => t + 1e-6 >= x.start) || boards[0], n = BLUR * (b.act === 'turn' ? 3 : 1);   // the whole frame turns: fewer would show as steps
    for (let i = 0; i < n; i++) pass(clamp(t + (i / n - 0.5) * SHUTTER, b.start, b.start + b.D - 1e-4), 1 / n);
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(out); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sum); gl.uniform1i(gl.getUniformLocation(out, 'sum'), 5); gl.uniform1f(gl.getUniformLocation(out, 'plain'), PLAIN ? 1 : 0); gl.uniform3f(gl.getUniformLocation(out, 'size'), W, H, Math.round(t * FPS)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
  }

  let loaded = false;
  const FIRST = Number(query.get('first') || 0);
  const FROM = FIRST ? FIRST / FPS : Number(query.get('from') || 0);
  // Preview needs a poster. Both exporters seek their first frame explicitly.
  window.ready = document.fonts.load('700 100px "Display"', 'Aąłż').then(loadPhotos).then(buildSign).then(() => prepare(FROM)).then(() => { loaded = true; if (!query.has('export')) frame(FROM); });
  window.renderFrame = async t => {
    await window.ready;
    // Join export parts on the integer clock before dividing. A sheet can
    // ask for arbitrary seconds, so leave those seeks at their exact time.
    return show(FIRST ? (FIRST + Math.round(t * FPS)) / FPS : t + FROM);
  };
  window.GESTURE = { boards, duration: DUR, draw: t => { if (loaded) frame(t); } };
  window.FILM_INFO = { W: innerWidth, H: innerHeight, FPS, frames: Math.round(DUR * FPS) };
})();
