---
description: Mesurer et améliorer la vitesse vécue par les visiteurs - chargement simulé en plusieurs passages (médiane), données des vrais visiteurs, 3 priorités corrigées avec avant/après, mesure réelle, budget et suivi automatique ; et la vitesse d'une partie du code, mesurée avant et après chaque optimisation
argument-hint: "[mesurer | corriger | suivre | code <cible>] (vide : mesurer)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd contexte perf) Bash(pulse-aidd contexte perf --partie *) Bash(pulse-aidd perf *) Bash(pulse-aidd modele perf/performance.md) Bash(pulse-aidd modele lexique.md) Bash(pulse-aidd modele confidentialite.md) Bash(pulse-aidd qualite *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile contexte perf-code) Bash(pulse-aidd agent perf-auditor) Write(docs/performance/code-*.md) Bash(pulse-aidd sonder *) Bash(git status *) Bash(git log *) Bash(git branch --show-current) Read Glob Grep Write(docs/performance.md) Edit(docs/performance.md) Edit(docs/technical.md) Write(docs/lexique.md) Edit(docs/lexique.md) Bash(pulse-aidd etape *) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte fix) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(pulse-aidd revue *) Bash(pulse-aidd reference *) Bash(pulse-aidd verifier) Bash(pulse-aidd seo *) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd modele *) Bash(pulse-aidd agent *) Bash(pulse-aidd guide) Bash(pulse-aidd pile contexte *) Bash(git diff *) Bash(git remote -v) Bash(git remote get-url *) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd tests *) Bash(pulse-aidd pret-production) Bash(pulse-aidd verifier-plan *)
---

# /pulse:perf – La vitesse vécue par vos visiteurs

## Objectif

