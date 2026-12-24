/* Gesture kit: a reel in which one glass control per board does what the word says.
 * window.GESTURE_ACTS is acts.json, window.GESTURE_FILM is the film (README.md). gestures.py puts both into the page.
 * Everything is a function of t: any frame can be drawn on its own. */
(() => {
  'use strict';
  const FILM = window.GESTURE_FILM, ACTS = window.GESTURE_ACTS.acts;
  const query = new URLSearchParams(location.search);
  const [FW, FH] = FILM.size, BEAT = 60 / FILM.bpm;
  const BLUR = Number(query.get('blur') || FILM.blur || 8), SHUTTER = 0.5 / 30;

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
  const width = (s, px) => { pen.font = font(px); return pen.measureText(s).width; };
  const fit = (s, max, px) => Math.min(px, px * max / width(s, px));               // the largest size at which it fits
  const type = (str, x, y, px, sx = 1, sy = 1, alpha = 1) => {
    if (alpha <= 0) return;
    pen.save(); pen.globalAlpha *= alpha; pen.font = font(px); pen.textAlign = 'center'; pen.textBaseline = 'alphabetic';
    pen.translate(x, y); pen.scale(sx, sy); pen.fillText(str, 0, px * 0.34); pen.restore();
  };

  // ------------------------------------------------------------ the acts. t: seconds on this board; c: word, D (length), hit (seconds of each hit), last, from (where the last touch was)
  const blank = c => ({
    pal0: c.world, pal1: c.next, zoom0: [540, CY, 1 + 0.03 * c.t, c.n], zoom1: [540, CY, 1, c.n + 1], hole: [540, CY, -10], wave: [540, CY, 0, 0],
    box: [540, CY, 1080, 600], ink: [0, 1], bodies: [], glass: [1, 0, 1, 0], tint: '#ffffff', lens: [0, 0, 1, 1], lensOpt: [1, 0, 1, -10],
    spin: [540, CY, 0], blade: [0, 0, 0, 0], flood: [9000, 0], mute: 1, sign: [0, 0, 9000, 0], draw: () => {},
  });
  // The way out most acts share: the next world opens from the point that was touched.
  const leave = (s, c, x, y, long = 0.4) => {
    if (c.last) return 0;
    const u = seg(c.t, c.D - long, c.D);
    s.hole = [x, y, u > 0 ? COVER * Math.pow(u, 2.1) + 60 * u : -10]; s.wave = [x, y, s.hole[2], 80 * seg(s.hole[2], 60, 320) * (1 - u)];
    return u;
  };
  // A word arrives: from a blur to sharp in 0.4 s. A control grows out of the last point of touch.
  const arrive = (s, t, at = 0, long = 0.4) => { const u = outCubic(seg(t, at, at + long)); s.ink = [5 * (1 - u), seg(t, at, at + long * 0.5)]; return u; };
  const grown = (c, x, y, at = 0) => { const u = spring(c.t - at, 1.9, 0.62); return [mix(c.from[0], x, u), mix(c.from[1], y, u), Math.max(0, u)]; };

  const draw = {
    press(c) {
      const s = blank(c), t = c.t, down = c.hit.down, up = down + 0.16;
      const held = outCubic(seg(t, down, down + 0.09)) * (1 - spring(t - up, 3.2, 0.35)), k = held - 0.25 * Math.sin(Math.PI * seg(t, down - 0.28, down));
      const [x, y, inn] = grown(c, 540, CY, 0.02), size = fit(c.word, 700, 190), run = c.last ? 0 : seg(t, up, c.D - 0.05), R = COVER * (0.2 * run + 0.8 * run * run), gone = c.last ? 0 : seg(t, up + 0.1, up + 0.34);
      arrive(s, t, 0.08);
      s.bodies = [[x, y + 10 * k, mix(60, 452, inn) * (1 - 0.055 * k), mix(60, 178, inn) * (1 - 0.13 * k), 178]];
      s.glass = [1, seg(t, 0.02, 0.12) * (1 - gone), 1 + 0.05 * clamp(inn) - 0.10 * k, 0.3 * Math.max(0, held)];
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
      s.bodies = [[540, ty, 262 * Math.max(0.3, inn), 138 * Math.max(0.3, inn), 138]]; s.glass = [1, seg(t, 0.12, 0.25), 1, 0.55 * seg(t, snap - 0.05, snap + 0.1)];
      s.lens = [tx, ty, 106 * inn * (1 + 0.42 * speed) + 1, 106 * inn * (1 - 0.16 * speed) + 1]; s.lensOpt = [Math.min(s.lens[2], s.lens[3]), seg(t, 0.16, 0.3), 1.02, -10];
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
      s.glass = [Math.max(1, 110 * (1 - inOut(seg(hit, 0, 0.95)))), seg(t, 0.05, 0.17), 1.04, 0];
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
      s.spin = [540, KNOB, angle]; s.bodies = [[x, y, 190 * inn + 1, 190 * inn + 1, 200]]; s.glass = [1, seg(t, 0, 0.1), 1.04 + 0.05 * Math.sin(Math.PI * clamp(once)), 0];
      s.box = [540, 860, 1080, 1000]; const come = arrive(s, t, 0.05); leave(s, c, 540, KNOB, 0.34);
      s.draw = () => {
        type(c.word, 540, 310, fit(c.word, 800, 250));
        for (let i = 0; i < 24; i++) { pen.save(); pen.translate(540, KNOB - 360); pen.rotate(i * Math.PI / 12); pen.globalAlpha = (i ? 0.55 : 1) * seg(come * 24, i, i + 3); pen.beginPath(); pen.roundRect(-4, -246, 8, i % 6 ? 18 : 30, 4); pen.fill(); pen.restore(); }
        pen.beginPath(); pen.arc(540, KNOB - 360 - 118, 20, 0, 7); pen.fill();
      };
      return s;
    },

    // The choice is the first word of the list; the drum always stops on it.
    pick(c) {
      const s = blank(c), t = c.t, list = c.list, n = list.length, land = c.hit.land, run = seg(t, 0.1, land), Y = CY + 90;
      const at = Math.max(1, Math.round(12 / n)) * n * (1 - Math.pow(1 - run, 2.6)) - 0.16 * ring(t - land, 3, 8), sure = outCubic(seg(t, land + 0.12, land + 0.3)), pop = 1 + 0.05 * ring(t - land - 0.12, 2.6, 6);
      const o1 = c.last ? 0 : seg(t, c.D - 0.45, c.D), o = o1 * o1 * (3 - 2 * o1), [x, y, inn] = grown(c, 540, Y);
      s.bodies = [[x, y, mix(60, 440, inn) * pop, mix(60, 112, inn) * pop, 112]]; s.glass = [1, seg(t, 0, 0.1), 1.12, 1.9 * sure]; s.tint = c.accent;
      if (o1 > 0) { s.lens = [540, Y, 440 + (COVER - 440) * o, 112 + (COVER - 112) * o]; s.lensOpt = [112 + 200 * o, 1, 1, (COVER + 300) * Math.pow(o1, 0.8) - 10]; }
      s.box = [540, CY, 1080, 1300]; arrive(s, t);
      s.draw = () => {
        type(c.word, 540, 650 - 330, fit(c.word, 800, 200));
        for (let i = -3; i <= 3; i++) {
          const k = Math.round(at) + i, u = (k - at) * 0.44; if (Math.abs(u) > 1.45) continue;
          const w = list[((k % n) + n) % n], mid = Math.abs(k - at) < 0.5;
          type(w, 540, Y - CY + 650 + 330 * Math.sin(u), fit(w, 640, 130), 0.75 + 0.25 * Math.cos(u), Math.cos(u), Math.pow(Math.cos(u), 1.5) * (mid ? 1 : 0.55 * (1 - 0.6 * sure)));
        }
      };
      return s;
    },

    cut(c) {
      const s = blank(c), t = c.t, at = c.hit.cut, run = inOut(seg(t, at, at + 0.34)), slope = -0.16, part = c.last ? 0 : inCubic(seg(t, c.D - 0.45, c.D)), slip = spring(t - at - 0.24, 2.2, 0.5), side = 540 - HALF[0];
      const back = Math.sin(Math.PI * seg(t, at - 0.22, at)), wait = outCubic(seg(t, 0.1, 0.45)), start = Math.max(60, side + 60), x = mix(mix(c.from[0], start, wait) - 34 * back, 540 + HALF[0] + 160, run);
      const come = arrive(s, t, 0.02);
      s.lens = [x, mix(c.from[1], CY + (x - 540) * slope, Math.max(wait, run)), 120 * (1 + 0.35 * Math.sin(Math.PI * run)) * Math.max(0.02, wait), 120 * (1 - 0.12 * Math.sin(Math.PI * run)) * Math.max(0.02, wait)];
      s.lensOpt = [Math.min(s.lens[2], s.lens[3]), t > 0.1 && run < 1 ? 1 : 0, 1.3, -10];
      s.blade = [slope, t > at ? 24 + (COVER + 100) * part : 0, t > at ? 48 * slip : 0, run >= 1 ? 9000 : x];
      s.draw = () => type(c.word, 540, 300, fit(c.word, 820, 330), 0.9 + 0.1 * come, 0.9 + 0.1 * come);
      return s;
    },

    // One drop becomes two, four, eight; with every split the word has more rows. At the end the drops run together again.
    multiply(c) {
      const s = blank(c), t = c.t, step = [c.hit.one, c.hit.two, c.hit.three].map(a => spring(t - a, 2.3, 0.55)), fly = c.last ? 0 : inOut(seg(t, c.D - 0.55, c.D - 0.2)), [x, y, inn] = grown(c, 540, CY, 0.1);
      const come = arrive(s, t, 0.05), r = (mix(150, 100, clamp(step[0])) - 12 * clamp(step[1]) - 14 * clamp(step[2])) * Math.max(0.02, inn) * (1 + 0.2 * fly), bit = (i, k) => (i >> k & 1 ? 1 : -1);
      for (let i = 0; i < 8; i++) {
        if ([0, 1, 2].some(k => bit(i, k) > 0 && step[k] <= 0)) continue;
        s.bodies.push([x + bit(i, 0) * 235 * step[0] * (1 - fly), y + (bit(i, 1) * 295 * step[1] + bit(i, 2) * 112 * step[2] + 10 * Math.sin(t * 2.2 + i * 1.7)) * (1 - fly), r, r, r]);
      }
      s.glass = [70, seg(t, 0.1, 0.2), 1.32, 0]; s.box = [540, MID[1], 1080, Math.ceil(HALF[1] * 2)]; leave(s, c, 540, CY, 0.3);
      s.draw = () => {
        const px = fit(c.word, 860, 215), y0 = CY - MID[1] + s.box[3] / 2; type(c.word, 540, y0, px, 0.9 + 0.1 * come, 0.9 + 0.1 * come);
        [1, 2, 5].forEach((far, i) => { if (step[i] > 0) for (let k = [1, 2, 3][i]; k <= far; k++) for (const d of [-1, 1]) type(c.word, 540, y0 + d * 205 * mix(k - 1, k, step[i]), px, 1, clamp(step[i]), 0.42 * clamp(step[i])); });
      };
      return s;
    },

    // Liquid of the next world rises in a glass, turns the letters over in colour, then runs over and fills the frame.
    level(c) {
      const s = blank(c), t = c.t, at = c.hit.rise, H = 230, up = outCubic(seg(t, at, at + 0.9)), over = c.last ? 0 : seg(t, c.D - 0.5, c.D - 0.03), [x, y, inn] = grown(c, 540, CY), k = ring(t - at - 0.55, 2.2, 4);
      s.bodies = [[x, y, mix(60, 452, inn) * (1 - 0.012 * k), mix(60, H, inn) * (1 + 0.03 * k), 130]]; s.glass = [1, seg(t, 0, 0.1) * (1 - seg(over, 0.4, 0.8)), 1.03, 0];
      s.pal1 = c.next; s.mute = 0; s.zoom1 = [540, CY, 1, c.n + 1]; const come = arrive(s, t, 0.05), gone = seg(t, c.D - 0.3, c.D - 0.06), top = MID[1] - HALF[1] - 60, low = MID[1] + HALF[1] + 60;
      if (over <= 0) s.flood = [mix(CY + H + 40, CY - H * 0.62, up) - 14 * k, 1]; else s.flood = [Math.min(mix(low, top, inOut(over)), mix(CY - H * 0.62, CY - H - 40, clamp(over * 2))), over < 0.45 ? 2 : 3, mix(low, top, inOut(over)), 0];
      s.ink = [s.ink[0] + 5 * gone, s.ink[1] * (1 - gone)];
      s.draw = () => { const z = (0.9 + 0.1 * come) * (1 + 0.10 * up); type(c.word, 540, 300, fit(c.word, 620, 200), z, z); };
      return s;
    },

    say(c) {
      const s = blank(c), t = c.t, lines = c.word.split('\n'), px = Math.min(...lines.map(l => fit(l, c.glass ? 720 : 860, lines.length > 2 ? 170 : 230))), step = px * 1.02, h = lines.length * step + (c.sub ? 90 : 0), Y = c.low ? CY + 260 : CY;
      const [x, y, inn] = grown(c, 540, Y), u = c.last ? 0 : seg(t, c.D - 0.4, c.D - 0.1); s.box = [540, Y, 1080, 900];
      if (c.glass) { s.bodies = [[x, y, mix(60, 452, inn), mix(60, h / 2 + 56, inn), 110]]; s.glass = [1, seg(t, 0, 0.1), 1.02, 0]; }
      leave(s, c, 540, Y); arrive(s, t, c.glass ? 0.12 : 0);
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
      s.sign = [1, t, mix(1200, 320, inOut(pour) * 0.35 + 0.65 * pour), pour * (0.75 + 0.5 * Math.exp(-3 * Math.max(0, t - at - 1.15)) * full)];
      s.box = [540, 1150, 1080, 300]; s.ink = [4 * (1 - full), full];
      s.draw = () => c.sub && type(c.sub, 540, 150 + 24 * (1 - outCubic(full)), fit(c.sub, 860, 66));
      return s;
    },
  };
  // Where the hand was when a board ended: the next control grows from there.
  const TOUCH = { switch: [662, CY + 260], turn: [540, KNOB], pick: [540, CY + 90] };

  // ------------------------------------------------------------ the film: boards on the beat
  let clock = 0;
  const boards = FILM.boards.map((b, i, all) => {
    const start = clock, D = b.length * BEAT; clock += D;
    const hit = Object.fromEntries(Object.entries(ACTS[b.act].hits).map(([k, v]) => [k, (v + b.extra) * BEAT]));
    return { ...b, n: i, start, D, hit, last: i === all.length - 1, next: all[i + 1]?.world ?? b.world, from: i ? TOUCH[all[i - 1].act] || [540, CY] : [540, CY] };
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
  const FRAG = `#version 300 es
    precision highp float;
    out vec4 frag;
    uniform float time, weight, unit;       // unit: how much of the stage one drawn pixel covers
    uniform vec4 stage;                     // middle of the frame on the stage, drawn size
    uniform vec3 pal0[5], pal1[5];          // the world now, the world to come: four tones and the colour of type
    uniform vec4 zoom0, zoom1;              // centre, size and pattern of the background
    uniform vec4 photo0, photo1;            // a picture instead of tones: shown, aspect, darkening
    uniform sampler2D image0, image1;
    uniform vec4 hole3, flood4;
    uniform vec4 wave;                      // a ring that bends the picture: centre, radius, strength
    uniform sampler2D text;                 // the words, alpha only
    uniform vec4 box;                       // where that picture lies on the stage: centre, size
    uniform vec2 ink;                       // blur level, opacity
    uniform vec4 a[9]; uniform float ar[9]; // glass bodies: centre, half size; corner radius
    uniform vec4 glass;                     // melt distance, opacity, magnification, lit from inside
    uniform vec3 tint;                      // the colour of that light
    uniform vec4 lens; uniform vec4 lensOpt;// one more glass above: centre, half size; corner, opacity, magnification, how far the next world has opened inside
    uniform vec3 spin;                      // the world turned round a point: centre, angle
    uniform vec4 blade;                     // the world cut along a line: slope, half gap, slip, how far the cutter got (x)
    uniform float mute;                     // 1: the next world has no words yet
    uniform sampler2D letters, logo;        // the sign: distance to its outline, order of the letter; its own colours
    uniform vec4 sign_;                     // the sign: shown, time since it began to grow, level of the liquid (y), light
    uniform float own;                      // 1: the sign is filled with its own colours
    uniform vec3 liquid[5];
    const vec4 SIGN = vec4(540.0, 740.0, 1080.0, 800.0);

    float body(vec2 p, vec4 b, float r) { vec2 q = abs(p - b.xy) - b.zw + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    float melt(float x, float y, float k) { float h = max(k - abs(x - y), 0.0) / k; return min(x, y) - h * h * k * 0.25; }
    float letter(vec2 p) {
      vec2 v = textureLod(letters, clamp((p - SIGN.xy) / SIGN.zw + 0.5, 0.002, 0.998), 0.0).rg;
      float u = max(sign_.y - v.g * 0.075, 0.0);     // each letter swells from its own bones, with one small overshoot
      return v.r + 46.0 * exp(-7.0 * u) * cos(9.0 * u) + 130.0 * exp(-24.0 * u);   // the last term keeps a letter that has not begun from casting a shadow
    }
    float bodies(vec2 p) {
      if (sign_.x > 0.0) return letter(p);
      float d = body(p, a[0], ar[0]);
      for (int i = 1; i < 9; i++) if (a[i].z > 0.0) d = melt(d, body(p, a[i], ar[i]), glass.x);
      return d;
    }
    // Sheets of paper lying on each other: bands of tone with a soft shadow at each edge. Or a picture that fills the frame.
    vec3 ground(vec3 pal[5], vec4 z, vec4 photo, sampler2D image, vec2 p) {
      p = z.xy + (p - z.xy) / z.z;
      if (photo.x > 0.5) {
        vec2 full = stage.zw * unit, uv = (p - stage.xy) / full; float frame = full.x / full.y;
        uv *= photo.y > frame ? vec2(frame / photo.y, 1.0) : vec2(1.0, photo.y / frame);
        return textureLod(image, uv + 0.5, 0.0).rgb * (1.0 - photo.z);
      }
      float h = p.y * 0.82 + p.x * 0.34 + 120.0 * sin(p.x / 290.0 + time * 0.5 + z.w) + 66.0 * sin((p.x + p.y) / 205.0 - time * 0.38 + z.w);
      float v = h / 235.0 + 16.0, i = floor(v), f = v - i, px = 1.2 * unit / 235.0;
      vec3 c = mix(pal[int(mod(i + 3.0, 4.0))], pal[int(mod(i, 4.0))], smoothstep(-px, px, f));
      return c * (1.0 - 0.20 * exp(-f * 9.0)) + 0.05 * smoothstep(0.86, 1.0, f);
    }
    float word(vec2 p) {
      vec2 uv = (p - box.xy) / box.zw + 0.5;
      if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
      return textureLod(text, uv, ink.x).r * ink.y;
    }
    float swash(float x) { return 13.0 * sin(x / 74.0 + time * 5.0) + 8.0 * sin(x / 41.0 - time * 7.0); }
    vec3 world(vec2 p, float next) {
      vec2 r = p - wave.xy; float l = length(r) + 1e-3, w = (l - wave.z) / 95.0;
      p -= r / l * wave.w * w * exp(-w * w);
      float m = max(smoothstep(1.5, -1.5, length(p - lens.xy) - next), smoothstep(1.5, -1.5, length(p - hole3.xy) - hole3.z)), dark = 1.0;
      if (flood4.y > 0.5) {
        float f = smoothstep(-1.5, 1.5, p.y - flood4.x - swash(p.x)) * step(bodies(p), 0.0);
        if (flood4.y > 2.5) f = 0.0;
        if (flood4.y > 1.5) f = max(f, smoothstep(-1.5, 1.5, p.y - flood4.z - 2.2 * swash(p.x)));
        m = max(m, f);
      }
      vec2 q = p;
      if (blade.y > 0.0) {
        vec2 along = normalize(vec2(1.0, blade.x)), n = vec2(-along.y, along.x);
        float done = smoothstep(0.0, 260.0, blade.w - p.x), k = dot(p - vec2(540.0, 800.0), n), g = blade.y * done, side = k < 0.0 ? -1.0 : 1.0;
        m = max(m, smoothstep(1.2, -1.2, abs(k) - g)); dark = 1.0 - 0.45 * exp(-(k + g) / 26.0) * step(-g, k) * step(0.5, g);
        q -= side * (n * g + along * blade.z * done);
      }
      if (spin.z != 0.0) { float co = cos(spin.z), si = sin(spin.z); q = spin.xy + mat2(co, -si, si, co) * (q - spin.xy); }
      vec3 c = vec3(0.0);
      if (m < 1.0) c += (1.0 - m) * mix(ground(pal0, zoom0, photo0, image0, q), pal0[4], word(q));
      if (m > 0.0) c += m * dark * mix(ground(pal1, zoom1, photo1, image1, p), pal1[4], mute > 0.5 ? 0.0 : word(p));
      return c;
    }
    // The rim of a thick piece of glass turns the picture over; the middle leaves it almost alone.
    vec2 bend(vec2 p, vec2 c, vec2 n, float d, float band, float mag, float colour) {
      float s = 1.0 - clamp(-d / band, 0.0, 1.0);
      return c + (p - c) / mag - n * pow(s, 2.6) * band * 1.55 * colour;
    }
    float light(vec2 n, float d) {
      float side = dot(n, normalize(vec2(-0.55, -0.83)));
      return exp(-pow(d + 2.6, 2.0) / 5.0) * (0.22 + 0.78 * side * side) + 0.22 * exp(d / 16.0) * pow(max(side, 0.0), 2.0);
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
      vec3 c = world(p, next);
      float shown = glass.y * smoothstep(-1.5, 1.5, length(p - lens.xy) - next);   // a control does not follow into the next world
      if (shown <= 0.0) return c;
      bool sign = sign_.x > 0.0;
      float d = bodies(p), under = bodies(p - vec2(0.0, 26.0));
      if (d > 220.0 && under > 220.0) return c;
      vec2 e = vec2(1.5, 0.0), n = normalize(vec2(bodies(p + e.xy) - bodies(p - e.xy), bodies(p + e.yx) - bodies(p - e.yx)) + 1e-5);
      c *= 1.0 - 0.30 * shown * exp(-max(under, 0.0) / 34.0) * smoothstep(-1.0, 1.0, d);
      if (sign) {
        vec3 g = own > 0.5 ? liquidAt(p - n * max(d + 6.0, 0.0)) : (liquidAt(p) + liquidAt(p + vec2(0.0, 45.0)) + liquidAt(p - vec2(0.0, 45.0))) / 3.0;
        c += sign_.w * poured(p, 34.0) * g * 0.36 * exp(-max(d, 0.0) / 42.0);
      }
      if (d > 1.0) return c;
      vec2 mid = a[0].xy; float band = sign ? 30.0 : min(58.0, min(a[0].z, a[0].w) * 0.28);   // thin glass has a thin rim: it must not reach the words
      vec2 pg = bend(p, mid, n, d, band, glass.z, 1.0);
      vec3 g = vec3(world(bend(p, mid, n, d, band, glass.z, 0.93), next).r, world(pg, next).g, world(bend(p, mid, n, d, band, glass.z, 1.07), next).b);
      g = mix(mix(g, vec3(1.0), 0.07), tint, 0.5 * glass.w * (glass.w > 0.6 ? 1.0 - word(pg) : 1.0));
      if (sign) { float full = poured(p, 1.5); g = mix(g + 0.05, liquidAt(p), full); g += vec3(0.9) * full * exp(-pow((p.y - sign_.z - swash(p.x)) / 7.0, 2.0)); }
      return mix(c, g + light(n, d), shown * smoothstep(1.0, -1.0, d));
    }
    void main() {
      vec2 p = stage.xy + (vec2(gl_FragCoord.x, stage.w - gl_FragCoord.y) - 0.5 * stage.zw) * unit;
      vec3 c = vec3(0.0);
      float d = lensOpt.y > 0.0 ? body(p, lens, lensOpt.x) : 1e4;
      if (d > -1.0) {
        c = lower(p, -10.0);
        if (lensOpt.y > 0.0) c *= 1.0 - 0.34 * lensOpt.y * exp(-max(body(p - vec2(0.0, 22.0), lens, lensOpt.x), 0.0) / 30.0);
      }
      if (d < 1.0) {
        vec2 e = vec2(1.5, 0.0), n = normalize(vec2(body(p + e.xy, lens, lensOpt.x) - body(p - e.xy, lens, lensOpt.x), body(p + e.yx, lens, lensOpt.x) - body(p - e.yx, lens, lensOpt.x)) + 1e-5);
        float band = min(min(lens.z, lens.w) * 0.46, 120.0);
        vec3 g = vec3(lower(bend(p, lens.xy, n, d, band, lensOpt.z, 0.92), lensOpt.w).r, lower(bend(p, lens.xy, n, d, band, lensOpt.z, 1.0), lensOpt.w).g, lower(bend(p, lens.xy, n, d, band, lensOpt.z, 1.08), lensOpt.w).b);
        c = mix(c, mix(g, vec3(1.0), 0.05) + light(n, d) * 1.1, lensOpt.y * smoothstep(1.0, -1.0, d));
      }
      frag = vec4(c * weight, 1.0);
    }`;
  // Average of the sub-frames, with a fixed dither against banding.
  const OUT = `#version 300 es
    precision highp float; out vec4 frag; uniform sampler2D sum;
    void main() { vec3 c = texelFetch(sum, ivec2(gl_FragCoord.xy), 0).rgb;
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
  const film = build(FRAG), out = build(OUT), places = {}, at = name => places[name] ??= gl.getUniformLocation(film, name);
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
    for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {   // smoothed a little, or the bones of the letters would crease the glass
      let s = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) s += raw[clamp(j + dy, 0, SH - 1) * SW + clamp(i + dx, 0, SW - 1)];
      const o = (j * SW + i) * 4; data[o] = s / 25; data[o + 1] = order[j * SW + i];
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
    gl.useProgram(film);
    useWorld(0, s.pal0); useWorld(1, s.pal1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sign); gl.uniform1i(at('letters'), 1);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, logo); gl.uniform1i(at('logo'), 4);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, words);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, ink); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform3fv(at('liquid'), FILM.liquid.flatMap(rgb));
    set('time', t); set('weight', weight); set('unit', FW / W / K); set('stage', [...MID, W, H]); set('tint', rgb(s.tint)); set('sign_', s.sign); set('own', FILM.own ? 1 : 0);
    set('hole3', [...s.hole, 0]); set('flood4', [...s.flood, 0, 0].slice(0, 4));
    for (const name of ['zoom0', 'zoom1', 'wave', 'box', 'ink', 'glass', 'lens', 'lensOpt', 'spin', 'blade', 'mute']) set(name, s[name]);
    const b = Array.from({ length: 9 }, (_, i) => s.bodies[i] || [0, 0, 0, 0, 0]);
    gl.uniform4fv(at('a'), b.flatMap(v => v.slice(0, 4))); gl.uniform1fv(at('ar'), b.map(v => Math.min(v[4], v[2], v[3])));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(t) {
    gl.viewport(0, 0, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    // Sub-frames stay on one board: a cut is a cut.
    const b = boards.findLast(x => t + 1e-6 >= x.start) || boards[0], n = BLUR * (b.act === 'turn' ? 3 : 1);   // the whole frame turns: fewer would show as steps
    for (let i = 0; i < n; i++) pass(clamp(t + (i / n - 0.5) * SHUTTER, b.start, b.start + b.D - 1e-4), 1 / n);
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(out); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sum); gl.uniform1i(gl.getUniformLocation(out, 'sum'), 5); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
  }

  let loaded = false;
  window.ready = document.fonts.load('700 100px "Display"', 'Aąłż').then(loadPhotos).then(buildSign).then(() => { loaded = true; frame(0); });
  window.renderFrame = t => frame(t + Number(query.get('from') || 0));   // for motion-export/capture-html.mjs, which needs no npm
  window.GESTURE = { boards, duration: DUR, draw: t => { if (loaded) frame(t); } };
})();
