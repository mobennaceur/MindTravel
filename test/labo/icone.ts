/* L'icône, l'écran de lancement et l'image d'aperçu, dessinés par le moteur du jeu : la nuit, la lune, l'eau, et le jalon planté devant la pierre aux marques. */
import { jalon, ruban, rond } from '../../src/lieux/choses.ts';
import { Camera } from '../../src/moteur/camera.ts';
import { Encre, PALETTE, scene } from '../../src/moteur/encre.ts';
import { bloc, CL, grille, numero, Tas } from '../../src/moteur/formes.ts';
import { unit } from '../../src/moteur/maths.ts';
const q = new URLSearchParams(location.search),
  n = (k: string, d: number) => Number(q.get(k) ?? d),
  e = new Encre(document.querySelector('canvas')!),
  w = innerWidth,
  h = innerHeight;
e.taille(w, h, devicePixelRatio);
const T = new Tas(),
  sx = n('sx', 1.05),
  L = n('L', 0.8);
// la pierre, et les hauteurs d'eau d'autrefois
const pierre = n('pierre', 1) > 0;
if (pierre) T.aj(bloc(sx, 0.6, -3, L * 2, 1.2, 3 + n('hp', 4.1), 0.05), '#F0E0B8', { id: numero() });
else T.aj(bloc(0, 0, -9, 0.1, 0.1, 0.1), '#F0E0B8');
for (let i = 0; pierre && i < 7; i++) {
  const g = i % 3 === 0,
    l = g ? 1.0 : 0.56;
  T.aj(bloc(sx + L - l / 2 - 0.16, -0.03, 0.5 + i * 0.5, l, 0.08, g ? 0.2 : 0.14), '#8E3B22', { id: numero() });
}
const W = new Tas(numero(), CL.eau),
  J = new Tas(numero(), CL.jalon),
  E = new Tas(numero(), CL.ecume);
W.aj(
  grille(() => 0, -300, 300, -12, 600, 4, 4),
  '#1F63A6',
);
const jx = n('jx', -1.0),
  c = (x: number, y: number, l: number, p: number): [number, number][] => [
    [x - l / 2, y - p / 2],
    [x + l / 2, y - p / 2],
    [x + l / 2, y + p / 2],
    [x - l / 2, y + p / 2],
  ];
if (pierre) ruban(E, c(sx, 0.6, L * 2, 1.2), 0.05, 0.3);
ruban(E, rond(jx, -0.9, 0.13), 0.05, 0.26);
jalon(J, n('h', 3.3), n('g', 4.9), n('tj', 2.35), 1, n('r', 0.052));
const lj = e.lot(J),
  fixes = [e.lot(T)],
  eau = e.lot(W),
  ec = e.lot(E);
eau.ombre = ec.ombre = false;
ec.MO[14] = 0.02;
lj.MO[12] = jx;
lj.MO[13] = -0.9;
lj.MO[14] = 0;
const cam = new Camera({ de: [n('cx', 0), -11, n('cz', 2.3)], a: [n('ax', 0), 0, n('az', 1.75)], f: n('f', 30), large: n('large', 4.6) });
cam.w = w;
cam.h = h;
cam.calcule(0);
e.rend(
  scene({
    soleil: unit([-0.5, -0.72, 0.5]),
    ombres: { c: [0, 0, 1], r: 7 },
    fixes,
    vifs: [eau, ec, lj],
    nuit: 1,
    miroir: 0,
    astre: unit([n('mx', -0.03), 1, n('mz', 0.135)]),
    disque: n('md', 0.115),
    pal: {
      ...PALETTE,
      etoiles: n('et', 1),
      zref: n('zref', 30),
      amb: '#4A5A98',
      lune: '#8296D2',
      cielNuit: ['#0E1540', '#1E3270', '#4A66A8'],
      dist: [200, 900],
    },
  }),
  cam,
  n('t', 1.2),
);
(window as unknown as { PRET: number }).PRET = 1;
