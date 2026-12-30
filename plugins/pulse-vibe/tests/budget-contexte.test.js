// Budget du contexte injecté par les commandes Pulse, sans pack de pile (plan 4 « Coût en tokens »).
// Lancer : node --test plugins/pulse-vibe/tests/budget-contexte.test.js (nécessite bash dans le PATH)
// Tableau des mesures : node plugins/pulse-vibe/tests/budget-contexte.test.js --tableau
// Mesures de départ, 4cd0e56 (caractères, sans pack de pile) :
// contexte : init 40312, brainstorm 37867, tech 63176, memory 36171, spirc 70981, nouveau 44205, prd 32831, us 34626, spec 39410, plan 53675, implement 125493, fix 102962, review 42853, commit 42439, pr 36284, annuler 41732, get-help 28284, cicd 42706, deploy 39280, security 43213, secrets 42413, refine 47046, ui 64489, rediger 32299, seo 54520, perf 47116, search-console 46697, learn 39650, explain 27832, test 42428, auto-fix 27102, status 27102, guide 27102.
// etape review --sans-communes 47714, etape commit --sans-communes 52065 (option ignorée avant la tâche 4).
// boucle de 4 tâches : implement 225272, spirc 143378.
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
// Chemin relatif et cwd = racine du plugin : aucun docs/technical.md, donc aucun pack de pile.
const lancer = (...args) => spawnSync("bash", ["bin/pulse-aidd", ...args], { cwd: RACINE, encoding: "utf8" });

function taille(...args) {
  const r = lancer(...args);
  assert.strictEqual(r.status, 0, `${args.join(" ")} : ${r.stderr}`);
  return r.stdout.length;
}

// Plafonds en caractères de « pulse-aidd contexte <commande> ».
// Plafond = mesure à la fin du plan « Corrections 4 – parcours et coût » × 1,05, arrondie au 500 supérieur.
// Une commande qui grossit doit dépasser 5 % avant d’échouer : relever son plafond est alors un choix explicite, avec la mesure et la raison.
const PLAFONDS = {
  init: 16000, // mesure 15 054 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 17 376 (refactoring d'optimisation, tâche 6.1 : contexte réduit à la bannière ; dépôt distant, cycle et modèle CLAUDE.md chargés à l'action, ancien format retiré) ; avant, mesure 40 860 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 45 347 (pulse 0.42 : rythme rapide, option -f, gestes)
  brainstorm: 20500, // mesure 19 343 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 24 483 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 24 235 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 31 945
  tech: 12500, // mesure 11 817 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 26 591 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 26 588 (phase 6, retouches : squelette du modèle réservé aux projets sans pack, versions fixées) ; avant, mesure 26 551 (refactoring d'optimisation, tâche 6.2 : démarche de choix et organisation chargées à l'étape, squelette décrit une fois dans le modèle) ; avant, mesure 49 242 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 57 222
  memory: 17500, // mesure 16 551 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 18 609 (refactoring d'optimisation, tâche 6.7 : contexte réduit aux règles de la mémoire, modèles affichés à l'action) ; avant, mesure 22 638 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 30 261
  spirc: 20500, // mesure 19 163 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 33 246 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 33 523 (refactoring d'optimisation, tâche 5.3 : modèle de rapport chargé à l'étape du rapport, délégations au reviewer et au verifier sans recopie, preuve unique) ; avant, mesure 35 779 (pulse 0.51 : deleguer.md, le message de délégation écrit une fois (+ 2,3 k)) ; avant, mesure 34 020 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 33 528 (pulse 0.48 : captures gardées, examen.md § 3 et 3 bis et ménage de la fin ; avant, 32 608 : pulse 0.48 : constat récurrent de examen.md § 3, proposition de règle contrôlée)
  nouveau: 17000, // mesure 15 793 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 38 030 (refactoring d'optimisation, tâche 6.4 : plafond relevé, les règles des user stories (regles-us.md, 3 648) chargées pour express, qui les citait sans les avoir) ; avant, mesure 34 236 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 38 394
  prd: 16000, // mesure 15 093 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 19 308 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 19 165 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 26 982
  us: 22500, // mesure 21 322 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 28 154 (refactoring d'optimisation, tâche 6.4 : plafond relevé, format, INVEST, Definition of Ready et ticketing passent du SKILL.md à regles-us.md, chargé dans le contexte ; commande complète 33 856, sous son plafond) ; avant, mesure 24 465 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 28 742
  spec: 28500, // mesure 27 087 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 29 598 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 29 490 (tâche 6.5 : présentation des écrans en référence chargée, modèle d'US lancé seulement pour une US créée) ; avant, mesure 29 546 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 33 492
  plan: 35000, // mesure 32 922 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 52 786 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 52 806 (tâche 6.6 : plafond relevé, les règles de découpage passent du SKILL.md à decoupage.md, affiché dans le contexte et partagé avec refine ; la commande complète baisse, 62 098 → 61 333) ; avant, mesure 46 853 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 47 800
  implement: 31000, // mesure 29 077 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 38 047 (optimisation, lot H : consignes clarifiées, relecture `tout` sur un dépôt propre, spec en brouillon tant qu'un constat reste, fin de commande sans « toujours ») ; avant, mesure 37 626 (pulse 0.70 : règle commune « une commande par appel, écrite en clair », qui évite les demandes d'accord sur les commandes enchaînées) ; avant, mesure 36 977 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 35 665 (pulse 0.51 : tests-dabord.md et worktree-dossier.md chargés à la demande, deleguer.md ajouté) ; avant, mesure 45 116 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 44 573 (pulse 0.48 : filet anti-régression, tests-automatiques.md § 2 ter)
  fix: 18000, // mesure 17 046 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 20 981 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 20 834 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 22 408
  review: 28000, // mesure 26 428 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 29 516 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 29 793 (refactoring d'optimisation, tâche 5.3 : modèle de rapport chargé à l'étape du rapport, délégations au reviewer et au verifier sans recopie, preuve unique) ; avant, mesure 32 792 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 32 300 (pulse 0.48 : captures gardées, examen.md § 3 et 3 bis ; avant, 31 617 : pulse 0.48 : filet anti-régression, tests-automatiques.md § 2 ter)
  commit: 25500, // mesure 24 214 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 30 504 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 30 843 (refactoring d'optimisation, tâche 7.2 : modèle .gitignore lancé seulement s'il manque, contrôle des clés par pulse-aidd verifier --index) ; avant, mesure 31 689 (refactoring d'optimisation, tâche 7.1 : depot-distant.md scindé, l'envoi du travail dans envoi.md) ; avant, mesure 36 455 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 39 518 (refactoring d'optimisation, tâche 2.3a : règle de choix des familles de qualité renvoyée à la commande sans famille, règles communes) ; avant, mesure 39 088 (pulse 0.49+ : annonce de l'accord avant git remote add dans depot-distant.md, envoi forcé refusé dans git.md)
  pr: 21000, // mesure 19 622 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 23 111 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 23 442 (refactoring d'optimisation, tâche 7.3 : modèle de description lancé au moment de rédiger, déplacement par pulse-aidd deplacer-commits) ; avant, mesure 26 192 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 30 391
  annuler: 18000, // mesure 17 046 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 19 753 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 20 110 (pulse 0.51 : les gestes Git passent par pulse-aidd annuler, conventions Git et dépôt distant ne sont plus chargés d'office) ; avant, mesure 35 609 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 38 553 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 36 358
  "get-help": 17000, // mesure 15 931 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 18 252 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 18 085 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 23 797 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 22 362
  cicd: 12500, // mesure 11 817 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 13 524 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 13 855 (refactoring d'optimisation, tâche 7.4 : règles communes seules, étapes de la CI lues dans le modèle copié, vitesse par perf/ci-vitesse.md au lieu de l'étape perf) ; avant, mesure 24 624 (refactoring d'optimisation, tâche 7.1 : depot-distant.md scindé, l'envoi du travail dans envoi.md, relier seul chargé) ; avant, mesure 30 334 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 39 527 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 37 332
  deploy: 12500, // mesure 11 817 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 13 524 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 13 855 (refactoring d'optimisation, tâche 7.5 : règles communes seules, chaque mode lance sa référence (deploy/premiere.md, production.md, variables.md) et les consignes du pack pour ce mode, mesure de vitesse sans l'étape perf) ; avant, mesure 23 075 (refactoring d'optimisation, tâche 7.1 : depot-distant.md scindé, l'envoi du travail dans envoi.md, relier seul chargé) ; avant, mesure 27 127 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 36 030 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 33 877
  security: 15000, // mesure 13 934 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 16 602 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 16 933 (refactoring d'optimisation, tâche 5.5 : le modèle de docs/securite.md seul, la checklist chargée par l'auditeur) ; avant, mesure 31 689 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 37 291
  secrets: 12500, // mesure 11 817 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 20 892 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 21 223 (refactoring d'optimisation, tâche 7.6 : fuite.md et le modèle d'incident chargés au premier geste de la branche fuite) ; avant, mesure 30 169 ; avant, mesure 29 779 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 36 989
  refine: 20000, // mesure 18 900 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 25 448 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 25 468 (tâche 6.6 : les seules règles de découpage, au lieu de tout le SKILL de plan et du modèle de plan) ; avant, mesure 42 413 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 44 183 (pulse 0.45 : le plan écrit « à valider » et contrôlé par verifier-plan, dans les règles du plan)
  ui: 18000, // mesure 16 867 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 18 965 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 19 296 (phase 8 : références et modèles de design chargés à l'étape qui les cite, les agents chargent les leurs) ; avant, mesure 56 299 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 58 567
  rediger: 16500, // mesure 15 626 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 18 546 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 18 877 (phase 8 : le modèle du texte de page laissé au redacteur) ; avant, mesure 19 057 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 26 875
  seo: 15000, // mesure 13 934 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 32 074 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 32 405 (phase 8 : la politique IA chargée en mode ia, ses contrôles dans les règles ; modèle d'audit chargé à l'audit) ; avant, mesure 43 163 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 49 096
  perf: 12500, // mesure 11 817 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 31 860 (refactoring d'optimisation, phases 7 et 8 : vérification de la vitesse en CI dans perf/ci-vitesse.md, clé Google dans perf/cle.md, règles communes allégées en phase 6) ; avant, mesure 32 191 (phase 8 : la clé Google dans perf/cle.md, chargée pour la créer) ; avant, mesure 33 884 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 41 707
  "search-console": 12500, // mesure 11 817 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 27 752 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 28 083 (phase 8 : la liaison dans relier.md et le modèle du travail en cours, chargés à l'étape qui les cite) ; avant, mesure 33 465 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 41 273
  learn: 23500, // mesure 22 284 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 26 700 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 26 412 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 34 226
  explain: 12500, // mesure 11 817 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 14 752 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 14 585 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 22 408
  test: 20500, // mesure 19 163 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 22 876 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 23 227 (refactoring d'optimisation, tâche 5.4 : Tests automatiques et Gherkin chargés à la demande) ; avant, mesure 36 794 (pulse 0.51 : tests-dabord.md et worktree-dossier.md chargés à la demande, deleguer.md ajouté) ; avant, mesure 43 019 (pulse 0.49 : règles de qualité et de tests chargées par famille ; le chargement de chaque agent baisse, plafonné à part) ; avant, 40 581 (pulse 0.42 : rythme rapide, option -f, gestes)
  "auto-fix": 18000, // mesure 17 046 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 19 753 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 19 606 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 22 615 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 21 180
  "audit-website": 12500, // mesure 11 817 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 13 964 (lot 4 de /pulse:audit-website : le noyau commun seul, le rapport et ses conseils viennent de pulse-aidd audit-website)
  overview: 13000, // mesure 12 220 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 14 366 (pulse 0.79, lot A de /pulse:overview : noyau commun et « Ouvrir une page », la visite est calculée par pulse-aidd overview)
  status: 18000, // mesure 17 046 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 19 753 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 20 104 (refactoring d'optimisation, tâche 8.6 : le cycle Pulse sort du contexte, le tableau vient de pulse-aidd etat --tableau) ; avant, mesure 21 818 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 23 367 (28 764 avant la tâche 11 : le tableau des fichiers du projet se charge à la demande)
  guide: 18000, // mesure 16 865 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 19 279 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 19 613 (refactoring d'optimisation, tâche 8.7 : les fichiers du projet sortent du contexte du guide, pulse-aidd reference fichiers-projet.md au besoin) ; avant, mesure 24 823 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 30 535 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 28 747
};

