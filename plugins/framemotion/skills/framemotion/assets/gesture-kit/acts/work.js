// Acts with things that work and move: a scale, a rocket, a battery, gears. How an act is written: README.md, "A new act".
(window.GESTURE_MORE ??= []).push(tools => {
  const { FILM, CY, MID, HALF, COVER, clamp, seg, mix, outCubic, inCubic, inOut, spring, ring, pen, set_, width, fit, type, rise, stroke, blank, leave, arrive, grown, stage, LIT, LIT2, LIT3, ON, PLAIN, TIP, SOLID, cap, jigsaw, wheel, box, disc, hollow, heart, bubble, line, tick, arc, letters, mono, noise, spelled } = tools;
  const shape = (x, y, z, r, lit = 0, turn = 0) => [x, y, z, z, r, 0, lit, 2, turn];                  // the outline in s.poly
  const at_ = (x, y, a, dx, dy) => [x + Math.cos(a) * dx - Math.sin(a) * dy, y + Math.sin(a) * dx + Math.cos(a) * dy];   // a point fixed to a thing that is turned
  const words = (c, t, y = 1195, px = 240, later = 0) => { rise(c.word, 540, y, fit(c.word, 860, px), t); if (c.sub) type(c.sub, 540, y + 125, fit(c.sub, 780, 62), 1, 1, seg(t - later, 0.15, 0.4)); };
  const burst = (x, y, e, from, to, n = 10, long = 0.3, wide = 10, skip = () => false) => { if (e > 0 && e < long) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.3, r = mix(from, to, outCubic(e / long)); if (!skip(a)) line([[x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86], [x + Math.cos(a) * r, y + Math.sin(a) * r]], wide * (1 - e / long) + 1, 1, i % 2 ? LIT : '#fff'); } };
  return {
    // Four cells light up one after another.
    battery(c) {
      const s = blank(c), t = c.t, hits = [c.hit.one, c.hit.two, c.hit.three, c.hit.four], inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 940, W = 330 * inn, H = 158 * inn, done = t - hits[3], k = 1 + 0.02 * ring(done, 3, 6), cw = 62 * inn;
      s.bodies = [box(540 + (W + 26) * k, Y, 26 * inn, 58 * inn, 16), box(540, Y, W * k, H * k, 52), ...hits.map((h, i) => { const u = clamp(spring(t - h + 0.04, 2.4, 0.5), 0, 1.3); return u > 0.02 ? box(540 + (i - 1.5) * 149 * inn, Y, cw * Math.min(u, 1.12), (H - 36) * Math.min(1, 0.5 + 0.5 * u), 22, 1.9) : null; }).filter(Boolean)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        rise(c.word, 540, 590, fit(c.word, 860, 240), t); const a = seg(t, 0.15, 0.3); hits.forEach((h, i) => { if (t < h) { pen.save(); pen.globalAlpha = 0.16 * a; pen.beginPath(); pen.roundRect(540 + (i - 1.5) * 149 - 62, Y - 122, 124, 244, 22); pen.fill(); pen.restore(); } });
        if (done > 0) { const b = spring(done, 2.2, 0.5); pen.save(); pen.translate(540, Y); pen.scale(b * 1.15, b * 1.15); pen.lineJoin = 'round'; pen.lineWidth = 34; pen.beginPath(); [[16, -92], [-52, 14], [-8, 14], [-18, 92], [52, -20], [8, -20]].forEach((p, i) => pen[i ? 'lineTo' : 'moveTo'](...p)); pen.closePath(); pen.strokeStyle = '#000'; pen.stroke(); pen.fillStyle = ON; pen.strokeStyle = ON; pen.lineWidth = 10; pen.stroke(); pen.fill(); pen.restore(); }
        if (c.sub) type(c.sub, 540, 1235, fit(c.sub, 780, 90), 1, 1, seg(done, 0.05, 0.25));
      });
      return s;
    },

    // The needle runs to the end of the dial and trembles there.
    gauge(c) {
      const s = blank(c), t = c.t, at = c.hit.max, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 930, R = 380 * inn, u = e < 0 ? inCubic(seg(t, at - 0.55, at)) * 0.94 + 0.05 * Math.sin(t * 9) * seg(t, 0.3, 0.5) * (1 - seg(t, at - 0.55, at - 0.3)) : 0.94 + 0.02 * Math.sin(e * 55) * (0.5 + 0.5 * Math.exp(-3 * e)), way = v => Math.PI * (1 + clamp(v, 0, 1)), a = way(0.03 + u), on = outCubic(seg(e, 0, 0.12));
      s.bodies = [cap(540, Y + 40, R, R, 0, 0, 0, 40), disc(540, Y - 14, 52 * inn, 1.9 * on)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y - 60);
      stage(s, () => {
        words(c, t, 1180, 230); const show = seg(t, 0.12, 0.3), q = R / 380, P = (v, r) => [540 + Math.cos(way(v)) * r * q, Y - 14 + Math.sin(way(v)) * r * q];
        const way_ = (v0, v1) => Array.from({ length: 40 }, (_, i) => P(mix(v0, v1, i / 39), 306)); line(way_(0.03, 0.97), 24, 1, '#fff', 0.16 * show); if (u > 0.01) line(way_(0.03, clamp(0.03 + u)), 24, 1, LIT, show);
        for (let i = 0; i <= 10; i++) { const v = 0.05 + 0.09 * i; line([P(v, 270), P(v, i % 5 ? 248 : 232)], i % 5 ? 9 : 14, 1, u + 0.03 >= v - 0.01 && u > 0.08 ? LIT : '#fff', show * (i % 5 ? 0.8 : 1)); }
        pen.save(); pen.globalAlpha = show; stroke([[540, Y - 14], [540 + Math.cos(a) * 206 * q, Y - 14 + Math.sin(a) * 206 * q]], 19); pen.restore();
      });
      return s;
    },

    // Two words are put on the scales and the first one outweighs the other.
    scales(c) {
      const s = blank(c), t = c.t, h1 = c.hit.one, h2 = c.hit.two, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), tilt = 0.20 * spring(t - h1, 1.1, 0.5) - 0.42 * spring(t - h2, 1.0, 0.45), P = [540, 600], L = 254, foot = 1190, on = outCubic(seg(t, h2, h2 + 0.15));
      const ends = [-1, 1].map(d => at_(...P, tilt, d * L * inn, 0)), pan = ends.map(([x, y]) => [x, y + 320 * inn]), W = 186, H = 74, drop = h => mix(-700, 0, inCubic(seg(t, h - 0.26, h)));
      const weights = [[1, h1, 0], [0, h2, 1.9 * on]].filter(([, h]) => t > h - 0.27).map(([i, h, lit]) => box(pan[i][0], pan[i][1] - 26 - H + drop(h), W, H, 30, i ? 0 : lit));
      s.bodies = [box(540, foot, 170 * inn, 20, 20), box(540, (P[1] + foot) / 2, 15, (foot - P[1]) / 2 * inn, 12), box(...P, (L + 24) * inn, 15, 15, 0, tilt), disc(...P, 38 * inn, 1.9 * on), ...pan.map(([x, y]) => box(x, y, 200 * inn, 17, 17)), ...weights]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, pan[0][0], pan[0][1] - 100);
      stage(s, () => {
        const a = seg(t, 0.12, 0.3); ends.forEach(([x, y], i) => { const top = pan[i][1] - 18; for (const d of [-1, 1]) { const q = 1; line([[x, y + 14], [x + d * 192 * q, top]], 6, 1, '#fff', 0.8 * a); } });
        const px = Math.min(fit(c.word, 330, 118), fit(c.to, 330, 118)); [[1, h1, c.to], [0, h2, c.word]].forEach(([i, h, w]) => { if (t < h - 0.27) return; const x = pan[i][0], y = pan[i][1] - 26 - H + drop(h); pen.save(); pen.fillStyle = '#000'; pen.beginPath(); pen.roundRect(x - W, y - H, 2 * W, 2 * H, 30); pen.fill(); pen.restore(); type(w, x, y, px); });
        if (c.sub) type(c.sub, 540, 1310, fit(c.sub, 780, 66), 1, 1, seg(t, 0.2, 0.4));
      });
      return s;
    },

    // The rocket shakes, lifts off and leaves its smoke.
    rocket(c) {
      const s = blank(c), t = c.t, at = c.hit.go, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), heat = seg(e, -0.5, 0), up = e > 0 ? 260 * e * e * 6 + 60 * e : 0, x = 540 + 7 * Math.sin(t * 71) * heat * (e > 0.5 ? 0 : 1), Y = 700 - up, z = 250 * inn, on = 1.8 * outCubic(seg(e, -0.1, 0.1));
      s.poly = [[0, -0.86], [0.09, -0.68], [0.165, -0.46], [0.205, -0.20], [0.205, 0.12], [0.13, 0.42], [-0.13, 0.42], [-0.205, 0.12], [-0.205, -0.20], [-0.165, -0.46], [-0.09, -0.68]];
      const there = Y > -500; s.bodies = there ? [...[-1, 1].map(d => box(x + d * 115 * inn, Y + 120 * inn, 40 * inn, 92 * inn, 36 * inn, on, -d * 0.42)), box(x, Y + 172 * inn, 54 * inn, 30 * inn, 14, 0), shape(x, Y, z, 0.17 * z, 0), disc(x, Y - 56 * inn, 52 * inn, SOLID), disc(x, Y - 56 * inn, 34 * inn, 1.9)] : []; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 720);
      stage(s, () => {
        words(c, t, 1215, 230); const base = 1030, f = heat * (0.82 + 0.18 * Math.sin(t * 60)); 
        pen.beginPath(); if (e > -0.3) for (let i = 0; i < 30; i++) { const b = -0.3 + 0.035 * (i % 15), u = seg(e, b, b + 1.1); if (u <= 0 || u >= 1) continue; const d = i % 2 ? 1 : -1, r = (22 + 44 * noise(i, 3)) * outCubic(Math.min(1, u * 2.5)) * (1 - inCubic(u)), px_ = 540 + d * (20 + 400 * outCubic(u) * (0.4 + 0.6 * noise(i, 4))), py_ = base + 26 - 60 * noise(i, 5) * u - r * 0.4; pen.moveTo(px_ + r, py_); pen.arc(px_, py_, r, 0, 7); }
        pen.save(); pen.globalAlpha = 0.20 * (1 - seg(e, 0.9, 1.4)); pen.fillStyle = '#fff'; pen.fill(); pen.restore();
        if (there && f > 0.02) for (const [w, l, ink] of [[58, 270, 0.5], [34, 170, 1]]) { const long_ = l * f * (e > 0 ? 1.35 : 0.8), y = Y + 204 * inn, long = Math.min(long_, Math.max(40, (w > 40 ? 1096 : 1056) - y)); pen.save(); pen.globalAlpha = ink; pen.fillStyle = LIT; pen.beginPath(); pen.moveTo(x - w, y); pen.quadraticCurveTo(x - w * 1.05, y + long * 0.45, x, y + long); pen.quadraticCurveTo(x + w * 1.05, y + long * 0.45, x + w, y); pen.closePath(); pen.fill(); pen.restore(); }
        pen.fillStyle = '#fff';
      });
      return s;
    },

    // A balloon takes the word up with it.
    balloon(c) {
      const s = blank(c), t = c.t, at = c.hit.lift, e = t - at, inn = clamp(spring(t, 1.6, 0.6), 0.02, 2), u = e < 0 ? 0 : 1 - Math.exp(-2.6 * e) * (1 + 1.6 * e), up = 250 * u, sway = 0.07 * Math.sin(t * 2.1) + 0.08 * Math.exp(-2 * Math.max(0, e)) * Math.sin(e * 5) * (e > 0 ? 1 : 0), X = 540 + 46 * Math.sin(t * 2.1) * u, Y = 720 - 0.62 * up, on = 1.9, r = 158 * inn, knot = at_(X, Y, sway, 0, r * 1.2);
      s.bodies = [box(knot[0], knot[1] - 4, 24 * inn, 14 * inn, 9, on, sway), cap(X, Y, r, r * 1.18, on, sway, 9e3, 0)]; s.glass = [16, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, X, Y);
      stage(s, () => {
        const px = fit(c.word, 800, 220), wy = 1240 - 0.72 * up + 14 * Math.sin(t * 2.6) * u, a = 0.045 * Math.sin(t * 2.1 + 0.6) * u, top = [540 + (X - 540) * 0.8, wy - px * 0.44], n = 18; 
        stroke(Array.from({ length: n }, (_, i) => { const v = i / (n - 1), slack = 34 * (1 - seg(e, -0.25, 0)); return [mix(knot[0], top[0], v) + slack * Math.sin(v * 6.283), mix(knot[1] + 12, top[1], v)]; }), 6, seg(t, 0.15, 0.4));
        pen.save(); pen.translate(540 + (X - 540) * 0.8, wy); pen.rotate(a); rise(c.word, 0, 0, px, t); pen.restore(); const g = seg(t, 0.1, 0.4); line([[540 - 470 * g, 1345], [540 + 470 * g, 1345]], 8, 1, '#fff', 0.35);
        line([[X - r * 0.52, Y - r * 0.55], [X - r * 0.36, Y - r * 0.82]], 17, seg(t, 0.2, 0.35), '#ff0', 0.8);
      });
      return s;
    },

    // Three pieces of a jigsaw lie ready, the last one is turned the right way round and pressed into its place.
    puzzle(c) {
      const s = blank(c), t = c.t, at = c.hit.fit, e = t - at, Y = 700, z = 142, come = outCubic(seg(t, 0.08, 0.5)), aim = inOut(seg(e, -0.62, -0.2)), push = inCubic(seg(e, -0.2, 0)), k = ring(e, 3.4, 7), lift_ = mix(1.10, 1, push), a = mix(0.42, 0, aim) + 0.03 * Math.sin(t * 2.4) * (1 - aim), px = mix(mix(1010, 800, come), mix(540 + z + 74, 540 + z, push), aim), py = mix(mix(330, 380, come) + 8 * Math.sin(t * 3), mix(Y - z - 74, Y - z, push), aim);
      const lit = i => 1.85 * outCubic(seg(e, 0.03 * i, 0.16 + 0.03 * i)), at4 = [[540 + z, Y - z], [540 + z, Y + z], [540 - z, Y + z], [540 - z, Y - z]], whole = 1 + 0.025 * k, on = ([x, y]) => [540 + (x - 540) * whole, Y + (y - Y) * whole];
      // sides: right, below, left, above
      const forms = [[1, 2, 0, 1], [1, 1, 2, 0], [0, 1, 1, 2], [2, 0, 1, 1]], inn = i => clamp(spring(t - 0.06 * i, 1.8, 0.62), 0.02, 2);
      s.bodies = [...[1, 2, 3].map(i => jigsaw(...on(at4[i]), z * inn(i - 1) * whole, 40, forms[i], lit(i))), jigsaw(...(e > 0 ? on(at4[0]) : [px, py]), z * (e > 0 ? whole : lift_ * inn(0)), 40, forms[0], e > 0 ? 1.85 : 1.9, e > 0 ? 0 : a)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => { words(c, t, 1195, 240); burst(540, Y, e, 400, 500, 20, 0.4, 15, a => Math.sin(a) > 0.55); });
      return s;
    },

    // Step by step a ball goes up to the top.
    steps(c) {
      const s = blank(c), t = c.t, hits = [c.hit.one, c.hit.two, c.hit.three, c.hit.four], floor = 1330, X = i => 540 + (i - 1.5) * 206, H = i => (110 + 118 * i) * clamp(spring(t - 0.05 * i, 1.8, 0.62), 0.05, 2), r = 50, n = hits.filter(h => t >= h).length, last = hits[n - 1] ?? 0, next = hits[n], u = next === undefined ? 0 : seg(t, next - 0.36, next), y0 = n ? floor - H(n - 1) - r : floor - r, x0 = n ? X(n - 1) : X(0) - 206, y1 = n < 4 ? floor - H(n) - r : 0, land = n ? Math.exp(-14 * (t - last)) * (1 - u) : 0;
      const x = u > 0 ? mix(x0, X(n), u) : x0, y = u > 0 ? mix(y0, y1, u) - 92 * 4 * u * (1 - u) * 0.75 : y0 + 0, sq = 0.24 * land, bounce = n === 4 ? 34 * Math.abs(Math.sin((t - last) * 9)) * Math.exp(-4 * (t - last)) : 0;
      s.bodies = [...hits.map((h, i) => box(X(i), floor - H(i) / 2, 99, H(i) / 2, 22, i < n ? (i === 3 ? 1.9 : 1.9 * Math.exp(-2.2 * (t - h)) + 0.0) : 0)), box(x, y + r * sq - bounce, r * (1 + sq * 0.7), r * (1 - sq), r, 1.9)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, X(3), floor - H(3) - r);
      stage(s, () => { const px = fit(c.word, 860, 210); rise(c.word, 540, 440, px, t); { const g = outCubic(seg(t, 0.35, 0.6)), won = n === 4 ? outCubic(seg(t - last, 0, 0.2)) : 0, fx = X(3) + 72, y0_ = floor - H(3), y1_ = y0_ - 190 * g, w = i => 7 * Math.sin(t * 7 - i * 1.4) * (0.4 + 0.6 * won); if (g > 0) { stroke([[fx, y0_], [fx, y1_]], 11); pen.save(); pen.globalAlpha = 0.35 + 0.65 * won; pen.fillStyle = won > 0.5 ? LIT : '#fff'; pen.beginPath(); pen.moveTo(fx - 3, y1_); pen.quadraticCurveTo(fx - 52, y1_ - 4 + w(1), fx - 112 * g, y1_ + 38 + w(2)); pen.quadraticCurveTo(fx - 52, y1_ + 58 + w(1), fx - 3, y1_ + 78); pen.closePath(); pen.fill(); pen.restore(); } } if (c.sub) type(c.sub, 110 + width(c.sub, fit(c.sub, 420, 62)) / 2, 640, fit(c.sub, 420, 62), 1, 1, seg(t, 0.2, 0.4)); });
      return s;
    },

    // A coin turns in the air and drops into the money pig; the pig jumps for joy.
    coin(c) {
      const s = blank(c), t = c.t, at = c.hit.drop, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), jump = Math.max(0, Math.sin(Math.PI * seg(e, 0.16, 0.52))) * 62, sq = 0.05 * ring(e - 0.12, 3, 6) * (e > 0.12 ? 1 : 0), X = 530, Y = 830 - jump, W = 262 * inn * (1 + sq), H = 196 * inn * (1 - sq), top = Y - H, show = outCubic(seg(t, 0.12, 0.4)), cy = e < -0.3 ? mix(260, 410, show) : mix(410, top + 160, inCubic(seg(e, -0.3, 0.12))), spin = e < -0.3 ? Math.cos((t - 0.1) * 5) : mix(Math.cos((at - 0.4) * 5), 0.999, seg(e, -0.3, -0.1)), r = 108, cw = Math.max(15, r * Math.abs(spin)), on = 1.85 * outCubic(seg(e, 0.1, 0.25)), leg = 74 * inn, q = inn;
      s.poly = [[-0.62, 0.55], [0.10, -0.66], [0.62, 0.42]];
      s.bodies = [...(e < 0.12 ? [box(X, cy, cw, r, cw, 1.9)] : []), ...[-1, 1].map(d => box(X + d * 128 * q, Y + H - 4 + 0.35 * jump, 44 * q, leg, 26 * q, on * 0.8)), shape(X + 118 * q, Y - H * 0.86, 78 * q, 30 * q, on * 0.8, 0.42), cap(X, Y, W, H, on, 0, 9e3, 0), shape(X + 44 * q, Y - H * 0.80, 80 * q, 30 * q, on, 0.10), box(X + W - 6 * q, Y + 14 * q, 46 * q, 62 * q, 34 * q, on)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, X, Y);
      stage(s, () => {
        const face = seg(t, 0.12, 0.3), ink = on > 0.6 ? ON : '#fff', wink = e > 0.15 ? 1 : 0; pen.save(); pen.globalAlpha = face; pen.fillStyle = ink; const ex = X + 152 * q, ey = Y - 46 * q;
        if (wink) line([[ex - 21, ey + 6], [ex - 10, ey - 7], [ex + 10, ey - 7], [ex + 21, ey + 6]], 11, 1, ink); else { pen.beginPath(); pen.arc(ex, ey, 18, 0, 7); pen.fill(); }
        for (const d of [-1, 1]) { pen.beginPath(); pen.ellipse(X + W - 6 * q + d * 15, Y + 14 * q, 7.5, 13, 0, 0, 7); pen.fill(); } line([[X - 74 * q, top + 34], [X - 40 * q, top + 25], [X - 4 * q, top + 22]], 13, 1, ink); pen.restore();
        const tail = Array.from({ length: 34 }, (_, i) => { const v = i / 33, w = v * 8.2; return [X - W + 8 - 84 * v - 24 * Math.sin(w), Y - 26 + 27 * (Math.cos(w) - 1) + 16 * v + 5 * Math.sin(t * 9) * v]; }); line(tail, 14, seg(t, 0.15, 0.4), on > 0.6 ? LIT : '#fff');
        if (e < 0.12 && cy < top - 20) { pen.save(); pen.beginPath(); pen.rect(0, 0, 1080, top + 8); pen.clip(); pen.translate(X, cy); pen.scale(Math.max(0.02, Math.abs(spin)), 1); pen.strokeStyle = ON; pen.lineWidth = 9; pen.beginPath(); pen.arc(0, 0, r - 25, 0, 7); pen.stroke(); pen.fillStyle = ON; pen.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, w = i % 2 ? 22 : 50; pen[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w, Math.sin(a) * w); } pen.closePath(); pen.fill(); pen.restore(); }
        words(c, t, 1205, 230); burst(X, 700, e - 0.1, 90, 230, 16, 0.4, 14, a => Math.sin(a) > -0.2);
      });
      return s;
    },

    // The word squats, takes the weight and stands up under it.
    lift(c) {
      const s = blank(c), t = c.t, down = c.hit.take, at = c.hit.up, e = t - at, px = fit(c.word, 720, 250), low = outCubic(seg(t, down - 0.25, down)), rise_ = spring(e + 0.2, 1.3, 0.55), sy = 1 - 0.40 * low * (1 - clamp(rise_, 0, 1.15)), base = 1290, top = base - px * 0.76 * sy, press = 250 * Math.max(0, rise_), come = outCubic(seg(t, 0.02, 0.4)), tremble = low * (1 - seg(e, -0.1, 0.1)) * 5 * Math.sin(t * 58), y = Math.min(mix(300, top - 40, seg(t, down - 0.25, down) ** 2), t < down ? 9999 : top - 40 - press + tremble), a = 0.03 * Math.sin(t * 23) * low * (1 - seg(e, 0, 0.2)), on = outCubic(seg(e, 0, 0.15)), Y = t < down ? mix(mix(180, 560, come), top - 40, inCubic(seg(t, down - 0.22, down))) : y, p = v => at_(540, Y, a, v, 0);
      s.bodies = [box(540, Y, 470, 15, 15, 0, a), ...[[262, 150], [330, 116], [388, 76]].flatMap(([x, h]) => [-1, 1].map(d => box(...p(d * x), 29, h, 22, 1.9 * on * (x < 300 ? 1 : 0.999), a)))]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        pen.save(); pen.translate(540, base); pen.scale(1 + 0.10 * (1 - sy), sy); type(c.word, 0, -px * 0.36, px, 1, 1, seg(t, 0, 0.2)); pen.restore();
        const arm = seg(e, -0.17, -0.03); if (arm > 0) for (const d of [-1, 1]) line([[540 + d * 128, Y + 24], [540 + d * 178, mix(top, Y, 0.45)], [540 + d * 150, top + 16]], 26, arm); if (c.sub) type(c.sub, 540, 420, fit(c.sub, 780, 62), 1, 1, seg(e, 0.15, 0.4));
      });
      return s;
    },

    // A seedling comes out of the ground and opens its leaves.
    sprout(c) {
      const s = blank(c), t = c.t, at = c.hit.grow, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), floor = 1010, u = inOut(seg(e, 0, 0.9)), top = floor - 20 - 420 * u, bend = v => 540 + 34 * Math.sin(v * 3.3) * v + 6 * Math.sin(t * 1.8) * v * u;
      s.poly = [[0, 0], [0.22, -0.26], [0.55, -0.40], [0.95, -0.40], [1.35, -0.24], [1.72, 0], [1.35, 0.14], [0.95, 0.22], [0.55, 0.20], [0.22, 0.12]]; const leaf = (v, d, w, big) => { const q = spring(e - 0.9 * v - 0.02, 1.8, 0.52); if (q < 0.03 || u < v) return null; const y = floor - 20 - 420 * v; return shape(bend(v), y, big * Math.max(0.05, q), 13, 1.85, d > 0 ? w : Math.PI - w); };
      s.bodies = [leaf(0.40, 1, -0.45, 86), leaf(0.52, -1, -0.50, 96), leaf(0.76, 1, -0.55, 82), leaf(0.985, -1, -0.95, 78), leaf(0.985, 1, -1.05, 84), cap(540, floor + 20, 210 * inn, 96 * inn, 0, 0, 0, 24)].filter(Boolean); s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 760);
      stage(s, () => { words(c, t, 1200, 230); if (u > 0) { pen.save(); pen.beginPath(); pen.rect(0, 0, 1080, floor - 70); pen.clip(); stroke(Array.from({ length: 20 }, (_, i) => { const v = (i / 19) * u; return [bend(v), floor - 20 - 420 * v]; }), 17, 1, LIT); pen.restore(); } });
      return s;
    },

    // The sun comes up over the horizon.
    sunrise(c) {
      const s = blank(c), t = c.t, at = c.hit.rise, e = t - at, line_ = 930, u = 1 - Math.pow(1 - seg(e, 0, 1.0), 3), R = 210, Y = mix(line_ + R + 30, line_ - 118, u), cut = line_ - 8 - Y;
      s.bodies = Y - R < line_ - 12 ? [cap(540, Y, R, R, 1.9, 0, Math.min(cut, R + 60), 5)] : []; s.glass = [1, 1, 1.0, 0]; leave(s, c, 540, Math.min(Y, line_ - 60));
      stage(s, () => {
        words(c, t, 1140, 230); const g = outCubic(seg(t, 0, 0.45)); line([[540 - 440 * g, line_ + 6], [540 + 440 * g, line_ + 6]], 17, 1);
        for (let i = 0; i < 9; i++) { const a = Math.PI * (1.06 + 0.88 * i / 8), q = spring(e - 0.35 - 0.03 * Math.abs(i - 4), 1.8, 0.55), r0 = R + 48, r1 = r0 + (74 + 9 * Math.sin(t * 4 + i * 2)) * Math.max(0, q), p = r => [540 + Math.cos(a) * r, Y + Math.sin(a) * r]; if (q > 0.02 && p(r0)[1] < line_ - 28) line([p(r0), p(r1)], 19, 1, LIT, seg(q, 0, 0.2)); }
      });
      return s;
    },

    // Two gears take hold of each other and run.
    gears(c) {
      const s = blank(c), t = c.t, at = c.hit.mesh, e = t - at, come = outCubic(seg(t, 0, 0.45)), push = inOut(seg(e, -0.2, 0)), Y = 830, z = 142, on = 1.85 * outCubic(seg(e, 0, 0.3)), D = 2 * z + 38, a = 0.10 + (e > 0 ? 2.4 * (e - 0.25 * (1 - Math.exp(-4 * e))) : 0), dx = D * 0.44, dy = D * 0.235, off = mix(560, 54, come) * (1 - push), one = [540 - dx - off * 0.88, Y + dy + off * 0.47 * 0], two = [540 + dx + off * 0.88, Y - dy], dir = Math.atan2(-2 * dy, 2 * dx), B = [];
      const gear = ([x, y], w, lit) => B.push(wheel(x, y, z, 36, 50, 8, lit, w));
      gear(one, dir + a, on); gear(two, dir + Math.PI + Math.PI / 8 - a, on); s.bodies = B; s.glass = [1, seg(t, 0, 0.12), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        words(c, t, 1215, 230);
      });
      return s;
    },

    // Red, amber, green: go.
    traffic(c) {
      const s = blank(c), t = c.t, h = [c.hit.red, c.hit.amber, c.hit.go], inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 750, now = t < h[1] ? 0 : t < h[2] ? 1 : 2, k = 1 + 0.07 * ring(t - h[now], 3, 7), lit = i => i === now && t >= h[0] ? 1.9 * outCubic(seg(t, h[i], h[i] + 0.1)) : 0;
      s.tint = t < h[0] ? c.accent : ['#ff3b30', '#ffb000', '#00b35a'][now]; s.accent = s.tint; s.bodies = [box(540, Y, 150 * inn, 348 * inn, 90 * inn), ...[0, 1, 2].map(i => disc(540, Y + (i - 1) * 212 * inn, 88 * inn * (i === now ? k : 1), lit(i) || SOLID * 0))]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y + 212);
      stage(s, () => { words(c, t, 1225, 220); });
      return s;
    },
  };
});
