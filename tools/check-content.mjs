/* Contrôle du contenu : deux langues partout, peu de texte pendant le jeu, chaque affirmation historique sourcée, chaque renvoi valide. Arrête la publication sinon. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
process.chdir(new URL('..', import.meta.url).pathname);
const J = (n) => JSON.parse(readFileSync(`content/${n}.json`, 'utf8')),
  bad = [],
  err = (m) => bad.push(m),
  [ui, src, civs, decs, avenir, gens, themes, villes] = [
    'ui',
    'sources',
    'civilisations',
    'decouvertes',
    'avenir',
    'gens',
    'themes',
    'villes',
  ].map(J),
  words = (s) => (s.match(/[\p{L}\p{N}'’]+/gu) ?? []).length;

/* deux langues, pas de tiret long */
const walk = (o, w) => {
  if (!o || typeof o !== 'object') return;
  if ('fr' in o || 'en' in o) {
    if (typeof o.fr !== 'string' || typeof o.en !== 'string' || !o.fr.trim() || !o.en.trim())
      return err(`${w} : il manque une langue`);
    for (const l of ['fr', 'en']) {
      if (/[\u2013\u2014]/.test(o[l])) err(`${w}.${l} : tiret long`);
      if (/'/.test(o[l])) err(`${w}.${l} : apostrophe droite`);
    }
  }
  for (const k of Object.keys(o)) if (typeof o[k] === 'object') walk(o[k], `${w}.${k}`);
};
for (const [n, o] of Object.entries({ ui, src, civs, decs, avenir, gens, themes })) walk(o, n);

/* les consignes tiennent en six mots, les découvertes en vingt */
const code = (function files(d) {
  return readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
})('src')
  .filter((f) => /\.tsx?$/.test(f))
  .map((f) => [f, readFileSync(f, 'utf8')]);
const tout = code.map((c) => c[1]).join('\n'),
  scenes = code
    .filter(([f]) => f.includes('experiences'))
    .map((c) => c[1])
    .join('\n'),
  consignes = Object.keys(ui).filter(
    (k) =>
      /^(traineau|cartouche|canaux|terre|caverne|machine|aqueduc|voute|fontaines|fil)_/.test(k) && k !== 'fil_fini',
  );
for (const k of consignes) {
  if (Math.max(words(ui[k].fr), words(ui[k].en)) > 6) err(`ui.${k} : consigne de plus de six mots`);
  if (!scenes.includes(`'${k}'`) && !scenes.includes('`' + k.replace(/\d+$/, '${')))
    err(`ui.${k} : consigne jamais affichée`);
}

/* découvertes : une fiche complète, des degrés connus, des sources */
const ids = new Set(),
  registre = readFileSync('src/experiences/registre.ts', 'utf8'),
  objets = readFileSync('src/art/objets.ts', 'utf8');
for (const p of [...decs, ...avenir]) {
  if (ids.has(p.id)) err(`${p.id} : identifiant en double`);
  ids.add(p.id);
  if (!civs.some((c) => c.id === p.civ)) err(`${p.id} : civilisation inconnue`);
  if (!themes.domaines[p.domaine]) err(`${p.id} : domaine inconnu`);
  if (p.usage !== null && !themes.usages[p.usage]) err(`${p.id} : usage inconnu`);
  for (const g of p.gens) if (!gens[g]) err(`${p.id} : personne inconnue « ${g} »`);
}
const cites = new Set();
for (const d of decs) {
  for (const g of d.gens) {
    const p = gens[g];
    if (!p?.qui || !p.s?.length) err(`gens.${g} : cité par « ${d.id} », mais sans portrait ou sans source`);
    else if (Math.max(words(p.qui.fr), words(p.qui.en)) > 26) err(`gens.${g} : portrait trop long`);
    for (const s of p?.s ?? []) {
      cites.add(s);
      if (!src[s]) err(`gens.${g} : source inconnue « ${s} »`);
    }
  }
  if (Math.max(words(d.phrase.fr), words(d.phrase.en)) > 20) err(`${d.id} : découverte de plus de vingt mots`);
  for (const k of ['lieu', 'contexte', 'principe', 'importance']) if (!d[k]) err(`${d.id} : fiche sans « ${k} »`);
  for (const k of ['contexte', 'principe', 'importance'])
    if (Math.max(words(d[k]?.fr ?? ''), words(d[k]?.en ?? '')) > 45) err(`${d.id}.${k} : trop long`);
  if (!registre.includes(`${d.id}:`)) err(`${d.id} : pas de scène`);
  if (!new RegExp(`\\b${d.id}\\(g\\)`).test(objets)) err(`${d.id} : pas d'objet de musée`);
  if (!civs.find((c) => c.id === d.civ)?.pret) err(`${d.id} : son monde n'est pas ouvert`);
  if (!d.points.some((p) => p.c === 'jeu')) err(`${d.id} : la part inventée n'est pas dite`);
  d.points.forEach((p, i) => {
    if (!['etabli', 'probable', 'debat', 'jeu'].includes(p.c)) err(`${d.id}.${i} : degré inconnu`);
    if (p.c !== 'jeu' && !p.s.length) err(`${d.id}.${i} : affirmation sans source`);
    for (const s of p.s) {
      cites.add(s);
      if (!src[s]) err(`${d.id}.${i} : source inconnue « ${s} »`);
    }
    if (Math.max(words(p.t.fr), words(p.t.en)) > 32) err(`${d.id}.${i} : trop long`);
  });
}
for (const [k, s] of Object.entries(src)) {
  if (!/^https:\/\//.test(s.url)) err(`sources.${k} : adresse absente`);
  if (!cites.has(k)) err(`sources.${k} : jamais citée`);
}
for (const c of civs) {
  const n = decs.filter((d) => d.civ === c.id).length;
  if (c.pret && n < 3) err(`${c.id} : monde ouvert avec ${n} découverte(s)`);
  if (!c.pret && !avenir.some((p) => p.civ === c.id)) err(`${c.id} : rien n'est annoncé`);
}
for (const l of themes.liens)
  for (const k of [l.a, l.b]) if (!decs.some((d) => d.id === k)) err(`lien vers « ${k} » inconnu`);
for (const g of Object.keys(gens))
  if (![...decs, ...avenir].some((p) => p.gens.includes(g))) err(`gens.${g} : jamais cité`);
if (villes.length !== 3) err('il faut trois plans de ville');

/* chaque texte d'interface sert, chaque texte demandé existe */
for (const [, k] of tout.matchAll(/\bt\(\s*'(\w+)'\s*\)/g)) if (!ui[k]) err(`ui.${k} : demandé par le code, absent`);
for (const k of Object.keys(ui))
  if (
    !consignes.includes(k) &&
    !new RegExp(`['"]${k}['"]`).test(tout) &&
    !/^(l_|inst_\d)/.test(k) &&
    !['etabli', 'probable', 'debat', 'jeu'].includes(k)
  )
    err(`ui.${k} : plus utilisé`);

if (bad.length) {
  console.error(bad.map((b) => '- ' + b).join('\n'));
  console.error(`${bad.length} problèmes`);
  process.exit(1);
}
const total = consignes.reduce((n, k) => n + words(ui[k].fr), 0) + decs.reduce((n, d) => n + words(d.phrase.fr), 0);
console.log(
  `contenu : ${civs.length} civilisations, ${decs.length} découvertes jouables, ${avenir.length} en préparation, ${Object.keys(src).length} sources ; ${total} mots au plus à lire pour jouer les neuf expériences`,
);
