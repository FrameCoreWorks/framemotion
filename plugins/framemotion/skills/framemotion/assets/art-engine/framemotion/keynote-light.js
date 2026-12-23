// The keynote clip's own light, brought up to a stage (FrameCore Works, Apache-2.0). Upstream's clip stays as it is; this file
// wraps the two drawing helpers it uses: the coloured air gets deeper colours, a lit horizon that rises slowly behind the
// words, and fine rays from it; every pane of glass gets a bright upper rim, a thick edge and a caustic at its foot.
// It works only in the clip's glass look (no `theme` in the spec); `"data": {"light": 0}` leaves the clip as upstream draws it.
(() => {
  const amount = window.CLIP_SPEC?.data?.light ?? 1;
  if (window.CLIP_SPEC?.grammar !== 't2_keynote_ui' || !amount) return;
  const accent = window.CLIP_SPEC.data?.accent || '#3d6bff', hex = parseInt(accent.slice(1), 16), warm = [hex >> 16, hex >> 8 & 255, hex & 255];
  const rgba = (c, a) => `rgba(${c.map((v) => Math.round(Math.min(255, v)))}, ${a})`, total = window.CLIP_SPEC.duration || 10;
  const mesh = UI.mesh, glass = UI.glass;
  UI.mesh = function (g, t, o = {}) {
    mesh.call(this, g, t, {...o, blobs: (o.blobs || []).map((b) => ({...b, a: Math.min(1, b.a * (1 + 0.25 * amount))}))});
    const W = g.canvas.width, H = g.canvas.height, u = Math.min(W, H) / 1080, R = Math.max(W, H * 0.62) * 1.05, rise = 1 - Math.exp(-t * 1.1);
    const cx = W * (0.5 + 0.05 * Math.sin(t * 0.3)), top = H * (1.02 - 0.19 * rise - 0.03 * t / total), cy = top + R;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {   // rays standing on the horizon, each breathing at its own pace
      const a = -Math.PI / 2 + (i - 12.5) * 0.052 + 0.012 * Math.sin(t * 0.5 + i * 1.7), k = 0.35 + 0.65 * Math.sin(i * 2.399 + t * (0.25 + (i % 5) * 0.06)) ** 2, l = R * (1.18 + 0.34 * k);
      const s = g.createRadialGradient(cx, cy, R, cx, cy, l); s.addColorStop(0, rgba(warm, (0.085 * k * amount).toFixed(3))); s.addColorStop(1, rgba(warm, 0));
      g.fillStyle = s; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, l, a - 0.02, a + 0.02); g.fill();
    }
    const halo = g.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.34); halo.addColorStop(0, rgba(warm, 0.62 * amount)); halo.addColorStop(0.18, rgba(warm, 0.24 * amount)); halo.addColorStop(1, rgba(warm, 0));
    const side = (c) => { const m = g.createLinearGradient(cx - R * 0.62, 0, cx + R * 0.62, 0); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.5, c); m.addColorStop(1, 'rgba(0,0,0,0)'); return m; };
    g.fillStyle = halo; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#040408'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();   // the dark body in front of its own light
    const skin = g.createRadialGradient(cx, cy, R * 0.93, cx, cy, R); skin.addColorStop(0, rgba(warm, 0)); skin.addColorStop(1, rgba(warm, 0.3 * amount));
    g.globalCompositeOperation = 'lighter'; g.fillStyle = skin; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    for (const [w, a] of [[26, 0.16], [9, 0.4], [2.4, 1]]) { g.strokeStyle = side(rgba(warm.map((v) => v * 0.45 + 140), a * amount)); g.lineWidth = w * u; g.beginPath(); g.arc(cx, cy, R, -Math.PI * 0.86, -Math.PI * 0.14); g.stroke(); }
    g.restore();
  };
  UI.glass = function (g, o) {
    glass.call(this, g, o);
    const {x, y, w, h, r} = o, k = r / 34, path = (d) => { g.beginPath(); g.roundRect(x + d, y + d, w - 2 * d, h - 2 * d, Math.max(0, r - d)); };
    g.save(); g.globalCompositeOperation = 'lighter'; path(0); g.clip();
    const foot = g.createRadialGradient(x + w * 0.5, y + h * 1.04, 0, x + w * 0.5, y + h * 1.04, w * 0.7); foot.addColorStop(0, rgba(warm, 0.24 * amount)); foot.addColorStop(1, rgba(warm, 0)); g.fillStyle = foot; g.fillRect(x, y, w, h);
    const line = (c, d, wide) => { g.strokeStyle = c; g.lineWidth = wide * k; path(d * k); g.stroke(); };
    const rim = g.createLinearGradient(x, y, x + w * 0.35, y + h); rim.addColorStop(0, `rgba(255,255,255,${0.85 * amount})`); rim.addColorStop(0.3, 'rgba(255,255,255,0.12)'); rim.addColorStop(0.72, 'rgba(255,255,255,0.03)'); rim.addColorStop(1, rgba(warm.map((v) => v * 0.5 + 127), 0.8 * amount));
    line(rim, 1, 2.2);
    const deep = g.createLinearGradient(x, y, x, y + h); deep.addColorStop(0, `rgba(255,255,255,${0.16 * amount})`); deep.addColorStop(0.4, 'rgba(255,255,255,0.02)'); deep.addColorStop(1, rgba(warm, 0.28 * amount)); line(deep, 6, 9);
    g.restore();
  };
})();
