# Annexe du rapport · Relevé ligne par ligne

> **Historique du pilote.** Pour continuer dans Claude Code, lire [la campagne Claude et les résultats de K](reprise-K.md). Les chiffres et blocages ci-dessous décrivent une étape antérieure. Les correctifs G et K sont des archives à comparer avec la base française. Le pilote K figure déjà dans le code de cette branche.

Révision 99acf1c4. Chemins relatifs à `plugins/pulse-vibe/`. Les plages sont inclusives, sur les sources avant modification. Chaque plage désigne une zone à examiner. Les contrats protégés du rapport priment dans chaque plage. Les titres servent de repères lors du déplacement des lignes.

## Commandes

| Fichier | Lignes de prose à examiner | Conserver ou contrôler |
|---|---|
| `skills/annuler/SKILL.md` | 7–95 | En-tête 1–6 · Chargement 96–100 · Contexte hors permissions 16, 98, 100 |
| `skills/audit-website/SKILL.md` | 9–81 | En-tête 1–8 · Chargement 82–86 · Contexte hors permissions 18, 84, 86 |
| `skills/auto-fix/SKILL.md` | 7–97 | En-tête 1–6 · Chargement 98–102 · Contexte hors permissions 18, 100, 102 · Responsabilités dès 29 |
| `skills/brainstorm/SKILL.md` | 7–119 | En-tête 1–6 · Chargement 120–124 · Contexte hors permissions 22, 122, 124 · Responsabilités dès 86 |
| `skills/cicd/SKILL.md` | 7–108 | En-tête 1–6 · Chargement 109–113 · Contexte hors permissions 18, 111, 113 |
| `skills/commit/SKILL.md` | 8–114 | En-tête 1–7 · Chargement 115–121 · Contexte hors permissions 17, 117, 119, 121 |
| `skills/deploy/SKILL.md` | 7–87 | En-tête 1–6 · Chargement 88–92 · Contexte hors permissions 19, 52, 53, 90, 92 |
| `skills/explain/SKILL.md` | 7–60 | En-tête 1–6 · Chargement 61–65 · Contexte hors permissions 16, 63, 65 |
| `skills/fix/SKILL.md` | 7–108 | En-tête 1–6 · Chargement 109–115 · Contexte hors permissions 18, 111, 113, 115 · Responsabilités dès 26 |
| `skills/get-help/SKILL.md` | 7–70 | En-tête 1–6 · Chargement 71–75 · Contexte hors permissions 16, 73, 75 · Responsabilités dès 26 |
| `skills/guide/SKILL.md` | 9–60 | En-tête 1–8 · Chargement 61–65 · Contexte hors permissions 23, 63, 65 |
| `skills/implement/SKILL.md` | 8–112 | En-tête 1–7 · Chargement 113–119 · Contexte hors permissions 17, 83, 115, 117, 119 · Responsabilités dès 49 |
| `skills/init/SKILL.md` | 8–137 | En-tête 1–7 · Chargement 138–142 · Contexte hors permissions 23, 140, 142 |
| `skills/learn/SKILL.md` | 7–82 | En-tête 1–6 · Chargement 83–87 · Contexte hors permissions 16, 85, 87 · Responsabilités dès 39 |
| `skills/memory/SKILL.md` | 9–111 | En-tête 1–8 · Chargement 112–116 · Contexte hors permissions 20, 114, 116 · Responsabilités dès 38 |
| `skills/nouveau/SKILL.md` | 8–125 | En-tête 1–7 · Chargement 126–132 · Contexte hors permissions 19, 128, 130, 132 |
| `skills/overview/SKILL.md` | 9–51 | En-tête 1–8 · Chargement 52–56 · Contexte hors permissions 18, 54, 56 |
| `skills/perf/SKILL.md` | 7–122 | En-tête 1–6 · Chargement 123–129 · Contexte hors permissions 16, 125, 127, 129 |
| `skills/plan/SKILL.md` | 7–69 | En-tête 1–6 · Chargement 70–78 · Contexte hors permissions 16, 72, 74, 76, 78 |
| `skills/pr/SKILL.md` | 8–102 | En-tête 1–7 · Chargement 103–107 · Contexte hors permissions 17, 105, 107 |
| `skills/prd/SKILL.md` | 6–76 | En-tête 1–5 · Chargement 77–81 · Contexte hors permissions 17, 79, 81 |
| `skills/rediger/SKILL.md` | 7–70 | En-tête 1–6 · Chargement 71–75 · Contexte hors permissions 16, 73, 75 · Responsabilités dès 26 |
| `skills/refine/SKILL.md` | 7–100 | En-tête 1–6 · Chargement 101–107 · Contexte hors permissions 16, 103, 105, 107 |
| `skills/review/SKILL.md` | 7–86 | En-tête 1–6 · Chargement 87–93 · Contexte hors permissions 16, 89, 91, 93 · Responsabilités dès 28 |
| `skills/search-console/SKILL.md` | 7–82 | En-tête 1–6 · Chargement 83–89 · Contexte hors permissions 16, 85, 87, 89 |
| `skills/secrets/SKILL.md` | 7–86 | En-tête 1–6 · Chargement 87–93 · Contexte hors permissions 16, 89, 91, 93 |
| `skills/security/SKILL.md` | 7–91 | En-tête 1–6 · Chargement 92–96 · Contexte hors permissions 16, 94, 96 · Responsabilités dès 35 |
| `skills/seo/SKILL.md` | 7–108 | En-tête 1–6 · Chargement 109–115 · Contexte hors permissions 18, 111, 113, 115 |
| `skills/spec/SKILL.md` | 7–100 | En-tête 1–6 · Chargement 101–107 · Contexte hors permissions 16, 103, 105, 107 |
| `skills/spirc/SKILL.md` | 8–208 | En-tête 1–7 · Chargement 209–215 · Contexte hors permissions 26, 28, 211, 213, 215 · Responsabilités dès 73 |
| `skills/status/SKILL.md` | 9–94 | En-tête 1–8 · Chargement 95–99 · Contexte hors permissions 18, 97, 99 |
| `skills/tech/SKILL.md` | 7–142 | En-tête 1–6 · Chargement 143–147 · Contexte hors permissions 23, 25, 94, 145, 147 · Responsabilités dès 40 |
| `skills/test/SKILL.md` | 7–82 | En-tête 1–6 · Chargement 83–87 · Contexte hors permissions 21, 85, 87 · Responsabilités dès 33 |
| `skills/ui/SKILL.md` | 7–153 | En-tête 1–6 · Chargement 154–158 · Contexte hors permissions 16, 18, 156, 158 · Responsabilités dès 39 |
| `skills/us/SKILL.md` | 6–70 | En-tête 1–5 · Chargement 71–75 · Contexte hors permissions 16, 73, 75 |