// Étapes enchaînées par les orchestrateurs, sans les règles communes déjà chargées.
// Mesures à la fin du plan « Corrections 4 » : review 12 476, commit 26 737 (× 1,05, au 500 supérieur).
// review relevé à 15 000 (pulse 0.39) : trame des skills (Objectif, Règles, Contexte, Rôle, Processus, Exemples), mesure 13 945.
// review relevé à 16 000 (pulse 0.40) : règle commune 19 et fiche de test, mesure 15 023.
// review : mesure 16 289 (pulse 0.48 : constat récurrent de examen.md § 3, proposition de règle contrôlée)
// review : mesure 16 526, commit : mesure 28 524 (pulse 0.48 : filet anti-régression, tests-automatiques.md § 2 ter)
const PLAFONDS_ETAPES = { review: 13000, commit: 18500 }; // review : mesure 12 030, commit : mesure 17 503 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, review : mesure 14 659 (optimisation, lot H : consignes clarifiées, relecture `tout` sur un dépôt propre, spec en brouillon tant qu'un constat reste, fin de commande sans « toujours ») ; avant, mesure 13 829 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 13 415 (refactoring d'optimisation, tâche 5.3 : modèle de rapport chargé à l'étape du rapport, délégations au reviewer et au verifier sans recopie, preuve unique) ; avant, mesure 17 209 (pulse 0.48 : captures gardées, examen.md)
// commit : mesure 22 613 (pulse 0.90 : une ligne, le README de l'application complété avec la dernière tâche d'un plan) ; avant, mesure 21 377 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 21 385 (tâche 7.2 : modèle .gitignore lancé seulement s'il manque, contrôle des clés par pulse-aidd verifier --index) ; avant, mesure 21 980 (refactoring d'optimisation, tâche 7.1 : depot-distant.md scindé, l'envoi du travail dans envoi.md) ; avant, mesure 26 900 (pulse 0.50 : etape sans en-tête ni Exemples)
// review : mesure 16 131 (pulse 0.50 : etape sans en-tête ni Exemples)

