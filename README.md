# Mind Travel

![Le jeu en huit images : l'accueil, le marché de pourpre, le colosse gris, la carte des mosaïques, la rue des boulangers, le port rond, le gardien de cendre et la page des héros](docs/images/apercu.webp)

Un jeu d'action qui se joue d'un pouce. L'Oubli a changé Carthage et Pompéi en pierre grise. Tu cours, et le sol se retourne sous tes pas : chaque tesselle retrouve sa couleur. Les Ternes, faits de mosaïque morte, l'éteignent derrière toi. Brise leurs stèles, réveille les habitants, et découvre d'en haut la mosaïque géante que tu viens de rallumer.

**Jouer : <https://mobennaceur.github.io/MindTravel/>**

## Installer sur l'iPhone

1. Ouvrir l'adresse ci-dessus dans Safari.
2. Toucher Partager. Sur iOS 27, il est dans le menu à gauche de l'adresse ; sur iOS 26, derrière les trois points à droite.
3. Faire défiler la liste, choisir « Sur l'écran d'accueil », puis Ajouter.

Le jeu s'ouvre en plein écran et marche sans connexion. Il fonctionne aussi sur iPad, Android et ordinateur.

Une icône posée avec une ancienne version garde son ancien dessin : l'iPhone le copie au moment de l'installation. La supprimer, puis refaire les trois étapes.

## Ce que contient la version 5

- Sept niveaux, dont deux combats contre un géant.
- Trois héros à débloquer et à améliorer, chacun avec sa façon de frapper et son grand coup.
- Quatre sortes d'ennemis, trois sortes d'habitants qui rejoignent l'équipe, douze dons à choisir en cours de partie.
- Trois étoiles par niveau, une monnaie, dix rangs par héros.
- Français et anglais.

La version 5 repart de zéro. Les précédentes restent consultables dans les branches [`version-1`](../../tree/version-1), [`version-2`](../../tree/version-2), [`version-3`](../../tree/version-3) et [`version-4`](../../tree/version-4).

## Documents

- [Le jeu](docs/JEU.md) : règles, héros, ennemis, niveaux, direction artistique
- [Architecture](docs/ARCHITECTURE.md) : code, dépendances, ajouter un niveau, un don, un héros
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
