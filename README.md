# Mind Travel

![Le jeu en neuf images : le coffre dans la nuit, la porte aux yeux, la chouette, les roues et leur croquis, la fontaine à pièce, le miroir, le couvercle, le temple et la ville](docs/images/apercu.webp)

Un jeu d'aventure et de mécanismes, à jouer au doigt. Alexandrie, la nuit. Héron, l'inventeur, a disparu ; sa dernière machine est restée. Tu la tournes, tu la tires, tu la déverrouilles, et elle se transforme. Une chouette de bronze regarde là où il faut chercher.

**Jouer : <https://mobennaceur.github.io/MindTravel/>**

## Installer sur l'iPhone

1. Ouvrir l'adresse ci-dessus dans Safari.
2. Toucher les trois points, puis Partager. Sur un iOS plus ancien, toucher directement le bouton Partager.
3. Choisir « Sur l'écran d'accueil », puis Ajouter.

Le jeu s'ouvre en plein écran et marche sans connexion. Il fonctionne aussi sur iPad, Android et ordinateur.

## Ce que contient la version 4

Un seul chapitre, entier, « La machine d'Héron » : dix étapes, cinq à dix minutes la première fois. Le jeu se joue sans rien lire : trois phrases au début, deux à la fin. Le chapitre suivant ne se construit qu'une fois celui-ci essayé et jugé.

La version 4 repart de zéro. Les précédentes restent consultables dans les branches [`version-1`](../../tree/version-1), [`version-2`](../../tree/version-2) et [`version-3`](../../tree/version-3).

## Documents

- [Le jeu](docs/JEU.md) : principe, étapes, solutions, règles de conception
- [Architecture](docs/ARCHITECTURE.md) : code, dépendances, ajouter une étape ou un chapitre
- [Essais](docs/ESSAIS.md) : ce qui est vérifié, ce qui ne l'est pas
- [Sources](docs/SOURCES.md) : ce qui est vrai, ce qui est inventé
- [Installation](docs/INSTALLATION.md) : iPhone, publication, Xcode, TestFlight, dépannage
- [Ressources](docs/RESSOURCES.md) : ce qui vient d'ailleurs, ce que des professionnels amélioreraient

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

Le code et les textes de ce dépôt n'ont pas de licence ouverte : tous droits réservés à leur propriétaire. Les éléments tiers et leurs licences sont dans [static/licenses](static/licenses) et dans le jeu, sous Réglages, Crédits.
