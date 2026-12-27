# Les fichiers du projet Pulse

Dans le projet de la personne, ce que produit chaque commande :

| Fichier | Produit par | Contenu |
|---|---|---|
| `CLAUDE.md` | `/pulse:init` | Règles du projet, lues à chaque session |
| `README.md` | `/pulse:init`, puis `/pulse:tech`, `/pulse:cicd`, `/pulse:commit`, `/pulse:spirc`, `/pulse:deploy` | La présentation de l'application pour qui découvre le dépôt : description, fonctionnalités terminées, installation, utilisation, badges, images (`docs/images/`). Rien sur la méthode |
| `docs/brief.md` | `/pulse:brainstorm` | L'idée racontée simplement, comme une histoire |
| `docs/prd.md` | `/pulse:prd` | Le besoin produit, le périmètre de la première version (Indispensable, Essentiel, Optionnel, En attente) |
| `docs/technical.md` | `/pulse:tech` | La pile retenue et ses raisons, l'organisation des fichiers, les commandes du projet, les données et le contrôle d'accès, les secrets, l'hébergement. Source unique pour tout ce qui dépend de la technologie |
| `docs/design.md` | `/pulse:ui identite` | L'identité visuelle : registre, scène d'usage, personnalité, couleurs, typographie, composants et leurs états. Facultatif ; s'il existe, les specs, le plan et le code s'y conforment |
| `docs/design/` | `/pulse:ui` | Les planches d'identité et les maquettes d'écrans (`maquettes/US-XXX-<nom>/retenue/` = la maquette choisie pour une US ; `coquille.html` = l'en-tête, la navigation et le pied de page communs à tous les écrans ; `captures/` = les captures d'écran, propres à cette machine ; `references/` = captures et relevés des sites que la personne aime). Référence visuelle, à traduire dans la pile retenue |
| `docs/user-stories.md` | `/pulse:us` | Le référentiel des user stories : les groupes, la vue d'ensemble (priorité, taille, dépendances) et le parcours utilisateur |
| `aidd_docs/tasks/<epic>/US-XXX-<nom>.md` | `/pulse:us` | Une user story : règles métier, exemple, critères d'acceptation |
| `aidd_docs/tasks/<epic>/SPEC-US-XXX-<nom>.md` | `/pulse:spec` | La spécification d'une user story (une US = une spec) : l'intention seule (écrans, informations, règles, scénarios, « terminé quand »), verrouillée une fois validée |
| `aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md` | `/pulse:plan` | Le plan d'une spec (une spec = un plan) : les tâches ordonnées, avec leur statut (à faire, en cours, terminé) |
| `aidd_docs/tasks/<epic>/SMOKE-TEST-US-XXX-<Tâche>-<titre>.md` | `/pulse:review`, `/pulse:implement`, `/pulse:spirc` | La fiche de test d'une tâche (ou `SMOKE-TEST-US-XXX-<nom>.md` : toute l'US, à la fin, en test groupé), faite par la personne : chaque geste dans l'application et ce qu'elle doit voir, sans commande à taper |
| `aidd_docs/tasks/<epic>/revues/PLAN-SPEC-US-XXX-<nom>/` | `/pulse:review`, `/pulse:spirc` | Les rapports de relecture des tâches de ce plan, un par tâche : `<Tâche>-<AAAA-MM-JJ>.md` |
| `aidd_docs/securite/<AAAA-MM-JJ>-<US-XXX>.md` | `/pulse:spirc` | Le rapport de l'audit de sécurité de fin de réalisation (un plan, ou toute une série), avec le contrôle après correction |
| `docs/revue-projet-<AAAA-MM-JJ>.md` | `/pulse:review tout` | La relecture de l'ensemble du projet |
| `docs/design/audits/` | `/pulse:ui audit` | Les audits d'interface : `ui-<AAAA-MM-JJ>.md` |
| `docs/securite.md` | `/pulse:security` | Le dernier audit de sécurité |
| `docs/secrets.md` | `/pulse:secrets` | L'inventaire des secrets (noms, fournisseur, où les renouveler) et le journal des rotations. Jamais de valeur |
| `docs/incidents/<AAAA-MM-JJ>-<sujet>.md` | `/pulse:secrets fuite`, `/pulse:fix en-ligne` | Le journal d'un incident : fuite de clé (chronologie, traces cherchées, décision sur les données personnelles), ou problème du site en ligne (ce qu'ont vécu les visiteurs, cause, retour arrière, correction, test ajouté, leçon). Jamais de valeur ni de donnée d'un visiteur |
| `docs/seo.md` | `/pulse:seo` | La fiche de référencement : adresse officielle, titres et descriptions validés des pages publiques, pages privées, faits clés, politique des robots IA, suivi (Search Console, Bing). Source unique des textes pour le code |
| `docs/voix.md` | `/pulse:rediger` | La voix du site : vous ou tu, ton, promesse, mots à employer et à éviter, exemples. Lue avant chaque texte |
| `docs/textes/<page>.md` | `/pulse:rediger` | Le texte d'une page, validé : fiche (objectif, public, action attendue, faits), texte entre `<!-- texte -->` et `<!-- /texte -->`, résultat du contrôle des tics d'écriture IA |
| `docs/audits/site/<hôte>-<AAAA-MM-JJ>.md` et `.json` | `/pulse:audit-website` | Le bilan d'un site en ligne : verdict, 3 priorités au plus, constats avec leur preuve, ce qui n'a pas été vérifié ; le `.json` sert à la comparaison suivante |
| `docs/seo/audits/` | `/pulse:seo audit` | Les audits de référencement : `seo-<AAAA-MM-JJ>.md` |
| `docs/audits-skills/<nom>-<AAAA-MM-JJ>.md` | `/pulse-skills:audit-skill`, `/pulse-skills:optimize-skill` | L'audit des skills (une skill, un dossier ou un plugin) selon les règles K1 à K14 ; pour une optimisation, son plan et son bilan avant / après |
| `docs/audits-skills/sauvegardes/<nom>-<AAAA-MM-JJ>/` | `/pulse-skills:optimize-skill` | La skill d'avant l'optimisation, fichiers sous leur nom d'origine, sans les fichiers binaires (images, polices). À supprimer quand le résultat convient, avant `/pulse:commit` ; une skill personnelle se sauvegarde dans `~/.claude/skills-sauvegardes/` |
| `.claude/skills/<nom>/` | `/pulse-skills:skill-creator`, `/pulse-skills:optimize-skill` | Une skill du projet : son `SKILL.md`, et au besoin `references/`, `assets/`, `scripts/` |
| `docs/referencement/search-console-<AAAA-MM-JJ>.md` | `/pulse:search-console` | Ce que Google voit du site sur une période : chiffres, requêtes à potentiel, pages sans impression, 3 actions ; `docs/referencement/donnees/<AAAA-MM-JJ>.json` garde l'instantané qui sert à la comparaison suivante |
| `docs/performance.md`, `docs/performance/mesures/` | `/pulse:perf` | La vitesse du site : pages suivies, dernière mesure (simulation) et vrais visiteurs, priorités, budget, historique ; chaque mesure détaillée dans un fichier JSON daté |
| `docs/aide/demande-<AAAA-MM-JJ>-<sujet>.md` | `/pulse:get-help` | Une demande d'aide prête à transmettre, sans secret |
| `docs/apprentissage.md` | `/pulse:learn` | Le carnet d'apprentissage de la personne : niveau, notions vues, points fragiles, prochains rappels. Facultatif |
| `docs/lexique.md` | toutes les commandes | Les termes techniques déjà expliqués, avec leur image du quotidien et leur statut (vu, maîtrisé) |
| `docs/guide/` | `/pulse:guide` (automatique) | Le guide de réalisation : les commandes à copier, tâche par tâche, un sous-dossier par groupe et un fichier par plan. Généré automatiquement, à laisser tel quel |
| `aidd_docs/tasks/in-progress.md` | `/pulse:nouveau`, `/pulse:brainstorm`, `/pulse:prd`, `/pulse:us`, `/pulse:spirc`, `/pulse:implement`, `/pulse:tech`, `/pulse:ui`, `/pulse:spec`, `/pulse:plan`, `/pulse:search-console` | La décision qui attend la personne, pour la retrouver après une fermeture ou un `/clear`. Supprimé dès la décision prise ; non enregistré dans Git |
| `aidd_docs/memory/project.md`, `technical.md` | `/pulse:init`, `/pulse:memory` | La mémoire durable : vision, choix, conventions, pièges |
| `aidd_docs/memory/glossary.md` | `/pulse:brainstorm`, `/pulse:memory` | Les mots du métier et leur définition commune |
| `aidd_docs/memory/internal/decisions/` | `/pulse:brainstorm`, `/pulse:tech`, `/pulse:memory` | Les décisions difficiles à défaire (lues à la demande) |
