// Tests du contrôle des documents écrits pendant le tour (scripts/documents.js) : relevé avant l'écriture (garde.js),
// nouveaux constats en fin de tour (fin-de-tour.js).
// Lancer : node --test plugins/pulse-vibe/tests/documents.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-documents-"));
process.env.PULSE_DOCUMENTS_DIR = path.join(BASE, "releves");
process.env.PULSE_TOURS_DIR = path.join(BASE, "tours");
test.after(() => fs.rmSync(BASE, { recursive: true, force: true }));
const documents = require("../scripts/documents");
const tour = require("../scripts/tour");
const FIN = path.join(__dirname, "..", "scripts", "fin-de-tour.js");

const US = "# US-001 – Ajouter\n\n## Critères d'acceptation\n\n1. **Cas nominal** – **Étant donné** x, **lorsque** y, **alors** z.\n2. **Cas limite** – **Étant donné** x, **lorsque** vide, **alors** message.\n";
const SCENARIO = (e, t) => `\`\`\`gherkin\n${e}\nExemple: ${t}\n  Étant donné x\n\`\`\`\n`;
const SPEC = (scenarios) =>
  `# Spec – US-001\n\n**Statut** : brouillon\n\n## 1. Intention\n\nAjouter.\n\n## 6. Scénarios\n\n${scenarios.join("\n")}\n## 7. Données personnelles et accès (obligatoire)\n\nAucune.\n\n## 9. Terminé quand\n\nAjouté.\n`;
const COMPLETE = SPEC([SCENARIO("@US-001-1 @unitaire", "Ajouté"), SCENARIO("@US-001-2 @manuel", "Vide refusé")]);
const INCOMPLETE = SPEC([SCENARIO("@US-001-1 @unitaire", "Ajouté")]); // critère 2 sans scénario : « à corriger »
const REL = "aidd_docs/tasks/groupe/SPEC-US-001-ajouter.md";

let n = 0;
function projet() {
  const d = fs.mkdtempSync(path.join(BASE, `p${++n}-`));
  spawnSync("git", ["init", "-q"], { cwd: d });
  fs.writeFileSync(path.join(d, "CLAUDE.md"), "# P\n\n<!-- pulse_profil:debut -->\n<!-- pulse_profil:fin -->\n");
  fs.mkdirSync(path.join(d, "aidd_docs", "tasks", "groupe"), { recursive: true });
  fs.writeFileSync(path.join(d, "aidd_docs", "tasks", "groupe", "US-001-ajouter.md"), US);
  return d;
}
const ecrire = (d, contenu) => fs.writeFileSync(path.join(d, REL), contenu);
const avant = (d) => documents.noterAvant({ tool_name: "Edit", tool_input: { file_path: path.join(d, REL) }, cwd: d });

test("document() reconnaît la spec et le plan d'une US, rien d'autre", () => {
  assert.deepStrictEqual(documents.document(REL), { sorte: "spec", us: "US-001", controle: "verifier-spec" });
  assert.strictEqual(documents.document("aidd_docs/tasks/g/PLAN-SPEC-US-012-x.md").sorte, "plan");
  assert.strictEqual(documents.document("C:\\p\\aidd_docs\\tasks\\g\\SPEC-US-3-x.md").us, "US-3");
  assert.strictEqual(documents.document("aidd_docs/memory/technical.md").sorte, "memoire");
  for (const hors of ["aidd_docs/memory/README.md", "aidd_docs/memory/internal/archive.md"]) assert.strictEqual(documents.document(hors), null);
  for (const autre of ["docs/brief.md", "aidd_docs/tasks/g/US-001-x.md", "src/SPEC-US-001-x.md"]) assert.strictEqual(documents.document(autre), null);
});

test("un nouveau constat « à corriger » est signalé une fois, avec le contrôle à relancer", () => {
  const d = projet();
  ecrire(d, COMPLETE);
  avant(d);
  ecrire(d, INCOMPLETE);
  const lignes = documents.nouveaux(d, [REL]);
  assert.strictEqual(lignes.length, 1);
  assert.match(lignes[0], /critère 2/);
  assert.match(lignes[0], /pulse-aidd verifier-spec US-001/);
  assert.deepStrictEqual(documents.nouveaux(d, [REL]), [], "déjà signalé : pas une seconde fois");
});

test("un constat déjà présent avant l'écriture n'est pas signalé ; corrigé puis réintroduit, il l'est", () => {
  const d = projet();
  ecrire(d, INCOMPLETE);
  avant(d);
  ecrire(d, INCOMPLETE.replace("Ajouter.", "Ajouter un article."));
  assert.deepStrictEqual(documents.nouveaux(d, [REL]), []);
  ecrire(d, COMPLETE);
  assert.deepStrictEqual(documents.nouveaux(d, [REL]), []);
  ecrire(d, INCOMPLETE);
  assert.strictEqual(documents.nouveaux(d, [REL]).length, 1);
});

test("document créé pendant le tour (absent avant) : tous ses constats sont nouveaux ; avertissements ignorés", () => {
  const d = projet();
  avant(d);
  ecrire(d, INCOMPLETE.replace("## 6.", "| Écran | Présentation |\n|---|---|\n| Liste | |\n\n## 6."));
  const lignes = documents.nouveaux(d, [REL]);
  assert.strictEqual(lignes.length, 1);
  assert.doesNotMatch(lignes.join("\n"), /presentation-manquante/);
});

test("relevé périmé ou absent : recommencé ; fichier supprimé ou non document : ignoré", () => {
  const d = projet();
  ecrire(d, INCOMPLETE);
  assert.strictEqual(documents.nouveaux(d, [REL]).length, 1, "sans relevé : tout est nouveau");
  assert.deepStrictEqual(documents.nouveaux(d, ["src/a.js", "aidd_docs/tasks/groupe/SPEC-US-002-absent.md"]), []);
});

test("fin de tour : la spec écrite pendant le tour avec un nouveau constat bloque ; le Stop suivant passe", () => {
  const d = projet();
  ecrire(d, COMPLETE);
  avant(d);
  ecrire(d, INCOMPLETE);
  const e = { session_id: `doc${n}` };
  tour.noter({ ...e, tool_input: { file_path: path.join(d, REL) } }, tour.racineGit(d));
  const lancer = () => {
    const r = spawnSync("node", [FIN], { cwd: d, input: JSON.stringify({ cwd: d, hook_event_name: "Stop", ...e }), encoding: "utf8", env: { ...process.env } });
    assert.strictEqual(r.status, 0, r.stderr);
    return r.stdout ? JSON.parse(r.stdout) : null;
  };
  const sortie = lancer();
  assert.strictEqual(sortie.decision, "block");
  assert.match(sortie.reason, /SPEC-US-001-ajouter\.md : scénarios · le critère 2/);
  tour.noter({ ...e, tool_input: { file_path: path.join(d, REL) } }, tour.racineGit(d));
  assert.strictEqual(lancer(), null, "même constat, déjà signalé");
});

test("garde.js : le relevé se fait avant l'écriture, sans décision", () => {
  const d = projet();
  ecrire(d, INCOMPLETE);
  const r = spawnSync("node", [path.join(__dirname, "..", "scripts", "garde.js")], {
    input: JSON.stringify({ tool_name: "Edit", tool_input: { file_path: path.join(d, REL), old_string: "Ajouter.", new_string: "Ajouter un article." }, cwd: d }),
    encoding: "utf8",
    env: { ...process.env },
  });
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, "");
  ecrire(d, INCOMPLETE.replace("Ajouter.", "Ajouter un article."));
  assert.deepStrictEqual(documents.nouveaux(d, [REL]), []);
});
