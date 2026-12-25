// FrameMotion's player for one pixelfx effect: every frame is a pure function of its time.
// It follows upstream's tools/lib/fxlib.mjs renderFrames (pixelfx, MIT, Copyright (c) 2026 Patch): an
// effect with the same seed, stepped 1/fps at a time from 0 to the frame, drawn over a backdrop with the
// stand-in actor, then scaled up with whole pixels (no smoothing) to the film's size.
import { hex, createFrame, clearFrame, createFx, composite, painterFor, drawActor, stockActor, actorAlphaOf, backdrop } from '../src/core/index.js';
import { ROOMS, room } from './rooms.js';

const SPEC = window.PIXEL_SPEC;   // {fx, options, seed, bg, actor, scale, seconds, width, height, fps, bg2, swap}: a transition stands in `bg` until `swap` seconds, when it covers the frame, and in `bg2` after
const mod0 = await import(`../src/fx/${SPEC.fx}.js`);
const meta = { fps: 30, bg: 'dark', loop: false, duration: 1, tags: [], options: {}, ...mod0.meta };
const mod = { ...mod0, meta };
const [EW, EH] = meta.size, [OX, OY] = meta.origin;
const W = SPEC.width, H = SPEC.height;
// Whole-pixel scale: as given, or the largest that fits the effect in 60% of the height (a full-screen effect
// such as a transition fills the frame).
const screen = EW >= 320 && Math.abs(EW / EH - 16 / 9) < 0.05;
// In a tall film a full-screen effect lies on its side, so it still covers the whole frame.
const turned = screen && H > W, FW = turned ? EH : EW, FH = turned ? EW : EH;
const k = SPEC.scale ?? Math.max(1, screen ? Math.ceil(Math.max(W / FW, H / FH) - 1e-6) : Math.floor( Math.min(W / EW, (H * 0.6) / EH)));
// The pixel grid covers the whole film: the effect sits in the middle, the backdrop fills the rest.
const w = Math.ceil(W / k), h = Math.ceil(H / k), mx = Math.floor((w - EW) / 2), my = Math.floor((h - EH) / 2);
const fps = meta.fps;   // the effect's own step, so the motion matches upstream's renders
const place = (bg) => (ROOMS.includes(bg) ? room(bg, w, h, SPEC.floor ? h * SPEC.floor : OY + my, screen ? w >> 1 : OX + mx, screen ? (bg === 'hall' ? 4.2 : 1.8) : 1) : null);
const surface = (name) => {
  const light = place(name);
  return {light, bg: light || name === 'none' ? null : backdrop(name, w, h, OY + my)};
};
const first = surface(SPEC.bg ?? meta.bg);
// "none" requests just the cut as an overlay, transparent on both sides.
const second = SPEC.bg2 && SPEC.bg !== 'none' ? surface(SPEC.bg2) : first;
const shown = createFrame(w, h, -mx, -my);
const side = turned ? createFrame(h, w, -Math.floor((h - EW) / 2), -Math.floor((w - EH) / 2)) : shown;   // what the effect draws on
const turn = () => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const to = y * w + x, from = x * h + (h - 1 - y); shown.color[to] = side.color[from]; shown.light[to] = side.light[from]; } };
const rgba = new Uint8ClampedArray(w * h * 4), shone = first.light || second.light ? new Uint8ClampedArray(w * h * 4) : rgba, img = new ImageData(shone, w, h);
const small = new OffscreenCanvas(w, h), sg = small.getContext('2d');
const canvas = document.getElementById('c');
canvas.width = W; canvas.height = H;
const g = canvas.getContext('2d');
g.imageSmoothingEnabled = false;
const seconds = SPEC.seconds ?? (meta.loop ? meta.duration * 2 : meta.duration + 0.5);

window.FILM_INFO = { W, H, FPS: SPEC.fps, frames: Math.round(seconds * SPEC.fps) };
// The explosion advances only in update(). Keep one cursor for forward seeks and
// replay the identical fixed steps on rewind. Other effects may mutate during draw.
const incremental = SPEC.fx === 'explosions/big-explosion';
let inst, cursor = 0;
window.renderFrameAt = async (t) => {
  const steps = Math.round(Math.max(0, t) * fps);
  if (!incremental || !inst || steps < cursor) {
    inst = createFx(mod, { x: OX, y: OY, ...(SPEC.seed !== undefined ? { seed: SPEC.seed } : {}), ...(SPEC.options ?? {}) });
    cursor = 0;
  }
  for (; cursor < steps; cursor++) inst.update(1 / fps);
  const actor = meta.actor && SPEC.actor !== false ? inst.options.actor ?? stockActor() : null;
  clearFrame(side);
  inst.draw(side, 'back');
  if (actor) drawActor(painterFor(side).place(OX, OY, !!SPEC.options?.flip), actor,
    actorAlphaOf(mod, meta.loop ? inst.t % meta.duration : Math.min(inst.t, meta.duration), inst.options));
  inst.draw(side, 'front');
  if (turned) turn();
  // A cropped preview can be completely covered before the full-size wipe is.
  // Prove the cover from the effect's own opaque ink, before adding the room.
  if (SPEC.fx === 'transitions/slash-wipe') {
    const ink = hex(inst.options.color) >>> 0;
    window.__fmWipeCovered = shown.color.every((pixel) => pixel === ink);
  }
  const {bg, light} = t >= SPEC.swap ? second : first;
  composite(shown, light ? rgba : shone, bg);
  if (light) light(rgba, shone);
  sg.putImageData(img, 0, 0);
  g.clearRect(0, 0, W, H);
  g.drawImage(small, 0, 0, w * k, h * k);
};
window.__ready = true;
