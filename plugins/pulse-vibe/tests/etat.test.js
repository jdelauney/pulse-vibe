// Tests de `pulse-aidd etat` (scripts/etat.js) : la prochaine étape calculée à partir des fichiers du projet.
// Lancer : node --test plugins/pulse-vibe/tests/etat.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const ETAT = path.join(RACINE, "scripts", "etat.js");
const { lireFaits, decider, sortieIllisible } = require(ETAT);

// La ligne des commandes à proposer (décision 4), lue dans le modèle de CLAUDE.md pour rester alignée.
const LIGNE_COMMANDES = fs.readFileSync(path.join(RACINE, "templates", "CLAUDE.md"), "utf8").split("\n").find((l) => l.includes("/pulse:refine <US-XXX>"));
const CLAUDE = (options = {}) => `# TodoIt

## Résumé du projet

Ce projet suit la **méthode Pulse** (plugin \`pulse\`).

<!-- pulse_profil:debut -->
- **Niveau** : ${options.niveau || "Jamais programmé"}
- **Explications** : normales
<!-- pulse_profil:fin -->

## Stack technique

<!-- pulse_pile:debut -->
${options.pile || "Pile non choisie : lancer `/pulse:tech`."}
<!-- pulse_pile:fin -->

## Mémoire du projet

<!-- pulse_memoire:debut -->
<!-- pulse_memoire:fin -->

## Commandes

${LIGNE_COMMANDES}

## Adresses

- Dépôt distant : ${options.depot || "{{à compléter}}"}
- Site en ligne : ${options.site || "{{à compléter}}"}
`;

const PILE = "- **Pile** : HTML et JavaScript";

/** Un rapport de relecture (modèle « revue ») : verdict, et au besoin résultat du test par la personne et blocage. */
// Le modèle non rempli liste les trois résultats possibles : MODELE_TEST.
const MODELE_TEST = "✅ concluant | ❌ non concluant | ⏳ reporté au test groupé de fin de plan (mode autonome)";
const RAPPORT = (verdict, { test = "✅ concluant", blocage, verif = "✅ Prouvé", retest } = {}) => `# Revue – T2 – 2026-10-07

**Verdict** : ${verdict}
**Mode** : /pulse:review

## Vérification

- **Verdict** : ${verif}

## Constats

${blocage ? `**Blocage** : ${blocage}` : ""}

## Test par la personne

- **Date** : 2026-10-07
- **Résultat** : ${test}
${retest ? `- **Résultat** : ${retest}\n` : ""}`;
// Relecture de contrôle après un test ❌ (référence « Examiner une tâche », § 4) : la ligne « Résultat » revient au modèle,
// « Remarque » garde ce qui n'allait pas, et la relecture de contrôle porte la date du premier test.
const TEST_REMIS_AU_MODELE =
  RAPPORT("✅ Validé", { test: MODELE_TEST }) +
  "- **Remarque** : ❌ le bouton Ajouter ne fait rien\n\n## Relecture de contrôle\n\n- **Date** : 2026-10-07\n- **Verdict** : ✅ Validé\n";

const REFERENTIEL = `# User stories – TodoIt

> Priorités : **Indispensable** (la première version) · **Essentiel** · **Optionnel** · **En attente**.

## Ordre de réalisation

> D'abord ce dont les autres dépendent, puis par priorité.

US-002 → US-001 → US-003

---

## Groupe – Gérer les tâches (\`gerer-taches\`)

| ID | Titre | Acteur | Priorité | Taille | Dépend de | Fichier |
|---|---|---|---|---|---|---|
| US-001 | Créer une tâche | membre | Indispensable | S | — | [US-001-creer-tache.md](../aidd_docs/tasks/gerer-taches/US-001-creer-tache.md) |
| US-002 | Voir la liste | membre | Indispensable | S | — | [US-002-voir-liste.md](../aidd_docs/tasks/gerer-taches/US-002-voir-liste.md) |
| US-003 | Exporter la liste | membre | Essentiel | S | — | — (détaillée lors de sa spec) |
| US-004 | Partager | membre | En attente | S | — | — |
`;

const SPEC = (statut) => `# Spécification – TodoIt – US-001 Créer une tâche

> Une question sans réponse s'écrit \`TBD: <question précise>\` à l'endroit concerné.

**Statut** : ${statut}

## 1. Intention

- **Ce que l'utilisateur pourra faire** : créer une tâche
`;

const PLAN = (id, taches) => `# Plan – TodoIt – ${id} Titre

## Vue d'ensemble

- **US** : ${id} – Titre · **Groupe** : Gérer les tâches · **Priorité** : Indispensable

## Tâches

${taches}

## Journal

| Date | Tâche | Commit | Remarque |
|---|---|---|---|
`;

/** Un projet Pulse prêt (profil, mémoire branchée, secrets protégés), complété par `fichiers` ({ chemin: contenu }). */
function projet(fichiers = {}, options = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-etat-"));
  const tous = {
    "CLAUDE.md": CLAUDE(options),
    "aidd_docs/memory/project.md": "# Projet\n",
    "aidd_docs/memory/technical.md": "# Technique\n",
    "aidd_docs/memory/glossary.md": "# Glossaire\n",
    ".claude/settings.json": '{ "permissions": { "deny": ["Read(./.env)"], "allow": ["Bash(git commit -m *)"] } }\n',
    ...fichiers,
  };
  for (const [chemin, contenu] of Object.entries(tous)) {
    if (contenu === null) continue;
    const complet = path.join(d, chemin);
    fs.mkdirSync(path.dirname(complet), { recursive: true });
    if (contenu === "<dossier>") fs.mkdirSync(complet, { recursive: true });
    else fs.writeFileSync(complet, contenu);
  }
  return d;
}