35 fichiers · 374836 caractères, en comptant les sauts de ligne normalisés en LF.

## Références propres aux commandes

| Fichier | Lignes de prose à examiner | Conserver ou contrôler |
|---|---|
| `skills/deploy/references/premiere.md` | 1–31 | Vérifier le déclencheur dans deploy/SKILL.md · Sections 7, 11, 29 |
| `skills/deploy/references/production.md` | 1–19 | Vérifier le déclencheur dans deploy/SKILL.md |
| `skills/deploy/references/variables.md` | 1–8 | Vérifier le déclencheur dans deploy/SKILL.md |
| `skills/fix/references/en-ligne.md` | 1–40 | Vérifier le déclencheur dans fix/SKILL.md · Sections 7, 15, 21, 27, 35 |
| `skills/fix/references/test-regression.md` | 1–27 | Vérifier le déclencheur dans fix/SKILL.md · Sections 5, 13, 25 |
| `skills/init/references/controles.md` | 1–11 | Vérifier le déclencheur dans init/SKILL.md |
| `skills/learn/references/pedagogie.md` | 1–119 | Vérifier le déclencheur dans learn/SKILL.md · Sections 5, 11, 23, 31, 41, 56, 100, 106, 112 |
| `skills/memory/references/controle-archive.md` | 1–5 | Vérifier le déclencheur dans memory/SKILL.md |
| `skills/overview/references/format.md` | 1–41 | Vérifier le déclencheur dans overview/SKILL.md · Sections 5, 25, 31, 37 |
| `skills/overview/references/redaction.md` | 1–55 | Vérifier le déclencheur dans overview/SKILL.md · Sections 5, 13, 28, 50 |
| `skills/perf/references/ci-vitesse.md` | 1–8 | Vérifier le déclencheur dans perf/SKILL.md |
| `skills/perf/references/cle.md` | 1–23 | Vérifier le déclencheur dans perf/SKILL.md |
| `skills/perf/references/code.md` | 1–58 | Vérifier le déclencheur dans perf/SKILL.md · Sections 7, 16, 22, 33, 51 |
| `skills/perf/references/performance.md` | 1–137 | Vérifier le déclencheur dans perf/SKILL.md · Sections 5, 21, 38, 52, 70, 101, 116, 129 |
| `skills/plan/references/decoupage.md` | 1–23 | Vérifier le déclencheur dans plan/SKILL.md |
| `skills/rediger/references/regles.md` | 1–41 | Vérifier le déclencheur dans rediger/SKILL.md · Sections 5, 14, 18, 27, 39 |
| `skills/search-console/references/relier.md` | 1–84 | Vérifier le déclencheur dans search-console/SKILL.md · Sections 5, 13, 23, 30, 36, 42, 48, 74, 80 |
| `skills/search-console/references/search-console.md` | 1–128 | Vérifier le déclencheur dans search-console/SKILL.md · Sections 7, 18, 50, 65, 84, 96, 101, 117, 123 |
| `skills/secrets/references/fuite.md` | 1–64 | Vérifier le déclencheur dans secrets/SKILL.md · Sections 7, 21, 33, 48, 61 |
| `skills/security/references/entetes.md` | 1–91 | Vérifier le déclencheur dans security/SKILL.md · Sections 7, 30, 36, 73, 81 |
| `skills/security/references/preparer.md` | 1–89 | Vérifier le déclencheur dans security/SKILL.md · Sections 7, 18, 51, 79 |
| `skills/security/references/rapide.md` | 1–70 | Vérifier le déclencheur dans security/SKILL.md · Sections 9, 16, 22, 28, 34, 40, 45, 50 |
| `skills/seo/references/ia.md` | 1–86 | Vérifier le déclencheur dans seo/SKILL.md · Sections 5, 13, 24, 41, 51, 55, 61, 67, 84 |
| `skills/seo/references/lancer.md` | 1–38 | Vérifier le déclencheur dans seo/SKILL.md · Sections 5, 11, 17, 24, 29, 36 |
| `skills/seo/references/regles.md` | 1–114 | Vérifier le déclencheur dans seo/SKILL.md · Sections 5, 18, 26, 53, 72, 97, 107 |
| `skills/seo/references/textes.md` | 1–51 | Vérifier le déclencheur dans seo/SKILL.md · Sections 5, 15, 24, 34, 40, 48 |
| `skills/spec/references/presentation.md` | 1–16 | Vérifier le déclencheur dans spec/SKILL.md |
| `skills/spec/references/zones-d-ombre.md` | 1–11 | Vérifier le déclencheur dans spec/SKILL.md |
| `skills/spirc/references/analyser.md` | 1–13 | Vérifier le déclencheur dans spirc/SKILL.md |
| `skills/spirc/references/examen-us.md` | 1–14 | Vérifier le déclencheur dans spirc/SKILL.md |
| `skills/spirc/references/fin.md` | 1–38 | Vérifier le déclencheur dans spirc/SKILL.md · Sections 5, 22 |
| `skills/spirc/references/serie.md` | 1–63 | Vérifier le déclencheur dans spirc/SKILL.md · Sections 5, 11, 19, 34, 44, 53 |
| `skills/status/references/ligne.md` | 1–9 | Vérifier le déclencheur dans status/SKILL.md |
| `skills/tech/references/choix-techniques.md` | 1–100 | Vérifier le déclencheur dans tech/SKILL.md · Sections 5, 13, 17, 33, 48, 57, 77, 89, 94, 98 |
| `skills/tech/references/code-existant.md` | 1–40 | Vérifier le déclencheur dans tech/SKILL.md · Sections 5, 19, 23, 28 |
| `skills/ui/references/anti-patterns.md` | 1–64 | Vérifier le déclencheur dans ui/SKILL.md |
| `skills/ui/references/audit-ecran.md` | 1–51 | Vérifier le déclencheur dans ui/SKILL.md · Sections 5, 13, 25, 35, 41, 49 |
| `skills/ui/references/composition.md` | 1–58 | Vérifier le déclencheur dans ui/SKILL.md · Sections 5, 16, 34, 43, 49, 54 |
| `skills/ui/references/coquille.md` | 1–24 | Vérifier le déclencheur dans ui/SKILL.md · Sections 5, 14, 22 |
| `skills/ui/references/critique-maquette.md` | 1–33 | Vérifier le déclencheur dans ui/SKILL.md · Sections 5, 11, 19, 25 |
| `skills/ui/references/directions.md` | 1–103 | Vérifier le déclencheur dans ui/SKILL.md · Sections 5, 15, 29, 44, 59, 74, 90 |
| `skills/ui/references/heuristiques.md` | 1–118 | Vérifier le déclencheur dans ui/SKILL.md · Sections 5, 53, 116 |
| `skills/ui/references/motifs.md` | 1–78 | Vérifier le déclencheur dans ui/SKILL.md · Sections 5, 12, 22, 28, 37, 41, 48, 62, 74 |
| `skills/ui/references/registres.md` | 1–58 | Vérifier le déclencheur dans ui/SKILL.md · Sections 7, 28, 42 |
| `skills/ui/references/regles-ui.md` | 1–128 | Vérifier le déclencheur dans ui/SKILL.md · Sections 5, 29, 45, 57, 69, 80, 104, 116, 125 |
| `skills/us/references/regles-us.md` | 1–42 | Vérifier le déclencheur dans us/SKILL.md · Sections 3, 16, 27, 32, 36 |

