# Architecture

TypeScript, three.js pour l'image, Web Audio pour le son. Aucune autre bibliothèque dans le jeu. Le site et l'application iPhone partagent le même code.

```
src/main.ts            démarrage, boucle d'images, copie hors ligne
src/moteur/            vue (rendu, caméra, finesse), doigt (toucher et pièces), formes, matieres, flux (temps du jeu), calcul
src/machine/           decor (table, lampe, phare), coffre, chouette, fontaine et cadran, temple, chaine
src/jeu/               chapitre (les étapes), guide (l'aide), textes, memoire
src/son/son.ts         tous les sons, calculés au premier toucher
src/ui/                bouton de réglages, phrases, fin du chapitre
src/essai.ts           banc de montage : regarder la machine sans jouer (jamais livré)
tools/art/             matières, passage vers Bagdad, icônes
tools/build.mjs        dist/pwa (site) et dist/ios (copie embarquée)
```

## Une étape

Chaque étape de `src/jeu/chapitre.ts` a trois choses : un nom, `joue()` qui la raconte, et `pose()` qui met la machine dans l'état d'après, sans mouvement. Reprendre une partie, c'est poser toutes les étapes passées, puis jouer la suivante.

```ts
{
  id: 'verrous',
  pose() { … },
  async joue() {
    vue.va(VUES.porte);
    actives(crochet, verrouG, verrouD);
    await attends(() => verrouG.x > 0.97 && verrouD.x > 0.97, { vue, geste });
    // la porte tombe
  },
}
```

`geste` décrit le mouvement attendu, en points du monde. La même description sert à la main lumineuse et aux essais automatiques : l'aide ne peut pas montrer un geste qui ne marche pas.

## Les pièces

`src/moteur/doigt.ts` : `Glissiere` (verrou, cordon), `Rotor` (manivelle, bague, crochet), `Appui` (plateau), `Objet` (pièce, roue, flamme, chaîne). Chacune a un volume de prise invisible, plus large que son dessin. Des volumes pleins empêchent de toucher une pièce à travers la machine.

## Ajouter un chapitre

1. Modéliser la machine dans `src/machine`, la regarder avec `src/essai.ts`.
2. Écrire ses étapes sur le modèle de `chapitre.ts`.
3. Ajouter ses mots à `src/jeu/textes.ts` et ses images à `tools/art`.
4. Ajouter le parcours à `test/e2e/parcours.py`.

## Dépendances

| Paquet | Rôle | Dans le jeu |
|---|---|---|
| three | rendu WebGL | oui |
| @capacitor/core, cli, ios | projet Xcode | application iPhone seulement |
| esbuild, typescript, prettier | construction et vérifications | non |
| Playwright, Pillow, NumPy, OpenCV (Python) | essais et fabrication des images | non |

## Fluidité

- Les parties fixes d'une même matière sont soudées : environ 130 objets à dessiner, 100 000 triangles au plus.
- Une seule lumière porte des ombres, recalculées une image sur deux.
- Tous les programmes graphiques sont préparés avant la première image.
- `Vue.mesure` surveille la cadence réelle et baisse la finesse si le téléphone ne suit pas. La cadence s'affiche en bas des réglages.
