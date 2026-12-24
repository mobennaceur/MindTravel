# Ressources

## Ce qui vient d'ailleurs

Les décors, les personnages, les objets, les bruits et la musique sont fabriqués par le code du dépôt. Trois éléments ont une autre origine, sous licence libre :

- **polices** : Marcellus, Instrument Sans, GFS Didot (capitales grecques) et Noto Sans Egyptian Hieroglyphs, licence OFL ;
- **contours des terres** : Natural Earth au 1:50 000 000, domaine public ; traits de côte simplifiés dans `content/cotes.json`, grille d'un degré dans `content/terres.json` ;
- **bibliothèques** : planck, preact, licence MIT.

Les textes complets des licences sont dans `static/licenses/` et dans le jeu, sous Réglages, Crédits.

## Ce que des professionnels amélioreraient

Le jeu est complet sans eux. Par ordre d'effet sur le joueur :

1. **Musique.** Un compositeur pour trois thèmes d'environ deux minutes, un par monde, enregistrés avec de vrais instruments. Point d'entrée : `MONDES` dans `src/sound/audio.ts`.
2. **Illustration.** Un artiste pour repeindre les trois paysages et les figures humaines, en couches (ciel, lointain, plan moyen, premier plan), 1600 × 2400 points. Points d'entrée : `src/art/paysages.ts` et `passant` dans `src/art/peinture.ts`.
3. **Relecture scientifique.** Un égyptologue, un helléniste et un spécialiste de Rome, à partir de [SOURCES.md](SOURCES.md), avant tout usage scolaire.
4. **Voix.** Facultatif : le jeu n'a pas de voix enregistrée.

## Refaire les fichiers fabriqués

```
python3 tools/art/icones.py       icônes et écran de démarrage
python3 test/e2e/apercu.py        images de présentation
npm run sources                   docs/SOURCES.md
node tools/art/terres.mjs …       côtes et terres du globe (mode d'emploi en tête du fichier)
```
