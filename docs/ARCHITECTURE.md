# Architecture

TypeScript, three.js pour l'image, Web Audio pour le son, le DOM pour l'interface. Aucune autre bibliothèque dans le jeu. Le site et l'application iPhone partagent le même code.

```
src/main.ts          démarrage, boucle d'images, copie hors ligne, relance si la 3D est perdue
src/app.ts           quel écran est là, quelle partie se joue, qui reçoit le doigt
src/jeu/             les règles, sans interface
  partie.ts            une partie : états, caméra, paliers, étoiles, objectifs
  joueur.ts heros.ts   le héros ; les fiches des trois héros et leurs prix
  ternes.ts geants.ts  les ennemis ; les deux géants, écrits comme des suites d'actes
  allies.ts steles.ts tirs.ts dons.ts chemin.ts
  monde.ts niveaux.ts  le terrain ; les sept niveaux (plan, vagues, mosaïque)
  mosaiques.ts         les dessins des mosaïques, en vecteur, puis en tesselles
  vitrine.ts           la terrasse de l'accueil et de la page des héros
  memoire.ts           ce qui est enregistré sur l'appareil
src/moteur/          le dessin et le doigt : vue, matiere, figure, tapis, lot, eau, effets, doigt, cadence, gardien
src/ui/              écrans, style, textes, pictogrammes, boutons d'émail, rideau de tesselles
src/son/             sons.ts (recettes), son.ts (moteur et musique)
src/pwa/sw.js        copie hors ligne et nouvelles versions
tools/art/           sculpture et cuisson des modèles, logo, têtes, icônes
tools/atelier/       regarder un modèle ou un niveau, mesurer la difficulté
tools/build.mjs      dist/pwa (site) et dist/ios (copie embarquée)
```

`Partie` ne connaît ni les boutons ni les écrans. Elle avance d'un pas de temps avec une direction du pouce, et prévient par `ecoute`. Les essais et le joueur mécanique l'utilisent telle quelle.

## Ajouter un niveau

Une entrée de plus dans `src/jeu/niveaux.ts` :

```ts
{
  ere: 'carthage',
  nom: ['Le quai des dauphins', 'Dolphin Quay'],
  plan: ['....', '.@#.', …],        // une lettre par mètre : sol, eau, départ, stèle, habitant, décor
  vagues: { 1: 'ttt', 2: 'tttt' },   // t petit, c cracheur, b bélier, e éteignoir
  stele: { vie: 170, quoi: 'tt', tous: 4.6, max: 4 },
  force: 1,                          // vie et dégâts des ennemis
  dessin: { fond: 'creme', filets: […], peint(c, W, H) { M.dauphin(c, 7.6, 8.3, 0.82, …); } },
  …
}
```

`npm test` vérifie que tout est accessible depuis le départ. `python3 tools/atelier/equilibre.py 0 zaya:0 0.2,0.7 8` joue le niveau huit fois avec un joueur maladroit et un joueur moyen, et donne la durée, les défaites et la part de mosaïque.

## Ajouter un don, un héros

- Un **don** est un objet de `src/jeu/dons.ts` : nom, phrase, nombre de fois où il se prend, effet sur `mods`.
- Un **héros** demande une fiche dans `heros.ts`, son grand coup dans `joueur.ts`, son corps dans `tools/art/heros.py`, ses textes dans la fiche.

## Les modèles

`tools/art/paquet.py` sculpte les corps par programme, les habille, les attache au squelette de KayKit, calcule l'ombre propre de chaque sommet et écrit `static/jeu/modeles.bin` (2,7 Mo, 51 modèles, 27 gestes). La couleur est portée par les sommets : aucune image de texture. Il faut Python, NumPy, SciPy, trimesh et le dossier KayKit Adventurers, dont le chemin se donne dans la variable `KAYKIT`.

## Le sol

Une carte garde, pour chaque tesselle, le moment de son dernier retournement. La carte graphique en déduit le saut, la rotation et la couleur : retourner mille tesselles ne coûte que mille nombres. Le décor lit la même carte à l'endroit où il est posé, c'est pourquoi un palmier reverdit quand son sol revient.

## Dépendances

| Paquet | Rôle | Dans le jeu |
|---|---|---|
| three | rendu WebGL | oui |
| @capacitor/core, cli, ios | projet Xcode | application iPhone seulement |
| esbuild, typescript, prettier | construction et vérifications | non |
| Playwright, Pillow, NumPy, SciPy, trimesh, cairo (Python) | essais et fabrication des modèles | non |

## Fluidité

- 45 à 65 dessins par image, ombres comprises, et 450 000 à 560 000 triangles. Ennemis, éclats, tesselles et décors sont dessinés par paquets.
- Le calcul d'une image de jeu prend 0,1 ms en moyenne et 7 ms au pire sur la machine d'essai.
- Les programmes de la carte graphique sont préparés pendant le chargement (`gardien.ts`) et gardés : rien ne se compile en pleine partie.
- `Cadence` mesure le temps réel entre deux images et règle la finesse de l'image. En mode économie d'énergie, l'iPhone limite une page à 30 images par seconde : aucune page ne peut dépasser cette limite. Cadence et netteté s'affichent en bas des réglages.
- Si l'iPhone retire la 3D à une page restée en arrière-plan, elle se relance seule et reprend le niveau en cours, tesselles comprises.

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
| Le son attend un premier toucher, et glisser le pouce n'en est pas un | un niveau qui s'ouvre tout seul attend « Touche pour jouer » ; l'accueil est muet jusqu'au premier bouton |
| Une application installée qui passe sous l'heure a son haut flouté par iOS (26.1 et après) | la page commence sous l'heure ; `#haut` donne à cette bande la couleur de l'écran |
| Le téléphone reprend parfois le doigt posé sur un bouton (`pointercancel`) | `ui.ts` refuse ce geste au téléphone, et compte un doigt repris aussitôt comme un toucher |
