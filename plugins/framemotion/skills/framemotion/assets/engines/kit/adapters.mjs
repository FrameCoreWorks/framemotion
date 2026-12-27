// Adapters that turn an engine's own frame API into the FrameMotion engine contract.
// Original FrameCore Works code (Apache-2.0). Runs in the browser and in Node.
import {defineEngine} from './engine-kit.mjs';

/**
 * A page that exposes renderFrame(seconds) (the bundled Animate and Anatomy engines do) becomes
 * a contract engine. renderFrame must depend on its argument only. It may be async (kaventro films await their
 * setup): seek returns its promise, so the renderer captures the frame only once it is drawn.
 */
export function fromRenderFrame({id, renderFrame, width, height, fps, duration}) {
  if (typeof renderFrame !== 'function') throw new TypeError('renderFrame(seconds) is required.');
  return defineEngine({id, width, height, fps, duration, seek: (t) => renderFrame(t)});
}

/**
 * The same film at another pace: `speed` 2 plays it in half the time, `length` fits the whole film into that many
 * seconds (0 = its own length). The picture at every moment stays the engine's own; only the clock changes, so a
 * film slowed far down repeats frames where its own steps are coarser than the new clock.
 */
export function retime(engine, {speed = 1, length = 0} = {}) {
  const duration = Math.max(1, Math.round((length > 0 ? length : engine.duration / speed) * engine.fps)) / engine.fps;
  // Use the source's whole frame count even for a bare definition.
  // Subtracting one frame from a fractional duration can miss the last tick.
  const frames = engine.totalFrames ?? Math.round(engine.duration * engine.fps);
  const rate = engine.duration / duration, end = Math.max(0, frames - 1) / engine.fps;
  const events = engine.events?.map((e) => ({...e, t: e.t / rate}));   // the sounds move with the picture
  const sourceTime = (t) => Math.min(end, t * rate);
  return defineEngine({...engine, duration, ...(events ? {events} : {}), seek: (t) => engine.seek(sourceTime(t)),
    sourceFrame: (frame) => Math.round(sourceTime(frame / engine.fps) * engine.fps)});
}
