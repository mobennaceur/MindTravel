# Architecture

Une page web en TypeScript, sans serveur. La même page est publiée sur GitHub Pages et embarquée dans l'application iOS.

## Dépendances

| Paquet | Rôle | Pourquoi |
|---|---|---|
| planck | corps rigides | l'arc de pierre : frottement, poussée, effondrement |
| preact, @preact/signals | interface | atlas, musée, fiches, boutons |
| esbuild, typescript, prettier | construction | rien de tout cela n'est livré au joueur |
| Capacitor | projet Xcode | facultatif : seulement pour une application iOS native |

Le dessin, l'eau, les sons, la musique et le temps sont écrits ici.

**Pourquoi le moteur 3D a disparu.** Les scènes de cette version sont des tableaux : elles se dessinent mieux et plus vite en deux dimensions (Canvas 2D). Le code livré passe de 1 037 à 435 Ko, le jeu démarre sur des appareils sans WebGL, et les pannes de mémoire graphique de la version 2 n'existent plus.

## Le code

```
content           tout ce que le jeu dit : civilisations, découvertes, sources, points à venir, textes ; côtes et terres du globe
src/core          boucle et toile (moteur), scène et manches (scene), temps (flow), finesse adaptée à l'appareil
src/art           ciels, reliefs, figures, paysages des mondes, globe terrestre, objets du musée
src/experiences   une scène par découverte, un dossier par monde, et registre.ts qui les relie au contenu
src/atlas         les six rangements de l'atlas, calculés sans dessin
src/game          contenu typé, langue, sauvegarde, navigation (voyage), décors derrière les pages (decors)
src/sound         instruments, bruits, musique
src/ui            écrans et feuilles
tools             construction, contrôle du contenu, sources, icônes, géographie
test              calculs (node), parties complètes (Playwright), iPhone simulé (Xcode)
```

Le contenu ne connaît pas les scènes, les scènes ne connaissent pas l'interface. Elles ne partagent que quelques signaux : la consigne, la manche, la fin.

**Scene** convertit l'écran en une boîte de 390 × 620 unités, reçoit le doigt et rejoue le geste utile. **Experience** ajoute les manches, la réussite et la reprise. **Flow** fait avancer attentes et animations avec le temps du jeu : tout s'arrête net quand on quitte une scène, et les essais peuvent accélérer une partie entière.

**Le globe** (`src/art/globe.ts`) sert à l'ouverture, à la traversée d'un monde à l'autre et à la mesure d'Ératosthène. Les côtes sont des traits projetés sur la sphère à chaque mouvement, donc nettes à toute échelle ; la couleur des terres vient d'un planisphère peint une fois. Tant que la Terre bouge de moins d'un point de l'écran, le même tirage ressert.

## Ajouter une découverte

1. **Le contenu**, dans `content/decouvertes.json` : civilisation, date, lieu, phrase de vingt mots au plus, contexte, principe, importance, affirmations avec leur degré et leurs sources. Une personne citée a son portrait en deux phrases et ses sources dans `content/gens.json`. Retirer le point correspondant de `content/avenir.json`.
2. **La scène** : une classe qui prolonge `Experience`, avec `de` (nombre de manches), `manche_(n)`, `update`, `draw`, `down/move/up`, et `montre()`, qui rend le geste utile à cet instant.
3. **L'objet de musée**, dans `src/art/objets.ts`.
4. **Une ligne** dans `src/experiences/registre.ts`.

`npm run content` refuse ce qui manque : une langue, une source, une scène, un objet, l'aveu de la part inventée. Le joueur automatique (`test/e2e/joueur.py`) joue la nouvelle expérience sans code supplémentaire, à partir de `montre()`.

## Ouvrir une civilisation

Elle existe déjà dans `content/civilisations.json`, avec sa place sur la carte. Il faut trois découvertes jouables, un paysage dans `src/art/paysages.ts`, une échelle musicale dans `src/sound/audio.ts`, puis `"pret": true`. L'atlas, le musée, les fils et la page du monde se remplissent seuls. Aucune autre partie du jeu ne change.

## Sauvegarde

`localStorage`, clé `mindtravel.v3`, avec une copie dans IndexedDB si la première disparaît. Contenu : manches réussies et découvertes acquises. Les réglages (`mindtravel.settings`) ne contiennent que ce que le joueur a choisi : sans choix, le jeu suit la langue du téléphone. Ceux de la version 2 sont repris ; sa progression, sans rapport avec ces expériences, est laissée en place sans être lue.

## Hors ligne et mises à jour

`sw.js` est produit par `tools/build.mjs` avec la liste exacte des fichiers. Une nouvelle version se télécharge en silence et se propose hors des parties.
