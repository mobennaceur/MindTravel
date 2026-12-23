/* Signes à tracer. Les points à suivre sont tirés du dessin même de la police (tools/art/signes.py), rangés dans content/signes.json. */
import data from '../../../../content/signes.json';
export type SignId = 'kh' | 'w' | 'f' | 'sail';
export interface Sign {
  g: string;
  x: string;
  size: number;
  base: number;
  dx: number;
  pts: [number, number][];
}
const D = data as unknown as Record<SignId, Omit<Sign, 'g' | 'x'>>,
  C: Record<SignId, string> = { kh: '𓐍', w: '𓅱', f: '𓆑', sail: '𓊝' };
export const SIGNS = Object.fromEntries(
  (Object.keys(C) as SignId[]).map((k) => [k, { g: C[k], x: 'tr_' + k, ...D[k] }]),
) as Record<SignId, Sign>;
