# Essais

## Ce qui est vérifié à chaque envoi

| Travail | Ce qu'il fait |
|---|---|
| Site | mise en forme, types, 11 vérifications sans navigateur (textes, mémoire, temps, formes, accord entre le code gravé et la solution), construction, publication |
| Essais | joue le jeu dans Chromium et dans WebKit, le moteur de Safari |
| iPhone | compile l'application, la lance sur un iPhone simulé et joue le chapitre entier |
| Installation | ouvre la page publiée dans Safari sur un iPhone simulé, l'ajoute à l'écran d'accueil, joue depuis l'icône, puis sans réseau |

## Ce que jouent les essais (`test/e2e/parcours.py`)

| Essai | Contenu |
|---|---|
| portrait, paysage, petit, tablette | le chapitre entier, du premier au dernier geste, sur quatre tailles d'écran |
| aide | sans rien toucher, la main lumineuse apparaît ; toucher la chouette la fait venir tout de suite |
| retenu | le verrou de droite reste bloqué tant que le crochet n'est pas levé |
| roues | la petite et la grande roue sont refusées et retournent sur la table |
| piece | trois pièces de suite ne remplissent pas le bassin ; le doigt sur le plateau, si |
| reprise | quitter et rouvrir ramène à la même étape |
| hasard | des doigts au hasard ne cassent rien, chaque étape peut encore se finir |
| reglages, fin | langue, son, recommencer, rejouer, « Vrai ou inventé ? » |
| horsligne | relance sans réseau ; une version 3 installée est remplacée d'elle-même |

Le joueur automatique recopie les gestes que montre l'aide : si l'aide se trompe, l'essai échoue.

```
npm run build && npm run e2e
python3 test/e2e/parcours.py portrait aide      quelques essais seulement
MT_BROWSER=webkit npm run e2e                   avec le moteur de Safari
```

## Ce qui n'est pas vérifié

- **La fluidité sur un vrai iPhone.** Les machines d'essai n'ont pas de carte graphique. Le chiffre à relever est en bas des réglages.
- **Le son à l'oreille.** Les sons sont contrôlés en niveau et en durée, personne ne les a écoutés avant publication.
- **Le plaisir de jouer, et la difficulté des énigmes** : seul un joueur peut le dire.
- L'envoi à TestFlight, faute de compte Apple Developer.