// Plafonds en caractères de « pulse-aidd etape <commande> » : le SKILL.md et son contexte, soit tout ce que la commande
// injecte à son lancement (N-O5). Plafond = mesure à la fin du plan « Corrections 4 » × 1,05, arrondie au 500 supérieur.
const PLAFONDS_COMMANDE = {
  annuler: 25000, // mesure 23 372 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 26 965 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 26 089 (pulse 0.51 : les gestes Git passent par pulse-aidd annuler, conventions Git et dépôt distant ne sont plus chargés d'office) ; avant, mesure 44 004 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 48 502 (refactoring d'optimisation, tâche 1.3 : « proposer de taper » devant /pulse:get-help) ; avant, 45 775
  "auto-fix": 22000, // mesure 20 907 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 24 711 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 25 062 (pulse 0.51 : règle anti-affaiblissement laissée au fixer) ; avant, mesure 24 777 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 28 101 (pulse 0.40 : règle commune 19 et fiche de test)
  brainstorm: 29000, // mesure 27 250 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 33 666 (refactoring d'optimisation, tâche 6.3 : règles communes 4, 5 et 10 et règles de la mémoire citées au lieu d'être recopiées) ; avant, mesure 33 866 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 44 002 (pulse 0.49 : autorisations qualite * et tests *) ; avant, 41 756
  cicd: 20000, // mesure 18 670 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 23 097 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 23 428 (refactoring d'optimisation, tâche 7.4 : règles communes seules, étapes de la CI lues dans le modèle copié, vitesse par perf/ci-vitesse.md au lieu de l'étape perf) ; avant, mesure 34 304 (refactoring d'optimisation, tâche 7.1 : depot-distant.md scindé, l'envoi du travail dans envoi.md, relier seul chargé) ; avant, mesure 40 104 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 51 517 (correction de la relecture finale de la phase 1 : étapes enchaînées nommées et autorisations de leurs commandes ajoutées à l'en-tête) ; avant, mesure 51 031 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 48 229
  commit: 36500, // mesure 34 432 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 41 007 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 41 346 (refactoring d'optimisation, tâche 7.2 : modèle .gitignore lancé seulement s'il manque, contrôle des clés par pulse-aidd verifier --index) ; avant, mesure 41 941 (refactoring d'optimisation, tâche 7.1 : depot-distant.md scindé, l'envoi du travail dans envoi.md) ; avant, mesure 46 404 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 51 100 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 50 722 (pulse 0.48 : filet anti-régression, tests-automatiques.md § 2 ter)
  deploy: 19500, // mesure 18 268 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 21 178 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 21 418 (refactoring d'optimisation, tâche 7.5 : règles communes seules, chaque mode lance sa référence (deploy/premiere.md, production.md, variables.md) et les consignes du pack pour ce mode, mesure de vitesse sans l'étape perf) ; avant, mesure 37 607 (refactoring d'optimisation, tâche 7.1 : depot-distant.md scindé, l'envoi du travail dans envoi.md, relier seul chargé) ; avant, mesure 41 456 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 52 043 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (étapes fix et auto-fix chaînées, règles communes § 4)) ; avant, mesure 49 125
  explain: 15500, // mesure 14 467 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 17 775 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 17 447 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 26 705 (pulse 0.50 : etape sans en-tête ni Exemples) ; avant, mesure 27 251 (pulse 0.42 : rythme rapide, option -f, gestes)
  nouveau: 26000, // mesure 24 675 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 46 012 (tâche 9.1 : express renommé nouveau) ; avant, mesure 45 986 (refactoring d'optimisation, tâche 6.4 : plafond relevé, les règles des user stories (regles-us.md, 3 648) chargées pour express, qui les citait sans les avoir) ; avant, mesure 42 224 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 47 936 (pulse 0.50 : etape sans en-tête ni Exemples) ; avant, mesure 50 537 (pulse 0.46 : documents de départ, série d'US en prochaine étape)
  fix: 26500, // mesure 25 169 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 29 757 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 29 857 (pulse 0.51, étape D : fix confie la correction au fixer, tableau des symptômes ramené à cinq lignes) ; avant, mesure 30 625 ; avant, mesure 30 102 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 32 933 (pulse 0.50 : etape sans en-tête ni Exemples) ; avant, mesure 33 586 (pulse 0.42 : rythme rapide, option -f, gestes)
  "get-help": 21000, // mesure 19 594 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 22 305 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 22 116 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 28 126 (pulse 0.40 : règle commune 19 et fiche de test)
  guide: 21000, // mesure 19 838 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 22 804 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 22 994 (refactoring d'optimisation, tâche 8.7 : fichiers du projet hors du contexte, prochaine commande calculée par etat.js) ; avant, mesure 28 033 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 34 661 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 32 577
  implement: 40500, // mesure 38 549 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 47 517 (pulse 0.62 : deleguer.md transmet les cas limites de la tâche) ; avant, mesure 46 974 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 44 812 (pulse 0.51, étape C : une seule tâche, boucle.md supprimée, SKILL.md raccourci) ; avant, mesure 50 212 (pulse 0.51, étape A : tests-dabord.md et worktree-dossier.md chargés à la demande, deleguer.md ajouté) ; avant, mesure 60 136 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 60 878 (pulse 0.47 : la boucle sur tout le plan chargée seulement sans tâche, skills/implement/references/boucle.md)
  init: 25000, // mesure 23 770 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 29 661 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 29 663 (refactoring d'optimisation, tâche 6.1 : contexte réduit à la bannière, « Mettre à niveau » remplacé par controles.md chargé à la demande) ; avant, mesure 58 565 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 64 250 (pulse 0.50 : etape sans en-tête ni Exemples) ; avant, mesure 65 875 (pulse 0.40 : règle commune 19 et autorisations Git proposées)
  learn: 28000, // mesure 26 543 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 31 650 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 31 126 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 41 613 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 39 206
  memory: 27000, // mesure 25 660 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 29 668 (pulse 0.76, lot B : contrôle de la mémoire, faits à revoir, archive, limite en caractères) ; avant, mesure 27 716 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 27 407 (refactoring d'optimisation, tâche 6.7 : modèles affichés à l'action, creer après tech pour un projet existant) ; avant, mesure 30 804 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 41 265 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 38 661
  perf: 20500, // mesure 19 272 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 45 097 (optimisation, lot H : consignes clarifiées, relecture `tout` sur un dépôt propre, spec en brouillon tant qu'un constat reste, fin de commande sans « toujours ») ; avant, mesure 42 697 (refactoring d'optimisation, phases 7 et 8 : vérification de la vitesse en CI dans perf/ci-vitesse.md, clé Google dans perf/cle.md, règles communes allégées en phase 6) ; avant, mesure 44 322 (phase 8 : clé Google dans perf/cle.md, règles de la commande résumées) ; avant, mesure 46 160 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 57 522 (correction de la relecture finale de la phase 1 : étapes enchaînées nommées et autorisations de leurs commandes ajoutées à l'en-tête) ; avant, mesure 54 519
  plan: 45000, // mesure 42 411 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 61 313 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 61 333 (tâche 6.6 : règles de découpage en référence, squelette décrit dans « Mise en place », branche « spec plus ancienne » retirée) ; avant, mesure 61 574 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 66 048 (pulse 0.48 : sections « Questions en attente » et « Choix faits par Pulse » du modèle de plan)
  pr: 28500, // mesure 26 952 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 31 204 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 31 118 (refactoring d'optimisation, tâche 7.3 : modèle de description lancé au moment de rédiger, déplacement par pulse-aidd deplacer-commits) ; avant, mesure 33 643 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 38 807
  prd: 21000, // mesure 19 745 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 23 902 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 23 807 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 34 036 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 32 244
  rediger: 20500, // mesure 19 340 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 22 924 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 23 255 (phase 8 : modèle du texte de page laissé au redacteur, qualité chargée pour intégrer, questions libres en texte) ; avant, mesure 23 144 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 32 639 (pulse 0.40 : règle commune 19 et fiche de test)
  refine: 26000, // mesure 24 729 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 31 700 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 31 647 (tâche 6.6 : les seules règles de découpage, sans le SKILL de plan ni le modèle de plan) ; avant, mesure 48 849 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 51 808 (pulse 0.45 : le plan écrit « à valider » et contrôlé par verifier-plan, dans les règles du plan)
  review: 33000, // mesure 31 076 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 35 354 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 35 291 (refactoring d'optimisation, tâche 5.3 : modèle de rapport chargé à l'étape du rapport, délégations au reviewer et au verifier sans recopie, preuve unique) ; avant, mesure 37 526 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 39 407 avec le pack (pulse 0.48 : captures gardées, examen.md ; avant, 36 785 : pulse 0.40 : règle commune 19 et fiche de test)
  "search-console": 19000, // mesure 18 084 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 34 606 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 34 590 (phase 8 : la liaison écrite une fois dans relier.md, chargée à l'étape ; § 5 retiré) ; avant, mesure 44 549 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 52 989
  secrets: 17500, // mesure 16 311 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 28 722 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 29 053 (refactoring d'optimisation, tâche 7.6 : fuite.md et le modèle d'incident chargés au premier geste de la branche fuite, Principe et alertes de l'inventaire sans redite) ; avant, mesure 39 728 ; avant, mesure 39 337 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 47 290
  security: 19500, // mesure 18 397 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 22 504 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 22 835 (refactoring d'optimisation, tâche 5.5 : contexte réduit au modèle, délégation sans recopie) ; avant, mesure 37 842 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 46 122 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 43 499
  seo: 22500, // mesure 21 010 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 41 392 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 41 427 (phase 8 : politique IA en mode ia, modèle d'audit à l'audit, liaison par relier.md au lancement) ; avant, mesure 51 696 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 57 741
  spec: 39500, // mesure 37 611 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 40 639 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 40 505 (tâche 6.5 : présentation des écrans en référence, citée par le SKILL au lieu d'y être écrite ; modèle d'US à la demande) ; avant, mesure 41 938 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 47 787 (pulse 0.50 : etape sans en-tête ni Exemples) ; avant, mesure 48 422 (pulse 0.44 : présentation des écrans choisie dans la spec)
  spirc: 35000, // mesure 32 999 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 69 197 (ménage : fichiers d'essai dans .pulse/essais/, ménage de fin de réalisation et fichiers à confirmer) ; avant, mesure 65 699 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 66 076 (refactoring d'optimisation, tâche 5.3 : modèle de rapport chargé à l'étape du rapport, délégations au reviewer et au verifier sans recopie, preuve unique) ; avant, mesure 66 429 (pulse 0.51 : analyse en référence, délégation unique, rechargement en une règle) ; avant, mesure 67 549 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 68 662 (pulse 0.50 : etape sans en-tête ni Exemples) ; avant, mesure 72 675 (correction de la relecture finale de la phase 1 : étapes enchaînées nommées et autorisations de leurs commandes ajoutées à l'en-tête) ; avant, mesure 72 108 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (étapes fix et auto-fix chaînées, règles communes § 4)) ; avant, mesure 71 538 (pulse 0.49 : règles de qualité et de tests chargées par famille ; le chargement de chaque agent baisse, plafonné à part) ; avant, 71 062 (pulse 0.48 : remise en place du travail mis de côté comparée avant, conflit = arrêt unique, suite d'un constat Critique en pause, contrôle de la copie avant une règle avec « sauf ») ; avant, 70 544 (pulse 0.48 : questions en attente, petit choix, marqueur de réalisation, travail mis de côté) ; avant, 62 528 (pulse 0.44.3 : rythme rapide sans test de l'interface)
  "audit-website": 17500, // mesure 16 508 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 19 067 (lot 4 de /pulse:audit-website)
  overview: 16500, // mesure 15 538 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 17 978 (pulse 0.81, lot C de /pulse:overview : processus en deux temps, page ouverte puis vues rédigées ; redaction.md, 5 939 caractères, chargé à l'étape de rédaction seulement) ; avant, mesure 16 596 (pulse 0.79, lot A : SKILL.md court, la visite est calculée par pulse-aidd overview)
  status: 25500, // mesure 24 142 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 27 067 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 27 124 (refactoring d'optimisation, tâche 8.6 : tableau de bord calculé par pulse-aidd etat --tableau, cycle Pulse hors du contexte) ; avant, mesure 31 407 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 34 467 (pulse 0.46 : argument « ligne », la ligne d'état chargée à la demande)
  tech: 26500, // mesure 25 209 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 41 934 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 41 644 (phase 6, retouches : portée et repli de la démarche, squelette du modèle sans pack) ; avant, mesure 41 592 (refactoring d'optimisation, tâche 6.2 : démarche de choix et organisation chargées à l'étape, squelette décrit une fois dans le modèle) ; avant, mesure 66 702 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 79 604 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (étapes fix et auto-fix chaînées, règles communes § 4)) ; avant, mesure 75 338
  test: 23500, // mesure 22 128 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 27 989 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 28 340 (refactoring d'optimisation, tâche 5.4 : Tests automatiques et Gherkin chargés à la demande) ; avant, mesure 41 920 (pulse 0.51 : tests-dabord.md et worktree-dossier.md chargés à la demande, deleguer.md ajouté) ; avant, mesure 49 776 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, mesure 46 893 (pulse 0.42 : rythme rapide, option -f, gestes)
  ui: 27000, // mesure 25 567 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 38 834 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 39 165 (phase 8 : références et modèles de design chargés à l'étape qui les cite, les agents chargent les leurs ; correctifs : rechargement après compactage et dossiers acceptés par le rangement, cités) ; avant, mesure 75 319 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 77 215
  us: 28000, // mesure 26 394 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 33 827 (tâche 6.4 : questions clés une à une, règles des user stories en référence ; × 1,05 ne l'abaisse pas) ; avant, mesure 33 709 (pulse 0.50 : règles communes en noyau et modules) ; avant, mesure 38 722
};

