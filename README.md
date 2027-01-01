# MindTravel

![Cinq images du jeu : la ville sous la pluie, la nuit de crue, l'aube, les bassins, les champs semés](docs/images/apercu.webp)

Ta ville s'arrête, la rivière monte, et plus personne ne sait faire marcher la vanne. Tu pars apprendre chez ceux qui ont tenu tête à la même eau : l'Égypte, vers 1830 avant notre ère. Dans ce jeu, un savoir est un outil : tu touches, l'eau répond, et ce que tu as compris sert tout de suite.

**Jouer : <https://mobennaceur.github.io/MindTravel/>**

## Installer sur l'iPhone

1. Ouvrir l'adresse ci-dessus dans Safari.
2. Toucher Partager. Sur iOS 27, il est dans le menu à gauche de l'adresse ; sur iOS 26, derrière les trois points à droite.
3. Faire défiler la liste, choisir « Sur l'écran d'accueil », puis Ajouter.

Le jeu s'ouvre en plein écran et marche sans connexion. Une icône posée avec une ancienne version ouvre la nouvelle, mais garde son ancien dessin : la supprimer, puis refaire les trois étapes.

## Ce que contient la version 7

C'est le début du prototype « Une nuit en Égypte », refait à neuf. Rien ne reste de la version 6, sauf l'installation et les essais.

- **L'ouverture** : ta ville, la nuit, sous la pluie. Ses lumières s'éteignent, la roue de la vanne se bloque sous le doigt.
- **La nuit des marques** : neuf personnes sur des toits, une barque de trois places, une eau qui gagne autant à chaque voyage. On touche un toit, la barque y va.
- **Cinquante jours d'eau** : quatre champs, d'un bassin à six. On touche une digue, l'eau coule ; on la retouche, elle s'arrête.
- **La vallée**, pour rejouer un lieu ; **les savoirs**, essai après essai ; **les réglages**, en français et en anglais.

Personne ne perd : une erreur coûte des jours ou des habits trempés, jamais la partie.

Restent à construire, et annoncés comme tels dans la vallée : le colosse, la frontière, les trois villages, puis le retour à la vanne. Les versions précédentes sont dans les branches [`version-1`](../../tree/version-1) à [`version-6`](../../tree/version-6).

## Documents

- [Le jeu](docs/JEU.md) : règles, missions, savoirs, direction artistique
- [Architecture](docs/ARCHITECTURE.md) : code, moteur de dessin, ajouter une mission
- [Essais](docs/ESSAIS.md) : ce qui est vérifié, ce qui ne l'est pas
- [Sources](docs/SOURCES.md) : ce qui est attesté, discuté, inventé
- [Installation](docs/INSTALLATION.md) : iPhone, publication, Xcode, TestFlight, dépannage
- [Ressources](docs/RESSOURCES.md) : ce qui vient d'ailleurs, ce qui demande un professionnel

## Développer

Node 22.18 ou plus récent.

```
npm ci
npm run build && npm run serve    http://localhost:4173
npm test
npm run e2e                       parties complètes (Python et Playwright)
```

Chaque envoi sur `main` vérifie le jeu, le publie, le compile pour iOS et l'essaie sur un iPhone simulé.

## Licences

Le code et les textes de ce dépôt n'ont pas de licence ouverte : tous droits réservés à leur propriétaire. Les éléments tiers et leurs licences sont dans [static/licenses](static/licenses).
