// Polish letters for Whiteboard's single-line handwriting, written in the same hand: the base letter's own strokes,
// then the mark as one more pen stroke (font units, y up; capitals are 677 high). FrameMotion, MIT.
const box = (g) => { const p = g.s.flat(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
  return {x0, x1, y0, y1, cx: (x0 + x1) / 2}; };
const acute = (b, up) => [b.cx - 12, b.y1 + 70, b.cx + 82, b.y1 + 70 + up];
const dot = (b) => [b.cx, b.y1 + 118, b.cx + 10, b.y1 + 128, b.cx + 4, b.y1 + 114];
// the ogonek leaves the letter's last foot, turns left under the line and flicks out to the right
const tail = (x, y) => [x, y, x - 46, y - 62, x - 58, y - 122, x - 26, y - 160, x + 34, y - 142];
export function addPolish(glyphs) {
  const add = (to, from, mark) => { const g = glyphs[from]; if (g && !glyphs[to]) glyphs[to] = {w: g.w, s: [...g.s, mark(box(g), g)]}; };
  for (const [to, from] of [['ć', 'c'], ['ń', 'n'], ['ś', 's'], ['ź', 'z']]) add(to, from, (b) => acute(b, 175));
  for (const [to, from] of [['Ć', 'C'], ['Ń', 'N'], ['Ś', 'S'], ['Ź', 'Z']]) add(to, from, (b) => acute(b, 130));
  add('ż', 'z', dot); add('Ż', 'Z', dot);
  add('ą', 'a', (b) => tail(b.x1 - 6, 8)); add('Ą', 'A', (b) => tail(b.x1 - 10, 10));
  add('ę', 'e', (b) => tail(b.cx + 70, 6)); add('Ę', 'E', (b) => tail(b.x1 - 40, 22));
  add('ł', 'l', (b) => [b.cx - 88, 300, b.cx + 96, 420]); add('Ł', 'L', (b) => [b.x0 - 78, 268, b.x0 + 190, 412]);
  return glyphs;
}
