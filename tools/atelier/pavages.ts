/* Toutes les mosaïques à plat, pour les relire. */
import { NIVEAUX } from '../../src/jeu/niveaux.ts';
import { pave } from '../../src/jeu/mosaiques.ts';
import { PAR_METRE as P } from '../../src/moteur/tapis.ts';
import { solDe } from '../../src/jeu/monde.ts';
(globalThis as unknown as Record<string, unknown>).pavage = (i: number, z: number) => {
  const n = NIVEAUX[i],
    H = n.plan.length,
    L = n.plan[0].length,
    w = L * P,
    h = H * P,
    sol = solDe(n.plan),
    ok = (a: number, b: number) => a >= 0 && b >= 0 && a < w && b < h && sol(a, b),
    t = pave(n.dessin, L, H, ok),
    c = document.createElement('canvas');
  c.width = w * z;
  c.height = h * z;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0f6f8c';
  g.fillRect(0, 0, c.width, c.height);
  for (let b = 0; b < h; b++)
    for (let a = 0; a < w; a++) {
      if (!ok(a, b)) continue;
      const k = (b * w + a) * 3;
      g.fillStyle = `rgb(${t[k]},${t[k + 1]},${t[k + 2]})`;
      g.fillRect(a * z + 0.5, b * z + 0.5, z - 1, z - 1);
      if (n.plan[Math.floor(b / P)][Math.floor(a / P)] !== '.') {
        g.fillStyle = 'rgba(0,0,0,.18)';
        g.fillRect(a * z, b * z, z, z);
      }
    }
  return c.toDataURL('image/png');
};
document.title = 'prêt';
