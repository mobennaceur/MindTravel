/* Contrôle du contenu : deux langues partout, textes courts, chaque affirmation sourcée, chaque voix fidèle à son texte. Arrête la publication sinon. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
process.chdir(new URL('..', import.meta.url).pathname);
const J = (n) => JSON.parse(readFileSync(`content/${n}.json`, 'utf8')),
  bad = [],
  err = (m) => bad.push(m),
  ui = J('ui'),
  src = J('sources'),
  finds = J('egypte'),
  voix = J('voix'),
  words = (s) => (s.match(/[\p{L}\p{N}'’]+/gu) ?? []).length;

/* deux langues, mêmes variables, pas de tiret long */
const vars = (s) =>
  [...s.matchAll(/\{(\w+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join();
const walk = (o, w) => {
  if (!o || typeof o !== 'object') return;
  if ('fr' in o || 'en' in o) {
    if (typeof o.fr !== 'string' || typeof o.en !== 'string' || !o.fr.trim() || !o.en.trim())
      return err(`${w} : il manque une langue`);
    if (vars(o.fr) !== vars(o.en)) err(`${w} : variables différentes`);
    for (const l of ['fr', 'en']) if (/[\u2013\u2014]/.test(o[l])) err(`${w}.${l} : tiret long`);
  }
  for (const k of Object.keys(o)) if (typeof o[k] === 'object') walk(o[k], `${w}.${k}`);
};
walk(ui, 'ui');
walk(src, 'sources');
walk(finds, 'egypte');

/* peu de texte : c'est la règle du jeu */
for (const [k, v] of Object.entries(ui))
  if (/^l\d_/.test(k) && Math.max(words(v.fr), words(v.en)) > 5) err(`ui.${k} : consigne de plus de cinq mots`);
for (const [k, f] of Object.entries(finds)) {
  if (f.id !== k) err(`egypte.${k} : identifiant différent`);
  if (Math.max(words(f.dit.fr), words(f.dit.en)) > 20) err(`egypte.${k} : découverte de plus de vingt mots`);
  if (!f.plus.length || f.plus.length > 4) err(`egypte.${k} : entre une et quatre explications`);
  f.plus.forEach((p, i) => {
    const w = `egypte.${k}.plus.${i}`;
    if (!['vrai', 'probable', 'debat', 'invente'].includes(p.c)) err(`${w} : degré inconnu « ${p.c} »`);
    if (p.c !== 'invente' && !p.s.length) err(`${w} : affirmation sans source`);
    for (const s of p.s) if (!src[s]) err(`${w} : source inconnue « ${s} »`);
    if (Math.max(words(p.t.fr), words(p.t.en)) > 28) err(`${w} : trop long`);
  });
}
const used = new Set(Object.values(finds).flatMap((f) => f.plus.flatMap((p) => p.s)));
for (const [k, s] of Object.entries(src)) {
  if (!/^https:\/\//.test(s.url)) err(`sources.${k} : adresse absente`);
  if (!used.has(k)) err(`sources.${k} : jamais citée`);
}

/* chaque clé d'interface sert, chaque clé demandée existe */
const files = (d) =>
    readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)])),
  code = files('src')
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
for (const [, k] of code.matchAll(/\b(?:t|say)\(\s*'(\w+)'/g))
  if (!ui[k] && !k.endsWith('_')) err(`ui.${k} : demandé par le code, absent`);
for (const k of Object.keys(ui))
  if (!code.includes(`'${k}'`) && !/^(outil_|inst_\d)/.test(k)) err(`ui.${k} : plus utilisé`);

/* les voix lisent exactement ce qui est écrit */
for (const l of ['fr', 'en'])
  for (const k of [...Object.keys(finds), 'khoufou']) {
    if (!existsSync(`static/voix/${l}/${k}.m4a`)) err(`voix ${l}/${k} : fichier absent`);
    if (finds[k] && voix[l]?.[k] !== finds[k].dit[l]) err(`voix ${l}/${k} : à réenregistrer, le texte a changé`);
  }

if (bad.length) {
  console.error(bad.map((b) => '- ' + b).join('\n'));
  console.error(`${bad.length} problèmes`);
  process.exit(1);
}
const total = (l) =>
  Object.values(finds).reduce((n, f) => n + words(f.dit[l]), 0) +
  Object.entries(ui).reduce((n, [k, v]) => n + (/^l\d_/.test(k) ? words(v[l]) : 0), 0);
console.log(
  `contenu : ${Object.keys(ui).length} textes d'interface, ${Object.keys(finds).length} découvertes, ${Object.keys(src).length} sources ; ${total('fr')} mots à lire pour finir le jeu`,
);
