/* Les règles, sans image : l'eau, la nuit, les savoirs, la mémoire, les textes. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAMPS, Eau, LACHER, TIENT, type Champ } from '../src/missions/eau.ts';
import { GAGNE, noye, PLACES, TOITS } from '../src/missions/nuit.ts';
import { etat, JUSTE } from '../src/savoirs.ts';
import { lisPartie, type Partie, type Preuve } from '../src/memoire.ts';
import { hasard } from '../src/moteur/calcul.ts';
import { Finesse } from '../src/moteur/finesse.ts';
import { TEXTES } from '../src/ui/mots.ts';

/** Cinq jours, comme en jeu : au soixantième de seconde. */
function lache(e: Eau, ouvert: number[]) {
  const o = e.P.map((_, k) => ouvert.includes(k)),
    n = 300;
  for (let i = 0; i < n && e.deborde < 0; i++) e.avance(LACHER / n, o);
  return e;
}
const reussi = (e: Eau, c: Champ) => e.deborde < 0 && e.secs >= c.but;
const joue = (c: Champ, plan: number[][]) => {
  let e = new Eau(c);
  for (const o of plan) {
    e = lache(e, o);
    if (e.deborde >= 0 || e.secs === c.cols * c.rangs) break;
  }
  return e;
};

test('une brèche laisse passer une marque par jour, et rien ne se perd', () => {
  const c: Champ = { cols: 1, rangs: 2, eau: [0, 8], fleuve: -9, equipes: 1, lachers: 3, but: 2, graine: 1 },
    e = new Eau(c),
    o = e.P.map((p) => p.a === 1);
  for (let i = 0; i < 120; i++) e.avance(1 / 60, o);
  assert.ok(Math.abs(e.d[1]! - 6) < 0.05 && Math.abs(e.d[0]! - 2) < 0.05, `deux jours, deux marques : ${e.d}`);
});
test('un bassin qui reçoit sans se vider déborde', () => {
  const e = joue(CHAMPS[1]!, [[1]]);
  assert.equal(e.deborde, 0);
});
test('deux champs : une seule façon de réussir sur vingt-sept', () => {
  const c = CHAMPS[1]!,
    k = new Eau(c).P.length,
    G: number[][] = [];
  for (let a = -1; a < k; a++) for (let b = -1; b < k; b++) for (let d = -1; d < k; d++) if (reussi(joue(c, [[a], [b], [d]]), c)) G.push([a, b, d]);
  assert.deepEqual(G, [[0, 1, 0]]);
});
test('chaque champ se gagne en raisonnant', () => {
  const P = [
    [[0], [0]],
    [[0], [1], [0]],
    [[0, 1], [2], [0, 1], [0]],
    [[0, 2, 4], [1, 3, 5], [0, 1, 3], [0, 1, 2], [0]],
  ];
  CHAMPS.forEach((c, i) => assert.ok(reussi(joue(c, P[i]!), c), `champ ${i + 1}`));
});
test('au hasard, l’escalier d’eau et les six bassins ne se gagnent presque jamais', () => {
  // chaque équipe va sur une digue tirée au sort, ou reste dans la barque
  for (const [i, max] of [
    [2, 0.03],
    [3, 0.004],
  ] as const) {
    const c = CHAMPS[i]!,
      q = hasard(5),
      k = new Eau(c).P.length,
      N = 1500;
    let g = 0;
    for (let n = 0; n < N; n++) {
      const plan = [...Array(c.lachers)].map(() => {
        const s = new Set<number>();
        for (let n = 0; n < c.equipes; n++) {
          const d = Math.floor(q() * (k + 1)) - 1;
          if (d >= 0) s.add(d);
        }
        return [...s];
      });
      if (reussi(joue(c, plan), c)) g++;
    }
    assert.ok(g / N < max, `champ ${i + 1} : ${g} parties sur ${N}`);
  }
});

/** Toutes les façons de remplir la barque, et si l'on finit par sauver les neuf. */
type Nuit = { r: number[]; L: number };
function voyages(s: Nuit): Nuit[] {
  const F: Nuit[] = [],
    va = (r: number[], n: number, i: number) => {
      if (i === r.length) {
        if (n) F.push({ r, L: s.L + GAGNE });
        return;
      }
      for (let k = 0; k <= Math.min(r[i]!, PLACES - n); k++)
        va(
          r.map((x, j) => (j === i ? x - k : x)),
          n + k,
          i + 1,
        );
    };
  va(s.r, 0, 0);
  return F;
}
const perdu = (s: Nuit) => s.r.some((n, i) => n > 0 && noye(s.L, TOITS[i]![2])),
  fini = (s: Nuit) => s.r.every((n) => !n);
const sauve = (s: Nuit): boolean => !perdu(s) && (fini(s) || voyages(s).some(sauve));
const debut: Nuit = { r: TOITS.map((t) => t[3]), L: 0 };
test('la nuit : le premier voyage ne condamne jamais, le deuxième oui', () => {
  assert.equal(
    debut.r.reduce((a, b) => a + b),
    9,
  );
  const un = voyages(debut);
  assert.ok(un.every(sauve), 'après n’importe quel premier voyage, tout le monde peut encore être sauvé');
  const pleins = un
    .filter((s) => s.r.reduce((a, b) => a + b) === 6)
    .flatMap(voyages)
    .filter((s) => s.r.reduce((a, b) => a + b) === 3);
  assert.ok(pleins.filter(sauve).length < pleins.length / 2, `${pleins.filter(sauve).length} bons deuxièmes voyages sur ${pleins.length}`);
});
test('la nuit : aller au plus près ou au plus plein fait perdre quelqu’un', () => {
  assert.ok(!sauve({ r: [0, 2, 1, 0], L: 2 * GAGNE }), 'le toit de trois avant les deux toits bas');
});