// Une boucle de 4 tâches : ce que la conversation principale charge, une seule fois.
const BOUCLES = {
  spirc: {
    // mesure 77 918 à la fin du plan « Corrections 4 » × 1,05, arrondie au 500 supérieur.
    plafond: 68500, // mesure 64 981 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 71 187 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 71 421 (tâche 7.2 : modèle .gitignore lancé seulement s'il manque, contrôle des clés par pulse-aidd verifier --index) ; avant, mesure 72 016 (refactoring d'optimisation, tâche 7.1 : depot-distant.md scindé, l'envoi du travail dans envoi.md, chargé par l'étape commit) ; avant, mesure 74 053 (refactoring d'optimisation, tâche 5.3 : modèle de rapport chargé à l'étape du rapport, délégations au reviewer et au verifier sans recopie, preuve unique) ; avant, mesure 77 600 (pulse 0.51 : tests-dabord.md et worktree-dossier.md chargés à la demande, deleguer.md ajouté) ; avant, mesure 88 728 (refactoring d'optimisation, tâche 1.3 : une commande n'en lance plus une autre (règles communes § 4, règles 1, 6 et 11, étapes fix et auto-fix chaînées)) ; avant, 88 161 (pulse 0.49 : règles de qualité et de tests chargées par famille ; le chargement de chaque agent baisse, plafonné à part) ; avant, 87 254 (pulse 0.48 : filet anti-régression, tests-automatiques.md § 2 ter)
    parties: [["contexte", "spirc"], ["etape", "commit", "--tache"], ["reference", "worktree.md", "tests-automatiques.md", "envoi.md"], ["reference", "spirc/boucle.md", "deleguer.md"], ["reference", "examen.md", "filet.md"], ["reference", "memoire.md"]],
  },
};

