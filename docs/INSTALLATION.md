# Installation, publication et compilation

## Sur un iPhone ou un iPad

1. Ouvrir <https://mobennaceur.github.io/MindTravel/> dans **Safari**.
2. Toucher les trois points près de l'adresse, puis **Partager**. Sur un iOS plus ancien, toucher directement le bouton Partager.
3. Faire défiler la liste et choisir **Sur l'écran d'accueil**, puis **Ajouter**.
4. Ouvrir le jeu depuis son icône.

iOS 16.4 ou plus récent est nécessaire. La première ouverture demande une connexion et charge 3 Mo. Ensuite, le jeu s'ouvre en avion comme dans le métro.

**La partie est enregistrée sur l'appareil.** La version installée et la page dans Safari ont chacune leur sauvegarde : mieux vaut installer avant de commencer. Supprimer l'icône efface la partie. Pour la garder ou la déplacer : Carnet, Réglages, « Copier ma sauvegarde dans un fichier », puis « Reprendre une sauvegarde » sur l'autre appareil.

**Mise à jour.** Le jeu cherche une nouvelle version à chaque ouverture avec une connexion, et la propose à l'écran titre.

## Sur Android ou un ordinateur

Ouvrir la même adresse dans Chrome ou Edge. Un bouton « Installer le jeu » apparaît sur l'écran titre quand le navigateur le permet. Au clavier : ZQSD ou les flèches pour marcher, E pour agir, L pour la Lentille, C pour le carnet, Échap pour revenir.

## Publier le site

Une seule fois, dans le dépôt : **Settings, Pages, Build and deployment, Source : GitHub Actions**.

Ensuite, chaque envoi sur la branche `main` lance le travail « Site », qui vérifie la mise en forme, les types, les textes et les règles du jeu, construit la page et la publie. Une erreur arrête la publication, et la version en ligne reste en place.

## Compiler l'application iOS

Il faut un Mac avec Xcode 26 et Node 22.18 ou plus récent.

```
npm ci
npm run ios
npx cap open ios
```

Dans Xcode, choisir son équipe sous *Signing & Capabilities*, brancher l'iPhone et lancer. Avec un identifiant Apple gratuit, l'application s'ouvre pendant 7 jours, puis doit être réinstallée.

Sans Mac : le travail « iPhone » compile l'application à chaque envoi. Il l'essaie sur un iPhone simulé et dépose un fichier `MindTravel-non-signe.ipa`, à signer avec son propre compte.

## Envoyer à TestFlight

Il faut un compte Apple Developer (abonnement annuel payant), une application créée dans App Store Connect sous l'identifiant `fr.mindtravel.app`, et quatre secrets dans le dépôt, sous *Settings, Secrets and variables, Actions* :

| Secret | Où le trouver |
|---|---|
| `APPLE_TEAM_ID` | Compte développeur, Membership details |
| `ASC_KEY_ID` | App Store Connect, Utilisateurs et accès, Intégrations |
| `ASC_ISSUER_ID` | Même page, en haut de la liste |
| `ASC_KEY_P8` | Contenu du fichier `.p8`, téléchargeable une seule fois |

Puis : *Actions, iPhone, Run workflow*, case « Envoyer à TestFlight ». Ce chemin est écrit et n'a pas pu être essayé, faute de compte.

## Travailler en local

```
npm ci
npm run build && npm run serve        http://localhost:4173
npm run typecheck && npm test         vérifications rapides
pip install playwright && python3 -m playwright install chromium
npm run e2e                           parcours complets, environ 6 minutes
```

## Dépannage

**« Le jeu n'a pas pu démarrer ».** La raison exacte s'affiche en petit sous le message. La cause la plus fréquente est l'absence de 3D : appareil trop ancien, ou mode Isolement activé dans Réglages, Confidentialité et sécurité.

**Aucun son.** Vérifier le bouton silence de l'iPhone, puis Carnet, Réglages. Après un appel, toucher l'écran relance le son.

**L'image saccade ou l'appareil chauffe.** Carnet, Réglages, Qualité d'image : Légère.

**L'image disparaît au retour d'une autre application.** Le téléphone a repris la mémoire graphique. Le jeu attend quatre secondes, puis se relance seul à la dernière étape.

**L'icône ouvre une ancienne version.** L'ouvrir une fois avec une connexion, attendre le message « Une nouvelle version est prête » et toucher « Mettre à jour ».
