/* Vérifications sans navigateur : textes, mémoire, temps du jeu, formes, et accord entre l'énigme et son image. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as T from 'three';

const boite = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => boite.get(k) ?? null,
    setItem: (k: string, v: string) => void boite.set(k, v),
    removeItem: (k: string) => void boite.delete(k),
  },
});
const { _tous, mot } = await import('../src/jeu/textes.ts');
const { partie, reglages } = await import('../src/jeu/memoire.ts');
const { Flow } = await import('../src/moteur/flux.ts');
const { damp, wrapPi } = await import('../src/moteur/calcul.ts');
const { Cadence } = await import('../src/moteur/cadence.ts');
const { anneau, Bati, boite: bloc, engrenage, projette, tour } = await import('../src/moteur/formes.ts');

test('chaque texte existe dans les deux langues, sans tiret long ni apostrophe droite', () => {
  for (const [k, [fr, en]] of Object.entries(_tous)) {
    assert.ok(fr.trim() && en.trim(), k);
    for (const t of [fr, en]) assert.doesNotMatch(t, /[—–']/, `${k} : ${t}`);
  }
});
test('le jeu se joue presque sans mots', () => {
  const vus = ['lieu', 'heron', 'machine'] as const;
  for (const k of vus) assert.ok(_tous[k][0].length <= 40, k);
});
test('la langue suit le téléphone tant que le joueur n’a rien choisi', () => {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'en-GB' } });
  assert.equal(reglages.langue, 'en');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'fr-CA' } });
  assert.equal(reglages.langue, 'fr');
  assert.equal(boite.get('mindtravel.reglages'), undefined, 'rien n’est écrit sans choix');
  reglages.langue = 'en';
  assert.equal(mot('rejouer'), 'Play again');
  assert.deepEqual(JSON.parse(boite.get('mindtravel.reglages')!), { langue: 'en' });
});
test('la partie reprend à l’étape gardée ; une étape inconnue ou un texte abîmé repart du début', () => {
  const noms = ['lampe', 'verrous', 'eau'];
  assert.equal(partie.lit(noms), 0);
  partie.ecrit('eau');
  assert.equal(partie.lit(noms), 2);
  partie.ecrit('ancienne');
  assert.equal(partie.lit(noms), 0);
  boite.set('mindtravel.heron', '{abîmé');
  assert.equal(partie.lit(noms), 0);
  partie.efface();
  assert.equal(boite.has('mindtravel.heron'), false);
});
test('le temps du jeu : attendre, animer, enchaîner', async () => {
  const f = new Flow(),
    l: string[] = [];
  const suite = (async () => {
    await f.wait(0.5);
    l.push('a');
    let v = 0;
    await f.tween(1, (k) => (v = k));
    assert.equal(v, 1);
    l.push('b');
    let ok = false;
    void f.wait(0.2).then(() => (ok = true));
    await f.until(() => ok);
    l.push('c');
  })();
  for (let i = 0; i < 160 && l.length < 3; i++) {
    f.tick(1 / 60);
    await Promise.resolve().then(() => {});
    await new Promise((r) => setImmediate(r));
  }
  await suite;
  assert.deepEqual(l, ['a', 'b', 'c']);
  assert.ok(f.time > 1.6 && f.time < 2.1, String(f.time));
});
test('un suivi amorti ne dépend pas de la cadence', () => {
  let a = 0,
    b = 0;
  for (let i = 0; i < 60; i++) a = damp(a, 1, 6, 1 / 60);
  for (let i = 0; i < 20; i++) b = damp(b, 1, 6, 1 / 20);
  assert.ok(Math.abs(a - b) < 1e-9);
  assert.ok(Math.abs(wrapPi(7) - (7 - 2 * Math.PI)) < 1e-9);
});
/** Volume signé : positif quand toutes les faces regardent vers l'extérieur. */
const volume = (g: T.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g,
    p = n.getAttribute('position'),
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  let v = 0;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    v += a.dot(b.cross(c)) / 6;
  }
  return v;
};
/** Un téléphone simulé pendant deux minutes. `f` rend la durée de l'image selon la finesse, le rang et l'heure. */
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
test('les pièces tournées montrent leur face extérieure, quel que soit le sens du profil', () => {
  const l: [number, number][] = [
    [0, 0],
    [1, 0],
    [1, 2],
    [0, 2],
  ];
  const v = volume(tour(l, 64));
  assert.ok(Math.abs(v - 2 * Math.PI) < 0.05, String(v));
  assert.ok(Math.abs(volume(tour([...l].reverse(), 64)) - v) < 1e-6);
});
test('engrenages, anneaux et boîtes sont des volumes fermés de la bonne taille', () => {
  const e = volume(engrenage(0.3, 20, 0.07));
  assert.ok(e > 0.004 && e < Math.PI * 0.09 * 0.07, String(e));
  const a = volume(anneau(0.2, 0.4, 0.05, 0.5, 0));
  assert.ok(Math.abs(a - Math.PI * (0.16 - 0.04) * 0.05) < 4e-4, String(a));
  assert.ok(volume(bloc(1, 2, 3)) > 5.8);
});
test('les pièces d’une même matière sont soudées en un seul maillage', () => {
  const m = new T.MeshBasicMaterial(),
    n = new T.MeshBasicMaterial(),
    g = new Bati()
      .mets(m, projette(bloc(1, 1, 1)), engrenage(0.3, 12, 0.05))
      .mets(n, bloc(1, 1, 1))
      .groupe();
  assert.equal(g.children.length, 2);
});
test('le code gravé sur le côté est bien la solution du cadran', () => {
  const s = readFileSync('tools/art/matieres.py', 'utf8'),
    signes = [...s.match(/SIGNES = \[([^\]]+)\]/)![1]!.matchAll(/'(\w+)'/g)].map((x) => x[1]),
    marques = [...s.slice(s.indexOf('def marques')).matchAll(/symbole\(t, '(\w+)'/g)].slice(0, 3).map((x) => x[1]);
  // bague i, du bord vers le centre : le signe n° i doit venir sous la pointe
  assert.deepEqual(marques, signes.slice(0, 3));
  assert.match(readFileSync('src/jeu/chapitre.ts', 'utf8'), /wrapPi\(bagues\[i\]!\.x - i \* PAS\)/);
});
test('toutes les images demandées par le jeu sont là', async () => {
  const { existsSync } = await import('node:fs');
  for (const n of ['bois', 'bronze', 'plumes', 'plaque', 'cadran', 'frise'])
    for (const k of 'cno') assert.ok(existsSync(`static/matieres/${n}-${k}.webp`), n + k);
  for (const n of ['marbre-c', 'marques', 'decor', 'passage', 'passage-vide'])
    assert.ok(existsSync(`static/matieres/${n}.webp`), n);
});
