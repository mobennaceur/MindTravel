/* Un banc de dessin : pose une scène, la dessine une fois, pour la regarder. */
import { Camera } from '../../src/moteur/camera.ts';
import { Encre, scene } from '../../src/moteur/encre.ts';
import { Foule, quelquun, type Pose } from '../../src/lieux/gens.ts';
import { Terrasse } from '../../src/lieux/terrasse.ts';
const q = new URLSearchParams(location.search),
  n = (k: string, d: number) => Number(q.get(k) ?? d);
// « main=1 » : comme sur une puce qui ne compare pas les profondeurs
if (q.has('main')) Object.assign(Encre.prototype, { epreuve: () => ({ ombres: false, face: true }) });
const toile = document.querySelector('canvas')!,
  e = new Encre(toile),
  w = innerWidth,
  h = innerHeight;
e.taille(w, h, n('dpr', 2));
const t = new Terrasse(e, { cols: n('cols', 2) as 1 | 2, rangs: n('rangs', 3), graine: n('g', 4), village: n('cols', 2) === 2 ? 1 : undefined }),
  cam = new Camera({ de: [n('cx', 0), n('cy', -40), n('cz', 38)], a: [n('ax', 0), n('ay', 34), n('az', 0)], f: n('f', 22.5), large: n('large', 0) });
cam.w = w;
cam.h = h;
cam.calcule(0);
const eau = (q.get('eau') ?? '5,5,5,5,5,5').split(',').map(Number);
t.bassins.forEach((b, i) => {
  t.eau(b, eau[i] ?? 0);
  if (!eau[i]) t.seme(b, 1);
});
t.monte(n('r', 4));
const ouv = (q.get('o') ?? '').split(',').filter(Boolean).map(Number);
for (const d of t.digues) {
  if (ouv.includes(d.k)) {
    d.ouvert = 1;
    t.trace(d);
    const b = t.bassins[d.a]!,
      c = d.b >= 0 ? t.bassins[d.b]! : null;
    t.nappe(d, b.fond + eau[b.i]! * 0.5, c ? c.fond + eau[c.i]! * 0.5 : t.niveau * 0.5, 1, 1);
  }
}
const F = new Foule(e),
  P: Pose[] = ['creuse', 'joie', 'peur', 'marche', 'montre', 'pend'];
for (const d of t.digues.slice(0, 6))
  for (const i of [-1, 1])
    F.gens.push(
      quelquun({
        p: [d.milieu[0] + i * 2.3, d.milieu[1], d.milieu[2] + 0.05],
        az: i > 0 ? 1.5 : -1.5,
        pose: P[d.k % 6]!,
        outil: d.k % 6 ? null : 'houe',
      }),
    );
if (n('gros', 0))
  P.concat(['attend', 'court', 'tire', 'assis', 'porte', 'nage']).forEach((p, i) =>
    F.gens.push(
      quelquun({
        p: [-4.5 + (i % 6) * 1.8, -6 - Math.floor(i / 6) * 5, t.niveau * 0.5 + 0.1],
        az: 2.6 + (i % 3) * 0.5,
        pose: p,
        ech: 2,
        outil: p === 'creuse' ? 'houe' : p === 'porte' ? 'jarre' : p === 'montre' ? 'torche' : null,
      }),
    ),
  );
F.anime(n('t', 3), 0.016);
const s = scene({
  essaims: F.essaims,
  ecumes: t.digues.filter((d) => ouv.includes(d.k)).map((d) => [d.milieu[0], d.milieu[1] - 4.4, 3.2, 1]),
  soleil: [-0.62, -0.42, 0.5],
  ombres: { c: [0, 24, 3], r: 46 },
  fixes: [...t.fixes, t.echelles()],
  vifs: t.vifs,
  jour: n('jour', 1),
  foyers: [[n('fx', 0), n('fy', 10), 2, n('fr', 14)]],
});
if (n('nuit', 0)) s.jour = 0;
e.rend(s, cam, n('t', 3));
(window as unknown as { PRET: number }).PRET = 1;
console.log('triangles', [...s.fixes, ...s.vifs].reduce((a, l) => a + l.n / 3, 0) | 0, 'erreur gl', e.gl.getError());
