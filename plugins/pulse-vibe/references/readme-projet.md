# Le README de l'application

`README.md` est la page d'accueil du dépôt : une personne qui découvre l'application y comprend en une minute ce qu'elle fait, à quoi elle ressemble et comment l'installer. Il parle **de l'application, à quelqu'un qui n'a jamais entendu parler de Pulse**. La méthode, ses commandes et ses documents (`docs/`, `aidd_docs/`, user stories, plans) restent dans `CLAUDE.md`.

## 1. Le modèle

Les sections, dans cet ordre ; chacune apparaît **quand elle a un contenu vrai**, sinon elle est absente :

````markdown
# <Nom de l'application>

<badges : § 3>

<Ce que fait l'application, pour qui : une phrase de 120 caractères au plus, la même que la description du dépôt et du manifeste.>

**[Voir l'application en ligne](<adresse>)**

![<ce que montre l'écran, en une phrase>](docs/images/accueil-1280.png)

<Un court paragraphe : le problème que l'application règle, et ce qu'elle change pour la personne qui l'utilise.>

## Fonctionnalités

- **<Ce qu'on peut faire>** : <ce que la personne obtient, en une phrase>.

## Technologies

- **<Technologie> <version majeure>** : <son rôle dans l'application>.

## Installation

### Prérequis

- <Outil et version minimale, avec le lien de sa page officielle>

### Étapes

1. Récupérer le code :

   ```bash
   git clone <adresse du dépôt>
   cd <dossier>
   ```

2. <Installer les dépendances, préparer le fichier d'environnement, préparer la base : une commande par bloc>

| Variable | Rôle | Où la trouver |
|---|---|---|
| `<NOM>` | <à quoi elle sert> | <service et page> |

## Utilisation

<La commande qui lance l'application, l'adresse à ouvrir, puis le premier geste à faire.>

| Commande | Effet |
|---|---|
| `<commande>` | <ce qu'elle fait> |

## Mise en ligne

<Où l'application est hébergée et comment une nouvelle version y arrive, en deux phrases.>

## Licence

<Nom de la licence>, voir [LICENSE](LICENSE).
````

## 2. Ce qui s'écrit, et d'où cela vient

- **Description et paragraphe** : le brief et le PRD, reformulés pour un visiteur.
- **Fonctionnalités** : les user stories dont toutes les tâches sont terminées, dites par ce que la personne peut faire, regroupées quand elles se suivent, sans identifiant (`US-003`) ni nom de groupe. Une fonction prévue attend d'exister.
- **Technologies, Installation, Utilisation** : les fichiers du projet (manifeste, « Pile retenue » et « Commandes du projet » de `docs/technical.md`, `.env.example`). Chaque commande citée existe dans le projet. Le README se suffit à lui-même : les étapes y figurent en entier, de l'ordinateur neuf à l'application ouverte.
- **Variables** : leur nom et leur rôle, jamais une valeur secrète.
- **Licence** : seulement si un fichier de licence existe. Le choix appartient à la personne : dépôt public sans licence, le dire en une ligne (« Sans licence, personne n'a le droit de réutiliser ce code »).
- Aucun bandeau ni mention « en construction » : le README dit ce qui existe. Retirer celui d'un README existant à sa prochaine mise à jour.
- Liens et images du dépôt : chemins relatifs. Au-delà de 100 lignes sous le titre : ajouter un sommaire après la présentation.

## 3. Les badges

De 2 à 5, sur une seule ligne sous le titre, chacun avec son texte de remplacement et **vrai aujourd'hui** :

- **Contrôles automatiques**, dès que la CI tourne : GitHub `[![Contrôles](https://github.com/<compte>/<dépôt>/actions/workflows/<fichier.yml>/badge.svg)](https://github.com/<compte>/<dépôt>/actions/workflows/<fichier.yml>)` ; autre fournisseur : sa documentation officielle.
- **Technologies principales**, 3 au plus, version majeure lue dans le manifeste : `![<Nom> <version>](https://img.shields.io/badge/<Nom>-<version>-<couleur>?logo=<logo>)` (dans le nom, un espace s'écrit `%20`, un tiret `--`).
- **Licence**, si le fichier existe : `[![Licence <nom>](https://img.shields.io/badge/licence-<nom>-blue)](LICENSE)`.

Dépôt privé : ces formes conviennent (le badge de la CI s'affiche pour les personnes qui ont accès au dépôt) ; les badges de shields.io qui interrogent le dépôt attendent qu'il soit public.

## 4. Les images (facultatives)

Une capture ou une courte vidéo s'ajoute avec l'accord de la personne, proposée en fin de réalisation et à la première mise en ligne. Si un écran montré a changé : le signaler, pour refaire ou retirer son image.

## 5. Quand le mettre à jour

| Moment | Ce qui s'ajoute |
|---|---|
| Préparation du projet | le nom et la description (modèle `README-projet.md`) |
| Choix techniques, une fois le code de départ en place | description relue d'après le PRD, technologies et leurs badges, installation, utilisation |
| Dépôt distant relié | l'adresse de `git clone` |
| CI installée | son badge |
| Dernière tâche d'une user story terminée | ses fonctionnalités ; les prérequis, variables et commandes qu'elle a ajoutés |
| Première mise en ligne | le lien vers l'application, « Mise en ligne », la proposition d'image |

À chaque moment : relire tout le README, compléter **aussi** ce qu'un moment précédent aurait laissé absent, retirer ce qui est devenu faux, garder ce que la personne a écrit elle-même. Le changement rejoint le commit en cours et s'annonce en une ligne.

**`README.md` absent** : le créer selon le modèle, en le disant en une ligne.

**README déjà présent, écrit par la personne** (projet repris) : garder son plan, son ton et sa langue ; montrer les ajouts proposés et attendre son accord.

**README d'une ancienne version de Pulse** (tableau « Documents du projet », ligne « Projet construit avec la méthode Pulse ») : le réécrire selon le modèle, d'après l'état réel du projet, en gardant ce que la personne y a ajouté sur son application ; le montrer avant de l'écrire.
