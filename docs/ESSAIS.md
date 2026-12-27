# Essais

## Ce qui est vérifié à chaque envoi

| Travail | Ce qu'il fait |
|---|---|
| Site | mise en forme, types, 16 vérifications sans navigateur (règles, niveaux accessibles, page aussi haute que l'écran une fois installée, étapes d'installation selon l'iOS, textes dans les deux langues, prix, mémoire, doigt), construction, publication |
| Essais | joue la vraie application dans Chromium et dans WebKit, le moteur de Safari |
| iPhone | compile l'application, la lance sur un iPhone simulé et joue |
| Safari | sur la branche `essai`, avant de publier, sur des iPhone simulés sous iOS 26 et iOS 27 : joue un niveau dans Safari, ajoute le jeu à l'écran d'accueil par les vrais menus, y joue, touche douze boutons de suite, change la langue, ferme et rouvre. Le jeu tient un journal (`?journal`) de ce que chaque doigt lui a envoyé. Avec `[public]` dans le message : la page déjà publiée, posée et jouée sur un téléphone en français |
| Installation, à la demande | ouvre la page publiée dans Safari sur un iPhone simulé, l'ajoute à l'écran d'accueil, joue depuis l'icône, puis sans réseau |

## Ce que jouent les essais (`test/e2e/parcours.py`)

| Essai | Contenu |
|---|---|
| premiere | première ouverture : rien ne part avant « Touche pour jouer », qui donne aussi le son ; le pouce dirige, la main montre le vrai bouton du grand coup, le niveau s'apprend et se gagne avec de vrais touchers |
| sept | les sept niveaux d'affilée par les vrais écrans, défaites et nouveaux essais compris ; chaque victoire ouvre le suivant, Himil et Modeste se débloquent. Le bouton du grand coup s'allume exactement quand il est prêt ; un géant qui bondit retombe toujours dans l'arène |
| defaite | perdre, recommencer, partir, mettre en pause ; les tesselles ramassées restent |
| heros | comparer, améliorer, choisir ; un héros encore figé ne se choisit pas, un achat trop cher se refuse en le disant |
| reglages | son, musique, langue, installation, crédits, effacement |
| retour | fermer et rouvrir ; la 3D retirée en pleine partie, le jeu se relance et reprend le niveau |
| horsligne | relance et partie sans réseau |
| ecrans | sept tailles, de 320 × 568 à 1280 × 800, en français et en anglais : rien ne déborde, rien ne se couvre, les douze dons tiennent dans leur carte |
| textes | tous les textes, un par un, dans les deux langues et sur cinq tailles d'écran : les trois héros, les sept niveaux, chaque victoire, chaque défaite, les réglages. Aucun ne sort de son cadre |
| boutons | chaque bouton du programme mène quelque part |
| hasard | des doigts au hasard sur tous les écrans pendant plusieurs minutes de jeu : rien ne casse, rien ne se bloque |
| sourd | le son tombe en panne de cinq façons : le pouce et les boutons répondent toujours |
| mains | les boutons répondent sans le clic du navigateur, avec l'autre pouce déjà posé, et quand le téléphone reprend le doigt en route ; un doigt parti sans le dire ne bloque pas le suivant |
| passage (`test/e2e/passage.py`) | l'ancien jeu est ouvert quand le nouveau arrive : seul à l'écran, lent à s'ouvrir, dans deux onglets, ou quitté puis rouvert. Dans les quatre cas, le nouveau jeu prend la suite et se rouvre sans réseau |

Un joueur mécanique (`test/robot.js`) termine les niveaux. Il voit ce que voit un joueur, avec un temps de réaction, et peut être réglé de maladroit à adroit. Il sert aussi à mesurer la difficulté.

```
npm run build && npm run e2e
python3 test/e2e/parcours.py premiere sept      quelques essais seulement
MT_BROWSER=webkit npm run e2e                   avec le moteur de Safari
```

## Difficulté mesurée

336 parties jouées par la machine, au rang attendu à chaque niveau : le niveau 1 est toujours gagné, les niveaux 2 à 5 presque toujours, le niveau 6 entre trois et six fois sur huit avec Zaya, les géants six à huit fois sur huit. Un joueur humain peut s'en écarter.

## Ce qui n'est pas vérifié

- **La fluidité sur un vrai iPhone.** Les iPhone simulés n'ont pas la même puce. Les chiffres à relever sont en bas des réglages.
- **Le son à l'oreille.** Les sons sont contrôlés en niveau, en durée et en justesse ; personne ne les a écoutés avant publication.
- **Le plaisir de jouer** : seul un joueur peut le dire.
- L'envoi à TestFlight, faute de compte Apple Developer.
