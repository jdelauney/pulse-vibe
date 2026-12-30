# First go-live

For a first go-live (§ 2 of `/pulse:deploy`), after the checks of § 1. With a stack pack, its instructions (`pulse-aidd pile contexte deploy-premiere`) apply at each step.

## 3a. The remote repository

A remote repository is already linked (`git remote -v`): announce « Claude Code va vous demander l'accord pour envoyer : c'est ce qui met votre travail sur le dépôt distant, d'où l'hébergeur le publie. », run `git push` and go to 3b. Otherwise, apply "1. Link the project to a remote repository" (`pulse-aidd reference depot-distant.md`); the provider is that of « Hébergement et mise en ligne ». If the user answers « Non, plus tard », explain that a go-live requires a remote repository, and stop.

## 3b. Link the repository to the host (done by the user, guided)

Turn the host's official documentation into simple steps, one at a time:
1. Sign in to the host, with the remote repository's account if the host offers it.
2. Create a new site or project from an existing repository, authorize access to the repository, choose the repository.
3. Check the build and publication settings from « Commandes du projet » (« construire » command, or none) and « Organisation des fichiers » (published folder or entry point). If a host configuration file is needed, propose it from its documentation, show it before writing it, then commit it with the **commit** step: `pulse-aidd etape commit --sans-communes` and `pulse-aidd reference regles-taches.md regles-realisation.md` (two calls, same message).
4. If the app needs environment variables (« Secrets et variables d'environnement », `.env.example`): apply `pulse-aidd reference deploy/variables.md` **before** the first deployment, otherwise the build or the app fails.
5. Start the first deployment, wait for it to finish, then rename the site if the user wishes.
6. Paste the site address into the conversation.

Next: write the repository's and the site's addresses in the « Adresses » section of `CLAUDE.md` and in the « Site en ligne » line of « Hébergement et mise en ligne » (`docs/technical.md`). Then **prove** that the site responds: `pulse-aidd sonder <adresse du site> --texte "<un texte visible de la page, ex. le nom du projet>"`. On failure, explain the cause it gives, fix it with the user (build settings, missing variable), then rerun the probe.

Next, **SEO guardrail**: `pulse-aidd seo <adresse du site> --essentiel` (add `--previsualisation` for a preview address). If it shows ❌ (Critique finding: `noindex` on a public page, `Disallow: /`, canonical address pointing to localhost or another domain, redirect loop, private page served to a stranger), the go-live has not succeeded: explain the finding and its consequence, fix, put online again, rerun it.

When the site responds and the guardrail passes: offer a **first speed measurement** (AskUserQuestion): « Mesurer la vitesse de la page d'accueil maintenant (2 minutes, point de départ) (Recommandé) » / « Plus tard ». If the user accepts: run `pulse-aidd perf cle` (key missing: add `--source local` to the measurement), then `pulse-aidd perf mesurer <adresse du site> --passages 3 --json docs/performance/mesures/<AAAA-MM-JJ>.json`; give the home page line (traffic light and median); write `docs/performance.md` (template `pulse-aidd modele perf/performance.md`: « Pages suivies » = the home page, « Dernière mesure », one line of « Historique »); priorities will come with `/pulse:perf`.

**The repository's presentation page**: run `pulse-aidd reference readme-projet.md` and apply "First go-live" of its § 5 to `README.md` (link to the application, « Mise en ligne »), then offer an image: `pulse-aidd reference readme-images.md`. This change goes with the commit of 3c.

## 3c. See automatic deployment in action

Propose a small visible change (for example the title text), then apply the **commit** step with the `push` argument (3b, point 3), and follow progress in the host's list of deployments. Once deployed, have the user refresh the site: the new version is online with no other action.
