# Ressources graphiques et sonores

## Ce que contient le jeu aujourd'hui

Aucune image, aucun modèle et aucune musique n'ont été achetés ou empruntés. Le décor, les personnages, les objets, les textures, la musique et les bruits sont fabriqués par le code du dépôt. Trois éléments viennent d'ailleurs, sous licence libre :

- **les polices** : Faculty Glyphic, Atkinson Hyperlegible Next et Noto Sans Egyptian Hieroglyphs, sous licence OFL ;
- **la voix de la Gardienne** : synthèse Kokoro, poids Apache 2.0, voix française entraînée sur la base SIWIS (CC BY 4.0, attribution obligatoire) ;
- **les contours de la carte** : Natural Earth, domaine public.

Les textes complets sont dans `static/licenses/` et dans le jeu, sous Réglages, « Crédits et licences ».

## Ce qui demande des ressources externes

Le code suffit pour une première version cohérente. Il atteint ses limites sur les points suivants, classés selon leur effet sur le joueur.

**1. Visages et mains.** Les personnages principaux sont vus de près pendant les dialogues. Il faudrait huit bustes sculptés, avec mains articulées et six expressions chacun. Format attendu : glTF, 8 000 triangles au plus, texture de 1024 px, 17 articulations compatibles avec `src/engine/char/rig.ts`. Métier : artiste personnage 3D.

**2. Voix.** Une comédienne pour la Gardienne, puis des acteurs pour Kaï, Dédi et Merer. Environ 10 minutes par langue. Format attendu : mono, 48 kHz, sans traitement. Les textes sont dans `content/voix.json` et `content/dialogues.json`.

**3. Musique.** Trois à cinq thèmes joués à la harpe, à la flûte oblique et au tambour sur cadre, avec des couches séparées pour suivre l'action. Métier : compositeur.

**4. Mouvements.** Une capture ou une animation à la main pour le halage, la taille de pierre et la navigation. Les mouvements actuels sont calculés et restent un peu réguliers.

**5. Fiches d'objets.** Des photographies d'objets authentiques, à demander aux musées qui les conservent. Chaque musée fixe ses propres conditions : une autorisation écrite est nécessaire avant toute publication commerciale.

**6. Relecture scientifique.** Un égyptologue pour les textes et la reconstitution, à partir de [SOURCES.md](SOURCES.md). C'est la dépense la plus utile de cette liste.

## Refaire les fichiers fabriqués

```
python3 tools/art/textures.py     grain de la pierre, du bois, du sable
python3 tools/art/papier.py       papier bleu
python3 tools/art/icones.py       icônes de l'application
python3 tools/art/signes.py       points à suivre pour tracer les signes
python3 tools/art/voix.py DOSSIER voix de la Gardienne
npm run bake                      lumière de Gizeh
```

La voix demande deux fichiers du modèle Kokoro, `kokoro-v1.0.onnx` et `voices-v1.0.bin` (355 Mo), publiés avec le projet `kokoro-onnx` sur GitHub. Ils ne sont pas dans le dépôt. Paquets Python nécessaires : `numpy`, `opencv-python`, `pillow`, `cairocffi`, `fonttools`, `soundfile`, `kokoro-onnx`, et `ffmpeg` sur la machine. L'image `static/img/porte-egypte.webp` est une vue du jeu lui-même.
