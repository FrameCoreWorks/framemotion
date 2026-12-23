/*!
 * FrameMotion's painted places for the bundled Stickman Kino engine (original FrameCore Works code, Apache-2.0).
 * A backdrop in gouache layers behind the line figures: sky, light, far, middle and near planes that move by their own
 * depth when the camera moves, and a contact shadow under every figure. It changes no engine file.
 * window.SM_PLACE = "auto" | "meadow" | "city" | "night"; load after reel.js. window.seek() runs window.SM_BEFORE once
 * and window.SM_AFTER every time.
 */
(function (root) {
  "use strict";
  const SM = root.SM, after = (root.SM_AFTER = root.SM_AFTER || []), before = (root.SM_BEFORE = root.SM_BEFORE || []);
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
  const MOOD = {
    meadow: { sky: ["#8CCBEA", "#CDE9F2", "#FFF1D6"], sun: "#FFF8E2", glow: "#FFE7AE", cloud: "#FFFFFF", planes: ["#B9D3DC", "#9CC7B4", "#86B98C"], ground: ["#79B27C", "#4F8B62"], shade: "#2F5B4C", leaf: ["#5E9F6B", "#7DB877", "#A8D08A"], trunk: "#7A5B49", dot: ["#FFFFFF", "#FFD25E", "#FF8C7A"] },
    city: { sky: ["#9CCDE6", "#D6E9EC", "#FFE9CF"], sun: "#FFF8E2", glow: "#FFDDA6", cloud: "#FFFFFF", planes: ["#BFD0DA", "#A5BBC9", "#8FA8B8"], ground: ["#C9BFB2", "#A39A92"], shade: "#5B5560", win: ["#FFE7A8", "#7F98A8"], leaf: ["#6BA37A", "#86B98C", "#A9CFA0"], trunk: "#7A5B49", dot: [] },
    night: { sky: ["#0B1034", "#232760", "#6A3F7E"], sun: "#F6F1E4", glow: "#8E8BE0", cloud: "#39407E", planes: ["#2A2C62", "#1F2150", "#17193F"], ground: ["#1B1C44", "#0E0F28"], shade: "#05060F", win: ["#FFCF7A", "#30346E"], leaf: ["#1C3A4E", "#245062", "#2F6A72"], trunk: "#231F3C", dot: [] }
  };
  const base = SM.decorate;
  SM.decorate = function (sc) {
    if (base) base(sc);
    const dark = lum(/^#[0-9a-f]{6}$/i.test(sc.theme.bg) ? sc.theme.bg : "#FFFFFF") < 0.4;
    const kind = root.SM_PLACE === "auto" ? (dark ? "night" : "meadow") : root.SM_PLACE, m = MOOD[kind];
    if (!m) return;
    const W = sc.W, H = sc.H, u = sc.u, tall = H > W, P = Math.round(W * (tall ? 2.2 : 1.6)), rnd = SM.rng(SM.hash("place" + sc.id) + 5);
    const g = SM.el("g", {}, sc.decor), defs = SM.el("defs", {}, g), id = "fm-place-" + sc.id;
    const grad = (name, type, attrs, stops) => { const n = SM.el(type, Object.assign({ id: id + name }, attrs), defs); for (const [o, c, a] of stops) SM.el("stop", { offset: o, "stop-color": c, "stop-opacity": a == null ? 1 : a }, n); return `url(#${id}${name})`; };
    const still = SM.el("g", {}, g), layers = [];
    // figures get a contact shadow, once per figure (a film may add its own with sc.shadow)
    if (sc.shadow) {
      const figure = sc.figure, shadow = sc.shadow, had = new Set();
      sc.shadow = function (t, o) { had.add(t); return shadow.call(this, t, o); };
      sc.figure = function (o) { const f = figure.call(this, o); this._fmFigures = (this._fmFigures || []).concat(f); return f; };
      sc._fmShadows = () => { for (const f of sc._fmFigures || []) if (!had.has(f)) { const t = shadow.call(sc, f, { opacity: 0.34, w: f.H * 0.5 }); (t.el || t).setAttribute?.("fill", m.shade); } };
    }
    const plane = (depth, draw) => { const one = SM.el("g", { id: id + "p" + layers.length }, defs), at = SM.el("g", {}, g); draw(one); for (const k of [-1, 0, 1, 2]) SM.el("use", { href: `#${id}p${layers.length}`, x: k * P }, at); layers.push({ at, depth }); };
    // the ground line is known once the scene is written, so the painting is made just before the first seek
    before.push(() => {
      const y = sc.groundY, un = (tall ? 1.25 : 1) * u;
      SM.el("rect", { x: 0, y: 0, width: W, height: H, fill: grad("sky", "linearGradient", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, m.sky[0]], [y / H * 0.62, m.sky[1]], [y / H, m.sky[2]]]) }, still);
      const sx = W * (tall ? 0.76 : 0.84), sy = y * (tall ? 0.40 : 0.24), sr = 58 * un;
      SM.el("circle", { cx: sx, cy: sy, r: sr * 7, fill: grad("glow", "radialGradient", {}, [[0, m.glow, 0.85], [0.35, m.glow, 0.28], [1, m.glow, 0]]) }, still);
      if (kind === "night") for (let i = 0; i < 90; i++) { const r = (1 + rnd() * rnd() * 3.4) * u; SM.el("circle", { cx: rnd() * W, cy: rnd() * y * 0.8, r, fill: "#FFFFFF", opacity: 0.35 + rnd() * 0.6 }, still); }
      SM.el("circle", { cx: sx, cy: sy, r: sr, fill: m.sun }, still);
      if (kind === "night") for (const [dx, dy, r] of [[-0.3, -0.2, 0.2], [0.25, 0.1, 0.28], [-0.1, 0.45, 0.14]]) SM.el("circle", { cx: sx + dx * sr, cy: sy + dy * sr, r: r * sr, fill: "#D9D2D6", opacity: 0.7 }, still);
      const wave = (amp, lift, n, ph) => { let d = `M0,${H * 1.6}`; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; d += ` L${(P * i / 48).toFixed(1)},${(y - lift - amp * (0.5 + 0.34 * Math.sin(a * n + ph) + 0.16 * Math.sin(a * (n * 2 + 1) + ph * 2))).toFixed(1)}`; } return d + ` L${P},${H * 1.6} Z`; };
      const lit = (name, c, top, h) => grad(name, "linearGradient", { x1: 0, y1: top, x2: 0, y2: top + h, gradientUnits: "userSpaceOnUse" }, [[0, c, 1], [1, kind === "night" ? "#4A3B78" : "#FFF6E2", 1]]);
      const cloud = (p, x, cy, s) => { const q = SM.el("g", { opacity: kind === "night" ? 0.55 : 0.94 }, p); for (const [dx, dy, r] of [[-1.5, 0.1, 0.55], [-0.75, -0.3, 0.8], [0.15, -0.5, 1], [1, -0.2, 0.76], [1.7, 0.12, 0.5]]) SM.el("circle", { cx: x + dx * s, cy: cy + dy * s, r: r * s, fill: m.cloud }, q); SM.el("rect", { x: x - 2 * s, y: cy, width: 4.2 * s, height: 0.62 * s, rx: 0.31 * s, fill: m.cloud }, q); };
      plane(0.10, (p) => { for (let i = 0; i < 5; i++) cloud(p, P * (i + 0.5) / 5 + (rnd() - 0.5) * 60 * u, y * (0.16 + 0.44 * rnd()), (30 + rnd() * 30) * un); });
      plane(0.18, (p) => SM.el("path", { d: wave(230 * un, 150 * un, 2, 1.1), fill: lit("f0", m.planes[0], y - 380 * un, 420 * un) }, p));
      const tree = (p, x, gy, s, pine) => {
        SM.el("path", { d: `M${x - s * 0.05},${gy + s * 0.04} L${x - s * 0.03},${gy - s * 0.5} L${x + s * 0.03},${gy - s * 0.5} L${x + s * 0.05},${gy + s * 0.04} Z`, fill: m.trunk }, p);
        if (pine) for (let k = 0; k < 3; k++) { const a = gy - s * (0.16 + k * 0.27), w = s * (0.33 - k * 0.075); SM.el("path", { d: `M${x - w},${a} Q${x},${a + s * 0.05} ${x + w},${a} L${x},${a - s * 0.42} Z`, fill: m.leaf[k] }, p); }
        else for (const [dx, dy, r, c] of [[0, -0.62, 0.34, 0], [-0.2, -0.52, 0.25, 0], [0.22, -0.54, 0.25, 0], [0.06, -0.72, 0.27, 1], [0.24, -0.62, 0.18, 1], [0.13, -0.80, 0.16, 2], [0.29, -0.67, 0.08, 2]]) SM.el("circle", { cx: x + dx * s, cy: gy + dy * s, r: r * s, fill: m.leaf[c] }, p);
      };
      if (kind === "meadow") {
        plane(0.34, (p) => { SM.el("path", { d: wave(130 * un, 78 * un, 3, 2.4), fill: lit("f1", m.planes[1], y - 210 * un, 320 * un) }, p); });
        plane(0.6, (p) => {
          SM.el("path", { d: wave(70 * un, 26 * un, 2, 4.2), fill: m.planes[2] }, p);
          for (let i = 0; i < 9; i++) tree(p, P * (i + 0.3 + rnd() * 0.4) / 9, y - (26 + 28 * rnd()) * un, (120 + rnd() * 120) * un, rnd() > 0.55);
        });
      } else {
        const block = (p, depth, colour, hi, winOn) => { for (let x = 0; x < P;) { let w = (80 + rnd() * 110) * un; if (P - x - w < 80 * un) w = P - x; const h = hi * un * (0.42 + rnd() * 0.75), top = y - h, tip = rnd();
          SM.el("rect", { x, y: top, width: w + 0.6, height: h + H, fill: colour }, p); SM.el("rect", { x, y: top, width: w * 0.16, height: h, fill: m.shade, opacity: 0.16 }, p);
          if (tip > 0.72) SM.el("rect", { x: x + w * 0.46, y: top - 60 * un, width: 5 * un, height: 62 * un, fill: colour }, p); else if (tip > 0.45) SM.el("rect", { x: x + w * 0.2, y: top - 22 * un, width: w * 0.5, height: 24 * un, fill: colour }, p);
          const cw = 26 * un; for (let wy = top + 24 * un; wy < y - 24 * un; wy += 40 * un) for (let wx = x + 16 * un; wx < x + w - 24 * un; wx += cw) if (rnd() > 0.3) { const on = rnd() > winOn; SM.el("rect", { x: wx, y: wy, width: 12 * un, height: 19 * un, rx: 1.5 * un, fill: m.win[on ? 0 : 1], opacity: on ? 0.92 : 0.6 }, p); }
          x += w; } };
        plane(0.3, (p) => block(p, 0.3, m.planes[1], 520, 0.72));
        plane(0.55, (p) => block(p, 0.55, m.planes[2], 330, 0.5));
        plane(0.8, (p) => { for (let i = 0; i < 5; i++) { const x = P * (i + 0.5) / 5 + (rnd() - 0.5) * 90 * un; if (i % 2) tree(p, x, y, (150 + rnd() * 60) * un, false); else {
          SM.el("rect", { x: x - 4 * un, y: y - 300 * un, width: 8 * un, height: 302 * un, fill: m.trunk }, p); SM.el("path", { d: `M${x},${y - 296 * un} q0,${-34 * un} ${44 * un},${-34 * un}`, fill: "none", stroke: m.trunk, "stroke-width": 8 * un }, p);
          if (kind === "night") { SM.el("path", { d: `M${x + 34 * un},${y - 322 * un} L${x + 58 * un},${y - 322 * un} L${x + 170 * un},${y} L${x - 80 * un},${y} Z`, fill: grad("cone", "linearGradient", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#FFE2A0", 0.42], [1, "#FFE2A0", 0]]) }, p); SM.el("ellipse", { cx: x + 45 * un, cy: y + 14 * un, rx: 130 * un, ry: 15 * un, fill: "#FFE2A0", opacity: 0.16 }, p); }
          SM.el("ellipse", { cx: x + 46 * un, cy: y - 326 * un, rx: 17 * un, ry: 9 * un, fill: "#FFE9B4" }, p); } } });
      }
      plane(1, (p) => {
        SM.el("rect", { x: 0, y, width: P + 1, height: H * 1.6, fill: grad("soil", "linearGradient", { x1: 0, y1: y, x2: 0, y2: y + (H - y) * 1.05, gradientUnits: "userSpaceOnUse" }, [[0, m.ground[0]], [1, m.ground[1]]]) }, p);
        SM.el("rect", { x: 0, y, width: P + 1, height: 9 * un, fill: kind === "night" ? "#5A4F96" : "#FFFFFF", opacity: 0.28 }, p);
        const deep = H - y;
        for (let i = 0; i < 34; i++) { const k = rnd(), gy = y + 16 * un + deep * 0.9 * k * k, w = (40 + 170 * k) * un, x = rnd() * (P - w); SM.el("rect", { x, y: gy, width: w, height: (3 + 5 * k) * un, rx: 4 * un, fill: rnd() > 0.5 ? m.shade : "#FFFFFF", opacity: 0.07 + 0.06 * rnd() }, p); }
        if (kind === "meadow") for (let i = 0; i < 70; i++) { const k = rnd(), gy = y + 8 * un + deep * 0.85 * k, s = (9 + 20 * k) * un, x = 20 * un + rnd() * (P - 40 * un); SM.el("path", { d: `M${x - s * 0.5},${gy} q${s * 0.1},${-s * 0.7} ${-s * 0.2},${-s} M${x},${gy} q0,${-s * 0.8} ${s * 0.1},${-s * 1.3} M${x + s * 0.5},${gy} q0,${-s * 0.6} ${s * 0.4},${-s * 0.9}`, fill: "none", stroke: rnd() > 0.45 ? m.shade : m.leaf[2], "stroke-width": (2 + 2 * k) * un, "stroke-linecap": "round", opacity: 0.5 }, p); if (rnd() > 0.62) SM.el("circle", { cx: x + s * 0.12, cy: gy - s * 1.35, r: s * 0.26, fill: m.dot[Math.floor(rnd() * 3)] }, p); }
      });
      if (sc._fmShadows) sc._fmShadows();
    });
    const num = (p) => Number(gsap.getProperty(sc.cam, p)) || 0;
    after.push((t) => {
      if (t < sc.t0 - 0.05 || t > sc.t0 + sc.dur + 0.05) return;
      const k = num("scaleX") || 1, x = num("x"), y = num("y"), pan = (W / 2 - x) / k - W / 2, gy = sc.groundY, floor = y + gy * k;
      for (const l of layers) {
        const s = 1 + (k - 1) * l.depth, tx = W / 2 - (W / 2 + pan * l.depth) * s, line = gy + (floor - gy) * (0.35 + 0.65 * l.depth);
        const wrapped = tx - Math.floor((tx + P * s * 0.5) / (P * s)) * P * s;
        l.at.setAttribute("transform", `translate(${wrapped.toFixed(3)} ${(line - gy * s).toFixed(3)}) scale(${s.toFixed(5)})`);
      }
    });
  };
})(typeof window !== "undefined" ? window : globalThis);
