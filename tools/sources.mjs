/* Écrit docs/SOURCES.md à partir de content/ : ce que le jeu affirme, avec quelle certitude et d'après quoi. */
import { readFileSync, writeFileSync } from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname);
const J = (n) => JSON.parse(readFileSync(`content/${n}.json`, 'utf8')),
  [ui, src, civs, decs, avenir, gens] = ['ui', 'sources', 'civilisations', 'decouvertes', 'avenir', 'gens'].map(J),
  lien = (k) => `[${src[k].ref.fr}](${src[k].url})`,
  out = [
    '# Sources',
    '',
    'Ce fichier est produit par `npm run sources` à partir du dossier `content/`. Chaque affirmation porte un degré de certitude, affiché dans la fiche de la découverte :',
    '',
    `- **${ui.etabli.fr}** : documenté par un objet, un texte ou une mesure ;`,
    `- **${ui.probable.fr}** : explication courante, sans preuve directe ;`,
    `- **${ui.debat.fr}** : la question reste ouverte ;`,
    `- **${ui.jeu.fr}** : une liberté prise pour le plaisir du jeu.`,
    '',
    'Les textes ont été écrits à partir de ces références. Aucun historien ne les a relus : c’est la première chose à prévoir avant un usage scolaire.',
  ];
for (const c of civs.filter((x) => x.pret)) {
  out.push('', `## ${c.nom.fr}`);
  for (const d of decs.filter((x) => x.civ === c.id)) {
    out.push(
      '',
      `### ${d.titre.fr}`,
      '',
      `${d.date.fr}, ${d.lieu.fr}. « ${d.phrase.fr} »`,
      '',
      d.contexte.fr,
      '',
      d.principe.fr,
      '',
      d.importance.fr,
      '',
    );
    for (const g of d.gens.map((k) => gens[k]))
      out.push(`- **${g.fr}.** ${g.qui.fr} Source : ${g.s.map(lien).join(' ; ')}.`);
    for (const p of d.points) {
      const refs = p.s.map(lien).join(' ; ');
      out.push(`- **${ui[p.c].fr}.** ${p.t.fr}${refs ? ` Source : ${refs}.` : ''}`);
    }
  }
}
out.push(
  '',
  '## Découvertes en préparation',
  '',
  'Elles figurent sur l’atlas avec une date et un titre, sans fiche et sans affirmation détaillée. Leurs dates sont des repères courants, à vérifier et à sourcer quand l’expérience sera créée.',
  '',
);
for (const c of civs.filter((x) => !x.pret))
  out.push(
    `- **${c.nom.fr}** : ${avenir
      .filter((p) => p.civ === c.id)
      .map((p) => `${p.titre.fr} (${p.date.fr})`)
      .join(' ; ')}.`,
  );
writeFileSync('docs/SOURCES.md', out.join('\n') + '\n');
