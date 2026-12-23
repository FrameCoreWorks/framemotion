// A wide film in a tall frame: a window that follows the action. A film drawn for 16:9 leaves a thin band in 9:16, and
// a plain crop of the middle loses its subject. A track says, shot by shot, which part of the picture matters: the
// window holds on it, travels when the subject travels, opens when words need the width and jumps only on the film's
// own cuts. The bundled films have their tracks in kit/follow.json; a film of the user's own gets one written from a
// contact sheet (references/engine-contract.md). Original FrameCore Works code (Apache-2.0).
//   A track is a list of keys [seconds of the film, centre, width], the last two as parts of the picture's width.
//   Two keys at the same second are a cut; between two keys the window eases.

/** The window of a track at time t: {x: centre, w: width}. */
export function windowAt(track, t) {
  let i = 0;
  while (i < track.length - 1 && track[i + 1][0] <= t + 1e-6) i++;
  const [t0, x0, w0] = track[i], next = track[i + 1];
  if (!next || t <= t0) return {x: x0, w: w0};
  const k = Math.min(1, (t - t0) / (next[0] - t0)), e = k * k * (3 - 2 * k);
  return {x: x0 + (next[1] - x0) * e, w: w0 + (next[2] - w0) * e};
}

/** What is wrong with a track, in words; an empty list is a good track. */
export function trackFaults(track) {
  if (!Array.isArray(track) || !track.length) return ['a track is a list of [seconds, centre, width]'];
  const out = [];
  track.forEach((k, i) => {
    if (!Array.isArray(k) || k.length !== 3 || !k.every(Number.isFinite)) { out.push(`key ${i} is not [seconds, centre, width]`); return; }
    if (k[0] < 0 || (i && k[0] < track[i - 1][0])) out.push(`key ${i}: the seconds run forwards from 0`);
    if (k[1] < 0 || k[1] > 1) out.push(`key ${i}: the centre is 0 (left edge) to 1 (right edge)`);
    if (!(k[2] >= 0.1 && k[2] <= 1)) out.push(`key ${i}: the width is 0.1 to 1`);
  });
  return out;
}

/**
 * The window in pixels: which part of a w x h picture goes where in the frame. The window is never narrower than what
 * fills the frame from top to bottom, stays inside the picture, and what it cannot fill stands a little above the
 * middle, clear of the captions and buttons of a phone app.
 */
export function placeWindow({x, w: share}, w, h, frame) {
  const tight = frame.width / frame.height * h / w, width = Math.min(1, share < tight * 1.05 ? tight : share) * w;
  const scale = frame.width / width, height = h * scale, left = Math.min(w - width, Math.max(0, x * w - width / 2));
  return {left, width, scale, height, top: Math.max(0, frame.height - height) * 0.44, full: height >= frame.height - 1};
}