const P = (s: Preuve['s'], e: number, t = 0, o: Partial<Preuve> = {}): Preuve => ({ s, m: 'x', e, neuf: true, aide: false, t, ...o });
const partie = (o: Partial<Partie>): Partie => ({ v: 7, vu: true, faits: [], champ: 0, preuves: [], applique: [], ...o });
test('gagner une mission ne prouve rien : seules les prévisions font monter un savoir', () => {
  assert.equal(etat(partie({ faits: ['marques', 'bassins'] }), 'marque'), 0);
  assert.equal(etat(partie({ preuves: [P('marque', 4)] }), 'marque'), 1);
  assert.equal(etat(partie({ preuves: [P('marque', 0.2), P('marque', 3), P('marque', 0.2)] }), 'marque'), 1, 'il en faut deux de suite');
  assert.equal(etat(partie({ preuves: [P('marque', 3), P('marque', 0.2), P('marque', JUSTE.marque)] }), 'marque'), 2);
  assert.equal(
    etat(partie({ preuves: [P('marque', 0, 0, { aide: true }), P('marque', 0, 0, { aide: true })] }), 'marque'),
    1,
    'soufflé ne compte pas',
  );
  const ok = [P('bassin', 0), P('bassin', 0)];
  assert.equal(etat(partie({ preuves: ok, applique: ['bassin'] }), 'bassin'), 3);
  assert.equal(
    etat(partie({ preuves: [...ok, P('bassin', 0, 2 * 86400e3, { m: 'lettre' })], applique: ['bassin'] }), 'bassin'),
    3,
    'deux jours ne suffisent pas',
  );
  assert.equal(etat(partie({ preuves: [...ok, P('bassin', 0, 3 * 86400e3, { m: 'lettre' })], applique: ['bassin'] }), 'bassin'), 4);
});
test('une sauvegarde absente ou abîmée donne une partie neuve', () => {
  const g = globalThis as unknown as { localStorage?: unknown };
  for (const x of [null, '{', '{"v":6}', '[]']) {
    g.localStorage = { getItem: () => x, setItem() {}, removeItem() {} };
    assert.deepEqual(lisPartie(), { v: 7, vu: false, faits: [], champ: 0, preuves: [], applique: [] });
  }
});
test('les textes : deux langues, des phrases courtes, pas de tiret long', () => {
  const longs = new Set(['comment', 'loiMarque', 'vraiMarque', 'fauxMarque', 'loiBassin', 'vraiBassin', 'fauxBassin', 'effacerSur', 'tuSaisRien']);
  for (const [k, L] of Object.entries(TEXTES))
    for (const t of L) {
      if (k === 'sansJalon') continue;
      assert.ok(t.trim(), k);
      assert.ok(!/[–—]/.test(t), `${k} : tiret long`);
      if (!longs.has(k)) assert.ok(t.split(/\s+/).filter((m) => /[\p{L}\p{N}½]/u.test(m)).length <= 12, `${k} : plus de douze mots : ${t}`);
    }
});
void TIENT;

test('la finesse suit la puce, et reconnaît un téléphone en économie d’énergie', () => {
  /** `k` : le temps d'une image au point près ; `bride` : la cadence que le téléphone ne dépasse pas. Les images n'arrivent qu'au rythme de l'écran. */
  const joue = (k: number, bride = 0, f = new Finesse(2.5), images = 3000) => {
    let change = 0;
    for (let i = 0; i < images; i++) if (f.image(Math.max(bride, Math.ceil(k * f.dpr ** 2 * 60 - 1e-6) / 60))) change++;
    return { f, change, dpr: f.dpr, ips: Math.round(f.ips) };
  };
  const rapide = joue(0.002);
  assert.deepEqual([rapide.dpr, rapide.ips, rapide.change], [2.5, 60, 0]);
  const lent = joue(0.005); // tient soixante images jusqu'à 1,83
  assert.ok(lent.dpr > 1.55 && lent.dpr <= 1.83 && lent.ips === 60 && lent.change <= 6, JSON.stringify([lent.dpr, lent.ips, lent.change]));
  const bride = joue(0.002, 1 / 30);
  assert.deepEqual([bride.dpr, bride.ips, bride.change], [2.5, 30, 2], 'une seule tentative, puis la pleine finesse');
  const libre = joue(0.002, 0, bride.f);
  assert.deepEqual([libre.dpr, libre.ips, libre.change], [2.5, 60, 0]);
  const deux = joue(0.008, 1 / 30); // tient trente images jusqu'à 2,04
  assert.ok(deux.dpr > 1.75 && deux.dpr <= 2.05 && deux.ips === 30, JSON.stringify([deux.dpr, deux.ips, deux.change]));
  assert.equal(joue(0.05).dpr, 1.15, 'au pire, la plus petite finesse');
});