/** Lance l'outil dans le projet et lit ses lignes « clé: valeur » (aussi : toutes les lignes). */
function etat(dossier, ...args) {
  const r = spawnSync(process.execPath, [ETAT, "--sans-git", "--aujourdhui", "2026-10-08", ...args], { cwd: dossier, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  const sortie = { aussi: [], brut: r.stdout };
  for (const ligne of r.stdout.trim().split("\n")) {
    const m = /^([a-z-]+): (.*)$/.exec(ligne);
    assert.ok(m, `ligne inattendue : ${ligne}`);
    if (m[1] === "aussi") sortie.aussi.push(m[2]);
    else sortie[m[1]] = m[2];
  }
  return sortie;
}

// Les documents de la méthode jusqu'au référentiel des user stories.
const AVANT_US = {
  "docs/brief.md": "# Brief\n",
  "docs/prd.md": "# PRD\n",
  "docs/technical.md": "# Technique\n",
  "docs/design.md": "# Design\n",
  "docs/user-stories.md": REFERENTIEL,
};
const PILE_CHOISIE = { pile: PILE };

test("dossier vide : préparer le projet (R2)", () => {
  const r = etat(projet({ "CLAUDE.md": null, "aidd_docs/memory/project.md": null, "aidd_docs/memory/technical.md": null, "aidd_docs/memory/glossary.md": null, ".claude/settings.json": null }));
  assert.strictEqual(r.prochaine, "/pulse:init");
  assert.strictEqual(r.regle, "R2");
  assert.strictEqual(r.fondation, "dossier");
  assert.deepStrictEqual(r.aussi, [], "pas d'alternative tant que le projet n'est pas préparé");
});

test("CLAUDE.md sans Pulse (R3), profil à préciser (R5) ; l'ancien format des documents n'est plus une étape", () => {
  assert.strictEqual(etat(projet({ "CLAUDE.md": "# Mon outil\n\nDes règles à moi.\n" })).regle, "R3");
  // Décision 6 : la réorganisation de l'ancien format est retirée d'init ; ces fichiers ne bloquent plus le parcours.
  const ancien = etat(projet({ "docs/specs/creer.md": "# Spec\n", "docs/plan.md": "# Plan\n" }));
  assert.deepStrictEqual([ancien.regle, ancien.prochaine, ancien.fondation], ["R9", "/pulse:brainstorm", undefined]);
  assert.ok(!("ancienFormat" in lireFaits(projet({ "docs/specs/creer.md": "# Spec\n" }), { git: false })), "plus de fait ancienFormat");
  const profil = etat(projet({}, { niveau: "à préciser" }));
  assert.deepStrictEqual([profil.regle, profil.fondation], ["R5", "profil"]);
});

test("mémoire non branchée (R6) et pile incohérente avec docs/technical.md (R8)", () => {
  const memoire = etat(projet({ "aidd_docs/memory/glossary.md": null }));
  assert.deepStrictEqual([memoire.regle, memoire.prochaine, memoire.fondation], ["R6", "/pulse:memory creer", "memoire"]);
  const pile = etat(projet({ "docs/technical.md": "# Technique\n" }));
  assert.deepStrictEqual([pile.regle, pile.prochaine, pile.fondation], ["R8", "/pulse:tech", "pile"]);
});

test("travail en cours : reprendre la décision en attente, d'abord (R1)", () => {
  const attente = `# Travail en cours

- **Commande** : \`/pulse:prd\`
- **Étape** : ronde 2
- **Mis à jour le** : 2026-10-07 18:00
- **Pour reprendre** : \`/pulse:prd\`
`;
  const r = etat(projet({ "aidd_docs/tasks/in-progress.md": attente }));
  assert.deepStrictEqual([r.regle, r.prochaine, r.attente], ["R1", "/pulse:prd", "ronde 2"]);
  assert.strictEqual(r.ancien, undefined);
  const vieux = etat(projet({ "aidd_docs/tasks/in-progress.md": attente.replace("2026-10-07", "2026-09-01") }));
  assert.strictEqual(vieux.ancien, "oui");
  assert.match(vieux.raison, /pulse-aidd travail-fini/);
  const worktree = etat(projet({ ".claude/worktrees/us-001-creer-tache/aidd_docs/tasks/in-progress.md": attente }));
  assert.deepStrictEqual([worktree.regle, worktree.dossier], ["R1", ".claude/worktrees/us-001-creer-tache"]);
});

test("travail en cours : une reprise d'implement sans tâche conseille spirc, avec une tâche elle reste", () => {
  const attente = (reprise) => `# Travail en cours

- **Commande** : \`/pulse:implement\`
- **Étape** : test manuel
- **Mis à jour le** : 2026-10-07 18:00
- **Pour reprendre** : \`${reprise}\`
`;
  const sans = etat(projet({ "aidd_docs/tasks/in-progress.md": attente("/pulse:implement US-002") }));
  assert.deepStrictEqual([sans.regle, sans.prochaine], ["R1", "/pulse:spirc US-002"]);
  const avec = etat(projet({ "aidd_docs/tasks/in-progress.md": attente("/pulse:implement US-002 T3") }));
  assert.deepStrictEqual([avec.regle, avec.prochaine], ["R1", "/pulse:implement US-002 T3"]);
  // Les options (-d, -t…) ne cachent pas l'absence de tâche ; -s, propre à implement, n'est pas repris.
  const options = etat(projet({ "aidd_docs/tasks/in-progress.md": attente("/pulse:implement -dt US-002") }));
  assert.deepStrictEqual([options.regle, options.prochaine], ["R1", "/pulse:spirc -dt US-002"]);
  const coulisse = etat(projet({ "aidd_docs/tasks/in-progress.md": attente("/pulse:implement -s US-002") }));
  assert.strictEqual(coulisse.prochaine, "/pulse:spirc US-002");
  const optionsEtTache = etat(projet({ "aidd_docs/tasks/in-progress.md": attente("/pulse:implement -d US-002 T3") }));
  assert.strictEqual(optionsEtTache.prochaine, "/pulse:implement -d US-002 T3");
});

test("travail en cours : une ancienne note de /pulse:express (renommée) se reprend avec /pulse:nouveau", () => {
  const attente = (commande, reprise) => `# Travail en cours

- **Commande** : \`${commande}\`
- **Étape** : 6. Les choix techniques
- **Mis à jour le** : 2026-10-07 18:00
- **Pour reprendre** : ${reprise}
`;
  const avec = etat(projet({ "aidd_docs/tasks/in-progress.md": attente("/pulse:express", "`/pulse:express docs/depart/`") }));
  assert.deepStrictEqual([avec.regle, avec.prochaine], ["R1", "/pulse:nouveau docs/depart/"]);
  const sans = etat(projet({ "aidd_docs/tasks/in-progress.md": attente("/pulse:express", "") }));
  assert.deepStrictEqual([sans.regle, sans.prochaine], ["R1", "/pulse:nouveau"]);
  const actuelle = etat(projet({ "aidd_docs/tasks/in-progress.md": attente("/pulse:nouveau", "`/pulse:nouveau`") }));
  assert.strictEqual(actuelle.prochaine, "/pulse:nouveau");
});

test("projet neuf : raconter l'idée, ou démarrer vite (R9)", () => {
  const r = etat(projet());
  assert.deepStrictEqual([r.regle, r.prochaine], ["R9", "/pulse:brainstorm"]);
  assert.match(r.aussi[0], /^\/pulse:nouveau — /);
  assert.ok(!r.aussi.some((a) => /^\/pulse:init — (relier|régler|protéger)/.test(a)), "autorisations et dépôt distant : une fois la pile choisie");
  assert.strictEqual(r.etapes, "brief=a-faire prd=a-faire technique=a-faire design=facultatif us=a-faire spec=a-faire plan=a-faire realisation=a-faire en-ligne=non");
  assert.strictEqual(r.mvp, "0/0");
});

test("documents de cadrage : PRD (R10), outils (R11), identité facultative puis user stories (R12)", () => {
  assert.strictEqual(etat(projet({ "docs/brief.md": "# Brief\n" })).prochaine, "/pulse:prd");
  assert.strictEqual(etat(projet({ "docs/brief.md": "x", "docs/prd.md": "x" })).prochaine, "/pulse:tech");
  const identite = etat(projet({ "docs/brief.md": "x", "docs/prd.md": "x", "docs/technical.md": "x" }, PILE_CHOISIE));
  assert.deepStrictEqual([identite.regle, identite.prochaine], ["R12", "/pulse:ui identite"]);
  assert.match(identite.aussi[0], /^\/pulse:us — /);
  const us = etat(projet({ "docs/brief.md": "x", "docs/prd.md": "x", "docs/technical.md": "x", "docs/design.md": "x" }, PILE_CHOISIE));
  assert.deepStrictEqual([us.regle, us.prochaine], ["R12", "/pulse:us"]);
});

test("specs : la première US Indispensable de l'ordre de réalisation (R20), un brouillon d'abord (R17)", () => {
  const r = etat(projet(AVANT_US, PILE_CHOISIE));
  assert.deepStrictEqual([r.regle, r.prochaine], ["R20", "/pulse:spec US-002"], "US-002 vient avant US-001 dans l'ordre de réalisation");
  assert.match(r.aussi[0], /^\/pulse:spirc version — /, "deux US Indispensables sans spec : la série est proposée");
  const une = etat(projet({ ...AVANT_US, "aidd_docs/tasks/gerer-taches/SPEC-US-002-voir-liste.md": SPEC("verrouillée le 2026-10-08"), "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md": PLAN("US-002", "- [x] **T1 – Voir** · US-002") }, PILE_CHOISIE));
  assert.deepStrictEqual([une.regle, une.prochaine], ["R20", "/pulse:spec US-001"]);
  assert.ok(!une.aussi.some((a) => a.startsWith("/pulse:spirc version")), "une seule US restante : pas de série");
  const brouillon = etat(projet({ ...AVANT_US, "aidd_docs/tasks/gerer-taches/SPEC-US-001-creer-tache.md": SPEC("brouillon") }, PILE_CHOISIE));
  assert.deepStrictEqual([brouillon.regle, brouillon.prochaine], ["R17", "/pulse:spec US-001"]);
  const tbd = SPEC("verrouillée le 2026-10-08").replace("créer une tâche", "créer une tâche\n- TBD: combien de caractères au plus ?");
  assert.strictEqual(etat(projet({ ...AVANT_US, "aidd_docs/tasks/gerer-taches/SPEC-US-001-creer-tache.md": tbd }, PILE_CHOISIE)).regle, "R17");
});

test("le TBD cité dans l'en-tête du modèle de spec ne rend pas la spec brouillon (R18)", () => {
  const r = etat(projet({ ...AVANT_US, "aidd_docs/tasks/gerer-taches/SPEC-US-001-creer-tache.md": SPEC("verrouillée le 2026-10-08") }, PILE_CHOISIE));
  assert.deepStrictEqual([r.regle, r.prochaine], ["R18", "/pulse:plan US-001"]);
  assert.match(r.aussi[0], /^\/pulse:ui maquettes US-001 — /, "design.md présent, aucune maquette retenue");
  assert.match(r.etapes, /spec=en-cours plan=a-faire/);
  const avecMaquette = etat(projet({
    ...AVANT_US,
    "aidd_docs/tasks/gerer-taches/SPEC-US-001-creer-tache.md": SPEC("verrouillée le 2026-10-08"),
    "docs/design/maquettes/US-001-creer-tache/retenue": "<dossier>",
  }, PILE_CHOISIE));
  assert.ok(!avecMaquette.aussi.some((a) => a.startsWith("/pulse:ui maquettes")));
});

const SPECS_VALIDEES = {
  "aidd_docs/tasks/gerer-taches/SPEC-US-001-creer-tache.md": SPEC("verrouillée le 2026-10-08"),
  "aidd_docs/tasks/gerer-taches/SPEC-US-002-voir-liste.md": SPEC("verrouillée le 2026-10-08"),
};

test("tâche en cours : relecture et vérification (R14), puis enregistrement une fois relue (R13)", () => {
  const fichiers = {
    ...AVANT_US,
    ...SPECS_VALIDEES,
    "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md": PLAN("US-002", "- [x] **T1 – Afficher la page** · US-002\n- [~] **T2 – Voir la liste** · US-002"),
  };
  const r = etat(projet(fichiers, PILE_CHOISIE));
  assert.deepStrictEqual([r.regle, r.prochaine], ["R14", "/pulse:review T2"]);
  const relue = etat(projet({ ...fichiers, "aidd_docs/tasks/gerer-taches/revues/PLAN-SPEC-US-002-voir-liste/T2-2026-10-07.md": RAPPORT("✅ Validé") }, PILE_CHOISIE));
  assert.deepStrictEqual([relue.regle, relue.prochaine], ["R13", "/pulse:commit"]);
  const autre = etat(projet({ ...fichiers, "aidd_docs/tasks/gerer-taches/revues/PLAN-SPEC-US-002-voir-liste/T21-2026-10-07.md": RAPPORT("✅ Validé") }, PILE_CHOISIE));
  assert.strictEqual(autre.regle, "R14", "le rapport de T21 ne vaut pas pour T2");
});

test("spec validée sans plan avant les tâches restantes (R18), puis les tâches du MVP d'abord (R19)", () => {
  const plan2 = PLAN("US-002", "- [x] **T1 – Afficher la page** · US-002\n- [ ] **T2 – Voir la liste** · US-002");
  const r = etat(projet({ ...AVANT_US, ...SPECS_VALIDEES, "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md": plan2 }, PILE_CHOISIE));
  assert.deepStrictEqual([r.regle, r.prochaine], ["R18", "/pulse:plan US-001"]);
  const plan1 = PLAN("US-001", "- [ ] **T3 – Créer une tâche** · US-001\n- [ ] **T4 – Mettre en ligne la première version** · —");
  const taches = etat(projet({
    ...AVANT_US,
    ...SPECS_VALIDEES,
    "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md": plan2,
    "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-001-creer-tache.md": plan1,
  }, PILE_CHOISIE));
  assert.deepStrictEqual([taches.regle, taches.prochaine], ["R19", "/pulse:spirc US-002"]);
  assert.match(taches.aussi[0], /^\/pulse:implement US-002 T2 — /);
  assert.strictEqual(taches.mvp, "1/4");
  assert.match(taches.etapes, /plan=fait realisation=en-cours en-ligne=non/);
});

// Plans écrits avant pulse 0.38 : « Mettre en ligne le MVP » reste reconnu (un titre qui commence par « Mettre en ligne »).
test("MVP terminé : mise en ligne (R15), audit de sécurité une fois en ligne (R21), puis US suivante (R22)", () => {
  const fichiers = {
    ...AVANT_US,
    ...SPECS_VALIDEES,
    "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md": PLAN("US-002", "- [x] **T1 – Afficher la page** · US-002"),
    "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-001-creer-tache.md": PLAN("US-001", "- [x] **T2 – Créer une tâche** · US-001\n- [ ] **T3 – Mettre en ligne le MVP** · —"),
  };
  const horsLigne = etat(projet(fichiers, PILE_CHOISIE));
  assert.deepStrictEqual([horsLigne.regle, horsLigne.prochaine, horsLigne.mvp], ["R15", "/pulse:deploy", "2/3"]);
  assert.match(horsLigne.etapes, /realisation=fait en-ligne=non/);
  assert.match(horsLigne.raison, /la première version peut être mise en ligne/);
  const enLigne = { ...PILE_CHOISIE, site: "https://todoit.example.org", depot: "https://github.com/exemple/todoit" };
  const fini = { ...fichiers, "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-001-creer-tache.md": PLAN("US-001", "- [x] **T2 – Créer une tâche** · US-001\n- [x] **T3 – Mettre en ligne le MVP** · —") };
  const audit = etat(projet(fini, enLigne));
  assert.deepStrictEqual([audit.regle, audit.prochaine], ["R21", "/pulse:security"]);
  assert.match(audit.raison, /la première version est en ligne/);
  const suivante = etat(projet({ ...fini, "docs/securite.md": "# Sécurité\n" }, enLigne));
  assert.deepStrictEqual([suivante.regle, suivante.prochaine], ["R22", "/pulse:spec US-003"], "US-004 est « En attente » : jamais proposée");
  assert.ok(suivante.aussi.some((a) => a.startsWith("/pulse:cicd — ")), "dépôt relié, aucune CI");
  const aJour = etat(projet({ ...fini, "docs/securite.md": "x", "aidd_docs/tasks/partager/SPEC-US-003-exporter.md": SPEC("verrouillée le 2026-10-08"), "aidd_docs/tasks/partager/PLAN-SPEC-US-003-exporter.md": PLAN("US-003", "- [x] **T4 – Exporter** · US-003"), ".github/workflows/verifications.yml": "on: push\n" }, enLigne));
  assert.strictEqual(aJour.regle, "R23");
  assert.ok(!aJour.aussi.some((a) => a.startsWith("/pulse:cicd")), "une CI existe");
});

test("Git : dossier sans historique propre (R7), versions pas encore envoyées (R16)", () => {
  const dossier = projet(AVANT_US, PILE_CHOISIE);
  const faits = lireFaits(dossier, { git: false });
  assert.strictEqual(decider({ ...faits, git: { depot: false, commits: false, remote: false, avance: 0 } }).regle, "R7");
  assert.strictEqual(decider({ ...faits, git: { depot: true, commits: false, remote: false, avance: 0 } }).regle, "R7");
  const envoi = decider({ ...faits, git: { depot: true, commits: true, remote: true, avance: 2 } });
  assert.deepStrictEqual([envoi.regle, envoi.prochaine], ["R16", "/pulse:deploy"]);
  assert.strictEqual(decider({ ...faits, git: { depot: true, commits: true, remote: false, avance: 2 } }).regle, "R20", "sans dépôt distant, rien à envoyer");
});

test("Git réel : un dépôt propre au projet, avec un commit, ne bloque pas", { skip: spawnSync("git", ["--version"]).error ? "git absent" : false }, () => {
  const dossier = projet();
  const git = (...args) => spawnSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.org", ...args], { cwd: dossier, encoding: "utf8" });
  assert.strictEqual(git("init", "-q").status, 0);
  assert.strictEqual(git("commit", "-q", "--allow-empty", "-m", "init").status, 0);
  const r = spawnSync(process.execPath, [ETAT], { cwd: dossier, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^regle: R9$/m);
  const sansCommit = projet();
  spawnSync("git", ["init", "-q"], { cwd: sansCommit });
  assert.match(spawnSync(process.execPath, [ETAT], { cwd: sansCommit, encoding: "utf8" }).stdout, /^regle: R7$/m);
});

test("pulse-aidd etat relaie vers le script et figure dans l'aide", { skip: spawnSync("bash", ["--version"]).error ? "bash absent" : false }, () => {
  const outil = path.join(RACINE, "bin", "pulse-aidd").split(path.sep).join("/");
  const r = spawnSync("bash", [outil, "etat", "--sans-git"], { cwd: projet(), encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^prochaine: \/pulse:brainstorm$/m);
  assert.match(spawnSync("bash", [outil], { encoding: "utf8" }).stdout, /pulse-aidd etat /);
});

test("statut de tâche inconnu = à faire, plan sans tâche jamais terminé, décision vide sans « : » final", () => {
  const base = { ...AVANT_US, ...SPECS_VALIDEES, "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md": PLAN("US-002", "- [x] **T1 – Afficher la page** · US-002") };
  const inconnu = etat(projet({ ...base, "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-001-creer-tache.md": PLAN("US-001", "- [x] **T2 – Créer** · US-001\n- [!] **T3 – Valider** · US-001") }, PILE_CHOISIE));
  assert.deepStrictEqual([inconnu.regle, inconnu.prochaine], ["R19", "/pulse:spirc US-001"]);
  const vide = etat(projet({ ...base, "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-001-creer-tache.md": PLAN("US-001", "(rien)") }, PILE_CHOISIE));
  assert.notStrictEqual(vide.regle, "R15");
  const attente = etat(projet({ "aidd_docs/tasks/in-progress.md": "" }));
  assert.strictEqual(attente.regle, "R1");
  assert.doesNotMatch(attente.raison, /:\s*$/);
});

const REVUES = "aidd_docs/tasks/gerer-taches/revues/PLAN-SPEC-US-002-voir-liste";
const EN_COURS = {
  ...AVANT_US,
  ...SPECS_VALIDEES,
  "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md": PLAN("US-002", "- [x] **T1 – Afficher la page** · US-002\n- [~] **T2 – Voir la liste** · US-002"),
};

test("R13 seulement si la dernière relecture est validée ; sinon relire (R14) ou demander de l'aide", () => {
  const avec = (fichiers) => etat(projet({ ...EN_COURS, ...fichiers }, PILE_CHOISIE));
  const rapport = (nom) => `${REVUES}/${nom}.md`;
  const bloquant = avec({ [rapport("T2-2026-10-07")]: RAPPORT("⛔ Bloquant") });
  assert.deepStrictEqual([bloquant.regle, bloquant.prochaine], ["R14", "/pulse:review T2"]);
  assert.strictEqual(avec({ [rapport("T2-2026-10-07")]: RAPPORT("⚠️ À corriger") }).prochaine, "/pulse:review T2");
  assert.strictEqual(avec({ [rapport("T2-2026-10-07")]: RAPPORT("✅ Validé | ⚠️ À corriger | ⛔ Bloquant") }).prochaine, "/pulse:review T2", "modèle non rempli");
  assert.strictEqual(avec({ [rapport("T2-2026-10-07")]: "# Revue\n" }).prochaine, "/pulse:review T2", "rapport sans verdict");
  // le dernier rapport fait foi
  assert.strictEqual(avec({ [rapport("T2-2026-10-07")]: RAPPORT("⛔ Bloquant"), [rapport("T2-2026-10-08")]: RAPPORT("✅ Validé") }).regle, "R13");
  assert.strictEqual(avec({ [rapport("T2-2026-10-07")]: RAPPORT("✅ Validé"), [rapport("T2-2026-10-07-2")]: RAPPORT("⚠️ À corriger") }).prochaine, "/pulse:review T2");
  // test par la personne
  assert.strictEqual(avec({ [rapport("T2-2026-10-07")]: RAPPORT("✅ Validé", { test: "❌ non concluant" }) }).prochaine, "/pulse:review T2");
  assert.strictEqual(avec({ [rapport("T2-2026-10-07")]: RAPPORT("✅ Validé", { test: "⏳ reporté au test groupé de fin de plan (mode autonome)" }) }).regle, "R13");
  // bloquée après deux cycles
  const aide = avec({ [rapport("T2-2026-10-07")]: RAPPORT("⛔ Bloquant", { blocage: "persiste après 2 cycles : /pulse:get-help" }) });
  assert.deepStrictEqual([aide.regle, aide.prochaine], ["R14", "/pulse:get-help"]);
  assert.strictEqual(avec({ [rapport("T2-2026-10-07")]: RAPPORT("⛔ Bloquant", { blocage: "{{aucun | persiste après 2 cycles : /pulse:get-help}}" }) }).prochaine, "/pulse:review T2", "ligne du modèle non remplie");
});

test("projet existant : du code sans brief ni choix techniques, documenter l'existant (R8c) avant R9", () => {
  const codes = [{ "package.json": "{}" }, { "src/index.js": "x" }, { "app/page.tsx": "x" }, { "requirements.txt": "flask" }, { "composer.json": "{}" }, { Gemfile: "x" }, { "go.mod": "module x" }, { "Cargo.toml": "x" }, { "Api.csproj": "<Project/>" }, { "index.html": "<html>" }];
  for (const code of codes) {
    const r = etat(projet({ ...code, "aidd_docs/memory/project.md": "# {{NOM_DU_PROJET}}\n" }));
    assert.deepStrictEqual([r.regle, r.prochaine], ["R8c", "/pulse:tech"], Object.keys(code)[0]);
    assert.match(r.raison, /existant/);
  }
  // avec un brief, la suite normale s'applique
  assert.strictEqual(etat(projet({ "package.json": "{}", "docs/brief.md": "x" })).regle, "R10");
  assert.strictEqual(etat(projet()).regle, "R9");
});

test("projet existant après tech : noter les conventions propres au code (R8d), puis la suite normale", () => {
  const MEMOIRE_VIDE = "# Mémoire technique\n\n## Conventions propres au projet\n\n<!-- Une ligne par convention. -->\n\n## Pièges et leçons\n\n- Un piège déjà noté.\n";
  const OBSERVEE = "## Pile retenue\n\nProjet existant : pile observée\n";
  const existant = (fichiers) => etat(projet({ "package.json": "{}", "docs/technical.md": OBSERVEE, ...fichiers }, PILE_CHOISIE));
  const r = existant({ "aidd_docs/memory/technical.md": MEMOIRE_VIDE });
  assert.deepStrictEqual([r.regle, r.prochaine], ["R8d", "/pulse:memory creer"]);
  assert.match(r.raison, /conventions/);
  assert.ok(r.aussi.some((a) => a.startsWith("/pulse:prd — ")), "la personne peut passer directement au PRD");
  assert.strictEqual(existant({ "aidd_docs/memory/technical.md": "# Technique\n" }).regle, "R8d", "section absente : aucune convention notée");
  const remplie = MEMOIRE_VIDE.replace("<!-- Une ligne par convention. -->", "- Les prix sont stockés en centimes.");
  assert.strictEqual(existant({ "aidd_docs/memory/technical.md": remplie }).regle, "R10", "conventions notées : le périmètre ensuite");
  assert.strictEqual(existant({ "aidd_docs/memory/technical.md": MEMOIRE_VIDE, "docs/brief.md": "x" }).regle, "R10", "avec un brief, la suite normale");
  assert.strictEqual(etat(projet({ "docs/technical.md": "x", "aidd_docs/memory/technical.md": MEMOIRE_VIDE }, PILE_CHOISIE)).regle, "R10", "sans code, rien à observer");
  // Projet neuf : tech a choisi une pile puis posé le squelette (du code), sans brief : le périmètre d'abord.
  assert.strictEqual(existant({ "docs/technical.md": "## Pile retenue\n\n| Élément | Choix | Version |\n", "aidd_docs/memory/technical.md": MEMOIRE_VIDE }).regle, "R10", "projet neuf : pas de R8d");
  // Projet existant dont la pile change : tech garde le repère, R8d reste proposé.
  const change = "## Pile retenue\n\nProjet existant : pile observée, changement décidé\n\n| Élément | Choix | Version |\n";
  assert.strictEqual(existant({ "docs/technical.md": change, "aidd_docs/memory/technical.md": MEMOIRE_VIDE }).regle, "R8d", "changement décidé : R8d");
  // creer sans convention à noter l'écrit : R8d ne revient pas.
  const aucune = MEMOIRE_VIDE.replace("<!-- Une ligne par convention. -->", "- Aucune convention propre relevée (2026-10-25).");
  assert.strictEqual(existant({ "aidd_docs/memory/technical.md": aucune }).regle, "R10", "aucune convention relevée : la suite");
});

test("contrôles à remettre à jour : une ligne « aussi », jamais un blocage du parcours", () => {
  const modele = (fichiers, options) => etat(projet(fichiers, options));
  const MAJ = "/pulse:init — remettre les contrôles du projet à jour";
  const SANS_LIGNE = CLAUDE().replace(/\n## Commandes\n\n[^\n]*\n/, "\n## Commandes\n\n| Commande | Rôle |\n");
  const ancien = modele({ "CLAUDE.md": SANS_LIGNE });
  assert.deepStrictEqual([ancien.regle, ancien.prochaine, ancien.fondation], ["R9", "/pulse:brainstorm", undefined]);
  assert.ok(ancien.aussi.includes(MAJ), "CLAUDE.md sans la ligne des commandes à proposer (/pulse:status, /pulse:refine)");
  const a = (fichiers) => modele(fichiers).aussi.includes(MAJ);
  assert.ok(a({ "CLAUDE.md": SANS_LIGNE + "\n## Contraintes\n\n- Lancez `/pulse:refine` pour un plan.\n" }), "/pulse:refine hors de « Commandes » : la ligne manque");
  assert.ok(a({ "CLAUDE.md": CLAUDE().replace(/\n## Commandes\n\n[^\n]*\n/, "\n") }), "CLAUDE.md sans section « Commandes »");
  assert.ok(!a({ "CLAUDE.md": CLAUDE() }), "trame actuelle : rien à remettre à jour");
  // Décision 6 : la trame d'avant Pulse 0.39 et les anciennes lignes ne sont plus des signes.
  assert.ok(!a({ "CLAUDE.md": CLAUDE().replace("## Résumé du projet\n", "## Le projet\n") }), "trame d'avant « Résumé du projet » seule");
  assert.ok(!a({ "CLAUDE.md": CLAUDE().replace("Ce projet suit", "Projet AI-Driven : il suit") }), "ancien accueil seul");
  assert.ok(!a({ "CLAUDE.md": CLAUDE() + "\n- Commit et envoi vers le dépôt distant : uniquement sur demande.\n" }), "ancienne ligne d'envoi seule");
  assert.ok(a({ ".gitignore": ".env\n" }));
  assert.ok(a({ ".gitignore": ".env\naidd_docs/tasks/in-progress.md\naidd_docs/tasks/realisation.json\n" }), "sans le dossier des captures");
  assert.ok(a({ ".gitignore": ".env\naidd_docs/tasks/in-progress.md\naidd_docs/captures/\n" }), "sans le marqueur de réalisation");
  assert.ok(!a({ ".gitignore": ".env\naidd_docs/tasks/in-progress.md\naidd_docs/tasks/realisation.json\naidd_docs/captures/\n" }));
  const crochet = { "scripts/verifier.js": "x", ".git/hooks/pre-commit": "#!/bin/sh\nexit 0\n" };
  assert.ok(a(crochet));
  assert.ok(!a({ ...crochet, ".git/hooks/pre-commit": "# pulse-aidd: contrôle des secrets\nexec node \"$secours/pulse/verifier.js\" --index\n" }), "crochet à jour");
  assert.ok(a({ ...crochet, ".git/hooks/pre-commit": "# pulse-aidd: contrôle des secrets\n[ -f scripts/verifier.js ] || exit 0\n" }), "ancien crochet, sans copie de secours");
  // /pulse:init remplace aussi cet ancien crochet (installer-hook réécrit un crochet de Pulse) : référence « Remettre les contrôles du projet à jour ».
  const controles = fs.readFileSync(path.join(RACINE, "skills", "init", "references", "controles.md"), "utf8");
  assert.match(controles, /ou crochet de Pulse sans `pulse\/verifier\.js` \(ancien modèle[^)]*\) → `pulse-aidd installer-hook`/);
  // Un fait, un seul endroit : les signes vus par etat.js sont ceux de la référence (.gitignore, copies, crochet, CLAUDE.md), plus les notes du pack.
  for (const signe of ["`aidd_docs/tasks/in-progress.md`", "`aidd_docs/tasks/realisation.json`", "`aidd_docs/captures/`", "copie `ancienne`", "(`/pulse:status`, `/pulse:refine`)", "`pulse-aidd pile reference migrations.md`"])
    assert.ok(controles.includes(signe), `controles.md : ${signe}`);
  assert.ok(!a({ ...crochet, ".git/hooks/pre-commit": "#!/bin/sh\nnode scripts/verifier.js --index\n" }), "ligne ajoutée à la main");
  assert.ok(a({ "scripts/verifier.js": "x", ".git/hooks": "<dossier>" }), "crochet absent");
  assert.ok(!a({ ...crochet, ".git/config": "[core]\n\thooksPath = .husky\n" }), "Husky range ses contrôles ailleurs");
  assert.ok(!a({ "scripts/verifier.js": "x" }), "sans dépôt, pas de crochet à vérifier");
  // Une copie intacte d'un ancien contrôle des secrets (sans la partie « Scénarios ») est vue « ancienne » : à remettre à jour.
  const { empreinte } = require(path.join(RACINE, "scripts", "copies.js"));
  const modeleVerifier = fs.readFileSync(path.join(RACINE, "templates", "verifier.js"), "utf8").replace(/\r\n/g, "\n");
  const vieux = modeleVerifier.split("\n").filter((l) => !l.includes("Scénarios")).join("\n");
  assert.notStrictEqual(vieux, modeleVerifier, "le modèle a bien une partie « Scénarios »");
  const lignes = vieux.split("\n");
  lignes.splice(1, 0, `// pulse-copie: ${empreinte(vieux)}`);
  assert.ok(a({ "scripts/verifier.js": lignes.join("\n") }), "ancien verifier.js intact, sans « Scénarios »");
  // la décision en attente et les autres fondations gardent leur place
  assert.strictEqual(modele({ ".gitignore": ".env\n", "aidd_docs/tasks/in-progress.md": "" }).regle, "R1");
  assert.strictEqual(modele({ ".gitignore": ".env\n", "aidd_docs/memory/glossary.md": null }).regle, "R6");
});

test("contrôles à remettre à jour : un CLAUDE.md qui cite encore /pulse:express (renommée /pulse:nouveau)", () => {
  const MAJ = "/pulse:init — remettre les contrôles du projet à jour";
  // Phrase du profil posée par les modèles d'avant Pulse 0.52 (relecture finale de la phase 9, R-m3).
  const ANCIEN = CLAUDE().replace("## Commandes\n", "Rythme « rapide », posé par `/pulse:express`.\n\n## Commandes\n");
  const ancien = etat(projet({ "CLAUDE.md": ANCIEN }));
  assert.ok(ancien.aussi.includes(MAJ), ancien.brut);
  assert.deepStrictEqual([ancien.regle, ancien.prochaine], ["R9", "/pulse:brainstorm"], "une ligne « aussi », jamais un blocage");
  assert.ok(!etat(projet({ "CLAUDE.md": CLAUDE() })).aussi.includes(MAJ), "trame actuelle : rien à remettre à jour");
  // Un fait, un seul endroit : le signe et son geste sont dans la référence que /pulse:init applique.
  const controles = fs.readFileSync(path.join(RACINE, "skills", "init", "references", "controles.md"), "utf8");
  assert.match(controles, /`CLAUDE\.md` cite `\/pulse:express`[^\n]*→[^\n]*`pulse-aidd modele CLAUDE\.md`[^\n]*s'appelle maintenant `\/pulse:nouveau`/);
});

test("contrôles à remettre à jour : un README qui décrit la méthode au lieu de l'application", () => {
  const MAJ = "/pulse:init — remettre les contrôles du projet à jour";
  const a = (readme) => etat(projet({ "README.md": readme })).aussi.includes(MAJ);
  assert.ok(a("# Essai\n\nProjet construit avec la méthode Pulse (PulseIA).\n"));
  assert.ok(a("# Essai\n\n## Documents du projet\n\n| Document | Contenu |\n|---|---|\n| `aidd_docs/memory/project.md` | La mémoire |\n"));
  assert.ok(!a("# Essai\n\nUn carnet de réservations.\n\n## Fonctionnalités\n\n- **Réserver** : une table en deux gestes.\n"), "README de l'application");
  assert.ok(!a("# Essai\n\nMerci à la méthode Pulse, voir `aidd_docs/`.\n"), "une simple mention écrite par la personne");
  const controles = fs.readFileSync(path.join(RACINE, "skills", "init", "references", "controles.md"), "utf8");
  assert.match(controles, /`README\.md` décrit la méthode Pulse au lieu de l'application[^\n]*`pulse-aidd reference readme-projet\.md`/);
});

test("R13 lit le verdict du rapport à jour, pas le résultat d'origine du verifier", () => {
  const r = (opts, verdict = "✅ Validé") => etat(projet({ ...EN_COURS, [`${REVUES}/T2-2026-10-07.md`]: RAPPORT(verdict, opts) }, PILE_CHOISIE));
  assert.strictEqual(r({ verif: "❌ Échoue" }).regle, "R13", "verifier d'origine ❌, contrôle ✅ : le Verdict en tête fait foi");
  assert.strictEqual(r({}, "⚠️ À corriger, accepté par la personne").regle, "R13");
  assert.strictEqual(r({ test: "❌ non concluant", retest: "✅ concluant" }).regle, "R13", "dernier Résultat");
  assert.strictEqual(r({ test: "✅ concluant", retest: "❌ non concluant" }).prochaine, "/pulse:review T2");
  assert.strictEqual(r({}, "⚠️ À corriger").prochaine, "/pulse:review T2");
  assert.strictEqual(r({}, "⛔ Bloquant, accepté par la personne").prochaine, "/pulse:review T2");
});

test("état illisible (R0) : demander de l'aide, sans reboucler sur /pulse:status", () => {
  const lignes = sortieIllisible("EACCES").split("\n");
  assert.deepStrictEqual(lignes.map((l) => l.split(":")[0]), ["prochaine", "raison", "regle"]);
  assert.strictEqual(lignes[0], "prochaine: /pulse:get-help");
  assert.match(lignes[1], /n'a pas pu être lu \(EACCES\)/);
  assert.strictEqual(lignes[2], "regle: R0");
});

test("etat signale une option inconnue, avec la liste des options", () => {
  const r = spawnSync(process.execPath, [ETAT, "--sans-gti"], { cwd: os.tmpdir(), encoding: "utf8" });
  assert.strictEqual(r.status, 2);
  assert.match(r.stdout, /option inconnue « --sans-gti »/);
  assert.match(r.stdout, /--sans-git, --aujourdhui AAAA-MM-JJ/);
});

test("lireOptions : --sans-git et --aujourdhui", () => {
  const { lireOptions } = require(ETAT);
  assert.deepStrictEqual(lireOptions(["--sans-git", "--aujourdhui", "2026-10-08"]), { git: false, aujourdhui: Date.parse("2026-10-08T00:00:00Z") });
  assert.strictEqual(lireOptions([]).git, true);
  assert.throws(() => lireOptions(["--aujourdhui", "demain"]), /« --aujourdhui » attend une date AAAA-MM-JJ, reçu « demain »/);
  assert.throws(() => lireOptions(["--aujourdhui"]), /« --aujourdhui » attend une date AAAA-MM-JJ/);
  for (const jour of ["2026-02-31", "2026-13-01", "2025-02-29"]) assert.throws(() => lireOptions(["--aujourdhui", jour]), new RegExp(`attend une date AAAA-MM-JJ, reçu « ${jour} »`), jour);
  assert.strictEqual(lireOptions(["--aujourdhui", "2028-02-29"]).aujourdhui, Date.parse("2028-02-29T00:00:00Z"));
  const r = spawnSync(process.execPath, [ETAT, "--aujourdhui", "2026-02-31"], { cwd: os.tmpdir(), encoding: "utf8" });
  assert.strictEqual(r.status, 2);
});

test("relecture validée sans le test de la personne : relire reprend au test (R14), jamais l'enregistrement", () => {
  const avec = (opts, verdict = "✅ Validé") => etat(projet({ ...EN_COURS, [`${REVUES}/T2-2026-10-07.md`]: RAPPORT(verdict, opts) }, PILE_CHOISIE));
  for (const test of [MODELE_TEST, "", "{{✅ concluant | ❌ non concluant}}"]) {
    const r = avec({ test });
    assert.deepStrictEqual([r.regle, r.prochaine], ["R14", "/pulse:review T2"], `test « ${test} »`);
    assert.match(r.raison, /votre test manuel/);
  }
  assert.strictEqual(avec({ test: MODELE_TEST }, "⚠️ À corriger, accepté par la personne").prochaine, "/pulse:review T2");
  assert.strictEqual(avec({ test: "non concluant" }).prochaine, "/pulse:review T2", "« non concluant » sans emoji");
  assert.strictEqual(avec({ test: "❌ non concluant, accepté par la personne" }).regle, "R13", "test non concluant accepté");
  assert.strictEqual(avec({ test: "✅ OK" }).regle, "R13");
});

test("pulse-aidd revue <Tn> : dernière relecture, rapport et où reprendre", () => {
  const PLAN_T2 = "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md";
  const revue = (fichiers, id = "T2") => etat(projet({ ...EN_COURS, ...fichiers }, PILE_CHOISIE), "--revue", id);
  const sans = revue({});
  assert.deepStrictEqual([sans.tache, sans.statut, sans.plan, sans.etat, sans.rapport, sans.reprendre], ["T2", "en-cours", PLAN_T2, "absente", "aucun", "examen"]);
  const cas = [
    [RAPPORT("✅ Validé", { test: MODELE_TEST }), "a-tester", "test"],
    [RAPPORT("✅ Validé"), "validee", "commit"],
    [RAPPORT("✅ Validé", { test: "⏳ reporté au test groupé de fin de plan (mode autonome)" }), "validee", "commit"],
    [RAPPORT("⚠️ À corriger"), "a-corriger", "correction"],
    [RAPPORT("✅ Validé", { test: "❌ non concluant" }), "a-corriger", "correction"],
    [TEST_REMIS_AU_MODELE, "a-tester", "test"],
    [RAPPORT("⛔ Bloquant", { blocage: "persiste après 2 cycles : /pulse:get-help" }), "bloquee", "aide"],
  ];
  for (const [contenu, etatAttendu, reprendre] of cas) {
    const r = revue({ [`${REVUES}/T2-2026-10-07.md`]: contenu });
    assert.deepStrictEqual([r.etat, r.reprendre], [etatAttendu, reprendre], etatAttendu);
    assert.strictEqual(r.rapport, `${REVUES}/T2-2026-10-07.md`);
  }
  // le rapport le plus récent fait foi ; minuscules acceptées
  const deux = revue({ [`${REVUES}/T2-2026-10-07.md`]: RAPPORT("⚠️ À corriger"), [`${REVUES}/T2-2026-10-07-2.md`]: RAPPORT("✅ Validé", { test: MODELE_TEST }) }, "t2");
  assert.deepStrictEqual([deux.tache, deux.etat, deux.rapport], ["T2", "a-tester", `${REVUES}/T2-2026-10-07-2.md`]);
  // tâche inconnue ou absente : une réponse lisible, jamais une erreur
  const inconnue = revue({}, "T99");
  assert.deepStrictEqual([inconnue.tache, inconnue.etat, inconnue.reprendre], ["T99", "inconnue", "aucune"]);
  assert.strictEqual(etat(projet({}), "--revue").etat, "inconnue");
});

test("pulse-aidd revue <US-XXX> : la relecture de toute l'US (rythme rapide), rapport US-AAAA-MM-JJ.md", () => {
  const PLAN_US = "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md";
  const revue = (fichiers, id = "US-002") => etat(projet({ ...EN_COURS, ...fichiers }, PILE_CHOISIE), "--revue", id);
  const sans = revue({});
  assert.deepStrictEqual([sans.tache, sans.plan, sans.etat, sans.rapport, sans.reprendre], ["US-002", PLAN_US, "absente", "aucun", "examen"]);
  // Les rapports des tâches (T2-…) ne comptent pas pour l'US.
  assert.strictEqual(revue({ [`${REVUES}/T2-2026-10-07.md`]: RAPPORT("✅ Validé") }).reprendre, "examen");
  const aTester = revue({ [`${REVUES}/US-2026-10-07.md`]: RAPPORT("✅ Validé", { test: MODELE_TEST }) }, "us-2");
  assert.deepStrictEqual([aTester.etat, aTester.reprendre, aTester.rapport], ["a-tester", "test", `${REVUES}/US-2026-10-07.md`]);
  assert.strictEqual(revue({ [`${REVUES}/US-2026-10-07.md`]: RAPPORT("✅ Validé") }).reprendre, "commit");
  assert.strictEqual(revue({ [`${REVUES}/US-2026-10-07.md`]: RAPPORT("⚠️ À corriger") }).reprendre, "correction");
  const inconnue = revue({}, "US-042");
  assert.deepStrictEqual([inconnue.tache, inconnue.etat, inconnue.reprendre], ["US-042", "inconnue", "aucune"]);
});

test("plan « à valider » : le valider avant de le réaliser (R18), et le guide le tient à part", () => {
  const plan = PLAN("US-002", "- [ ] **T1 – Afficher la page** · US-002").replace("## Tâches", "- **Statut** : à valider\n\n## Tâches");
  const fichiers = { ...AVANT_US, ...SPECS_VALIDEES, "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md": plan };
  const r = etat(projet(fichiers, PILE_CHOISIE));
  assert.deepStrictEqual([r.regle, r.prochaine], ["R18", "/pulse:plan US-002"]);
  assert.match(r.raison, /attend votre validation/);
  const valide = etat(projet({ ...fichiers, "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md": plan.replace("à valider", "validé le 2026-10-08") }, PILE_CHOISIE));
  assert.notStrictEqual(valide.prochaine, "/pulse:plan US-002");
  assert.doesNotMatch(valide.raison, /attend votre validation/);
  const guide = (d) => spawnSync(process.execPath, [path.join(RACINE, "scripts", "guide.js")], { encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: d } });
  assert.match(guide(projet(fichiers, PILE_CHOISIE)).stdout + guide(projet(fichiers, PILE_CHOISIE)).stderr, /Le plan de US-002 attend votre validation/);
  const dossier = projet({ ...fichiers, "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-001-creer-tache.md": PLAN("US-001", "- [ ] **T2 – Créer** · US-001") }, PILE_CHOISIE);
  guide(dossier);
  const index = fs.readFileSync(path.join(dossier, "docs", "guide", "index.md"), "utf8");
  assert.match(index, /⚠️ Plan à valider : `\/pulse:plan US-002`/);
  assert.doesNotMatch(index, /T1 – Afficher la page/);
});

test("pulse-aidd revue relaie vers le script et figure dans l'aide", { skip: spawnSync("bash", ["--version"]).error ? "bash absent" : false }, () => {
  const outil = path.join(RACINE, "bin", "pulse-aidd").split(path.sep).join("/");
  const r = spawnSync("bash", [outil, "revue", "T1"], { cwd: projet(), encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^etat: inconnue$/m);
  const aide = spawnSync("bash", [outil], { encoding: "utf8" }).stdout;
  assert.match(aide, /pulse-aidd revue <Tn>/);
  assert.match(aide, /Ne sort jamais en erreur/, "la plage du sed suit l'en-tête allongé d'une ligne");
});

/** L'état de la relecture d'un rapport écrit tel quel (derniereRevue, sans lancer l'outil). */
function etatRapport(contenu) {
  const { derniereRevue } = require(ETAT);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-revue-"));
  fs.writeFileSync(path.join(d, "T2-2026-10-07.md"), contenu);
  return derniereRevue(d, "T2").etat;
}

test("test par la personne : seules les réponses positives valident ; les réponses proposées « Non, … » sont à corriger", () => {
  const cas = [
    ["Non, il y a un problème : le bouton ne réagit pas", "a-corriger"],
    ["Non, quelque chose ne va pas", "a-corriger"],
    ["❌ Non, il y a un problème", "a-corriger"],
    ["pas concluant", "a-corriger"],
    ["Non concluant", "a-corriger"],
    ["échec : le bouton ne marche pas", "a-corriger"],
    ["❌ non concluant, la personne n'a pas accepté", "a-corriger"],
    ["❌ non concluant, non accepté", "a-corriger"],
    ["non concluant, accepté par la personne", "validee"],
    ["❌ non concluant mais accepté par la personne", "validee"],
    ["⚠️ pas parfait, accepté par la personne", "validee"],
    ["❌ non concluant, pas encore accepté", "a-corriger"],
    ["❌ non concluant, pas du tout accepté", "a-corriger"],
    ["Oui, tout fonctionne", "validee"],
    ["concluant", "validee"],
    ["⏳ reporté au test groupé", "validee"],
    ["OK", "a-tester"],
    ["✅ concluant, aucun problème", "validee"],
    ["Oui, tout fonctionne, aucun problème", "validee"],
    ["✅ concluant – sans échec", "validee"],
    ["❌ non concluant, n'a pas été accepté", "a-corriger"],
    ["peu concluant", "a-tester"],
  ];
  for (const [test, attendu] of cas) assert.strictEqual(etatRapport(RAPPORT("✅ Validé", { test })), attendu, test);
});

test("test par la personne : la dernière section « Test par la personne » fait foi, jusqu'au titre suivant", () => {
  const SECTION = (resultat) => `\n## Test par la personne\n\n- **Date** : 2026-10-08\n- **Résultat** : ${resultat}\n`;
  const CONTROLE = "\n## Relecture de contrôle\n\n- **Date** : 2026-10-08\n- **Verdict** : ✅ Validé\n";
  assert.strictEqual(etatRapport(RAPPORT("✅ Validé", { test: "❌ non concluant" }) + CONTROLE + SECTION("✅ concluant")), "validee", "deux sections, la seconde ✅");
  assert.strictEqual(etatRapport(RAPPORT("✅ Validé") + SECTION(MODELE_TEST)), "a-tester", "seconde section restée au modèle");
  assert.strictEqual(etatRapport(RAPPORT("✅ Validé", { test: "" }) + "\n## Relecture de contrôle\n\n- **Résultat** : ✅ Validé\n"), "a-tester", "un « Résultat » d'une autre section ne vaut pas test");
  assert.strictEqual(etatRapport(RAPPORT("✅ Validé", { test: "❌ non concluant" }) + CONTROLE), "a-tester", "test ❌, correction relue : le test est à refaire");
  // La relecture de contrôle compte seulement datée après le test (spirc l'écrit avant le test, le même jour) ; sans date, elle compte.
  assert.strictEqual(etatRapport(RAPPORT("✅ Validé", { test: "❌ non concluant" }) + CONTROLE.replace("2026-10-08", "2026-10-07")), "a-corriger", "relecture du même jour");
  const sansDates = (RAPPORT("✅ Validé", { test: "❌ non concluant" }) + CONTROLE).replace(/^- \*\*Date\*\* : .*$/gm, "");
  assert.strictEqual(etatRapport(sansDates), "a-tester", "sans date : la relecture placée après le test compte");
  assert.strictEqual(etatRapport(TEST_REMIS_AU_MODELE), "a-tester", "test ❌ remis au modèle après la relecture de contrôle du même jour");
});

test("ligne « Blocage » restée au modèle (choix séparés par « | ») : pas de blocage", () => {
  assert.strictEqual(etatRapport(RAPPORT("✅ Validé", { blocage: "aucun | persiste après 2 cycles : /pulse:get-help" })), "validee");
  assert.strictEqual(etatRapport(RAPPORT("⛔ Bloquant", { blocage: "persiste après 2 cycles : /pulse:get-help" })), "bloquee");
});

test("test par la personne : « **Résultat :** », puces « * » et « é » décomposé sont lus", () => {
  const avec = (ligne) => etatRapport(RAPPORT("✅ Validé", { test: "x" }).replace("- **Résultat** : x", ligne));
  assert.strictEqual(avec("- **Résultat :** ✅ concluant"), "validee");
  assert.strictEqual(avec("* **Résultat** : ✅ concluant"), "validee");
  assert.strictEqual(avec("- **Résultat** : ❌ non concluant"), "a-corriger");
});

test("pulse-aidd revue T2 T3 : un bloc par tâche", () => {
  const r = spawnSync(process.execPath, [ETAT, "--revue", "T2", "T99"], { cwd: projet({ ...EN_COURS }, PILE_CHOISIE), encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stdout);
  const blocs = r.stdout.trim().split("\n\n");
  assert.strictEqual(blocs.length, 2);
  assert.match(blocs[0], /^tache: T2$[\s\S]*^reprendre: examen$/m);
  assert.match(blocs[1], /^tache: T99$[\s\S]*^etat: inconnue$/m);
});

test("autorisations : les commandes Git courantes non autorisées d'avance donnent une ligne « aussi » de /pulse:init", () => {
  const MSG = "/pulse:init — régler les autorisations : regarder et enregistrer votre travail sans vous redemander à chaque fois";
  const PILE = { "docs/technical.md": "# Choix\n" };
  const sansGit = etat(projet({ ...PILE, ".claude/settings.json": '{ "permissions": { "deny": ["Read(./.env)"] } }\n' }));
  assert.ok(sansGit.aussi.includes(MSG));
  assert.ok(!etat(projet(PILE)).aussi.includes(MSG), "règles présentes : rien à proposer");
  assert.ok(!sansGit.aussi.includes("x") && !etat(projet({ ".claude/settings.json": '{ "permissions": { "deny": ["Read(./.env)"] } }\n' })).aussi.includes(MSG), "pile pas encore choisie : rien à proposer");
  const CONTROLES = "/pulse:init — régler les autorisations : laisser les assistants lancer les contrôles du projet sans vous redemander à chaque fois";
  assert.ok(etat(projet(PILE)).aussi.includes(CONTROLES), "Git autorisé, contrôles non autorisés");
  assert.ok(!sansGit.aussi.includes(CONTROLES), "une seule ligne d'autorisations à la fois");
  const tout = etat(projet({ ...PILE, ".claude/settings.json": '{ "permissions": { "deny": ["Read(./.env)"], "allow": ["Bash(git commit -m *)", "Bash(pulse-aidd qualite)"] } }\n' }));
  assert.ok(tout.aussi.includes(CONTROLES), "l'ancienne règle sans argument ne couvre pas pulse-aidd qualite <familles>");
  const avecArguments = etat(projet({ ...PILE, ".claude/settings.json": '{ "permissions": { "deny": ["Read(./.env)"], "allow": ["Bash(git commit -m *)", "Bash(pulse-aidd qualite *)"] } }\n' }));
  assert.ok(!avecArguments.aussi.includes(CONTROLES), "qualite * couvre qualite seul");
});

test("copie de Pulse ancienne et intacte (contrôle des secrets, ligne d'état) : remise à jour proposée par /pulse:init", () => {
  const { empreinte, texteDeCopie } = require(path.join(RACINE, "scripts", "copies.js"));
  const MAJ = "/pulse:init — remettre les contrôles du projet à jour";
  const ancien = "#!/usr/bin/env node\nconsole.log('ancien');\n";
  const ancienne = ancien.replace("\n", `\n// pulse-copie: ${empreinte(ancien)}\n`);
  assert.ok(etat(projet({ "scripts/verifier.js": ancienne })).aussi.includes(MAJ));
  assert.ok(etat(projet({ ".claude/pulse-ligne-etat.js": ancienne.replace("verifier", "ligne") })).aussi.includes(MAJ));
  assert.ok(!etat(projet({ "scripts/verifier.js": texteDeCopie("verifier") })).aussi.includes(MAJ), "copie à jour");
  assert.ok(!etat(projet({ "scripts/verifier.js": ancienne + "// adaptée\n" })).aussi.includes(MAJ), "copie adaptée : gardée telle quelle");
});

// Plan avec les sections « Questions en attente » et « Choix faits par Pulse », et T4 mise en pause (tâche 8).
const SECTIONS_DECISION = (q) => `## Questions en attente

${q}

## Choix faits par Pulse

- T4 · Liste triée par date · Autre possibilité : tri par nom · Raison : la plus simple à lire
`;
const Q_OUVERTE = "- [ ] Q1 · T4 · Faut-il garder les tâches terminées ? · Options : oui / non · Recommandé : oui";
const Q_REPONDUE = "- [x] Q1 · T4 · Faut-il garder les tâches terminées ? · Options : oui / non · Recommandé : oui · Réponse : oui (2026-10-17)";
const PLAN_EN_PAUSE = (q) => `# Plan – TodoIt – US-002 Titre

## Vue d'ensemble

- **US** : US-002 – Titre · **Groupe** : Gérer les tâches · **Priorité** : Indispensable

## Tâches

- [x] **T1 – Afficher la page** · US-002
- [ ] **T4 – Voir la liste** · US-002
  - Objectif : voir la liste
  - En pause : Q1 (votre décision)

## Ajouts proposés par Pulse

Rien.

${SECTIONS_DECISION(q)}
## Journal

| Date | Tâche | Commit | Remarque |
|---|---|---|---|
`;
const CHEMIN_PLAN_PAUSE = "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-002-voir-liste.md";

test("tâche en pause (sous-ligne « En pause : Qn ») : reprendre = decision, même avec un rapport validé", () => {
  const d = projet({ ...AVANT_US, ...SPECS_VALIDEES, [CHEMIN_PLAN_PAUSE]: PLAN_EN_PAUSE(Q_OUVERTE) }, PILE_CHOISIE);
  const r = etat(d, "--revue", "T4");
  assert.deepStrictEqual([r.tache, r.statut, r.etat, r.reprendre], ["T4", "a-faire", "absente", "decision"]);
  assert.strictEqual(etat(d, "--revue", "T1").reprendre, "examen", "une tâche sans pause garde sa reprise");
  const validee = projet({ ...AVANT_US, ...SPECS_VALIDEES, [CHEMIN_PLAN_PAUSE]: PLAN_EN_PAUSE(Q_OUVERTE), [`${REVUES}/T4-2026-10-07.md`]: RAPPORT("✅ Validé") }, PILE_CHOISIE);
  assert.strictEqual(etat(validee, "--revue", "T4").reprendre, "decision", "la pause passe avant l'état du rapport");
});

test("pulse-aidd etat : « questions » = questions ouvertes sous « ## Questions en attente », absent à zéro", () => {
  const base = { ...AVANT_US, ...SPECS_VALIDEES };
  assert.strictEqual(etat(projet({ ...base, [CHEMIN_PLAN_PAUSE]: PLAN_EN_PAUSE(Q_OUVERTE) }, PILE_CHOISIE)).questions, "1");
  assert.strictEqual(etat(projet({ ...base, [CHEMIN_PLAN_PAUSE]: PLAN_EN_PAUSE(Q_REPONDUE) }, PILE_CHOISIE)).questions, undefined);
  // plusieurs plans, une question ouverte de plus ; une case « Q » hors de la section ne compte pas
  const deux = projet({
    ...base,
    [CHEMIN_PLAN_PAUSE]: PLAN_EN_PAUSE(`${Q_OUVERTE}\n- [ ] Q2 · T4 · Autre question ? · Options : a / b · Recommandé : a`),
    "aidd_docs/tasks/gerer-taches/PLAN-SPEC-US-003-autre.md": PLAN_EN_PAUSE(Q_OUVERTE).replace(/US-002/g, "US-003").replace("## Journal", "## Journal\n\n- [ ] Q9 · hors section"),
  }, PILE_CHOISIE);
  assert.strictEqual(etat(deux).questions, "3");
});

test("pulse-aidd etat : « questions » ignore l'exemple du modèle (« {{ ») et les fichiers qui ne sont pas PLAN-SPEC-US-*", () => {
  const base = { ...AVANT_US, ...SPECS_VALIDEES };
  const exemple = "- [ ] Q1 · {{tâche}} · {{question}} · Options : {{a}} / {{b}} · Recommandé : {{a}}";
  assert.strictEqual(etat(projet({ ...base, [CHEMIN_PLAN_PAUSE]: PLAN_EN_PAUSE(exemple) }, PILE_CHOISIE)).questions, undefined);
  const autre = projet({ ...base, [CHEMIN_PLAN_PAUSE]: PLAN_EN_PAUSE(Q_REPONDUE), "aidd_docs/tasks/gerer-taches/PLAN-notes.md": PLAN_EN_PAUSE(Q_OUVERTE) }, PILE_CHOISIE);
  assert.strictEqual(etat(autre).questions, undefined);
});

test("formater : la racine par défaut est le dossier courant", () => {
  const { lireFaits, lireOptions, decider, formater } = require(ETAT);
  const d = projet({ ...AVANT_US, ...SPECS_VALIDEES, [CHEMIN_PLAN_PAUSE]: PLAN_EN_PAUSE(Q_OUVERTE) }, PILE_CHOISIE);
  const avant = process.cwd();
  process.chdir(d);
  try {
    const faits = lireFaits(d, lireOptions(["--sans-git", "--aujourdhui", "2026-10-08"]));
    assert.match(formater(faits, decider(faits)), /^questions: 1$/m);
  } finally {
    process.chdir(avant);
  }
});

test("pulse-aidd etat : « realisation: perimee » quand le marqueur n'a pas bougé depuis plus de 6 h, absent sinon", () => {
  const marqueur = (heures) => JSON.stringify({ us: "US-002", commande: "spirc", maj: new Date(Date.now() - heures * 3600 * 1000).toISOString() });
  const base = { ...AVANT_US, ...SPECS_VALIDEES };
  assert.strictEqual(etat(projet({ ...base, "aidd_docs/tasks/realisation.json": marqueur(7) }, PILE_CHOISIE)).realisation, "perimee");
  assert.strictEqual(etat(projet({ ...base, "aidd_docs/tasks/realisation.json": marqueur(1) }, PILE_CHOISIE)).realisation, undefined);
  assert.strictEqual(etat(projet(base, PILE_CHOISIE)).realisation, undefined);
});

test("site en ligne : essayer le retour arrière est conseillé tant qu'il n'a pas été essayé depuis moins de 6 mois", () => {
  const conseil = (technique) => etat(projet({ "docs/technical.md": technique }, { site: "https://exemple.fr" })).aussi.some((a) => a.startsWith("/pulse:deploy production — essayer une fois le retour arrière"));
  assert.ok(conseil("# Technique\n\n## Retour arrière\n\n- Répété le : jamais\n"), "jamais essayé");
  assert.ok(conseil("# Technique\n\n## Retour arrière\n\n- **Répété le** : 2026-01-02\n"), "essayé il y a plus de 6 mois");
  assert.ok(!conseil("# Technique\n\n## Retour arrière\n\n- **Répété le** : 2026-09-30\n"), "essayé récemment");
  assert.ok(!etat(projet({ "docs/technical.md": "# Technique\n" })).aussi.some((a) => a.includes("retour arrière")), "site pas encore en ligne");
});

test("mémoire à revoir : une ligne « aussi » vers /pulse:memory actualiser, jamais un blocage", () => {
  const faits = lireFaits(projet(AVANT_US, PILE_CHOISIE), { git: false });
  assert.strictEqual(faits.memoireARevoir, 0, "sans Git, rien à revoir");
  const sans = decider(faits);
  assert.ok(!sans.aussi.some((a) => a.startsWith("/pulse:memory actualiser")));
  const avec = decider({ ...faits, memoireARevoir: 2 });
  assert.strictEqual(avec.regle, sans.regle, "la prochaine étape ne change pas");
  assert.ok(avec.aussi.some((a) => /^\/pulse:memory actualiser — 2 point\(s\)/.test(a)));
});
