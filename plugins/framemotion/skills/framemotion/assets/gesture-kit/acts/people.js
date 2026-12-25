// Acts with people in them: a call, a voice, a signature, a vote. How an act is written: README.md, "A new act".
(window.GESTURE_MORE ??= []).push(tools => {
  const { FILM, CY, MID, HALF, COVER, clamp, seg, mix, outCubic, inCubic, inOut, spring, ring, pen, set_, width, fit, type, rise, stroke, blank, leave, arrive, grown, stage, LIT, LIT2, LIT3, ON, PLAIN, TIP, SOLID, cap, jigsaw, box, disc, hollow, heart, bubble, line, tick, arc, letters, mono, noise, spelled } = tools;
  const shape = (x, y, z, r, lit = 0, turn = 0) => [x, y, z, z, r, 0, lit, 2, turn];                  // the outline in s.poly
  const at_ = (x, y, a, dx, dy) => [x + Math.cos(a) * dx - Math.sin(a) * dy, y + Math.sin(a) * dx + Math.cos(a) * dy];   // a point fixed to a thing that is turned
  const words = (c, t, y = 1195, px = 240, later = 0) => { rise(c.word, 540, y, fit(c.word, 860, px), t); if (c.sub) type(c.sub, 540, y + 125, fit(c.sub, 780, 62), 1, 1, seg(t - later, 0.15, 0.4)); };
  const burst = (x, y, e, from, to, n = 10, long = 0.3, wide = 10, skip = () => false) => { if (e > 0 && e < long) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.3, r = mix(from, to, outCubic(e / long)); if (!skip(a)) line([[x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86], [x + Math.cos(a) * r, y + Math.sin(a) * r]], wide * (1 - e / long) + 1, 1, i % 2 ? LIT : '#fff'); } };
  return {
    // A pen signs on the dotted line.
    signature(c) {
      const s = blank(c), t = c.t, at = c.hit.sign, end = c.hit.done, u = seg(t, at, end), Y = 1100, inn = outCubic(seg(t, 0.05, 0.45)), away = inCubic(seg(t, end + 0.1, end + 0.5));
      const P = v => { const e = Math.min(1, v * 6), f = Math.pow(1 - v, 0.55); return [300 + 500 * v - 62 * Math.sin(v * 31.4 + 0.7) * f * e, Y - 34 - (104 * f + 12) * Math.sin(v * 31.4) * e - (v < 0.14 ? 60 * Math.sin(v / 0.14 * Math.PI) : 0)]; }, n = 150, tip = P(u), a = -0.52 + 0.05 * Math.sin(t * 21) * (u > 0 && u < 1 ? 1 : 0), off = [560 * (1 - inn) + 420 * away, 380 * (1 - inn) * -1 - 420 * away], X = tip[0] + off[0], Z = tip[1] + off[1] - (u <= 0 ? 60 * (1 - inCubic(seg(t, at - 0.15, at))) : 0), p = v => at_(X, Z, a, v, 0);
      s.poly = [[0.02, -0.02], [1, -0.40], [1, 0.40], [0.02, 0.02]]; s.bodies = away < 1 ? [shape(X, Z, 74, 3, 1.85, a), box(...p(225), 156, 31, 16, 0, a), box(...p(400), 26, 31, 14, 1.85, a)] : []; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 800, Y - 40);
      stage(s, () => {
        rise(c.word, 540, 570, fit(c.word, 860, 230), t); const g = outCubic(seg(t, 0, 0.45)); for (let i = 0; i < 31; i++) { const x = 170 + i * 25; if ((i + 1) / 31 > g) break; pen.beginPath(); pen.arc(x, Y + 40, 5.5, 0, 7); pen.fill(); }
        line([[172, Y - 34], [218, Y + 12]], 11, seg(t, 0.2, 0.3)); line([[218, Y - 34], [172, Y + 12]], 11, seg(t, 0.28, 0.38));
        if (u > 0) { const k = Math.ceil(n * u), q = Array.from({ length: k + 1 }, (_, i) => P(Math.min(u, i / n))); stroke(q, 13, 1, LIT); }
        if (c.sub) type(c.sub, 540, Y + 140, fit(c.sub, 780, 62), 1, 1, seg(t, 0.3, 0.5));
      });
      return s;
    },

    // A ball hops over the words: everyone sings.
    sing(c) {
      const s = blank(c), t = c.t, parts = c.list, hits = [c.hit.one, c.hit.two, c.hit.three, c.hit.four].slice(0, parts.length), Y = 930, px = fit(c.word, 880, 250), all = width(c.word, px), spot = []; let from = 0;
      for (const w of parts) { const i = Math.max(0, c.word.indexOf(w, from)), a = width(c.word.slice(0, i), px), b = width(c.word.slice(0, i + w.length), px); spot.push([540 - all / 2 + (a + b) / 2, i, i + w.length]); from = i + w.length; }
      const n = hits.filter(h => t >= h).length, r = 46, top = Y - px * 0.42 - r - 26, x0 = n ? spot[n - 1][0] : spot[0][0] - 190, next = hits[n], u = next === undefined ? 0 : seg(t, next - 0.38, next), inn = outCubic(seg(t, 0, 0.3)), last = hits[n - 1] ?? -9, done = n === hits.length ? t - last : 0, x = u > 0 ? mix(x0, spot[n][0], u) : x0, y = top - 200 * 4 * u * (1 - u) - (done > 0 ? 130 * Math.abs(Math.sin(done * 6.283 / 1.0)) * Math.exp(-1.1 * done) : 0), sq = 0.26 * Math.exp(-16 * (t - last)) * (u > 0.05 ? 0 : 1);
      s.bodies = [box(x, y + r * sq, r * (1 + 0.7 * sq) * inn, r * (1 - sq) * inn, r * inn, 1.9)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, x, top);
      stage(s, () => {
        letters(c.word, 540, Y, px, i => { const k = spot.findIndex(([, a, b]) => i >= a && i < b), e = k >= 0 ? t - hits[k] : -1; return { a: seg(t, 0.02 * i, 0.02 * i + 0.2) * (e >= 0 || k < 0 ? 1 : 0.32), dy: e > 0 ? 26 * Math.exp(-7 * e) * Math.sin(Math.min(1, e * 9) * Math.PI) : 0, ink: e >= 0 && (n - 1 === k) ? LIT : '#fff' }; });
        for (let k = 0; k < n + (u > 0 ? 1 : 0) && k < hits.length; k++) { const xa = k ? spot[k - 1][0] : spot[0][0] - 190, xb = spot[k][0], to = k < n ? 1 : u, gone = k < n ? seg(t - hits[k], 0.25, 0.8) : 0; for (let i = 0; i <= 12; i++) { const v = i / 12; if (v > to - 0.10) break; pen.save(); pen.globalAlpha = 0.5 * (1 - gone); pen.fillStyle = LIT; pen.beginPath(); pen.arc(mix(xa, xb, v), top - 200 * 4 * v * (1 - v), 7.5, 0, 7); pen.fill(); pen.restore(); } }
        if (c.sub) type(c.sub, 540, Y + 190, fit(c.sub, 780, 70), 1, 1, seg(t, 0.2, 0.4)); if (done > 0) for (const [i, d] of [[0, -1], [1, 1], [2, -1]]) { const e = seg(done, 0.08 * i, 0.08 * i + 0.9); if (e > 0 && e < 1) { const nx = x + d * (90 + 120 * e + 30 * i), ny = top - 60 - 180 * e - 40 * i; pen.save(); pen.globalAlpha = Math.sin(Math.PI * e); pen.fillStyle = '#fff'; pen.translate(nx, ny); pen.rotate(0.25 * Math.sin(e * 8 + i)); pen.beginPath(); pen.ellipse(0, 0, 21, 16, -0.35, 0, 7); pen.fill(); stroke([[17, -4], [17, -70], [42, -56]], 8); pen.restore(); } }
      });
      return s;
    },

    // A roller lays a coat of paint, the word stands on it.
    paint(c) {
      const s = blank(c), t = c.t, at = c.hit.roll, u = inOut(seg(t, at, at + 0.75)), Y = 850, H = 200, x0 = 70, x1 = 1010, inn = outCubic(seg(t, 0, 0.35)), away = inCubic(seg(t, at + 0.85, at + 1.3)), x = mix(x0 + 10, x1 - 30, u) + 500 * away - 260 * (1 - inn), k = 5 * Math.sin(u * 40) * (u > 0 && u < 1 ? 1 : 0);
      s.bodies = away < 1 ? [box(x + 40, Y + H + 50, 62, 13, 13), box(x, Y + H + 26, 13, 38, 13), box(x + 92, Y + H + 122, 13, 86, 13), box(x + 92, Y + H + 236, 27, 82, 25), box(x, Y + k * 0.3, 54, H + 14, 24, 1.9)] : []; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 900, Y);
      stage(s, () => {
        const px = fit(c.word, 780, 260), edge = mix(x0, x1, u); type(c.word, 540, Y, px, 1, 1, seg(t, 0.05, 0.3)); if (u <= 0) return;
        const wavy = []; for (let i = 0; i <= 40; i++) wavy.push([mix(x0, edge, i / 40), Y - H + 7 * (noise(i, 1) - 0.5) * 2]); for (let i = 0; i <= 14; i++) wavy.push([u < 1 ? edge : edge + 22 * (noise(i, 4) - 0.3), Y - H + (2 * H * i) / 14]); for (let i = 40; i >= 0; i--) wavy.push([mix(x0, edge, i / 40), Y + H + 7 * (noise(i, 2) - 0.5) * 2]); for (let i = 14; i >= 0; i--) wavy.push([x0 - 22 * (noise(i, 3) - 0.3), Y - H + (2 * H * i) / 14]);
        pen.save(); pen.beginPath(); wavy.forEach((q, i) => pen[i ? 'lineTo' : 'moveTo'](...q)); pen.closePath(); pen.clip(); pen.fillStyle = '#000'; pen.fillRect(0, Y - H - 40, 1080, 2 * H + 80); pen.fillStyle = LIT; pen.fillRect(0, Y - H - 40, 1080, 2 * H + 80); pen.fillStyle = ON; type(c.word, 540, Y, px); pen.restore();
        for (const [i, dx] of [[1, 210], [2, 470], [3, 760]]) { const e = seg(t, at + 0.35 + 0.0006 * dx, at + 1.7); if (e > 0 && dx < edge) { pen.fillStyle = LIT; const l = 84 * noise(i, 9) * outCubic(e) + 26 * e; pen.beginPath(); pen.roundRect(dx - 9, Y + H - 20, 18, l + 20, 9); pen.fill(); } } pen.fillStyle = '#fff';
        if (c.sub) type(c.sub, 540, 1300, fit(c.sub, 780, 66), 1, 1, seg(t, at + 1.2, at + 1.4));
      });
      return s;
    },

    // From here to there: a dot runs along its way and arrives.
    route(c) {
      const s = blank(c), t = c.t, go = c.hit.go, end = c.hit.there, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), in2 = clamp(spring(t - 0.12, 1.8, 0.62), 0.02, 2), u = inOut(seg(t, go, end)), e = t - end, A = [210, 990], B = [860, 720], on = outCubic(seg(e, 0, 0.15)), hop = 1 + 0.12 * ring(e, 3, 6);
      const P = v => { const a = 1 - v, C1 = [470, 1130], C2 = [500, 560]; return [a * a * a * A[0] + 3 * a * a * v * C1[0] + 3 * a * v * v * C2[0] + v * v * v * B[0], a * a * a * A[1] + 3 * a * a * v * C1[1] + 3 * a * v * v * C2[1] + v * v * v * B[1]]; }, far = mix(0.22, 0.80, u), d = P(far), R = 88 * in2 * hop, py = B[1] - 142 * in2 * hop;
      s.poly = [[-0.78, 0.50], [0.78, 0.50], [0, 1.52]]; s.bodies = [hollow(...A, 50 * inn, 22 * inn, 0), shape(B[0], py, R - 8, 8, 1.9 * on), disc(B[0], py, R, 1.9 * on)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, B[0], py);
      stage(s, () => {
        words(c, t, 1195, 230); const g = seg(t, 0.15, 0.5), n = 26; for (let i = 2; i < n - 1; i++) { const v = i / n, q = P(v), w = P(v + 0.014); if (v > g) break; line([q, w], 13, 1, v < far || e > 0 ? LIT : '#fff', v < far || e > 0 ? 1 : 0.4); }
        { const q1 = P(far - 0.02), q2 = P(far + 0.02), speed = Math.sin(Math.PI * seg(t, go, end)), z = 1.25 * inn; pen.save(); pen.translate(...d); pen.rotate(Math.atan2(q2[1] - q1[1], q2[0] - q1[0]) * 0.85); pen.scale(z, z); pen.translate(0, -10 - 2 * Math.abs(Math.sin(t * 24)) * speed);
          pen.fillStyle = '#000'; pen.beginPath(); pen.roundRect(-82, -68, 168, 96, 26); pen.fill(); pen.fillStyle = LIT; pen.beginPath(); pen.roundRect(-72, -58, 92, 66, 12); pen.fill(); pen.beginPath(); pen.moveTo(26, -40); pen.lineTo(50, -40); pen.quadraticCurveTo(58, -40, 63, -31); pen.lineTo(74, -13); pen.quadraticCurveTo(76, -9, 76, -4); pen.lineTo(76, 2); pen.quadraticCurveTo(76, 8, 70, 8); pen.lineTo(26, 8); pen.closePath(); pen.fill();   // a van
          pen.fillStyle = '#000'; pen.beginPath(); pen.moveTo(36, -32); pen.lineTo(49, -32); pen.lineTo(60, -13); pen.lineTo(36, -13); pen.closePath(); pen.fill(); for (const x of [-42, 44]) { pen.fillStyle = '#000'; pen.beginPath(); pen.arc(x, 9, 20, 0, 7); pen.fill(); pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(x, 9, 14.5, 0, 7); pen.fill(); pen.fillStyle = '#000'; pen.beginPath(); pen.arc(x, 9, 5, 0, 7); pen.fill(); } pen.restore(); for (let i = 0; i < 3; i++) line([[d[0] - 118 - 20 * i, d[1] - 52 + 24 * i], [d[0] - 118 - 20 * i - 46 * speed, d[1] - 52 + 24 * i]], 8, 1, LIT, 0.6 * speed); }
        pen.save(); pen.fillStyle = on > 0.5 ? ON : '#fff'; pen.beginPath(); pen.arc(B[0], py, 32 * in2 * hop, 0, 7); pen.fill(); pen.restore(); burst(B[0], py, e, 100, 180, 12, 0.35, 13);
      });
      return s;
    },

    // The phone rings; the call is taken.
    call(c) {
      const s = blank(c), t = c.t, at = c.hit.answer, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 760, ringing = e < 0 && (t % 0.9) < 0.55 ? Math.sin(t * 52) : 0, k = e < 0 ? 1 + 0.03 * ringing : 1 - 0.10 * Math.sin(Math.PI * seg(e, 0, 0.16)), R = 158 * inn * k, on = e < 0 ? 0 : 1.9 * outCubic(seg(e, 0, 0.12));
      s.bodies = [disc(540, Y, R, on)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      { const f = seg(e, -0.3, -0.08) * (1 - seg(e, 0.12, 0.3)); s.lens = [600 + 60 * (1 - f), Y + 66 + 70 * (1 - f), 58 - 8 * seg(e, -0.05, 0.02), 58 - 8 * seg(e, -0.05, 0.02)]; s.lensOpt = [s.lens[2], f, 1.05, -10]; s.lensLit = TIP; }
      stage(s, () => {
        const a = seg(t, 0.1, 0.25), turn = -0.78 + 0.13 * ringing + 1.0 * 0, z = inn * k; pen.save(); pen.globalAlpha = a; pen.translate(540 + 22 * inn, Y + 22 * inn); pen.rotate(turn); pen.scale(z, z); pen.strokeStyle = pen.fillStyle = on > 0.8 ? ON : '#fff'; pen.lineWidth = 34; pen.lineCap = 'butt'; pen.beginPath(); pen.arc(0, -62, 78, Math.PI * 0.12, Math.PI * 0.88); pen.stroke(); for (const d of [-1, 1]) { pen.save(); pen.translate(d * 70, -36); pen.rotate(d * -0.12); pen.beginPath(); pen.roundRect(-27, -33, 54, 54, 15); pen.fill(); pen.restore(); } pen.restore();
        if (e < 0.25) for (let i = 0; i < 2; i++) { const v = ((t * 1.1 + i / 2) % 1), q = (1 - v) * a * (1 - seg(e, 0, 0.25)) * 0.55; arc(540, Y, R + 26 + 130 * v, 0, 6.283, 9 * (1 - v) + 2, '#fff', q); }
        rise(c.word, 540, 1165, fit(c.word, 860, 230), t); const secs = Math.max(0, e), clock_ = '0:0' + Math.floor(secs); if (e < 0) { if (c.sub) type(c.sub, 540, 1300, fit(c.sub, 780, 66), 1, 1, seg(t, 0.2, 0.4)); } else { pen.fillStyle = LIT; mono(clock_, 540, 1300, 84); pen.fillStyle = '#fff'; }
      });
      return s;
    },

    // What is said into the microphone appears as words.
    voice(c) {
      const s = blank(c), t = c.t, at = c.hit.say, end = c.hit.said, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 720, say = seg(t, at, at + 0.1) * (1 - seg(t, end, end + 0.2)), on = 1.9 * say, n = [...c.word].length, loud = 1 + 0.03 * say * Math.sin(t * 30);
      s.bodies = [box(540, Y, 82 * inn * loud, 148 * inn * loud, 82 * inn, on)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        const a = seg(t, 0.1, 0.25); pen.save(); pen.globalAlpha = a; arc(540, Y + 34 * inn, 138 * inn, 0, Math.PI, 19); stroke([[540, Y + 172 * inn], [540, Y + 238 * inn]], 19); stroke([[540 - 74 * inn, Y + 244 * inn], [540 + 74 * inn, Y + 244 * inn]], 19);
        for (let i = 0; i < 3; i++) line([[540 - 34, Y - 62 + 40 * i], [540 + 34, Y - 62 + 40 * i]], 9, 1, on > 0.8 ? ON : '#fff', 0.7); pen.restore();
        for (let i = 0; i < 9; i++) for (const d of [-1, 1]) { const h = 9 + say * (28 + 100 * Math.abs(Math.sin(t * (7 + 1.7 * i) + i * 1.3 + d)) * Math.exp(-0.16 * i)) * inn, x = 540 + d * (206 + 34 * i); line([[x, Y + 10 - h / 2], [x, Y + 10 + h / 2]], 17, 1, say > 0.3 ? LIT : '#fff', a * (say > 0.3 ? 1 : 0.4)); }
        const px = fit(c.word, 860, 230), k = clamp(seg(t, at, end)) * n; letters(c.word, 540, 1175, px, i => { const v = seg(k, i, i + 1); return { a: v, dy: 30 * (1 - outCubic(v)) }; }); if (c.sub) type(c.sub, 540, 1300, fit(c.sub, 780, 62), 1, 1, seg(t, end + 0.1, end + 0.3));
      });
      return s;
    },

    // The picture slides out of the camera and slowly comes up.
    polaroid(c) {
      const s = blank(c), t = c.t, at = c.hit.shot, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 560, out = inOut(seg(e, 0.16, 0.95)), W = 268, H = 318, y = mix(Y - 80, 1015, out), swing = 0.05 * ring(e - 0.95, 1.4, 2.5), dev = outCubic(seg(e, 0.75, 1.7)), k = e > 0 ? 1 - 0.03 * Math.sin(Math.PI * seg(e, 0, 0.2)) : 1, sheet = (from, to, w, r, lit) => { const a = Math.max(from, Y - 120), b = Math.max(to, Y - 60), h = (b - a) / 2; return box(...at_(540, y, swing, 0, (a + b) / 2 - y), w, h, r, lit, swing); };   // what is still inside the camera is not there
      s.bodies = [...(e > 0.1 ? [sheet(y - H, y + H, W, 22, SOLID), sheet(y - H + 34, y + H - 130, W - 34, 12, 0.04 + 1.86 * dev)] : []), box(540 + 190 * inn, Y - 164 * inn, 48 * inn, 26 * inn, 14, 1.9 * (e > -0.08 && e < 0.12 ? 1 : 0)), box(540, Y, 330 * inn * k, 150 * inn * k, 48), disc(540, Y - 12, 104 * inn), disc(540, Y - 12, 62 * inn, 1.2), box(540 - 240 * inn, Y - 78 * inn, 36 * inn, 24 * inn, 12, SOLID)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; s.flash = Math.max(0, 1 - Math.abs(e) / 0.12) * 0.5; leave(s, c, 540, 960);
      stage(s, () => {
        if (e < 0.16) return; pen.save(); pen.beginPath(); pen.rect(0, Y + 160, 1080, 900); pen.clip(); pen.translate(540, y); pen.rotate(swing); type(c.word, 0, 258 - 8, fit(c.word, 460, 118));
        pen.globalAlpha = dev; pen.fillStyle = ON; pen.save(); pen.beginPath(); pen.roundRect(-W + 46, -H + 46, 2 * W - 92, 2 * H - 188, 8); pen.clip(); pen.beginPath(); pen.moveTo(-W, 200); pen.lineTo(-W, 90); pen.lineTo(-96, -76); pen.lineTo(10, 60); pen.lineTo(74, -8); pen.lineTo(W, 170); pen.lineTo(W, 200); pen.closePath(); pen.fill(); pen.beginPath(); pen.arc(112, -160, 40, 0, 7); pen.fill(); pen.restore(); pen.restore();
      });
      return s;
    },

    // A vote: one tap and the bars show who leads.
    poll(c) {
      const s = blank(c), t = c.t, at = c.hit.vote, e = t - at, pct = clamp(parseInt(c.sub) || 72, 1, 99), both = [[c.word, pct], [c.to, 100 - pct]], W = 430, H = 96, Y = i => 770 + i * 240, u = outCubic(seg(e, 0.08, 0.95)), press = Math.sin(Math.PI * seg(e, -0.06, 0.14));
      s.bodies = both.flatMap(([, p], i) => { const inn = clamp(spring(t - 0.08 * i, 1.8, 0.62), 0.02, 2), w = W * inn * (i ? 1 : 1 - 0.03 * press), f = Math.max(0, w * 2 * p / 100 * u); return [box(540, Y(i), w, H * Math.min(1, inn), 44), ...(f > 60 ? [box(540 - w + f / 2, Y(i), f / 2, H, 44, i ? SOLID : 1.9)] : [])]; }); s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 760, Y(0));
      { const f = seg(e, -0.35, -0.1) * (1 - seg(e, 0.15, 0.3)); s.lens = [760 + 80 * (1 - f), Y(0) + 40 + 90 * (1 - f), 62 - 8 * press, 62 - 8 * press]; s.lensOpt = [s.lens[2], f, 1.05, -10]; s.lensLit = TIP; }
      stage(s, () => both.forEach(([w, p], i) => { const px = fit(w, 520, 130), lead = !i && u > 0.35; pen.save(); pen.fillStyle = '#fff'; const x = 540 - W + 56 + width(w, px) / 2; if (lead) { const edge = 540 - W + 2 * W * p / 100 * u; pen.save(); pen.beginPath(); pen.rect(0, Y(i) - 120, edge, 240); pen.clip(); pen.fillStyle = ON; type(w, x, Y(i), px); pen.restore(); pen.save(); pen.beginPath(); pen.rect(edge, Y(i) - 120, 1080, 240); pen.clip(); type(w, x, Y(i), px); pen.restore(); } else type(w, x, Y(i), px, 1, 1, seg(t, 0.08 * i + 0.05, 0.08 * i + 0.25)); if (u > 0) { const n = Math.round(p * u) + '%'; pen.globalAlpha = seg(u, 0, 0.2); type(n, 540 + W - 46 - width('88%', 92) / 2, Y(i), 92); } pen.restore(); }));
      return s;
    },

    // The follow button is tapped and stays on.
    follow(c) {
      const s = blank(c), t = c.t, at = c.hit.tap, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), in2 = clamp(spring(t - 0.08, 1.8, 0.62), 0.02, 2), A = 660, Y = 1080, press = Math.sin(Math.PI * seg(e, -0.05, 0.13)), on = outCubic(seg(e, 0, 0.12)), k = 1 + 0.05 * ring(e, 3, 6), R = 172 * inn, badge = [540 + 122 * inn, A + 122 * inn], w = e < 0 ? c.word : c.to, px = fit(w, 640, 200), wide = mix(width(c.word, fit(c.word, 640, 200)), width(c.to, fit(c.to, 640, 200)), outCubic(seg(e, 0, 0.2))) / 2 + 92;
      s.bodies = [disc(540, A, R * k), disc(...badge, 54 * inn * (1 + 0.2 * Math.max(0, ring(e, 3, 6))), 1.9), box(540, Y, wide * in2 * (1 - 0.06 * press), 126 * in2 * (1 - 0.06 * press), 126, 1.9 * on)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      { const f = seg(e, -0.35, -0.1) * (1 - seg(e, 0.15, 0.3)); s.lens = [720 + 70 * (1 - f), Y + 56 + 90 * (1 - f), 60 - 8 * press, 60 - 8 * press]; s.lensOpt = [s.lens[2], f, 1.05, -10]; s.lensLit = TIP; }
      stage(s, () => {
        const a = seg(t, 0.12, 0.3); pen.save(); pen.globalAlpha = a; pen.beginPath(); pen.arc(540, A - 46 * inn, 54 * inn, 0, 7); pen.fill(); pen.beginPath(); pen.arc(540, A, Math.max(1, R * k - 26), 0, 7); pen.clip(); pen.beginPath(); pen.ellipse(540, A + 138 * inn, 104 * inn, 108 * inn, 0, 0, 7); pen.fill(); pen.restore();
        pen.save(); const [bx, by] = badge; pen.strokeStyle = ON; if (e < 0) { line([[bx - 22, by], [bx + 22, by]], 12, a, ON); line([[bx, by - 22], [bx, by + 22]], 12, a, ON); } else stroke([[bx - 22, by + 1], [bx - 6, by + 18], [bx + 24, by - 17]], 12, seg(e, 0, 0.18), ON); pen.restore();
        type(w, 540, Y, px, 1 - 0.05 * press, 1 - 0.05 * press, e < 0 ? seg(t, 0.12, 0.3) : seg(e, 0, 0.1)); if (c.sub) type(c.sub, 540, 1300, fit(c.sub, 780, 62), 1, 1, seg(t, 0.25, 0.45));
      });
      return s;
    },

    // It is loud, the word shakes; then the waves run back into the loudspeaker, a stroke goes through it and nothing moves any more.
    mute(c) {
      const s = blank(c), t = c.t, at = c.hit.mute, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 740, X = 400, loud = seg(t, 0.08, 0.35) * (1 - seg(e, -0.02, 0.12)), beat = Math.abs(Math.sin(t * 13)) * loud, press = Math.sin(Math.PI * seg(e, -0.05, 0.16)), z = 205 * inn * (1 + 0.05 * beat - 0.07 * press), u = outCubic(seg(e, 0, 0.2)), A = [X - 190, Y - 238], B = [X + 236, Y + 238], M = [(A[0] + mix(A[0], B[0], u)) / 2, (A[1] + mix(A[1], B[1], u)) / 2], turn = Math.atan2(B[1] - A[1], B[0] - A[0]), L = Math.hypot(B[0] - A[0], B[1] - A[1]) / 2 * u;
      s.poly = [[-0.86, -0.30], [-0.36, -0.30], [0.44, -0.86], [0.44, 0.86], [-0.36, 0.30], [-0.86, 0.30]];
      s.bodies = [shape(X, Y, z, 34 * inn, 1.85 * loud), ...(u > 0 ? [box(...M, L + 36, 40, 40, SOLID, turn), box(...M, L + 19, 23, 23, 1.9, turn)] : [])]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        for (let i = 0; i < 3; i++) {   // three waves; the outer one goes first
          const back = seg(e, 0.02 + 0.07 * (2 - i), 0.16 + 0.07 * (2 - i)), show = seg(t, 0.08 + 0.09 * i, 0.24 + 0.09 * i) * (1 - back); if (show <= 0) continue;
          const wob = 1 + 0.10 * Math.sin(t * 19 - i * 1.3) * loud, r = (170 + 104 * i) * wob * mix(1, 0.72, back), half = 0.66 * mix(0.35, 1, show); pen.save(); pen.globalAlpha = show; pen.lineCap = 'round'; pen.lineWidth = 34 * (1 - 0.35 * back); pen.strokeStyle = LIT; pen.beginPath(); pen.arc(X + 58, Y, r, -half, half); pen.stroke(); pen.restore();
        }
        const j = loud * 7; pen.save(); pen.translate(540 + j * Math.sin(t * 61), 1190 + j * Math.sin(t * 47 + 1)); pen.rotate(0.012 * loud * Math.sin(t * 53)); pen.translate(-540, -1190); words(c, t, 1190, 240); pen.restore();
      });
      return s;
    },

    // Rockets go up and burst into full, coloured flowers; their sparks droop, glitter and go out one by one.
    fireworks(c) {
      const s = blank(c), t = c.t, h = [c.hit.one, c.hit.two, c.hit.three], gap = h[1] - h[0];
      const shells = [   // when, where, how large, how many sparks, colours from the outside in
        [h[0], 330, 660, 300, 54, [LIT, LIT3, LIT2]], [h[0] + gap * 0.5, 850, 470, 170, 26, [LIT3, LIT3, LIT]], [h[1], 760, 640, 320, 58, [LIT2, LIT, LIT3]],
        [h[1] + gap * 0.5, 215, 480, 180, 28, [LIT3, LIT3, LIT2]], [h[2], 540, 700, 390, 84, [LIT, LIT3, LIT2]], [h[2] + gap * 0.75, 200, 900, 150, 24, [LIT2, LIT2, LIT]], [h[2] + gap, 890, 880, 160, 24, [LIT3, LIT3, LIT]]];
      const rand = (i, j) => { const x = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return x - Math.floor(x); };
      const kick = h.reduce((k, at) => k + (t > at ? Math.exp(-7 * (t - at)) * Math.sin((t - at) * 26) : 0), 0);
      s.glass = [1, 0, 1, 0]; s.box = [540, CY, 1080, 1140]; leave(s, c, 540, 700);
      stage(s, () => {
        shells.forEach(([at, x, y, R, n, hues], j) => {
          const e = t - at, big = n > 40, rise_ = big ? 0.5 : 0.36, up = seg(t, at - rise_, at);
          if (up > 0 && up < 1) {   // the rocket: a bright head, a tapering tail and a few sparks falling off it
            const q = v => [x + (540 - x) * 0.3 * (1 - v) + 7 * Math.sin(v * 15), mix(1075, y, 1 - (1 - v) * (1 - v))], show = seg(up, 0, 0.12);
            for (let i = 0; i < 12; i++) { const a = q(clamp(up - 0.030 * i)), b = q(clamp(up - 0.030 * (i + 1))); line([a, b], (big ? 17 : 12) * (1 - i / 13), 1, hues[0], show); }
            for (let i = 0; i < 6; i++) { const v = clamp(up - 0.10 - 0.07 * i), [a, b] = q(v); pen.fillStyle = hues[1]; pen.beginPath(); pen.arc(a + (rand(i, j) - 0.5) * 46, b + 30 * (up - v), 5.5 * (1 - i / 7) * show, 0, 7); pen.fill(); }
          }
          if (e <= 0 || e > 2.1) return;
          const halo = Math.exp(-3.4 * e) * 0.42, g = pen.createRadialGradient(x, y, 0, x, y, R * 1.15);   // the sky lights up
          g.addColorStop(0, hues[0]); g.addColorStop(1, '#000'); pen.save(); pen.globalAlpha = halo; pen.globalCompositeOperation = 'lighter'; pen.fillStyle = g; pen.beginPath(); pen.arc(x, y, R * 1.15, 0, 7); pen.fill(); pen.restore();
          for (let i = n - 1; i >= 0; i--) {
            const share = Math.sqrt((i + 0.6) / n), a = i * 2.39996 + j, r = R * share * (0.93 + 0.14 * rand(i, j)), life = 1.05 + 0.75 * rand(i + 9, j), old = e / life; if (old >= 1) continue;
            const at_ = q => { const v = r * (1 - Math.exp(-5.0 * q)); return [x + Math.cos(a) * v, y + Math.sin(a) * v + 120 * q * q * (0.7 + 0.6 * share)]; }, lag = 0.30 * Math.exp(-1.1 * e), w = (big ? 15 : 11) * (0.72 + 0.5 * rand(i, j + 5)) * (1 - old * old);
            const hue = hues[share > 0.74 ? 0 : share > 0.42 ? 1 : 2]; pen.fillStyle = hue;
            const path = Array.from({ length: 7 }, (_, k) => at_(Math.max(0, e - lag * k / 6))), left = [], right = [];
            path.forEach(([px, py], k) => { const [qx, qy] = path[Math.min(k + 1, 6)], [ox, oy] = path[Math.max(k - 1, 0)], dx = ox - qx, dy = oy - qy, m = Math.hypot(dx, dy) || 1, half = w * 0.5 * (1 - k / 6); left.push([px - dy / m * half, py + dx / m * half]); right.unshift([px + dy / m * half, py - dx / m * half]); });
            pen.beginPath(); [...left, ...right].forEach((p, k) => pen[k ? 'lineTo' : 'moveTo'](...p)); pen.closePath(); pen.fill();
            const [hx, hy] = path[0]; if (hy > 1062) continue; const star = old > 0.45 ? (0.5 + 0.5 * Math.sin(t * 34 + i * 2.1)) * 22 * (1 - seg(old, 0.75, 1)) * (big ? 1 : 0.7) : 0;   // in the end they glitter
            pen.beginPath(); pen.arc(hx, hy, w * 0.56, 0, 7); pen.fill();
            if (star > 3) { pen.beginPath(); for (let k = 0; k < 8; k++) { const z = k % 2 ? star * 0.26 : star, b = k * Math.PI / 4; pen[k ? 'lineTo' : 'moveTo'](hx + Math.cos(b) * z, hy + Math.sin(b) * z); } pen.closePath(); pen.fill(); }
          }
          if (e < 0.14) { const z = Math.sin(Math.PI * seg(e, 0, 0.14)) * R * 0.42; pen.fillStyle = hues[1]; pen.beginPath(); for (let k = 0; k < 24; k++) { const b = k * Math.PI / 12 + j, q = k % 2 ? z * 0.42 : z; pen[k ? 'lineTo' : 'moveTo'](x + Math.cos(b) * q, y + Math.sin(b) * q); } pen.closePath(); pen.fill(); }
        });
        pen.save(); pen.translate(540, 1200); pen.scale(1 + 0.05 * kick, 1 + 0.05 * kick); pen.translate(-540, -1200); pen.fillStyle = '#fff'; words(c, t, 1200, 240); pen.restore();
      });
      return s;
    },

    // A broken heart gets a plaster and beats again.
    mend(c) {
      const s = blank(c), t = c.t, at = c.hit.stick, e = t - at, inn = clamp(spring(t, 1.8, 0.62), 0.02, 2), Y = 740, beat = e > 0.1 ? 0.07 * Math.max(0, Math.sin((e - 0.1) * 9)) * Math.exp(-0.9 * e) : 0, z = 236 * inn * (1 + beat - 0.05 * Math.sin(Math.PI * seg(e, 0, 0.12))), on = 1.9 * outCubic(seg(e, 0.02, 0.22)), fly = inCubic(seg(e, -0.22, 0)), a = -0.62, show = seg(e, -0.24, -0.16), P = [mix(900, 540, fly), mix(380, Y - 10, fly)], big = 1 + 0.5 * (1 - fly);
      s.bodies = [...heart(540, Y, z, on), ...(show ? [box(...P, 158 * big, 50 * big, 48 * big, SOLID, a), box(...P, 54 * big, 38 * big, 10, -0.75, a)] : [])]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, Y);
      stage(s, () => {
        words(c, t, 1190, 230); const open = 1 - outCubic(seg(e, -0.02, 0.16)), q = z / 236, zig = [[0, -118], [34, -62], [-22, -8], [30, 50], [-14, 104], [4, 178]], show_ = seg(t, 0.15, 0.4);
        if (show_ > 0) { pen.save(); pen.translate(540, Y); pen.scale(q, q); pen.beginPath(); pen.rect(-300, -300, 600, 80 + 480 * show_); pen.clip(); pen.fillStyle = e > 0.05 ? ON : '#fff'; pen.beginPath(); const w = i => (3 + 19 * open) * (1 - i / 5.4); zig.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x - w(i), y)); [...zig].reverse().forEach(([x, y], i) => pen.lineTo(x + w(5 - i), y)); pen.closePath(); pen.globalAlpha = e > 0.05 ? 0.55 : 1; pen.fill(); pen.restore(); }
        if (show) { pen.save(); pen.translate(...P); pen.rotate(a); pen.scale(big, big); pen.fillStyle = '#000'; pen.beginPath(); pen.roundRect(-158, -50, 316, 100, 48); pen.fill(); pen.fillStyle = '#fff'; for (const d of [-1, 1]) for (let i = 0; i < 6; i++) { pen.beginPath(); pen.arc(d * (84 + 24 * (i % 3)), -14 + 28 * Math.floor(i / 3), 5.5, 0, 7); pen.fill(); } pen.restore(); }
      });
      return s;
    },

    // Two eyes squint at a blurred word; spectacles come down and it is sharp.
    glasses(c) {
      const s = blank(c), t = c.t, at = c.hit.on, e = t - at, Y = 760, down = clamp(spring(e + 0.12, 1.7, 0.6), 0, 1.2), y = mix(250, Y, down), show = outCubic(seg(t, 0.05, 0.3)) * (down > 0.02 ? 1 : outCubic(seg(t, 0.05, 0.3))), R = 178, dx = 218, on = 1.85 * outCubic(seg(e, 0, 0.15)), a = 0.10 * (1 - clamp(down)), p = (x, v) => at_(540, y, a, x, v);
      s.bodies = [...[-1, 1].map(d => box(...p(d * 420, -78), 38, 17, 16, on, a)), box(...p(0, -30), 50, 15, 15, on, a), ...[-1, 1].map(d => { const q = p(d * dx, 0); return [q[0], q[1], R, 158, 120, 26, on, 1e-6, a]; })]; s.glass = [1, show, 1.0, 0]; const soft = 1 - outCubic(seg(e, -0.02, 0.2)); leave(s, c, 540, 1160);
      stage(s, () => {
        const open = 0.16 + 0.84 * outCubic(seg(e, 0.0, 0.16)), blink = 1 - 0.95 * Math.sin(Math.PI * seg(e, 0.62, 0.76)), look = 26 * outCubic(seg(e, 0.12, 0.3)), g = seg(t, 0.05, 0.25); pen.save(); pen.globalAlpha = g; for (const d of [-1, 1]) { const x = 540 + d * dx; pen.beginPath(); pen.ellipse(x, Y + look, 50, Math.max(8, 62 * open * blink), 0, 0, 7); pen.fill(); if (open > 0.6 && blink > 0.5) { pen.fillStyle = '#000'; pen.beginPath(); pen.arc(x + 16, Y - 22 + look, 14, 0, 7); pen.fill(); pen.fillStyle = '#fff'; } if (e < 0.1) line([[x - 62, Y - 74 - d * 13], [x + 62, Y - 74 + d * 13]], 15, 1, '#fff', 1 - seg(e, 0, 0.1)); } pen.restore();
        const px = fit(c.word, 860, 240); if (soft > 0) { pen.save(); pen.filter = `blur(${(17 * soft).toFixed(1)}px)`; type(c.word, 540, 1175, px, 1, 1, seg(t, 0, 0.2)); pen.restore(); } else type(c.word, 540, 1175, px); if (c.sub) type(c.sub, 540, 1310, fit(c.sub, 780, 62), 1, 1, seg(e, 0.1, 0.3));
      });
      return s;
    },
  };
});
