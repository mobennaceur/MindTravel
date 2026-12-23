/* Écrit docs/SOURCES.md à partir de content/ : ce que le jeu affirme, avec quelle certitude et d'après quoi. */
import { readFileSync, writeFileSync } from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname);
const J = (n) => JSON.parse(readFileSync(`content/${n}.json`, 'utf8')),
  finds = J('egypte'),
  src = J('sources'),
  ui = J('ui'),
  out = [
    '# Sources',
    '',
    'Ce fichier est produit par `npm run sources` à partir du dossier `content/`. Chaque affirmation du jeu porte un degré de certitude, affiché dans « En savoir plus » :',
    '',
    `- **${ui.vrai.fr}** : documenté par un objet, un texte ou une mesure ;`,
    `- **${ui.probable.fr}** : explication courante, sans preuve directe ;`,
    `- **${ui.debat.fr}** : la question reste ouverte ;`,
    `- **${ui.invente.fr}** : une fantaisie du jeu, dite comme telle.`,
    '',
    "Les textes ont été écrits à partir de ces références. Aucun égyptologue ne les a relus : c'est la première chose à prévoir avant un usage scolaire.",
  ];
for (const f of Object.values(finds)) {
  out.push('', `## ${f.nom.fr}`, '', `« ${f.dit.fr} »`, '');
  for (const p of f.plus) {
    const refs = p.s.map((k) => `[${src[k].ref.fr}](${src[k].url})`).join(' ; ');
    out.push(`- **${ui[p.c].fr}.** ${p.t.fr}${refs ? ` D'après ${refs}.` : ''}`);
  }
}
out.push(
  '',
  '## Libertés prises par le jeu',
  '',
  "- Les personnages, leurs aventures et leurs jouets sont inventés. L'hippopotame bleu, le babouin au voleur et les maquettes de bois s'inspirent d'objets réels, cités plus haut ; les dessins sont ceux du jeu.",
  '- Les hiéroglyphes notent surtout des consonnes. Pour écrire un prénom d’aujourd’hui, le jeu adapte : chaque lettre reçoit le signe au son le plus proche.',
  '- Au marché, les échanges sont imaginés. Qui voulait des sandales contre du pain, aucun texte ne le dit.',
  "- La musique et les bruits sont composés pour le jeu. Aucune musique notée de l'Égypte des pyramides ne nous est parvenue.",
);
writeFileSync('docs/SOURCES.md', out.join('\n') + '\n');
console.log(`docs/SOURCES.md : ${Object.keys(finds).length} découvertes, ${Object.keys(src).length} références`);
