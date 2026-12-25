// The rules of an explainer film file, checked before it is drawn, each with a sentence that says what to change.
// Original FrameCore Works code (Apache-2.0).
const HEX = /^#[0-9a-fA-F]{6}$/;
const need = (ok, message) => { if (!ok) throw new RangeError(message); };
const pair = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);

export function checkFilm(film) {
  need(film.seconds > 0 && film.seconds <= 120, 'seconds must be above 0 and at most 120.');
  for (const key of ['paper', 'ink', 'accent']) need(HEX.test(film[key]), `${key} must be a #rrggbb colour.`);
  for (const [name, c] of Object.entries(film.materials ?? {})) need(HEX.test(c), `materials.${name} must be a #rrggbb colour.`);
  for (const key of ['turn', 'apart', 'close']) need(pair(film[key]), `${key} must be two numbers.`);
  need(film.apart[0] >= 0 && film.apart[0] < film.apart[1] && film.apart[1] < film.close[0] && film.close[0] < film.close[1] && film.close[1] <= film.seconds, 'the times must follow each other: apart, then close, inside seconds.');
  need(Array.isArray(film.parts) && film.parts.length >= 2 && film.parts.length <= 10, 'parts must list 2 to 10 parts, from the bottom up.');
  const names = new Set();
  film.parts.forEach((p, i) => {
    need(typeof p.name === 'string' && p.name && !names.has(p.name), `part ${i} needs a name of its own.`); names.add(p.name);
    need(Number.isFinite(p.lift) && p.lift >= 0, `${p.name}: lift must be 0 or more.`);
    need(Array.isArray(p.shapes) && p.shapes.length, `${p.name}: shapes is empty.`);
    need(['block', 'cylinder', 'coil'].includes(p.shapes[0].type), `${p.name}: the first shape must be a block, cylinder or coil.`);
    for (const s of p.shapes) {
      need(['block', 'cylinder', 'coil', 'line', 'text'].includes(s.type), `${p.name}: "${s.type}" is not a shape (block, cylinder, coil, line, text).`);
      need(s.material === 'ink' || HEX.test(s.material) || film.materials?.[s.material], `${p.name}: material "${s.material}" is not in materials.`);
      need(Number.isFinite(s.z), `${p.name}: every shape needs z, its height above the table.`);
      if (s.type === 'line') { need(Array.isArray(s.points) && s.points.length > 1 && s.points.every(pair), `${p.name}: a line needs at least two [x, y] points.`); continue; }
      need(pair(s.at), `${p.name}: at must be [x, y].`);
      if (s.type === 'text') { need(typeof s.text === 'string' && s.size > 0, `${p.name}: text needs text and size.`); continue; }
      need(s.h > 0, `${p.name}: h must be above 0.`);
      if (s.type === 'block') need(pair(s.size) && s.size.every((v) => v > 0), `${p.name}: a block needs size [width, depth].`); else need(s.radius > 0, `${p.name}: a ${s.type} needs a radius.`);
      if (s.type === 'coil') need(s.turns >= 3 && s.wire > 0, `${p.name}: a coil needs turns (3 or more) and wire.`);
    }
  });
  if (film.press) {
    need(film.press.at >= film.close[1] && film.press.at < film.seconds, 'press.at must come after the object has closed.');
    for (const n of [...film.press.parts, ...(film.press.squeeze ?? []), ...(film.press.light ? [film.press.light] : [])]) need(names.has(n), `press names "${n}", which is not a part.`);
  }
  return film;
}
