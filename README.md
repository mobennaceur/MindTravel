# Mind Travel

![Dix écrans du jeu : l'ouverture, l'atlas, puis huit expériences d'Égypte, de Grèce et de Rome](docs/images/apercu.webp)

Un voyage dans les grandes découvertes de l'humanité, à jouer au doigt. Chaque découverte est une expérience de deux à cinq minutes : on tire un colosse sur le sable, on mesure la Terre avec une ombre, on remonte un arc de pierre et on retire le bois.

**Jouer : <https://mobennaceur.github.io/MindTravel/>**

## Installer sur l'iPhone

1. Ouvrir l'adresse ci-dessus dans Safari.
2. Toucher les trois points, puis Partager. Sur un iOS plus ancien, toucher directement le bouton Partager.
3. Choisir « Sur l'écran d'accueil », puis Ajouter.

Le jeu s'ouvre en plein écran et marche sans connexion. Il fonctionne aussi sur iPad, Android et ordinateur.

## Ce que contient la version 3

- **Trois mondes jouables** : l'Égypte, la Grèce et Rome, avec neuf expériences de trois ou quatre manches, et neuf façons différentes de jouer.
- **Une Terre à faire tourner**, dès l'ouverture : on plonge vers un monde, puis on traverse la mer et les siècles jusqu'au suivant.
- **Un atlas des savoirs** : les mêmes découvertes rangées par lieu, époque, savoir, invention, personne, ou le long d'un fil qui traverse les civilisations. Treize autres mondes et trente découvertes y figurent, marqués « En préparation ».
- **Un musée personnel** : les objets gagnés, leur fiche documentaire, les liens entre eux, et « Le fil du temps », qui les remet en jeu.
- **Des fiches sourcées** : le moment, les personnes, le principe, et chaque affirmation dite établie, probable, débattue ou inventée pour le jeu.
- Le français et l'anglais.

Les versions précédentes restent consultables dans les branches [`version-1`](../../tree/version-1) et [`version-2`](../../tree/version-2).

## Documents

- [Le jeu](docs/JEU.md) : vision, direction artistique, expériences
- [Architecture](docs/ARCHITECTURE.md) : code, dépendances, ajouter une découverte ou une civilisation
- [Essais](docs/ESSAIS.md) : ce qui est vérifié, ce qui ne l'est pas
- [Sources](docs/SOURCES.md) : ce que le jeu affirme et d'après quoi
- [Installation](docs/INSTALLATION.md) : iPhone, publication, Xcode, TestFlight, dépannage
- [Ressources](docs/RESSOURCES.md) : ce qui vient d'ailleurs, ce que des professionnels amélioreraient

## Développer

Node 22.18 ou plus récent.

```
npm ci
npm run build && npm run serve    http://localhost:4173
npm run content && npm test
npm run e2e                       parties complètes (Python et Playwright)
```

Chaque envoi sur `main` vérifie le jeu, le publie, le compile pour iOS et l'essaie sur un iPhone simulé.

## Licences

Le code et les textes de ce dépôt n'ont pas de licence ouverte : tous droits réservés à leur propriétaire. Les éléments tiers et leurs licences sont dans [static/licenses](static/licenses) et dans le jeu, sous Réglages, Crédits.
