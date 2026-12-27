# Ressources

## Ce qui vient d'ailleurs

| Élément | Origine | Licence |
|---|---|---|
| Caprasimo | The Caprasimo Project Authors, Google Fonts | OFL |
| Rubik | The Rubik Project Authors, Google Fonts | OFL |
| Capacitor (application iPhone) | Ionic | MIT |

Le jeu lui-même n'emploie aucune bibliothèque. Les textes des licences sont dans `static/licenses` et dans le jeu, sous Réglages, Crédits.

## Ce qui est fabriqué ici

Le terrain, les bâtiments, les bateaux, les arbres, les animaux et les habitants sont modelés par programme dans Blender (`tools/art/egypte`), puis photographiés sous le même soleil. Le logo, l'icône, les boutons, les pictogrammes et les épreuves aussi sont dessinés ici. Les sons et la musique sont calculés au premier toucher (`src/son`). Aucune photo, aucun enregistrement, aucun modèle acheté, aucune image reprise d'un autre jeu.

## Ce que des professionnels amélioreraient

| Manque | Solution concrète |
|---|---|
| Huit poses par geste, cinq directions : les habitants bougent simplement | Un animateur 3D : seize poses par geste et des gestes propres à chaque métier. `gens.py` et `planche.py` les intègrent sans toucher au jeu |
| Sept civilisations en maquettes d'argile | Un illustrateur 3D, ou plusieurs semaines de modelage avec les mêmes outils : compter une vingtaine de bâtiments par civilisation |
| Sons calculés, justes mais un peu secs | Un bruiteur : une quarantaine de prises (eau, brique, pierre, blé, pas, bétail), à poser dans `src/son/sons.ts` à la place des recettes |
| Musique jouée par une machine | Un musicien : un morceau par civilisation, en boucle |
| Pas de voix | Des comédiens : une dizaine d'interjections par métier |
| Textes non relus par un spécialiste | Un égyptologue, une demi-journée |
| Vibrations absentes : Safari ne les permet pas | Le module Haptics de Capacitor, dans l'application iPhone seulement |
