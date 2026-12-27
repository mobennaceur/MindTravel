# Mind Travel

![Cinq écrans du jeu : le choix de la civilisation, la cité et sa pyramide en chantier, la moisson, le traîneau, le troc avec Byblos](docs/images/apercu.webp)

Un jeu de construction pour téléphone. Tu choisis une civilisation, tu reçois un bout de territoire, un fleuve et quelques habitants, et tu en fais une cité. Le jeu apprend ce qu'il fait faire : dompter une crue, garder du grain, commercer sans monnaie, monter une pyramide, compter en hiéroglyphes.

**Jouer : <https://mobennaceur.github.io/MindTravel/>**

## Installer sur l'iPhone

1. Ouvrir l'adresse ci-dessus dans Safari.
2. Toucher Partager. Sur iOS 27, il est dans le menu à gauche de l'adresse ; sur iOS 26, derrière les trois points à droite.
3. Faire défiler la liste, choisir « Sur l'écran d'accueil », puis Ajouter.

Le jeu s'ouvre en plein écran et marche sans connexion. Il fonctionne aussi sur iPad, Android et ordinateur.

Une icône posée avec une ancienne version garde son ancien dessin : l'iPhone le copie au moment de l'installation. La supprimer, puis refaire les trois étapes.

## Ce que contient la version 6

- Huit civilisations sur la frise de l'accueil, chacune à ses dates. **Une seule est jouable : l'Égypte antique.** Les sept autres sont en argile et annoncées « pas encore jouables ».
- Un territoire d'environ 1 100 cases, avec son fleuve, sa plaine, son village et son plateau de pierre. Les saisons y passent : crue, pousse, moisson.
- Treize choses à bâtir ou à planter, plus les canaux, qui se creusent au doigt.
- Six ressources, des habitants qui travaillent, fuient l'eau, fêtent et répondent quand on les touche.
- Cinq missions, sept épreuves au doigt, seize découvertes.
- Français et anglais. La cité est gardée sur l'appareil.

Les versions précédentes restent consultables dans les branches [`version-1`](../../tree/version-1) à [`version-5`](../../tree/version-5).

## Documents

- [Le jeu](docs/JEU.md) : règles, missions, épreuves, direction artistique
- [Architecture](docs/ARCHITECTURE.md) : code, dépendances, ajouter un bâtiment, une mission, une civilisation
- [Essais](docs/ESSAIS.md) : ce qui est vérifié, ce qui ne l'est pas
- [Sources](docs/SOURCES.md) : ce qui est vrai, ce qui est discuté, ce qui est inventé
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
