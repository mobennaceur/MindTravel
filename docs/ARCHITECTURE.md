# Architecture technique

## Vue d'ensemble

Le jeu tourne entièrement sur l'appareil. Aucun serveur, aucun compte, aucune mesure d'audience. Une seule base de code produit deux livraisons : une page installable, publiée sur GitHub Pages, et une application iOS qui embarque la même page dans une fenêtre native.

```mermaid
flowchart LR
  C["<b>content/</b><br>textes, savoirs, sources"]
  A["<b>src/app/</b><br>mise en scène"]
  W["<b>src/worlds/</b><br>bibliothèque, Gizeh, Nil"]
  U["<b>src/ui/</b><br>écrans, énigmes, réglages"]
  E["<b>src/engine/</b><br>rendu, marche, son, sauvegarde"]
  P["<b>dist/pwa</b><br>page installable"]
  I["<b>dist/ios</b><br>application iOS"]
  C --> W
  C --> U
  A --> W
  A --> U
  W --> E
  U --> E
  E --> P
  E --> I
```

L'interface ne connaît pas la 3D, et les scènes ne connaissent pas les écrans. Elles échangent par des commandes (`src/app/bus.ts`) et par un petit ensemble de signaux (`src/engine/game/play.ts`) : dialogue en cours, objectif, expérience ouverte, savoir gagné.

## Arborescence

```
content/               textes, dialogues, savoirs, sources, objets, mondes, frise
docs/                  analyse, conception, design, essais, installation
ios/                   projet Xcode (Capacitor)
src/
  main.tsx             démarrage, installation, copie hors ligne
  app/                 director.ts (mise en scène), viewer.ts (objets en vitrine), bus.ts
  engine/
    core/              boucle, entrées tactiles, calcul
    gfx/               matière unique, ciel, eau, particules
    geo/               fabrique de géométrie
    char/              squelette, corps, visages, mouvements, foules
    world/             collisions, chemins, scène à pied, zones
    game/              sauvegarde, langues, services de jeu
    audio/             musiques, bruits, voix
  worlds/
    library/           la bibliothèque
    egypt/             Gizeh : décor, habitants, missions, Nil, énigmes, physique
  ui/                  écrans, énigmes, icônes, styles
  pwa/sw.js            copie hors ligne
static/                polices, icônes, voix, textures, lumière précalculée
test/                  essais unitaires, parcours complets, iPhone simulé
tools/                 construction, vérification des textes, précalcul, fabrication des images et des voix
```

## Le rendu

**Une seule matière.** Tout le décor partage un même programme graphique : la couleur vient des sommets, le grain d'un tableau de textures, l'ombre douce d'un précalcul. Gizeh s'affiche ainsi en 75 à 90 appels de dessin, pour 810 000 à 910 000 triangles, ombres comprises.

**La Lentille.** Chaque sommet porte son degré de certitude. La Lentille est un disque à l'écran dans lequel la matière affiche cette donnée au lieu de la couleur réelle. Elle ne coûte ni deuxième caméra, ni deuxième décor.

**Les personnages.** Un corps est un seul maillage, porté par 17 articulations. Les mouvements sont calculés, les visages peints sur une petite image. Les foules rejouent un mouvement enregistré dans une texture : 40 haleurs coûtent deux appels de dessin, un pour l'image et un pour l'ombre.

**La lumière.** `npm run bake` calcule, pour chaque sommet de Gizeh, la part de ciel visible. Le fichier `static/data/gizeh.ao` doit être refait quand la géométrie du décor change. S'il ne correspond plus, le jeu l'ignore, l'écrit dans la console, et les essais échouent.

**L'adaptation.** La résolution baisse par paliers quand la cadence passe sous le seuil, et remonte quand l'appareil suit. Un réglage « Légère » la limite d'office.

**La perte de la 3D.** Un téléphone à court de mémoire peut fermer la 3D d'une page. S'il la rend, les scènes sont renvoyées à la carte graphique. S'il ne la rend pas en quatre secondes, le jeu enregistre la partie, se recharge en version allégée et revient à la dernière étape. Un appareil qui en a eu besoin deux fois démarre ensuite allégé d'office.

## Le lieu et la marche

Les collisions sont des disques et des rectangles vus de dessus, plus des plateaux pour les quais et les rampes. Une recherche de chemin sur une grille de 45 cm guide les commandes simplifiées et la lueur qui montre l'objectif.

## Les données

