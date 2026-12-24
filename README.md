# Mind Travel

![Six écrans du jeu : la boîte à jouets, Grelot catapulté par un levier, l'ombre d'un poussin, un canal qui serpente, un babouin qui attrape un voleur, une tour de pierres](docs/images/apercu.webp)

Une boîte toque. On l'ouvre, un culbuto nommé Grelot en jaillit, et l'on joue : soulever un bloc impossible, faire parler les murs, creuser le Nil, troquer au marché, empiler des pierres. Cinq petits niveaux sur l'Égypte des pyramides, une idée par niveau, 157 mots à lire en tout.

**Jouer : <https://mobennaceur.github.io/MindTravel/>**

## Installer sur l'iPhone

1. Ouvrir l'adresse ci-dessus dans Safari.
2. Toucher les trois points, puis Partager. Sur un iOS plus ancien, toucher directement le bouton Partager.
3. Choisir « Sur l'écran d'accueil », puis Ajouter.

Le jeu s'ouvre en plein écran et marche sans connexion. Il fonctionne aussi sur iPad, Android et ordinateur.

## Ce que contient la version 2

- Cinq niveaux de trois tableaux chacun, sans temps limité ni perte de partie : le levier, les hiéroglyphes, le Nil, le marché, les bâtisseurs.
- Une découverte animée après chaque niveau, que l'on peut manipuler.
- « Jouer avec » : un bac à sable par niveau, quatre avec un record, le cinquième pour écrire son prénom en hiéroglyphes.
- « En savoir plus », facultatif : trois ou quatre phrases, chacune marquée vraie, probable, débattue ou inventée, avec sa source.
- Une pyramide qui sert de menu, de progression et de musée.
- Le français et l'anglais, texte et voix.

Un seul monde est livré. Le code en accueille d'autres : voir [l'architecture](docs/ARCHITECTURE.md). La première version du jeu reste consultable dans la branche [`version-1`](../../tree/version-1).

## Documents

- [Le jeu](docs/JEU.md) : règles de conception, direction artistique, niveaux
- [Architecture](docs/ARCHITECTURE.md) : code, dépendances, ajouter un niveau ou une civilisation
- [Essais](docs/ESSAIS.md) : ce qui est vérifié, ce qui ne l'est pas
- [Sources](docs/SOURCES.md) : ce que le jeu affirme et d'après quoi
- [Installation](docs/INSTALLATION.md) : iPhone, publication, Xcode, TestFlight, dépannage
- [Ressources](docs/RESSOURCES.md) : ce qui vient d'ailleurs, ce qu'un artiste améliorerait

## Développer

Node 22.18 ou plus récent.

```
npm ci
npm run build && npm run serve    http://localhost:4173
npm run typecheck && npm test
npm run e2e                       parties complètes (Python et Playwright)
```

Chaque envoi sur `main` vérifie le jeu, le publie, le compile pour iOS et l'essaie sur un iPhone simulé.

## Licences

Le code et les textes de ce dépôt n'ont pas de licence ouverte : tous droits réservés à leur propriétaire. Les éléments tiers et leurs licences sont dans [static/licenses](static/licenses) et dans le jeu, sous Réglages, Crédits.
