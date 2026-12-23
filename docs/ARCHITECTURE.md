# Architecture

Une page web en TypeScript, sans serveur. La même page est publiée sur GitHub Pages et embarquée dans l'application iOS.

## Dépendances

| Paquet | Rôle | Pourquoi |
|---|---|---|
| three | image 3D | jouets sculptés par le code, ombres, un seul rendu pour tous les écrans |
| planck | corps rigides | seul le niveau 5 s'en sert : empilement et équilibre |
| preact, @preact/signals | interface | boutons, pancarte, fiches |
| esbuild, typescript, prettier | construction | rien de tout cela n'est livré au joueur |
| Capacitor | projet Xcode | facultatif : seulement pour une application iOS native |

Le reste est écrit ici : temps et ressorts, sons et musique, eau, particules.

## Le code

```
src/core      boucle, doigt, temps (Flow), ressorts, résolution adaptée à l'appareil
src/toy       matières, formes, visages, personnages, accessoires, particules
src/sound     bruits, airs, voix
src/game      sauvegarde, langue, théâtre (cadre, prises, main qui montre), niveau, directeur
src/home      la boîte
src/worlds    une civilisation par dossier
src/ui        interface et pictogrammes
content       textes, sources, contours du titre
tools         construction, contrôle du contenu, fabrication des images et des voix
test          règles (node), parties complètes (Playwright), iPhone simulé (Xcode)
```

**Theatre** cadre la scène pour toute taille d'écran, attrape ce que le doigt touche (`grabs`) et rejoue la démonstration (`demo`) quand le joueur hésite. **Level** ajoute les tableaux, l'enregistrement et la fête. **Director** ouvre et ferme le volet, et sait ce qui vient après. **Flow** fait avancer attentes et animations avec le temps du jeu : tout s'arrête net quand on quitte une scène, et les essais peuvent accélérer une partie entière.

L'interface ne lit que des signaux (`src/game/play.ts`) et n'appelle que `cmd`. Les niveaux ne connaissent pas Preact.

## Ajouter un niveau

1. Écrire une classe qui prolonge `Level` dans `src/worlds/<monde>/`, avec `tableau(i)` pour chaque tableau et `libre()` pour le bac à sable.
2. L'inscrire dans `src/worlds/<monde>/index.ts`.
3. Ajouter sa découverte animée dans `vitrine.ts` et ses textes dans `content/`.
4. Ajouter sa solution dans `test/e2e/solutions.py` : le joueur automatique doit rater, puis réussir.

`npm run content` signale ce qui manque : une langue, une source, une voix.

## Ajouter une civilisation

Un dossier dans `src/worlds/`, une ligne dans `src/worlds/index.ts`. La boîte affiche aujourd'hui le premier monde de la liste. Avec un deuxième, il faudra écrire l'écran qui permet de choisir : il n'existe pas encore.

## Sauvegarde

`localStorage`, clé `mindtravel.v2`, avec une copie dans IndexedDB si la première disparaît. Contenu : tableaux finis, découvertes vues, records. Le prénom écrit en hiéroglyphes n'est jamais gardé. La version 1 n'avait rien de commun avec celle-ci : sa sauvegarde est laissée en place, sans être lue.

## Hors ligne et mises à jour

`sw.js` est produit par `tools/build.mjs` avec la liste exacte des fichiers. Une nouvelle version se télécharge en silence et se propose sur l'accueil.

## Quand la 3D disparaît

Un téléphone peut reprendre la mémoire graphique. Le jeu attend quatre secondes, puis se recharge au même tableau, en version allégée. Après trois essais, il explique quoi faire.
