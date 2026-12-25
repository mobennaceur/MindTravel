# Essais

## Ce qui est vérifié à chaque envoi

| Travail | Ce qu'il fait |
|---|---|
| Site | mise en forme, types, 14 vérifications sans navigateur (textes, mémoire, temps, finesse selon le téléphone, formes, accord entre le code gravé et la solution), construction, publication |
| Essais | joue le jeu dans Chromium et dans WebKit, le moteur de Safari |
| iPhone | compile l'application, la lance sur un iPhone simulé et joue le chapitre entier |
| Safari | sur la branche `essai`, avant de publier : ouvre le jeu dans Safari sur un iPhone simulé, y joue le chapitre avec de vrais touchers, et vérifie qu'une version 3 installée se remplace : son icône ouvre le jeu neuf, jusqu'au bas de l'écran, puis sans réseau |
| Installation | ouvre la page publiée dans Safari sur un iPhone simulé, l'ajoute à l'écran d'accueil, joue depuis l'icône, puis sans réseau |

## Ce que jouent les essais (`test/e2e/parcours.py`)

| Essai | Contenu |
|---|---|
| portrait, paysage, petit, tablette | le chapitre entier, du premier au dernier geste, sur quatre tailles d'écran |
| aide | sans rien toucher, la main lumineuse apparaît ; toucher la chouette la fait venir tout de suite |
| retenu | le verrou de droite reste bloqué tant que le crochet n'est pas levé |
| roues | à vide, la manivelle ne lève rien ; une mauvaise roue n'entraîne pas les autres et se retire ; les deux bonnes lèvent le volet |
| piece | la pièce ne se prend pas à travers la feuille ; la feuille se pousse dans tous les sens sans quitter la table ; trois pièces de suite ne remplissent pas le bassin, le doigt sur le plateau, si |
| lumiere | les signes cachés ne s'allument que là où l'on envoie la lumière du miroir |
| tire | le temple tient où on le lâche et reprend de là |
| ordre | le robinet et la chaîne, dans l'ordre inverse de l'aide |
| reprise | quitter et rouvrir ramène à la même étape |
| hasard | des doigts au hasard ne cassent rien, chaque étape peut encore se finir |
| reglages, fin | langue, son, recommencer, rejouer, « Vrai ou inventé ? » |
| perte | la 3D retirée par le navigateur, en jeu puis au lancement : le jeu repart seul à la même étape, et le dit s'il n'y arrive pas |
| horsligne | relance sans réseau ; une version 3 installée est remplacée d'elle-même |
| nouvelle | une version de plus arrive pendant la partie : elle ne coupe rien, un bouton la propose, et quitter le jeu un instant suffit à l'installer |
| passage (`test/e2e/passage.py`) | l'ancien jeu est ouvert quand le nouveau arrive. Seul à l'écran, il est remplacé en quelques secondes ; lent à s'ouvrir, il l'est aussi, sans jamais afficher de panne ; dans deux onglets, il continue de vivre et son bouton amène le nouveau. Une page que le joueur quitte sans rien demander est à jour quand il y revient. Dans les quatre cas, le nouveau jeu se rouvre ensuite sans réseau |

Le joueur automatique recopie les gestes que montre l'aide : si l'aide se trompe, l'essai échoue.

```
npm run build && npm run e2e
python3 test/e2e/parcours.py portrait aide      quelques essais seulement
MT_BROWSER=webkit npm run e2e                   avec le moteur de Safari
```

## Ce qui n'est pas vérifié

- **La fluidité sur un vrai iPhone.** Les iPhone simulés donnent un ordre de grandeur. Les chiffres à relever sont en bas des réglages.
- **Le son à l'oreille.** Les sons sont contrôlés en niveau et en durée, personne ne les a écoutés avant publication.
- **Le plaisir de jouer, et la difficulté des énigmes** : seul un joueur peut le dire.
- L'envoi à TestFlight, faute de compte Apple Developer.
