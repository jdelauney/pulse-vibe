// Garde de la délégation à l'implementer : un seul texte (references/deleguer.md) côté appelant, aligné avec « Received information »
// de agents/implementer.md côté agent (les deux textes sont de part et d'autre de la frontière de contexte).
// Lancer : node --test plugins/pulse-vibe/tests/deleguer.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const RACINE = path.join(__dirname, "..");
const lire = (...p) => fs.readFileSync(path.join(RACINE, ...p), "utf8");
const section = (texte, titre) => {
  const debut = texte.indexOf(`## ${titre}`);
  assert.ok(debut >= 0, `section « ${titre} » absente`);
  const suite = texte.slice(debut + titre.length + 3);
  const fin = suite.search(/^## /m);
  return fin < 0 ? suite : suite.slice(0, fin);
};

// Chaque information du message, avec la marque qui la reconnaît des deux côtés.
const INFORMATIONS = {
  tâche: /identifier, title, goal/,
  carte: /(its|the task's) map\b/,
  "critères d'acceptation": /acceptance criteria/,
  "fichiers concernés": /files concerned|goal\), its files,/,
  "fichier modèle": /model file/,
  glossaire: /glossary words/,
  "conception technique": /plan's « Conception technique »/,
  spec: /path of the US(?:'s)? spec/,
  "présentation des écrans": /for each screen of the task, its « Présentation » line/,
  maquette: /path of `retenue\/`,? (and )?the mockup (zones|areas) the task implements/,
  "conventions de la mémoire": /project memory conventions|conventions[^;\n]*project memory/,
  "familles de qualité": /quality families/,
  "tests essentiels": /"essential tests"/,
  "tests d'abord": /expected interface/,
  "dossier de travail": /Dossier de travail/,
  correction: /findings/,
  "cas limites": /task's edge cases/,
};

test("deleguer.md existe, nomme les familles de qualité et les tests essentiels du rythme rapide", () => {
  const texte = lire("references", "deleguer.md");
  const message = section(texte, "The message");
  for (const famille of ["clean-code", "composants", "experience", "securite", "organisation"]) assert.match(message, new RegExp(`\`${famille}\``), famille);
  assert.match(message, /fast pace: the "essential tests" instruction \(reference "Automated tests", § 2 bis\)/);
  assert.match(texte, /^## On return$/m);
  assert.match(texte, /pulse-aidd pile reference fiche\.md/);
});

test("alignement : toute information de « Received information » (implementer) figure dans « The message » (deleguer.md), et inversement", () => {
  const recu = section(lire("agents", "implementer.md"), "Received information");
  const message = section(lire("references", "deleguer.md"), "The message");
  for (const [nom, marque] of Object.entries(INFORMATIONS)) {
    assert.match(recu, marque, `implementer.md : « ${nom} » manque dans « Received information »`);
    assert.match(message, marque, `deleguer.md : « ${nom} » manque dans « The message »`);
  }
  // Inversement : chaque puce du message correspond à une information connue.
  const puces = message.split("\n").filter((l) => l.startsWith("- "));
  for (const puce of puces) assert.ok(Object.values(INFORMATIONS).some((m) => m.test(puce)), `puce du message sans information connue : ${puce.slice(0, 70)}`);
});

test("implementer : la Méthode lit dans la spec les écrans et les règles que la tâche réalise", () => {
  const methode = section(lire("agents", "implementer.md"), "Method");
  const etape1 = methode.slice(methode.indexOf("1. "), methode.indexOf("2. "));
  assert.match(etape1, /in the spec, the screens and rules the task implements/);
});

test("la délégation s'écrit une fois : spirc et implement chargent deleguer.md, aucun des deux ne la recopie", () => {
  const aidd = lire("bin", "pulse-aidd");
  const corps = aidd.slice(aidd.indexOf("contexte() {"));
  for (const commande of ["implement"]) {
    const lignes = corps.split("\n");
    const i = lignes.findIndex((l) => l.startsWith(`    ${commande})`));
    assert.ok(i > 0, commande);
    const suite = lignes.slice(i + 1);
    const cas = suite.slice(0, suite.findIndex((l) => /^    [\w-]+\)/.test(l))).join("\n");
    assert.match(cas, /afficher "Delegate to the implementer" "\$REF\/deleguer\.md"/, commande);
  }
  // spirc : chargée avec la boucle, au marqueur de réalisation.
  assert.match(lire("skills", "spirc", "SKILL.md"), /`pulse-aidd reference spirc\/boucle\.md deleguer\.md`/);
  for (const commande of ["spirc", "implement"]) {
    const skill = lire("skills", commande, "SKILL.md") + (commande === "spirc" ? lire("skills", "spirc", "references", "boucle.md") : "");
    assert.match(skill, /per `deleguer\.md`/, `${commande} : renvoie à la délégation`);
    assert.doesNotMatch(skill, /Organisation des fichiers », « Commandes du projet », « Données et contrôle d'accès »,? (et|and) « Secrets et variables d'environnement » (de|of|in|from) `docs\/technical\.md` \((recopiées|copied)/, `${commande} : ne recopie plus docs/technical.md`);
  }
});

test("références découpées : tests d'abord et dossier à part chargés quand ils servent", () => {
  const auto = lire("references", "tests-automatiques.md");
  const dabord = lire("references", "tests-dabord.md");
  assert.match(dabord, /^# Tests first$/m);
  assert.match(dabord, /### Red: write the tests/);
  assert.match(dabord, /### Green: implement/);
  assert.match(dabord, /### Sort the failures/);
  assert.doesNotMatch(auto, /### (Rouge : écrire les tests|Red: write the tests|Trier les échecs|Sort the failures)/);
  assert.match(auto, /^# Automated tests$/m);
  assert.match(auto, /pulse-aidd reference tests-dabord\.md/);
  assert.ok(auto.includes("## 2 bis. Essential tests"));
  assert.match(auto, /pulse-aidd reference filet\.md/);
  assert.match(auto, /pulse-aidd reference tests-outil\.md/);
  assert.match(lire("references", "filet.md"), /^# Regression net \(full pace\)$/m);
  assert.match(lire("references", "tests-outil.md"), /^# Install a test tool$/m);
  assert.doesNotMatch(auto, /\b(ou|or) express/);
  assert.doesNotMatch(auto, /`\/pulse:implement` ?: (plan terminé|(the )?plan (is )?(finished|completed?|done))/);

  const wt = lire("references", "worktree.md");
  const dossier = lire("references", "worktree-dossier.md");
  assert.match(dossier, /## 2\. Create the worktree or return to it/);
  assert.match(dossier, /## 3\. Finish: bring the work together/);
  assert.doesNotMatch(wt, /## 2\. (Créer|Create) (le|the) worktree|## 3\. (Terminer|Finish)/);
  for (const t of ["## 1. Is a worktree needed?", "## 4. Suggest a US to run in parallel"]) assert.ok(wt.includes(t), t);
  assert.match(wt, /pulse-aidd reference worktree-dossier\.md/);
  assert.match(lire("skills", "spirc", "references", "serie.md"), /pulse-aidd reference worktree-dossier\.md/);
});
