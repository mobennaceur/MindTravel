# Ressources

## Ce qui vient d'ailleurs

| Élément | Origine | Licence |
|---|---|---|
| three.js | [threejs.org](https://threejs.org) | MIT |
| Marcellus | Brian J. Bonislawsky, Google Fonts | OFL |
| Instrument Sans | Rodrigo Fuenzalida, Jordan Egstad | OFL |
| GFS Didot (capitales grecques) | Greek Font Society | OFL |
| Capacitor (application iPhone) | Ionic | MIT |

Les textes des licences sont dans `static/licenses` et dans le jeu, sous Réglages, Crédits.

## Ce qui est fabriqué ici

Matières (`tools/art/matieres.py`), machine et chouette (`src/machine`), vue de Bagdad (`tools/art/passage.ts`), icônes (`tools/art/icone.ts`), sons (`src/son/son.ts`). Aucune photo, aucun enregistrement, aucun modèle acheté.

## Ce que des professionnels amélioreraient

| Manque | Solution concrète |
|---|---|
| Sons calculés, justes mais un peu secs | Un bruiteur : une vingtaine de prises de bois, de bronze, de chaînes et d'eau, à poser dans `src/son/son.ts` à la place des recettes |
| Musique réduite à un bourdon et quelques notes | Un compositeur : trois minutes en boucle, en deux couches selon la tension |
| Vibrations du téléphone absentes : Safari ne les permet pas | Le module Haptics de Capacitor, dans l'application iPhone seulement |
| Animation de la chouette écrite à la main | Un animateur, dans Blender, puis export glTF |
