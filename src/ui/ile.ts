/* Une île de la carte : la vraie mosaïque du niveau, grise tant qu'elle dort, en couleurs une fois rendue. */
import { solDe } from '../jeu/monde.ts';
import { pave } from '../jeu/mosaiques.ts';
import { NIVEAUX } from '../jeu/niveaux.ts';
import { PAR_METRE as P } from '../moteur/tapis.ts';

const cache = new Map<string, HTMLCanvasElement>();
export function ile(i: number, vive: boolean) {
  const k = i + (vive ? 'v' : 'g');
  let c = cache.get(k);
  if (c) return c;
  const n = NIVEAUX[i],
    H = n.plan.length,
    L = n.plan[0].length,
    w = L * P,
    h = H * P,
    z = 5,
    sol = solDe(n.plan),
    ok = (a: number, b: number) => a >= 0 && b >= 0 && a < w && b < h && sol(a, b),
    t = pave(n.dessin, L, H, ok);
  c = document.createElement('canvas');
  c.width = w * z;
  c.height = h * z + 22;
  const g = c.getContext('2d')!,
    r = (a: number, b: number) => {
      const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
  // la tranche de l'île, puis les tesselles
  for (const [dy, f] of [
    [20, vive ? '#8a4f2c' : '#3b3556'],
    [12, vive ? '#c98a52' : '#5a5377'],
  ] as const) {
    g.fillStyle = f;
    for (let b = 0; b < h; b++)
      for (let a = 0; a < w; a++) if (ok(a, b)) g.fillRect(a * z - 1, b * z + dy - 1, z + 2, z + 2);
  }
  g.fillStyle = vive ? '#4a2a5a' : '#4a4468';
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (ok(a, b)) g.fillRect(a * z - 1, b * z - 1, z + 2, z + 2);
  for (let b = 0; b < h; b++)
    for (let a = 0; a < w; a++) {
      if (!ok(a, b)) continue;
      const q = (b * w + a) * 3,
        l = 0.9 + r(a, b) * 0.16;
      let [R, V, B] = [t[q], t[q + 1], t[q + 2]];
      if (!vive) {
        const y = 0.3 * R + 0.55 * V + 0.15 * B;
        [R, V, B] = [84 + y * 0.36, 80 + y * 0.35, 104 + y * 0.35];
      }
      g.fillStyle = `rgb(${R * l},${V * l},${B * l})`;
      g.fillRect(a * z + 0.4, b * z + 0.4, z - 0.8, z - 0.8);
    }
  cache.set(k, c);
  return c;
}