// Une commande chargée par mode : ce que la conversation principale lit pour un mode, la commande puis la référence du mode
// (refactoring d'optimisation, tâche 7.5 : premiers plafonds, mesure × 1,05 au 500 supérieur). La mise à jour, le mode le plus fréquent, est la commande seule.
const MODES = {
  "deploy, première mise en ligne": { plafond: 23500, // mesure 22 320 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 25 898 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 26 138
    parties: [["etape", "deploy"], ["reference", "deploy/premiere.md"]] },
  "deploy, première mise en ligne avec variables": { plafond: 29000, // mesure 27 432 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 31 347 (phase 9 : premier plafond ; relecture finale de la phase 7, m2 : premiere.md lance deploy/variables.md dès que l'appli a des variables, et celle-ci la saisie hors conversation ; ils sont comptés)
    parties: [["etape", "deploy"], ["reference", "deploy/premiere.md"], ["reference", "deploy/variables.md"], ["reference", "secrets/sans-conversation.md"]] },
  "deploy, mode production": { plafond: 29500, // mesure 27 757 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 32 104 (pulse 0.70 : règle commune « une commande par appel, écrite en clair ») ; avant, mesure 30 353 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 30 638, plafond relevé (relecture de la tâche 7.5 : le mode production lance toujours deploy/variables.md, et celle-ci la saisie hors conversation ; ils sont comptés) ; avant, 25 144 sans eux
    parties: [["etape", "deploy"], ["reference", "deploy/production.md"], ["reference", "deploy/variables.md"], ["reference", "secrets/sans-conversation.md"]] },
  "secrets, fuite": { plafond: 26000, // mesure 24 495 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 37 976 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 38 307 (tâche 7.6 : premier plafond ; la commande, fuite.md et le modèle d'incident)
    parties: [["etape", "secrets"], ["reference", "secrets/fuite.md"], ["modele", "secrets/incident.md"]] },
};

// Ce que charge chaque agent de la boucle avant de lire le code : ses consignes, puis les règles que ses consignes lui font
// charger, dans un cas type, sans pack (plafond = mesure × 1,05, au 500 supérieur). Avant le chargement par famille (2026-10-23, pulse 0.48.2, pack Next compris) : implementer
// ≈ 107 000, reviewer ≈ 133 000, test-writer et test-runner ≈ 62 000 chacun. Avec le pack : tests du pack.
const AGENTS = {
  "implementer, tâche d'interface": { plafond: 45000, /* mesure 42 564 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 50 093 (pulse 0.63 : checklist d'experience à la réalisation, famille entière à la demande) ; avant, mesure 57 454 (pulse 0.60 : famille experience chargée pour une tâche d'interface, composants.md § 6 à 8 y renvoient) ; avant, mesure 46 975 (pulse 0.58 : conception en classes, SOLID et patrons de conception dans clean-code §5 bis) ; avant, mesure 42 495 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 42 060 (pulse 0.50 : familles de qualité raccourcies) ; avant, 51 188 */ parties: [["agent", "implementer"], ["qualite", "clean-code"], ["qualite", "composants"], ["qualite", "experience", "--checklists"]] },
  "implementer, tâche serveur": { plafond: 46500, /* mesure 44 067 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 53 594 (optimisation, lot B : fichiers écrits avec Write et Edit, le terminal lance les commandes) ; avant, mesure 50 543 (pulse 0.58 : conception en classes, SOLID et patrons de conception dans clean-code §5 bis) ; avant, mesure 46 063 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 45 439 (pulse 0.50 : familles de qualité raccourcies) ; avant, 53 914 */ parties: [["agent", "implementer"], ["qualite", "clean-code"], ["qualite", "securite"]] },
  reviewer: { plafond: 21500, /* mesure 20 466 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 23 799 (pulse 0.70 : règle « une commande par appel », classes et niveaux de composants rendus obligatoires et relus en gravité Haute) ; avant, mesure 22 293 (pulse 0.60 : parties alignées sur l'étape 4 du reviewer, checklists de clean-code, composants et organisation ; celle d'experience revient au ux-reviewer) ; avant, mesure 27 162 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 26 888 (pulse 0.50 : checklists lues en entier, consigne ajoutée) ; avant, 26 273 */ parties: [["agent", "reviewer"], ["qualite", "composants", "organisation", "--checklists"], ["reference", "checklist-securite.md"]] },
  "test-writer": { plafond: 37500, /* mesure 35 494 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 40 267 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 40 058 (pulse 0.50 : références de tests raccourcies) ; avant, 42 709 */ parties: [["agent", "test-writer"], ["tests", "ecrire", "gherkin"], ["tests", "unitaire"], ["tests", "tdd"]] },
  "test-writer, corriger": { plafond: 12000, /* mesure 11 596 (ménage : fichiers d'essai dans .pulse/essais/, ménage de fin de réalisation et fichiers à confirmer) ; avant, mesure 10 703 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 10 751 (refactoring d'optimisation, tâche 5.2 : premier plafond ; le mode corriger charge seulement les checklists du niveau) */ parties: [["agent", "test-writer"], ["tests", "ecrire", "unitaire", "--checklists"]] },
  "test-runner": { plafond: 10000, /* mesure 9 320 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 9 181 (refactoring d'optimisation, tâche 5.2 : la qualité se juge avec les checklists, pulse-aidd tests ecrire --checklists) ; avant, 26 371 (pulse 0.50 : références de tests raccourcies) ; avant, 28 268 */ parties: [["agent", "test-runner"], ["tests", "ecrire", "--checklists", "unitaire"]] },
  // Les agents hors de la boucle (pulse 0.50 : plafonnés pour qu'un ajout de consigne se voie).
  "perf-auditor": { plafond: 7500, /* mesure 6 669 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 7 940 (pulse 0.62 : premier plafond, vitesse du code mesurée avant et après) */ parties: [["agent", "perf-auditor"], ["reference", "perf/code.md"]] },
  "simplicity-reviewer": { plafond: 6500, /* mesure 6 025 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 28 692 (pulse 0.61 : premier plafond, relecture de la simplicité en fin de réalisation, clean-code en entier) */ parties: [["agent", "simplicity-reviewer"]] },
  "ux-reviewer": { plafond: 15500, /* mesure 14 590 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 16 669 (pulse 0.60 : premier plafond, relecture de l'expérience en fin de réalisation) */ parties: [["agent", "ux-reviewer"], ["qualite", "experience"]] },
  "security-auditor": { plafond: 16500, /* mesure 15 432 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 18 450, plafond relevé à mesure × 1,05 (phase 9 : marge de 50 caractères ; l'auditeur a grandi avec ses deux portées, projet ou tache, et les tests du cambrioleur versés à la fiche, phase 5) ; avant, mesure 18 478 (refactoring d'optimisation, tâche 5.5 : section « Portée », projet ou tache) ; avant, mesure 17 285 (pulse 0.50 : premier plafond, agent hors de la boucle) */ parties: [["agent", "security-auditor"], ["reference", "checklist-securite.md"]] },
  fixer: { plafond: 40000, /* mesure 37 667 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 47 575 (optimisation, lot B : fichiers écrits avec Write et Edit, le terminal lance les commandes) ; avant, mesure 44 932 (pulse 0.58 : conception en classes, SOLID et patrons de conception dans clean-code §5 bis) ; avant, mesure 40 794 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 40 252 (pulse 0.51, étape D : correction de comportement envoyée par fix, le fixer charge clean-code et une famille, ici securite ; avant, 21 215 : clean-code seul, anticipé) ; avant, mesure 21 001 (pulse 0.50 : premier plafond) */ parties: [["agent", "fixer"], ["qualite", "clean-code"], ["qualite", "securite"]] },
  verifier: { plafond: 20000, /* mesure 19 572 (ménage : fichiers d'essai dans .pulse/essais/, ménage de fin de réalisation et fichiers à confirmer) ; avant, mesure 18 484, plafond relevé à mesure × 1,05 (phase 9 : marge de 16 caractères ; le verifier a grandi en phase 5, quand il a pris la preuve des contrôles et des tests, pulse-aidd preuve) ; avant, mesure 17 569 (pulse 0.50 : premier plafond, agent hors de la boucle) */ parties: [["agent", "verifier"], ["reference", "tests/test-manuel.md"], ["reference", "gestes.md"]] },
  explorer: { plafond: 3500, /* mesure 3 060 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 3 030 (pulse 0.50 : premier plafond, agent hors de la boucle) */ parties: [["agent", "explorer"]] },
  "designer, maquette": { plafond: 39000, /* mesure 36 743 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 43 486 (feat/ui-premium : plafond relevé, ui/composition.md chargée pour les maquettes (compositions nommées, rythme, niveau premium), typographie d'affiche et système de mouvement dans regles-ui.md, anti-patterns complétés, plan de composition) ; avant, mesure 32 110 (pulse 0.68 : plafond relevé, le designer regarde ses captures (pulse-aidd maquettes capturer), suit la convention du sélecteur d'états et reprend la coquille des écrans) ; avant, mesure 29 420 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 29 479 (phase 8 : premier plafond ; registres.md seulement pour une planche ou une direction provisoire) */ parties: [["agent", "designer"], ["reference", "ui/regles-ui.md"], ["reference", "ui/anti-patterns.md"], ["reference", "ui/motifs.md"], ["reference", "ui/composition.md"], ["modele", "ui/maquette-note.md"]] },
  "designer, planche": { plafond: 37000, /* mesure 35 100 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 39 705 (feat/ui-premium : plafond relevé, typographie d'affiche, système de mouvement et état pressé dans regles-ui.md ; mouvement et affiche dans le modèle du brandkit) ; avant, mesure 36 140 (pulse 0.69 : plafond relevé, sites de référence lus, capture lancée seule pour passer hors du bac à sable) ; avant, mesure 34 462 (pulse 0.57 : brandkit ; la planche vient du modèle commun, anti-patterns.md et motifs.md ne se chargent plus, brandkit.json oui) ; avant, mesure 38 952 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 39 011 (phase 8 : consigne de chargement des registres précisée) ; avant, mesure 38 877 sur 53ab806 (plafond posé en pulse 0.50 sur 38 682, agent hors de la boucle) */ parties: [["agent", "designer"], ["reference", "ui/registres.md"], ["reference", "ui/regles-ui.md"], ["reference", "ui/directions.md"], ["modele", "ui/maquette-note.md"], ["modele", "ui/brandkit.json"]] },
  "ui-critic": { plafond: 44000, /* mesure 41 697 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 51 920 (feat/ui-premium : plafond relevé, ui/composition.md chargée (composition et rythme jugés dans la rubrique Hiérarchie), barème premium et plafonds dans heuristiques.md, anti-patterns et regles-ui.md complétés) ; avant, mesure 38 995 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 39 029 (pulse 0.50 : premier plafond, agent hors de la boucle) */ parties: [["agent", "ui-critic"], ["reference", "ui/registres.md"], ["reference", "ui/regles-ui.md"], ["reference", "ui/anti-patterns.md"], ["reference", "ui/motifs.md"], ["reference", "ui/heuristiques.md"], ["reference", "ui/composition.md"], ["modele", "ui/revue-ui.md"]] },
};

