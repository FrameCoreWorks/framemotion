// The bridge and cameras of FrameMotion's starter scenes (FrameCore Works code, Apache-2.0); see scenes.js beside it.
const ERA_BG = ['#26315f', '#bfe6dc'];
function pieceCam(era, t) {   // slow pushes: to the spark as the lamp comes on, then into the garden
  return era === 0 ? push(t, 0.4, M1 - 0.7, { z: 1.09, p: [LX(0.5), LY(0.47)], to: [LX(0.5), LY(0.47)] }) : push(t, M1 + 0.5, DURATION, { z: 1.08, p: [LX(0.45), LY(0.5)], to: [LX(0.45), LY(0.5)] });
}
const BRIDGES = [
  { tc: TIMELINE.morphs[0], A: () => { const [x, y, r] = MOON(); return { P: ellipsePts(x, y, r, r, 0, 64), c: '#f6ecc8' }; }, B: () => { const [x, y, r] = SUN(); return { P: ellipsePts(x, y, r, r, 0, 64), c: PAL.yellow }; } },
];
