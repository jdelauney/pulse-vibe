---
description: Mettre la sécurité d'une application Next.js existante au niveau du pack - relever, comparer, corriger avec votre accord, prouver sur une construction de production, puis rendre une fiche
argument-hint: "[relever] (par défaut : tout le parcours ; relever = seulement l'état des lieux, sans rien modifier)"
disable-model-invocation: true
allowed-tools: Bash(pulse-pile-next contexte securiser) Bash(pulse-aidd reference fichiers-projet.md) Bash(pulse-aidd reference cycle.md) Bash(pulse-aidd reference gestes.md) Bash(pulse-aidd reference secrets/fuite.md) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd agent fixer) Bash(pulse-aidd agent implementer) Bash(pulse-aidd defauts*) Bash(pulse-aidd sonder *) Bash(pulse-aidd verifier) Bash(npm run check) Bash(npm run typecheck) Bash(npm test) Bash(npm run build) Bash(npm run test:e2e) Bash(npm ci --dry-run *) Bash(npm audit *) Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git ls-files *) Bash(git grep -n *) Bash(git grep -l *) Read Glob Grep Write(docs/securite-next.md)
---

# /pulse-next:securiser – Mettre la sécurité au niveau du pack

## Objectif

Amener une application Next.js déjà construite avec le pack (même une ancienne version) au niveau de sécurité du pack actuel, sans rien casser : chaque protection posée est prouvée sur une construction de production locale. La personne repart avec une fiche courte, `docs/securite-next.md` : ce qui est protégé, les choix faits, les risques assumés et les vérifications à refaire en ligne.

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-pile-next contexte securiser` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

- Rien ne se modifie avant l'accord de la personne sur la liste de l'étape 3. `relever` s'arrête après l'étape 3.
- Chaque correction a son test, ou sa preuve par `sonder` ; une correction sans preuve reste « à vérifier » dans la fiche.
- Un serveur lancé par la commande s'arrête à la fin, lui seul (étape 5).

## Contexte

Action demandée : `$ARGUMENTS` (vide = tout le parcours)

Le projet déclare le pack (« **Pack de pile Pulse** : next » dans `docs/technical.md`). Sinon : le dire, et proposer `/pulse:security`, qui vaut pour toute technologie. Références du pack, chacune lue en entier au moment de son étape : `pulse-aidd pile reference grille-securite.md` (17 points, preuves, choix assumés), `pulse-aidd pile reference migrations.md` (notes de mise à niveau, chacune avec son signe), `pulse-aidd pile reference fiche-securite.md` (modèle de la fiche).

## Rôle

- La conversation principale relève, compare, présente, prouve et rédige la fiche.
- Les corrections vont à `pulse:fixer` (5 fichiers au plus par demande) ou à `pulse:implementer` (une note de migration plus large), par l'outil Agent avec `model: "sonnet"` ; agent indisponible : `pulse-aidd agent fixer` (ou `implementer`), puis appliquer ses consignes dans cette conversation.

## Processus

1. **Relever** (lecture seule) :
   - la version d'origine : les signes de chaque note de `migrations.md` présents ou absents ;
   - les recettes appliquées : leurs fichiers caractéristiques (`pulse-aidd pile recette <nom>` donne la liste) ;
   - les services externes : sources de la CSP dans `next.config.ts`, `remotePatterns`, scripts, cadres intégrés, fenêtres surgissantes (paiement, connexion par un autre site) ;
   - les routes de service (`app/api/**/route.ts` : cron, webhook, santé) et les contenus partagés par lien ;
   - `npm test` (avec `tests/securite.test.ts` s'il existe), `pulse-aidd defauts`, `npm ci --dry-run --ignore-scripts`, `npm audit --omit=dev --audit-level=high`.
2. **Comparer** à la grille (`grille-securite.md`) : pour chacun des 17 points, « en place » (avec sa preuve), « à corriger » (la note de migration ou le correctif), ou « choix à faire ». `tests/securite.test.ts` absent : sa note de migration est la première correction.
3. **Présenter** à la personne, en mots simples et en une liste courte : ce qui est déjà protégé ; ce qui sera corrigé, dans l'ordre ; les choix qui lui reviennent, chacun avec sa conséquence (HSTS `includeSubDomains` ou `preload`, COEP, recette `csp-stricte`) ; les risques assumés et pourquoi (« Choix assumés » de la grille). Lui demander son accord, correction par correction ou pour la liste entière.
4. **Corriger**, par tâches courtes : une note de migration ou un point de la grille par demande à l'agent, avec les fichiers, le test qui prouve la correction et la commande à lancer. Après chaque groupe : `npm run check`, `npm run typecheck`, `npm test`.
5. **Prouver** sur une construction de production locale :
   - `npm run build`, puis le serveur de production en arrière-plan (`npm run start -- --port <port>`) sur un port libre, choisi à chaque essai ; noter son numéro de processus ;
   - `pulse-aidd sonder http://localhost:<port> --entetes` sur `/`, un fichier de `/_next/static/` (lu dans le code de la page d'accueil), `/favicon.ico`, `/robots.txt` et une adresse inconnue : les huit en-têtes partout, sans `x-powered-by` ;
   - arrêter ce serveur, lui et ses processus enfants (sous Windows : `taskkill /PID <numéro> /T /F` ; ailleurs : `kill` du groupe), puis `npm run test:e2e`, qui lance son propre serveur.
6. **Rendre** la fiche `docs/securite-next.md` d'après `fiche-securite.md`, puis le bloc de fin de commande. Après la mise en ligne, la vérification de la fiche se refait sur l'adresse du site (une seule ligne `strict-transport-security`).

## Exemples

- `/pulse-next:securiser` : tout le parcours, corrections après votre accord.
- `/pulse-next:securiser relever` : l'état des lieux seul, sans rien modifier.

## Références de la commande

!`pulse-pile-next contexte securiser`

Ce contexte contient les règles communes et les consignes de sécurité du pack. Si ce contexte est absent, lancer `pulse-pile-next contexte securiser` et lire sa sortie en entier, fichier enregistré compris.
