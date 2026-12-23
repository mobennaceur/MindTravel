/* Le titre, découpé dans du bois. Les contours viennent du caractère Bagel Fat One (tools/art/lettres.mjs). */
import { ShapePath } from 'three';
import L from '../../content/lettres.json';
import { cut } from './forms.ts';

type Cmd = [string, ...number[]];
const G = L as unknown as Record<string, { w: number; d: Cmd[] }>;
export const width = (c: string) => G[c]?.w ?? 0.5;
/** Une lettre de hauteur s, posée sur sa ligne, centrée en largeur. */
export function letter(c: string, s: number, color: string, edge: string, depth = 0.34) {
  const g = G[c]!,
    p = new ShapePath(),
    dx = -g.w / 2;
  for (const [t, ...v] of g.d) {
    const q = v.map((x, i) => (i % 2 ? x : x + dx) * s) as [number, number, number, number, number, number];
    if (t === 'M') p.moveTo(q[0], q[1]);
    else if (t === 'L') p.lineTo(q[0], q[1]);
    else if (t === 'Q') p.quadraticCurveTo(q[0], q[1], q[2], q[3]);
    else if (t === 'C') p.bezierCurveTo(...q);
  }
  return cut(p.toShapes(), depth, color, edge, 0.05, 5);
}
