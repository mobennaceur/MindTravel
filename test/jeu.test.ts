/* Les règles, sans image : l'eau, la nuit, les savoirs, la mémoire, les textes. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAMPS, Eau, TIENT, type Champ } from '../src/missions/eau.ts';
import { APPELS, GAGNE, noye, PLACES, TOITS } from '../src/missions/nuit.ts';
import { etat, JUSTE } from '../src/savoirs.ts';
import { lisPartie, type Partie, type Preuve } from '../src/memoire.ts';
import { hasard } from '../src/moteur/calcul.ts';
import { Finesse } from '../src/moteur/finesse.ts';
import { TEXTES } from '../src/ui/mots.ts';

const ouvre = (e: Eau, O: number[]) => e.P.map((_, k) => O.includes(k));
/** Un joueur : toutes les `pas` secondes il regarde, referme ce qui menace, ouvre ce qui sert. `soin` : la part du temps où il fait attention. */
function joue(c: Champ, soin: number, q: () => number, pas = 0.7) {
  const e = new Eau(c);
  let O: number[] = [],
    jours = 0;
  const recoit = (k: number) => (e.pousse(k) > 0 ? e.P[k]!.b : e.P[k]!.a);
  while (!e.fini && jours < 300) {
    O = O.filter((k) => Math.abs(e.pousse(k)) > 0.07);
    O = O.filter((k) => recoit(k) < 0 || e.d[recoit(k)]! < e.limite(recoit(k)) - 1.4 || q() > soin);
    if (O.length < c.equipes) {
      const U = e.P.map((_, k) => k).filter(
        (k) => !O.includes(k) && Math.abs(e.pousse(k)) > 0.1 && (q() > soin || recoit(k) < 0 || e.d[recoit(k)]! < e.limite(recoit(k)) - 2),
      );
      if (U.length) O.push(U[Math.floor(q() * U.length)]!);
    }
    e.avance(pas, ouvre(e, O));
    jours += pas;
  }
  return { e, jours, cede: e.ruptures.length };
}

test('une brèche laisse passer une marque par jour, et rien ne se perd', () => {
  const c: Champ = { cols: 1, rangs: 2, eau: [1, 8], equipes: 1, jours: 9, graine: 1 },
    e = new Eau({ ...c, eau: [1, 7.9] });
  for (let i = 0; i < 120; i++)
    e.avance(
      1 / 60,
      e.P.map((p) => p.a === 1),
    );
  assert.ok(Math.abs(e.d[1]! - 5.9) < 0.05 && Math.abs(e.d[0]! - 3) < 0.05, `deux jours, deux marques : ${e.d}`);
});
test('un bassin trop plein fait céder sa digue, qui se refait quand il s’est vidé', () => {
  const e = new Eau(CHAMPS[1]!);
  e.avance(3.1, ouvre(e, [1]));
  assert.deepEqual(e.ruptures, [0], 'ouvrir en haut sans place en bas');
  assert.ok(e.casse[0]);
  e.avance(3, ouvre(e, []));
  assert.ok(!e.casse[0] && e.d[0]! < 2.6 && e.d[0]! > 1.5, `elle tient de nouveau : ${e.d}`);
  assert.equal(e.ruptures.length, 1);
});
test('le village coupe sa digue avant les autres', () => {
  const c = CHAMPS[3]!,
    e = new Eau(c);
  assert.ok(e.limite(c.village!) < TIENT);
  // le bassin au-dessus du village se vide chez lui
  e.avance(1.6, ouvre(e, [e.aval(3)]));
  assert.deepEqual(e.ruptures, [1]);
});
test('personne ne reste coincé : même distrait, tout le monde finit chaque champ', () => {
  const q = hasard(7);
  CHAMPS.forEach((c, i) => {
    for (let n = 0; n < 60; n++) {
      const r = joue(c, 0.25, q);
      assert.ok(r.e.fini && r.jours < 80, `champ ${i + 1} : ${r.jours.toFixed(0)} jours, ${r.e.d}`);
    }
  });
});
test('qui fait de la place en bas ne fait céder aucune digue, et sème à temps', () => {
  const q = hasard(3);
  CHAMPS.forEach((c, i) => {
    const L = [...Array(40)].map(() => joue(c, 1, q, 0.35));
    assert.ok(
      L.every((r) => !r.cede),
      `champ ${i + 1}`,
    );
    const m = L.reduce((s, r) => s + r.jours, 0) / L.length;
    assert.ok(m < c.jours * 1.05, `champ ${i + 1} : ${m.toFixed(1)} jours en moyenne, ${c.jours} demandés`);
  });
});
test('sans faire attention, l’eau déborde dès que les bassins s’enchaînent', () => {
  const q = hasard(11),
    part = (k: number) => [...Array(80)].filter(() => joue(CHAMPS[k]!, 0.1, q).cede > 0).length / 80;
  assert.equal(part(0), 0, 'le premier champ ne peut pas mal tourner');
  assert.ok(part(3) > 0.5, `six bassins : ${part(3)}`);
});
test('un bassin ne se sème que si plus rien ne peut lui arriver d’en haut', () => {
  const e = new Eau(CHAMPS[1]!);
  e.d = [0, 3];
  assert.ok(!e.seme(0) && !e.seme(1));
  e.d = [3, 0];
  assert.ok(!e.seme(0) && e.seme(1));
  e.d = [0, 0];
  assert.ok(e.seme(0) && e.seme(1) && e.fini);
});

