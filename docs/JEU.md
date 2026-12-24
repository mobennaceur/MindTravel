# Le jeu

## Principe

Une seule machine, posée sur une table, qu'on ouvre pièce après pièce. Chaque étape demande une observation ou une idée, puis un geste. Chaque réussite transforme la machine.

Quatre reproches faits à la version 3 ont dicté les choix :

| Reproche | Réponse |
|---|---|
| Je ne savais pas quoi faire | La caméra se pose au bon endroit. La chouette regarde ce qui compte. Un éclat, puis une main lumineuse montrent le geste si le joueur hésite. |
| Le doigt répondait mal, ça ramait | Image confiée à la puce graphique (WebGL). Chaque pièce suit le doigt sans délai, avec une prise plus large que son dessin. La finesse baisse d'elle-même sous 45 images par seconde. |
| On s'ennuie | Une transformation toutes les 20 à 40 secondes, et des gestes tous différents. |
| Trop de pages et de textes | Aucun menu à l'ouverture, aucune fiche, trois phrases au début. |

## Les étapes et leurs solutions

1. **La lampe.** Tout est noir, sauf une braise. La toucher éclaire l'atelier.
2. **Les verrous.** Deux verrous tiennent la porte aux yeux. Celui de droite est retenu par un crochet, à lever d'abord. La porte tombe comme un pont-levis.
3. **La chouette.** Tirer trois fois le cordon remonte un poids : l'automate s'éveille.
4. **La roue manquante.** La manivelle tourne dans le vide. Trois roues traînent sur la table ; une seule a la bonne taille. Ensuite, la manivelle lève le volet.
5. **La fontaine à pièce.** La pièce incline le fléau et l'eau coule, puis la pièce glisse et l'eau s'arrête. Le bassin fuit, une pièce ne suffit pas : c'est le doigt qui doit peser sur le plateau.
6. **Le cadran.** Le dos de la porte se retourne et montre trois bagues de six signes. Le code n'apparaît que sur le côté droit du coffre, quand le faisceau du phare passe : flamme, vague, porte.
7. **Le temple.** Le couvercle s'ouvre, un temple de marbre sort du coffre.
8. **Le feu.** Porter la flamme de la lampe sur l'autel. Les portes frémissent, sans céder. On frappe à la porte de l'atelier.
9. **La chaîne.** Derrière le temple, l'eau poussée par l'air chaud a rempli un seau qui n'est accroché à rien. Prendre le crochet sur son clou et le passer dans l'anneau du seau : son poids tire les chaînes et les portes s'ouvrent.
10. **Le passage.** Derrière les portes, Bagdad à l'aube. La chouette passe, le joueur la suit.

Les signes flamme, vague, porte annoncent la suite : le feu pousse l'eau, l'eau ouvre la porte.

## Règles de conception

- Un geste réussi change toujours quelque chose de visible.
- Une erreur se voit et s'entend, ne punit pas, et donne un indice : le crochet tressaute, la mauvaise roue cogne puis retombe.
- L'aide ne parle jamais. Toucher la chouette la fait venir tout de suite.
- La partie s'enregistre à chaque étape.
- Pas de mot indispensable pour avancer.

## Direction artistique

Bois sombre, bronze poli dans la lumière d'une lampe, nuit bleue par la fenêtre. Toute l'interface tient en un bouton. Les matières, la machine, la chouette et la ville sont modélisées et calculées pour le jeu.

## La suite

Bagdad, vers 850 : les frères Banū Mūsā partent des livres grecs, dont ceux d'Héron, et publient leurs propres machines. Rien de ce chapitre n'est commencé.
