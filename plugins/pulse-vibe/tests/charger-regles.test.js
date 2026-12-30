// Tests du chargement des règles par morceaux : pulse-aidd qualite <familles> [--tout] [--checklists], pulse-aidd tests <morceaux> [--tout] [--checklists],
// la règle de travail sobre en tête, et les familles qu'un pack de pile déclare couvrir.
// Lancer : node --test plugins/pulse-vibe/tests/charger-regles.test.js (nécessite bash dans le PATH)
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const chargeur = require(path.join(RACINE, "scripts", "charger-regles.js"));
// Chemin relatif et cwd = racine du plugin : aucun docs/technical.md, donc aucun pack de pile.
const lancer = (args, env = {}) =>
  spawnSync("bash", ["bin/pulse-aidd", ...args], { cwd: RACINE, encoding: "utf8", env: { ...process.env, ...env } });

/** Vrai si les titres apparaissent dans la sortie, dans cet ordre. */
function dansLOrdre(sortie, titres) {
  let depuis = 0;
  for (const t of titres) {
    const i = sortie.indexOf(`===== ${t} =====`, depuis);
    if (i < 0) return false;
    depuis = i;
  }
  return true;
}

test("qualite sans famille : la règle de choix, sans aucune famille, sous 4 000 caractères", () => {
  const r = lancer(["qualite"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.length < 4000, String(r.stdout.length));
  assert.ok(dansLOrdre(r.stdout, ["Work soberly", "Code quality rules"]), r.stdout.slice(0, 300));
  assert.ok(r.stdout.includes("Run again with the useful families"));
  for (const nom of ["clean-code", "composants", "experience", "securite", "organisation"]) assert.ok(r.stdout.includes(nom), nom);
  assert.match(r.stdout, /`clean-code` always; `composants` and `experience` if the task touches the interface; `securite` for a server entry point, an action, a route or the database; `organisation` for a new file or folder/);
  for (const titre of ["Clean code", "Interface components", "Interface experience", "Code security", "File organization and naming"]) assert.ok(!r.stdout.includes(`===== ${titre} =====`), titre);
});

test("qualite --tout : toutes les familles, dans l'ordre, et la règle sobre en tête", () => {
  const r = lancer(["qualite", "--tout"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(!r.stdout.includes("Run again with"));
  assert.ok(
    dansLOrdre(r.stdout, [
      "Work soberly",
      "Code quality rules",
      "Clean code",
      "File organization and naming",
      "Interface components",
      "Interface experience",
      "Code security",
    ]),
    r.stdout.slice(0, 500),
  );
});

test("qualite clean-code securite : seulement ces familles", () => {
  const r = lancer(["qualite", "clean-code", "securite"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Clean code ====="));
  assert.ok(r.stdout.includes("===== Code security ====="));
  assert.ok(!r.stdout.includes("Interface components"));
  assert.ok(!r.stdout.includes("File organization and naming"));
});

test("qualite --checklists : une checklist par famille, bien plus court", () => {
  const complet = lancer(["qualite", "--tout"]).stdout;
  const r = lancer(["qualite", "--checklists"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual((r.stdout.match(/: checklist =====/g) || []).length, 5, r.stdout.slice(0, 800));
  assert.ok(r.stdout.length < complet.length * 0.25, `${r.stdout.length} / ${complet.length}`);
  assert.ok(!r.stdout.includes("## 1. Principles"));
});

test("chaque famille a exactement une section Checklist", () => {
  for (const f of chargeur.familles("qualite")) {
    const texte = fs.readFileSync(f.fichier, "utf8");
    assert.strictEqual((texte.match(/^## .*Checklist/gm) || []).length, 1, f.nom);
    assert.ok(chargeur.checklist(texte), f.nom);
  }
});

test("nom inconnu : liste des noms valides", () => {
  const r = lancer(["qualite", "secu"]);
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout + r.stderr, /clean-code, organisation, composants, experience, securite/);
  assert.ok(!r.stdout.includes("===== Clean code ====="));
});

test("relais PowerShell : familles et --checklists transmis", () => {
  const r = lancer([], { PULSE_RELAIS_ARGC: "3", PULSE_RELAIS_ARG_0: "qualite", PULSE_RELAIS_ARG_1: "securite", PULSE_RELAIS_ARG_2: "--checklists" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Code security: checklist ====="));
  assert.ok(!r.stdout.includes("Clean code: checklist"));
});

test("travail-sobre.md : court et positif", () => {
  const texte = fs.readFileSync(path.join(RACINE, "references", "travail-sobre.md"), "utf8");
  assert.ok(texte.length < 1500, String(texte.length));
  for (const idee of [/Search .*before reading/, /Filter/, /unchanged/, /lines that change/, /criteria pass/, /Quality/]) {
    assert.match(texte, idee);
  }
});

const TITRES_TESTS = [
  "Test strategy",
  "Write a test",
  "Unit tests",
  "Integration tests",
  "End-to-end tests",
  "Test-driven development (TDD)",
  "Gherkin scenarios",
];

test("tests sans morceau : le sommaire et « Relancez avec les morceaux utiles », sous 4 000 caractères", () => {
  const r = lancer(["tests"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.length < 4000, String(r.stdout.length));
  assert.ok(dansLOrdre(r.stdout, ["Work soberly", "Test strategy: summary"]), r.stdout.slice(0, 300));
  assert.ok(r.stdout.includes("Run again with the useful parts"));
  for (const t of TITRES_TESTS) assert.ok(!r.stdout.includes(`===== ${t} =====`), t);
});

test("tests --tout : la méthode entière, règle sobre en plus", () => {
  const r = lancer(["tests", "--tout"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(dansLOrdre(r.stdout, ["Work soberly", "Test strategy: summary", ...TITRES_TESTS]), r.stdout.slice(0, 500));
  assert.ok(!r.stdout.includes("Run again with"));
});

test("tests ecrire unitaire --checklists : seulement des sections de contrôle", () => {
  const r = lancer(["tests", "ecrire", "unitaire", "--checklists"]);
  assert.strictEqual(r.status, 0, r.stderr);
  const sections = r.stdout.split("\n").filter((l) => /^## /.test(l));
  assert.ok(sections.length >= 3, sections.join("|"));
  for (const l of sections) assert.match(l, /Checklist|Warning signs/, l);
  assert.ok(r.stdout.includes("===== Write a test: checklist ====="));
  assert.ok(r.stdout.includes("===== Unit tests: checklist ====="));
  assert.ok(!r.stdout.includes("===== Integration tests"));
});

test("tests ecrire tdd gherkin unitaire : le nécessaire du test-writer", () => {
  const r = lancer(["tests", "ecrire", "tdd", "gherkin", "unitaire"]);
  assert.strictEqual(r.status, 0, r.stderr);
  for (const t of ["Write a test", "Unit tests", "Test-driven development (TDD)", "Gherkin scenarios"]) {
    assert.ok(r.stdout.includes(`===== ${t} =====`), t);
  }
  for (const t of ["Integration tests", "End-to-end tests", "Test strategy"]) assert.ok(!r.stdout.includes(`===== ${t} =====`), t);
});

test("tests : nom inconnu", () => {
  const r = lancer(["tests", "unitaires"]);
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout + r.stderr, /strategie, ecrire, unitaire, integration, bout-en-bout, tdd, gherkin/);
});

// Projet d'essai qui déclare le pack Next ; le pack est mis dans le PATH, comme dans Claude Code, sauf pour « non installé ».
const os = require("os");
const PACK_BIN = path.join(RACINE, "..", "pulse-vibe-next", "bin");
const PROJET_PACK = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-regles-pack-"));
fs.mkdirSync(path.join(PROJET_PACK, "docs"));
fs.writeFileSync(path.join(PROJET_PACK, "docs", "technical.md"), "**Pack de pile Pulse** : next\n");
function dansLeProjet(args, { avecPack = true } = {}) {
  const outil = path.join(RACINE, "bin", "pulse-aidd").split(path.sep).join("/");
  const bin = PACK_BIN.split(path.sep).join("/");
  const chemin = avecPack ? `PATH="$(cd "${bin}" && pwd):$PATH" ` : "";
  // Le pack installé sur le poste (plugins/cache/pulseia) reste hors du PATH : seul le pack du dépôt compte, et seulement avec avecPack.
  const cle = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") || "PATH";
  const env = { ...process.env, [cle]: (process.env[cle] || "").split(path.delimiter).filter((d) => !d.split(path.sep).join("/").includes("plugins/cache/pulseia")).join(path.delimiter) };
  return spawnSync("bash", ["-c", `${chemin}exec bash "${outil}" "$@"`, "regles", ...args], { cwd: PROJET_PACK, encoding: "utf8", env });
}

test("pack qui couvre l'organisation : famille remplacée par un renvoi, sécurité gardée", { skip: !fs.existsSync(PACK_BIN) }, () => {
  const r = dansLeProjet(["qualite", "--tout"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("Covered by the Pulse Next.js pack"), r.stdout.slice(0, 300));
  assert.ok(!r.stdout.includes("## 5. The code: progressive tiers"));
  assert.ok(r.stdout.includes("===== Code security ====="));
  const checklists = dansLeProjet(["qualite", "--checklists"]).stdout;
  assert.ok(!checklists.includes("File organization and naming: checklist"));
  assert.ok(checklists.includes("Code security: checklist"));
});

test("pack non installé : organisation gardée", () => {
  const r = dansLeProjet(["qualite", "--tout"], { avecPack: false });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("## 5. The code: progressive tiers"));
});

test("contexte tech : l'organisation se charge à l'étape 6.1, projet neuf sans pack, plutôt qu'au lancement", () => {
  const r = dansLeProjet(["contexte", "tech"], { avecPack: false });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(!r.stdout.includes("===== File organization and naming ====="), "organisation hors du contexte de tech");
  const tech = fs.readFileSync(path.join(RACINE, "skills", "tech", "SKILL.md"), "utf8");
  assert.match(tech, /New project without a pack: run `pulse-aidd reference qualite\/organisation\.md`/);
  assert.match(tech, /New project with a pack: the pack's values/);
});

test("contexte tech avec le pack : l'organisation reste hors du contexte ; les valeurs du pack se chargent à l'étape 6, en un appel séparé", { skip: !fs.existsSync(PACK_BIN) }, () => {
  const r = dansLeProjet(["contexte", "tech"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(!r.stdout.includes("===== File organization and naming ====="), "organisation hors du contexte de tech");
  // Relecture finale de la phase 9, R-m1 : etape tech --sans-communes faisait 41 206 caractères avec le pack, au-delà de la limite
  // de lecture (30 000). Le pack sert « une fois la pile choisie » : tech le charge à l'étape « Écrire », en un appel séparé.
  assert.ok(!r.stdout.includes("===== Stack pack"), "consignes du pack hors du contexte de tech");
  const etape = dansLeProjet(["etape", "tech", "--sans-communes"]);
  assert.ok(!etape.stdout.includes("===== Stack pack"), "ni dans l'étape enchaînée");
  const pack = dansLeProjet(["pile", "contexte", "tech"]);
  assert.ok(pack.stdout.includes("For /pulse:tech"), "pile contexte tech donne les valeurs du pack");
  for (const sortie of [r.stdout, etape.stdout, pack.stdout]) assert.ok(sortie.length < 30000, `${sortie.length} caractères`);
  const tech = fs.readFileSync(path.join(RACINE, "skills", "tech", "SKILL.md"), "utf8");
  assert.match(tech.split("### 6. Write")[1], /\*\*Stack pack chosen\*\* \(or already declared\)[^\n]*then run `pulse-aidd pile contexte tech` \(a separate call, output read in full\)/);
});

test("contexte tech, pack déclaré mais absent : l'avertissement reste", () => {
  const r = dansLeProjet(["contexte", "tech"], { avecPack: false });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /===== Stack pack: next \(not installed\) =====/);
});

test("un pack remplace seulement l'organisation, jamais la sécurité du code", () => {
  const r = chargeur.composer("qualite", ["securite", "organisation"], { couvre: ["organisation", "securite", "clean-code"], nom: "Essai" });
  assert.ok(r.sortie.includes("## 14. Checklist before delivering"), "sécurité gardée");
  assert.ok(r.sortie.includes("Covered by the Essai pack"), "organisation remplacée");
});

test("avec des noms : la règle sobre sans le sommaire, qui reste réservé à l'appel sans nom", () => {
  const r = lancer(["qualite", "clean-code"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Work soberly ====="));
  assert.ok(!r.stdout.includes("===== Code quality rules ====="), "sommaire absent");
  assert.ok(r.stdout.includes("===== Clean code ====="));
  const tests = lancer(["tests", "tdd"]);
  assert.ok(tests.stdout.includes("===== Work soberly ====="));
  assert.ok(!tests.stdout.includes("===== Test strategy: summary ====="));
  const tout = lancer(["qualite", "--tout"]);
  assert.ok(tout.stdout.includes("===== Code quality rules ====="), "--tout garde le sommaire");
});

test("--tout avec des noms : toutes les familles, les noms sont ignorés", () => {
  const r = lancer(["qualite", "securite", "--tout"]);
  assert.strictEqual(r.status, 0, r.stderr);
  for (const titre of ["Clean code", "File organization and naming", "Interface components", "Code security"]) assert.ok(r.stdout.includes(`===== ${titre} =====`), titre);
});

test("un morceau sans liste de contrôle : « (aucune liste de contrôle) » avec --checklists", () => {
  const r = lancer(["tests", "tdd", "--checklists"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Test-driven development (TDD): checklist =====\n\n(no checklist)\n"), r.stdout.slice(-300));
});

test("l'aide de pulse-aidd montre --tout pour qualite et tests", () => {
  const aide = fs.readFileSync(path.join(RACINE, "bin", "pulse-aidd"), "utf8");
  assert.ok(aide.includes("#   pulse-aidd qualite <famille…> [--tout] [--checklists]"));
  assert.ok(aide.includes("#   pulse-aidd tests <morceau…> [--tout] [--checklists]"));
});

test("--checklists-de-l-entree : les sections de contrôle d'une référence reçue (pulse-aidd pile reference <f> --checklists)", () => {
  const { spawnSync } = require("child_process");
  const script = path.join(__dirname, "..", "scripts", "charger-regles.js");
  const texte = "# Réf\n\n## 1. Règle\n\nDétail long.\n\n## 2. Checklist (implémentation)\n\n- [ ] Un point.\n";
  const r = spawnSync(process.execPath, [script, "--checklists-de-l-entree"], { input: texte, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^## 2\. Checklist/);
  assert.ok(!r.stdout.includes("Détail long."));
  const sans = spawnSync(process.execPath, [script, "--checklists-de-l-entree"], { input: "# Réf\n\n## 1. Règle\n", encoding: "utf8" });
  assert.strictEqual(sans.status, 1);
  assert.match(sans.stdout, /read it in full/);
});