for (const [agent, { plafond, parties }] of Object.entries(AGENTS)) {
  test(`agent ${agent} : ${plafond} caractères au plus chargés avant le code`, () => {
    const total = parties.reduce((somme, args) => somme + taille(...args), 0);
    assert.ok(total <= plafond, `${total} > ${plafond}`);
  });
}

test("chaque commande a un plafond de contexte", () => {
  const skills = fs.readdirSync(path.join(RACINE, "skills")).sort();
  assert.deepStrictEqual(Object.keys(PLAFONDS).sort(), skills);
});

for (const [commande, plafond] of Object.entries(PLAFONDS)) {
  test(`contexte ${commande} : ${plafond} caractères au plus`, () => {
    const mesure = taille("contexte", commande);
    assert.ok(mesure <= plafond, `contexte ${commande} : ${mesure} > ${plafond}`);
  });
}

// Une commande dont le contexte dépasse la limite d'affichage de Claude Code l'injecte en parties (scripts/parties.js).
const BIN_NEXT = path.join(RACINE, "..", "pulse-vibe-next", "bin");
const PACK_NEXT = fs.existsSync(path.join(BIN_NEXT, "pulse-pile-next"));
for (const commande of fs.readdirSync(path.join(RACINE, "skills")).sort()) {
  const enParties = [...fs.readFileSync(path.join(RACINE, "skills", commande, "SKILL.md"), "utf8").matchAll(/!`pulse-aidd contexte \S+ --partie (\d+)`/g)].length;
  const injectees = enParties || 1;
  for (const pack of [false, true]) {
    test(`contexte ${commande} en ${injectees} partie${injectees > 1 ? "s" : ""}, ${pack ? "avec" : "sans"} le pack Next.js : affiché en entier, rien de perdu`, { skip: pack && !PACK_NEXT && "pack Next.js absent du dépôt" }, (t) => {
      const projet = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-parties-"));
      t.after(() => fs.rmSync(projet, { recursive: true, force: true }));
      if (pack) {
        fs.mkdirSync(path.join(projet, "docs"));
        fs.writeFileSync(path.join(projet, "docs", "technical.md"), "**Pack de pile Pulse** : next\n");
      }
      const env = { ...process.env, PATH: `${BIN_NEXT}${path.delimiter}${process.env.PATH}` };
      const afficher = (...args) => spawnSync("bash", [path.join(RACINE, "bin", "pulse-aidd").split(path.sep).join("/"), "contexte", commande, ...args], { cwd: projet, encoding: "utf8", env }).stdout;
      const entier = afficher();
      const parties = enParties ? Array.from({ length: enParties }, (_, i) => afficher("--partie", String(i + 1))) : [entier];
      for (const [i, p] of parties.entries())
        assert.ok(p.length < 30000, `partie ${i + 1} : ${p.length} caractères ; injecter le contexte de ${commande} en parties (--partie <n>)`);
      assert.strictEqual(parties.map((p) => p.replace(/^\(Command context, part \d+ of \d+\.\)\n/, "")).join(""), entier);
    });
  }
}

for (const [commande, plafond] of Object.entries(PLAFONDS_ETAPES)) {
  test(`etape ${commande} --sans-communes : ${plafond} caractères au plus, sans les règles communes`, () => {
    const r = lancer("etape", commande, "--sans-communes");
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(!r.stdout.includes("===== Pulse common rules ====="), "règles communes absentes");
    assert.ok(r.stdout.includes(`===== Instructions of the /pulse:${commande} step =====`), "instructions présentes");
    assert.ok(r.stdout.length <= plafond, `${r.stdout.length} > ${plafond}`);
  });
}

