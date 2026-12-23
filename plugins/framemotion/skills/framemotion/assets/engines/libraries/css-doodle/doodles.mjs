// Ready doodles (ours). Each is css-doodle rules text; var(--w) and var(--h) are replaced by the frame
// size, var(--k) by the scale (shorter side / 540), so line widths grow with the frame. var(--squares), var(--sw)
// and var(--sh) give a grid of true squares a little larger than the frame, for tiles that turn and must meet.
// Rules may use @rand/@pick (fixed by the seed) and must animate with CSS animations only.
// One tube, lit along its middle, from its dark edge to its dark edge: colours from the outside in.
const tube = (a, b, dark, mid, light) => `#080a16 ${a}% ${a + 1.6}%, ${dark} ${a + 1.6}%, ${mid} ${a + (b - a) * 0.30}%, ${light} ${a + (b - a) * 0.46}%, ${mid} ${a + (b - a) * 0.64}%, ${dark} ${b - 1.6}%, #080a16 ${b - 1.6}% ${b}%`;
const ROSE = ['#7c1636', '#ff4f6d', '#ffd9cf'], BLUE = ['#0d2f74', '#2f86ff', '#d2ecff'];
const bend = (corner) => `radial-gradient(farthest-side at ${corner}, transparent 14%, ${tube(14, 34, ...ROSE)}, transparent 34% 40%, ${tube(40, 60, ...BLUE)}, transparent 60% 66%, ${tube(66, 86, ...ROSE)}, transparent 86%)`;
export const DOODLES = {
  /** Woven tubes: every tile carries two bends, and a quarter turn of a tile ties the tubes in a new way. A tile's
   *  sides all look the same (rose, blue, rose), so the tubes always meet. */
  ribbons: `
    @grid: var(--squares) / var(--sw) var(--sh);
    background-color: #12152b;
    background-image: ${bend('0 0')}, ${bend('100% 100%')};
    transform: rotate(@pick(0, 90)deg);
    animation: tie 4s cubic-bezier(.7,0,.2,1) infinite;
    animation-delay: calc((@x + @y) * 0.06s - 1.2s);
    --from: @pick(0deg, 90deg);
    @keyframes tie {
      0%, 12% { transform: rotate(var(--from)); }
      42%, 58% { transform: rotate(calc(var(--from) + 90deg)); }
      88%, 100% { transform: rotate(calc(var(--from) + 180deg)); }
    }
  `,
  /** A grid of tiles that turn and fade in waves from the centre. */
  tiles: `
    @grid: 9x16 / var(--w) var(--h);
    background: @pick(#3b82f6, #f97316, #22c55e, #e11d48, #f8fafc);
    clip-path: @pick(polygon(0 0, 100% 0, 0 100%), circle(48%), inset(18% round calc(var(--k) * 4px)), polygon(50% 0, 100% 100%, 0 100%));
    transform: scale(0.82) rotate(@pick(0, 90, 180, 270)deg);
    opacity: 0.15;
    animation: turn 1.6s cubic-bezier(.2,.7,.2,1) both;
    animation-delay: calc(@dist(@x, @y, 5, 8.5) * 0.12s);
    @keyframes turn {
      0% { transform: scale(0.2) rotate(-90deg); opacity: 0; }
      60% { opacity: 1; }
      100% { transform: scale(0.82) rotate(@pick(0, 90, 180, 270)deg); opacity: 0.9; }
    }
  `,
  /** Rings of dots that breathe out of step. */
  rings: `
    @grid: 1x24 / var(--w) var(--h);
    @place-cell: center;
    @size: calc(@i * 4.2%) auto;
    aspect-ratio: 1;
    border-radius: 50%;
    border: calc(var(--k) * 3px) solid @pick(#f8fafc, #93c5fd, #fda4af);
    animation: breathe @r(2.4s, 3.6s) ease-in-out infinite alternate;
    animation-delay: calc(@i * -0.15s);
    @keyframes breathe {
      from { transform: scale(0.9) rotate(0deg); opacity: 0.35; }
      to { transform: scale(1.06) rotate(@r(-40, 40)deg); opacity: 1; }
    }
  `,
};
