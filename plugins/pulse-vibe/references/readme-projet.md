# The application's README

`README.md` is the repository's home page: it speaks **about the application, to someone who has never heard of Pulse**, who understands in one minute what it does, what it looks like and how to install it. The method, its commands and its documents (`docs/`, `aidd_docs/`, user stories, plans) stay in `CLAUDE.md`.

## 1. The template

The sections, in this order; each appears **when it has true content**, otherwise it is absent:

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

## 2. What to write, and where it comes from

- **Description and paragraph**: the brief and the PRD, reworded for a visitor.
- **« Fonctionnalités »**: the user stories whose tasks are all done, told by what the app's user can do, grouped when they follow on, without identifier (`US-003`) or group name. A planned feature waits until it exists.
- **« Technologies », « Installation », « Utilisation »**: the project's files (manifest, « Pile retenue » and « Commandes du projet » of `docs/technical.md`, `.env.example`). Every command cited exists in the project. The steps appear in full, from a new computer to the open application.
- **Variables**: their name and role, never a secret value.
- **« Licence »**: only if a license file exists. The choice belongs to the user: for a public repository without a license, say so in one line (« Sans licence, personne n'a le droit de réutiliser ce code »).
- No banner or "under construction" mention; remove one from an existing README at its next update.
- Links and images of the repository: relative paths. Beyond 100 lines under the title: add a table of contents after the presentation.

## 3. Badges

2 to 5, on a single line under the title, each with its alt text and **true today**:

- **Automatic checks**, once the CI runs: GitHub `[![Contrôles](https://github.com/<compte>/<dépôt>/actions/workflows/<fichier.yml>/badge.svg)](https://github.com/<compte>/<dépôt>/actions/workflows/<fichier.yml>)`; other provider: its official documentation.
- **Main technologies**, 3 at most, major version read from the manifest: `![<Nom> <version>](https://img.shields.io/badge/<Nom>-<version>-<couleur>?logo=<logo>)` (in the name, write a space as `%20`, a hyphen as `--`).
- **License**, if the file exists: `[![Licence <nom>](https://img.shields.io/badge/licence-<nom>-blue)](LICENSE)`.

Private repository: shields.io badges that query the repository wait until it is public; the forms above work.

## 4. Images (optional)

A capture or a short video is added with the user's approval, offered at the end of an implementation and at the first go-live. If a screen shown has changed: report it, to redo or remove its image.

## 5. When to update it

| Moment | What is added |
|---|---|
| Project preparation | the name and description (template `README-projet.md`) |
| Technical choices, once the starter code is in place | description reviewed against the PRD, technologies and their badges, installation, usage |
| Remote repository linked | the `git clone` address |
| CI installed | its badge |
| Last task of a user story done | its features; the prerequisites, variables and commands it added |
| First go-live | the link to the application, « Mise en ligne », the image offer |

At each moment: reread the whole README, **also** complete what an earlier moment left missing, remove what has become false, keep what the user wrote themselves. The change joins the current commit and is announced in one line.

**`README.md` absent**: create it from the template, saying so in one line.

**README already present, written by the user** (project taken over): keep its outline, tone and language; show the proposed additions and wait for their approval.

**README from an older Pulse version** (« Documents du projet » table, « Projet construit avec la méthode Pulse » line): rewrite it from the template, based on the project's real state, keeping what the user added about their application; show it before writing it.