46 fichiers · 250795 caractères, en comptant les sauts de ligne normalisés en LF.

## Références partagées

| Fichier | Lignes de prose à examiner | Conserver ou contrôler |
|---|---|
| `references/audit-fin.md` | 1–65 | Règles, exceptions et libellés cités · Sections 11, 17, 23, 31, 39, 43, 61 |
| `references/autorisations.md` | 1–9 | Règles, exceptions et libellés cités |
| `references/checklist-securite.md` | 1–92 | Règles, exceptions et libellés cités · Sections 7, 14, 19, 26, 31, 39, 44, 49, 55, 61, 66, 70, 73, 82 |
| `references/controles-proposes.md` | 1–29 | Règles, exceptions et libellés cités · Sections 12, 23, 27 |
| `references/cycle.md` | 1–15 | Règles, exceptions et libellés cités |
| `references/deleguer.md` | 1–26 | Règles, exceptions et libellés cités · Sections 5, 19 |
| `references/depot-distant.md` | 1–33 | Règles, exceptions et libellés cités · Sections 7 |
| `references/documents-depart.md` | 1–31 | Règles, exceptions et libellés cités · Sections 5, 12, 24 |
| `references/envoi.md` | 1–38 | Règles, exceptions et libellés cités · Sections 5, 23, 33 |
| `references/examen.md` | 1–50 | Règles, exceptions et libellés cités · Sections 7, 11, 25, 40, 48 |
| `references/fichiers-projet.md` | 1–43 | Règles, exceptions et libellés cités |
| `references/fidelite-maquette.md` | 1–29 | Règles, exceptions et libellés cités · Sections 5, 17, 24 |
| `references/gestes.md` | 1–48 | Règles, exceptions et libellés cités · Sections 5, 10, 20, 33 |
| `references/git.md` | 1–91 | Règles, exceptions et libellés cités · Sections 5, 11, 47, 56, 62, 81, 89 |
| `references/memoire.md` | 1–69 | Règles, exceptions et libellés cités · Sections 5, 15, 30, 41, 55 |
| `references/ouvrir-page.md` | 1–8 | Règles, exceptions et libellés cités |
| `references/preparer-projet.md` | 1–21 | Règles, exceptions et libellés cités |
| `references/qualite/clean-code.md` | 1–227 | Titres, identifiants et listes de contrôle · Sections 5, 28, 35, 44, 53, 101, 130, 138, 144, 152, 160, 168, 176, 183, 188, 194, 198 |
| `references/qualite/code-concepts.md` | 6–342 | En-tête 1–5 · Titres, identifiants et listes de contrôle |
| `references/qualite/composants.md` | 1–135 | Titres, identifiants et listes de contrôle · Sections 5, 20, 35, 44, 53, 60, 64, 68, 76, 89, 97, 106, 114, 121 |
| `references/qualite/experience.md` | 1–99 | Titres, identifiants et listes de contrôle · Sections 7, 22, 31, 40, 48, 60, 70, 80, 89 |
| `references/qualite/organisation.md` | 1–193 | Titres, identifiants et listes de contrôle · Sections 5, 16, 49, 69, 90, 152, 175, 182, 186 |
| `references/qualite/README.md` | 1–20 | Sommaire et aiguillage · Titres, identifiants et listes de contrôle |
| `references/qualite/securite-code.md` | 1–172 | Titres, identifiants et listes de contrôle · Sections 5, 13, 25, 37, 44, 48, 56, 66, 77, 85, 95, 101, 116, 124, 130, 157 |
| `references/raisonnement.md` | 1–49 | Règles, exceptions et libellés cités · Sections 7, 17, 25, 34, 42 |
| `references/readme-images.md` | 1–9 | Règles, exceptions et libellés cités |
| `references/readme-projet.md` | 1–109 | Règles, exceptions et libellés cités · Sections 5, 22, 26, 30, 51, 59, 63, 68, 78, 88, 92 |
| `references/regles-communes.md` | 1–92 | Règles, exceptions et libellés cités · Sections 5, 30, 42, 65, 90 |
| `references/regles-controlees.md` | 1–21 | Règles, exceptions et libellés cités |
| `references/regles-realisation.md` | 1–23 | Règles, exceptions et libellés cités · Sections 5, 10 |
| `references/regles-relecture.md` | 1–18 | Règles, exceptions et libellés cités |
| `references/regles-taches.md` | 1–13 | Règles, exceptions et libellés cités |
| `references/secrets/sans-conversation.md` | 1–41 | Règles, exceptions et libellés cités · Sections 7, 21, 29, 37 |
| `references/tests/bout-en-bout.md` | 1–66 | Titres, identifiants et listes de contrôle · Sections 5, 11, 20, 48, 55, 59 |
| `references/tests/cas-limites.md` | 1–36 | Titres, identifiants et listes de contrôle · Sections 7, 18, 31 |
| `references/tests/ecrire-un-test.md` | 1–199 | Titres, identifiants et listes de contrôle · Sections 5, 15, 22, 30, 65, 79, 102, 109, 137, 144, 156, 169, 190 |
| `references/tests/gherkin.md` | 1–108 | Titres, identifiants et listes de contrôle · Sections 7, 21, 31, 42, 55, 92 |
| `references/tests/integration.md` | 1–66 | Titres, identifiants et listes de contrôle · Sections 5, 10, 22, 56, 60 |
| `references/tests/README.md` | 1–23 | Sommaire et aiguillage · Titres, identifiants et listes de contrôle |
| `references/tests/strategie.md` | 1–64 | Titres, identifiants et listes de contrôle · Sections 5, 14, 40, 53 |
| `references/tests/tdd.md` | 1–70 | Titres, identifiants et listes de contrôle · Sections 5, 15, 41, 53, 66 |
| `references/tests/test-manuel.md` | 1–92 | Titres, identifiants et listes de contrôle · Sections 5, 18, 68, 80 |
| `references/tests/unitaires.md` | 1–80 | Titres, identifiants et listes de contrôle · Sections 5, 11, 23, 56, 71, 75 |
| `references/tests-automatiques.md` | 1–48 | Règles, exceptions et libellés cités · Sections 5, 17, 28, 40 |
| `references/tests-dabord.md` | 1–60 | Règles, exceptions et libellés cités · Sections 7, 20, 54 |
| `references/travail-sobre.md` | 1–11 | Règles, exceptions et libellés cités |
| `references/worktree-dossier.md` | 1–41 | Règles, exceptions et libellés cités · Sections 5, 24 |
| `references/worktree.md` | 1–32 | Règles, exceptions et libellés cités · Sections 7, 20 |

