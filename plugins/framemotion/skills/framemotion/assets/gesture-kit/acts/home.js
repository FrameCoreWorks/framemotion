// Acts with things from a home and a table: a gift, a candle, a cup, doors. How an act is written: README.md, "A new act".
(window.GESTURE_MORE ??= []).push(tools => {
  const { FILM, CY, MID, HALF, COVER, clamp, seg, mix, outCubic, inCubic, inOut, spring, ring, pen, set_, width, fit, type, rise, stroke, blank, leave, arrive, grown, stage, LIT, LIT2, LIT3, ON, PLAIN, TIP, SOLID, cap, jigsaw, box, disc, hollow, heart, bubble, line, tick, arc, letters, mono, noise, spelled } = tools;
  const shape = (x, y, z, r, lit = 0, turn = 0) => [x, y, z, z, r, 0, lit, 2, turn];                  // the outline in s.poly
  const at_ = (x, y, a, dx, dy) => [x + Math.cos(a) * dx - Math.sin(a) * dy, y + Math.sin(a) * dx + Math.cos(a) * dy];   // a point fixed to a thing that is turned
  const words = (c, t, y = 1195, px = 240, later = 0) => { rise(c.word, 540, y, fit(c.word, 860, px), t); if (c.sub) type(c.sub, 540, y + 125, fit(c.sub, 780, 62), 1, 1, seg(t - later, 0.15, 0.4)); };
  const burst = (x, y, e, from, to, n = 10, long = 0.3, wide = 10, skip = () => false) => { if (e > 0 && e < long) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.3, r = mix(from, to, outCubic(e / long)); if (!skip(a)) line([[x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86], [x + Math.cos(a) * r, y + Math.sin(a) * r]], wide * (1 - e / long) + 1, 1, i % 2 ? LIT : '#fff'); } };
  return {
    // An envelope opens and the letter comes out with the word on it.
    envelope(c) {
      const s = blank(c), t = c.t, at = c.hit.open, out = c.hit.out, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 1010 + 50 * outCubic(seg(t, at, at + 0.4)), W = 350 * inn, H = 222 * inn, f = inOut(seg(t, at, at + 0.34)), flap = Math.cos(Math.PI * f), u = spring(t - out + 0.1, 1.5, 0.66), up = 330 * u, LH = 200;
      const lid = shape(540, Y - H + 24, W - 24, 24, 1.8 * outCubic(seg(t, at, at + 0.25))), body_ = box(540, Y, W, H, 40), y = Y - 14 - up;
      s.poly = [[-1, 0], [1, 0], [0.06, 0.66 * flap + 0.001], [-0.06, 0.66 * flap + 0.001]]; if (flap < 0) s.poly.reverse();
      const letter = box(540, y, W - 46, LH * inn, 26, SOLID); const seal = f < 0.5 ? [disc(540, Y - H + 24 + (W - 24) * 0.62 * flap, 54 * inn * (0.6 + 0.4 * flap), 1.9)] : []; s.bodies = f < 0.5 ? [body_, lid, ...seal] : [box(540, Y, W, H, 40), lid, letter, box(540, Y + 40, W, H - 40, 40)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, y);
      stage(s, () => {
        if (f >= 0.5) { pen.save(); pen.beginPath(); pen.rect(0, 0, 1080, Y - H + 78); pen.clip(); type(c.word, 540, y - 20, fit(c.word, 570, 190)); pen.restore(); }
        if (f < 0.35) { const yy = Y - H + 24 + (W - 24) * 0.62 * flap, q = 0.30 * inn, m = seg(t, 0.15, 0.3); pen.save(); pen.globalAlpha = m; pen.fillStyle = ON; pen.translate(540, yy + 4); pen.scale(q, q * flap); pen.beginPath(); pen.moveTo(0, 82); pen.bezierCurveTo(-150, -10, -90, -120, 0, -52); pen.bezierCurveTo(90, -120, 150, -10, 0, 82); pen.fill(); pen.restore(); }
        const a = seg(t, 0.2, 0.4) * 0.35; for (const d of [-1, 1]) line([[540 + d * (W - 40), Y + H - 40], [540 + d * 90, Y + 40 + 24 * f]], 7, 1, '#fff', a);
        if (c.sub) rise(c.sub, 540, 1330, fit(c.sub, 780, 62), t - out - 0.3);
      });
      return s;
    },

    // The bow trembles, the lid flies off, light falls out of the box and the word jumps up in it.
    gift(c) {
      const s = blank(c), t = c.t, at = c.hit.open, e = t - at, inn = clamp(spring(t, 1.8, 0.6), 0.02, 2), wild = seg(e, -0.55, -0.08), shake = e < 0 ? 0.05 * Math.sin(t * 34) * wild : 0, dip = e < 0 ? 0.05 * seg(e, -0.14, 0) : 0.07 * ring(e, 3, 6), Y = e < 0 ? 1000 : mix(1000, 1120, outCubic(seg(e, 0, 0.3))), W = 232 * inn * (1 + 0.6 * dip), H = 178 * inn * (1 - dip), low = Y + 178 * inn, my = low - H, top = low - 2 * H, fly = Math.max(0, e), lx = 540 + 1150 * fly, ly = top - 30 * inn - 2700 * fly + 1600 * fly * fly, a = shake + 4.6 * fly, q = inn;
      const on = (dx, dy) => at_(lx, ly, a, dx * q, dy * q), flap = 0.10 * Math.sin(t * 30) * wild, loop = (d, z, up, lit) => { const w = -d * (up + flap), p = on(d * 6 + d * Math.cos(up + flap) * z * 0.98, -60 - Math.sin(up + flap) * z * 0.98); return cap(p[0], p[1], z * q, z * 0.52 * q, lit, a + w, 9e3, 0); }, end = d => { const p = on(d * 62, -64); return box(p[0], p[1], 58 * q, 15 * q, 5, 1.55, a + d * -0.10); };
      const lid = ly > -400 && ly < 1900 ? [box(lx, ly, W + 30 * q, 48 * q, 20, 0, a), box(lx, ly, 38 * q, 48 * q, 5, 1.85, a), end(-1), end(1), loop(-1, 74, 0.42, 1.85), loop(1, 74, 0.42, 1.85), loop(-1, 46, 0.42, 0.55), loop(1, 46, 0.42, 0.55), box(...on(0, -62), 34 * q, 32 * q, 17 * q, 1.9, a)] : [];
      s.bodies = [box(540, my, W, H, 26, 0, shake), box(540, my, 38 * q, H, 5, 1.85, shake), ...lid]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 690);
      stage(s, () => {
        const u = spring(e, 1.6, 0.52); if (e > 0) {
          const shine = outCubic(seg(e, 0, 0.25)) * (0.62 + 0.38 * Math.exp(-2.2 * e)), g = pen.createLinearGradient(0, top, 0, top - 640); g.addColorStop(0, LIT); g.addColorStop(1, '#000'); pen.save(); pen.globalCompositeOperation = 'lighter'; pen.fillStyle = g;
          for (let i = 0; i < 7; i++) { const m = (i - 3) * 0.235 + 0.025 * Math.sin(t * 1.7 + i), w = 0.058 + 0.018 * (i % 2); pen.globalAlpha = shine * (i % 2 ? 0.34 : 0.22); pen.beginPath(); pen.moveTo(540 + (i - 3) * 58 - 26, top + 10); pen.lineTo(540 + (i - 3) * 58 + 26, top + 10); pen.lineTo(540 + Math.sin(m + w) * 760, top - Math.cos(m + w) * 660); pen.lineTo(540 + Math.sin(m - w) * 760, top - Math.cos(m - w) * 660); pen.closePath(); pen.fill(); } pen.restore();
          pen.fillStyle = '#000'; pen.beginPath(); pen.roundRect(540 - W, top + 6, 2 * W, 2 * H, 26); pen.fill(); pen.fillStyle = '#fff'; pen.save(); pen.beginPath(); pen.rect(0, 0, 1080, top + 4); pen.clip(); type(c.word, 540, mix(top + 60, 640, u), fit(c.word, 860, 260), clamp(u, 0, 1.2), clamp(u, 0, 1.2), seg(e, 0, 0.06)); pen.restore(); if (c.sub) type(c.sub, 540, 1355, fit(c.sub, 780, 62), 1, 1, seg(e, 0.35, 0.55)); }
        if (e > 0 && e < 1.5) for (let i = 0; i < 46; i++) { const v = -Math.PI / 2 + (noise(i, 1) - 0.5) * 2.5, w = 720 + 1000 * noise(i, 2), x = 540 + Math.cos(v) * w * e * (1 - 0.22 * e), y = top + Math.sin(v) * w * e + 1150 * e * e; if (y > top || Math.abs(y - 640) < 130 && e > 0.25) continue; const turn = Math.abs(Math.cos(e * 8 + i)); pen.save(); pen.globalAlpha = 1 - seg(e, 1.05, 1.5); pen.fillStyle = [LIT, LIT2, LIT3][i % 3]; pen.translate(x, y); pen.rotate(i + e * 7); pen.beginPath(); if (i % 4) pen.roundRect(-15, -8 * turn - 1.5, 30, 16 * turn + 3, 4); else pen.arc(0, 0, 10, 0, 7); pen.fill(); pen.restore(); }
      });
      return s;
    },

    // Two doors swing open towards us; behind them it is light, and the light falls on the floor.
    doors(c) {
      const s = blank(c), t = c.t, at = c.hit.open, e = t - at, inn = clamp(spring(t, 1.9, 0.66), 0.02, 2), Y = 890, W = 210 * inn, H = 300 * inn, u = spring(seg(e, 0, 1.2) * 1.2, 0.62, 0.62), th = 1.93 * u + 0.05 * Math.sin(Math.PI * seg(e, -0.22, 0)), wide = Math.cos(th), near_ = 0.17 * Math.sin(th), light = seg(e, 0, 0.1);
      const half = Math.max(0.018, Math.abs(wide) * W / 2 / H), k = Math.sign(wide) || 1; s.poly = [[-half * k, -1], [half * k, -1 - near_], [half * k, 1 + near_], [-half * k, 1]]; if (k < 0) s.poly.reverse();
      const leaf = d => [540 + d * (W - wide * W / 2), Y, H - 10, H - 10, 8, 0, e > 0 ? 0.0 : 0, 2, d < 0 ? 0 : Math.PI];
      s.bodies = [box(540, Y, W, H, 14, 1.9 * light), [540, Y, W + 34, H + 34, 34, 34, 0], leaf(-1), leaf(1)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        if (light > 0) { const y0 = Y + H + 36, w1 = W * (1 + 0.55 * clamp(u)), g = pen.createLinearGradient(0, y0, 0, y0 + 190); g.addColorStop(0, LIT); g.addColorStop(1, '#000'); pen.save(); pen.globalAlpha = 0.6 * clamp(u); pen.fillStyle = g; pen.beginPath(); pen.moveTo(540 - W, y0); pen.lineTo(540 + W, y0); pen.lineTo(540 + w1 * 1.35, y0 + 190); pen.lineTo(540 - w1 * 1.35, y0 + 190); pen.closePath(); pen.fill(); pen.restore(); pen.fillStyle = '#fff'; }
        rise(c.word, 540, 436, fit(c.word, 860, 220), t); if (c.sub) type(c.sub, 540, 1330, fit(c.sub, 780, 50), 1, 1, seg(t, 0.3, 0.5));
        const show = seg(t, 0.25, 0.4), P = (d, v, y) => { const x = 540 + d * (W - wide * W * v), b = 1 + near_ * v; return [x, Y + y * H * b]; };   // v: from the hinge to the edge
        for (const d of [-1, 1]) { pen.save(); pen.globalAlpha = 0.34 * show; for (const [y0, y1] of [[-0.80, -0.10], [0.10, 0.80]]) line([P(d, 0.20, y0), P(d, 0.78, y0), P(d, 0.78, y1), P(d, 0.20, y1), P(d, 0.20, y0)], 6, 1); pen.restore(); line([P(d, 0.89, -0.09), P(d, 0.89, 0.09)], 13, 1, '#fff', show); }
      });
      return s;
    },

    // An idea: the bulb is screwed in and lights up.
    bulb(c) {
      const s = blank(c), t = c.t, at = c.hit.on, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 690, on = e < 0 ? 0 : e < 0.05 ? 1 : e < 0.10 ? 0.25 : 1, k = 1 + 0.03 * ring(e, 3, 6), r = 168 * inn * k, lit = 1.9 * on;
      s.bodies = [box(540, Y + 300 * inn, 34 * inn, 30 * inn, 22 * inn), box(540, Y + 246 * inn, 74 * inn, 44 * inn, 20 * inn), disc(540, Y, r, lit), box(540, Y + 150 * inn * k, 92 * inn, 66 * inn, 26, lit)]; s.glass = [44, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        words(c, t, 1195, 230); const a = seg(t, 0.25, 0.45); for (const d of [0, 1]) line([[540 - 70 * inn, Y + (232 + 30 * d) * inn], [540 + 70 * inn, Y + (226 + 30 * d) * inn]], 7, 1, '#fff', 0.45 * a);
        const q = [[-44, 172], [-44, 40], [-58, -6], [-30, -34], [-14, 4], [0, -34], [14, 4], [30, -34], [58, -6], [44, 40], [44, 172]].map(([x, y]) => [540 + x * inn, Y + y * inn]); stroke(q, 9, a);
        if (on > 0.5) for (let i = 0; i < 9; i++) { const w = Math.PI + Math.PI * i / 8, u = spring(e - 0.02 * Math.abs(i - 4), 2.2, 0.55), b = 1 + 0.06 * Math.sin(t * 5 + i); line([[540 + Math.cos(w) * 222, Y + Math.sin(w) * 222], [540 + Math.cos(w) * (222 + 62 * u * b), Y + Math.sin(w) * (222 + 62 * u * b)]], 16, 1, LIT, seg(e, 0, 0.1)); }
      });
      return s;
    },

    // A candle burns, one breath puts it out and the smoke goes up.
    candle(c) {
      const s = blank(c), t = c.t, at = c.hit.blow, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), H = 170 * inn, floor = 1060, top = floor - 2 * H, wick = [540, top - 34 * inn], gone = seg(e, 0.1, 0.34), lean = 0.9 * outCubic(seg(e, 0, 0.14)) + (e < 0 ? 0.07 * Math.sin(t * 7) + 0.04 * Math.sin(t * 13) : 0.12 * Math.sin(e * 60) * (1 - gone)), z = 74 * outCubic(seg(t, 0.25, 0.5)) * (1 - gone) * (1 + 0.05 * Math.sin(t * 17));
      const P = 1 - 0.09 * Math.sin(t * 9), sway = 0.10 * Math.sin(t * 5.3); s.poly = [[sway, -1.62 * P], [0.13 + 0.55 * sway, -1.02 * P], [0.31, -0.46], ...Array.from({ length: 7 }, (_, i) => [0.37 * Math.cos(i * Math.PI / 6), 0.37 * Math.sin(i * Math.PI / 6) - 0.04]), [-0.31, -0.46], [-0.13 + 0.55 * sway, -1.02 * P]];
      const f = at_(...wick, lean, 0, -0.62 * z); s.bodies = [box(540, floor + 6, 190 * inn, 26, 26), box(540, floor - H, 74 * inn, H, 26), ...(z > 3 ? [shape(f[0], f[1], z, 0.15 * z, 1.9, lean)] : [])]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 760);
      stage(s, () => {
        words(c, t, 1210, 220); stroke([[540, top + 6], [wick[0] + 8 * lean, wick[1] + 6]], 9, seg(t, 0.15, 0.3));
        const u = e - 0.22; if (u > 0) for (let i = 0; i < 26; i++) { const v = i / 25, h = Math.min(330, 420 * u) * v, a = Math.sin(Math.PI * Math.min(1, v * 1.02)) * 0.5 * (1 - seg(u, 0.8, 1.7)); pen.save(); pen.globalAlpha = a * 0.5; pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(wick[0] + (10 + 46 * v) * Math.sin(v * 7 - u * 3.2), wick[1] - 8 - h, 5 + 13 * v, 0, 7); pen.fill(); pen.restore(); }
        if (e > -0.12 && e < 0.4) for (let i = 0; i < 3; i++) { const q = seg(e, -0.12 + 0.03 * i, 0.34); line([[mix(60, 420, q), wick[1] - 70 + 46 * i], [mix(60, 420, q) + 110 * Math.sin(Math.PI * q), wick[1] - 70 + 46 * i]], 9, 1, '#fff', 0.5 * Math.sin(Math.PI * q)); }
      });
      return s;
    },

    // Coffee runs into the cup and it steams.
    cup(c) {
      const s = blank(c), t = c.t, at = c.hit.pour, full = c.hit.full, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 860, on = outCubic(seg(t, full - 0.05, full + 0.15)), k = ring(t - full, 3, 7), R = 196 * inn * (1 + 0.02 * k), rim = Y - 60 * inn, run = seg(t, at - 0.16, at), end = seg(t, full - 0.18, full), a = mix(rim + 40, 200, 1 - end), y0 = mix(180, rim + 30, end), y1 = mix(180, rim + 40, run);
      const jet = y1 - y0 > 4 ? [box(540, (y0 + y1) / 2, 15 + 2 * Math.sin(t * 40), (y1 - y0) / 2, 15, 1.7)] : [];
      s.bodies = [...jet, [540 + R * 1.02, Y + 14 * inn, 84 * inn, 84 * inn, 84 * inn, 34 * inn, 1.8 * on], cap(540, rim, R, 236 * inn, 1.8 * on, Math.PI, 0, 22), box(540, Y + 204 * inn, 270 * inn, 20, 20)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        { pen.save(); pen.globalAlpha = 0.5 * seg(t, 0.15, 0.35); pen.strokeStyle = on > 0.6 ? ON : '#fff'; pen.lineCap = 'round'; pen.lineWidth = 13; pen.beginPath(); pen.ellipse(540, rim, R * 0.80, 190 * inn, 0, Math.PI * 0.66, Math.PI * 0.88); pen.stroke(); pen.restore(); }
        words(c, t, 1215, 220); const g = t - full; if (g > 0) for (let j = -1; j < 2; j++) { const n = 22, u = outCubic(seg(g, 0.08 * (j + 1), 0.7 + 0.08 * (j + 1))), p = Array.from({ length: n }, (_, i) => { const v = i / (n - 1); return [540 + j * 92 + 22 * Math.sin(v * 6.5 - g * 3 + j), rim - 46 - 190 * v]; }); stroke(p, 17, u, LIT); }
      });
      return s;
    },

    // A waiter's dome is lifted: the word is served.
    cloche(c) {
      const s = blank(c), t = c.t, at = c.hit.lift, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), base = 1040, lift = 380 * spring(e + 0.05, 1.3, 0.7) - (e < 0 ? 10 * Math.sin(Math.PI * seg(e, -0.3, 0)) * -1 : 0), y = base - 26 - lift, R = 365 * inn, H = 300 * inn, a = -0.10 * outCubic(seg(e, 0, 0.4));
      const dome = cap(540, y, R, H, 1.8 * outCubic(seg(e, 0, 0.2)), a, 0, 20), kn = at_(540, y, a, 0, -H - 22 * inn), q = at_(540, y, a, 0, 4); s.bodies = [disc(kn[0], kn[1], 34 * inn, dome[6]), dome, box(q[0], q[1], R + 16, 17, 17, dome[6], a), box(540, base, 440 * inn, 20, 20)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, base - 130);
      stage(s, () => {
        { pen.save(); pen.globalAlpha = 0.55 * seg(t, 0.15, 0.35); pen.strokeStyle = e > 0.1 ? ON : '#fff'; pen.lineCap = 'round'; pen.lineWidth = 15; pen.translate(540, y); pen.rotate(a); pen.beginPath(); pen.ellipse(0, 0, R * 0.80, H * 0.78, 0, Math.PI * 1.10, Math.PI * 1.32); pen.stroke(); pen.beginPath(); pen.ellipse(0, 0, R * 0.80, H * 0.78, 0, Math.PI * 1.37, Math.PI * 1.40); pen.stroke(); pen.restore(); }
        const px = fit(c.word, 640, 210); if (e > -0.05) { pen.save(); pen.beginPath(); pen.moveTo(0, y + 30); pen.lineTo(1080, y + 30 - 108 * Math.tan(-a) * 0); pen.lineTo(1080, base - 14); pen.lineTo(0, base - 14); pen.clip(); type(c.word, 540, base - 36 - px * 0.36, px); pen.restore(); }
        if (c.sub) type(c.sub, 540, 1190, fit(c.sub, 780, 74), 1, 1, seg(t, 0.2, 0.4));
        burst(540, base - 130, e - 0.18, 380, 470, 14, 0.4, 13, w => Math.abs(Math.sin(w)) > 0.55);
      });
      return s;
    },

    // Two glasses are raised and clink.
    toast(c) {
      const s = blank(c), t = c.t, at = c.hit.clink, e = t - at, come = outCubic(seg(t, 0, 0.5)), push = inCubic(seg(e, -0.22, 0)), k = e > 0 ? ring(e, 3, 6) : 0, on = outCubic(seg(e, 0, 0.15)), B = [];
      const side = [-1, 1].map(d => { const lean = d * (-0.08 - 0.12 * push + 0.03 * k), x = 540 + d * (mix(620, 246, come) - 124 * push + 14 * Math.max(0, k)), y = 760 + 26 * Math.sin(Math.PI * seg(e, -0.5, -0.1)); return [x, y, lean, d]; });
      for (const [x, y, a] of side) { const p = v => at_(x, y, a, 0, v); B.push(box(...p(226), 15, 80, 10, 0, a), box(...p(302), 88, 13, 13, 0, a), cap(...p(-160), 96, 318, 0, a + Math.PI, 0, 14), cap(...p(-86), 70, 214, 1.0 + 0.9 * on, a + Math.PI, 0, 12)); }
      s.bodies = B; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 690);
      stage(s, () => {
        words(c, t, 1210, 230); burst(540, 580, e, 60, 190, 11, 0.36, 14, a => Math.sin(a) > 0.5);
        for (const [x, y, a, d] of side) for (let i = 0; i < 6; i++) { const v = (t * (0.5 + 0.3 * noise(i, d + 3)) + noise(i, 1)) % 1, p = at_(x, y, a, (noise(i, 2) - 0.5) * 60, mix(70, -70, v)); pen.save(); pen.globalAlpha = 0.85 * Math.sin(Math.PI * v) * come; pen.fillStyle = on > 0.5 ? '#ff0' : '#fff'; pen.beginPath(); pen.arc(p[0], p[1], 6 + 4 * noise(i, 4), 0, 7); pen.fill(); pen.restore(); }
      });
      return s;
    },

    // It rains; the umbrella opens and the word stays dry.
    umbrella(c) {
      const s = blank(c), t = c.t, at = c.hit.open, e = t - at, u = spring(e + 0.06, 1.7, 0.55), inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 790, R = mix(104, 400, u) * inn, H = mix(330, 262, u) * inn, on = 1.8 * outCubic(seg(e, 0, 0.2)), n = 5;
      s.bodies = [box(540, Y - H - 14, 9, 34, 9), box(540, Y + 33 * inn, 11, 183 * inn, 11), cap(540, Y, Math.max(20, R), H, on, 0, 0, 14)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 700);
      stage(s, () => {
        const px = fit(c.word, 720, 220); arc(540 - 40, Y + 228 * inn, 40, 0, Math.PI * 0.95, 22, '#fff', seg(t, 0.1, 0.25));
        rise(c.word, 540, 1160, px, t); if (c.sub) type(c.sub, 540, 1280, fit(c.sub, 700, 62), 1, 1, seg(t, 0.3, 0.5));
        for (let i = 1; i < n; i++) { const q = (i / n) * 2 - 1, p = Array.from({ length: 14 }, (_, j) => { const v = j / 13; return [540 + R * 0.985 * q * Math.sin(v * Math.PI / 2), Y - 4 - (H - 6) * Math.cos(v * Math.PI / 2)]; }); stroke(p, 5, seg(t, 0.15, 0.4), e > 0.05 ? ON : '#fff'); }
        const wet = seg(t, 0.1, 0.4); for (let i = 0; i < 46; i++) { const x = 20 + (i * 1040) / 45 + 14 * noise(i, 1), v = (t * (1.25 + 0.5 * noise(i, 2)) + noise(i, 3)) % 1, y0 = 330, dx = (x - 540) / Math.max(30, R), roof = Math.abs(dx) < 1 ? Y - H * Math.sqrt(1 - dx * dx) - 16 : 1390, y = y0 + v * 1090, dry = u > 0.5 ? roof : Math.abs(x - 540) < 70 ? roof : 1390; if (y > dry) continue; const l = Math.min(46, dry - y); line([[x, y], [x, y + l]], 9, 1, LIT, 0.62 * wet); if (dry < 1300 && dry - y < 60) for (const d of [-1, 1]) { const f = 1 - (dry - y) / 60; line([[x + d * 10, dry - 4], [x + d * (14 + 16 * f), dry - 10 - 16 * Math.sin(Math.PI * f)]], 7, 1, LIT, 0.55 * (1 - f)); } }
        pen.fillStyle = '#fff';
      });
      return s;
    },

    // The hourglass is turned over and the time runs again.
    hourglass(c) {
      const s = blank(c), t = c.t, at = c.hit.turn, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 780, a = Math.PI * spring(e + 0.1, 1.4, 0.68), z = 210 * inn, on = outCubic(seg(e, 0, 0.3)), run = clamp(seg(t, at + 0.35, c.D + 0.6)), up = v => at_(540, Y, a, 0, v);
      s.poly = [[-0.62, -1], [0.62, -1], [0.60, -0.62], [0.09, -0.06], [0.09, 0.06], [0.60, 0.62], [0.62, 1], [-0.62, 1], [-0.60, 0.62], [-0.09, 0.06], [-0.09, -0.06], [-0.60, -0.62]];
      s.bodies = [shape(540, Y, z, 22, 0, a), box(...up(-z - 34), 190 * inn, 24, 24, 1.8 * on, a), box(...up(z + 34), 190 * inn, 24, 24, 1.8 * on, a)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        words(c, t, 1205, 230); if (inn < 0.3) return; const show = seg(t, 0.12, 0.3), g = z / 210; pen.save(); pen.globalAlpha = show; pen.fillStyle = LIT; pen.translate(540, Y); pen.rotate(a); pen.scale(g, g);
        const half = v => v < 14 ? 13 : v < 130 ? mix(13, 124, (v - 14) / 116) : 128;   // how wide the glass is this far from its neck
        const lower = (level) => { pen.beginPath(); const y0 = 204, y1 = mix(204, 70, level); for (let q = y0; q >= y1; q -= 6) pen.lineTo(half(q), q); pen.quadraticCurveTo(0, y1 - 46 * Math.min(1, level * 3), -half(y1), y1); for (let q = y1; q <= y0; q += 6) pen.lineTo(-half(q), q); pen.closePath(); pen.fill(); };
        if (e < 0.3) lower(1); else { pen.save(); pen.rotate(Math.PI); pen.restore(); const left = 1 - run, top_ = mix(16, 150, left); pen.beginPath(); for (let q = 4; q <= top_; q += 6) pen.lineTo(half(q), q); for (let q = top_; q >= 4; q -= 6) pen.lineTo(-half(q), q); pen.closePath(); if (left > 0.02) pen.fill(); pen.save(); pen.rotate(Math.PI); if (e > 0.35) { pen.fillRect(-4, 0, 8, 200); lower(Math.max(0.03, run)); } pen.restore(); }
        pen.restore();
      });
      return s;
    },

    // Two days are torn off the calendar, the third one is the date.
    calendar(c) {
      const s = blank(c), t = c.t, old = c.list, hits = [c.hit.one, c.hit.two], inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 830, W = 350 * inn, H = 290 * inn, on = outCubic(seg(t, hits[1], hits[1] + 0.2)), gone = hits.map(h => Math.max(0, t - h + 0.04)), n = t < hits[0] - 0.04 ? 0 : t < hits[1] - 0.04 ? 1 : 2;
      const fall = gone.map((g, i) => ({ x: 540 + (i ? 1 : -1) * 520 * g, y: Y + 46 * inn - 260 * g + 2300 * g * g, a: (i ? 1 : -1) * (0.3 * Math.min(1, g * 9) + 1.5 * g) })), flying = fall.map((f, i) => ({ ...f, i })).filter(f => gone[f.i] > 0 && f.y < 1900);
      s.bodies = [box(540, Y, W, H, 54), ...flying.map(f => box(f.x, f.y, W - 26, H - 72, 30, 0, f.a)), box(540, Y - H + 52 * inn, W, 60 * inn, 50, 1.9), ...[-1, 1].map(d => box(540 + d * 190 * inn, Y - H - 14, 15, 52, 15, SOLID))]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        const y = Y + 62 * inn, say = [old[0], old[1], c.word], big = w => fit(w, 560, 270); type(say[n], 540, y, big(say[n]) * (n === 2 ? 1 + 0.10 * ring(t - hits[1], 3, 7) : 1), Math.min(1, inn), Math.min(1, inn), seg(t, 0.05, 0.2));
        for (const f of flying) { pen.save(); pen.translate(f.x, f.y); pen.rotate(f.a); pen.fillStyle = '#000'; pen.beginPath(); pen.roundRect(-W + 26, -H + 72, 2 * W - 52, 2 * H - 144, 30); pen.fill(); pen.fillStyle = '#fff'; type(say[f.i], 0, 16, big(say[f.i])); pen.restore(); }
        if (c.sub) rise(c.sub, 540, 1255, fit(c.sub, 820, 120), t - 0.1);
      });
      return s;
    },

    // Scissors cut the ribbon: open.
    ribbon(c) {
      const s = blank(c), t = c.t, at = c.hit.cut, e = t - at, Y = 850, come = outCubic(seg(t, 0.15, 0.6)), wide = e < 0 ? 0.42 * (0.35 + 0.65 * Math.sin(Math.PI * clamp(seg(t, 0.2, at) * 1.0))) * (1 - inCubic(seg(e, -0.16, 0))) : 0.02 + 0.30 * outCubic(seg(e, 0.1, 0.4)), py = Y + mix(700, 118, come) + 900 * inCubic(seg(e, 0.18, 0.8)), g = Math.max(0, e), edge = HALF[0] + 60, a = outCubic(seg(g, 0, 0.7)) * 1.15 + 0.08 * ring(g, 1.3, 2.2), L = edge / 2;
      s.poly = [[-0.08, 1.40], [-0.09, 1.00], [-0.15, 0.86], [-0.15, -0.45], [-0.09, -0.85], [0.0, -1.08], [0.09, -0.85], [0.15, -0.45], [0.15, 0.86], [0.09, 1.00], [0.08, 1.40]];
      const half = e < 0 ? [box(540, Y, edge, 46, 0.5, 1.9)] : [-1, 1].map(d => { const hinge = [540 + d * edge, Y], q = at_(...hinge, d * -a, -d * L, 0); return box(q[0], q[1], L - 4, 46, 8, 1.9, d * -a); }), p = [540, py];
      const sc = py < 1900 ? [-1, 1].flatMap(d => { const w = d * wide, b = at_(...p, w, 0, -118), h = at_(...p, w, d * -58, 134); return [[b[0], b[1], 150, 150, 7, 0, SOLID, 2, w], [h[0], h[1], 58, 72, 58, 22, 0, 1e-6, w - d * 0.2]]; }) : [];
      s.bodies = sc.length ? [sc[0], ...half, sc[1], sc[2], sc[3], disc(p[0], p[1], 17)] : half;   // one blade goes behind the ribbon, the other in front of it
      s.glass = [1, seg(t, 0, 0.12), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => { rise(c.word, 540, 560, fit(c.word, 860, 240), t); if (c.sub) type(c.sub, 540, 1290, fit(c.sub, 780, 66), 1, 1, seg(e, 0.5, 0.8)); for (const d of [0, Math.PI]) for (let i = -2; i <= 2; i++) { const a = d + i * 0.30, q = outCubic(seg(e, 0, 0.45)), m = r => [540 + Math.cos(a) * r, Y + Math.sin(a) * r]; if (e > 0 && e < 0.45) line([m(110 + 130 * q), m(110 + 130 * q + 44 * (1 - q))], 13 * (1 - q), 1, i % 2 ? undefined : LIT); } });
      return s;
    },

    // The word is crumpled into a ball and thrown in the bin.
    bin(c) {
      const s = blank(c), t = c.t, at = c.hit.crush, land = c.hit.land, crush = inOut(seg(t, at, at + 0.3)), fly = seg(t, at + 0.36, land), Y = 1165, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), k = ring(t - land, 3.4, 7), x = 540, y0 = 530, y = mix(y0, Y - 60, fly * fly) - 250 * Math.sin(Math.PI * Math.min(1, fly * 1.15)) * (fly < 0.87 ? 1 : 0), r = 88 * crush, open = seg(t, at, at + 0.25) * (1 - seg(t, land + 0.02, land + 0.16)), lid = [540 - 176 * inn, Y - 205 * inn], a = -1.15 * outCubic(open), m = at_(...lid, a, 176 * inn, 0), kn = at_(...lid, a, 176 * inn, -34 * inn);
      s.poly = [[-1, -0.96], [1, -0.96], [0.78, 1.1], [-0.78, 1.1]]; s.bodies = [...(crush > 0.35 && fly < 1 ? [0, 1, 2, 3].map(i => box(x + 13 * Math.cos(i * 2.2 + fly * 5), y + 13 * Math.sin(i * 2.2 + fly * 5), r * [0.80, 0.62, 0.86, 0.66][i], r * [0.62, 0.84, 0.56, 0.74][i], 9, SOLID, i * 0.55 + fly * 5)) : []), shape(540, Y + 8 * k, 152 * inn, 22, 1.8 * outCubic(seg(t, land, land + 0.15))), box(kn[0], kn[1], 44 * inn, 20 * inn, 16, 0, a), box(m[0], m[1], 196 * inn, 22 * inn, 20, 0, a)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        const px = fit(c.word, 860, 240); if (crush < 1) { pen.save(); pen.beginPath(); letters(c.word, 540, y0, px, (i, n, home) => ({ dx: (540 - home) * crush, dy: crush * 60 * (noise(i, 1) - 0.5) + (1 - outCubic(seg(t, 0.02 * i, 0.02 * i + 0.4))) * 70, turn: crush * 5 * (noise(i, 2) - 0.5), sx: 1 - 0.62 * crush, sy: 1 - 0.62 * crush, a: seg(t, 0.02 * i, 0.02 * i + 0.2) * (1 - seg(crush, 0.45, 0.8)) })); pen.restore(); }
        if (crush > 0.7 && fly < 1) {   // the folds of the crumpled paper
          pen.save(); pen.beginPath(); pen.rect(0, 0, 1080, Y - 150); pen.clip(); pen.translate(x, y); pen.rotate(fly * 5); const m = seg(crush, 0.7, 1), P = [[-46, -40], [4, -58], [52, -30], [58, 24], [14, 56], [-44, 44], [-60, 4]], q = [[-10, -14], [18, 10], [-14, 22]];
          for (const [a, b, c_, w] of [[P[0], P[1], q[0], 0.16], [P[2], P[3], q[1], 0.26], [P[4], P[5], q[2], 0.20], [q[0], q[1], q[2], 0.10], [P[6], q[0], q[2], 0.13]]) { pen.globalAlpha = m * w; pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.lineTo(...c_); pen.closePath(); pen.fill(); }
          pen.globalAlpha = m * 0.55; for (const l of [[P[0], q[0], P[1]], [P[2], q[1], P[3]], [P[4], q[2], P[5]], [q[0], q[1], q[2], q[0]], [P[6], q[2]]]) stroke(l, 4); pen.restore();
        }
        const b = seg(t, 0.2, 0.4); for (const d of [-1, 0, 1]) line([[540 + d * 74, Y - 74], [540 + d * 60, Y + 116]], 13, 1, '#fff', 0.8 * b); if (c.sub) type(c.sub, 540, 1340, fit(c.sub, 700, 56), 1, 1, seg(t, land + 0.1, land + 0.3));
      });
      return s;
    },
  };
});
