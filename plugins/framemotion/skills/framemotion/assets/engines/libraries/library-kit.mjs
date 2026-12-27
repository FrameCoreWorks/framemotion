// Small helpers shared by the library engines in this folder (ours, MIT like FrameMotion).
import {createRng} from '../kit/engine-kit.mjs';

/** Settings from ?params, as every engine page reads them. */
export const readParams = () => JSON.parse(new URLSearchParams(location.search).get('params') || '{}');

/**
 * Run fn with Math.random replaced by a seeded generator, for library code that draws its own
 * random numbers. The same seed gives the same numbers; Math.random is restored even on error.
 * Only synchronous code inside fn sees the seeded generator.
 */
export function withSeededRandom(seed, fn) {
  const rng = createRng(seed >>> 0);
  const original = Math.random;
  Math.random = rng.next;
  try { return fn(); } finally { Math.random = original; }
}

/** Wait for n animation frames (layout, fonts and observers settle). */
export const frames = (n = 1) => new Promise((resolve) => {
  const step = () => (--n <= 0 ? resolve() : requestAnimationFrame(step));
  requestAnimationFrame(step);
});

/** Packaged display faces (npm @fontsource, OFL) with their heaviest useful weight; Latin and Latin Extended. */
export const FONTS = {Inter: ['inter', 800], Sora: ['sora', 700], Unbounded: ['unbounded', 700], Fredoka: ['fredoka', 600],
  'Playfair Display': ['playfair-display', 800], 'Bodoni Moda': ['bodoni-moda', 700], 'JetBrains Mono': ['jetbrains-mono', 700], Anton: ['anton', 400]};

/** Load one of FONTS (or `file`, a font of the user's) before the first draw, so a frame never shows the system's fallback; returns its weight. */
export async function loadFont(name, file = '') {
  if (file) {   // a variable font is drawn at 800 where its own range allows it, a single face as it is
    try {
      document.fonts.add(await new FontFace(name, `url(${JSON.stringify(new URL(file, location.href).href)})`, {weight: '100 900'}).load());
    } catch {
      throw new Error('Cannot load font_file. Choose a readable TTF, OTF, WOFF or WOFF2 font.');
    }
    return 800;
  }
  if (!FONTS[name]) throw new Error(`unknown font "${name}" (known: ${Object.keys(FONTS).join(', ')})`);
  const [folder, weight] = FONTS[name];
  await Promise.all([['latin-ext', 'U+0100-02BA, U+1E00-1E9F, U+20A0-20C0'], ['latin', 'U+0000-00FF, U+2000-206F, U+20AC, U+2122']].map(async ([set, range]) => {
    const url = new URL(`../node_modules/@fontsource/${folder}/files/${folder}-${set}-${weight}-normal.woff2`, import.meta.url);
    document.fonts.add(await new FontFace(name, `url(${url})`, {weight: String(weight), unicodeRange: range}).load());
  }));
  if (folder === 'fredoka') {   // Fredoka has no ą ć ę ń ś ź ż: those letters come from Outfit, a close rounded sans, not from a serif
    const url = new URL('../node_modules/@fontsource/outfit/files/outfit-latin-ext-600-normal.woff2', import.meta.url);
    document.fonts.add(await new FontFace(name, `url(${url})`, {weight: String(weight), unicodeRange: 'U+0104-0107, U+0118-0119, U+0143-0144, U+015A-015B, U+0179-017C'}).load());
  }
  return weight;
}
