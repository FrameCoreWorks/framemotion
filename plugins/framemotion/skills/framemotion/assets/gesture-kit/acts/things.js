// Acts with things: a plug, a magnet, a stamp, a target. How an act is written: README.md, "A new act".
(window.GESTURE_MORE ??= []).push(tools => {
  const { FILM, CY, MID, HALF, COVER, clamp, seg, mix, outCubic, inCubic, inOut, spring, ring, pen, set_, width, fit, type, rise, stroke, blank, leave, arrive, grown, stage, LIT, TIP, SOLID, box, disc, hollow, heart, bubble, line, tick, arc, letters, mono, noise, spelled } = tools;
  return {
    // A plug goes into its socket and the current runs through the letters.
    plug(c) {
      const s = blank(c), t = c.t, at = c.hit.in, Y = 990, come = outCubic(seg(t, 0.05, 0.5)), push = inCubic(seg(t, at - 0.22, at)), hit = t - at, k = ring(hit, 3.4, 7), x = mix(mix(-160, 250, come) - 34 * Math.sin(Math.PI * seg(t, at - 0.45, at - 0.2)), 452, push) + 7 * k, sx = mix(1240, 730, come) + 7 * k, on = outCubic(seg(hit, 0.02, 0.2)), side = 540 - HALF[0] - 80, end = 540 + HALF[0] + 80;
      s.bodies = [box((side + x - 90) / 2, Y, (x - 90 - side) / 2 + 20, 19, 19, 1.8 * on), box((sx + 140 + end) / 2, Y, (end - sx - 140) / 2 + 20, 19, 19, 1.8 * seg(hit, 0.1, 0.3)), box(x + 150, Y - 40, 72, 14, 10, SOLID), box(x + 150, Y + 40, 72, 14, 10, SOLID), box(x, Y, 122, 92, 40, 1.8 * on), box(sx + 6, Y, 154, 124, 52, 1.8 * on)];
      s.glass = [1, seg(t, 0.03, 0.13), 1.0, 0]; leave(s, c, 640, Y);
      stage(s, () => {
        const px = fit(c.word, 880, 270); letters(c.word, 540, 640, px, (i, n) => { const u = hit - 0.05 - 0.34 * i / n, glow = u > 0 ? Math.exp(-5 * u) : 0; return { a: Math.min(seg(t, 0.02 * i, 0.02 * i + 0.2), u > 0 ? 1 : 0.42), sy: 1 + 0.12 * glow, ink: glow > 0.35 ? LIT : '#fff' }; });
        pen.save(); pen.globalAlpha = come * (1 - push) * 0.9; for (const d of [-40, 40]) { pen.beginPath(); pen.roundRect(sx - 128, Y + d - 15, 30, 30, 12); pen.fill(); } pen.restore();
        if (hit > 0 && hit < 0.3) for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.3, r = 150 + 120 * outCubic(hit / 0.3); if (Math.abs(Math.cos(a)) > 0.93) continue; line([[565 + Math.cos(a) * r * 0.62, Y + Math.sin(a) * r * 0.9], [565 + Math.cos(a) * r * 0.82, Y + Math.sin(a) * r * 1.15]], 10 * (1 - hit / 0.3) + 1, 1, i % 2 ? LIT : '#fff'); }
      });
      return s;
    },

    // Letters lie about until the magnet is held up; they fly in and stick.
    magnet(c) {
      const s = blank(c), t = c.t, at = c.hit.pull, [x, y, inn] = grown(c, 540, 1130), z = Math.max(0.02, inn), n = [...c.word].length, land = i => at + 0.24 + 0.34 * (n > 1 ? Math.abs(i - (n - 1) / 2) / ((n - 1) / 2 || 1) : 0), shake = [...c.word].reduce((v, _, i) => v + ring(t - land(i), 5, 14), 0), on = seg(t, at - 0.1, at + 0.05);
      const m = [2, 3, 5, 7].find(k => n % k) || 11;   // a fixed way of mixing the letters up
      const X = x + 5 * shake, Y = y - 26 * inOut(seg(t, at - 0.35, at)) + 6 * shake;
      s.bodies = [[X, Y, 118 * z, 118 * z, 47 * Math.min(1, z), 0, 1.5 + 0.35 * on, 1, Math.PI, 78 * z, 78 * z], box(X - 118 * z, Y - 128 * z, 47 * z, 34 * z, 12, SOLID), box(X + 118 * z, Y - 128 * z, 47 * z, 34 * z, 12, SOLID)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 1130);
      stage(s, () => {
        const px = fit(c.word, 860, 300);
        letters(c.word, 540, 690, px, (i, _, home) => {
          const end = land(i), u = inCubic(seg(t, end - 0.3, end)), w = 1 - u, jit = seg(t, at - 0.35, end - 0.25) * w * 6, slot = (i * m + (m >> 1)) % n, lie = 540 + (slot + 0.5 - n / 2) * 900 / n, hit = ring(t - end, 4, 9);
          return { dx: w * (lie - home) + jit * Math.sin(t * 90 + i * 2), dy: w * ((slot % 2 ? 1 : -1) * (84 + 34 * noise(i, 2)) - 16) + 14 * hit, turn: w * (noise(i, 3) - 0.5) * 2.6, sx: 1 + 0.06 * hit, sy: 1 - 0.09 * hit, a: seg(t, 0.03 * i, 0.03 * i + 0.2) * mix(0.62, 1, u) };
        });
        if (on > 0) for (let i = 0; i < 3; i++) { const v = (t * 1.6 + i / 3) % 1; arc(X, Y - 150, 90 + 150 * v, -Math.PI * 0.78, -Math.PI * 0.22, 8, LIT, on * Math.sin(Math.PI * v) * (1 - seg(t, at + 0.8, at + 1.1))); }
      });
      return s;
    },

    // Every letter is a glass block that drops into its place.
    build(c) {
      const s = blank(c), t = c.t, list = spelled(c.word), n = list.length, d = Math.min(200, 900 / n), h = d * 0.46, floor = 930, { one, three } = c.hit, land = i => n > 1 ? mix(one, three, i / (n - 1)) : one, x = i => 540 + (i - (n - 1) / 2) * d, sure = i => outCubic(seg(t, three + 0.28 + 0.03 * i, three + 0.40 + 0.03 * i));
      const at = list.map((_, i) => { const e = t - land(i), u = seg(e, -0.36, 0); return { y: e < 0 ? mix(MID[1] - HALF[1] - 250, floor, u * u) : floor - 58 * Math.abs(Math.sin(e * 11)) * Math.exp(-7.5 * e), k: e > 0 ? 0.20 * Math.exp(-16 * e) * Math.cos(e * 30) : -0.06 * u, turn: e < 0 ? (noise(i) - 0.5) * 0.9 * (1 - u) : (noise(i) - 0.5) * 0.12 * Math.exp(-9 * e) }; });
      s.bodies = list.map((_, i) => box(x(i), at[i].y + h * at[i].k, h * (1 + at[i].k * 0.7), h * (1 - at[i].k), h * 0.30, 1.9 * sure(i) * (c.lit === false ? 0 : 1), at[i].turn)); s.glass = [1, 1, 1.0, 0]; leave(s, c, x(n - 1), floor);
      stage(s, () => { const px = d * 0.82; list.forEach((ch, i) => { pen.save(); pen.translate(x(i), at[i].y + h * at[i].k); pen.rotate(at[i].turn); type(ch, 0, -h * 0.05, Math.min(px, fit(ch, h * 1.4, px)), 1 + at[i].k * 0.7, 1 - at[i].k); pen.restore(); }); const u = seg(t, 0, 0.35); line([[540 - 470 * u, floor + h + 15], [540 + 470 * u, floor + h + 15]], 8, 1, '#fff', 0.55); if (c.sub) rise(c.sub, 540, floor + h + 120, fit(c.sub, 780, 78), t - three); }, true);
      return s;
    },

    // A paper plane draws back and shoots off, leaving a trail.
    send(c) {
      const s = blank(c), t = c.t, at = c.hit.send, [x0, y0, inn] = grown(c, 520, 960), z = Math.max(0.02, inn), draw_ = Math.sin(Math.PI * 0.5 * inOut(seg(t, at - 0.32, at - 0.03))) * (t < at ? 1 : 0), fly = seg(t, at, at + 0.62), way = v => { const u = v * v * (1.6 - 0.6 * v); return [520 - 48 * (1 - v) * (v > 0 ? 1 : 0) - 150 * Math.sin(Math.PI * u) + 980 * u, 960 + 40 * (1 - v) * (v > 0 ? 1 : 0) + 170 * Math.sin(Math.PI * Math.min(1, u * 1.35)) - 1330 * u]; };
      const p = fly > 0 ? way(fly) : [x0 - 48 * draw_, y0 + 40 * draw_ + 9 * Math.sin(t * 3.4)], q = way(Math.min(1, fly + 0.02)), head = fly > 0 ? Math.atan2(q[1] - p[1], q[0] - p[0]) + 0.73 : 0.05 * Math.sin(t * 3.4) - 0.10 * draw_, Z = 142 * z * (1 - 0.35 * fly);
      s.poly = [[1, -0.92], [-1, -0.16], [-0.26, 0.20], [0.12, 0.96]]; if (fly < 1) s.bodies = [[p[0], p[1], Z, Z, 13, 0, 1.75, 2, head]]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540 + HALF[0] - 90, 520);
      stage(s, () => {
        const px = fit(c.word, 860, 250); letters(c.word, 540, 640, px, (i, n) => { const v = seg(t, at + 0.26 + 0.14 * i / n, at + 0.5 + 0.14 * i / n); return { a: seg(t, 0.02 * i, 0.02 * i + 0.2), dy: 60 * (1 - outCubic(seg(t, 0.02 * i, 0.02 * i + 0.4))) - 26 * Math.sin(Math.PI * v), turn: -0.14 * Math.sin(Math.PI * v) }; });
        if (fly > 0) { pen.save(); pen.lineCap = 'round'; pen.lineWidth = 9; pen.strokeStyle = '#fff'; const m = 26; for (let i = 6; i < m; i++) { const v = i / m; if (v > fly - 0.13) break; const a = way(v), b = way(v + 0.42 / m); pen.globalAlpha = 0.85 * (1 - seg(t, at + 0.35 + v * 0.35, at + 0.8 + v * 0.35)); pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.stroke(); } pen.restore(); }
        if (fly < 1) { pen.save(); pen.translate(p[0], p[1]); pen.rotate(head); pen.fillStyle = '#000'; pen.beginPath(); s.poly.forEach(([a, b], i) => pen[i ? 'lineTo' : 'moveTo'](a * Z, b * Z)); pen.closePath(); pen.lineJoin = 'round'; pen.lineWidth = 26; pen.strokeStyle = '#000'; pen.fill(); pen.stroke(); pen.globalAlpha = 0.9; stroke([[Z * 0.66, -Z * 0.60], [-Z * 0.20, Z * 0.15]], 7 * Math.min(1, z)); pen.restore(); }
      });
      return s;
    },

    // A pin drops on the map and the ground answers with rings.
    pin(c) {
      const s = blank(c), t = c.t, at = c.hit.land, tip = 960, e = t - at, fall = e < 0 ? inCubic(seg(e, -0.38, 0)) : 1, lift = e < 0 ? mix(-(tip - MID[1] + HALF[1] + 330), 0, fall) : -46 * Math.abs(Math.sin(e * 9.5)) * Math.exp(-6 * e), sq = e > 0 ? 0.16 * Math.exp(-13 * e) * Math.cos(e * 26) : -0.06 * fall, R = 122, y = tip + lift;
      const cy = y - 246 * (1 - sq), rx = R * (1 + sq * 0.7), ry = R * (1 - sq);
      s.bodies = t > at - 0.4 ? [[540, cy, rx, ry, R, 0, 1.85], [540, cy, R * (1 - sq * 0.4) - 9, R, 9, 0, 1.85, 2, 0]] : []; { const L = (y - 9 - cy) / (R * (1 - sq * 0.4) - 9), h = 1 / L, w = Math.sqrt(1 - h * h); s.poly = [[-0.6, -0.4], [0.6, -0.4], [w, h], [0, L], [-w, h]]; } s.glass = [3, 1, 1.0, 0]; leave(s, c, 540, tip);
      stage(s, () => {
        pen.save(); const roads = [[[-1000, 1210], [250, 935], [540, 960], [2100, 520]], [[-60, -300], [330, 690], [250, 935], [560, 2200]], [[540, -300], [700, 640], [540, 960], [1000, 2200]], [[-1000, 520], [330, 690], [700, 640], [2100, 330]], [[700, 2200], [910, 1080], [870, 872], [1130, -300]]];
        roads.forEach((r, i) => line(r, i < 2 ? 30 : 18, outCubic(seg(t, 0.04 * i, 0.04 * i + 0.6)), '#fff', 0.15));
        if (HALF[0] > 560) for (const [from, to] of [[0, 330], [1080, 750]]) { const g = pen.createLinearGradient(from, 0, to, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(Math.min(from, to), -400, 330, 2600); }   // in a wide frame the map fades out instead of ending
        pen.restore();
        if (e > 0) for (let i = 0; i < 3; i++) { const v = seg(e, 0.13 * i, 0.13 * i + 0.95); if (v > 0 && v < 1) { pen.save(); pen.translate(540, tip); pen.scale(1, 0.36); arc(0, 0, 40 + 320 * outCubic(v), 0, 6.2832, 15 * (1 - v) + 2, LIT, 1 - v); pen.restore(); } }
        if (s.bodies.length) { pen.beginPath(); pen.ellipse(540, cy, rx * 0.40, ry * 0.40, 0, 0, 7); pen.fill(); }
        rise(c.word, 540, 1180, fit(c.word, 860, 230), t); if (c.sub) type(c.sub, 540, 1310, fit(c.sub, 780, 66), 1, 1, seg(e, 0.05, 0.3));
      }, true);
      return s;
    },

    // The hands run round and stop on the hour.
    clock(c) {
      const s = blank(c), t = c.t, at = c.hit.stop, [x, y, inn] = grown(c, 540, 780), z = Math.max(0.02, inn), e = t - at, run = 1 - Math.pow(1 - seg(t, 0.3, at), 2.4), swing = 0.10 * ring(e, 3.2, 6), min = run * 6 * Math.PI + swing, hour = run * Math.PI / 2, k = ring(e, 3, 6), R = 252 * z * (1 + 0.025 * k);
      s.bodies = [hollow(x, y, R, 38 * Math.min(1, z), 1.85 * outCubic(seg(e, 0, 0.14)))]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 780);
      stage(s, () => {
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = R - 66, q = i % 3 ? 16 : 34; line([[x + Math.sin(a) * r, y - Math.cos(a) * r], [x + Math.sin(a) * (r - q), y - Math.cos(a) * (r - q)]], i % 3 ? 8 : 12, seg(t, 0.1 + 0.02 * i, 0.2 + 0.02 * i), '#fff', i % 3 ? 0.6 : 1); }
        const hand = (a, l, w, ink) => stroke([[x - Math.sin(a) * 26 * z, y + Math.cos(a) * 26 * z], [x + Math.sin(a) * l * z, y - Math.cos(a) * l * z]], w, seg(t, 0.1, 0.35), ink); hand(hour, 96, 21, '#fff'); hand(min, 132, 14, '#fff'); pen.fillStyle = e > 0 ? LIT : '#fff'; pen.beginPath(); pen.arc(x, y, 19 * Math.min(1, z), 0, 7); pen.fill(); pen.fillStyle = '#fff';
        rise(c.word, 540, 1195, fit(c.word, 860, 240), t); if (c.sub) type(c.sub, 540, 1320, fit(c.sub, 780, 64), 1, 1, seg(e, 0.02, 0.25));
      });
      return s;
    },

    // A departure board: every tile turns over until its letter comes.
    flap(c) {
      const s = blank(c), t = c.t, list = spelled(c.word.toUpperCase()), n = list.length, land = c.hit.land, d = Math.min(172, 940 / n), w = d * 0.465, h = Math.min(170, d * 0.78), Y = 855, X = i => 540 + (i - (n - 1) / 2) * d, end = i => land - 0.09 * (n - 1 - i), ABC = 'AEKSZRTOMNLIPBUDWCGH';
      s.bodies = list.map((_, i) => { const inn = Math.max(0.02, spring(t - 0.025 * i, 2.2, 0.62)); return box(X(i), Y, w * inn, h * inn, 20 * Math.min(1, inn), t > end(i) ? 0.9 * Math.exp(-4 * (t - end(i))) : 0); }); s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, X(n - 1), Y);
      stage(s, () => {
        const px = Math.min(...list.map(ch => fit(ch, w * 1.45, h * 1.3)));
        list.forEach((goal, i) => {
          const left = (end(i) - t) * 13, step = Math.ceil(left), f = left <= 0 ? 1 : step - left, letter = k => k <= 0 ? goal : ABC[Math.floor(noise(i + 3, k) * ABC.length)], now = letter(step), old = letter(step + 1), show = seg(t, 0.08, 0.2); if (!show) return;
          const half = (ch, top, sy) => { pen.save(); pen.beginPath(); pen.rect(X(i) - w, top ? Y - h * sy : Y, 2 * w, h * sy); pen.clip(); pen.fillStyle = '#000'; pen.fillRect(X(i) - w, top ? Y - h * sy : Y, 2 * w, h * sy); pen.fillStyle = '#fff'; pen.translate(X(i), Y); pen.scale(1, sy); type(ch, 0, 0, px, 1, 1, show); pen.restore(); };
          half(now, true, 1); half(left <= 0 ? now : old, false, 1); if (left > 0) f < 0.5 ? half(old, true, Math.max(0.01, Math.cos(f * Math.PI))) : half(now, false, Math.max(0.01, -Math.cos(f * Math.PI)));
          pen.fillStyle = '#000'; pen.fillRect(X(i) - w, Y - 2.5, 2 * w, 5); pen.fillStyle = '#fff'; pen.save(); pen.globalAlpha = 0.22 * show; pen.fillRect(X(i) - w * 0.92, Y - 1, 1.84 * w, 2); pen.restore();
        });
        if (c.sub) rise(c.sub, 540, Y + h + 100, fit(c.sub, 780, 78), t - 0.2);
      });
      return s;
    },

    // Bars grow on the beat, the last one lights up and the arrow follows.
    chart(c) {
      const s = blank(c), t = c.t, hits = [0.12, c.hit.one, c.hit.two, c.hit.three, c.hit.top], tall = [0.24, 0.36, 0.50, 0.68, 1], floor = 1306, X = i => 540 + (i - 2) * 172, u = hits.map((h, i) => spring(t - h + 0.05, i === 4 ? 1.7 : 2.1, 0.52)), H = i => 26 + 440 * tall[i] * Math.max(0, u[i]);
      s.bodies = tall.map((_, i) => box(X(i), floor - H(i) / 2, 62, H(i) / 2, 24, i === 4 ? 1.9 * outCubic(seg(t, c.hit.top, c.hit.top + 0.15)) : 0)); s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, X(4), floor - H(4) + 60);
      stage(s, () => {
        rise(c.word, 540, 520, fit(c.word, 860, 220), t); const p = tall.map((_, i) => [X(i), floor - H(i) - 46]), v = outCubic(seg(t, c.hit.top + 0.05, c.hit.top + 0.45));
        if (v > 0) { const e = [p[3][0] + 0.36 * (p[4][0] - p[3][0]), p[3][1] + 0.62 * (p[4][1] - p[3][1]) - 24], line_ = Array.from({ length: 25 }, (_, i) => { const q = i / 24; return [mix(p[0][0], e[0], q), mix(p[0][1], e[1], Math.pow(q, 1.6))]; }), b = line_[22]; stroke(line_, 13, v); if (v > 0.9) { const a = Math.atan2(e[1] - b[1], e[0] - b[0]); stroke([[e[0] - 44 * Math.cos(a - 0.55), e[1] - 44 * Math.sin(a - 0.55)], e, [e[0] - 44 * Math.cos(a + 0.55), e[1] - 44 * Math.sin(a + 0.55)]], 13); } }
        if (c.sub) { const q = fit(c.sub, 300, 104), u = spring(t - c.hit.top - 0.3, 2.4, 0.5); type(c.sub, Math.min(X(4) + 40, 1010 - width(c.sub, q) / 2), 738, q, u, u, seg(t, c.hit.top + 0.28, c.hit.top + 0.38)); }
      });
      return s;
    },

    // The letters are dominoes: one push and the whole word goes over.
    domino(c) {
      const s = blank(c), t = c.t, at = c.hit.push, list = spelled(c.word), n = list.length, d = Math.min(136, 890 / (n + 2.06)), w = d * 0.86, h = d * 2.2, floor = 1010, x0 = 590 - (d * (n - 1) + h) / 2, rest = Math.acos(w / d * 0.98), gap = 0.075;
      const lean = i => { const e = t - at - gap * i, goal = i === n - 1 ? Math.PI / 2 : rest, long = i === n - 1 ? 0.26 : 0.17; if (e <= 0) return 0; const u = seg(e, 0, long); return goal * (u * u) + (e > long ? (i === n - 1 ? -0.14 : -0.03) * Math.abs(Math.sin((e - long) * 13)) * Math.exp(-7 * (e - long)) : 0); };
      const spot = list.map((_, i) => { const inn = clamp(spring(t - 0.03 * i, 2.2, 0.6), 0.02, 2), a = lean(i), H = h * inn, px = x0 + d * i + w / 2, cx = px + Math.cos(a) * (-w / 2) - Math.sin(a) * (-H / 2), cy = floor + Math.sin(a) * (-w / 2) + Math.cos(a) * (-H / 2); return [cx, cy, a, H]; });
      s.bodies = spot.map(([x, y, a, H], i) => box(x, y, w / 2, H / 2, w * 0.20, i === n - 1 ? 1.8 * outCubic(seg(t, at + gap * i + 0.24, at + gap * i + 0.36)) : 0, a)); s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; const [ex, ey] = spot[n - 1]; leave(s, c, ex, ey);
      const f = seg(t, at - 0.4, at - 0.2) * (1 - seg(t, at + 0.08, at + 0.25)); s.lens = [x0 - w / 2 - 66 + 40 * inCubic(seg(t, at - 0.16, at + 0.04)) - 26 * Math.sin(Math.PI * seg(t, at - 0.36, at - 0.1)), floor - h * 0.78, 52, 52]; s.lensOpt = [52, f, 1.08, -10]; s.lensLit = TIP;
      stage(s, () => { const px = Math.min(...list.map(ch => fit(ch, w * 0.74, h * 0.6))); spot.forEach(([x, y, a, H], i) => { pen.save(); pen.translate(x, y); pen.rotate(a); type(list[i], 0, 0, px, 1, H / h, seg(t, 0.03 * i, 0.03 * i + 0.15)); pen.restore(); }); const u = seg(t, 0, 0.35); line([[540 - 480 * u, floor + 14], [540 + 480 * u, floor + 14]], 8, 1, '#fff', 0.55); });
      return s;
    },

    // A stamp comes down hard and leaves its mark.
    stamp(c) {
      const s = blank(c), t = c.t, at = c.hit.hit, e = t - at, Y = 860, px = fit(c.word, 640, 210), W = Math.max(250, width(c.word, px) / 2 + 74), H = px * 0.5 + 62, lift = e < 0 ? mix(430, 0, inCubic(seg(e, -0.24, 0))) + 40 * outCubic(seg(t, 0.05, 0.4)) * (1 - seg(e, -0.24, 0)) * Math.sin(Math.PI * seg(e, -0.6, -0.2)) : 1750 * Math.pow(seg(e, 0.16, 0.62), 1.8), show = outCubic(seg(t, 0, 0.35)), y = Y - lift - (1 - show) * 700, k = e > 0 && e < 0.16 ? 1 - e / 0.16 : 0, tilt = -0.075, lean = tilt * (1 - clamp(lift / 500));
      const up = v => [540 + Math.sin(lean) * v, y - Math.cos(lean) * v], [bx, by] = up(0), [nx, ny] = up(H + 62), [kx, ky] = up(H + 226);
      s.bodies = y > MID[1] - HALF[1] - 560 ? [box(bx, by, W + 14, H + 14 - 10 * k, 46, 1.9, lean), box(nx, ny, 62, 96, 34, 1.9, lean), box(kx, ky, 126, 104, 100, 1.9, lean)] : []; s.glass = [46, 1, 1.0, 0]; if (e > 0) { s.spin = [540, Y, 0.012 * ring(e, 7, 9)]; s.wave = [540, Y, 1400 * e, 44 * Math.max(0, 1 - 2.4 * e)]; } leave(s, c, 540, Y);
      stage(s, () => {
        if (e < 0) return; pen.save(); pen.translate(540, Y); pen.rotate(tilt); pen.lineWidth = 17; pen.strokeStyle = LIT; pen.beginPath(); pen.roundRect(-W, -H, 2 * W, 2 * H, 40); pen.stroke(); pen.lineWidth = 6; pen.beginPath(); pen.roundRect(-W + 22, -H + 22, 2 * W - 44, 2 * H - 44, 24); pen.stroke(); type(c.word, 0, 0, px);
        pen.fillStyle = '#000'; for (let i = 0; i < 90; i++) { pen.globalAlpha = 0.75; pen.beginPath(); pen.arc((noise(i, 1) - 0.5) * 2 * W, (noise(i, 2) - 0.5) * 2 * H, 1 + 4 * noise(i, 3) ** 3, 0, 7); pen.fill(); } pen.restore();   // the ink did not take everywhere
        if (s.bodies.length) { pen.save(); pen.fillStyle = '#000'; pen.translate(bx, by); pen.rotate(lean); pen.beginPath(); pen.roundRect(-W - 14, -H - 14, 2 * W + 28, 2 * H + 28, 46); pen.fill(); pen.restore(); }   // still under the stamp
        if (c.sub) type(c.sub, 540, Y + H + 120, fit(c.sub, 780, 74), 1, 1, seg(e, 0.4, 0.65));
      });
      return s;
    },

    // An arrow flies in and stands shaking in the middle of the target.
    target(c) {
      const s = blank(c), t = c.t, at = c.hit.hit, [x, y, inn] = grown(c, 540, 780), z = Math.max(0.02, inn), e = t - at, k = ring(e, 3.4, 7), q = z * (1 + 0.035 * k), on = outCubic(seg(e, 0, 0.12));
      s.bodies = [hollow(x, y, 268 * q, 46 * Math.min(1, z)), hollow(x, y, 172 * q, 46 * Math.min(1, z)), disc(x, y, 76 * q, 1.0 + 0.9 * on)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; if (e > 0) s.wave = [540, 780, 1200 * e, 40 * Math.max(0, 1 - 2 * e)]; leave(s, c, 540, 780);
      stage(s, () => {
        rise(c.word, 540, 1210, fit(c.word, 860, 240), t); if (c.sub) type(c.sub, 540, 1325, fit(c.sub, 780, 62), 1, 1, seg(e, 0.05, 0.3));
        const u = seg(e, -0.17, 0); if (u <= 0) return; const far = e < 0 ? mix(1300, 0, u) : 0, a = -0.70 + (e > 0 ? 0.13 * Math.sin(e * 46) * Math.exp(-6 * e) : 0), dx = Math.cos(a), dy = Math.sin(a); pen.save(); pen.translate(x - dx * far * -1 * -1, y - dy * far); pen.rotate(a); stroke([[0, 0], [-330, 0]], 15); for (const d of [-1, 1]) { pen.beginPath(); pen.moveTo(-236, d * 9); pen.lineTo(-276, d * 44); pen.lineTo(-372, d * 44); pen.lineTo(-332, d * 9); pen.closePath(); pen.lineJoin = 'round'; pen.lineWidth = 7; pen.strokeStyle = '#fff'; pen.fill(); pen.stroke(); } pen.restore();
      });
      return s;
    },

    // A sign on its string swings round: the other side says something else.
    hang(c) {
      const s = blank(c), t = c.t, at = c.hit.turn, u = spring(t - at + 0.12, 1.25, 0.55), a = Math.PI * u, face = Math.cos(a), back = face < 0, nail = [540, 520], swing = 0.30 * Math.exp(-1.7 * t) * Math.cos(t * 4.4) + 0.10 * ring(t - at, 1.2, 2.2), W = 372, H = 176, L = 390, X = nail[0] + Math.sin(swing) * L * -1, Y = nail[1] + Math.cos(swing) * L, drop = outCubic(seg(t, 0, 0.3)), up = (1 - drop) * -500;
      s.bodies = [box(X, Y + up, Math.max(13, W * Math.abs(face)), H, 48, back ? 1.8 : 0, swing), disc(nail[0], nail[1] + up, 25)]; s.glass = [1, 1, 1.0, 0]; leave(s, c, 540, 910);
      stage(s, () => {
        pen.save(); pen.translate(0, up); pen.translate(nail[0], nail[1]); pen.rotate(swing); for (const d of [-1, 1]) stroke([[0, 22], [d * (W - 60) * face, L - H + 10]], 8);
        const w = back ? c.to : c.word; pen.translate(0, L); type(w, 0, 0, fit(w, 620, 210), Math.max(0.001, Math.abs(face)), 1); pen.restore();
      });
      return s;
    },
  };
});
