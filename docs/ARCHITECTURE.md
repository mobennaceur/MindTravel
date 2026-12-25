# Architecture

TypeScript, three.js pour l'image, Web Audio pour le son. Aucune autre bibliothèque dans le jeu. Le site et l'application iPhone partagent le même code.

```
src/main.ts            démarrage, boucle d'images, copie hors ligne
src/moteur/            vue (rendu, caméra), depart (démarrage par petits morceaux), lumiere (éclairage), cadence (finesse selon le téléphone),
                       doigt (toucher et pièces), formes, matieres, flux (temps du jeu), calcul
src/machine/           decor (table, lampe, phare), coffre, chouette, fontaine et cadran, temple, chaine
src/jeu/               chapitre (les étapes), guide (l'aide), textes, memoire
src/son/son.ts         tous les sons, calculés au premier toucher
src/ui/                bouton de réglages, phrases, fin du chapitre
src/essai.ts           banc de montage : regarder la machine sans jouer (jamais livré)
tools/art/             matières, reflets, passage vers Bagdad, icônes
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

`src/moteur/doigt.ts` : `Glissiere` (verrou, cordon), `Rotor` (manivelle, bague, crochet, robinet), `Visee` (miroir, feuille : ce qui suit le doigt dans deux directions), `Appui` (plateau), `Objet` (pièce, roue, flamme, chaîne). Chacune a un volume de prise invisible, plus large que son dessin. Des volumes pleins empêchent de toucher une pièce à travers la machine.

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

## Démarrage

Un navigateur ferme la 3D d'une page qui occupe trop longtemps la puce graphique. Le démarrage lui donne donc son travail par petits morceaux et attend entre chacun : les images trois par trois, puis les programmes, puis un premier dessin par programme (`depart.ts`). Le nom du jeu s'éclaire à mesure.

- Les reflets sont calculés à l'avance (`tools/art/reflets.ts`, 128 Ko) au lieu de l'être à chaque lancement.
- L'éclairage a son propre programme (`lumiere.ts`). Le plus long du jeu fait 18 000 caractères ; ceux de three.js en faisaient 87 000, et il en fallait seize.
- Le temple se prépare pendant la partie, un petit travail toutes les six images.
- Si la 3D est perdue quand même, la page se relance seule à la même étape, sans lissage et avec moins de pixels. Au quatrième échec en trois minutes, elle l'écrit.
- Avec `?journal` à la fin de l'adresse, la durée de chaque étape du démarrage s'affiche à l'écran.

## Nouvelle version

Le programme hors ligne (`src/pwa/sw.js`) garde les fichiers et prépare les nouvelles versions. Neuf façons de remplacer une page ouverte ont été comparées dans Safari, sur un iPhone simulé (iOS 26.2). Les règles viennent de là :

- Une page seule à l'écran se recharge sans difficulté : l'ancien jeu est remplacé en une à deux secondes.
- Avec deux onglets, la page rechargée de cette façon reprend l'ancien programme, resté en mémoire. Dans ce cas, rien n'est forcé : l'ancien jeu continue, et son bouton « Mettre à jour » marche.
- Fermer et rouvrir donne toujours la nouvelle version, à condition qu'elle soit déjà en place. Elle s'installe donc dès que le joueur quitte le jeu.
- Sur un téléphone lent, l'échange peut tomber entre l'ouverture de l'ancienne page et la demande de son programme. Le programme neuf ne va pas avec elle et le jeu disait « n'a pas pu démarrer ». Depuis la 4.1.3, toute page qui demande un programme d'une autre version reçoit de quoi se recharger, trois fois au plus en trente secondes.

GitHub Pages fait garder les fichiers dix minutes par le navigateur. Chaque version les redemande donc au site, et la page appelle son programme par une adresse qui change avec lui (`app.js?v=…`).

## Fluidité

- Les parties fixes d'une même matière sont soudées : 210 à 230 dessins par image, ombres comprises, et moins de 190 000 triangles.
- Une seule lumière porte des ombres, recalculées une image sur deux.
- Une lumière éteinte ne coûte rien : le programme la saute.
- `Cadence` mesure le temps réel entre deux images et règle la finesse. Elle part d'une image d'essai, baisse sous 45 images par seconde, remonte si le téléphone suit, et cesse d'essayer plus haut quand cela échoue. En mode économie d'énergie, l'iPhone se limite à 30 images par seconde : le jeu le détecte pendant le chargement et garde une image nette. Cadence et netteté s'affichent en bas des réglages.
