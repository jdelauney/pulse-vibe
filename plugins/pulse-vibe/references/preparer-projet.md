# Prepare a new project

Used by `/pulse:init` and `/pulse:nouveau`, in an empty or nearly empty folder. It asks for the idea and the level; the other settings come when they are needed (permissions with the technical choices, the remote repository with the go-live).

1. **The idea.** Take the one given in the argument. Otherwise, ask in the conversation (free answer): « Racontez votre idée en une phrase. » It becomes the project's description. Deduce a short **name** from the argument, the idea or the folder name, and announce it without a question: « Je nomme le projet « carnet-reservations ». Dites-le si vous en préférez un autre. »
2. **The level.** Ask the user (AskUserQuestion) their programming **level**: « Jamais programmé » / « Quelques notions » / « Développeur ». Set explanations to « Normales » and say so in one sentence: « Je donne des explications courtes. Dites « l'essentiel » ou « plus de détails » quand vous voulez. »
3. **Git without a name or email**: ask for them (name shown in the history, email, which can be the GitHub account's), then `git config --global user.name "…"` and `git config --global user.email "…"`. Explain: each saved version carries its author's name.
4. **Create**: run `pulse-aidd nouveau "<nom>" --ici --description "<description>" --oui`. The script creates **only the missing files** (complete CLAUDE.md, with a « Stack technique » section that says « Pile non choisie », `.gitignore`, `.env.example`, README, `docs/` and `aidd_docs/` folders, memory connected) and makes the first Git commit. Then write the profile answers in the `<!-- pulse_profil:debut -->` block of `CLAUDE.md` (lines « Niveau » and « Explications »).
5. **Read its output** and translate it simply. If it says the folder belongs to another Git repository: explain the risk (the project's files would end up in that repository) and offer « Créer un historique propre à ce projet (Recommandé) » → `git init -b main`, then `git add -A -- .` and `git commit -m "chore: initialisation du projet avec Pulse"`.
6. **The secrets check**: run `pulse-aidd installer-hook`, then say in one sentence that a secrets check now runs before each commit, even one made outside Claude Code.
7. **Announce** in one sentence: « Votre dossier est prêt. Parlons de votre idée. » Show the folder's detail on request:

```
CLAUDE.md        → les règles du projet, lues par l'IA à chaque session
docs/            → les documents de la méthode (brief, PRD, choix techniques, référentiel des user stories)
aidd_docs/       → la mémoire du projet (choix, glossaire, décisions), relue par l'IA à chaque session,
                   et tasks/ : un dossier par groupe de user stories, avec chaque user story, sa spec et son plan
README.md        → la présentation de votre application, pour qui découvre le dépôt ; elle se complète au fil du travail
.gitignore       → la liste de ce que Git doit ignorer (dont vos secrets)
.env.example     → le modèle des clés secrètes (sans les valeurs)
```
