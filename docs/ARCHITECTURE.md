# Architecture

TypeScript, un petit moteur WebGL2 écrit pour le jeu, Web Audio pour le son, le DOM pour l'interface. Aucune bibliothèque dans le jeu. Le site et l'application iPhone partagent le même code.

```
src/main.ts          démarrage, boucle d'images, copie hors ligne, relance si la 3D est perdue
src/app.ts           quel écran est là, ce que fait le doigt, ce qui s'annonce
src/memoire.ts       ce qui est gardé sur l'appareil : réglages et cité
src/monde/           les règles, sans interface ni image
  carte.ts             le territoire : fleuve, plaine, village, plateau, et le passage des cases à l'écran
  batiments.ts         les bâtiments : prix, travail, taille, mission qui les ouvre
  cite.ts              la cité : saisons, crue, canaux, champs, habitants, réserves, animaux, navire
  foule.ts             les habitants : chemins, métiers, fuite, fêtes
  histoire.ts          missions et étapes : objectif, réussite, découverte
  savoirs.ts civs.ts   les seize découvertes ; les huit civilisations et leurs dates
src/rendu/           le dessin : peintre (planches d'images), nuances (terrain, eau, canaux), scene, camera, signes, poudre
src/ui/              interface, épreuves, gestes, textes, pictogrammes, style
src/son/             sons.ts (recettes), son.ts (moteur et musique)
src/moteur/          cadence (finesse de l'image), petits calculs
src/pwa/sw.js        copie hors ligne et nouvelles versions
tools/art/egypte/    modelage dans Blender, planches d'images, icône
tools/build.mjs      dist/pwa (site) et dist/ios (copie embarquée)
```

`Cite` ne connaît ni les boutons ni les écrans. Elle avance d'un pas de temps et dépose des faits (« moisson », « maison trempée », « découverte ») que l'application montre. Les essais et le joueur mécanique l'utilisent telle quelle.

## L'image

La carte est vue de trois quarts, sans perspective. Chaque case mesure 144 × 96 points d'image. Le terrain est une grande image rendue une fois, sèche et verte ; la carte graphique mélange les deux selon ce que l'eau a touché, puis dessine la crue, les canaux et l'écume. Bâtiments, arbres et habitants sont des images prises dans des planches de 2048 points, triées du fond vers l'avant et dessinées d'un seul coup.

Trois fichiers partagent les courbes du terrain et changent ensemble : `src/monde/carte.ts`, `src/rendu/nuances.ts` et `tools/art/egypte/terre.py`.

## Ajouter un bâtiment

1. Le modeler dans `tools/art/egypte` et l'enregistrer avec `reg('nom1', fonction, taille, hauteur)`, puis `python3 planche.py`.
2. Une entrée dans `DEFS` (`src/monde/batiments.ts`) : nom, phrase, prix, bras, production.
3. La mission qui l'ouvre, dans `histoire.ts`.

`npm test` vérifie que l'image existe, que les textes tiennent et que l'histoire se termine toujours.

## Ajouter une civilisation

`civs.ts` porte `jouable: false` pour sept d'entre elles. Pour en ouvrir une, il faut son terrain, ses bâtiments, ses habitants, ses missions et ses découvertes avec leurs sources. Les règles communes (placement, habitants, réserves, missions, épreuves, sauvegarde) sont déjà séparées de l'Égypte ; la carte et la crue, elles, lui sont propres.

## Dépendances

| Paquet | Rôle | Dans le jeu |
|---|---|---|
| @capacitor/core, cli, ios | projet Xcode | application iPhone seulement |
| esbuild, typescript, prettier | construction et vérifications | non |
| bpy (Blender), NumPy, OpenCV, Pillow (Python) | fabrication des images | non |
| Playwright (Python) | essais, logo | non |

## Fluidité

- Une dizaine d'appels de dessin par image : trois passes de terrain et d'eau, le reste par paquets.
- Quatre planches d'images et deux terrains : environ 105 Mo en mémoire graphique.
- `Cadence` mesure le temps réel entre deux images et règle la finesse. En mode économie d'énergie, l'iPhone limite une page à 30 images par seconde : aucune page ne peut dépasser cette limite.
- Si l'iPhone retire la 3D à une page restée en arrière-plan, elle se relance seule et retrouve la cité.

## Nouvelle version

Le programme hors ligne (`src/pwa/sw.js`) garde les fichiers et prépare les nouvelles versions. Les règles viennent d'essais dans Safari, sur iPhone simulé :

- Une page seule à l'écran se recharge sans difficulté : l'ancien jeu est remplacé en une à deux secondes.
- Avec deux onglets, rien n'est forcé : l'ancien jeu continue, et son bouton de mise à jour marche.
- Fermer et rouvrir donne toujours la nouvelle version, à condition qu'elle soit déjà en place. Elle s'installe donc dès que le joueur quitte le jeu.
- Une page qui demande un programme d'une autre version reçoit de quoi se recharger, trois fois au plus en trente secondes.

GitHub Pages fait garder les fichiers dix minutes par le navigateur. Chaque version les redemande donc au site, et la page appelle son programme par une adresse qui change avec lui (`app.js?v=…`).

## Ce que l'application installée ne permet pas

| Limite | Conséquence |
|---|---|
| Aucun serveur | ni parties à plusieurs, ni classement, ni sauvegarde partagée entre deux appareils |
| Safari ne fait pas vibrer l'iPhone | pas de retour dans la main sur la version web ; possible dans l'application compilée |
| L'icône est copiée à l'installation | pour voir la nouvelle, supprimer l'ancienne et la reposer |
| Le son attend un premier toucher | l'accueil est muet jusqu'au premier bouton |
| Une application installée qui passe sous l'heure a son haut flouté par iOS (26.1 et après) | la page commence sous l'heure ; `#haut` donne à cette bande la couleur de l'écran |
| Le téléphone reprend parfois le doigt posé sur un bouton (`pointercancel`) | `ui.ts` refuse ce geste au téléphone, et compte un doigt repris aussitôt comme un toucher |