/** Une nuit entière, toit après toit : combien rentrent trempés. */
function nuit(ordre: number[]) {
  let L = 0,
    trempes = 0;
  const reste = TOITS.map((t) => t[3]);
  ordre.forEach((i, v) => {
    assert.ok(APPELS[v]!.includes(i) && reste[i], `le toit ${i} appelle au voyage ${v + 1}`);
    reste[i] = 0;
    L += GAGNE;
    TOITS.forEach((t, k) => {
      if (reste[k] && noye(L, t[2])) {
        trempes += reste[k]!;
        // ils nagent : au prochain voyage on les repêche
      }
    });
  });
  assert.ok(reste.every((n) => !n));
  return trempes;
}
test('la nuit : le bon ordre garde tout le monde au sec, l’autre en trempe trois, et personne n’est perdu', () => {
  assert.equal(
    TOITS.reduce((a, t) => a + t[3], 0),
    9,
  );
  assert.ok(TOITS.every((t) => t[3] <= PLACES));
  assert.equal(nuit([0, 1, 2]), 0);
  assert.equal(nuit([0, 2, 1]), 3);
});
test('la nuit : la ligne rouge, posée juste, désigne le toit à sauver d’abord', () => {
  const prevu = 2 * GAGNE,
    menace = APPELS[1]!.filter((i) => noye(prevu, TOITS[i]![2]));
  assert.deepEqual(menace, [1]);
});

const P = (s: Preuve['s'], e: number, t = 0, o: Partial<Preuve> = {}): Preuve => ({ s, m: 'x', e, neuf: true, aide: false, t, ...o });
const partie = (o: Partial<Partie>): Partie => ({ v: 7, vu: true, faits: [], champ: 0, preuves: [], applique: [], mieux: {}, lumieres: 0, ...o });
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
    assert.deepEqual(lisPartie(), { v: 7, vu: false, faits: [], champ: 0, preuves: [], applique: [], mieux: {}, lumieres: 0 });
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
  const prevenu = joue(0.002, 1 / 30, new Finesse(2.5, 1.15, 1 / 30));
  assert.deepEqual(
    [prevenu.dpr, prevenu.ips, prevenu.change],
    [2.5, 30, 0],
    "l'économie d'énergie reconnue au départ : aucune tentative, aucun flou",
  );
  const libre = joue(0.002, 0, bride.f);
  assert.deepEqual([libre.dpr, libre.ips, libre.change], [2.5, 60, 0]);
  const deux = joue(0.008, 1 / 30); // tient trente images jusqu'à 2,04
  assert.ok(deux.dpr > 1.75 && deux.dpr <= 2.05 && deux.ips === 30, JSON.stringify([deux.dpr, deux.ips, deux.change]));
  assert.equal(joue(0.05).dpr, 1.15, 'au pire, la plus petite finesse');
});