Faire vivre à la personne ce que vit son visiteur, puis l'améliorer, chiffres à l'appui. Phrase d'ouverture : « Imaginons un visiteur sur téléphone, en 4G moyenne. Voici ce qu'il vit en ouvrant votre site. »

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte perf` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

Appliquer aussi la référence « La vitesse vécue par les visiteurs » (chargée en fin de fichier, dans « Références de la commande ») pendant toute la commande.

Trois règles tiennent toute la commande : la **source** de chaque chiffre (§ 3), la **médiane** et l'instabilité (§ 4), **trois priorités au plus** (« mesurer », étape 5). Une demande qui sort de la vitesse se renvoie d'après le § 8 (Frontières).

## Contexte

Action demandée : `$ARGUMENTS`

Fichiers de cette commande : [references/performance.md](references/performance.md), [references/cle.md](references/cle.md), [assets/performance.md](assets/performance.md), [scripts/perf.js](scripts/perf.js).

### Choisir l'action

| Action | Question de la personne | Section |
|---|---|---|
| `mesurer` (défaut) | « Mon site est-il rapide ? » | « mesurer » |
| `corriger` | « Que faut-il changer, et ça a marché ? » | « corriger » |
| `suivre` | « Mes vrais visiteurs vivent-ils la même chose, et comment le garder ? » | « suivre » |
| `code <cible>` | « Cette partie est lente : peut-on l'accélérer, chiffres à l'appui ? » | « code » |

### Prérequis (toutes les actions)

1. `docs/technical.md` : pile, « Commandes du projet », « Hébergement et mise en ligne » (ligne « Site en ligne »). Absent : proposer `/pulse:tech` et s'arrêter.
2. Le site à mesurer, construit pour la production (sauf pour `code`) :
   - **en ligne** : l'adresse de « Adresses » dans `CLAUDE.md` ou de « Site en ligne » ;
   - **sinon, en local** : la commande « Construire », puis servir le résultat en mode production d'après les consignes du pack de pile ou la documentation officielle de la pile (le mode développement donne des chiffres sans rapport avec la réalité). Lancer ce serveur en arrière-plan sur un port libre, noter son numéro de processus, et l'arrêter à la fin de la commande, lui seul.
   - Ni l'un ni l'autre possible (rien à construire encore) : proposer `/pulse:deploy` ou la première tâche du plan, et s'arrêter.
3. `docs/performance.md` : s'il existe, le lire (pages suivies, budget, dernière mesure, priorités) ; sinon, il sera créé à partir du modèle `performance.md`.
4. **La source** : lancer `pulse-aidd perf cle`.
   - Clé présente et site en ligne : PageSpeed Insights.
   - Sinon, proposer (AskUserQuestion) : « Mesurer sur ce poste, sans clé (Recommandé pour commencer) » / « Créer ma clé Google d'abord (5 minutes) ». La clé : au moment de la créer, charger `pulse-aidd reference perf/cle.md` et guider une étape à la fois ; la personne colle la clé elle-même dans la fenêtre de son système. Si une clé apparaît dans la conversation, appliquer « Clé compromise » de `pulse-aidd reference perf/cle.md`.
   - Une mesure sur ce poste se compare seulement avec une autre mesure de ce poste : le dire une fois.

## Processus

### mesurer

1. **Les pages.** « Pages suivies » de `docs/performance.md` existe : la reprendre telle quelle, et proposer d'ajouter une page seulement si un nouveau gabarit est apparu. Sinon : trouver les pages publiques (plan du site `sitemap.xml`, liens de la page d'accueil, « Organisation des fichiers » de `docs/technical.md`, consignes du pack de pile), proposer 3 à 5 pages, **une par gabarit** (accueil, liste, détail, formulaire public), et faire valider la liste (AskUserQuestion, « Recommandé » sur la proposition). Les pages réservées aux personnes connectées restent hors mesure : le dire en une phrase.
2. **Annoncer la durée** : environ 30 secondes par passage, 3 passages par page.
3. **Mesurer** : `pulse-aidd perf mesurer <adresse>[,<adresse>…] --passages 3 --json docs/performance/mesures/<AAAA-MM-JJ>.json` (ajouter `--source local` pour une mesure sur ce poste ; `--appareil ordinateur` seulement sur demande). Si le fichier du jour existe déjà, suffixer `-2`, `-3`. Une page marquée « Instable » : la remesurer seule avec `--passages 5` avant d'en parler.
4. **Vrais visiteurs** (clé présente, site en ligne) : `pulse-aidd perf terrain <adresse du site>`. « Pas encore de données » : l'expliquer comme une étape normale et proposer `/pulse:perf suivre` pour une mesure réelle.
5. **Choisir 3 priorités au plus**, à partir des diagnostics du passage médian, de la table « Lire les diagnostics de Lighthouse 13 » et des consignes du pack de pile : le plus grand gain d'abord ; un diagnostic présent sur plusieurs pages compte une fois ; le socle normal du framework se signale sans devenir une priorité.
6. **Présenter**, dans cet ordre :
   1. une phrase de verdict par page, avec les feux de l'affichage du contenu principal (LCP), de la stabilité (CLS) et des blocages pendant le chargement (TBT) ;
   2. la source et la fiabilité (« Simulation de Google, téléphone moyen en 4G lente, médiane de 3 passages, écart 0,2 s ») ;
   3. les vrais visiteurs, dans un tableau à part, s'il y en a ;
   4. les 3 priorités : ce que vit le visiteur, la cause en mots simples, l'élément désigné en langage clair (« la grande photo de l'accueil »), le gain attendu, qui décide ;
   5. en secondaire : poids et nombre de requêtes, scores d'accessibilité et de SEO technique (contrôles automatiques seulement), réponse du serveur ;
   6. la phrase juste sur Google de la référence (§ 1).
   Le profil « Développeur » reçoit aussi les identifiants des diagnostics et les valeurs brutes.
7. **Lexique** : LCP, CLS, INP, Core Web Vitals, simulation (laboratoire), vrais visiteurs (terrain), avec les images du quotidien de la référence.
8. **Écrire `docs/performance.md`** (modèle `performance.md`) : « Pages suivies », « Dernière mesure », « Vrais visiteurs », « Priorités », une ligne d'« Historique ». Garder le budget existant. Montrer le résumé, puis écrire.

Prochaine étape : `/pulse:perf corriger` s'il y a une priorité, sinon `/pulse:perf suivre`.

### corriger

**Prérequis** : une mesure avec des priorités (`docs/performance.md`, « Priorités », et son JSON dans `docs/performance/mesures/`). Sinon, faire « mesurer » d'abord.

1. **Choisir** : présenter les priorités « à faire » (AskUserQuestion, plusieurs choix possibles, toutes recommandées si Pulse les corrige seul). Une priorité qui relève d'un choix de la personne (outil tiers, police, vidéo d'accueil, hébergement) : présenter 2 ou 3 options avec leurs conséquences, et laisser décider.
2. **Point de comparaison** :
   - source PageSpeed Insights : la dernière mesure sert d'« avant » ;
   - source locale : mesurer d'abord l'« avant » sur ce poste, construction de production actuelle, `--passages 5 --json docs/performance/mesures/<AAAA-MM-JJ>-avant.json`.
3. **Corriger** : appliquer les règles de qualité (`pulse-aidd qualite clean-code`, puis `pulse-aidd qualite composants`, chaque sortie lue en entier), les consignes « Pack de pile » et la documentation officielle de la pile ; changer seulement ce que demande la priorité. Lancer ensuite les contrôles automatiques et la commande « Construire » de « Commandes du projet » : une erreur se corrige avant d'aller plus loin.
4. **Mesurer l'« après »** :
   - source locale : servir la nouvelle construction, puis `pulse-aidd perf mesurer … --source local --passages 5 --json docs/performance/mesures/<AAAA-MM-JJ>-apres.json` ;
   - source PageSpeed Insights : enregistrer (`pulse-aidd etape commit --sans-communes`, puis `pulse-aidd reference regles-taches.md` et `pulse-aidd reference regles-realisation.md` (trois appels séparés, chaque sortie lue en entier), argument `push`), mettre en ligne avec l'accord de la personne (`pulse-aidd etape deploy --sans-communes`), vérifier avec `pulse-aidd sonder <adresse>`, puis mesurer avec `--passages 5`.
5. **Comparer** : `pulse-aidd perf comparer <avant.json> <apres.json>`. Annoncer une amélioration seulement sur les lignes « mieux » ; « dans le bruit » se dit tel quel, avec la proposition de remesurer.
6. **Écrire** dans `docs/performance.md` : statut de chaque priorité (« corrigé le … », ou « écarté : raison »), « Dernière mesure », une ligne d'« Historique » avec l'avant/après. Proposer `/pulse:commit` pour le code et le document, puis la mise en ligne si elle reste à faire.
7. Placer le **rapport de réalisation** des règles communes avant le bloc de fin : la preuve d'une correction est la ligne « mieux » de `pulse-aidd perf comparer`.

Prochaine étape : `/pulse:perf suivre` si la mesure réelle ou le budget manquent.

### suivre

Trois volets, proposés un par un (AskUserQuestion), chacun facultatif.

1. **Mesure réelle chez les visiteurs.** Utile tant que les données des vrais visiteurs manquent, et pour voir toutes les pages. Avec un pack de pile : `pulse-aidd pile recette mesure-reelle` ; sinon, la documentation officielle de la pile et de la bibliothèque `web-vitals`. Présenter les options de la recette (service de l'hébergeur, ou envoi vers une route du site) avec leurs limites, et laisser choisir. Mettre à jour la mention de confidentialité du site (modèle : `pulse-aidd modele confidentialite.md`) avec l'outil choisi et ce qu'il recueille. La mise en place suit la recette ; le code passe ensuite par `/pulse:commit` et `/pulse:deploy`.
2. **Tendance des vrais visiteurs** (clé présente, site en ligne) : `pulse-aidd perf terrain <adresse du site> --historique`. Résumer en une phrase par mesure (« le contenu principal s'affiche plus vite depuis 6 semaines »).
3. **Budget et vérification automatique.**
   - Proposer un budget à partir de la dernière mesure (§ « Le budget » de la référence), le faire valider, l'écrire dans « Budget » de `docs/performance.md`, puis le vérifier : `pulse-aidd perf budget <dernière mesure.json> docs/performance.md`.
   - Proposer la vérification automatique de la vitesse : `pulse-aidd reference perf/ci-vitesse.md`, lancé au moment de la proposer.
   - Montrer le fichier de CI complet, l'écrire avec accord, essayer les deux commandes en local, puis l'enregistrer et l'envoyer (`pulse-aidd etape commit --sans-communes`, puis `pulse-aidd reference regles-taches.md` et `pulse-aidd reference regles-realisation.md` (trois appels séparés, chaque sortie lue en entier), argument `push`). Mettre à jour « Mesure réelle et suivi » de `docs/performance.md` et la ligne CI de `docs/technical.md`.

### code

Une partie précise du code : une fonction, une requête, une action, un calcul. Au début, charger `pulse-aidd reference perf/code.md` (procédure, seuil, rapport) ; dire en une phrase : « On mesure d'abord ; on garde une optimisation seulement si elle se voit dans les chiffres. »

1. **La cible et la métrique** : la cible donnée, sinon la demander (« Qu'est-ce qui vous paraît lent ? »). L'objectif vient de la spec quand elle en donne un (ligne « Performance » d'une tâche du plan), sinon de la personne (AskUserQuestion, une proposition chiffrée recommandée).
2. **Mesurer** : lancer le sous-agent `pulse:perf-auditor`, mode `mesurer`, avec la cible, la métrique et l'objectif (sans sous-agent : `pulse-aidd agent perf-auditor`, consignes appliquées soi-même, sans modifier le projet). Présenter en 3 lignes la mesure de départ (médiane, écart), le goulot et l'optimisation proposée. « Rien d'utile à optimiser » : le dire et passer à l'étape 5.
3. **Appliquer**, avec l'accord de la personne : une seule optimisation, par `pulse:implementer` (une correction, famille `clean-code`, l'optimisation et son fichier dans le message), puis les contrôles automatiques et les tests de « Commandes du projet ».
4. **Contrôler** : `pulse:perf-auditor`, mode `controler`, avec le rapport de départ. « Retirer » (gain sous le seuil pour un code plus compliqué, gain dans le bruit, test en échec) : le dire avec les chiffres, puis remettre le code d'avant avec l'accord de la personne.
5. **Écrire** le rapport `docs/performance/code-<AAAA-MM-JJ>.md` (modèle : `perf/code.md` § 4) et une ligne d'« Historique » dans `docs/performance.md` s'il existe. Proposer `/pulse:commit`.

Une seconde optimisation repasse par les étapes 2 à 5 : une à la fois.

### Fin

Arrêter le serveur local lancé pour la mesure (son numéro de processus), s'il y en a un. Terminer avec le bloc de fin de commande, en citant la source et la médiane des mesures présentées (« LCP 2,1 s, médiane de 3 passages, simulation PageSpeed Insights »).

## Exemples

- `/pulse:perf` : 3 à 5 pages de votre site mesurées comme sur un téléphone moyen, une phrase de verdict par page et 3 priorités au plus, notées dans `docs/performance.md`.
- `/pulse:perf corriger` : vous choisissez les priorités ; après la correction, la comparaison avant/après annonce seulement ce qui va vraiment mieux.
- `/pulse:perf code src/features/factures` : la vitesse de cette partie mesurée d'abord, une seule optimisation proposée, puis gardée seulement si les chiffres la justifient.
- `/pulse:perf suivre` : un budget proposé à partir de la dernière mesure, puis, si vous l'acceptez, une vérification automatique chaque semaine.

## Références de la commande

!`pulse-aidd contexte perf --partie 1`

!`pulse-aidd contexte perf --partie 2`

Ce contexte contient aussi « La vitesse vécue par les visiteurs », « Modèle : docs/performance.md » et « Modèle : docs/lexique.md » ; la clé Google (`pulse-aidd reference perf/cle.md`), la vérification en CI (`pulse-aidd reference perf/ci-vitesse.md`) et le modèle de confidentialité (`pulse-aidd modele confidentialite.md`) se lancent à leur étape. Si ce contexte est absent, lancer `pulse-aidd contexte perf` et lire sa sortie en entier, fichier enregistré compris.