48 fichiers · 300812 caractères, en comptant les sauts de ligne normalisés en LF.

## Agents à traiter séparément

| Fichier | Lignes de prose à examiner | Conserver ou contrôler |
|---|---|
| `agents/designer.md` | 7–72 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 11, 21, 36, 40, 64 |
| `agents/explorer.md` | 7–59 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 11, 20, 24, 34, 39, 42, 45, 48, 51, 54, 57 |
| `agents/fixer.md` | 7–64 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 10, 14, 27, 31, 41, 48, 53, 56, 59, 62 |
| `agents/implementer.md` | 7–97 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 11, 22, 39, 43, 64, 71, 74, 78, 81, 84, 87, 90, 96 |
| `agents/memory-compactor.md` | 7–57 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 11, 22, 26, 40, 46, 49, 52, 55 |
| `agents/perf-auditor.md` | 8–52 | En-tête 1–7 · Délégation, limites et compte rendu FR · Sections 12, 20, 24, 28, 35, 40, 43, 47, 50 |
| `agents/redacteur.md` | 7–26 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 10, 14, 24 |
| `agents/reviewer.md` | 8–88 | En-tête 1–7 · Délégation, limites et compte rendu FR · Sections 12, 23, 27, 31, 48, 61, 68, 74, 77, 80, 83, 86 |
| `agents/security-auditor.md` | 8–79 | En-tête 1–7 · Délégation, limites et compte rendu FR · Sections 12, 24, 28, 39, 59, 65, 71, 75 |
| `agents/simplicity-reviewer.md` | 8–67 | En-tête 1–7 · Délégation, limites et compte rendu FR · Sections 12, 22, 26, 30, 51, 56, 60, 63 |
| `agents/test-runner.md` | 7–82 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 11, 21, 29, 33, 53, 60, 63, 69, 72, 75, 80 |
| `agents/test-writer.md` | 7–85 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 11, 24, 35, 39, 58, 63, 66, 70, 73, 76, 79, 82 |
| `agents/ui-critic.md` | 7–71 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 11, 21, 33, 37, 57 |
| `agents/ui-juge.md` | 7–53 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 11, 21, 25, 35 |
| `agents/ux-reviewer.md` | 8–64 | En-tête 1–7 · Délégation, limites et compte rendu FR · Sections 12, 23, 27, 31, 45, 50, 54, 57, 60 |
| `agents/verifier.md` | 7–84 | En-tête 1–6 · Délégation, limites et compte rendu FR · Sections 11, 21, 25, 29, 58, 65, 72, 75, 78 |

16 fichiers · 101513 caractères, en comptant les sauts de ligne normalisés en LF.
