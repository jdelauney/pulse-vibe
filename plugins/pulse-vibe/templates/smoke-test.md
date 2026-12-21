# Fiche de test – US-{{XXX}} {{Tâche}} – {{Titre de la tâche}}

> À faire par vous, dans l'application, comme un futur utilisateur. Durée : environ {{n}} minutes.
> L'assistant a déjà lancé les contrôles automatiques ({{résultat, ex. « règles du code : 0 erreur · tests automatiques : 12 réussis »}}) : vous n'avez aucune commande à taper.

- **Ce que cette tâche apporte** : {{l'objectif de la tâche, du point de vue de l'utilisateur}}
- **Date** : {{AAAA-MM-JJ}}
- **Documents** : [la spec]({{SPEC-US-XXX-nom.md}}) · [le plan]({{PLAN-SPEC-US-XXX-nom.md}}) · [le rapport de relecture]({{revues/PLAN-SPEC-US-XXX-nom/Tâche-AAAA-MM-JJ.md}})

## Avant de commencer

- **Ouvrir l'application** : {{l'assistant l'a lancée pour vous. Ouvrez votre navigateur (Chrome, Edge, Firefox ou Safari), cliquez dans la barre d'adresse tout en haut, tapez `http://localhost:3000` puis appuyez sur Entrée. La page « … » s'affiche.}}
- **Si l'application n'est pas ouverte** (vous relisez la fiche plus tard) : {{gestes de `gestes.md` § 4 : dans VS Code, menu **Terminal** puis **Nouveau terminal** ; tapez `npm run dev` puis **Entrée** ; attendez l'adresse `http://localhost:3000`. Pour l'arrêter à la fin : cliquez dans le terminal, puis **Ctrl + C**.}}
- **Compte à utiliser** : {{adresse e-mail et mot de passe fictifs, ou « aucun »}}
- **Ce qu'il vous faut** : {{par exemple « une image sur votre ordinateur », ou « rien d'autre »}}

## Les étapes

<!-- Une étape = un petit parcours. Chaque geste est précis : où se trouve le bouton (en haut à droite, sous le titre…), son texte exact, ce qu'il faut taper, mot pour mot. Les critères que l'assistant n'a pas pu prouver lui-même viennent en premier. -->

### Étape 1 – {{ce que vous faites, en quelques mots}}

1. {{Geste précis, ex. « Cliquez sur le bouton bleu **Nouvelle tâche**, en haut à droite de la page. »}}
2. {{Ex. « Dans le champ **Titre**, tapez : `Acheter du pain` »}}
3. {{Ex. « Cliquez sur **Enregistrer**. »}}

**Vous devez voir** : {{ex. « Un message vert « Tâche créée » apparaît quelques secondes en bas de l'écran, et « Acheter du pain » est en haut de la liste. »}}

<!-- Avec une capture gardée par le verifier : ![Écran attendu](../../captures/US-XXX/T1-critere-1-ordinateur.png) et la phrase « Ces images restent sur cet ordinateur, jusqu'à l'envoi de l'US. » ; sinon supprimer ce commentaire. -->

- [ ] C'est bien ce que je vois

### Étape 2 – {{…}}

1. {{…}}

**Vous devez voir** : {{…}}

- [ ] C'est bien ce que je vois

## À réessayer aussi

<!-- `/pulse:implement` et `/pulse:spirc`, avec un pack de pile : la phrase `a-reessayer` de `pulse-aidd impact --changements --phrase --us <US-XXX>`, recopiée ici et dite à la personne avec le lien vers la fiche. Test groupé, tâches déjà enregistrées : ajouter `--depuis <départ>`, le commit qui précède le premier commit des tâches. Sans page nommée : supprimer cette section. -->

{{Ex. « Ce changement touche aussi la page « Planning » (/planning) : réessayez-la. »}}

- [ ] Ces pages marchent comme avant

## Si quelque chose ne va pas

- Notez le numéro de l'étape et ce que vous voyez à la place ; une capture d'écran aide beaucoup.
- Répondez « Non, il y a un problème » à la question de l'assistant, en citant l'étape : il s'occupe de la correction et vous redonne la fiche à refaire.
