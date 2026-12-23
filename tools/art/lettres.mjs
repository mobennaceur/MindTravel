/* Tire du caractère Bagel Fat One les contours des lettres du titre, pour les découper dans le bois.
   npm i --no-save opentype.js @fontsource/bagel-fat-one && node tools/art/lettres.mjs */
import opentype from 'opentype.js';
import { readFileSync, writeFileSync } from 'node:fs';
const f = opentype.parse(readFileSync(process.argv[2]).buffer.slice(0));
const r = (x) => Math.round(x * 1000) / 1000,
  out = {};
for (const c of new Set('MINDTRAVEL')) {
  const g = f.charToGlyph(c),
    k = 1 / f.unitsPerEm;
  out[c] = {
    w: r(g.advanceWidth * k),
    d: g.path.commands.map((q) => [
      q.type,
      ...[q.x1, q.y1, q.x2, q.y2, q.x, q.y].filter((v) => v !== undefined).map((v) => r(v * k)),
    ]),
  };
}
writeFileSync(new URL('../../content/lettres.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(Object.keys(out).join(''), JSON.stringify(out).length, 'octets');
