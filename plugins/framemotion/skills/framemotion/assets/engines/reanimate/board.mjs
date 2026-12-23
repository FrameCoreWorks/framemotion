// The board: Reanimate's black-on-white (or white-on-black) vector drawing, drawn in chalk on a lit
// blackboard. FrameCore Works code. The engine's SVG is not changed: the page lays it over the board
// through a filter, so `finish: "plain"` still shows Reanimate's own picture, byte for byte.
import {createRng} from '../kit/engine-kit.mjs';

// Drawings made of colour samples or pictures: turned to chalk they would show wrong colours.
const PICTURES = ['raster', 'map_projection_gif', 'map_projection_distortion', 'fe_morph'];
export const keepsItsColours = (name, svg) => PICTURES.includes(name) || svg.includes('<image');

/** True when the drawing's ground is light: no ground at all (the page is white) or a light one. */
export function lightGround(svg) {
  const m = svg.match(/<rect\b[^>]*>/);
  const at = m && svg.indexOf(m[0]) < 900 ? svg.slice(0, svg.indexOf(m[0]) + m[0].length) : '';
  return !/fill="(black|#000000|#000)"/.test(at) && !/fill:\s*(black|#000)/.test(at);
}

function boardCanvas(width, height, seed) {
  const c = new OffscreenCanvas(width, height), ctx = c.getContext('2d'), rng = createRng(seed), u = Math.min(width, height) / 1080;
  const far = Math.hypot(width, height);
  ctx.fillStyle = '#1d2a27';
  ctx.fillRect(0, 0, width, height);
  // What was wiped off before: broad, soft, slightly curved strokes of an eraser.
  ctx.filter = `blur(${22 * u}px)`;
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = rng.range(-0.1, 1) * width, y = rng.range(0, 1) * height, l = rng.range(0.2, 0.6) * width, tilt = rng.range(-0.55, 0.15) * l;
    ctx.strokeStyle = `rgba(205,225,215,${rng.range(0.015, 0.06).toFixed(3)})`;
    ctx.lineWidth = rng.range(40, 190) * u;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l / 2, y + tilt - 40 * u, x + l, y + tilt); ctx.stroke();
  }
  ctx.filter = 'none';
  // Dust left in the grain of the board: short streaks that follow the eraser.
  for (let i = 0; i < 1500; i++) {
    const x = rng.range(0, 1) * width, y = rng.range(0, 1) * height, l = rng.range(8, 70) * u;
    ctx.strokeStyle = `rgba(220,235,228,${rng.range(0.01, 0.05).toFixed(3)})`;
    ctx.lineWidth = rng.range(0.6, 1.8) * u;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y - l * 0.12); ctx.stroke();
  }
  // One lamp from the upper left; the corners fall away.
  const pour = (x, y, r, stops) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, color] of stops) g.addColorStop(at, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  };
  pour(width * 0.42, height * 0.42, far * 0.66, [[0, 'rgba(4,8,8,0)'], [0.4, 'rgba(4,8,8,0.08)'], [1, 'rgba(4,8,8,0.72)']]);
  pour(width * 0.34, height * 0.22, far * 0.5, [[0, 'rgba(255,236,200,0.2)'], [0.5, 'rgba(255,236,200,0.05)'], [1, 'rgba(255,236,200,0)']]);
  const px = ctx.getImageData(0, 0, width, height), d = px.data;
  for (let i = 0; i < d.length; i += 4) { const n = rng.range(-5, 5); d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(px, 0, 0);
  return c;
}

/** The tooth of the board: where the chalk did not catch, the stroke has holes. */
function toothCanvas(width, height, seed) {
  const c = new OffscreenCanvas(width, height), ctx = c.getContext('2d'), rng = createRng(seed);
  const px = ctx.createImageData(width, height), d = px.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = rng.range(0, 1) < 0.3 ? rng.range(70, 170) : rng.range(195, 255); }
  ctx.putImageData(px, 0, 0);
  return c;
}

async function address(canvas) {
  const blob = await canvas.convertToBlob({type: 'image/png'});
  const url = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(blob); });
  const img = new Image();
  img.src = url;
  await img.decode();
  return url;
}

/** Turn the page's stage into a board; returns the element the drawing goes into and its per-frame hook. */
export async function makeBoard(stage, {width, height, seed = 11}) {
  const u = Math.min(width, height) / 1080, tooth = 540;
  const [board, mask] = await Promise.all([address(boardCanvas(width, height, seed)), address(toothCanvas(tooth, tooth, seed + 1))]);
  stage.style.cssText += `;position:relative;overflow:hidden;isolation:isolate;background:url(${board}) 0 0/100% 100%`;
  stage.insertAdjacentHTML('beforebegin', `<svg width="0" height="0" style="position:absolute"><filter id="chalk" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feMorphology operator="dilate" radius="${(1.1 * u).toFixed(2)}" result="thick"/>
    <feTurbulence type="fractalNoise" baseFrequency="${(0.11 / u).toFixed(4)}" numOctaves="2" seed="${seed}" result="noise"/>
    <feDisplacementMap in="thick" in2="noise" scale="${(6 * u).toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="rough"/>
    <feGaussianBlur in="rough" stdDeviation="${(9 * u).toFixed(2)}" result="dust"/>
    <feComponentTransfer in="dust" result="faint"><feFuncR type="linear" slope="0.2"/><feFuncG type="linear" slope="0.2"/><feFuncB type="linear" slope="0.2"/></feComponentTransfer>
    <feBlend in="rough" in2="faint" mode="screen"/></filter></svg>`);
  const ink = document.createElement('div');
  ink.style.cssText = `position:absolute;inset:0;mix-blend-mode:screen;-webkit-mask:url(${mask}) 0 0/${tooth * u}px;mask:url(${mask}) 0 0/${tooth * u}px`;
  stage.append(ink);
  return {
    mount: ink,
    // A white page becomes the dark board and black ink becomes chalk; colours keep their hue.
    frame(svg) {
      const light = lightGround(svg);
      ink.style.background = light ? '#fff' : '#000';
      ink.style.filter = `${light ? 'invert(1) hue-rotate(180deg) ' : ''}saturate(0.85) brightness(0.95) url(#chalk)`;
    },
  };
}
