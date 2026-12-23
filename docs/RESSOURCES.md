# Ressources

## Ce qui vient d'ailleurs

Les jouets, les décors, la musique et les bruits sont fabriqués par le code du dépôt. Trois éléments ont une autre origine, sous licence libre :

- **polices** : Grandstander, Bagel Fat One et Noto Sans Egyptian Hieroglyphs, licence OFL ;
- **voix** : synthèse Kokoro, poids Apache 2.0, voix française entraînée sur la base SIWIS (CC BY 4.0, attribution obligatoire) ;
- **bibliothèques** : three, planck, preact, licence MIT.

Les textes complets sont dans `static/licenses/` et dans le jeu, sous Réglages, Crédits.

## Ce que des professionnels amélioreraient

Le jeu est complet sans eux. Par ordre d'effet sur le joueur :

1. **Voix.** Une comédienne ou un comédien pour les six découvertes : environ 30 secondes par langue. Les textes sont dans `content/voix.json`. Format : mono, 48 kHz.
2. **Musique.** Un compositeur pour réenregistrer les six airs avec de vrais instruments, en couches séparées. Les airs actuels sont dans `src/sound/audio.ts`.
3. **Relecture scientifique.** Un égyptologue, à partir de [SOURCES.md](SOURCES.md), avant tout usage scolaire.
4. **Illustration.** Une planche des personnages par un artiste, utile pour une fiche App Store ou un produit dérivé. Le jeu lui-même n'en a pas besoin.

## Refaire les fichiers fabriqués

```
python3 tools/art/icones.py         icônes et écran de démarrage
python3 tools/art/voix.py DOSSIER   voix ; demande kokoro-v1.0.onnx et voices-v1.0.bin (355 Mo, projet kokoro-onnx)
node tools/art/lettres.mjs POLICE   contours du titre
python3 test/e2e/apercu.py          images de présentation
```
