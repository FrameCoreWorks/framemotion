// Reanimate.ColorSpace: colour-matching tables by wavelength and nmToColor, FrameCore Works' JavaScript
// port from reanimate/reanimate (public domain). Reanimate reads measured tables from the Colour & Vision
// Research Laboratory, which states no licence for them, so this port does not carry them (FrameMotion
// incorporates only material under its closed licence list, AGENTS.md rule 6). The tables are computed
// instead, for every whole nanometre from 390 to 700 as Reanimate keeps them:
// - XYZ: the multi-lobe Gaussian fit of the CIE 1931 2-degree colour-matching functions by Wyman, Sloan and
//   Shirley, "Simple Analytic Approximations to the CIE XYZ Color Matching Functions", JCGT 2(2), 2013
//   (a published formula, written here from the paper's coefficients);
// - xyz: the chromaticity of those values, x = X / (X + Y + Z) and so on;
// - LMS: cone sensitivities from XYZ through the Hunt-Pointer-Estevez matrix, negative values cut to 0 and
//   each cone scaled to a peak of 1.
// The curves have the shape of Reanimate's (CIE 2012 and Stockman & Sharpe tables) but not the same numbers:
// the largest difference is 0.40 in XYZ, 0.16 in chromaticity and 0.18 in cone sensitivity.
import {cieXYZ} from './color.mjs';

const FIRST = 390, LAST = 700;
const lobe = (nm, mu, below, above) => { const s = nm < mu ? below : above; return Math.exp(-0.5 * ((nm - mu) / s) ** 2); };
/** The CIE 1931 2-degree colour-matching functions at nm, as Wyman, Sloan and Shirley's fit. */
export function cmf1931(nm) {
  return [
    1.056 * lobe(nm, 599.8, 37.9, 31.0) + 0.362 * lobe(nm, 442.0, 16.0, 26.7) - 0.065 * lobe(nm, 501.1, 20.4, 26.2),
    0.821 * lobe(nm, 568.8, 46.9, 40.5) + 0.286 * lobe(nm, 530.9, 16.3, 31.1),
    1.217 * lobe(nm, 437.0, 11.8, 36.0) + 0.681 * lobe(nm, 459.0, 26.0, 13.8),
  ];
}
const HPE = [[0.4002, 0.7076, -0.0808], [-0.2263, 1.1653, 0.0457], [0, 0, 0.9182]];

const build = (f) => { const m = new Map(); for (let nm = FIRST; nm <= LAST; nm++) m.set(nm, f(nm)); return m; };
let big = null, light = null, cones = null;
/** bigXYZCoordinates: (big) XYZ values for each wavelength in nm. */
export const bigXYZCoordinates = () => (big ??= build(cmf1931));
/** lightXYZCoordinates: (small) xyz chromaticity for each wavelength in nm. */
export const lightXYZCoordinates = () => (light ??= build((nm) => {
  const [X, Y, Z] = bigXYZCoordinates().get(nm), sum = X + Y + Z;
  return [X / sum, Y / sum, Z / sum];
}));
/** coneSensitivity: long, medium and short cone sensitivity for each wavelength in nm. */
export const coneSensitivity = () => (cones ??= (() => {
  const raw = build((nm) => { const xyz = bigXYZCoordinates().get(nm); return HPE.map((row) => Math.max(0, row[0] * xyz[0] + row[1] * xyz[1] + row[2] * xyz[2])); });
  const peak = [0, 1, 2].map((i) => Math.max(...[...raw.values()].map((v) => v[i])));
  for (const [nm, v] of raw) raw.set(nm, v.map((x, i) => x / peak[i]));
  return raw;
})());
/** nmToColor: the colour of light of one wavelength (390 to 700 nm), or null outside the table. */
export function nmToColor(nm) {
  const xyz = bigXYZCoordinates().get(nm);
  return xyz ? cieXYZ(...xyz) : null;
}
