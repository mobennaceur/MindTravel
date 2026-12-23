/* Contrôle du contenu : chaque phrase en deux langues, chaque fait sourcé, chaque renvoi valide. Arrête la publication sinon. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
process.chdir(new URL('..', import.meta.url).pathname);
const J = (n) => JSON.parse(readFileSync(`content/${n}.json`, 'utf8')),
  bad = [],
  err = (m) => bad.push(m);
const ui = J('ui'),
  facts = J('facts'),
  src = J('sources'),
  items = J('items'),
  people = J('people'),
  dial = J('dialogues'),
  eg = J('egypte'),
  voix = J('voix'),
  frise = J('frise'),
  mondes = J('mondes'),
  dom = J('domaines');
const CERT = ['etabli', 'hypothese', 'debattu', 'fiction'];

/* deux langues partout, mêmes variables, pas de tiret long */
const vars = (s) =>
  [...s.matchAll(/\{(\w+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join();
const both = (o, w) => {
  if (typeof o?.fr !== 'string' || typeof o?.en !== 'string') {
    err(`${w} : il manque une langue`);
    return;
  }
  if (!w.startsWith('ui.nil_vide') && !w.startsWith('ui.apjc') && (!o.fr.trim() || !o.en.trim()))
    err(`${w} : texte vide`);
  if (vars(o.fr) !== vars(o.en)) err(`${w} : variables différentes (${vars(o.fr)} / ${vars(o.en)})`);
  for (const l of ['fr', 'en']) if (/[\u2013\u2014]/.test(o[l])) err(`${w}.${l} : tiret long`);
};
const walk = (o, w) => {
  if (!o || typeof o !== 'object') return;
  if ('fr' in o || 'en' in o) both(o, w);
  for (const k of Object.keys(o)) if (typeof o[k] === 'object') walk(o[k], `${w}.${k}`);
};
for (const [n, o] of Object.entries({
  sources: src,
  ui,
  facts,
  items,
  people,
  dialogues: dial,
  egypte: eg,
  voix,
  frise,
  mondes,
  domaines: dom,
}))
  walk(o, n);

/* faits et objets : source, degré de certitude, doute exprimé quand il y en a un */
for (const [k, f] of Object.entries(facts)) {
  if (!CERT.includes(f.c)) err(`facts.${k} : certitude inconnue « ${f.c} »`);
  if (!dom[f.d]) err(`facts.${k} : domaine inconnu`);
  if (!f.src?.length) err(`facts.${k} : aucune source`);
  for (const s of f.src ?? []) if (!src[s]) err(`facts.${k} : source inconnue ${s}`);
  if (f.c !== 'etabli' && !f.doubt) err(`facts.${k} : incertain, mais le doute n'est pas expliqué`);
  if (f.c === 'fiction') err(`facts.${k} : une fiction n'est pas un savoir`);
}
for (const [k, i] of Object.entries(items)) {
  if (!i.src?.length) err(`items.${k} : aucune source`);
  for (const s of i.src ?? []) if (!src[s]) err(`items.${k} : source inconnue ${s}`);
  for (const f of i.f ?? []) if (!facts[f]) err(`items.${k} : savoir inconnu ${f}`);
  if (i.ana && typeof i.y !== 'number') err(`items.${k} : objet hors du temps sans date`);
}
for (const [k, s] of Object.entries(src)) {
  if (!s.ref || !/^https:\/\//.test(s.url)) err(`sources.${k} : référence ou adresse manquante`);
}
for (const [k, p] of Object.entries(people)) {
  for (const s of p.src ?? []) if (!src[s]) err(`people.${k} : source inconnue ${s}`);
  if (p.c !== 'fiction' && !p.src?.length) err(`people.${k} : personne réelle sans source`);
  if (p.src && !p.x) err(`people.${k} : biographie manquante`);
}
for (const [k, g] of Object.entries(eg.glass)) {
  if (!CERT.includes(g.c)) err(`egypte.glass.${k} : certitude inconnue`);
  if (g.f && !facts[g.f]) err(`egypte.glass.${k} : savoir inconnu ${g.f}`);
}
for (const q of eg.faux) {
  if (facts[q.id]?.c !== q.c) err(`egypte.faux.${q.id} : savoir inconnu, ou certitude différente de sa fiche`);
  for (const h of q.hit)
    if (!eg.glass[h] && !people[h.replace(/^p:/, '')]) err(`egypte.faux.${q.id} : preuve inconnue ${h}`);
}
const clue = Object.keys(eg.clues);
for (const l of [...eg.links, ...eg.wrong])
  if (!clue.includes(l.a) || !clue.includes(l.b)) err(`egypte : lien vers un indice inconnu ${l.a}-${l.b}`);
if (eg.links.length + eg.wrong.length !== (clue.length * (clue.length - 1)) / 2)
  err("egypte : une paire d'indices n'a pas de réponse");
for (const k of Object.keys(items).filter((i) => items[i].ana))
  if (!eg.ana[k]) err(`egypte.ana : pas d'indice pour ${k}`);
for (const e of frise) {
  if (e.k && !facts[e.k] && !items[e.k]) err(`frise : renvoi inconnu ${e.k}`);
  if (e.door && !mondes[e.door]) err(`frise : monde inconnu ${e.door}`);
}

/* dialogues : qui parle, quel savoir, quelle voix */
const node = (l, w) =>
  l.forEach((n, i) => {
    if ('w' in n) {
      if (!people[n.w]) err(`${w}[${i}] : personnage inconnu ${n.w}`);
      if (n.k && !facts[n.k]) err(`${w}[${i}] : savoir inconnu ${n.k}`);
      if (n.v && !voix[n.v]) err(`${w}[${i}] : voix inconnue ${n.v}`);
    } else for (const o of n.q ?? n.ask) node(o.r, `${w}[${i}]`);
  });
for (const [k, l] of Object.entries(dial)) node(l, 'dialogues.' + k);
for (const v of Object.keys(voix))
  for (const l of ['fr', 'en']) if (!existsSync(`static/voix/${l}/${v}.m4a`)) err(`voix manquante : ${l}/${v}`);

/* textes d'interface : chaque clé demandée par le code existe */
const files = (d) =>
    readdirSync(d).flatMap((f) =>
      statSync(join(d, f)).isDirectory() ? files(join(d, f)) : /\.tsx?$/.test(f) ? [join(d, f)] : [],
    ),
  used = new Set(),
  applied = new Set(eg.faux.map((q) => q.id));
for (const f of files('src')) {
  const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/learn\('(\w+)', [23]/g)) applied.add(m[1]);
  for (const m of s.matchAll(/\bt\('([a-z0-9_]+)'\s*[,)]/g)) {
    used.add(m[1]);
    if (!ui[m[1]]) err(`${f} : texte d'interface manquant « ${m[1]} »`);
  }
  for (const m of s.matchAll(/goal: '(o_\w+)'|msg = '(\w+)'|setMsg\('(\w+)'\)/g)) {
    const k = m[1] ?? m[2] ?? m[3];
    used.add(k);
    if (!ui[k]) err(`${f} : texte d'interface manquant « ${k} »`);
  }
  for (const m of s.matchAll(/talk\('(\w+)'\)|chat\('\w+', '(\w+)'\)|meet\('\w+', '(\w+)'\)/g)) {
    const k = m[1] ?? m[2] ?? m[3];
    if (!dial[k] && k !== 'hub_back') err(`${f} : dialogue manquant « ${k} »`);
  }
}
for (const k of Object.keys(facts))
  if (!applied.has(k)) err(`facts.${k} : le joueur ne s'en sert jamais, il faut une occasion de l'appliquer`);
if (bad.length) {
  console.error(bad.join('\n') + `\n${bad.length} erreur(s) de contenu`);
  process.exit(1);
}
console.log(
  `contenu : ${Object.keys(facts).length} savoirs, ${Object.keys(src).length} sources, ${Object.keys(dial).length} dialogues, ${Object.keys(ui).length} textes, tout est complet en français et en anglais`,
);
