/* Les silhouettes de la caverne, dessinées dans un carré de 1 × 1. Chacune occupe toute la hauteur : c'est ce qui permet d'en marier deux dans un même objet. */
import type { G } from '../../core/scene.ts';

const P = (g: G, d: string) => g.fill(new Path2D(d));
/** Trace une courbe douce passant par des points. */
const doux = (g: G, l: [number, number][], ferme = true) => {
  const n = l.length;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = l[i]!,
      b = l[(i + 1) % n]!,
      m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
    if (!i) g.moveTo(m[0], m[1]);
    else g.quadraticCurveTo(a[0], a[1], m[0], m[1]);
  }
  if (ferme) {
    const a = l[0]!,
      b = l[1]!;
    g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  g.fill();
};
const sym = (l: [number, number][]) => [...l, ...[...l].reverse().map(([x, y]) => [1 - x, y] as [number, number])];
const chouette = (g: G) => {
  doux(
    g,
    sym([
      [0.5, 0.06],
      [0.36, 0.05],
      [0.2, -0.05],
      [0.2, 0.16],
      [0.17, 0.3],
      [0.2, 0.42],
      [0.12, 0.62],
      [0.2, 0.86],
      [0.38, 0.93],
    ]),
  );
  g.fillRect(0.36, 0.86, 0.09, 0.14);
  g.fillRect(0.55, 0.86, 0.09, 0.14);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  for (const x of [0.37, 0.63]) {
    g.beginPath();
    g.arc(x, 0.23, 0.072, 0, 7);
    g.fill();
  }
  g.restore();
  for (const x of [0.37, 0.63]) {
    g.beginPath();
    g.arc(x, 0.23, 0.03, 0, 7);
    g.fill();
  }
};
const moitie = (g: G, d: 0 | 1) => {
  // chaque moitié est recentrée sur son propre axe
  g.save();
  g.translate(d ? -0.25 : 0.25, 0);
  g.beginPath();
  g.rect(d ? 0.5 : 0, 0, 0.5, 1);
  g.clip();
  chouette(g);
  g.restore();
};
export const SILHOUETTES = {
  oiseau: (g: G) => {
    // une colombe qui s'élève
    doux(g, [
      [0.98, 0.3],
      [0.86, 0.2],
      [0.74, 0.27],
      [0.66, 0.38],
      [0.52, 0.42],
      [0.36, 0.52],
      [0.16, 0.7],
      [0, 0.82],
      [0.14, 0.86],
      [0.34, 0.8],
      [0.56, 0.74],
      [0.74, 0.58],
      [0.82, 0.4],
    ]);
    P(g, 'M.62 .44 C.6 .22 .46 .06 .22 -.02 C.24 .16 .3 .36 .44 .56 Z');
    P(g, 'M.6 .5 C.5 .6 .44 .8 .5 1.02 C.62 .92 .72 .74 .72 .52 Z');
  },
  amphore: (g: G) => {
    doux(
      g,
      sym([
        [0.5, 0],
        [0.36, -0.01],
        [0.35, 0.05],
        [0.41, 0.08],
        [0.41, 0.2],
        [0.25, 0.33],
        [0.2, 0.5],
        [0.3, 0.72],
        [0.42, 0.9],
        [0.36, 0.97],
        [0.36, 1.02],
        [0.5, 1.02],
      ]),
    );
    g.lineWidth = 0.05;
    g.strokeStyle = '#000';
    for (const d of [1, -1]) {
      g.beginPath();
      g.moveTo(0.5 + d * 0.1, 0.1);
      g.quadraticCurveTo(0.5 + d * 0.3, 0.08, 0.5 + d * 0.23, 0.36);
      if (g.fillStyle !== '#000000') g.strokeStyle = g.fillStyle;
      g.stroke();
    }
  },
  cheval: (g: G) => {
    // un cheval cabré, dans l'esprit des figurines géométriques
    doux(g, [
      [0.8, 0.02],
      [0.7, 0.0],
      [0.58, 0.12],
      [0.5, 0.32],
      [0.34, 0.42],
      [0.2, 0.46],
      [0.16, 0.6],
      [0.26, 0.66],
      [0.44, 0.62],
      [0.62, 0.56],
      [0.7, 0.4],
      [0.74, 0.2],
      [0.86, 0.26],
      [0.97, 0.24],
      [0.93, 0.14],
    ]);
    P(g, 'M.72 .08 L.74 -.03 L.81 .06 Z');
    P(g, 'M.18 .5 C.12 .66 .2 .76 .14 1 L.23 1 C.3 .8 .28 .68 .36 .56 Z');
    P(g, 'M.3 .56 C.28 .72 .38 .8 .33 1 L.42 1 C.48 .8 .42 .7 .46 .56 Z');
    P(g, 'M.6 .48 C.72 .54 .8 .52 .86 .6 L.8 .74 L.75 .72 L.78 .62 C.7 .62 .62 .62 .56 .58 Z');
    P(g, 'M.6 .5 C.68 .62 .74 .62 .76 .74 L.68 .86 L.63 .83 L.68 .74 C.62 .7 .56 .66 .54 .58 Z');
    P(g, 'M.2 .48 C.06 .46 .02 .6 .05 .76 C.1 .66 .12 .58 .22 .56 Z');
  },
  bateau: (g: G) => {
    P(g, 'M.47 0 L.52 0 L.52 .72 L.47 .72 Z');
    P(g, 'M.16 .1 Q.5 .04 .84 .1 Q.92 .32 .82 .54 Q.5 .62 .18 .54 Q.26 .32 .16 .1 Z');
    P(
      g,
      'M.02 .52 C.1 .62 .06 .72 .12 .74 L.84 .74 C.92 .7 .88 .58 .98 .46 C1 .7 .94 1 .74 1.01 L.26 1.01 C.08 1 .02 .76 .02 .52 Z',
    );
  },
  colonne: (g: G) => {
    P(
      g,
      'M.12 0 L.88 0 L.88 .07 L.8 .1 L.72 .16 L.75 .86 L.86 .9 L.92 1 L.08 1 L.14 .9 L.25 .86 L.28 .16 L.2 .1 L.12 .07 Z',
    );
  },
  chouette,
  chouetteG: (g: G) => moitie(g, 0),
  chouetteD: (g: G) => moitie(g, 1),
};
export type Forme = keyof typeof SILHOUETTES;
