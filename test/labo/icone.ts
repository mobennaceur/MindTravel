/* L'icône, l'écran de lancement et l'image d'aperçu, dessinés par le moteur du jeu : la pierre aux marques, le jalon, l'eau. */
import { jalon } from '../../src/lieux/choses.ts';
import { borne } from '../../src/moteur/calcul.ts';
import { Camera } from '../../src/moteur/camera.ts';
import { Encre, PALETTE, scene } from '../../src/moteur/encre.ts';
import { bloc, CL, grille, numero, Tas } from '../../src/moteur/formes.ts';
const q = new URLSearchParams(location.search),
  n = (k: string, d: number) => Number(q.get(k) ?? d),
  e = new Encre(document.querySelector('canvas')!),
  w = innerWidth,
  h = innerHeight;
e.taille(w, h, devicePixelRatio);
const T = new Tas(),
  sx = n('sx', 0.85),
  L = n('L', 0.95);
T.aj(bloc(sx, 0.6, -3, L * 2, 1.2, 60, 0), '#F0E0B8', { id: numero() });
// une échelle de crue : une grande marque toutes les deux petites
for (let i = 0; i < 9; i++) {
  const g = i % 3 === 0,
    l = g ? 1.05 : 0.6;
  T.aj(bloc(sx + L - l / 2 - 0.0, -0.03, 0.42 + i * 0.52, l, 0.08, g ? 0.2 : 0.15), '#2B2238', { id: numero() });
}
const W = new Tas(numero(), CL.eau),
  J = new Tas(numero(), CL.jalon);
W.aj(
  grille(() => 0, -60, 60, -12, 60, 60, 60),
  '#1E5FA0',
  { lisse: true, ext: (p) => [255, 255 * borne((6 + Math.min(1, Math.abs(p[1]) < 0.3 && Math.abs(p[0] - sx) < 1 ? -0.1 : -2)) / 16, 0, 1)] },
);
jalon(J, 3.2, n('g', 4.6), 2.35, 1, 0.052);
const lj = e.lot(J),
  fixes = [e.lot(T)],
  eau = e.lot(W);
eau.ombre = false;
lj.MO[12] = n('jx', -1.15);
lj.MO[13] = -0.9;
lj.MO[14] = 0;
const cam = new Camera({ de: [n('cx', 0), -11, n('cz', 3.1)], a: [n('ax', 0), 0, n('az', 1.6)], f: n('f', 30), large: n('large', 4.3) });
cam.w = w;
cam.h = h;
cam.calcule(0);
e.rend(
  scene({
    soleil: [-0.55, -0.6, 0.55],
    ombres: { c: [0, 0, 1], r: 7 },
    fixes,
    vifs: [eau, lj],
    jour: n('jour', 0),
    foyers: [[n('fx', 0.1), 0, n('fz', 1.5), n('fr', 2.75)]],
    lampes: [],
    pal: { ...PALETTE, etoiles: 1, zref: n('zref', 30), horizon: [n('hz', 0.3), 0.1], ciel: ['#2F74AE', '#8FBCC8', '#F6DDA4'], dist: [60, 200] },
  }),
  cam,
  1.2,
);
(window as unknown as { PRET: number }).PRET = 1;
