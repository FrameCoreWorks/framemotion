// An isometric object that comes apart, names its parts one by one, closes again and works: drawn from a film file
// (key-switch.json is the sample). Geometry and camera come from the bundled kit (kit/iso-kit.mjs); this file is
// original FrameCore Works code (Apache-2.0). Everything is a function of t.
import {circleRing, iso, roundedPlan, towardViewer} from '../kit/iso-kit.mjs';
import {ease, fitText, lerp, mixColor, safeBox, smoothstep, span, spring} from '../../engines/kit/craft.mjs';

const FACE = (weight) => (px) => `${weight} ${px}px "Archivo Narrow"`;

export async function createExplainer({canvas, film, width, height, fps = 30}) {
  const g = canvas.getContext('2d');
  canvas.width = width; canvas.height = height;
  const {ink, paper, accent, parts} = film, u = Math.min(width, height) / 1080, tall = height > width * 1.2;
  const words = [film.title ?? '', ...parts.flatMap((p) => [p.name, p.note ?? '', ...p.shapes.map((s) => s.text ?? '')])].join('');
  await Promise.all([FACE(700)(40), FACE(500)(40)].map((font) => document.fonts.load(font, words)));
  const colour = (m) => (m === 'ink' ? ink : film.materials[m] ?? m);
  const [apart0, apart1] = film.apart, [close0, close1] = film.close, press = film.press;

  // where things go: the object on the left, the names in one column on the right
  const box = safeBox(width, height), top = Math.max(...parts.map((p) => p.lift + partTop(p)));
  const title = film.title ? fitText(g, film.title, {font: FACE(700), width: tall ? box.width : width * 0.3, max: (tall ? 128 : 104) * u, maxLines: tall ? 1 : 3}) : null;
  const area = tall ? {x: width * 0.08, y: box.y + title.height + 20 * u, w: width * 0.44, h: height * 0.86 - box.y - title.height}
    : {x: width * 0.33, y: height * 0.05, w: width * 0.3, h: height * 0.9};
  const near = tall ? {x: width * 0.09, w: width * 0.82} : {x: width * 0.31, w: width * 0.44};      // the finished object: larger, nearer the middle
  const reach = Math.max(...parts.flatMap((p) => p.shapes.filter((s) => s.h).map((s) => s.radius ?? Math.hypot(...s.size) / 2)));
  const names = {x: tall ? width * 0.6 : width * 0.7, w: tall ? width - box.x - width * 0.6 : width * 0.24};
  const nameSize = Math.min(...parts.map((p) => fitText(g, p.name, {font: FACE(700), width: names.w, max: (tall ? 50 : 46) * u, maxLines: 1}).size));
  const noteSize = Math.min(...parts.map((p) => (p.note ? fitText(g, p.note, {font: FACE(500), width: names.w, max: (tall ? 34 : 31) * u, maxLines: 1}).size : 999)));

  const openAt = (i, t) => {           // 0 closed .. 1 apart; the top part leaves first and comes back last
    const n = parts.length - 1, order = n ? (n - i) / n : 0;
    const out = ease.inOutCubic(span(apart0 + order * 0.35, apart1 - (1 - order) * 0.35, t));
    return out * (1 - ease.inOutCubic(span(close0 + (1 - order) * 0.25, close1 - order * 0.25, t)));
  };
  const pressAt = (t) => (press ? smoothstep(press.at - 0.09, press.at, t) * (t < press.at + 0.3 ? 1 : 1 - spring(t - press.at - 0.3, {hz: 3.2, damping: 0.55})) : 0);

  const first = apart1 - 0.55, gap = Math.min(0.32, (close0 - 1.6 - first) / parts.length);
  const named = (i, t) => { const at = first + (parts.length - 1 - i) * gap; return smoothstep(at, at + 0.12, t) * (1 - smoothstep(at + 0.3, at + 0.62, t)); };   // names run from the top part down

  function seek(t) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none'; g.lineJoin = g.lineCap = 'round'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const light = g.createRadialGradient(area.x + area.w / 2, height * 0.5, 0, area.x + area.w / 2, height * 0.5, Math.hypot(width, height) * 0.62);
    light.addColorStop(0, mixColor(paper, '#ffffff', 0.62)); light.addColorStop(0.55, mixColor(paper, ink, 0.05)); light.addColorStop(1, mixColor(paper, ink, 0.24));
    g.fillStyle = light; g.fillRect(0, 0, width, height);

    // camera: a slow turn, always ahead of the parts; close on the finished object, back far enough for the whole stack when it is apart
    const wide = ease.inOutSine(span(apart0 - 0.2, lerp(apart0, apart1, 0.6), t)) * (1 - ease.inOutSine(span(lerp(close0, close1, 0.35), close1 + 0.25, t)));
    const elevation = 27, rise = Math.cos((elevation * Math.PI) / 180), flat = Math.sin((elevation * Math.PI) / 180), unit = Math.sqrt(1.6);
    const closed = Math.max(...parts.map(partTop));
    const fit = (h, w = area.w) => Math.min(w / (2 * reach), area.h / (h * rise + 2 * reach * flat)) / unit;
    const scale = lerp(fit(closed * 1.35, near.w) * (1 + 0.04 * span(0, apart0, t) + 0.05 * span(close1, film.seconds, t)), fit(top), wide), mid = lerp(closed, top, wide) / 2;
    const P = {scale, azimuth: lerp(...film.turn, ease.inOutSine(t / film.seconds)), elevation, origin: [lerp(near.x + near.w / 2, area.x + area.w / 2, wide), area.y + area.h / 2 + mid * rise * scale * unit]};
    const k = scale * unit, line = Math.max(1.6 * u, 0.09 * k), down = pressAt(t) * (press?.by ?? 0);

    mat();
    // the lamp stands above, to the left and in front: every part throws its shadow to the right and back, softer the higher it hangs
    const az = (P.azimuth * Math.PI) / 180, away = [0.62 * Math.sin(az) - 0.3 * Math.cos(az), -0.62 * Math.cos(az) - 0.3 * Math.sin(az)];
    g.save(); g.fillStyle = mixColor(ink, '#20284a', 0.4);
    parts.forEach((part, i) => {
      const s = part.shapes[0]; if (!s.size && !s.radius) return;
      const z = s.z + part.lift * openAt(i, t) + (i ? 0 : 0.4), soft = 0.5 + z * 0.16;
      g.filter = `blur(${(soft * k).toFixed(1)}px)`; g.globalAlpha = 0.34 / (1 + z * 0.035);
      fillRing(plan(s, 0.3).map(([x, y]) => [x + away[0] * (z + (s.h ?? 0) * 0.5), y + away[1] * (z + (s.h ?? 0) * 0.5)]), 0);
    });
    g.filter = `blur(${(0.7 * k).toFixed(1)}px)`; g.globalAlpha = 0.5; fillRing(plan(parts[0].shapes[0], 0.15), 0); g.restore();
    axis();

    const anchors = [];
    parts.forEach((part, i) => {
      const open = openAt(i, t), lift = part.lift * open - (press?.parts.includes(part.name) ? down : 0);
      if (i) dropShade(parts[i - 1], part, parts[i - 1].lift * openAt(i - 1, t), lift);
      for (const s of part.shapes) shape(s, lift, press?.squeeze?.includes(part.name) ? down : 0, press && t >= press.at && t < press.at + 0.42 && press.light === part.name);
      // a part that sits inside the one below is hidden by its near wall: that wall is drawn again over it
      const below = parts.findLastIndex((q, n) => n < i && q.shapes[0].wall);
      if (below >= 0) { const s = parts[below].shapes[0], l = parts[below].lift * openAt(below, t); if (part.shapes[0].z + lift < s.z + s.h + l && part.shapes[0].size?.[0] !== s.size[0]) nearWall(s, l); }
      if (named(i, t) > 0.01) glow(part, lift, named(i, t));
      anchors.push(anchorOf(part, lift, P));
    });
    if (title) drawTitle(t);
    labels(t, anchors);

    // ---- drawing, in the camera P ----
    /** The cutting mat the object stands on: a fine grid that turns with the camera and fades into the table. */
    function mat() {
      const step = reach / 4, n = 26, at = parts[0].shapes[0].at ?? [0, 0], c = iso([...at, 0], P);
      g.save();
      for (const [every, weight, alpha] of [[1, 1, 0.13], [4, 1.8, 0.24]]) {
        const fade = g.createRadialGradient(...c, 0, ...c, Math.hypot(width, height) * 0.56), tone = mixColor(ink, '#3a5a8c', 0.45);
        fade.addColorStop(0, tone); fade.addColorStop(1, `${tone.length === 7 ? tone : ink}00`);
        g.strokeStyle = fade; g.lineWidth = weight * u; g.globalAlpha = alpha; g.beginPath();
        for (let q = -n; q <= n; q += every) for (const flip of [false, true]) {
          const a = [at[0] + q * step, at[1] - n * step], b = [at[0] + q * step, at[1] + n * step], turn = ([x, y]) => (flip ? [at[0] + y - at[1], at[1] + x - at[0]] : [x, y]);
          g.moveTo(...iso([...turn(a), 0], P)); g.lineTo(...iso([...turn(b), 0], P));
        }
        g.stroke();
      }
      g.restore();
    }
    /** A part lights up along its outline while its name is being written. */
    function glow(part, lift, amount) {
      const s = part.shapes.find((q) => q.size || q.radius); if (!s) return;
      const low = plan(s), high = s.top ? plan(s, 0, s.top) : low;
      g.save(); g.globalAlpha = amount; g.strokeStyle = accent; g.shadowColor = accent; g.shadowBlur = 22 * u; g.lineWidth = line * 1.7;
      trace(hullOf([...low.map(([x, y]) => iso([x, y, s.z + lift], P)), ...high.map(([x, y]) => iso([x, y, s.z + (s.h ?? 0) + lift], P))])); g.stroke(); g.restore();
    }
    /** The line the parts slide along, as in an assembly drawing: only seen between them. */
    function axis() {
      if (wide < 0.02) return;
      const at = parts[0].shapes[0].at ?? [0, 0], a = iso([...at, 0], P), b = iso([...at, lerp(closed, top, openAt(parts.length - 1, t)) + 5], P);
      g.save(); g.globalAlpha = 0.55 * wide; g.strokeStyle = ink; g.lineWidth = 2 * u; g.setLineDash([16 * u, 7 * u, 3 * u, 7 * u]);
      g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.restore();
    }
    function plan(s, grow = 0, size = s.size) {
      if (s.radius) return circleRing(s.at[0], s.at[1], s.radius + grow, 56);
      return roundedPlan({x: s.at[0] - size[0] / 2 - grow, y: s.at[1] - size[1] / 2 - grow, w: size[0] + 2 * grow, d: size[1] + 2 * grow, r: s.r ?? 0}, 7);
    }
    function trace(points) { g.beginPath(); points.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
    function fillRing(ring, z) { trace(ring.map(([x, y]) => iso([x, y, z], P))); g.fill(); }
    /** Brightness of a face by its normal: lamp above, to the left and a little in front. */
    function shade(base, nx, ny, nz) {
      const a = (P.azimuth * Math.PI) / 180, left = -Math.sin(a) * nx + Math.cos(a) * ny, front = Math.cos(a) * nx + Math.sin(a) * ny;
      const l = 0.80 * nz + 0.42 * left + 0.20 * front;
      return l > 0.62 ? mixColor(base, '#ffffff', Math.min(0.5, (l - 0.62) * 0.75)) : mixColor(base, mixColor(ink, '#2b3358', 0.5), Math.min(0.6, (0.62 - l) * 0.62));
    }
    function walls(low, high, z0, z1, base, {inside = false} = {}) {
      const [vx, vy] = towardViewer(P), n = low.length, lean = Math.hypot(low[0][0] - high[0][0], low[0][1] - high[0][1]) / Math.max(1e-6, z1 - z0);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, dx = low[j][0] - low[i][0], dy = low[j][1] - low[i][1], len = Math.hypot(dx, dy) || 1;
        let nx = dy / len, ny = -dx / len; if (inside) { nx = -nx; ny = -ny; }
        if (nx * vx + ny * vy <= 1e-6) continue;
        const q = [[...low[i], z0], [...low[j], z0], [...high[j], z1], [...high[i], z1]].map((p) => iso(p, P)), c = Math.hypot(1, lean);
        trace(q);
        const face = shade(base, nx / c, ny / c, (inside ? -lean : lean) / c * 0.8), foot = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], head = [(q[2][0] + q[3][0]) / 2, (q[2][1] + q[3][1]) / 2];
        const fall = g.createLinearGradient(...foot, ...head);      // darker towards the foot, with a little light coming back from the table
        fall.addColorStop(0, mixColor(face, ink, inside ? 0.34 : 0.13)); fall.addColorStop(0.22, mixColor(face, ink, inside ? 0.26 : 0.17)); fall.addColorStop(0.72, face); fall.addColorStop(1, mixColor(face, '#ffffff', inside ? 0 : 0.13));
        g.fillStyle = fall; g.fill(); g.strokeStyle = g.fillStyle; g.lineWidth = 1; g.stroke();
      }
    }
    function outline(low, high, z0, z1) {        // the outside line of a solid, and a light edge where the top meets the wall
      const hull = hullOf([...low.map(([x, y]) => iso([x, y, z0], P)), ...high.map(([x, y]) => iso([x, y, z1], P))]);
      g.strokeStyle = ink; g.lineWidth = line; trace(hull); g.stroke();
    }
    function lightEdge(ring, z, base) {
      const [vx, vy] = towardViewer(P), cx = mean(ring, 0), cy = mean(ring, 1), pts = ring.filter(([x, y]) => (x - cx) * vx + (y - cy) * vy > 0);
      pts.sort((a, b) => iso([...a, z], P)[0] - iso([...b, z], P)[0]);
      g.beginPath(); pts.forEach((p, n) => { const [x, y] = iso([...p, z], P); if (n) g.lineTo(x, y); else g.moveTo(x, y); });
      g.strokeStyle = mixColor(base, '#ffffff', 0.62); g.lineWidth = line * 0.9; g.stroke();
    }
    function nearWall(s, lift) {
      const base = colour(s.material), ring = plan(s), inner = plan(s, -s.wall), z0 = s.z + lift, z1 = z0 + s.h, [vx, vy] = towardViewer(P), n = ring.length;
      walls(ring, ring, z0, z1, base);
      g.fillStyle = shade(base, 0, 0, 1);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((ring[i][0] + ring[j][0] - 2 * s.at[0]) * vx + (ring[i][1] + ring[j][1] - 2 * s.at[1]) * vy <= 0) continue;
        trace([ring[i], ring[j], inner[j], inner[i]].map((p) => iso([...p, z1], P))); g.fill(); g.strokeStyle = g.fillStyle; g.lineWidth = 1; g.stroke(); }
      lightEdge(ring, z1, base);
    }
    function shape(s, lift, squeeze, lit) {
      const base = colour(s.material);
      if (s.type === 'line') { g.beginPath(); s.points.forEach((p, n) => { const [x, y] = iso([...p, s.z + lift], P); if (n) g.lineTo(x, y); else g.moveTo(x, y); }); g.strokeStyle = base; g.lineWidth = 0.42 * k; g.stroke();
        for (const p of [s.points[0], s.points.at(-1)]) { g.fillStyle = base; fillRing(circleRing(p[0], p[1], 0.7, 24), s.z + lift); } return; }
      if (s.type === 'text') {
        const [x, y] = iso([...s.at, s.z + lift], P), a = iso([s.at[0] + 1, s.at[1], s.z + lift], P), b = iso([s.at[0], s.at[1] + 1, s.z + lift], P);
        g.save(); g.setTransform(a[0] - x, a[1] - y, b[0] - x, b[1] - y, x, y); g.scale(0.1, 0.1);       // letters lie on the face
        g.font = FACE(700)(s.size * 10); g.textAlign = 'center'; g.fillStyle = base; g.globalAlpha = 0.88; g.fillText(s.text, 0, s.size * 3.4); g.restore(); return;
      }
      if (s.type === 'coil') { coil(s, lift, squeeze, base); return; }
      const low = plan(s), high = s.top ? plan(s, 0, s.top) : low, z0 = s.z + lift, z1 = z0 + s.h, topColour = shade(base, 0, 0, 1);
      walls(low, high, z0, z1, base);
      const span2 = high.map((p) => iso([...p, z1], P)), x0 = Math.min(...span2.map((p) => p[0])), x1 = Math.max(...span2.map((p) => p[0])), y0 = Math.min(...span2.map((p) => p[1])), y1 = Math.max(...span2.map((p) => p[1]));
      const sheen = g.createLinearGradient(x0, y0, x1, y1);           // lamp light pools on the near left of a top face
      sheen.addColorStop(0, mixColor(topColour, '#ffffff', 0.2)); sheen.addColorStop(0.45, topColour); sheen.addColorStop(1, mixColor(topColour, ink, 0.13));
      g.fillStyle = sheen; fillRing(high, z1);
      if (s.wall || s.hole) {
        const hole = s.hole ? plan({...s, r: 0.5}, 0, s.hole) : plan(s, -s.wall), deep = s.hole ? z0 : z0 + (s.floor ?? 0);
        g.save(); trace(hole.map((p) => iso([...p, z1], P))); g.clip();
        g.fillStyle = mixColor(base, ink, s.hole ? 0.78 : 0.42); fillRing(hole, deep); if (s.hole) { g.fillRect(0, 0, width, height); }
        walls(hole, hole, deep, z1, mixColor(base, ink, 0.32), {inside: true}); g.restore();
        g.strokeStyle = mixColor(base, ink, 0.72); g.lineWidth = line * 0.7; trace(hole.map((p) => iso([...p, z1], P))); g.stroke();
      }
      if (s.dish) {                                  // a shallow hollow for the fingertip
        const c = iso([...s.at, z1], P), e = iso([s.at[0] + s.top[0] / 2, s.at[1], z1], P), r = Math.hypot(e[0] - c[0], e[1] - c[1]) * 1.25;
        g.save(); trace(high.map((p) => iso([...p, z1], P))); g.clip(); const d = g.createLinearGradient(c[0] - r, c[1] - r * 0.4, c[0] + r, c[1] + r * 0.4);
        d.addColorStop(0, mixColor(topColour, ink, 0.13)); d.addColorStop(0.55, topColour); d.addColorStop(1, '#ffffff'); g.fillStyle = d; fillRing(plan(s, -0.9, s.top), z1); g.restore();
      }
      lightEdge(high, z1, base); outline(low, high, z0, z1);
      if (s.light) {
        const on = lit ? 1 : 0, [x, y] = iso([...s.at, z1], P), r = 9 * k;
        if (on) { const halo = g.createRadialGradient(x, y, 0, x, y, r); halo.addColorStop(0, `${accent}e0`); halo.addColorStop(0.25, `${accent}66`); halo.addColorStop(1, `${accent}00`); g.fillStyle = halo; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.fillStyle = '#fff4d8'; fillRing(high, z1); }
      }
    }
    function coil(s, lift, squeeze, base) {
      const n = Math.round(s.turns * 28), h = s.h - squeeze, z0 = s.z + lift, points = Array.from({length: n + 1}, (_, i) => {
        const a = (i / 28) * 2 * Math.PI, flatEnd = Math.min(1, Math.max(0, ((i / 28) - 0.8) / (s.turns - 1.6)));
        return [s.at[0] + s.radius * Math.cos(a), s.at[1] + s.radius * Math.sin(a), z0 + s.wire / 2 + flatEnd * (h - s.wire)];
      });
      const [vx, vy] = towardViewer(P), runs = [[], []];
      for (let i = 0; i < n; i++) runs[(points[i][0] - s.at[0]) * vx + (points[i][1] - s.at[1]) * vy > 0 ? 1 : 0].push(i);
      for (const [near, run] of runs.entries()) {     // the far half of every turn first
        const path = new Path2D(); let last = -2;
        for (const i of run) { const a = iso(points[i], P), b = iso(points[i + 1], P); if (i !== last + 1) path.moveTo(...a); path.lineTo(...b); last = i; }
        g.lineCap = near ? 'butt' : 'round';
        g.strokeStyle = ink; g.lineWidth = s.wire * k + 2 * line; g.stroke(path);
        g.strokeStyle = near ? base : mixColor(base, ink, 0.45); g.lineWidth = s.wire * k; g.stroke(path);
        if (near) { g.save(); g.translate(0, -s.wire * k * 0.18); g.strokeStyle = mixColor(base, '#ffffff', 0.75); g.lineWidth = s.wire * k * 0.3; g.stroke(path); g.restore(); }
      }
      g.lineCap = 'round';
    }
    /** The soft shadow of a part on the one below, fading as they separate. */
    function dropShade(under, over, liftUnder, liftOver) {
      const s = under.shapes[0], o = over.shapes[0]; if (!s.size || !(o.size || o.radius) || s.wall) return;
      const z = s.z + s.h + liftUnder, gap = o.z + liftOver - z; if (gap < 0) return;
      g.save(); trace((s.top ? plan(s, 0, s.top) : plan(s)).map((p) => iso([...p, z], P))); g.clip();
      g.globalAlpha = 0.42 * Math.exp(-gap / 9); g.filter = `blur(${((0.5 + gap * 0.22) * k).toFixed(1)}px)`; g.fillStyle = ink; fillRing(plan(o, 0.5), z); g.restore();
    }
  }

  /** The right-hand edge of a part, half way up: where the line to its name starts. */
  function anchorOf(part, lift, P) {
    let best = null;
    for (const s of part.shapes) {
      if (!s.size?.length && !s.radius) continue;
      const ring = s.radius ? circleRing(...s.at, s.radius, 32) : roundedPlan({x: s.at[0] - s.size[0] / 2, y: s.at[1] - s.size[1] / 2, w: s.size[0], d: s.size[1], r: s.r ?? 0});
      for (const [x, y] of ring) { const p = iso([x, y, s.z + lift + s.h / 2], P); if (!best || p[0] > best[0]) best = p; }
    }
    return best;
  }

  /** Names appear from the top down, each with a line that grows from its part; they leave before the object closes. */
  function labels(t, anchors) {
    const n = parts.length, away = smoothstep(close0 - 0.3, close0, t);
    const pitch = Math.max((nameSize + noteSize) * 1.32, 0), rows = anchors.map(([, y], i) => ({i, y})).sort((a, b) => a.y - b.y);
    for (let pass = 0; pass < 40; pass++) for (let q = 1; q < n; q++) { const miss = pitch - (rows[q].y - rows[q - 1].y); if (miss > 0) { rows[q].y += miss / 2; rows[q - 1].y -= miss / 2; } }
    const shift = Math.max(0, box.y + (tall ? title?.height ?? 0 : 0) + nameSize - rows[0].y) - Math.max(0, rows.at(-1).y + noteSize - (tall ? height * 0.84 : height * 0.94));
    rows.forEach(({i, y: at}, order) => {
      const y = at + shift, k = ease.outCubic(span(first + order * gap, first + order * gap + 0.5, t)) * (1 - away);
      if (k <= 0) return;
      const [ax, ay] = anchors[i], end = names.x - 18 * u, bend = end - 46 * u, part = parts[i];
      g.globalAlpha = Math.min(1, k * 2); g.strokeStyle = ink; g.lineWidth = 2 * u;
      const total = Math.hypot(bend - ax, y - ay) + end - bend, run = total * k, slope = total - (end - bend), m = Math.min(1, run / slope);
      g.beginPath(); g.moveTo(ax + 7 * u, ay); g.lineTo(lerp(ax, bend, m), lerp(ay, y, m)); if (run > slope) g.lineTo(bend + run - slope, y); g.stroke();
      g.fillStyle = accent; g.beginPath(); g.arc(ax, ay, 6 * u * Math.min(1, k * 3), 0, 7); g.fill();
      const show = smoothstep(0.35, 1, k); g.globalAlpha = show; g.fillStyle = ink;
      g.font = FACE(700)(nameSize); g.fillText(part.name, names.x + (1 - show) * 16 * u, y + nameSize * (part.note ? 0.12 : 0.35));
      if (part.note) { g.font = FACE(500)(noteSize); g.globalAlpha = show * 0.72; g.fillText(part.note, names.x + (1 - show) * 16 * u, y + nameSize * 0.12 + noteSize * 1.12); }
    });
    g.globalAlpha = 1;
  }

  function drawTitle(t) {
    g.font = FACE(700)(title.size); g.fillStyle = ink;
    title.lines.forEach((row, i) => {
      const k = ease.outCubic(span(0.1 + i * 0.1, 0.65 + i * 0.1, t));
      g.globalAlpha = k; g.fillText(row, tall ? box.x : width * 0.055, box.y + (i + 0.82) * title.lineHeight + (1 - k) * 26 * u);
    });
    g.globalAlpha = 1;
  }
  return {seek, width, height, fps, duration: film.seconds};
}

const mean = (ring, axis) => ring.reduce((sum, p) => sum + p[axis], 0) / ring.length;
const partTop = (p) => Math.max(...p.shapes.map((s) => s.z + (s.h ?? 0)));
function hullOf(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const out = []; for (const p of list) { while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); } return out.slice(0, -1); };
  return [...half(sorted), ...half(sorted.reverse())];
}
