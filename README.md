# Mind Travel

**Voyage dans le temps. Explore le monde. Comprends l'humanité.**

![Cinq écrans du jeu : la bibliothèque, Kaï le chef de chantier, la Lentille au marché, l'expérience du sable humide, la barge sur le Nil](docs/images/apercu.webp)

Un jeu d'aventure en 3D sur l'histoire et les sciences. À Gizeh, en l'an 27 de Khéops, un bloc de pierre refuse d'avancer. Il faut comprendre pourquoi, avec ses yeux, ses mains et un peu d'eau.

**Jouer : <https://mobennaceur.github.io/MindTravel/>**

## Installer sur l'iPhone

1. Ouvrir l'adresse ci-dessus dans Safari.
2. Toucher les trois points, puis Partager. Sur un iOS plus ancien, toucher directement le bouton Partager.
3. Choisir « Sur l'écran d'accueil », puis Ajouter.

Le jeu s'ouvre alors en plein écran et marche sans connexion. Il fonctionne aussi sur Android et sur ordinateur.

## Contenu de la version 1.0

- Une bibliothèque de huit portes, dont une ouverte.
- L'Égypte de Khéops, en 3D : port, marché, boulangerie, chantier, Nil.
- Trois missions complètes : Le mystère des bâtisseurs, Les secrets des hiéroglyphes, Le commerce sur le Nil.
- Une enquête finale : cinq idées reçues sur l'Égypte, à réfuter preuve à l'appui.
- La Lentille, qui colore le décor selon ce que l'on sait, ce que l'on suppose et ce que le jeu invente.
- Un journal de 19 savoirs avec leurs sources, un musée de 15 objets, une frise, une carte, un laboratoire.
- Le français et l'anglais, la voix et les sous-titres, des commandes simplifiées, une palette adaptée aux daltonismes.

Les sept autres mondes, les achats, la synchronisation en ligne et les personnages conversationnels ne sont pas dans cette version. Le détail est dans [le plan](docs/PLAN.md).

## Documentation

| Document | Sujet |
|---|---|
| [Analyse](docs/ANALYSE.md) | Lecture critique du concept, choix techniques, risques |
| [Conception du jeu](docs/JEU.md) | Boucles, parcours, missions, apprentissage, mondes à venir |
| [Architecture](docs/ARCHITECTURE.md) | Code, données, sauvegarde, ajout d'une mission ou d'un monde |
| [Design](docs/DESIGN.md) | Jetons, composants, critique de l'interface |
| [Sources](docs/SOURCES.md) | Ce que le jeu affirme, avec quel degré de certitude et d'après quoi |
| [Contrôle](docs/CONTROLE.md) | Le cahier des charges point par point : conforme, réduit, non livré |
| [Essais](docs/ESSAIS.md) | Ce qui est vérifié, ce qui ne l'est pas, protocole avec des joueurs |
| [Installation](docs/INSTALLATION.md) | iPhone, publication, Xcode, TestFlight, dépannage |
| [Ressources](docs/RESSOURCES.md) | Ce qui demanderait un graphiste, un acteur, un historien |
| [Plan](docs/PLAN.md) | Livré, réduit, à venir |

## Développer

Il faut Node 22.18 ou plus récent ; les vérifications automatiques tournent sous Node 24.

```
npm ci
npm run build && npm run serve    http://localhost:4173
npm run typecheck && npm test
npm run e2e                       parties complètes (Python et Playwright)
```

Chaque envoi sur `main` vérifie le jeu, le publie, le compile pour iOS et l'essaie sur un iPhone simulé.

## Licences

Le code et les textes de ce dépôt n'ont pas de licence ouverte : tous droits réservés à leur propriétaire. Les éléments tiers et leurs licences sont dans [static/licenses](static/licenses) et dans le jeu, sous Réglages.
