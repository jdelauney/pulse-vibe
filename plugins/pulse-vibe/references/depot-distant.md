# The remote repository

Explain in two sentences, the first time: « Le dépôt distant est une copie de votre projet en ligne (GitHub, GitLab…) : une sauvegarde, et le point de départ de la mise en ligne. Chaque envoi (push) y recopie vos nouvelles versions. »

## 1. Link the project to a remote repository

**When**: `/pulse:init`, once the stack is chosen, if `git remote -v` is empty and the « Adresses » section of `CLAUDE.md` does not say « Dépôt distant : aucun pour l'instant »; `/pulse:deploy`, if the remote repository is still missing.

Ask (AskUserQuestion) « Relier le projet à un dépôt distant ? »:
- « Oui, en créer un nouveau (Recommandé) » → § 1a;
- « Oui, j'en ai déjà un » → § 1b;
- « Non, plus tard » → write « Dépôt distant : aucun pour l'instant » in « Adresses » of `CLAUDE.md` (`/pulse:init` then treats the question as settled; `/pulse:deploy` will ask it again), and stop.

**Provider**: the one in « Hébergement et mise en ligne » of `docs/technical.md` if already chosen; otherwise ask (« GitHub (Recommandé) » / « GitLab » / « Autre »), in one sentence: « C'est là que sera rangée la copie en ligne ; GitHub est le plus répandu et la plupart des hébergeurs s'y relient en un clic. »

### 1a. Create one

Always **private**, named after the project (lowercase, hyphens), and **empty**: the project already has its README and its ignore file.

- **Command-line tool installed and signed in** (`gh auth status` for GitHub, `glab auth status` for GitLab): offer the command that creates a private repository linked to this folder under the name `origin`, with the first send, following the tool's official documentation (GitHub: `gh repo create <nom> --private --source . --remote origin --push`; GitLab: `glab repo create <nom> --private`, then § 1b, step 2, if the tool did not link the folder). Always spell out the `--private` option: a public repository exposes its history forever. Show the command, explain each part, then run it: Claude Code asks for the user's approval.
- **Otherwise**: guide step by step on the provider's site (new repository, name, **private** visibility, repository left empty), have the user paste the repository address, then § 1b, step 2.

### 1b. Link an existing repository

1. Have the user paste the repository address (HTTPS or SSH).
2. Announce: « Claude Code va vous demander deux fois votre accord : d'abord pour relier ce projet au dépôt en ligne (un réglage de Git, fait une seule fois), puis pour y envoyer votre travail. » Then `git remote add origin <adresse>`, then `git push -u origin <branche courante>`. A provider sign-in window may open at the first send: the user accepts it.
3. **Send refused because the repository already contains files** (a README created on the site, for example): explain, then, with the user's approval: `git pull origin <branche> --allow-unrelated-histories`, settle each conflict with the user (keep both contents when in doubt), commit, and send again. Never force a push.

### 1c. Record

Write the address in « Adresses » of `CLAUDE.md` (« Dépôt distant : <adresse> ») and in the `git clone` command of `README.md`, if it is there; commit this change (`chore: dépôt distant relié`) and send it. If `docs/technical.md` exists and its « Dépôt distant » is empty, fill it in. If the stack is already chosen and the project still has no CI, mention `/pulse:cicd` (optional): automatic checks at each send and on each merge request.