// Ce qu'une commande fait lire en un appel doit tenir sous 30 000 caractères : au-delà, Claude Code enregistre la sortie dans un
// fichier et n'en montre qu'un aperçu (lecture tronquée). Chaque forme « pulse-aidd etape <commande> --sans-communes|--sans-noyau »
// citée dans les textes livrés est mesurée (sans pack) ; plafond = mesure × 1,05, arrondie au 500 supérieur.
// pulse 0.50 : « commit --sans-noyau » (33 067) est remplacé par « commit --sans-communes » (26 800) suivi de
// « pulse-aidd reference regles-taches.md » et « regles-realisation.md », en appels séparés.
const LIMITE_LECTURE = 30000;
const PLAFONDS_FORMES = {
  "auto-fix --sans-noyau": 10000, // mesure 9 205 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 11 328 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 11 479
  "brainstorm --sans-communes": 16500, // mesure 15 550 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 20 265 (tâche 6.3 : règles citées au lieu d'être recopiées) ; avant, 20 553
  "cicd --sans-communes": 7500, // mesure 6 970 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 9 696 (tâche 7.4 : règles communes seules, étapes de la CI lues dans le modèle copié, vitesse par perf/ci-vitesse.md au lieu de l'étape perf) ; avant, 20 572 (tâche 7.1 : relier seul chargé) ; avant, 26 708
  "commit --sans-communes": 18500, // mesure 17 503 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 22 613 (pulse 0.90 : une ligne, le README de l'application complété avec la dernière tâche d'un plan) ; avant, mesure 21 377 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 21 385 (tâche 7.2 : modèle .gitignore à la demande) ; avant, 21 980 (tâche 7.1 : envoi.md au lieu de depot-distant.md) ; avant, 26 800
  "deploy --sans-communes": 7000, // mesure 6 568 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 7 777 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 7 686 (tâche 7.5 : règles communes seules, chaque mode lance sa référence (deploy/premiere.md, production.md, variables.md) et les consignes du pack pour ce mode, mesure de vitesse sans l'étape perf) ; avant, 23 875 (tâche 7.1 : relier seul chargé) ; avant, 28 243
  "nouveau --sans-communes": 14000, // mesure 12 975 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 29 065 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 29 039 (tâche 6.4 : plafond relevé, règles des user stories chargées ; reste sous la limite de lecture) ; avant, 25 332
  "fix --sans-communes": 9000, // mesure 8 240 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 10 127 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 10 479
  "fix --sans-noyau": 14500, // mesure 13 467 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 16 374 (phase 9 : cliquet, plafond abaissé à mesure × 1,05 après les phases 6 à 9) ; avant, mesure 16 746
  "memory --sans-communes": 15000, // mesure 13 960 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 15 936 (pulse 0.76, lot B : contrôle de la mémoire, faits à revoir, archive, limite en caractères) ; avant, mesure 14 315 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 14 006 (tâche 6.7 : modèles affichés à l'action) ; avant, 17 463
  "plan --sans-communes": 29500, // mesure 27 778 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 41 683 (tâche 6.6 : règles de découpage dédoublonnées) ; avant, 42 033 : dépasse la limite
  "pr --sans-communes": 13000, // mesure 12 319 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 14 257 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 13 840 (tâche 7.3 : modèle de description lancé au moment de rédiger, déplacement par pulse-aidd deplacer-commits) ; avant, 16 829
  "pr --sans-noyau": 16500, // mesure 15 250 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 17 821 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 17 404 (tâche 7.3 : modèle de description lancé au moment de rédiger, déplacement par pulse-aidd deplacer-commits) ; avant, 20 393
  "refine --sans-communes": 11000, // mesure 10 096 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 12 070 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 11 997 (tâche 6.6 : les seules règles de découpage) ; avant, 29 261
  "review --sans-communes": 13000, // mesure 12 030 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 14 659 (optimisation, lot H : consignes clarifiées, relecture `tout` sur un dépôt propre, spec en brouillon tant qu'un constat reste, fin de commande sans « toujours ») ; avant, mesure 13 829 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 13 415 (tâche 5.3 : modèle de rapport chargé à l'étape) ; avant, 15 745
  "spirc --sans-communes": 15000, // mesure 13 953 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 47 209 (ménage : fichiers d'essai dans .pulse/essais/, ménage de fin de réalisation et fichiers à confirmer) ; avant, mesure 44 666 (skills, vague finale : rechargement des règles puis des consignes, chaque sortie lue en entier) ; avant, mesure 44 458 (pulse 0.53 : rechargement de /pulse:spirc après une compaction, seule forme qui réaffiche toute la commande ; le corps du SKILL.md seul fait 32 453)
  "spec --sans-communes": 24500, // mesure 22 978 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 25 041 (optimisation, lot H : consignes clarifiées, relecture `tout` sur un dépôt propre, spec en brouillon tant qu'un constat reste, fin de commande sans « toujours ») ; avant, mesure 23 692 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 23 558 (tâche 6.5 : présentation des écrans en référence, modèle d'US à la demande) ; avant, 24 973
  "tech --sans-communes": 14500, // mesure 13 509 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 28 533 (phase 9 : mesure reprise après les phases 6 à 9) ; avant, mesure 28 243 (phase 6, retouches) ; avant, 28 191 (tâche 6.2 : démarche et organisation chargées à l'étape) ; avant, 53 438
  "ui --sans-communes": 9500, // mesure 8 817 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 19 992 (phase 8 : références et modèles de design chargés à l'étape qui les cite, les agents chargent les leurs) ; avant, 56 545
  "ui --sans-noyau": 15000, // mesure 13 865 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 25 451 (même raison) ; avant, 62 004
  "us --sans-communes": 12500, // mesure 11 761 (consignes en anglais, chargées à l'étape qui les emploie) ; avant, mesure 16 880 (tâche 6.4 : questions clés une à une) ; avant, 16 794
};
// Formes citées qui dépassent encore la limite : ce sont des commandes entières enchaînées comme étape, à scinder dans une phase suivante.
// Cette liste grandit seulement avec la mesure et la raison : une forme nouvelle au-dessus de la limite fait échouer le test.
const DEPASSEMENTS_CONNUS = new Set([]); // vide : la boucle et les questions de spirc se chargent à leur étape

function formesCitees() {
  const formes = new Set();
  const parcourir = (dossier) => {
    for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (e.name.endsWith(".md"))
        for (const m of fs.readFileSync(chemin, "utf8").matchAll(/pulse-aidd etape ([a-z][a-z-]*) (--sans-communes|--sans-noyau)/g)) formes.add(`${m[1]} ${m[2]}`);
    }
  };
  for (const d of ["skills", "references", "agents", "templates"]) parcourir(path.join(RACINE, d));
  return [...formes].sort();
}

test("chaque forme « etape <commande> --sans-… » citée a un plafond, et inversement", () => {
  assert.deepStrictEqual(formesCitees(), Object.keys(PLAFONDS_FORMES).sort());
});

for (const [forme, plafond] of Object.entries(PLAFONDS_FORMES)) {
  test(`etape ${forme} : ${plafond} caractères au plus, sous ${LIMITE_LECTURE} sauf dépassement connu`, () => {
    const mesure = taille("etape", ...forme.split(" "));
    assert.ok(mesure <= plafond, `${mesure} > ${plafond}`);
    if (DEPASSEMENTS_CONNUS.has(forme)) assert.ok(mesure > LIMITE_LECTURE, `${forme} passe sous ${LIMITE_LECTURE} (${mesure}) : la retirer de DEPASSEMENTS_CONNUS`);
    else assert.ok(mesure < LIMITE_LECTURE, `${forme} : ${mesure} caractères, la sortie serait enregistrée dans un fichier (limite ${LIMITE_LECTURE}) : la scinder`);
  });
}

test("chaque commande a un plafond de commande complète (SKILL.md compris)", () => {
  assert.deepStrictEqual(Object.keys(PLAFONDS_COMMANDE).sort(), fs.readdirSync(path.join(RACINE, "skills")).sort());
});

for (const [commande, plafond] of Object.entries(PLAFONDS_COMMANDE)) {
  test(`commande ${commande} (SKILL.md et contexte) : ${plafond} caractères au plus`, () => {
    const mesure = taille("etape", commande);
    assert.ok(mesure <= plafond, `etape ${commande} : ${mesure} > ${plafond}`);
  });
}

