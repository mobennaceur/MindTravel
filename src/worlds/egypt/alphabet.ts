/* Du français aux signes : à chaque son son dessin. C'est une adaptation, les Égyptiens n'écrivaient pas les voyelles. */
const DEUX: Record<string, string> = { ch: '𓈙', sh: '𓈙', kh: '𓐍', ou: '𓅱', oo: '𓅱', ph: '𓆑', qu: '𓈎', th: '𓏏' };
const UN: Record<string, string> = {
  a: '𓄿',
  b: '𓃀',
  c: '𓎡',
  d: '𓂧',
  e: '𓇋',
  f: '𓆑',
  g: '𓎼',
  h: '𓉔',
  i: '𓇋',
  j: '𓆓',
  k: '𓎡',
  l: '𓃭',
  m: '𓅓',
  n: '𓈖',
  o: '𓅱',
  p: '𓊪',
  q: '𓈎',
  r: '𓂋',
  s: '𓋴',
  t: '𓏏',
  u: '𓅱',
  v: '𓆑',
  w: '𓅱',
  x: '𓎡𓋴',
  y: '𓇋𓇋',
  z: '𓊃',
};
export interface Glyphe {
  g: string;
  l: string;
}
export function signes(s: string): Glyphe[] {
  const x = s
      .toLowerCase()
      .replace(/œ/g, 'e')
      .replace(/ç/g, 's')
      .normalize('NFD')
      .replace(/[^a-z]/g, ''),
    out: Glyphe[] = [];
  for (let i = 0; i < x.length;) {
    const d = x.slice(i, i + 2);
    if (DEUX[d]) {
      out.push({ g: DEUX[d]!, l: d });
      i += 2;
    } else {
      out.push({ g: UN[x[i]!]!, l: x[i]! });
      i++;
    }
  }
  return out;
}
