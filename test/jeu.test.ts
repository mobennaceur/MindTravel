/* Essais rapides, sans navigateur : les plans, les chemins, la sauvegarde, les dons, les textes, la cadence. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Chemin } from '../src/jeu/chemin.ts';
import { DONS, mods, PALIERS, tire } from '../src/jeu/dons.ts';
import { ALLIES, HEROS, parRang, prix, RANG_MAX } from '../src/jeu/heros.ts';
import { etoiles, NB, neuve, ouvert, range, relit, suivant } from '../src/jeu/memoire.ts';
import { NIVEAUX } from '../src/jeu/niveaux.ts';
import { Cadence } from '../src/moteur/cadence.ts';
import { hasard, suit, tourne } from '../src/moteur/calcul.ts';
import { etapes } from '../src/ui/etapes.ts';
import { tousLesMots } from '../src/ui/mots.ts';

const DECORS = 'PYbCaxEMLIFRBcuoA';
test('chaque plan est un rectangle, avec un départ, un but et des lettres connues', () => {
  assert.equal(NIVEAUX.length, NB);
  NIVEAUX.forEach((n, i) => {
    const p = n.plan,
      t = p.join('');
    for (const l of p) assert.equal(l.length, p[0].length, `niveau ${i + 1}`);
    assert.equal([...t].filter((c) => c === '@').length, 1, `départ du niveau ${i + 1}`);
    assert.ok(n.geant ? t.includes('G') : t.includes('S'), `but du niveau ${i + 1}`);
    assert.equal(t.includes('D'), t.includes('K'), `grille et treuil du niveau ${i + 1}`);
    for (const c of t)
      assert.ok((' .#@SGDK' + DECORS + Object.keys(ALLIES).join('') + '123456789').includes(c), `lettre « ${c} »`);
    for (const k of Object.keys(n.vagues)) assert.ok(t.includes(k), `embuscade ${k} du niveau ${i + 1}`);
    for (const c of t) if (/\d/.test(c)) assert.ok(n.vagues[c], `chiffre ${c} sans embuscade, niveau ${i + 1}`);
    for (const v of [...Object.values(n.vagues), n.stele.quoi]) assert.match(v, /^[tcbe]+$/);
    // le bord du plan reste vide : le sol ne touche jamais le bord de la carte
    assert.ok(
      !p[0].trim() && !p.at(-1)!.trim() && p.every((l) => l[0] === ' ' && l.at(-1) === ' '),
      `marge du niveau ${i + 1}`,
    );
  });
});
test('du départ, on atteint chaque stèle et chaque habitant ; la grille ne ferme jamais tout', () => {
  NIVEAUX.forEach((n, i) => {
    const p = n.plan,
      L = p[0].length,
      H = p.length,
      dur = 'PYCEMLIFRBcuS#',
      murs = new Set<string>();
    for (let z = 0; z < H; z++)
      for (let x = 0; x < L; x++)
        if ('MLI'.includes(p[z][x]))
          for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) murs.add(`${x + a},${z + b}`);
    const D = p.findIndex((l) => l.includes('D')),
      dx = D < 0 ? -9 : p[D].indexOf('D'),
      ouvre = (ferme: boolean) => (x: number, z: number) =>
        p[z][x] !== ' ' &&
        !dur.includes(p[z][x]) &&
        !murs.has(`${x},${z}`) &&
        !(z === D && Math.abs(x - dx) === 2) &&
        !(ferme && z === D && Math.abs(x - dx) <= 1),
      ou = (c: string) => p.flatMap((l, z) => [...l].flatMap((q, x) => (q === c ? [[x + 0.5, z + 0.5]] : [])));
    const libre = new Chemin(L, H, ouvre(false)),
      ferme = new Chemin(L, H, ouvre(true)),
      [d] = ou('@');
    libre.calcule(d[0], d[1]);
    ferme.calcule(d[0], d[1]);
    const pres = (c: Chemin, x: number, z: number) =>
      Math.min(
        ...[
          [0, 0],
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].map(([a, b]) => c.distance(x + a, z + b)),
      );
    for (const c of ['S', 'G', 'f', 'p', 'm', 'K'])
      for (const [x, z] of ou(c)) assert.ok(pres(libre, x, z) < 999, `${c} hors d'atteinte, niveau ${i + 1}`);
    for (const [x, z] of ou('K')) assert.ok(pres(ferme, x, z) < 999, `treuil derrière sa grille, niveau ${i + 1}`);
    if (D >= 0)
      assert.ok(
        ou('S').some(([x, z]) => pres(ferme, x, z) > 999),
        `la grille du niveau ${i + 1} ne garde rien`,
      );
  });
});
test('le chemin contourne un mur, et sort d’un recoin', () => {
  const m = ['.......', '.#####.', '.......'],
    c = new Chemin(7, 3, (x, z) => m[z][x] === '.');
  c.calcule(3.5, 0.5);
  let x = 3.5,
    z = 2.5,
    n = 0;
  while (c.distance(x, z) > 0 && n++ < 40) {
    const [a, b] = c.pente(x, z)!;
    x += a * 0.5;
    z += b * 0.5;
  }
  assert.equal(c.distance(x, z), 0);
  assert.ok(c.pente(3.5, 1.5), 'une case bouchée indique quand même une issue');
});
test('la sauvegarde se relit, même abîmée', () => {
  for (const t of [
    null,
    '',
    '{',
    '[]',
    '7',
    '{"tesselles":-5,"rangs":{"zaya":99,"himil":"x"},"choisi":"modeste","niveaux":[{"e":[1]},4,null]}',
  ]) {
    const s = relit(t);
    assert.equal(s.niveaux.length, NB);
    assert.ok(s.tesselles >= 0 && s.rangs.zaya >= 1 && s.rangs.zaya <= RANG_MAX && s.rangs.himil === 0);
    assert.equal(s.choisi, 'zaya');
  }
  const s = neuve();
  s.tesselles = 42;
  s.niveaux[0] = { e: [true, false, true], part: 0.9, t: 61 };
  assert.deepEqual(relit(JSON.stringify(s)), s);
});
test('finir un niveau ouvre le suivant, paie une seule fois ses étoiles et réveille un héros', () => {
  const s = neuve();
  assert.equal(suivant(s), 0);
  assert.ok(ouvert(0, s) && !ouvert(1, s));
  let g = range(s, 0, [true, false, false], 0.5, 80, 30);
  assert.deepEqual([g.neuves, g.premiere, g.heros], [1, true, null]);
  const t = s.tesselles;
  g = range(s, 0, [true, true, false], 0.4, 70, 10);
  assert.equal(g.neuves, 1);
  assert.equal(s.tesselles, t + 10 + g.prime);
  assert.deepEqual(s.niveaux[0], { e: [true, true, false], part: 0.5, t: 70 });
  assert.equal(range(s, 0, [true, true, false], 0.4, 90, 0).prime, 0);
  assert.ok(ouvert(1, s) && !ouvert(2, s));
  assert.equal(etoiles(s), 2);
  g = range(s, 1, [true, true, true], 1, 60, 0, 'himil');
  assert.equal(g.heros, 'himil');
  assert.ok(s.rangs.himil >= 1);
  assert.equal(range(s, 1, [true, true, true], 1, 60, 0, 'himil').heros, null);
});
test('les rangs coûtent et rapportent toujours plus', () => {
  for (let r = 1; r < RANG_MAX; r++) {
    assert.ok(prix(r) > (r > 1 ? prix(r - 1) : 0));
    assert.ok(parRang(r + 1) > parRang(r));
  }
  assert.equal(prix(RANG_MAX), Infinity);
});
test('trois dons différents, jamais un don plein ni un don inutile à ce héros', () => {
  const r = hasard(4);
  for (const h of ['zaya', 'himil', 'modeste'] as const)
    for (let i = 0; i < 200; i++) {
      const l = tire({ force: 4, jets: 3 }, i % 2, h, r);
      assert.equal(new Set(l.map((d) => d.id)).size, 3);
      assert.ok(
        !l.some((d) => d.id === 'force' || d.id === 'jets' || d.sauf === h || (d.id === 'escorte' && !(i % 2))),
      );
    }
  const plein = Object.fromEntries(DONS.map((d) => [d.id, d.max]));
  assert.equal(tire(plein, 2, 'zaya').length, 0);
  for (const d of DONS) {
    const a = mods(),
      b = mods();
    d.fait(b);
    assert.notDeepEqual(a, b, d.id + ' ne change rien');
  }
  PALIERS.forEach((p, i) => i && assert.ok(p > PALIERS[i - 1]));
});
test('chaque texte existe dans les deux langues, court et sans tiret long', () => {
  const l: [string, readonly string[]][] = [
    ...Object.entries(tousLesMots),
    ...DONS.flatMap((d) =>
      [d, ...Object.values(d.pour ?? {})].flatMap((x, i): [string, readonly string[]][] => [
        [d.id + i + 'n', x.nom],
        [d.id + i + 'd', x.dit],
      ]),
    ),
    ...NIVEAUX.flatMap((n, i): [string, readonly string[]][] => [
      ['n' + i, n.nom],
      ['v' + i, n.vrai],
    ]),
    ...Object.values(HEROS).flatMap((h): [string, readonly string[]][] => [
      [h.nom + 's', h.style],
      [h.nom + 'm', h.metier],
      [h.nom + 'c', h.coup],
      [h.nom + 'd', h.coupDit],
    ]),
  ];
  for (const [k, p] of l) {
    assert.equal(p.length, 2, k);
    for (const t of p) {
      assert.ok(t.trim(), k);
      assert.ok(!/[—–]/.test(t), `tiret long : ${k}`);
      assert.ok(!/'/.test(t), `apostrophe droite : ${k}`);
      if (k !== 'creditsDit') assert.ok(t.length < 135, `trop long : ${k} (${t.length})`);
    }
  }
  for (const n of NIVEAUX) for (const t of n.nom) assert.ok(t.length < 26, t);
});
test('une fois installée, la page couvre tout l’écran de l’iPhone', () => {
  const css = readFileSync('src/ui/style.css', 'utf8'),
    page = css.slice(css.indexOf('html,\nbody {'), css.indexOf('}', css.indexOf('html,\nbody {')));
  assert.match(
    css,
    /@media \(display-mode: standalone\), \(display-mode: fullscreen\) \{\s*html \{\s*min-height: min\(100lvh, calc\(100% \+ env\(safe-area-inset-top, 0px\)\)\);/,
    'la règle qui rend le bas de l’écran a disparu',
  );
  assert.ok(page.length > 40 && !/position:/.test(page), 'une page fixée perd la hauteur de la barre d’état');
  for (const id of ['#jeu', '#ui']) assert.match(css, new RegExp(id + ' \\{\\s*position: fixed;'), id);
});
test('les étapes d’installation suivent le Safari du téléphone', () => {
  const ua = (v: string) =>
    `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${v} Mobile/15E148 Safari/604.1`;
  assert.deepEqual(etapes(ua('Version/27.1')), ['menu', 'partage', 'plus']);
  assert.deepEqual(etapes(ua('Version/26.5')), ['points', 'partage', 'plus']);
  assert.deepEqual(etapes(ua('Version/18.6')), ['partage', 'plus']);
  assert.deepEqual(etapes(ua('CriOS/143.0.7499.38')), ['partage', 'plus']);
});
test('les ombres se comparent à la main : la comparaison câblée éteint le soleil sur certaines puces', () => {
  assert.match(readFileSync('src/moteur/vue.ts', 'utf8'), /shadowMap\.type = T\.BasicShadowMap/);
  for (const f of ['matiere', 'eau', 'tapis']) {
    const s = readFileSync(`src/moteur/${f}.ts`, 'utf8');
    assert.ok(!/getShadowMask|shadowmask_pars/.test(s) && /ombre\(\)/.test(s), f);
  }
});
test('la chouette et les anciens jeux ont quitté le code, les images et les documents', () => {
  const lit = (d: string): string[] =>
    readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? lit(join(d, f)) : [join(d, f)]));
  for (const f of [...lit('src'), ...lit('static'), ...lit('docs'), 'README.md', 'tools/build.mjs']) {
    assert.ok(!/chouette|owl|glaux/i.test(f), f);
    if (/\.(ts|css|js|mjs|md|html)$/.test(f)) assert.ok(!/chouette|\bowl\b|glaux/i.test(readFileSync(f, 'utf8')), f);
  }
});
/** Un téléphone pendant deux minutes : `f` donne la durée d'une image selon la finesse. */
const telephone = (f: (finesse: number, i: number, t: number) => number, repos?: number[]) => {
  const k = new Cadence();
  if (repos) k.repos(repos);
  let t = 0,
    floue = 0;
  const vues: number[] = [];
  for (let i = 0; t < 120000; i++) {
    const ms = f(k.finesse, i, t);
    t += ms;
    k.note(ms);
    if (k.finesse < 0.95) floue += ms / 1000;
    if (t > 60000) vues.push(k.images);
  }
  // la cadence habituelle de la seconde minute
  return { finesse: k.finesse, images: vues.sort((a, b) => a - b)[vues.length >> 1]!, floue };
};
const V = 1000 / 60;
/** L'écran n'affiche qu'à ses propres battements. */
const cran = (ms: number, mini = V) => Math.max(mini, Math.ceil((ms - 0.2) / V) * V);
test('la finesse baisse quand le dessin freine, et trouve la cadence', () => {
  const lent = telephone((f) => cran(30 * f * f + 2));
  assert.equal(lent.images, 60);
  assert.ok(lent.finesse > 0.5 && lent.finesse < 0.75, String(lent.finesse));
  const paquets = telephone((f, i) => (i % 6 === 5 ? 180 * f * f + 5 : 4));
  assert.ok(paquets.images > 45, String(paquets.images));
});
test('l’image reste nette quand le dessin n’y est pour rien', () => {
  const bride = (f: number) => cran(9 * f * f + 2, 2 * V);
  // mode économie d'énergie : 30 images par seconde quoi qu'on dessine
  assert.deepEqual(telephone(bride, Array(20).fill(2 * V)), { finesse: 1, images: 30, floue: 0 });
  const surprise = telephone((f, _, t) => (t < 30000 ? V : bride(f)));
  assert.equal(surprise.finesse, 1);
  assert.ok(surprise.floue < 10, String(surprise.floue));
  // un accroc de temps en temps, un retour d'arrière-plan
  assert.equal(telephone((_, i) => (i % 60 === 7 ? 900 : i === 200 ? 20000 : V)).floue, 0);
});
test('un démarrage chargé ne laisse pas une image floue', () => {
  const r = telephone((_, __, t) => (t < 6000 ? 40 : V));
  assert.equal(r.finesse, 1);
  assert.ok(r.floue < 35, String(r.floue));
});
test('petits calculs', () => {
  assert.ok(
    Math.abs(suit(0, 1, 5, 0.1) - suit(suit(0, 1, 5, 0.05), 1, 5, 0.05)) < 1e-9,
    'même résultat à 30 ou 60 images',
  );
  assert.ok(Math.abs(tourne(7) - (7 - Math.PI * 2)) < 1e-9);
  assert.deepEqual(Array.from({ length: 5 }, hasard(3)), Array.from({ length: 5 }, hasard(3)));
});
