/* Écrit docs/SOURCES.md à partir de content/ : ce que le jeu affirme, avec quel degré de certitude et d'après quoi. */
import { readFileSync, writeFileSync } from 'node:fs';

const read = (n) => JSON.parse(readFileSync(`content/${n}.json`, 'utf8'));
const facts = read('facts'),
  sources = read('sources'),
  items = read('items'),
  egypte = read('egypte'),
  people = read('people'),
  domaines = read('domaines');
const LEVEL = {
  etabli: 'établi',
  hypothese: 'hypothèse',
  debattu: 'débattu',
  fiction: "inventé pour l'histoire",
};
const refs = (l) => (l ?? []).map((k) => `[${sources[k].ref.fr}](${sources[k].url})`).join(' ; ');
const out = [
  '# Sources et degrés de certitude',
  '',
  'Ce fichier est produit par `node tools/sources.mjs` à partir du dossier `content/`. Il se lit avec une réserve : les textes ont été écrits à partir de ces références, sans relecture par un égyptologue. Cette relecture est la première chose à prévoir avant une diffusion large ou un usage scolaire.',
  '',
  'Quatre niveaux sont employés dans tout le jeu, et la Lentille leur donne une couleur et une forme :',
  '',
  '- **établi** : documenté par des objets, des textes ou une expérience reproductible ;',
  '- **hypothèse** : reconstitution plausible, à laquelle il manque une preuve directe ;',
  '- **débattu** : plusieurs explications sérieuses coexistent ;',
  "- **inventé pour l'histoire** : personnages, dialogues et commodités de jeu.",
  '',
  '## Savoirs du journal',
];
for (const [d, dom] of Object.entries(domaines)) {
  const list = Object.values(facts).filter((f) => f.d === d);
  if (!list.length) continue;
  out.push('', `### ${(dom.t ?? dom).fr}`);
  for (const f of list) {
    out.push('', `**${f.t.fr}** (${LEVEL[f.c]}). ${f.x.fr}`, '', `Comment on le sait : ${f.how.fr}`);
    if (f.doubt) out.push('', `Ce qui reste incertain : ${f.doubt.fr}`);
    out.push('', `D'après ${refs(f.src)}.`);
  }
}
out.push('', '## Objets du musée', '');
for (const o of Object.values(items)) {
  const what = `${o.x.fr}`;
  out.push(`- **${o.t.fr}** (${LEVEL[o.c]}). ${what} D'après ${refs(o.src)}.`);
}
out.push('', '## Ce que montre la Lentille à Gizeh', '');
for (const o of Object.values(egypte.glass)) out.push(`- **${o.t.fr}** (${LEVEL[o.c]}). ${o.x.fr}`);
const real = ['merer', 'dedi', 'kheops', 'ankhhaf', 'hemiounou'].filter((k) => people[k]).map((k) => people[k].n.fr);
const made = Object.keys(people)
  .filter((k) => !['merer', 'dedi', 'kheops', 'ankhhaf', 'hemiounou'].includes(k))
  .map((k) => people[k].n.fr);
out.push(
  '',
  '## Personnages',
  '',
  `Attestés par des documents de l'époque : ${real.join(', ')}. Leurs répliques et leur caractère sont inventés.`,
  '',
  `Entièrement inventés : ${made.join(', ')}.`,
  '',
  '## Libertés prises par le jeu',
  '',
  "- Les distances sont raccourcies : le port, la ville et la pyramide tiennent en quelques minutes de marche. L'écran d'arrivée le dit.",
  '- La rampe du jeu est un choix parmi plusieurs reconstitutions. La Lentille la montre en violet, comme débattue.',
  "- Mouiller la piste au temps de Khéops est une hypothèse. L'efficacité du geste, elle, est mesurée.",
  '- Les prix en chât viennent du contrat JE 42787 pour le lin et le lit. Les autres sont inventés, et le journal le précise.',
  '- La musique est composée pour le jeu, sur des instruments connus à cette époque : aucune musique notée de ce temps ne nous est parvenue.',
  '',
  '## Références',
  '',
);
for (const s of Object.values(sources)) out.push(`- ${s.ref.fr}. <${s.url}>`);
writeFileSync('docs/SOURCES.md', out.join('\n') + '\n');
console.log(
  `docs/SOURCES.md : ${Object.keys(facts).length} savoirs, ${Object.keys(items).length} objets, ${Object.keys(sources).length} références`,
);
