// FrameMotion's lit rooms for the pixelfx player (original FrameCore Works code, Apache-2.0). A room is drawn once as
// colour, relief and nearness; every frame it is lit by the effect itself: the bright pixels of that frame give the
// place, the colour and the strength of the lamp. Light falls in steps with an ordered dither, as in an old game.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s + 11, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const ROOMS = ['hall', 'valley'];

/** `day` turns up the room's own light, for a transition: there the room is the scene, not only what the effect lights. */
export function room(kind, w, h, groundY, cx, day = 1) {
  const n = w * h, rgb = new Float32Array(n * 3), high = new Float32Array(n), near = new Float32Array(n), own = new Float32Array(n * 3);
  const put = (x, y, c, z, d, glow) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y | 0) * w + (x | 0); rgb.set(c, i * 3); high[i] = z; near[i] = d; if (glow) own.set(glow, i * 3); else own.fill(0, i * 3, i * 3 + 3);
  };
  const box = (x0, y0, x1, y1, f) => { for (let y = Math.max(0, y0 | 0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(w, x1); x++) f(x, y); };
  const gy = clamp(Math.round(groundY), Math.round(h * .5), h - 12);
  if (kind === 'hall') {
    const brick = (x, y, bw, bh, seed, base) => {
      const row = Math.floor(y / bh), off = row % 2 ? bw >> 1 : 0, col = Math.floor((x + off) / bw), u = (x + off) - col * bw, v = y - row * bh;
      const joint = u === 0 || v === 0, t = .78 + .36 * hash(col, row, seed), chip = hash(x, y, seed + 3) > .965;
      return joint ? [[26, 22, 38], 0] : [base.map((c) => c * t * (chip ? .74 : 1)), chip ? .5 : 1 + .5 * hash(col, row, seed + 7)];
    };
    box(0, 0, w, gy, (x, y) => { const [c, z] = brick(x, y, 12, 6, 1, [108, 98, 122]); put(x, y, c, z, .8); });
    // a tall niche behind the middle, with its ring of wedge stones
    const r = Math.round(Math.min(w * .30, 46)), top = Math.round(Math.max(r + 8, gy - Math.max(h * .52, r * 1.9)));
    box(cx - r - 7, top - r - 7, cx + r + 8, gy, (x, y) => {
      const dx = x - cx, dy = Math.min(0, y - top), d = Math.hypot(dx, dy), a = dy < 0 ? Math.atan2(dy, dx) : 0;
      if (d <= r) { const [c, z] = brick(x + 5, y + 2, 10, 5, 9, [92, 82, 104]); put(x, y, c, z * .8, .92); }
      else if (d <= r + 6) { const k = dy < 0 ? Math.floor((a + Math.PI) / (Math.PI / 11)) : Math.floor(y / 9) + 40, edge = dy < 0 ? ((a + Math.PI) / (Math.PI / 11)) % 1 < .11 : y % 9 === 0; put(x, y, edge ? [30, 26, 42] : [132, 118, 152].map((c) => c * (.84 + .28 * hash(k, dx > 0 ? 1 : 0, 4))), edge ? 0 : 2.2, .84); }
    });
    // columns at both sides and cloth between them and the niche
    for (const s of [-1, 1]) {
      const px = s < 0 ? 0 : w - 13;
      box(px, 0, px + 13, gy, (x, y) => { const u = (x - px) / 12, joint = y % 22 === 0; put(x, y, joint ? [28, 24, 40] : [128, 116, 146].map((c) => c * (.8 + .2 * hash(0, Math.floor(y / 22), 5 + s))), joint ? 0 : 3 + 3 * Math.sin(u * Math.PI), 1); });
      box(px - 2, gy - 8, px + 15, gy, (x, y) => put(x, y, [140, 126, 158], y === gy - 8 ? 5 : 4, 1));
      const bx = Math.round(cx + s * (r + 7 + (w / 2 - 13 - r - 7) / 2)), bw = Math.round(Math.min(18, (w / 2 - 13 - r - 7) * .62)), b0 = Math.round(top - r * .7), b1 = Math.round(b0 + Math.min(gy - b0 - 26, 74));
      if (bw > 7) box(bx - (bw >> 1) - 1, b0, bx + (bw >> 1) + 2, b1 + 8, (x, y) => {
        const u = x - bx, half = bw >> 1, cut = b1 + 7 - Math.abs(u) * 14 / bw;
        if (y < b0 + 2) return put(x, y, [186, 142, 70], 4, 1);
        if (Math.abs(u) > half || y > cut) return;
        const trim = Math.abs(u) >= half - 1 || y > cut - 2, mark = Math.abs(u) + Math.abs(y - (b0 + b1) / 2) * .7 < bw * .26;
        put(x, y, trim || mark ? [214, 164, 74] : [142, 34, 52], 1 + 1.6 * Math.sin((x + Math.sin(y * .12) * 1.5) * 1.1), .95);
      });
    }
    // flagstones in one-point perspective
    box(0, gy, w, h, (x, y) => {
      const z = (y - gy + 1.5) / 11, row = Math.floor(Math.log2(z + 1) * 3.2), u = (x - cx) / (1 + z * .9) + (row % 2) * 7, col = Math.floor(u / 14);
      const joint = u - col * 14 < 1 / (1 + z * .4) || Math.floor(Math.log2((y - gy + .5) / 11 + 1) * 3.2) !== row;
      put(x, y, y === gy ? [150, 136, 170] : joint ? [30, 26, 42] : [96, 86, 118].map((c) => c * (.8 + .34 * hash(col, row, 6))), y === gy ? 3 : joint ? 0 : 1.4, 1);
    });
  } else {
    const sky = [[13, 12, 34], [24, 20, 54], [44, 32, 78], [78, 48, 98], [126, 68, 104]];
    box(0, 0, w, gy, (x, y) => {
      const t = clamp((y / gy) ** 1.5) * 4, k = Math.min(4, Math.floor(t + BAYER[((y & 3) << 2) | (x & 3)])), star = hash(x, y, 77);
      put(x, y, sky[k], 0, .08, star > .9965 && y < gy * .7 ? [190, 186, 230].map((c) => c * (.4 + 170 * (star - .9965))) : sky[k].map((c) => c * .85));
    });
    const mx = w * .80, my = gy * .24, mr = Math.max(6, h * .055);
    box(mx - mr, my - mr, mx + mr + 1, my + mr + 1, (x, y) => { const d = Math.hypot(x - mx, y - my), c = Math.hypot(x - mx + mr * .35, y - my - mr * .1); if (d <= mr) put(x, y, [220, 214, 235], 0, .05, c < mr * .9 ? [236, 230, 240] : [176, 168, 206]); });
    const ridge = (base, amp, seed, f) => (x) => gy - base - amp * (Math.abs(Math.sin(x * f + seed)) * .6 + Math.abs(Math.sin(x * f * 2.3 + seed * 2)) * .3 + hash(Math.floor(x / 3), seed, 2) * .1);
    for (const [base, amp, s, f, c, d] of [[h * .10, h * .26, 1.3, .016, [54, 44, 88], .22], [h * .04, h * .15, 4.1, .027, [40, 34, 70], .4]]) {
      const top = ridge(base, amp, s, f);
      for (let x = 0; x < w; x++) for (let y = Math.max(0, Math.round(top(x))); y < gy; y++) { const snow = d < .3 && y < top(x) + 4 + 5 * hash(x >> 1, 3, 8) && top(x) < gy - h * .24; put(x, y, snow ? [150, 142, 190] : c.map((v) => v * (.9 + .2 * hash(x, y, 9))), top(x + 2) - top(x - 2), d, snow ? [58, 54, 88] : c.map((v) => v * .42)); }
    }
    // a small walled town with a few lit windows
    for (let x = -4; x < w;) {
      const bw = 12 + Math.floor(hash(x, 1, 5) * 16), bh = Math.round(h * (.05 + .13 * hash(x, 2, 5) ** 1.6)), roof = hash(x, 4, 5) > .45, top = gy - bh;
      box(x, top - (roof ? bw >> 1 : 3), x + bw, gy, (px, y) => {
        const u = px - x, tip = roof ? Math.abs(u - bw / 2) : 0;
        if (roof && y < top) { if (top - y <= bw / 2 - tip) put(px, y, [92, 50, 74], u < bw / 2 ? 2 - tip * .1 : 1, .75); return; }
        if (!roof && y < top && (u >> 1) % 2) return;
        const lit = u % 6 >= 2 && u % 6 < 4 && (y - top) % 8 >= 3 && (y - top) % 8 < 6 && u > 1 && u < bw - 3 && hash(x + (u / 6 | 0), (y - top) / 8 | 0, 21) > .6;
        put(px, y, lit ? [255, 186, 92] : [70, 58, 96].map((c) => c * (.85 + .3 * hash(px >> 2, y >> 1, 12))), u === 0 ? 3 : 1, .8, lit ? [240, 164, 74] : null);
      });
      x += bw + Math.floor(hash(x, 3, 5) * 7) - 2;
    }
    box(0, gy, w, h, (x, y) => {
      const z = (y - gy + 1.5) / 12, row = Math.floor(Math.log2(z + 1) * 3), u = (x - cx) / (1 + z * .8) + (row % 2) * 8, col = Math.floor(u / 16), joint = u - col * 16 < .8 || Math.floor(Math.log2((y - gy + .5) / 12 + 1) * 3) !== row;
      put(x, y, y === gy ? [140, 124, 158] : joint ? [28, 24, 42] : [86, 74, 108].map((c) => c * (.78 + .36 * hash(col, row, 6))), y === gy ? 3 : joint ? 0 : 1.4, 1);
    });
  }
  const amb = (kind === 'hall' ? [.13, .13, .22] : [.20, .19, .32]).map((v, i) => v * (1 + (day - 1) * [1.25, 1, .7][i])), far = Math.hypot(w, h);
  /** Light the room with a frame of the effect (RGBA over nothing) and put that frame on top. */
  return function light(fx, out) {
    let sum = 0, lx = 0, ly = 0, cr = 0, cg = 0, cb = 0;
    for (let i = 0; i < n; i++) {
      const a = fx[i * 4 + 3]; if (!a) continue;
      const r = fx[i * 4], g = fx[i * 4 + 1], b = fx[i * 4 + 2], m = Math.max(r, g, b) * a / 255; if (m < 130) continue;
      const k = (m - 130) / 125 * (.35 + (Math.max(r, g, b) - Math.min(r, g, b)) / 255);
      sum += k; lx += (i % w) * k; ly += Math.floor(i / w) * k; cr += r * k; cg += g * k; cb += b * k;
    }
    if (sum) { lx /= sum; ly /= sum; const m = Math.max(cr, cg, cb); cr /= m; cg /= m; cb /= m; }
    const power = Math.min(1.7, 1.35 * (sum / (far * .55)) ** .5), reach = far * (.16 + .13 * Math.min(1.6, power));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, j = i * 4, dx = lx - x, dy = ly - y, d = Math.hypot(dx, dy) || 1;
      const sx = high[y * w + Math.min(w - 1, x + 1)] - high[y * w + Math.max(0, x - 1)], sy = high[Math.min(h - 1, y + 1) * w + x] - high[Math.max(0, y - 1) * w + x];
      const face = clamp(1 - (sx * dx + sy * dy) / d * .22, .35, 1.7);
      let L = power / (1 + (d / reach) ** 2) * near[i];
      L = Math.floor(L * 9 + BAYER[((y & 3) << 2) | (x & 3)]) / 9 * face;
      const a = fx[j + 3] / 255, moon = clamp(1 + (sx * .5 + sy) * -.10, .6, 1.5);
      const e0 = L * cr, e1 = L * (cg * .94 + .05 * cr), e2 = L * cb * .9;
      const r = rgb[i * 3] * (amb[0] * moon * near[i] + e0) + own[i * 3], g = rgb[i * 3 + 1] * (amb[1] * moon * near[i] + e1) + own[i * 3 + 1], b = rgb[i * 3 + 2] * (amb[2] * moon * near[i] + e2) + own[i * 3 + 2];
      out[j] = fx[j] * a + r * (1 - a); out[j + 1] = fx[j + 1] * a + g * (1 - a); out[j + 2] = fx[j + 2] * a + b * (1 - a); out[j + 3] = 255;
    }
  };
}
