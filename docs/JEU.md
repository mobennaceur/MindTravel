# Le jeu

## La vision

Voyager dans l'histoire de l'humanité, découvrir ses plus grandes réalisations et apprendre en jouant. Le public : adolescents, étudiants, adultes, curieux d'histoire. Le joueur n'est jamais en classe.

Règles pour tout ajout :

1. **La découverte est l'expérience.** On ne raconte pas la poussée d'un arc : on oublie un contrefort et le pilier s'écarte.
2. **Compris sans lire.** À la première manche, un cercle de lumière refait le geste utile et porte l'objet à sa place. Ensuite, chercher fait partie du plaisir : la solution ne se montre que si on la demande, et le bouton d'aide se signale après onze secondes d'hésitation.
3. **Une consigne à la fois, six mots au plus.** `npm run content` refuse une consigne plus longue.
4. **Aucune façon de jouer répétée** d'une expérience à l'autre.
5. **Se tromper se voit et ne coûte rien.** L'arc tombe, l'eau déborde, la nuit arrive ; la manche reprend.
6. **Rien n'est présenté comme vrai sans source.** La part inventée est dite dans chaque fiche.

## Les neuf expériences

| Découverte | Ce que fait le joueur | Ce qu'il comprend |
|---|---|---|
| Le colosse sur le sable | doser l'eau devant un traîneau en marche, avant la nuit | un sable juste humide porte, trop mouillé il colle |
| Les noms des rois | rendre un son à chaque signe, d'un nom connu à un nom inconnu | comment Champollion a vérifié ses hypothèses |
| Le partage de la crue | creuser des canaux où l'eau coule vraiment | l'eau suit la pente, le sable la perd |
| La taille de la Terre | tourner la Terre jusqu'à midi, la courber, reporter un angle, chercher la longueur du stade | une ombre et une distance suffisent ; ce qu'on ignore encore change le résultat |
| La caverne | tourner un objet qui cache plusieurs ombres | une image ne dit pas tout de la chose |
| Le ciel dans une boîte | choisir des roues dentées et tourner la manivelle | le nombre de dents fixe la vitesse |
| La pente juste | régler la hauteur des piliers d'un aqueduc | une pente douce et continue, sans pompe |
| L'arc sans mortier | poser les pierres, retirer le bois, regarder passer la charrette | les pierres se serrent, les piliers résistent |
| L'eau à portée de cruche | placer peu de fontaines pour toute une ville | un service se pense à la distance d'une marche |

S'y ajoute **Le fil du temps**, au musée : remettre ses propres découvertes dans l'ordre. C'est le rappel des connaissances, sans question ni note.

## Direction artistique

**La lumière voyage.** Chaque monde a son heure et sa matière ; le jeu passe de l'un à l'autre comme on traverse une journée.

- **La Terre d'abord.** Le jeu s'ouvre sur le globe, pas sur une civilisation : il tourne sous le doigt et s'arrête sur les mondes ouverts. Les autres sont de petites lumières, dites « En préparation ».
- **La traversée.** D'un monde au suivant, une lumière suit la route et les siècles défilent.
- **Le carton.** Comme au cinéma, chaque expérience s'ouvre sur son lieu et son époque, deux secondes, avant la consigne. Un doigt posé le fait disparaître.
- **Égypte**, l'aube : ocre, rose, turquoise du fleuve.
- **Grèce**, la nuit bleue : Égée, marbre, or des lampes.
- **Rome**, le soir : terre cuite, travertin, pins noirs.
- **Interface** : encre `#0f2230`, parchemin `#f4ecdd`, une seule lumière dorée `#e0ab5b`. Les boutons sont discrets, les textes longs vivent dans les fiches.
- **Lettres** : Marcellus, tirée des inscriptions romaines, pour les titres ; Instrument Sans pour le texte.
- **Dessin** : silhouettes simples, dégradés, grain fin. Tout est peint par le code (`src/art`), sans image importée.
- **Mouvement** : le regard avance dans l'image qui s'en va, puis recule à l'arrivée dans un monde. Le paysage répond au doigt : l'eau fait des cercles, le ciel lâche des oiseaux ou une étoile.
- **Son** : une corde pincée lente dont l'échelle change avec le monde, des bruits d'eau, de sable et de pierre. Ces musiques sont des compositions libres.

## Explorer

- **Lieux** : la carte en points, trois mondes ouverts reliés par une route, treize en préparation.
- **Époques, Savoirs, Inventions, Personnes** : les mêmes points, rangés autrement.
- **Fils** : un savoir suivi d'une civilisation à l'autre. « Suivre ce fil » enchaîne ses expériences : l'eau va du Nil à Pompéi.
- **Musée** : les objets gagnés, leur fiche, les liens entre deux découvertes.

Ni points, ni monnaie, ni énergie, ni publicité. Tout est ouvert dès le départ : « Commencer » propose seulement un ordre.

## Ordre conseillé pour la suite

1. **Carthage et Phénicie** : l'alphabet (partir des hiéroglyphes déjà joués), le navire aux pièces marquées, le port circulaire.
2. **Perse** : le qanat, dans la suite des canaux et de l'aqueduc ; les relais de la Voie royale.
3. **Chine** : papier, impression, boussole, avec leurs origines débattues.
4. **Monde arabe et islamique**, puis **Al-Andalus** : algèbre, chambre noire, astrolabe, chirurgie, eau de l'Alhambra.
5. **Empire ottoman**, **Europe**, avec les conquêtes et leurs ravages autour de 1492.
6. Mésopotamie, Inde, Afrique, Amériques, Japon, sciences modernes.
