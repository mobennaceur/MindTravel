# Architecture

TypeScript strict, assemblé par esbuild. Le jeu n'emploie aucune bibliothèque. Capacitor n'intervient que pour l'application iPhone.

```
src/main.ts            démarrage, boucle, finesse du dessin, horloge des essais
src/ecran.ts           ce que chaque lieu sait faire : avancer, répondre au doigt, se refermer
src/ville.ts           l'ouverture et l'accueil
src/vallee.ts          la carte
src/missions/          eau.ts et nuit.ts : les règles, sans image ; bassins.ts et marques.ts : les missions
src/lieux/             les décors, bâtis par programme : la ville, la vallée, le village, les terrasses, les gens
src/moteur/            dessin, formes, caméra, doigt, temps, chemin de la barque entre les maisons
src/savoirs.ts         ce que le jeu sait du joueur
src/memoire.ts         la sauvegarde
src/son/son.ts         les sons, fabriqués au premier toucher
src/ui/                textes des deux langues, traits par-dessus le monde, pages
src/pwa/               la copie hors ligne et le passage d'une version à l'autre
```

## Le dessin

WebGL 2, sans bibliothèque (`src/moteur/encre.ts`, nuanceurs dans `nuanceurs.ts`).

1. Deux cartes d'ombres : 2048 points pour ce qui ne bouge pas, gardée d'une image à l'autre ; 1024 pour le reste.
2. La scène dans trois textures : couleur et matière, orientation et lumière, numéro d'objet.
3. Les contours : là où le numéro, la profondeur ou l'orientation changent. Leur épaisseur suit la distance.
4. Le reflet : la scène retournée sous le plan d'eau `scene.miroir`, à demi-taille, sans trait ni ombre portée.
5. L'encre : la lumière du jour et celle de la nuit, mêlées par `scene.nuit` ; les lampes (`scene.lampes`, huit au plus) ; les fenêtres, quartier par quartier (`scene.zones`) ; l'eau, l'écume, le ciel, la pluie.
6. Un lissage des bords, sur les seuls points qui en ont besoin.

Un sommet tient sur 24 octets. Les axes du monde : x à droite, y au loin, z en haut, en mètres ; une marque vaut un demi-mètre.

La finesse (`src/moteur/finesse.ts`) part de 2,5 points de dessin par point d'écran au plus. Avant la première scène, le jeu mesure le rythme de l'écran quand rien ne se dessine : à trente images par seconde, le téléphone est en économie d'énergie, et il est inutile de chercher mieux. Sinon, quand la moyenne dépasse 20 millisecondes par image, le jeu essaie une seconde la plus petite finesse, 1,15. Si la cadence remonte, il cherche la plus grande finesse qui la tienne ; sinon le téléphone se bride lui-même, et la pleine finesse revient. Réglages affiche la cadence et la finesse relevées.

## Quand la 3D se perd

La puce graphique d'un téléphone redémarre parfois sous le jeu, même pendant qu'il s'ouvre. La page se recharge alors seule (`src/moteur/depart.ts`), après une attente qui s'allonge et dès qu'on la regarde. Perdue en jouant, elle revient avec un dessin plus léger et la partie enregistrée. Absente dès l'ouverture, elle est redemandée trois fois, puis la page dit qu'elle n'a pas pu démarrer.

## Ajouter une mission

1. Écrire sa règle dans un fichier sans image, et ses essais dans `test/jeu.test.ts` : tout le monde la finit, et qui réfléchit la finit mieux.
2. Bâtir son décor dans `src/lieux`.
3. Écrire une classe qui suit `Ecran`, la déclarer dans `NomEcran` et dans `main.ts`.
4. Enregistrer chaque essai dans `partie.preuves`.
5. Ajouter ses textes dans `src/ui/mots.ts`, ses gestes dans `test/e2e/parcours.py`, son lieu dans `src/lieux/nil.ts`.

Ce qui doit arriver plus tard passe par `Fil`, qui compte au temps du jeu : une application mise en veille reprend où elle en était.

## Dépendances

| Paquet | Rôle | Dans le jeu |
| --- | --- | --- |
| typescript, esbuild, prettier | vérifier, assembler, mettre en forme | non |
| @capacitor/core, cli, ios | l'application iPhone | application seulement |
| playwright (Python) | les essais au doigt | non |
