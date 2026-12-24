// The sunlit finish of the launch-globe engine (FrameCore Works code, Apache-2.0). Upstream's Earth is a dark ball
// with land that is hard to see. These edits, made while the page is built, put a sun behind its upper right: land
// that brightens towards it, sea with a glint, a burning edge of air, and stars that stay in place while the camera
// flies. Routes, pins, cards, camera, words, data and palette stay the film's.
const SUN = 'const sunOf = (cam) => { const d = [0, 1, 2].map((i) => cam.r[i] * 0.72 + cam.u[i] * 0.6 - cam.v[i] * 0.36), l = Math.hypot(...d); return d.map((q) => q / l); };';
export default [
  // the small words keep 4.5:1 over brighter land and sea, with room for how another computer draws thin letters
  ["label: '#A0B5AF'", "label: '#B9CCC6'"],
  ["coords: '#9CB8AB'", "coords: '#B0C8BD'"],
  ["statLabel: '#8D918F'", "statLabel: '#A0A5A2'"],
  ["source: '#858585'", "source: '#A3A3A3'"],
  ['function drawSparkle(c, q, cam) {', `${SUN}
const mix2 = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((q, i) => Math.round(q + (y[i] - q) * k).toString(16).padStart(2, '0')).join(''); };
let SKY = null;
function drawStars(c, cam) {                       // fixed in space: the sky turns with the camera, never with the clock
  if (!SKY) { const r = mulberry32(90125); SKY = Array.from({length: 21000}, () => { const z = 2 * r() - 1, a = TAU * r(), q = Math.sqrt(1 - z * z), m = r(); return [q * Math.cos(a), q * Math.sin(a), z, 0.12 + 0.88 * Math.pow(m, 9), r()]; }); }
  for (const [x, y, z, m, tint] of SKY) {
    const d = x * cam.v[0] + y * cam.v[1] + z * cam.v[2]; if (d < 0.2) continue;
    const sx = cam.cx + cam.F * (x * cam.r[0] + y * cam.r[1] + z * cam.r[2]) / d, sy = cam.cy - cam.F * (x * cam.u[0] + y * cam.u[1] + z * cam.u[2]) / d;
    if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
    c.fillStyle = tint > 0.82 ? '#ffd9b0' : tint < 0.3 ? '#b9d4ff' : '#ffffff'; c.globalAlpha = 0.25 + 0.7 * m;
    const s = (0.55 + 0.95 * m) * K; c.beginPath(); c.arc(sx, sy, s, 0, TAU); c.fill();
    if (m > 0.8) { c.globalAlpha = 0.1; c.beginPath(); c.arc(sx, sy, s * 2.6, 0, TAU); c.fill(); }
  }
  c.globalAlpha = 1;
}
function drawSparkle(c, q, cam) {`],
  ['  drawSparkle(c, q, cam);\n', '  drawStars(c, cam);\n'],
  ["x.globalAlpha = bo; x.fillStyle = col('body'); x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); });", `x.globalAlpha = bo; x.fillStyle = col('body'); x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill();
    // the sea: lit from the sun's side, night on the other, and the sun's own glint on the water
    const a = Math.atan2(-0.64, 0.77) - Math.atan2(L.uy, L.ux), sx = Math.cos(a), sy = Math.sin(a), sea = mix2(col('body'), col('atmo'), 0.3), deep = mix2(col('body'), col('atmo'), 0.1);
    let g = x.createRadialGradient(sx * 0.72, sy * 0.72, 0, sx * 0.4, sy * 0.4, 1.35);
    g.addColorStop(0, sea); g.addColorStop(0.42, deep); g.addColorStop(1, rgba(col('body'), 0));
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill();
    x.globalCompositeOperation = 'lighter';
    g = x.createRadialGradient(sx * 0.6, sy * 0.6, 0, sx * 0.6, sy * 0.6, 0.42);
    g.addColorStop(0, rgba(col('white'), 0.07)); g.addColorStop(0.3, rgba(col('atmo'), 0.07)); g.addColorStop(1, rgba(col('atmo'), 0));
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); });
  if (ra > 0.002) {                                 // air over the sunlit edge: thin, white at its heart, gone on the night side
    c.globalCompositeOperation = 'lighter';
    inLimb(c, L, 1, (x) => {
      const a = Math.atan2(-0.64, 0.77) - Math.atan2(L.uy, L.ux), out = 1 + 0.035 + 0.03 * close, n = 240;
      for (const [from, to, colour, power, thin] of [[1, out, col('rimLit'), 0.5, 1.6], [0.965, 1.006, col('rimLit'), 0.55, 2.2], [0.993, 1.005, col('white'), 0.85, 5]]) {
        const g = x.createRadialGradient(0, 0, from, 0, 0, to), inner = from < 1;
        g.addColorStop(0, rgba(colour, inner ? 0 : power * ra)); if (inner) g.addColorStop(0.8, rgba(colour, power * ra)); g.addColorStop(1, rgba(colour, 0));
        x.fillStyle = g;
        for (let i = 0; i < n; i++) {
          const m = a + (i + 0.5 - n / 2) * TAU / n, k = Math.pow(Math.max(0, 0.5 + 0.5 * Math.cos(m - a)), thin * 2); if (k < 0.004) continue;
          x.globalAlpha = k; x.beginPath(); x.arc(0, 0, to, m - Math.PI / n, m + Math.PI / n); x.arc(0, 0, from, m + Math.PI / n, m - Math.PI / n, true); x.fill();
        }
      }
    });
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }`],
  ['  const base = [0.95, 0.95, 1, 1];\n', '  const base = [0.95, 0.95, 1, 1], sun = sunOf(cam);\n'],
  ['    VA[j] = Math.round(a * base[0] * (1 - wr) * (1 - wl) * NLEV);\n    VA[j + 1] = Math.round(a * base[1] * wr * (1 - wl) * NLEV);', `    const day = 0.3 + 0.7 * sstep(-0.35, 0.85, x * sun[0] + y * sun[1] + z * sun[2]);
    VA[j] = Math.round(a * base[0] * day * (1 - wr) * (1 - wl) * NLEV);
    VA[j + 1] = Math.round(a * base[1] * (0.45 + 0.55 * day) * wr * (1 - wl) * NLEV);`],
  ["    c.fillStyle = col(roles[L]);\n    for (let lv = 1;", "    c.fillStyle = L === 0 ? mix2(col('land'), col('text'), 0.42) : L === 1 ? mix2(col('region'), col('lit'), 0.5) : col(roles[L]);\n    for (let lv = 1;"],
];
