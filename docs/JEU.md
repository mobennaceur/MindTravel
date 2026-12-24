# Le jeu

## Le principe

Le joueur touche, quelque chose de drôle arrive, il recommence, il comprend. L'explication vient après, en une phrase.

Ces règles s'appliquent à tout ajout :

1. **Une idée par niveau**, celle que l'on veut faire découvrir. La mécanique et la découverte sont la même chose : on ne raconte pas le levier, on tire dessus.
2. **Compris sans lire.** Une main montre le geste après une seconde et demie d'hésitation, puis à chaque fois que le joueur s'arrête. Le bouton « main » la rappelle. Elle montre toujours ce qui manque à cet instant, jamais un geste déjà fait : quelqu'un qui la copie sans rien comprendre finit le jeu.
3. **Une consigne à la fois, cinq mots au plus.** `npm run content` refuse une consigne plus longue.
4. **Rater est le meilleur gag du niveau.** Grelot s'envole, le crocodile vide le canal et rote, la tour s'écroule. Le tableau continue, sans écran d'échec ni étoile perdue.
5. **Tout ce qui se touche répond** : par le son, par la forme, par une mimique.
6. **Rien n'est présenté comme vrai sans source.** Une fantaisie est marquée « Inventé pour jouer ».

## Direction artistique

Un petit théâtre de jouets en bois peint. L'idée vient des maquettes que des Égyptiens emportaient dans leur tombe ; le jeu le révèle à la fin. Chaque civilisation à venir aurait les jouets de son pays.

- **Matière** : bois tourné, planches découpées, tranche claire, léger vernis. Les nuages et les blocs pendent à des ficelles, les vagues sont des planches qui coulissent, les consignes des pancartes suspendues.
- **Palette** : turquoise, lapis, corail, soleil, malachite, plâtre. Le noir n'existe pas, il est prune. Les couleurs sont dans `src/toy/paint.ts` et `src/ui/styles.css`.
- **Troupe** : Grelot le culbuto, qui se relève toujours ; un hippopotame de faïence bleue ; une oie sans gêne ; un babouin gardien ; des pierres qui dorment et qui ricanent.
- **Mouvement** : tout s'écrase et s'étire, tout tient sur des ressorts. Les scènes changent par un volet rond de dessin animé.
- **Son** : bruits de bois, de grelot et de bouche, un air par lieu qui s'étoffe à mesure que l'on réussit. Tout est produit par le code.
- **Lettres** : Grandstander pour l'interface, Bagel Fat One découpée dans le bois pour le titre.

## Les niveaux

| Niveau | Le geste | L'erreur amusante | La découverte |
|---|---|---|---|
| Le bloc impossible | glisser la pierre, tirer Grelot vers le bas | trop loin, la planche plie et catapulte Grelot | près de la charge on est fort, loin on envoie haut |
| Les hiéroglyphes mystérieux | tourner un jouet jusqu'à ce que son ombre remplisse le mur | les signes s'enfuient et crient leur son | un dessin peut noter un son |
| Le Nil et ses secrets | creuser du doigt | le sable et le crocodile boivent l'eau | la terre noire garde l'eau, le sable la perd |
| Le marché antique | donner à chacun ce qui lui manque, d'après ses mimes | grimace, objet rendu | échanger sans monnaie |
| Le défi des bâtisseurs | empiler, couvrir, assembler | la tour tombe, la pointe glisse en toboggan | large en bas, chaque rang dépasse un peu le précédent |

Chaque niveau a trois tableaux : comprendre, compliquer, conclure. Un joueur qui sait finit le tout en moins de quatre minutes ; une première partie demande bien plus. La partie est enregistrée à chaque tableau.

## Progression

La boîte s'ouvre pièce par pièce, de bas en haut. Une natte claire qui remue : à toi de jouer. Une pièce ouverte : la découverte, le bac à sable et le niveau restent disponibles. Tout fini : la pointe dorée tombe du ciel. Ni points, ni monnaie, ni énergie, ni publicité.