for (const [commande, { plafond, parties }] of Object.entries(BOUCLES)) {
  test(`boucle ${commande} de 4 tâches : ${plafond} caractères au plus`, () => {
    const total = parties.reduce((somme, args) => somme + taille(...args), 0);
    assert.ok(total <= plafond, `${total} > ${plafond}`);
  });
}

for (const [nom, { plafond, parties }] of Object.entries(MODES)) {
  test(`${nom} : ${plafond} caractères au plus`, () => {
    const total = parties.reduce((somme, args) => somme + taille(...args), 0);
    assert.ok(total <= plafond, `${total} > ${plafond}`);
  });
}

function tableau() {
  const lignes = ["| Mesure | Caractères | Plafond |", "|---|---|---|"];
  for (const [c, p] of Object.entries(PLAFONDS)) lignes.push(`| contexte ${c} | ${taille("contexte", c)} | ${p} |`);
  for (const [c, p] of Object.entries(PLAFONDS_ETAPES)) lignes.push(`| etape ${c} --sans-communes | ${taille("etape", c, "--sans-communes")} | ${p} |`);
  for (const [c, p] of Object.entries(PLAFONDS_COMMANDE)) lignes.push(`| commande ${c} (SKILL.md + contexte) | ${taille("etape", c)} | ${p} |`);
  for (const [c, { plafond, parties }] of Object.entries(BOUCLES))
    lignes.push(`| boucle ${c} (4 tâches) | ${parties.reduce((s, a) => s + taille(...a), 0)} | ${plafond} |`);
  for (const [n, { plafond, parties }] of Object.entries(MODES)) lignes.push(`| ${n} | ${parties.reduce((s, a) => s + taille(...a), 0)} | ${plafond} |`);
  for (const [a, { plafond, parties }] of Object.entries(AGENTS))
    lignes.push(`| agent ${a} | ${parties.reduce((s, x) => s + taille(...x), 0)} | ${plafond} |`);
  for (const [forme, p] of Object.entries(PLAFONDS_FORMES)) lignes.push(`| etape ${forme} | ${taille("etape", ...forme.split(" "))} | ${p} |`);
  return lignes.join("\n");
}

if (process.argv.includes("--tableau")) console.log(tableau());

module.exports = { PLAFONDS, PLAFONDS_ETAPES, BOUCLES, MODES, PLAFONDS_COMMANDE, AGENTS };

// Contexte statique d'un projet : ce que Claude Code relit à chaque échange, toutes commandes confondues (le CLAUDE.md posé par
// /pulse:init et les fichiers de mémoire qu'il importe, bloc rempli par memoire.js). Les guides SDLC d'Anthropic et de Google
// demandent de le garder court (« under a page ») : chaque caractère y est payé à chaque message. La mémoire grandit ensuite
// jusqu'à sa limite de lignes (memoire.js, LIMITE_MEMOIRE) ; le plafond porte sur le projet neuf, ce que Pulse écrit lui-même.
const STATIQUE = { claude: 8000, total: 10700, plein: 22000 }; // CLAUDE.md : mesure 7 484 (consignes en anglais) ; avant, plein : CLAUDE.md (8 300) + la limite en caractères de la mémoire chargée (14 000), pulse 0.76, lot B ; CLAUDE.md : plafond ramené à 8 300 (pulse 0.72.1 : get-help ajouté à la consigne de routage, 31/32, et trois répétitions retirées) ; avant, mesure 8 430 (pulse 0.72 : la consigne qui propose la bonne commande, routage de 8/32 à 28/32 sur outils/evals/routage) ; avant, mesures 7 896 et 10 292 (pulse 0.67, lot 7 : premier plafond, mesure × 1,05)
test(`contexte statique d'un projet neuf : CLAUDE.md ≤ ${STATIQUE.claude}, avec la mémoire importée ≤ ${STATIQUE.total} caractères`, () => {
  const os = require("os");
  const { spawnSync: lancerNode } = require("child_process");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-statique-"));
  try {
    const r = lancerNode(process.execPath, [path.join(RACINE, "skills", "init", "scripts", "nouveau-projet.js"), "Essai", "--oui"], { cwd: d, encoding: "utf8", env: { ...process.env, PULSE_OUTIL: "" } });
    assert.strictEqual(r.status, 0, r.stderr);
    const projet = path.join(d, "essai");
    lancerNode(process.execPath, [path.join(RACINE, "scripts", "memoire.js")], { cwd: projet, input: "{}", encoding: "utf8" });
    const claude = fs.readFileSync(path.join(projet, "CLAUDE.md"), "utf8");
    const imports = [...claude.matchAll(/^@(\S+)/gm)].map((m) => m[1]);
    assert.ok(imports.length >= 3, `mémoire importée : ${imports.join(", ")}`);
    const total = claude.length + imports.reduce((n, f) => n + fs.readFileSync(path.join(projet, f), "utf8").length, 0);
    assert.ok(claude.length <= STATIQUE.claude, `CLAUDE.md : ${claude.length} > ${STATIQUE.claude}`);
    assert.ok(total <= STATIQUE.total, `CLAUDE.md et mémoire : ${total} > ${STATIQUE.total}`);
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

test(`contexte statique d'un projet à la mémoire pleine (juste sous l'alerte) : ≤ ${STATIQUE.plein} caractères`, () => {
  const os = require("os");
  const { spawnSync: lancerNode } = require("child_process");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-plein-"));
  try {
    const r = lancerNode(process.execPath, [path.join(RACINE, "skills", "init", "scripts", "nouveau-projet.js"), "Essai", "--oui"], { cwd: d, encoding: "utf8", env: { ...process.env, PULSE_OUTIL: "" } });
    assert.strictEqual(r.status, 0, r.stderr);
    const projet = path.join(d, "essai");
    const technique = path.join(projet, "aidd_docs", "memory", "technical.md");
    const memoire = () => fs.readdirSync(path.join(projet, "aidd_docs", "memory")).filter((f) => f.endsWith(".md") && f !== "README.md")
      .map((f) => fs.readFileSync(path.join(projet, "aidd_docs", "memory", f), "utf8")).join("");
    // Lignes de 70 caractères jusqu'au premier des deux seuils d'alerte (95 %) ; memoire.js compte une ligne de plus par fichier (3 fichiers). La limite en caractères borne le total quelle que soit la longueur des lignes : mesure 19 925 le 2026-12-07 (puces réelles des essais : médiane 191 caractères, 8 relevées).
    for (let n = 1; ; n++) {
      const ligne = `- Fait n°${String(n).padStart(3, "0")} : une convention du projet, en une phrase courte et claire.\n`;
      const apres = memoire() + ligne;
      if (apres.length >= 14000 * 0.95 || apres.split("\n").length - 1 + 3 >= 190) break;
      fs.appendFileSync(technique, ligne);
    }
    const sortie = lancerNode(process.execPath, [path.join(RACINE, "scripts", "memoire.js")], { cwd: projet, input: "{}", encoding: "utf8" });
    assert.doesNotMatch(sortie.stdout, /soit \d+ % de sa limite/, "juste sous les seuils : pas d'alerte");
    const claude = fs.readFileSync(path.join(projet, "CLAUDE.md"), "utf8");
    const imports = [...claude.matchAll(/^@(\S+)/gm)].map((m) => m[1]);
    const total = claude.length + imports.reduce((n, f) => n + fs.readFileSync(path.join(projet, f), "utf8").length, 0);
    assert.ok(total <= STATIQUE.plein, `CLAUDE.md et mémoire pleine : ${total} > ${STATIQUE.plein}`);
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
});
