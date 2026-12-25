// Acts of a phone: what a finger does on a screen. How an act is written: README.md, "A new act".
(window.GESTURE_MORE ??= []).push(tools => {
  const { FILM, CY, MID, HALF, COVER, clamp, seg, mix, outCubic, inCubic, inOut, spring, ring, pen, set_, width, fit, type, rise, stroke, blank, leave, arrive, grown, stage, LIT, PLAIN, TIP, SOLID, box, disc, hollow, heart, bubble, line, tick, arc, letters, mono, noise, spelled } = tools;
  return {
    // A knob is dragged along its track to the end; the way behind it lights up.
    slide(c) {
      const s = blank(c), t = c.t, { grab, go } = c.hit, [x, y, inn] = grown(c, 540, 985), z = Math.max(0.02, inn), u = inOut(seg(t, grab, go)), done = outCubic(seg(t, go, go + 0.16)), hit = ring(t - go, 3.2, 7);
      const L = x - 326 * z, R = x + 326 * z, held = outCubic(seg(t, grab - 0.2, grab - 0.05)) * (1 - done), kx = mix(L, R, u) - 9 * Math.sin(Math.PI * seg(t, grab - 0.22, grab)) + 12 * hit, fast = Math.sin(Math.PI * u);
      s.bodies = [box(x + 5 * hit, y, 430 * z, 104 * z, 104)]; if (u > 0) s.bodies.push(box((x - 430 * z + kx + 104 * z) / 2, y, (kx - x + 534 * z) / 2, 104 * z, 104, 1.8));
      s.glass = [1, seg(t, 0, 0.1), 1.02, 0]; s.lens = [kx, y, (82 + 14 * fast) * z * (1 - 0.06 * held), (82 - 6 * fast) * z * (1 - 0.06 * held)]; s.lensOpt = [82, z > 0.1 ? 1 : 0, 1.02, -10]; s.lensLit = SOLID; leave(s, c, 540 + 326, 985);
      stage(s, () => {
        rise(c.word, 540, 690, fit(c.word, 860, 240), t);
        for (let i = 0; i < 4; i++) { const px = x + (-150 + i * 92) * z, pulse = 0.22 + 0.5 * Math.pow(Math.max(0, Math.sin(t * 7 - i * 0.9)), 3); line([[px, y - 24], [px + 24, y], [px, y + 24]], 10, 1, '#fff', pulse * seg(t, 0.3, 0.5) * (px > kx + 110 ? 1 : 0)); }
        if (done > 0) stroke([[kx - 29 * done, y + 1], [kx - 8 * done, y + 22 * done], [kx + 31 * done, y - 22 * done]], 15, 1, LIT); else line([[kx - 13, y - 28], [kx + 15, y], [kx - 13, y + 28]], 14, seg(t, 0.2, 0.4), LIT);
      });
      return s;
    },

    // The marks of a camera hunt, lock on the word, the shutter fires and the shot drops out like a print.
    focus(c) {
      const s = blank(c), t = c.t, { lock, snap } = c.hit, px = fit(c.word, 720, 260), w = width(c.word, px) / 2 + 78, h = px * 0.5 + 62, hunt = seg(t, 0.12, lock), on = t >= lock, soft = on ? 0 : 20 * (0.25 + 0.75 * Math.abs(Math.cos(hunt * 4.4))) * (1 - 0.75 * hunt);
      const z = on ? 1 - 0.045 * ring(t - lock, 4, 9) : 1.30 - 0.16 * Math.sin(hunt * 6) - 0.22 * inOut(hunt), after = seg(t, snap + 0.02, snap + 0.3), out = c.last ? 0 : seg(t, c.D - 0.42, c.D);
      s.flash = t >= snap ? 0.95 * Math.exp(-(t - snap) * 11) : 0;
      if (t >= snap) { const sh = outCubic(after) * (c.last ? 0 : 1); s.card = [30 * out, 2300 * out * out - 70 * Math.sin(Math.PI * Math.min(1, out * 2.2)), -0.05 * sh - 0.30 * out, 1 - 0.20 * sh]; }
      stage(s, () => {
        pen.save(); if (soft > 0.4) pen.filter = `blur(${(soft * pen.getTransform().a).toFixed(1)}px)`; type(c.word, 540, 855, px, 1, 1, seg(t, 0, 0.18)); pen.restore();
        if (t < snap) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = 540 + a * Math.min(w * z, 478), Y = 855 + b * h * z; line([[X - a * 74, Y], [X, Y], [X, Y - b * 74]], 13, seg(t, 0.05, 0.3), on ? LIT : '#fff'); }
        if (t < snap) { const k = on ? 1 : 0.5 + 0.5 * Math.sin(t * 20); pen.save(); pen.globalAlpha = k * seg(t, 0.1, 0.3); pen.fillStyle = on ? LIT : '#fff'; pen.beginPath(); pen.arc(540, 855 + h + 92, 13, 0, 7); pen.fill(); pen.restore(); }
      });
      return s;
    },

    // The red button turns from a disc into a square and the clock starts.
    record(c) {
      const s = blank(c), t = c.t, at = c.hit.rec, [x, y, inn] = grown(c, 540, 1080), z = Math.max(0.02, inn), press = Math.sin(Math.PI * seg(t, at - 0.1, at + 0.12)), u = spring(t - at, 2.6, 0.62), r = mix(98, 54, u) * z * (1 - 0.10 * press), beat = t > at ? Math.pow(Math.max(0, Math.cos((t - at) * Math.PI * 2 / 1.0)), 4) : 0;
      s.bodies = [hollow(x, y, 148 * z, 24 * Math.min(1, z)), box(x, y, r, r, mix(r, 17, clamp(u)), 1.7 + 0.25 * beat)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 1080);
      stage(s, () => {
        const px = fit(c.word, 860, 250), run = Math.max(0, t - at), go = seg(t, at, at + 0.15); rise(c.word, 540, 610, px, t);
        pen.save(); pen.globalAlpha = seg(t, 0.2, 0.4) * mix(0.5, 1, go); mono(`0:0${Math.floor(run) % 10}.${String(Math.floor(run * 100) % 100).padStart(2, '0')}`, 540, 825, 92); pen.restore();
        if (run > 0) { pen.save(); pen.globalAlpha = 0.25 + 0.75 * beat; pen.fillStyle = LIT; pen.beginPath(); pen.arc(320, 825, 19, 0, 7); pen.fill(); pen.restore(); }
      });
      return s;
    },

    // Play becomes pause, the bar runs, and the letters move with the beat.
    play(c) {
      const s = blank(c), t = c.t, at = c.hit.play, [x, y, inn] = grown(c, 540, 900), z = Math.max(0.02, inn), press = Math.sin(Math.PI * seg(t, at - 0.12, at + 0.12)), u = inOut(seg(t, at, at + 0.22)), run = c.last ? seg(t, at, at + 6) : seg(t, at, c.D - 0.36), line_ = outCubic(seg(t, 0.15, 0.5));
      const L = 540 - 400 * line_, R = 540 + 400 * line_, kx = mix(L, R, run), r = 142 * z * (1 - 0.08 * press);
      s.bodies = [disc(x, y, r, 1.5 * outCubic(seg(t, at, at + 0.15))), box(540, 1160, 400 * line_, 15, 15)]; if (run > 0) s.bodies.push(box((L + kx) / 2, 1160, (kx - L) / 2 + 15, 15, 15, 1.9)); s.bodies.push(disc(kx, 1160, 36 * line_, SOLID)); s.glass = [1, seg(t, 0, 0.1), 1.02, 0]; leave(s, c, 540 + 400, 1160);
      stage(s, () => {
        const px = fit(c.word, 860, 240); if (t < at) rise(c.word, 540, 600, px, t); else letters(c.word, 540, 600, px, i => ({ dy: -26 * Math.max(0, Math.sin((t - at) * 12.566 - i * 0.55)) * seg(t, at, at + 0.2) * (1 - (c.last ? 0 : seg(t, c.D - 0.4, c.D - 0.2))) }));
        const q = z * (1 - 0.08 * press), m = (a, b) => a.map((p, i) => [x + q * mix(p[0], b[i][0], u), y + q * mix(p[1], b[i][1], u)]);
        for (const [a, b] of [[[[-42, -64], [14, -32], [14, 32], [-42, 64]], [[-44, -56], [-14, -56], [-14, 56], [-44, 56]]], [[[13, -32.6], [70, 0], [70, 0], [13, 32.6]], [[14, -56], [44, -56], [44, 56], [14, 56]]]]) { pen.beginPath(); m(a, b).forEach((p, i) => pen[i ? 'lineTo' : 'moveTo'](...p)); pen.closePath(); pen.lineJoin = 'round'; pen.lineWidth = 9 * q; pen.strokeStyle = '#fff'; pen.fill(); pen.stroke(); }
      });
      return s;
    },

    // Two taps, and a glass heart fills with light and throws off small ones.
    like(c) {
      const s = blank(c), t = c.t, { one, two } = c.hit, [x, y, inn] = grown(c, 540, 950), soft = Math.sin(Math.PI * seg(t, one - 0.08, one + 0.2)), on = t - two, z = 176 * Math.max(0.02, inn) * (1 - 0.10 * soft - 0.14 * Math.sin(Math.PI * seg(on, -0.12, 0.05)) + 0.20 * ring(on, 2.5, 5)) * (1 + 0.035 * Math.pow(Math.max(0, Math.sin(on * 12.566)), 6) * (on > 0.6 ? 1 : 0));
      s.bodies = heart(x, y, z, 1.9 * outCubic(seg(on, 0, 0.1))); s.glass = [1, seg(t, 0, 0.1), 1.02, 0]; s.wave = [540, 950, 620 * Math.max(0, on), on > 0 ? 46 * Math.max(0, 1 - on * 1.5) : 0]; leave(s, c, 540, 950);
      stage(s, () => {
        rise(c.word, 540, 610, fit(c.word, 860, 240), t);
        if (on > 0) for (let i = 0; i < 13; i++) {
          const a = -Math.PI / 2 + ((i * 5) % 13 / 12 - 0.5) * 4.7 + (noise(i) - 0.5) * 0.2, v = 330 + 330 * noise(i, 1), g = on * (0.9 + 0.5 * noise(i, 2)), X = 540 + Math.cos(a) * v * (1 - Math.exp(-3 * g)) * 1.15, Y = 920 + Math.sin(a) * v * (1 - Math.exp(-3 * g)) - 90 * g + 220 * g * g, q = (17 + 20 * noise(i, 3)) * outCubic(seg(on, 0, 0.12)) * (1 - seg(g, 0.55, 1.0));
          if (q < 1) continue; pen.save(); pen.translate(X, Y); pen.rotate((noise(i, 4) - 0.5) * 1.2 * (1 + g)); pen.fillStyle = i % 3 ? LIT : '#fff'; pen.beginPath(); pen.moveTo(0, q); pen.bezierCurveTo(-q * 1.7, -q * 0.15, -q * 0.75, -q * 1.35, 0, -q * 0.45); pen.bezierCurveTo(q * 0.75, -q * 1.35, q * 1.7, -q * 0.15, 0, q); pen.fill(); pen.restore();
        }
      });
      return s;
    },

    // A finger runs along five glass stars and leaves them lit.
    rate(c) {
      const s = blank(c), t = c.t, { first, last } = c.hit, u = inOut(seg(t, first, last)), X = i => 540 + (i - 2) * 176, gap = (last - first) / 4, when = i => first + gap * 4 * (i === 0 ? 0 : i === 4 ? 1 : [0, 0.31, 0.5, 0.69][i]);
      s.poly = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.50 : 1, a = -Math.PI / 2 + i * Math.PI / 5; return [Math.cos(a) * r, Math.sin(a) * r]; });
      s.bodies = [0, 1, 2, 3, 4].map(i => { const inn = Math.max(0.02, spring(t - 0.06 - 0.05 * i, 2.2, 0.55)), on = t - when(i), z = 66 * inn * (1 + 0.28 * ring(on, 2.6, 6)); return [X(i), 930 - 16 * Math.sin(Math.PI * seg(on, 0, 0.22)), z, z, 14 * Math.min(1, inn), 0, 1.9 * outCubic(seg(on, 0, 0.1)), 2, 0.5 * ring(on, 1.8, 6)]; });
      s.glass = [1, seg(t, 0, 0.1), 1.02, 0]; const f = seg(t, first - 0.3, first - 0.1) * (1 - seg(t, last + 0.1, last + 0.25)); s.lens = [mix(X(0), X(4), u) + 10, 1068 - 20 * f, 44, 44]; s.lensOpt = [44, f, 1.1, -10]; s.lensLit = TIP; leave(s, c, X(4), 930);
      stage(s, () => { rise(c.word, 540, 650, fit(c.word, 860, 230), t); if (c.sub) type(c.sub, 540, 1150, fit(c.sub, 760, 78), 1, 1, seg(t, last, last + 0.25)); });
      return s;
    },

    // A message drops in from the top, its bell rings, a tap opens it.
    notify(c) {
      const s = blank(c), t = c.t, { land, tap } = c.hit, fall = spring(t - land + 0.26, 1.55, 0.58), y = mix(MID[1] - HALF[1] - 220, 830, fall), k = Math.sin(Math.PI * seg(t, tap - 0.08, tap + 0.16)), H = 142, W = 456 * (1 - 0.03 * k), ix = 540 - W + 128;
      s.bodies = [box(540, y, W, H * (1 - 0.05 * k) * (1 + 0.05 * Math.sin(Math.PI * clamp(fall)) * (fall < 1 ? 1 : 0)), 72), box(ix, y, 76 * (1 - 0.03 * k), 76 * (1 - 0.03 * k), 30, 1.8)]; s.glass = [1, 1, 1.0, 0]; leave(s, c, ix, 830);
      stage(s, () => {
        const left = ix + 116, max = 540 + 456 - 92 - left, big = Math.min(fit(c.word, max, 104), 104), ring_ = 0.55 * Math.sin((t - land) * 30) * Math.exp(-2.6 * Math.max(0, t - land)) * (t > land ? 1 : 0), show = seg(t, land - 0.1, land + 0.1);
        pen.save(); pen.globalAlpha = show; pen.textAlign = 'left'; set_(big); pen.fillText(c.word, left, y + (c.sub ? -34 : 0) + big * 0.34); if (c.sub) { const p = fit(c.sub, max, 56); set_(p); pen.globalAlpha = 0.86 * show; pen.fillText(c.sub, left, y + 52 + p * 0.34); } pen.restore();
        pen.save(); pen.translate(ix, y - 34); pen.rotate(ring_); pen.beginPath(); pen.moveTo(-38, 52); pen.bezierCurveTo(-24, 36, -28, 4, -24, -2); pen.bezierCurveTo(-18, -24, 18, -24, 24, -2); pen.bezierCurveTo(28, 4, 24, 36, 38, 52); pen.closePath(); pen.fill(); pen.beginPath(); pen.arc(-ring_ * 26, 60, 11, 0, Math.PI); pen.fill(); pen.beginPath(); pen.arc(0, -20, 7, 0, 7); pen.fill(); pen.restore();
      });
      return s;
    },

    // A question, three waiting dots, and the answer lights up.
    chat(c) {
      const s = blank(c), t = c.t, { wait, answer } = c.hit, ask = 0.08, one = fit(c.word, 640, 132), two = fit(c.to, 640, 132), w1 = Math.max(120, width(c.word, one) / 2 + 66), w2 = Math.max(120, width(c.to, two) / 2 + 66), a = spring(t - ask + 0.06, 2.1, 0.55), d = spring(t - wait, 2.4, 0.6), b = spring(t - answer, 2.3, 0.5), H = 100;
      const said = (side, w, y, u, lit) => { const h = H * Math.min(u, 1.1); return bubble(540 + side * (440 - Math.max(w * u, h)), y + H - h, Math.max(w * u, h), h, side, lit); };   // it grows out of its tail
      s.bodies = [...(a > 0.02 ? [said(-1, w1, 700, a, 0)] : []), ...(d > 0.02 ? [said(1, mix(140, w2, clamp(b, 0, 1.1)), 980, Math.min(1, d) * (1 + 0.04 * ring(t - answer, 2.6, 6)), 1.9 * outCubic(seg(t, answer, answer + 0.14)))] : [])];
      s.glass = [1, 1, 1.0, 0]; leave(s, c, 980 - w2, 980);
      stage(s, () => {
        type(c.word, 100 + w1, 700, one, 1, 1, seg(t, ask - 0.02, ask + 0.12)); if (t > answer) type(c.to, 980 - w2, 980 + 26 * (1 - outCubic(seg(t, answer, answer + 0.2))), two, 1, 1, seg(t, answer, answer + 0.14));
        else for (let i = 0; i < 3; i++) { pen.save(); pen.globalAlpha = seg(t, wait + 0.08, wait + 0.25) * (0.45 + 0.55 * Math.max(0, Math.sin((t - wait) * 11 - i * 1.0))); pen.beginPath(); pen.arc(980 - 140 + (i - 1) * 56, 980 - 16 * Math.max(0, Math.sin((t - wait) * 11 - i * 1.0)), 17, 0, 7); pen.fill(); pen.restore(); }
      });
      return s;
    },

    // Two fingers pull a small word large.
    stretch(c) {
      const s = blank(c), t = c.t, { pull, done } = c.hit, px = fit(c.word, 820, 330), half = width(c.word, px) / 2, u = seg(t, pull, done), e = inOut(u), snap = t > done ? 0.07 * ring(t - done, 2.6, 5) : 0, z = mix(0.40, 1, e) + snap, sx = z * (1 + 0.10 * Math.sin(Math.PI * u)), sy = z * (1 - 0.06 * Math.sin(Math.PI * u)), away = c.last ? 0 : inCubic(seg(t, c.D - 0.4, c.D));
      const [x, y, inn] = grown(c, 540, 855), f = Math.max(0.02, inn) * (1 - outCubic(seg(t, done + 0.05, done + 0.3))), dx = Math.min(half * sx + 34, 456), dy = px * 0.36 * sy + 70, r = 58 * f * (1 - 0.10 * seg(t, pull - 0.15, pull));
      s.bodies = [disc(x - dx * Math.min(1, inn), y + dy, r, TIP), disc(x + dx * Math.min(1, inn), y - dy, r, TIP)]; s.glass = [1, seg(t, 0, 0.1) * (f > 0.03 ? 1 : 0), 1.05, 0]; leave(s, c, 540, 855); s.ink = [0, 1 - away];
      stage(s, () => { type(c.word, 540, 855, px, sx * (1 + away), sy * (1 + away), seg(t, 0, 0.2)); if (f > 0.1) for (const d of [-1, 1]) { const X = 540 + d * (dx + 4), Y = 855 - d * dy, n = 66 * f; line([[X, Y], [X + d * n * 0.0, Y]], 1, 0); } });
      return s;
    },

    // A chip with the word is picked up and dropped into its place.
    drag(c) {
      const s = blank(c), t = c.t, { lift, drop } = c.hit, u = inOut(seg(t, lift, drop - 0.04)), up = outCubic(seg(t, lift - 0.25, lift - 0.05)) * (1 - outCubic(seg(t, drop - 0.06, drop + 0.04))), hit = t - drop, [x0, y0, inn] = grown(c, 540, 650), px = fit(c.word, 620, 165), W = Math.max(210, width(c.word, px) / 2 + 80), H = 128, k = ring(hit, 3, 6), sure = outCubic(seg(hit, 0, 0.14));
      const x = x0 + 120 * Math.sin(Math.PI * u), y = mix(y0 - 16 * up, 1085, u), lean = 0.13 * Math.sin(2 * Math.PI * u) * -1, z = Math.max(0.02, inn) * (1 + 0.07 * up);
      s.bodies = [box(x, y, W * z * (1 + 0.03 * k), H * z * (1 - 0.06 * k), 128, 1.9 * sure, lean)]; s.glass = [1, seg(t, 0, 0.1), 1.02, 0]; leave(s, c, 540, 1085);
      const f = seg(t, lift - 0.35, lift - 0.15) * (1 - seg(hit, 0.05, 0.2)); s.lens = [x + W * 0.80, y + H * 0.98, 56, 56]; s.lensOpt = [56, f, 1.08, -10]; s.lensLit = TIP;
      stage(s, () => {
        const near = seg(u, 0.35, 0.9), g = 24 + 12 * near + 20 * Math.max(0, k); pen.save(); pen.globalAlpha = seg(t, 0.1, 0.35) * mix(0.55, 1, near) * (1 - 0.0 * sure); pen.strokeStyle = sure > 0 ? LIT : '#fff'; pen.lineWidth = 9; pen.lineCap = 'round'; if (!sure) { pen.setLineDash([26, 26]); pen.lineDashOffset = -t * 60; } pen.beginPath(); pen.roundRect(540 - W - g, 1085 - H - g, 2 * (W + g), 2 * (H + g), H + g); pen.stroke(); pen.restore();
        if (c.sub) type(c.sub, 540, 1085, fit(c.sub, 2 * W - 90, 74), 1, 1, 0.6 * seg(t, 0.15, 0.4) * (1 - near));
        pen.save(); pen.translate(x, y); pen.rotate(lean); type(c.word, 0, 0, px * Math.min(1.2, z), 1, 1, seg(t, 0.08, 0.25)); pen.restore();
      });
      return s;
    },

    // A bar loads in fits and starts; at a hundred it curls into a tick.
    load(c) {
      const s = blank(c), t = c.t, { done } = c.hit, [x, y, inn] = grown(c, 540, 930), z = Math.max(0.02, inn), v = seg(t, 0.35, done), f = clamp(0.30 * inOut(seg(v, 0, 0.28)) + 0.12 * inOut(seg(v, 0.34, 0.5)) + 0.38 * inOut(seg(v, 0.52, 0.8)) + 0.20 * inCubic(seg(v, 0.86, 1))), fold = spring(t - done - 0.02, 1.9, 0.62), W = mix(430, 128, clamp(fold, 0, 1.05)) * z, H = mix(62, 128, clamp(fold, 0, 1.12)) * z;
      s.bodies = [box(x, y, W, H, 200)]; const right = x - W + 2 * W * f; if (f > 0.001) s.bodies.push(box((x - W + Math.max(right, x - W + 2 * Math.min(H, W))) / 2, y, (Math.max(right, x - W + 2 * Math.min(H, W)) - x + W) / 2, H, 200, 1.85)); s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 930);
      stage(s, () => { rise(c.word, 540, 640, fit(c.word, 860, 230), t); if (fold > 0.2) tick(540, 930, 96, outCubic(seg(t, done + 0.12, done + 0.36))); pen.save(); pen.globalAlpha = seg(t, 0.2, 0.4) * (1 - seg(t, done + 0.02, done + 0.14)); mono(`${Math.round(100 * f)}%`, 540, 1120, 140); pen.restore(); });
      return s;
    },

    // Plus is pressed three times and the number climbs.
    add(c) {
      const s = blank(c), t = c.t, hits = [c.hit.one, c.hit.two, c.hit.three], [x, y, inn] = grown(c, 540, 950), z = Math.max(0.02, inn), k = hits.reduce((v, h) => v + Math.sin(Math.PI * seg(t, h - 0.07, h + 0.15)), 0), pop = hits.reduce((v, h) => v + ring(t - h, 2.8, 7), 0), at = hits.reduce((v, h) => v + clamp(spring(t - h, 2.6, 0.7), 0, 1.05), 0), from = c.first ?? 0;
      s.bodies = [box(x, y, 152 * z * (1 + 0.02 * pop), 146 * z * (1 + 0.05 * pop), 62), disc(x - 306 * z, y, 104 * z), disc(x + 306 * z, y, 104 * z * (1 - 0.12 * k), 1.5 + 0.4 * k)]; s.glass = [1, seg(t, 0, 0.1), 1.02, 0]; leave(s, c, 540 + 306, 950);
      stage(s, () => {
        rise(c.word, 540, 640, fit(c.word, 860, 230), t); const q = Math.min(1, z), a = seg(t, 0.12, 0.3);
        pen.save(); pen.globalAlpha = a; stroke([[x - 306 * z - 38, y], [x - 306 * z + 38, y]], 17); const r = 40 * (1 - 0.12 * k); stroke([[x + 306 * z - r, y], [x + 306 * z + r, y]], 17); stroke([[x + 306 * z, y - r], [x + 306 * z, y + r]], 17);
        pen.beginPath(); pen.roundRect(x - 140 * q, y - 104 * q, 280 * q, 208 * q, 40); pen.clip(); const low = Math.floor(at); for (const n of [low, low + 1]) type(String(from + n), x, y + (n - at) * 230, 196, 1, 1, 1 - seg(Math.abs(n - at), 0.35, 0.8)); pen.restore();
      });
      return s;
    },

    // Three sliders are set one after another and the word comes right.
    tune(c) {
      const s = blank(c), t = c.t, hits = [c.hit.one, c.hit.two, c.hit.three], u = hits.map(h => spring(t - h + 0.12, 2.0, 0.62)), rows = [850, 990, 1130], from = [0.16, 0.86, 0.30], to = [0.66, 0.36, 0.80];
      s.bodies = rows.flatMap((y, i) => { const inn = Math.max(0.02, spring(t - 0.05 - 0.07 * i, 2.1, 0.62)), at = mix(from[i], to[i], u[i]), L = 540 - 390 * inn, kx = L + 780 * inn * at, moving = Math.sin(Math.PI * seg(t, hits[i] - 0.12, hits[i] + 0.22)); return [box(540, y, 390 * inn, 15, 15), box((L + kx) / 2, y, Math.max(16, (kx - L) / 2), 15, 15, 1.8), box(kx, y, (50 + 10 * moving) * inn, (50 - 4 * moving) * inn, 60, SOLID)]; });
      s.glass = [1, seg(t, 0.03, 0.13), 1.0, 0]; leave(s, c, 540 - 390 + 780 * 0.8, 1130);
      stage(s, () => { const px = fit(c.word, 820, 250), sx = mix(0.52, 1, u[0]), sy = mix(1.45, 1, u[1]), sk = mix(-0.42, 0, u[2]); pen.save(); pen.translate(540, 590); pen.transform(sx, 0, sk, sy, 0, 0); type(c.word, 0, 0, px, 1, 1, seg(t, 0, 0.2)); pen.restore(); });
      return s;
    },

    // Pulled down like a list that is out of date, let go, and it comes back fresh.
    refresh(c) {
      const s = blank(c), t = c.t, { let: go, done } = c.hit, [x, y, inn] = grown(c, 540, 900), z = Math.max(0.02, inn), pull = inOut(seg(t, go - 0.55, go - 0.05)), back = spring(t - go, 2.2, 0.45), dy = 190 * pull * (1 - back), spin = inOut(seg(t, go, done)) * 4 * Math.PI, sure = outCubic(seg(t, done, done + 0.15)), pop = ring(t - done, 2.8, 6);
      s.bodies = [disc(x, y + dy, 132 * z * (1 + 0.05 * pop) * (1 - 0.07 * pull * (1 - clamp(back))), 1.8 * sure)]; if (dy > 6) s.bodies.push(disc(x, y - 20, (92 - 34 * pull * (1 - clamp(back))) * z)); s.glass = [mix(1, 150, clamp(dy / 60)), seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 900);
      stage(s, () => {
        const px = fit(c.word, 860, 240), wait = seg(t, go, go + 0.2) * (1 - seg(t, done - 0.02, done)); if (t < go) rise(c.word, 540, 600, px, t); else if (t < done) letters(c.word, 540, 600, px, i => ({ a: mix(1, 0.30 + 0.25 * Math.sin(t * 12 - i * 0.7), wait) })); else letters(c.word, 540, 600, px, i => { const u = outCubic(seg(t, done + 0.02 * i, done + 0.02 * i + 0.35)); return { dy: 60 * (1 - u), a: seg(t, done + 0.02 * i, done + 0.02 * i + 0.12) }; });
        const cy = y + dy, q = Math.min(1, z); if (sure > 0.2) tick(x, cy, 96, outCubic(seg(t, done + 0.04, done + 0.26))); else { const a = -Math.PI * 0.35 + pull * 2.4 + spin, r = 60 * q; arc(x, cy, r, a, a + Math.PI * 1.55, 16); const e = a + Math.PI * 1.55, ex = x + r * Math.cos(e), ey = cy + r * Math.sin(e); pen.save(); pen.translate(ex, ey); pen.rotate(e + Math.PI / 2); pen.beginPath(); pen.moveTo(34 * q, 0); pen.lineTo(-6 * q, -28 * q); pen.lineTo(-6 * q, 28 * q); pen.closePath(); pen.lineJoin = 'round'; pen.lineWidth = 8; pen.strokeStyle = '#fff'; pen.fill(); pen.stroke(); pen.restore(); }
      });
      return s;
    },

    // A finger stays down until its print has been read.
    hold(c) {
      const s = blank(c), t = c.t, { down, done } = c.hit, [x, y, inn] = grown(c, 540, 960), z = Math.max(0.02, inn), k = outCubic(seg(t, down - 0.05, down + 0.08)) * (1 - spring(t - done, 2.6, 0.45)), u = seg(t, down, done), sure = outCubic(seg(t, done, done + 0.15));
      s.bodies = [disc(x, y, 212 * z * (1 - 0.06 * k), 1.85 * sure)]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 960);
      stage(s, () => {
        rise(c.word, 540, 585, fit(c.word, 860, 230), t);
        arc(x, y, 246 * z, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.max(0.001, u), 17, LIT, u > 0 ? 1 : 0);
        const print = colour => { [[18, -2.9, 0.2], [18, 0.75, 1.9], [40, -3.3, 0.35], [40, 0.9, 2.2], [62, -3.05, 0.05], [62, 0.42, 1.25], [62, 1.65, 2.5], [84, -2.75, 0.5], [84, 0.95, 2.05], [106, -2.4, -0.55], [106, -0.2, 0.8], [106, 2.3, 3.0]].forEach(([r, a, b]) => arc(0, r > 90 ? 4 : 0, r, a, b, 11, colour)); };
        if (sure < 0.5) for (const [colour, alpha] of [['#fff', 0.5], ['#fff', 1]]) { pen.save(); if (alpha === 1) { pen.beginPath(); pen.rect(0, y + 140 - 280 * u, 1080, 600); pen.clip(); } pen.translate(x, y); pen.scale(z * (1 - 0.06 * k), 1.22 * z * (1 - 0.06 * k)); pen.globalAlpha = alpha * seg(t, 0.12, 0.3) * (1 - sure * 2); print(colour); pen.restore(); }
        else tick(540, 960, 140, outCubic(seg(t, done + 0.05, done + 0.28)));
      });
      return s;
    },

    // Three taps, three words: every touch sends a ring and brings the next one.
    tap(c) {
      const s = blank(c), t = c.t, taps = [c.hit.one, c.hit.two], words = [c.word, ...c.list], at = [[760, 1090], [330, 1110]], n = taps.filter(h => t >= h).length, i = Math.min(1, taps.findIndex(h => t < h + 0.35) < 0 ? 1 : taps.findIndex(h => t < h + 0.35)), h = taps[i], [x, y] = at[i], on = t - h, k = Math.sin(Math.PI * seg(on, -0.1, 0.16));
      const f = seg(on, -0.45, -0.25) * (1 - seg(on, 0.15, 0.35)), r = 74 * (1 - 0.18 * k) * (0.6 + 0.4 * f); s.lens = [x, y, r, r]; s.lensOpt = [r, f, 1.1, -10]; s.lensLit = TIP * (1 + 0.4 * k); if (on > 0) s.wave = [x, y, 1500 * on, 80 * Math.max(0, 1 - on * 1.3)]; leave(s, c, 540, 855);
      stage(s, () => { const since = n ? t - taps[n - 1] : t, u = n ? spring(since, 2.3, 0.5) : outCubic(seg(since, 0, 0.3)); type(words[n], 540, 855, fit(words[n], 880, 300), 0.55 + 0.45 * u, 0.55 + 0.45 * u, seg(since, 0, 0.09)); if (on > 0 && on < 0.6) { arc(x, y, 90 + 225 * outCubic(on / 0.6), 0, 6.2832, 9 * (1 - on / 0.6) + 1, '#fff', 0.8 * (1 - on / 0.6)); } }, true);
      return s;
    },

    // The bars jump and with every beat the word gets bigger, until it is too loud for the frame.
    louder(c) {
      const s = blank(c), t = c.t, hits = [c.hit.one, c.hit.two, c.hit.three, c.hit.four], n = hits.filter(h => t >= h).length, since = n ? t - hits[n - 1] : t, step = [0.46, 0.62, 0.80, 1.0, 1.22], z = n ? mix(step[n - 1], step[n], clamp(spring(since, 3, 0.45), 0, 1.3)) : step[0] * outCubic(seg(t, 0, 0.3)), away = c.last ? 0 : inCubic(seg(t, c.D - 0.38, c.D));
      s.bodies = Array.from({ length: 9 }, (_, i) => { const inn = Math.max(0.02, spring(t - 0.03 * i, 2.2, 0.6)), pulse = n ? Math.exp(-3.2 * since) : 0.1, h = (28 + (30 + 44 * n) * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.9 + n * 2.3 + t * 9))) * (0.35 + 0.9 * pulse) * (1 - 0.07 * Math.abs(i - 4))) * inn; return box(540 + (i - 4) * 98, 1140, 31 * Math.min(1, inn), h, 31, PLAIN ? 1.9 * !!n : 0.5 + 0.34 * n); });
      s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; if (n) s.wave = [540, 760, 1300 * since, 26 * n * Math.max(0, 1 - since * 2)]; leave(s, c, 540, 760); s.ink = [5 * away, 1 - away];
      stage(s, () => type(c.word, 540, 740, fit(c.word, 860, 330), z * (1 + 1.2 * away), z * (1 + 1.2 * away)));
      return s;
    },

    // A key is held over the reader: a card comes down, the waves answer, it is paid.
    pay(c) {
      const s = blank(c), t = c.t, at = c.hit.pay, [x, y, inn] = grown(c, 540, 1120), z = Math.max(0.02, inn), come = inOut(seg(t, 0.25, at - 0.03)), k = ring(t - at, 3, 6), back = c.last ? 0 : inOut(seg(t, at + 0.35, at + 0.8)), sure = outCubic(seg(t, at, at + 0.12)), show = outCubic(seg(t, 0.15, 0.45));
      s.bodies = [box(x, y, 250 * z, 158 * z * (1 + 0.03 * k), 56, 1.85 * sure)]; const cx = 540 + 660 * (1 - come) + 760 * back, cy = mix(760, 872, come) + 16 * k - 50 * back; s.lens = [cx, cy, 214 * show + 1, 134 * show + 1]; s.lensOpt = [34, show, 1.0, -10]; s.lensLit = 0.25;
      s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 1120);
      stage(s, () => {
        rise(c.word, 540, 520, fit(c.word, 860, 210), t);
        const a = show; pen.save(); pen.globalAlpha = a; pen.beginPath(); pen.roundRect(cx - 168, cy - 44, 74, 56, 14); pen.fill(); for (let i = 0; i < 4; i++) { pen.beginPath(); pen.roundRect(cx - 168 + i * 88, cy + 62, 66, 13, 7); pen.globalAlpha = 0.7 * a; pen.fill(); } pen.restore();
        if (sure) { tick(540, 1120 + (c.sub ? -42 : 8), c.sub ? 74 : 110, outCubic(seg(t, at + 0.04, at + 0.26))); } else for (let i = 0; i < 3; i++) arc(540, 1120 + 48 - (c.sub ? 50 : 0), (36 + i * 34) * (c.sub ? 0.8 : 1) * z, -Math.PI * 0.76, -Math.PI * 0.24, 13, '#fff', seg(t, 0.2, 0.4) * (0.35 + 0.65 * Math.max(0, Math.sin(t * 9 - i * 1.1))));
        if (c.sub) type(c.sub, 540, 1120 + 66, fit(c.sub, 380, 78), 1, 1, seg(t, 0.15, 0.35));
      });
      return s;
    },
  };
});
