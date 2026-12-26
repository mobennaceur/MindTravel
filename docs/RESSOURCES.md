# Ressources

## Ce qui vient d'ailleurs

| Élément | Origine | Licence |
|---|---|---|
| Squelette et gestes de base (course, frappes, chutes) | KayKit Adventurers 1.0, Kay Lousberg, [kaylousberg.com](https://kaylousberg.com) | CC0 |
| three.js | [threejs.org](https://threejs.org) | MIT |
| Caprasimo | The Caprasimo Project Authors, Google Fonts | OFL |
| Rubik | The Rubik Project Authors, Google Fonts | OFL |
| Capacitor (application iPhone) | Ionic | MIT |

Les textes des licences sont dans `static/licenses` et dans le jeu, sous Réglages, Crédits.

## Ce qui est fabriqué ici

Les corps, visages, vêtements et armes des héros, les habitants, les Ternes, les deux géants, les bateaux et les bâtiments sont sculptés par programme (`tools/art`), puis cuits avec leurs ombres. Les mosaïques des niveaux, le logo, l'icône, les boutons et les pictogrammes aussi. Les sons et la musique sont calculés au premier toucher (`src/son`). Aucune photo, aucun enregistrement, aucun modèle acheté.

## Ce que des professionnels amélioreraient

| Manque | Solution concrète |
|---|---|
| Gestes génériques pour les grands coups | Un animateur : trois gestes propres à Zaya, Himil et Modeste, au format glTF sur le même squelette. `tools/art/paquet.py` les intègre sans toucher au jeu |
| Sons calculés, justes mais un peu secs | Un bruiteur : une quarantaine de prises (céramique, pierre, eau, pas, coups), à poser dans `src/son/sons.ts` à la place des recettes |
| Musique jouée par une machine | Un musicien : quatre morceaux en boucle, chacun en quatre pistes séparées, puisque le jeu ajoute des instruments à mesure que la couleur revient |
| Pas de voix | Trois comédiens : une dizaine d'interjections par héros |
| Vibrations absentes : Safari ne les permet pas | Le module Haptics de Capacitor, dans l'application iPhone seulement |
