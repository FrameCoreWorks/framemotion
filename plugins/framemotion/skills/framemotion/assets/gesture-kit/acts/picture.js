// Acts that do something to the whole picture or to the word itself: broken glass, frost, a page, dust. How an act is written: README.md, "A new act".
(window.GESTURE_MORE ??= []).push(tools => {
  const { FILM, CY, MID, HALF, COVER, clamp, seg, mix, outCubic, inCubic, inOut, spring, ring, pen, set_, width, fit, type, rise, stroke, blank, leave, arrive, grown, stage, LIT, TIP, SOLID, box, disc, hollow, heart, bubble, line, tick, arc, letters, mono, noise, spelled } = tools;
  const dust = {};
  return {
    // The word is only dots until the line of light has read it.
    scan(c) {
      const s = blank(c), t = c.t, { go, done } = c.hit, px = fit(c.word, 780, 280), H = px * 0.5 + 96, u = inOut(seg(t, go, done)), on = seg(t, go - 0.12, go) * (1 - seg(t, done, done + 0.15)), inn = Math.max(0.05, spring(t, 2, 0.62)), k = ring(t - done, 3, 6);
      s.bodies = [[540, 855, 474 * inn * (1 + 0.012 * k), H * inn * (1 + 0.03 * k), 84, 22, 1.8 * outCubic(seg(t, done, done + 0.14))]]; s.glass = [1, seg(t, 0, 0.1), 1.0, 0]; leave(s, c, 540, 855);
      if (t < done + 0.15) { s.fx = 6; s.fa = [t < go ? 855 - H + 30 : t < done ? mix(855 - H + 30, 855 + H - 30, u) : 5000, 0, 440, on]; if (t >= done) s.fa[3] = 0; }
      stage(s, () => { type(c.word, 540, 855, px * (1 + 0.03 * k), 1, 1, seg(t, 0, 0.2)); if (c.sub) type(c.sub, 540, 855 + H + 90, fit(c.sub, 780, 74), 1, 1, seg(t, done, done + 0.25)); });
      return s;
    },

    // The whole picture is a card and the answer is on its back.
    flip(c) {
      const s = blank(c), t = c.t, at = c.hit.turn, big = outCubic(seg(t, at - 0.35, at - 0.05)) * (1 - inOut(seg(t, at + 0.55, at + 0.95))), u = seg(t, at - 0.05, at + 0.62), a = Math.PI * (inOut(u) + 0.045 * Math.sin(Math.PI * seg(t, at + 0.42, at + 0.85))) - 0.10 * Math.sin(Math.PI * seg(t, at - 0.3, at)), over = t > at + 0.96;
      if (over) { s.pal0 = c.then; leave(s, c, 540, CY); } else { s.pal1 = c.then; if (big > 0.001 || a !== 0) { s.fx = 7; s.fa = [a, 1 - 0.20 * big, 0, 0]; } s.zoom1 = [540, CY, 1, c.n + 1]; }
      if (over) s.zoom0 = [540, CY, 1, c.n + 1];
      stage(s, () => { const back = over || Math.cos(a) < 0, w = back ? c.to : c.word; back ? type(w, 540, 855, fit(w, 860, 300)) : rise(w, 540, 855, fit(w, 860, 300), t); if (c.sub && back) type(c.sub, 540, 1050, fit(c.sub, 780, 74)); });
      return s;
    },

    // A corner lifts, curls, and the sheet is pulled off the next one.
    peel(c) {
      const s = blank(c), t = c.t, { lift, pull } = c.hit, a = 0.92, ext = HALF[0] * Math.cos(a) + HALF[1] * Math.sin(a), u = c.last ? 0 : seg(t, pull - 0.02, c.D), up = spring(t - lift + 0.1, 1.5, 0.45), R = mix(74, 190, inOut(u)), go = u * u * (1.5 - 0.5 * u), at = mix(ext + 4 - (400 + 26 * Math.sin(t * 3)) * Math.max(0, up) + 60 * Math.sin(Math.PI * seg(t, pull - 0.25, pull)), -ext - Math.PI * R - 60, go);
      if (t > lift - 0.1) { s.fx = 2; s.fa = [at, a, R, 0]; }
      stage(s, () => { rise(c.word, 540, 760, fit(c.word, 860, 320), t); if (c.sub) rise(c.sub, 540, 960, fit(c.sub, 760, 78), t - 0.2); });
      return s;
    },

    // Knock, knock, and the picture breaks.
    shatter(c) {
      const s = blank(c), t = c.t, { one, two, go } = c.hit, X = 585, Y = 790, n = t >= two ? 1 : 0, h = n ? two : one, reach = t < one ? 0 : n ? mix(420, 1050, outCubic(seg(t, two, two + 0.09))) : 420 * outCubic(seg(t, one, one + 0.09));
      if (t >= one) { s.fx = 3; s.fa = [X, Y, reach, t >= go && !c.last ? t - go : -1]; }
      const k = t >= one && t < go ? ring(t - h, 9, 14) : 0; s.spin = [X, Y, 0.010 * k]; s.zoom0[2] *= 1; if (t < go) s.wave = [0, 0, 0, 0];
      const f = [one, two, go].reduce((v, b) => Math.max(v, seg(t, b - 0.22, b - 0.04) * (1 - seg(t, b + 0.04, b + 0.16))), 0); if (t < go + 0.02) { s.lens = [X + 40, Y + 40, 56, 56]; s.lensOpt = [56, f, 1.05, -10]; s.lensLit = TIP; }
      if (t > go) s.flash = 0.35 * Math.exp(-(t - go) * 16);
      stage(s, () => rise(c.word, 540, 855, fit(c.word, 880, 320), t));
      return s;
    },

    // A hand wipes the frost off and the word is there.
    wipe(c) {
      const s = blank(c), t = c.t, at = c.hit.wipe, u = seg(t, at, at + 1.15), v = u < 1 ? (u + 0.035 * Math.sin(u * 5 * 2 * Math.PI) * -1) : 1, path = [[150, 700], [930, 655], [140, 800], [945, 850], [140, 940], [930, 1035]], q = clamp(v) * 5, i = Math.min(4, Math.floor(q)), f = q - i, p = [mix(path[i][0], path[i + 1][0], f), mix(path[i][1], path[i + 1][1], f)], show = seg(t, at - 0.3, at - 0.1) * (1 - seg(t, at + 1.15, at + 1.35));
      s.poly = path; s.fx = 4; s.fa = [Math.max(0, clamp(v)), 88, 1, 0]; s.lens = [p[0], p[1], 78, 78]; s.lensOpt = [78, show, 1.05, -10]; s.lensLit = TIP; leave(s, c, 540, 855);
      stage(s, () => type(c.word, 540, 855, fit(c.word, 800, 290), 1, 1, seg(t, 0, 0.15)));
      return s;
    },

    // A lamp looks for the word in the dark, then the light goes on.
    spotlight(c) {
      const s = blank(c), t = c.t, at = c.hit.on, u = seg(t, 0.1, at - 0.35), px = fit(c.word, 880, 330), half = width(c.word, px) / 2, x = 540 + half * 0.9 * Math.sin(-Math.PI / 2 + Math.PI * 1.5 * inOut(u)) * (1 - 0.0 * u), y = 855 + 120 * Math.cos(u * 5.2) * (1 - u), on = seg(t, at, at + 0.4), home = inOut(seg(t, at - 0.4, at - 0.05)), flick = t > at && t < at + 0.14 ? (Math.floor((t - at) * 30) % 2 ? 0.55 : 0) : 0;
      s.fx = 5; s.fa = [mix(x, 540, home), mix(y, 855, home), 215 * outCubic(seg(t, 0, 0.25)) + 30 * home + (COVER + 100) * outCubic(on), Math.max(flick, 1 - seg(t, at + 0.15, at + 0.4))]; if (on >= 1) { s.fx = 0; } leave(s, c, 540, 855);
      stage(s, () => { const k = 1 + 0.05 * ring(t - at, 2.6, 5); type(c.word, 540, 855, px, k, k); });
      return s;
    },

    // The old word is crossed out, the right one takes its place.
    strike(c) {
      const s = blank(c), t = c.t, { out, in: come } = c.hit, px = fit(c.word, 820, 270), w = width(c.word, px) / 2 + 34, a = outCubic(seg(t, out, out + 0.15)), b = outCubic(seg(t, out + 0.17, out + 0.31)), go = inOut(seg(t, come - 0.32, come - 0.02)), z = mix(1, 0.52, go), Y = mix(855, 640, go), k = 0.02 * ring(t - out, 5, 9); leave(s, c, 540, 900);
      stage(s, () => {
        pen.save(); pen.translate(540, Y); pen.scale(z, z); pen.rotate(k); if (t < out) rise(c.word, 0, 0, px, t); else type(c.word, 0, 0, px, 1, 1, mix(1, 0.55, go));
        line([[-w, 26], [-w * 0.3, 8], [w * 0.4, 4], [w, -22]], 30, a, LIT); line([[w * 0.92, 30], [w * 0.2, 28], [-w * 0.5, 36], [-w * 0.86, 44]], 22, b, LIT); pen.restore();
        if (t > come - 0.02) { const u = spring(t - come, 2.4, 0.5), q = fit(c.to, 880, 330); letters(c.to, 540, 890, q, i => { const e = spring(t - come - 0.02 * i, 2.5, 0.52); return { dy: 130 * (1 - e), a: seg(t, come + 0.02 * i, come + 0.02 * i + 0.09), turn: 0.10 * (1 - e) }; }); }
      });
      return s;
    },

    // A marker runs behind the word.
    mark(c) {
      const s = blank(c), t = c.t, at = c.hit.mark, px = fit(c.word, 820, 320), w = width(c.word, px) / 2 + 48, u = inOut(seg(t, at, at + 0.34)), L = 540 - w, R = 540 + w, x = mix(L, R, u), k = ring(t - at - 0.34, 3, 7), h = px * 0.44;
      if (u > 0) s.bodies = [box((L + x) / 2, 860, Math.max(20, (x - L) / 2), h, 26, 1.85, -0.022)]; s.glass = [1, 1, 1.0, 0]; const f = seg(t, at - 0.3, at - 0.1) * (1 - seg(t, at + 0.36, at + 0.5)); s.lens = [x + 8, 860 - (x - 540) * 0.022, 40, h + 22]; s.lensOpt = [22, f, 1.0, -10]; s.lensLit = 1.2; leave(s, c, R - 40, 860);
      stage(s, () => { const q = 1 + 0.035 * k; pen.save(); if (t < at) rise(c.word, 540, 855, px, t); else type(c.word, 540, 855, px, q, q); pen.restore(); if (c.sub) rise(c.sub, 540, 1080, fit(c.sub, 780, 78), t - 0.2); });
      return s;
    },

    // The picture is a jacket: the slider runs down and it falls open.
    zip(c) {
      const s = blank(c), t = c.t, at = c.hit.pull, top = MID[1] - HALF[1], low = MID[1] + HALF[1], go = inOut(seg(t, at, at + 0.72)), y = mix(top + 150, low + 260, go) - 26 * Math.sin(Math.PI * seg(t, at - 0.28, at)), wide = c.last ? 0 : inCubic(seg(t, at + 0.35, c.D)), show = outCubic(seg(t, 0, 0.3)), sway = 0.12 * ring(t - 0.2, 1.6, 3) + 0.10 * Math.sin(Math.PI * go);
      s.fx = 1; s.fa = [540, y, 120 + 60 * go + (HALF[0] + 160) * 1.05 * wide, 0]; const X = 540;
      s.bodies = [box(X, y + 6, 40 * show, 52 * show, 20, SOLID), box(X + 66 * Math.sin(-sway), y + 104 * show, 23 * show, 66 * show, 22, 1.8, sway)]; s.glass = [1, show, 1.0, 0];
      stage(s, () => {
        rise(c.word, 540, 800, fit(c.word, 860, 280), t); pen.fillStyle = '#000';   // the slider passes over the word
        for (const [x, y, w, h, r, , , , turn] of s.bodies) { pen.save(); pen.translate(x, y); pen.rotate(turn || 0); pen.beginPath(); pen.roundRect(-w, -h, 2 * w, 2 * h, Math.max(0, Math.min(r, w, h))); pen.fill(); pen.restore(); }
      });
      return s;
    },

    // The word turns to dust and the wind takes it.
    blow(c) {
      const s = blank(c), t = c.t, at = c.hit.blow, px = fit(c.word, 880, 330); leave(s, c, 540 + HALF[0] * 0.8, 700);
      stage(s, () => {
        if (t < at - 0.05) return rise(c.word, 540, 855, px, t);
        const D = 7, sheet = dust[c.word] ??= (() => {   // the word once as a picture, and which squares of it hold ink
          const o = document.createElement('canvas'); o.width = 2160; o.height = 960; const q = o.getContext('2d', { willReadFrequently: true }); q.scale(2, 2); q.font = `700 ${px}px "Display", system-ui, sans-serif`; q.letterSpacing = `${(-0.018 * px).toFixed(2)}px`; q.textAlign = 'center'; q.fillStyle = '#fff'; q.fillText(c.word, 540, 240 + px * 0.34);
          const data = q.getImageData(0, 0, 2160, 960).data, cells = []; for (let y = 0; y < 480; y += D) for (let x = 0; x < 1080; x += D) { let ink = false; for (let b = 0; b < 2 * D && !ink; b += 3) for (let a = 0; a < 2 * D; a += 3) if (data[((y * 2 + b) * 2160 + x * 2 + a) * 4 + 3] > 20) { ink = true; break; } if (ink) cells.push([x, y]); } return { o, cells }; })();
        sheet.cells.forEach(([x, y], i) => {
          const e = t - at - 0.62 * (x / 1080) - 0.16 * noise(i) + 0.05; if (e <= 0) return pen.drawImage(sheet.o, 2 * x, 2 * y, 2 * D, 2 * D, x, y + 615, D + 0.4, D + 0.4);
          const a = 1 - seg(e, 0.15, 0.55 + 0.35 * noise(i, 2)); if (a <= 0) return; const z = D * (1 - 0.55 * seg(e, 0, 0.6)), far = 900 * e * e + 130 * e; pen.globalAlpha = a; pen.drawImage(sheet.o, 2 * x, 2 * y, 2 * D, 2 * D, x + far * (0.6 + 0.8 * noise(i, 3)), y + 615 - 230 * e * (0.2 + noise(i, 4)) + 26 * Math.sin(e * 9 + x / 60 + noise(i, 5) * 2), z, z);
        });
        pen.globalAlpha = 1;
      });
      return s;
    },

    // The picture is paper and is torn across.
    tear(c) {
      const s = blank(c), t = c.t, at = c.hit.tear, u = seg(t, at, at + 0.46), run = u < 0.35 ? 0.42 * inOut(u / 0.35) : 0.42 + 0.58 * inCubic((u - 0.35) / 0.65), part = c.last ? 0 : inCubic(seg(t, c.D - 0.5, c.D)), L = 540 - HALF[0], x = mix(L - 260, 540 + HALF[0] + 330, run), k = ring(t - at - 0.1, 8, 8);
      s.jag = 26; s.blade = [0.10, t > at ? 15 + 22 * run + (COVER + 100) * part : 0, t > at ? -22 * spring(t - at - 0.3, 2, 0.6) : 0, run >= 1 ? 9000 : x]; if (t > at && part <= 0) s.spin = [540, 855, 0.006 * k];
      stage(s, () => { rise(c.word, 540, 800, fit(c.word, 860, 330), t); if (c.sub) rise(c.sub, 540, 1010, fit(c.sub, 760, 78), t - 0.2); });
      return s;
    },
  };
});