Aucun texte n'est écrit dans le code des écrans ou des scènes, hormis quelques verbes d'action placés à côté du geste qu'ils déclenchent. `npm run content` vérifie que chaque phrase existe dans les deux langues, que chaque dialogue mène quelque part, et que chaque savoir a une source.

| Fichier | Contenu |
|---|---|
| `ui.json` | Textes d'interface |
| `dialogues.json` | Répliques, réponses possibles, savoir transmis |
| `facts.json` | Savoirs : explication, preuve, doute, certitude, sources |
| `sources.json` | Références et adresses |
| `items.json`, `people.json` | Objets du musée, biographies |
| `mondes.json`, `frise.json` | Les huit portes, la frise du temps |
| `egypte.json` | Indices, observations, répliques des passants |

## La sauvegarde

Elle est écrite à chaque étape franchie, dans le stockage du navigateur et dans une seconde copie (IndexedDB). Si la première disparaît, la seconde est reprise au démarrage. Chaque voyageur a la sienne. L'écran des réglages permet de l'exporter dans un fichier et de la reprendre sur un autre appareil.

Deux numéros protègent les mises à jour. `SAVE_VERSION` concerne la forme de la sauvegarde. Le champ `v` de chaque monde concerne ses missions : s'il change, la mission en cours reprend à son début, et tout ce qui est acquis reste.

## Hors ligne et réseau

Au premier chargement, le navigateur garde une copie complète du jeu, soit 3 Mo. Les visites suivantes s'ouvrent sans connexion. Une nouvelle version est téléchargée en arrière-plan et proposée au joueur.

Une connexion est nécessaire pour trois choses seulement : la première ouverture, la réception d'une mise à jour, et la consultation des liens vers les sources.

Le code de Gizeh n'est chargé qu'au passage de la porte. Un nouveau monde suivra le même principe, avec ses propres fichiers, que l'on pourra exclure de la copie initiale et télécharger à la demande.

## Ajouter une mission

1. Écrire les dialogues, les objectifs et les savoirs dans `content/`, avec leurs sources.
2. Ajouter dans `src/worlds/egypt/missions.ts` une liste d'étapes. Une étape a un nom, un objectif, un lieu où guider, et un déroulé.
3. Pour une énigme nouvelle, créer une scène dans `games/` si elle est en 3D, et son interface dans `src/ui/games.tsx`.
4. Placer les règles calculables dans un fichier sans affichage, avec ses tests.
5. Augmenter `v` pour l'Égypte dans `content/mondes.json` si des étapes existantes ont bougé.
6. Ajouter le parcours à `test/e2e/parcours.py`.

## Ajouter un monde

1. Ouvrir sa porte dans `content/mondes.json` (`open: true`).
2. Créer `src/worlds/<nom>/` avec une scène qui hérite de `WalkStage`.
3. La brancher dans `src/app/director.ts`, à côté de Gizeh, par un chargement à la demande.
4. Reprendre la marche, les dialogues, la Lentille, le musée et le journal tels quels.

La mise en scène ne connaît aujourd'hui que deux lieux. Le deuxième monde demandera de généraliser les fonctions `toGiza` et `leaveGiza`, et de lire la progression par monde au lieu de l'Égypte seule. Ce travail n'a pas été anticipé, faute d'un second cas pour le vérifier.

## Ajouter une langue

Ajouter son code au type `Lang` dans `state.ts`, son champ dans chaque texte de `content/`, et ses voix dans `static/voix/`. La vérification signale chaque phrase manquante. Une langue qui s'écrit de droite à gauche demandera en plus une passe sur les styles.

## Dépendances

| Paquet | Rôle | Livré dans le jeu | Licence |
|---|---|---|---|
| three | Rendu WebGL | oui | MIT |
| preact, @preact/signals | Interface | oui | MIT |
| esbuild | Construction | non | MIT |
| typescript, prettier | Vérification et mise en forme | non | Apache 2.0, MIT |
| three-mesh-bvh | Précalcul de la lumière | non | MIT |
| @capacitor/core, cli, ios | Application iOS | iOS seulement | MIT |

Les polices, la voix et la carte du monde sont décrites dans [RESSOURCES.md](RESSOURCES.md).

## Commandes

```
npm ci                installe les dépendances (Node 22.18 ou plus récent)
npm run serve         sert dist/pwa en local, après npm run build
npm run build         construit dist/pwa et dist/ios
npm run typecheck     vérifie les types
npm run content       vérifie les textes
npm test              essais unitaires
npm run e2e           parcours complets (Python et Playwright)
npm run bake          recalcule la lumière de Gizeh
npm run format        met le code en forme
npm run ios           construit et met à jour le projet Xcode
```
