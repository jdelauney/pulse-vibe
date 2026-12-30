// Tests de l'outil interne pulse-aidd pour /pulse:ui, /pulse:learn, /pulse:commit et /pulse:pr.
// Lancer : node --test plugins/pulse-vibe/tests/pulse-aidd.test.js (nécessite bash dans le PATH)
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
// Chemin relatif et cwd = racine du plugin : fonctionne avec Git Bash, Cygwin, macOS et Linux.
const lancer = (...args) => spawnSync("bash", ["bin/pulse-aidd", ...args], { cwd: RACINE, encoding: "utf8" });

test("contexte ui : les règles communes seules (références et modèles chargés à l'étape qui les cite)", () => {
  const r = lancer("contexte", "ui");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Pulse common rules ====="));
  for (const titre of [
    "===== Interface registers =====",
    "===== Interface rules =====",
    "===== Interface anti-patterns =====",
    "===== Screen patterns =====",
    "===== Template: docs/design.md =====",
    "===== Template: variant note =====",
    "===== Template: interface audit report =====",
  ]) assert.ok(!r.stdout.includes(titre), titre);
  assert.doesNotMatch(r.stdout, /commande inconnue/);
});

test("contexte learn : règles communes, pédagogie et modèle du carnet", () => {
  const r = lancer("contexte", "learn");
  assert.strictEqual(r.status, 0, r.stderr);
  for (const titre of [
    "===== Pulse common rules =====",
    "===== Teaching method =====",
    "===== Template: docs/apprentissage.md =====",
  ]) assert.ok(r.stdout.includes(titre), titre);
  assert.doesNotMatch(r.stdout, /commande inconnue/);
});

test("contexte commit et pr : conventions Git partagées, modèles lancés à la demande", () => {
  const commit = lancer("contexte", "commit");
  assert.strictEqual(commit.status, 0, commit.stderr);
  assert.ok(commit.stdout.includes("===== Git conventions ====="));
  assert.ok(commit.stdout.includes("===== Sending the work ====="));
  assert.ok(!commit.stdout.includes("===== Template: .gitignore ====="), "le modèle .gitignore se lance seulement s'il manque");
  const pr = lancer("contexte", "pr");
  assert.strictEqual(pr.status, 0, pr.stderr);
  for (const titre of [
    "===== Pulse common rules =====",
    "===== Git conventions =====",
  ]) assert.ok(pr.stdout.includes(titre), titre);
  assert.ok(!pr.stdout.includes("===== Template: pull request description ====="), "le modèle se lance au moment de rédiger");
  assert.doesNotMatch(pr.stdout, /commande inconnue/);
});

test("agents designer et ui-critic disponibles, et cités dans le message d'erreur", () => {
  for (const nom of ["designer", "ui-critic"]) {
    const r = lancer("agent", nom);
    assert.strictEqual(r.status, 0, nom);
    assert.match(r.stdout, new RegExp(`name: ${nom}`));
  }
  const inconnu = lancer("agent", "inexistant");
  assert.strictEqual(inconnu.status, 1);
  assert.match(inconnu.stdout, /designer/);
  assert.match(inconnu.stdout, /ui-critic/);
});

test("comparer sans argument : usage et code 1", () => {
  const r = lancer("comparer");
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout + r.stderr, /Usage : pulse-aidd comparer <dossier/);
});

test("l'aide mentionne comparer et reste complète jusqu'à sa dernière ligne", () => {
  const r = lancer();
  assert.match(r.stdout, /pulse-aidd comparer <dossier>/);
  assert.match(r.stdout, /installer-ci/);
  assert.match(r.stdout, /Ne sort jamais en erreur/, "la plage du sed suit l'en-tête allongé d'une ligne");
  assert.doesNotMatch(r.stdout, /RACINE=/, "la plage du sed ne déborde pas sur le code");
});

test("l'aide cite secrets, seo, perf et search-console", () => {
  const r = lancer();
  for (const sc of ["pulse-aidd secrets", "pulse-aidd seo", "pulse-aidd perf", "pulse-aidd search-console"])
    assert.ok(r.stdout.includes(sc), sc);
});

test("contexte secrets : règles communes ; la saisie hors conversation, la fuite et les modèles à la demande", () => {
  const r = lancer("contexte", "secrets");
  assert.strictEqual(r.status, 0);
  assert.ok(r.stdout.includes("===== Pulse common rules"), "règles communes");
  assert.match(r.stdout, /`pulse-aidd modele lexique\.md`/, "le lexique : cité par les règles communes");
  for (const titre of ["React to a key leak", "Template: incident log", "Keep a secret's value out of the conversation", "Template: docs/secrets.md"]) assert.ok(!r.stdout.includes(`===== ${titre}`), `sans ${titre}`);
  const skill = require("fs").readFileSync(path.join(RACINE, "skills", "secrets", "SKILL.md"), "utf8");
  for (const appel of ["`pulse-aidd reference secrets/renouveler.md secrets/sans-conversation.md`", "`pulse-aidd reference secrets/fuite.md secrets/sans-conversation.md`", "`pulse-aidd modele secrets/secrets.md`"]) assert.ok(skill.includes(appel), appel);
});

test("reference : un nom deviné d'après un titre propose le bon fichier, sans la liste entière", () => {
  const cas = { "examiner.md": "examen.md", "deleguer-implementer.md": "deleguer.md", "examine-a-task.md": "examen.md", "delegate-to-the-implementer.md": "deleguer.md" };
  for (const [devine, juste] of Object.entries(cas)) {
    const r = lancer("reference", devine);
    assert.strictEqual(r.status, 1, devine);
    assert.ok(r.stdout.includes(`Référence introuvable : ${devine}.`) && r.stdout.includes(`\npulse-aidd reference ${juste}\n`), r.stdout);
    assert.ok(r.stdout.split("\n").length < 7, r.stdout);
  }
  // Un nom sans parent proche garde la liste entière.
  assert.match(lancer("reference", "zzz.md").stdout, /Disponibles :\naudit-fin\.md/);
  // Une référence affichée par un contexte donne le nom qui la recharge.
  assert.match(lancer("contexte", "review").stdout, /^===== Examine a task =====\n\[examen\.md\]$/m);
});

test("reference <fichier>.md#<n> : l'introduction et ce seul paragraphe ; un numéro absent ne sort rien d'autre", () => {
  const un = lancer("reference", "fidelite-maquette.md#2");
  assert.strictEqual(un.status, 0);
  assert.deepStrictEqual(un.stdout.match(/^#+ .*$/gm).map((t) => t.slice(0, 5)), ["# Fid", "## 2."]);
  assert.ok(lancer("reference", "fidelite-maquette.md").stdout.includes(un.stdout.slice(un.stdout.indexOf("## 2.")).trim()), "paragraphe entier");
  // Les titres d'un bloc de code (le modèle de README, § 1) ne coupent ni ne s'ajoutent.
  assert.match(lancer("reference", "readme-projet.md#1").stdout, /## Licence/);
  assert.doesNotMatch(lancer("reference", "readme-projet.md#5").stdout, /## Licence/);
  assert.match(lancer("reference", "search-console/relier.md#1f").stdout, /^## 1f\. /m);
  const absent = lancer("reference", "gestes.md", "fidelite-maquette.md#9");
  assert.strictEqual(absent.status, 1);
  assert.match(absent.stdout, /^Paragraphe introuvable : fidelite-maquette\.md#9/);
});

test("reference : un nom sans dossier retrouve le seul fichier de ce nom ; un nom ambigu reste introuvable", () => {
  const gherkin = lancer("reference", "gherkin.md");
  assert.strictEqual(gherkin.status, 0, gherkin.stdout);
  assert.strictEqual(gherkin.stdout, lancer("reference", "tests/gherkin.md").stdout);
  assert.strictEqual(lancer("reference", "regles-us.md").stdout, lancer("reference", "us/regles-us.md").stdout);
  const ambigu = lancer("reference", "regles.md");
  assert.strictEqual(ambigu.status, 1);
  assert.ok(ambigu.stdout.includes("Référence introuvable : regles.md."), ambigu.stdout);
  assert.strictEqual(lancer("reference", "*.md").status, 1);
});

test("contexte deploy : les règles communes seules, chaque mode lance sa référence ; contexte security : le modèle de docs/securite.md à l'écriture", () => {
  const deploy = lancer("contexte", "deploy").stdout;
  assert.ok(deploy.includes("===== Pulse common rules ====="), "deploy : règles communes");
  assert.deepStrictEqual([...deploy.matchAll(/^===== (.+) =====$/gm)].map((m) => m[1]), ["Pulse common rules"], "deploy : rien d'autre");
  for (const mode of ["premiere", "production", "variables"]) assert.strictEqual(lancer("reference", `deploy/${mode}.md`).status, 0, mode);
  const security = lancer("contexte", "security").stdout;
  assert.match(require("fs").readFileSync(path.join(RACINE, "skills", "security", "SKILL.md"), "utf8"), /`pulse-aidd modele security\/securite\.md`, shown only when writing it/, "security : modèle à l'écriture");
  for (const titre of ["Keep a secret's value out of the conversation", "Security checklist", "Template: privacy notice", "Template: docs/securite.md"])
    assert.ok(!security.includes(`===== ${titre}`), `security sans « ${titre} »`);
});

test("contexte seo, perf et search-console : règles communes seules ; chaque référence et chaque modèle se charge dans l'action qui s'en sert", () => {
  const absents = {
    seo: ["SEO: the rules", "Template: docs/seo.md", "SEO: AI assistants", "Template: SEO audit report"],
    perf: ["Speed as visitors experience it", "Template: docs/performance.md"],
    "search-console": ["Search Console: link, read, track", "Template: docs/referencement/search-console-<date>.md", "Template: work in progress"],
  };
  const appels = {
    seo: [/Only for `audit` and `bases`[^\n]*`pulse-aidd reference seo\/regles\.md`/, /`pulse-aidd modele seo\/seo\.md`, shown only when writing it/],
    perf: [/Only for `mesurer` and `corriger`[^\n]*`pulse-aidd reference perf\/performance\.md`/, /`pulse-aidd modele perf\/performance\.md` only when writing it/, /`pulse-aidd reference perf\/budget\.md`/],
    "search-console": [/Only for `lire`, `suivre` and `inspecter`[^\n]*`pulse-aidd reference search-console\/search-console\.md`/, /`pulse-aidd modele search-console\/rapport-search-console\.md`/],
  };
  for (const [commande, titres] of Object.entries(absents)) {
    const r = lancer("contexte", commande);
    assert.strictEqual(r.status, 0, commande);
    assert.doesNotMatch(r.stdout, /commande inconnue/, commande);
    assert.ok(r.stdout.includes("===== Pulse common rules ====="), commande);
    for (const titre of titres) assert.ok(!r.stdout.includes(`===== ${titre} =====`), `${commande} sans « ${titre} »`);
    const skill = require("fs").readFileSync(path.join(RACINE, "skills", commande, "SKILL.md"), "utf8");
    for (const appel of appels[commande]) assert.match(skill, appel, commande);
  }
});

test("contexte annuler : règles communes seules ; l'envoi du travail se lit à l'étape 6", () => {
  const r = lancer("contexte", "annuler");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Pulse common rules ====="));
  for (const titre of ["Git conventions", "The remote repository", "Sending the work"]) assert.ok(!r.stdout.includes("===== " + titre + " ====="), titre);
  assert.doesNotMatch(r.stdout, /commande inconnue/);
});

test("contexte get-help : règles communes et modèle de demande d'aide", () => {
  const r = lancer("contexte", "get-help");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Pulse common rules ====="));
  assert.ok(r.stdout.includes("===== Template: help request ====="));
  assert.doesNotMatch(r.stdout, /commande inconnue/);
});

test("contexte init : la bannière seule ; guide : le cycle Pulse seul ; status : ni l'un ni l'autre (le tableau vient de pulse-aidd etat --tableau)", () => {
  const init = lancer("contexte", "init");
  assert.strictEqual(init.status, 0, init.stderr);
  const communes = /^(Pulse common|Task|Review|Implementation) rules$/; // noyau et modules
  const titres = [...init.stdout.matchAll(/^===== (.+) =====$/gm)].map((m) => m[1]).filter((t) => !communes.test(t));
  assert.deepStrictEqual(titres, ["Banner"], "init : chaque référence ou modèle se charge à l'action qui le cite");
  for (const commande of ["guide", "status"]) {
    const r = lancer("contexte", commande);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes("===== Pulse common rules ====="), commande);
    assert.strictEqual(r.stdout.includes("===== The Pulse cycle ====="), commande !== "status", `${commande} : cycle Pulse`);
    assert.ok(!r.stdout.includes("===== Pulse project files ====="), `${commande} : fichiers du projet`);
  }
  assert.ok(!lancer("contexte", "implement").stdout.includes("===== Pulse project files ====="), "implement : à la demande");
});

test("contexte memory : les règles de la mémoire seules, chaque modèle affiché à l'action qui le cite", () => {
  const r = lancer("contexte", "memory");
  assert.strictEqual(r.status, 0, r.stderr);
  const titres = [...r.stdout.matchAll(/^===== (.+) =====$/gm)].map((m) => m[1]).filter((t) => t !== "Pulse common rules");
  assert.deepStrictEqual(titres, ["Project memory rules"]);
});

test("contexte implement et fix : règles de qualité chargées à la demande", () => {
  for (const commande of ["implement", "fix"]) {
    const r = lancer("contexte", commande);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(!r.stdout.includes("===== Code quality rules ====="), commande);
    assert.ok(!r.stdout.includes("===== Clean code ====="), commande);
  }
  const sansFamille = lancer("qualite").stdout;
  assert.ok(!sansFamille.includes("===== Clean code ====="), "pulse-aidd qualite sans famille : règle de choix, pas les familles");
  assert.ok(sansFamille.includes("Run again with the useful families"));
  assert.ok(lancer("qualite", "--tout").stdout.includes("===== Clean code ====="), "--tout garde l'ancien comportement");
  const lireSkill = (nom) => require("fs").readFileSync(path.join(RACINE, "skills", nom, "SKILL.md"), "utf8");
  assert.match(lireSkill("implement"), /Apply here, from `pulse-aidd agent implementer`, its "Absolute rules", its "Method" \(quality rules per family included\)/);
  // fix : le fixer charge les familles lui-même ; la conversation ne les charge que lorsqu'elle écrit la correction.
  assert.match(lireSkill("fix"), /the quality families \(`clean-code`, plus `composants`[^\n]*The fixer loads the families itself; run `pulse-aidd qualite <famille>` here only when this conversation writes the fix/);
  assert.doesNotMatch(lireSkill("fix"), /`pulse-aidd qualite clean-code`/);
  const communes = require("fs").readFileSync(path.join(RACINE, "references", "regles-communes.md"), "utf8");
  assert.ok(!/(?:incluses dans|included in) `pulse-aidd contexte implement`/.test(communes), "règles communes à jour");
});

// Le lexique : son modèle se charge à la demande, au premier terme ; les règles communes, présentes dans chaque contexte, disent quand.
const COMMANDE_LEXIQUE = "- **The lexicon** `docs/lexique.md` (`pulse-aidd modele lexique.md`, only to create it, at the first term)";
function lexiqueALaDemande(sortie, libelle) {
  assert.ok(!sortie.includes("===== Template: docs/lexique.md ====="), `${libelle} : modèle du lexique à la demande`);
  assert.ok(sortie.includes(COMMANDE_LEXIQUE), `${libelle} : la commande qui le charge`);
}

test("contexte implement, spirc, fix, learn et explain : modèle du lexique à la demande, sa commande dans les règles communes", () => {
  assert.ok(fsP.readFileSync(path.join(RACINE, "references", "regles-communes.md"), "utf8").includes(COMMANDE_LEXIQUE), "regles-communes.md");
  for (const commande of ["implement", "spirc", "fix", "learn", "explain"]) {
    const r = lancer("contexte", commande);
    assert.strictEqual(r.status, 0, r.stderr);
    lexiqueALaDemande(r.stdout, commande);
  }
});

test("contexte brainstorm, prd et us : la référence « Penser avant d'écrire »", () => {
  for (const commande of ["brainstorm", "prd", "us"]) {
    const r = lancer("contexte", commande);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes("===== Think before writing ====="), commande);
  }
});

test("contexte us : les règles des user stories, écrites une fois pour us, spec et nouveau (qui les lance à la fin de ses quatre blocs)", () => {
  const r = lancer("contexte", "us");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== User story rules ====="));
  assert.ok(!lancer("contexte", "nouveau").stdout.includes("===== User story rules ====="));
});

test("travail-fini : efface le travail en cours du dossier courant, sans erreur s'il est absent", () => {
  const fs = require("fs");
  const os = require("os");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-fini-"));
  const fichier = path.join(d, "aidd_docs", "tasks", "in-progress.md");
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, "# Travail en cours\n");
  const outil = path.join(RACINE, "bin", "pulse-aidd").split(path.sep).join("/");
  let r = spawnSync("bash", [outil, "travail-fini"], { cwd: d, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(!fs.existsSync(fichier), "le fichier est effacé");
  r = spawnSync("bash", [outil, "travail-fini"], { cwd: d, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
});

test("travail-fini <dossier> : efface seulement le travail en cours de ce dossier (worktree), refuse « .. »", () => {
  const fs = require("fs");
  const os = require("os");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-fini-"));
  const ecrire = (rel) => {
    const f = path.join(d, rel, "aidd_docs", "tasks", "in-progress.md");
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, "# Travail en cours\n");
    return f;
  };
  const principal = ecrire(".");
  const worktree = ecrire(".claude/worktrees/us-001");
  const outil = path.join(RACINE, "bin", "pulse-aidd").split(path.sep).join("/");
  let r = spawnSync("bash", [outil, "travail-fini", ".claude/worktrees/us-001"], { cwd: d, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(!fs.existsSync(worktree), "celui du worktree est effacé");
  assert.ok(fs.existsSync(principal), "celui du dossier courant reste");
  r = spawnSync("bash", [outil, "travail-fini", ".claude/worktrees/absent"], { cwd: d, encoding: "utf8" });
  assert.notStrictEqual(r.status, 0, "dossier inconnu");
  r = spawnSync("bash", [outil, "travail-fini", "../autre"], { cwd: path.join(d, ".claude"), encoding: "utf8" });
  assert.notStrictEqual(r.status, 0, "« .. » refusé");
  assert.ok(fs.existsSync(principal));
  assert.match(spawnSync("bash", [outil], { encoding: "utf8" }).stdout, /travail-fini \[dossier\]/);
});

test("etape --sans-communes : instructions et contexte de l'étape, sans les règles communes", () => {
  const avec = lancer("etape", "commit");
  const sans = lancer("etape", "commit", "--sans-communes");
  assert.strictEqual(sans.status, 0, sans.stderr);
  assert.ok(avec.stdout.includes("===== Pulse common rules ====="), "sans option : règles communes");
  assert.ok(!sans.stdout.includes("===== Pulse common rules ====="), "avec l'option : sans règles communes");
  for (const titre of ["===== Instructions of the /pulse:commit step =====", "===== Git conventions =====", "===== Sending the work ====="])
    assert.ok(sans.stdout.includes(titre), titre);
  assert.ok(!sans.stdout.includes("===== The remote repository ====="), "relier un dépôt distant : init, cicd et deploy");
});

test("etape : le SKILL.md sans son en-tête ni sa section Exemples", () => {
  for (const args of [["etape", "nouveau", "--sans-communes"], ["etape", "nouveau"]]) {
    const r = lancer(...args);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes("===== Instructions of the /pulse:nouveau step ====="));
    assert.ok(!r.stdout.includes("allowed-tools:"), "sans l'en-tête du fichier");
    assert.ok(!r.stdout.includes("## Examples"), "sans la section Exemples");
    assert.ok(r.stdout.includes("## Process"), "le Processus reste");
    assert.ok(!r.stdout.includes("## Command references") && !r.stdout.includes("!`pulse-aidd contexte"), "sans la ligne d'injection du contexte, que l'étape affiche elle-même");
  }
});

test("l'aide décrit l'option --sans-communes", () => {
  assert.match(lancer().stdout, /etape <commande> \[--sans-communes\]/);
});

test("tests --tout : affiche toute la méthode de tests, Gherkin compris", () => {
  const r = lancer("tests", "--tout");
  assert.strictEqual(r.status, 0, r.stderr);
  for (const titre of [
    "===== Test strategy =====",
    "===== Write a test =====",
    "===== Unit tests =====",
    "===== Integration tests =====",
    "===== End-to-end tests =====",
    "===== Test-driven development (TDD) =====",
    "===== Gherkin scenarios =====",
  ]) assert.ok(r.stdout.includes(titre), titre);
});

test("contexte implement : la procédure des tests automatiques ; contexte test : sans elle ni Gherkin, chargés à la demande", () => {
  const r = lancer("contexte", "implement");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Automated tests ====="));
  assert.doesNotMatch(r.stdout, /commande inconnue/);
  const t = lancer("contexte", "test");
  assert.strictEqual(t.status, 0, t.stderr);
  for (const titre of ["===== Automated tests =====", "===== Gherkin scenarios ====="]) assert.ok(!t.stdout.includes(titre), titre);
  lexiqueALaDemande(t.stdout, "test");
});

test("contexte spec : Gherkin, sans checklist (le comment va au plan) ; contexte plan : les exigences de la checklist, sans ses essais ; la stratégie de tests va à la spec, qui donne le niveau", () => {
  assert.ok(lancer("contexte", "spec").stdout.includes("===== Gherkin scenarios ====="));
  assert.ok(!lancer("contexte", "spec").stdout.includes("===== Security checklist ====="));
  // La présentation des écrans sert à chaque spec ; le modèle d'US, seulement à une US créée (pulse-aidd modele us.md).
  assert.ok(lancer("contexte", "spec").stdout.includes("===== Screen presentation ====="));
  assert.ok(!lancer("contexte", "spec").stdout.includes("===== Template: aidd_docs/tasks/<epic>/US-XXX-<nom>.md"));
  const spec = lancer("contexte", "spec").stdout;
  assert.ok(spec.includes("===== Test strategy =====") && spec.includes("## 2. Choose the level") && !spec.includes("## 3. Coverage"), "le niveau seul");
  assert.ok(!spec.includes("## 6. From scenario to test"), "du scénario au test : pour le test-writer");
  const plan = lancer("contexte", "plan").stdout;
  assert.ok(!plan.includes("===== Test strategy ====="));
  assert.ok(plan.includes("===== Security checklist ====="));
  for (let n = 1; n <= 13; n++) assert.ok(plan.includes(`## S${n} – `), `S${n}`);
  assert.doesNotMatch(plan, /^- (?:Burglar test|Test):|^## Burglar sheet/m, "les essais servent à l'audit");
});

test("contexte plan et refine : les règles de découpage, écrites une fois ; refine sans le SKILL de plan ni son modèle", () => {
  for (const commande of ["plan", "refine"]) assert.ok(lancer("contexte", commande).stdout.includes("===== Splitting rules ====="), commande);
  const refine = lancer("contexte", "refine").stdout;
  assert.ok(!refine.includes("===== Plan rules (/pulse:plan) ====="));
  assert.ok(!refine.includes("===== Template: aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md ====="));
});

test("agents test-writer et test-runner disponibles, et cités dans le message d'erreur", () => {
  for (const nom of ["test-writer", "test-runner"]) {
    const r = lancer("agent", nom);
    assert.strictEqual(r.status, 0, nom);
    assert.match(r.stdout, new RegExp(`name: ${nom}`));
  }
  const inconnu = lancer("agent", "inexistant");
  assert.match(inconnu.stdout, /test-writer/);
  assert.match(inconnu.stdout, /test-runner/);
});

// ------------------------------------------------------------ Packs de pile

const fsP = require("fs");
const osP = require("os");
const OUTIL = path.join(RACINE, "bin", "pulse-aidd").split(path.sep).join("/");

// Un projet temporaire, et un dossier de faux packs ajouté au PATH de bash.
function projetAvecPack({ declare, installe }) {
  const d = fsP.mkdtempSync(path.join(osP.tmpdir(), "pulse-pack-"));
  const bin = path.join(d, "faux-bin");
  fsP.mkdirSync(bin);
  if (declare) {
    fsP.mkdirSync(path.join(d, "docs"));
    fsP.writeFileSync(path.join(d, "docs", "technical.md"), `# Technique\n\n## Pile retenue\n\n**Pack de pile Pulse** : ${declare}\n`);
  }
  if (installe) {
    const script = path.join(bin, `pulse-pile-${installe}`);
    fsP.writeFileSync(
      script,
      "#!/usr/bin/env bash\n" +
        'case "$1" in\n' +
        `  info) printf 'id: ${installe}\nnom: Pile ${installe}\nresume: Une pile de test.\nversion: 0.1.0\n' ;;\n` +
        '  contexte) [ "$2" = annuler ] || echo "Consignes du pack pour $2" ;;\n' +
        '  echo) shift; printf "[%s]" "$@" ;;\n' +
        '  relais) printf "%s" "${PULSE_RELAIS_ARGC:-absent}"; env | grep -q "^PULSE_RELAIS_" && printf " (variables restantes)" ;;\n' +
        "  echec) exit 3 ;;\n" +
        "esac\n"
    );
    fsP.chmodSync(script, 0o755);
  }
  const binBash = bin.split(path.sep).join("/");
  // Les packs réellement installés sur la machine (dossiers du PATH qui contiennent un pulse-pile-*) sont retirés : seuls les faux packs comptent.
  const sansPacks = 'P=""; IFS=:; for x in $PATH; do ls "$x"/pulse-pile-* >/dev/null 2>&1 || P="$P:$x"; done; unset IFS';
  const lancerIci = (...args) =>
    spawnSync("bash", ["-c", `${sansPacks}; PATH="$(cd "${binBash}" && pwd)$P" exec bash "${OUTIL}" "$@"`, "pulse-aidd", ...args], { cwd: d, encoding: "utf8" });
  return { d, lancerIci, bin: binBash };
}

test("piles : liste les packs installés, ou le dit s'il n'y en a aucun", () => {
  const avec = projetAvecPack({ installe: "essai" });
  const r = avec.lancerIci("piles");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /essai/);
  assert.match(r.stdout, /Pile essai/);
  assert.match(r.stdout, /Une pile de test\./);
  const sans = projetAvecPack({});
  assert.match(sans.lancerIci("piles").stdout, /Aucun pack de pile installé/);
});

test("piles : sous la ligne de chaque pack, ce que son contexte « piles » dit avant le choix", () => {
  const r = projetAvecPack({ installe: "essai" }).lancerIci("piles");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^- essai : .*\n {2}Consignes du pack pour piles$/m);
});

test("piles : avec le vrai pack Next.js, ses points de vigilance sous la ligne « - next »", { skip: !fsP.existsSync(path.join(RACINE, "..", "pulse-vibe-next", "bin", "pulse-pile-next")) }, () => {
  const bin = path.join(RACINE, "..", "pulse-vibe-next", "bin").split(path.sep).join("/");
  const outil = OUTIL.split(path.sep).join("/");
  const r = spawnSync("bash", ["-c", `PATH="$(cd "${bin}" && pwd):$PATH" exec bash "${outil}" piles`], { cwd: RACINE, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^- next : [^\n]*\n {2}[^\n]*\n(?:.*\n)*? {2}[^\n]*reserved for \*\*non-commercial\*\* use/m);
});

test("pile contexte : sans pack déclaré, sortie vide et code 0", () => {
  const r = projetAvecPack({ installe: "essai" }).lancerIci("pile", "contexte", "implement");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout.trim(), "");
});

test("pile : indique le pack déclaré par le projet et s'il est installé", () => {
  assert.match(projetAvecPack({ declare: "essai", installe: "essai" }).lancerIci("pile").stdout, /essai.*installé/s);
  assert.match(projetAvecPack({ declare: "essai" }).lancerIci("pile").stdout, /non installé/);
  assert.match(projetAvecPack({}).lancerIci("pile").stdout, /Aucun pack de pile déclaré/);
});

test("pile contexte : pack déclaré mais absent, la façon de l'installer et le code 0", () => {
  const r = projetAvecPack({ declare: "essai" }).lancerIci("pile", "contexte", "review");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /\/plugin install pulse-essai@pulseia, puis redémarrer/);
});

test("contexte : ajoute les consignes du pack déclaré et installé", () => {
  const r = projetAvecPack({ declare: "essai", installe: "essai" }).lancerIci("contexte", "fix");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Stack pack: Pile essai ====="), r.stdout.slice(-300));
  assert.match(r.stdout, /Consignes du pack pour fix/);
});

test("contexte : pack déclaré mais absent, un avertissement et aucune erreur", () => {
  const r = projetAvecPack({ declare: "essai" }).lancerIci("etape", "tech");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Stack pack: essai \(not installed\)/);
  assert.match(r.stdout, /pulse-essai@pulseia/);
});

test("contexte : l'en-tête du pack seulement quand le pack a du contenu pour la commande", () => {
  const p = projetAvecPack({ declare: "essai", installe: "essai" });
  assert.doesNotMatch(p.lancerIci("contexte", "annuler").stdout, /===== Stack pack/);
  assert.ok(p.lancerIci("contexte", "fix").stdout.includes("===== Stack pack: Pile essai ====="));
});

test("contexte : sans pack déclaré, aucune section de pack", () => {
  const r = projetAvecPack({ installe: "essai" }).lancerIci("contexte", "implement");
  assert.doesNotMatch(r.stdout, /===== Stack pack/);
});

test("contexte review : la conversation principale sans les consignes du pack, que le reviewer charge lui-même", () => {
  const p = projetAvecPack({ declare: "essai", installe: "essai" });
  for (const args of [["contexte", "review"], ["etape", "review"], ["etape", "review", "--sans-communes"]]) {
    const r = p.lancerIci(...args);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout, /Consignes du pack pour review|===== Stack pack/, args.join(" "));
  }
  assert.match(p.lancerIci("pile", "contexte", "review").stdout, /Consignes du pack pour review/, "le reviewer les obtient par le relais");
  assert.match(p.lancerIci("contexte", "fix").stdout, /Consignes du pack pour fix/, "les commandes qui codent elles-mêmes gardent le pack");
});

test("spirc, auto-fix et implement : la ligne de repli charge le pack avant d'écrire du code, et les règles communes le disent", () => {
  const lireSkill = (nom) => fsP.readFileSync(path.join(RACINE, "skills", nom, "SKILL.md"), "utf8");
  // spirc -d et implement devant vous : l'étape de réalisation affiche la fiche (pulse-aidd realisation etape, marqueur --devant).
  // La boucle est une référence que la commande charge avant la première tâche.
  assert.match(lireSkill("spirc"), /with the implementation marker \(resume: before the first task, the grouped test or the end\): `pulse-aidd reference spirc\/boucle\.md deleguer\.md`/);
  const boucle = fsP.readFileSync(path.join(RACINE, "skills", "spirc", "references", "boucle.md"), "utf8");
  assert.match(boucle, /With `-d`, or when the agent is unavailable \(in both cases, marker started with `--devant`\): read the output of `pulse-aidd realisation etape <Tn> realisation`, stack pack sheet included, in full before writing the first file/);
  assert.match(boucle, /with `-d`, fix here: `pulse-aidd pile contexte implement`, then `pulse-aidd qualite <famille>` for each family of the findings/);
  assert.match(lireSkill("auto-fix"), /without an agent: `pulse-aidd pile contexte fix` before writing code/);
  assert.match(lireSkill("implement"), /A fix made by this conversation outside this step starts with `pulse-aidd pile contexte implement`, read in full, if it is not in the conversation/);
  for (const agent of ["implementer", "fixer"]) assert.match(fsP.readFileSync(path.join(RACINE, "agents", agent + ".md"), "utf8"), /pack is not installed, report it in « À signaler »/);
  const communes = fsP.readFileSync(path.join(RACINE, "references", "regles-communes.md"), "utf8");
  assert.match(communes, /review, spirc, implement, auto-fix: the agents that code or review load them themselves/);
  assert.doesNotMatch(lireSkill("review"), /elles y sont dans les boucles|they are (?:already )?there in the loops/);
});

test("contexte spirc, auto-fix et implement : le pack reste aux agents qui codent (pulse-aidd pile contexte)", () => {
  const p = projetAvecPack({ declare: "essai", installe: "essai" });
  for (const commande of ["spirc", "auto-fix", "implement"]) {
    for (const args of [["contexte", commande], ["etape", commande], ["etape", commande, "--sans-communes"]]) {
      const r = p.lancerIci(...args);
      assert.strictEqual(r.status, 0, r.stderr);
      assert.doesNotMatch(r.stdout, /===== Stack pack|Consignes du pack pour/, args.join(" "));
    }
    assert.match(p.lancerIci("pile", "contexte", commande).stdout, new RegExp("Consignes du pack pour " + commande), "les agents l'obtiennent par le relais");
  }
});

test("contexte spirc, auto-fix et implement : pack déclaré mais absent, l'avertissement d'installation reste affiché", () => {
  const p = projetAvecPack({ declare: "essai" });
  for (const commande of ["spirc", "auto-fix", "implement"]) {
    for (const args of [["contexte", commande], ["etape", commande, "--sans-communes"]]) {
      const r = p.lancerIci(...args);
      assert.strictEqual(r.status, 0, r.stderr);
      assert.match(r.stdout, /Stack pack: essai \(not installed\)[\s\S]*\/plugin install pulse-essai@pulseia/, args.join(" "));
    }
  }
  assert.doesNotMatch(projetAvecPack({}).lancerIci("contexte", "spirc").stdout, /===== Stack pack/, "sans pack déclaré, rien");
});

test("pile <sous-commande> : relaie vers le pack déclaré, arguments et code de sortie compris", () => {
  const p = projetAvecPack({ declare: "essai", installe: "essai" });
  const r = p.lancerIci("pile", "echo", "recette", "deux mots");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, "[recette][deux mots]");
  assert.strictEqual(p.lancerIci("pile", "echec").status, 3);
});

test("pile <sous-commande> : sans pack déclaré ou pack absent, message et code 1", () => {
  const sans = projetAvecPack({ installe: "essai" }).lancerIci("pile", "recette", "connexion");
  assert.strictEqual(sans.status, 1);
  assert.match(sans.stdout + sans.stderr, /Aucun pack de pile déclaré/);
  const absent = projetAvecPack({ declare: "essai" }).lancerIci("pile", "recette", "connexion");
  assert.strictEqual(absent.status, 1);
  assert.match(absent.stdout + absent.stderr, /pulse-essai@pulseia/);
});

test("contexte rediger : règles communes, règles de rédaction, modèle de la voix (le texte de page : chargé par le redacteur)", () => {
  const r = lancer("contexte", "rediger");
  assert.strictEqual(r.status, 0, r.stderr);
  for (const titre of ["===== Pulse common rules =====", "===== Write the page copy =====", "===== Template: docs/voix.md ====="])
    assert.ok(r.stdout.includes(titre), titre);
  assert.ok(!r.stdout.includes("===== Template: docs/textes/<page>.md ====="));
});

test("textes verifier : relaie vers le contrôle des tics d'écriture IA", () => {
  const r = spawnSync("bash", ["bin/pulse-aidd", "textes", "verifier", "-"], { cwd: RACINE, encoding: "utf8", input: "Un projet crucial.\n" });
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /LEX-001/);
});

test("motifs d'écrans : lancés par plan pour un tableau, un graphique ou une page vitrine sans maquette (ui les laisse à ses agents)", () => {
  assert.ok(!lancer("contexte", "plan").stdout.includes("===== Screen patterns ====="));
  assert.match(fsP.readFileSync(path.join(RACINE, "skills", "plan", "SKILL.md"), "utf8"), /Run `pulse-aidd reference ui\/motifs\.md` only when a screen without a retained mockup has a data table/);
  assert.ok(!lancer("contexte", "ui").stdout.includes("===== Screen patterns ====="));
});

test("identite extraire et maquettes verifier : relaient vers leurs scripts", () => {
  const vide = fsP.mkdtempSync(path.join(osP.tmpdir(), "pulse-relais-"));
  const i = lancer("identite", "extraire", vide);
  assert.strictEqual(i.status, 0, i.stdout + i.stderr);
  assert.match(i.stdout, /non trouvé/);
  fsP.writeFileSync(path.join(vide, "p.html"), "<html><body><h1 style=\"background-clip: text\">A</h1></body></html>\n");
  const m = lancer("maquettes", "verifier", path.join(vide, "p.html"));
  assert.strictEqual(m.status, 1, m.stdout + m.stderr);
  assert.match(m.stdout, /Texte en dégradé de couleur/);
});

test("comparer : relaie ses options de rangement (--ranger, --retenir) vers son script", () => {
  const r = lancer("comparer", "docs/design/identite", "--ranger"); // absent de la racine du plugin : rien à ranger
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^prochain: 1$/m);
  assert.strictEqual(lancer("comparer", "docs/design/identite", "--retenir").status, 1);
  assert.strictEqual(lancer("comparer", "skills", "--ranger").status, 2, "hors des dossiers de design : refusé");
});

const fs = require("fs");
const os = require("os");
const dans = (dossier, ...args) => spawnSync("bash", [OUTIL, ...args], { cwd: dossier, encoding: "utf8" });

test("modele, agent et etape refusent un chemin hors du plugin", () => {
  for (const args of [["modele", "../../.env"], ["modele", "/etc/passwd"], ["agent", "../hooks/hooks"]]) {
    const r = lancer(...args);
    assert.strictEqual(r.status, 1, args.join(" "));
    assert.doesNotMatch(r.stdout, /SECRET|root:/);
  }
  const e = lancer("etape", "../hooks");
  assert.strictEqual(e.status, 0, "etape ne sort jamais en erreur");
  assert.match(e.stdout, /Commande inconnue/);
});

test("installer-ci garde un verifier.js adapté, sauf avec --forcer", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-ci-"));
  fs.mkdirSync(path.join(d, "scripts"));
  fs.writeFileSync(path.join(d, "scripts", "verifier.js"), "// adapté\n");
  const r = dans(d, "installer-ci");
  assert.strictEqual(r.status, 1);
  assert.strictEqual(fs.readFileSync(path.join(d, "scripts", "verifier.js"), "utf8"), "// adapté\n");
  assert.strictEqual(dans(d, "installer-ci", "--forcer").status, 0);
  assert.match(fs.readFileSync(path.join(d, "scripts", "verifier.js"), "utf8"), /DEBUT-MOTIFS/);
});

test("installer-hook : le commit d'une clé est refusé, même hors de Claude", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-hook-"));
  const git = (...a) => spawnSync("git", a, { cwd: d, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "T");
  assert.strictEqual(dans(d, "installer-hook").status, 0);
  fs.writeFileSync(path.join(d, "app.js"), `const k = "${["sk", "live", "4eC39HqLyjWDarjtT1zdp7dc"].join("_")}";\n`);
  git("add", "app.js");
  const r = git("commit", "-m", "x");
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr + r.stdout, /Commit annulé/);
  fs.writeFileSync(path.join(d, "app.js"), "const k = process.env.STRIPE_KEY;\n");
  git("add", "app.js");
  assert.strictEqual(git("commit", "-q", "-m", "x").status, 0);
});

test("installer-hook n'installe rien si scripts/verifier.js est une ancienne version", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-hook-ancien-"));
  spawnSync("git", ["init", "-q", "-b", "main"], { cwd: d });
  fs.mkdirSync(path.join(d, "scripts"));
  fs.writeFileSync(path.join(d, "scripts", "verifier.js"), "// ancienne version\n");
  const r = dans(d, "installer-hook");
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /ancienne version/);
  assert.ok(!fs.existsSync(path.join(d, ".git", "hooks", "pre-commit")));
});

test("pulse-aidd.cmd fonctionne depuis cmd.exe (Windows)", { skip: process.platform !== "win32" }, () => {
  const r = spawnSync("cmd.exe", ["/d", "/c", path.join(RACINE, "bin", "pulse-aidd.cmd"), "modele", "lexique.md"], { encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.length > 0);
});

function depotHook(prefixe) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefixe));
  const git = (...a) => spawnSync("git", a, { cwd: d, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "T");
  return { d, git };
}
const cleHook = () => `const k = "${["sk", "live", "4eC39HqLyjWDarjtT1zdp7dc"].join("_")}";\n`;

test("installer-hook : sans scripts/verifier.js (nouveau worktree), la copie gardée par Git contrôle le commit", () => {
  const { d, git } = depotHook("pulse-hook-absent-");
  assert.strictEqual(dans(d, "installer-hook").status, 0);
  assert.ok(fs.existsSync(path.join(d, ".git", "pulse", "verifier.js")), "copie de secours");
  fs.rmSync(path.join(d, "scripts", "verifier.js"));
  fs.writeFileSync(path.join(d, "a.txt"), "bonjour\n");
  git("add", "a.txt");
  const sain = git("commit", "-q", "-m", "x");
  assert.strictEqual(sain.status, 0, sain.stderr + sain.stdout);
  fs.writeFileSync(path.join(d, "app.js"), cleHook());
  git("add", "app.js");
  const r = git("commit", "-m", "y");
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr + r.stdout, /Commit annulé/);
});

test("installer-hook : contrôle introuvable (ni scripts/verifier.js, ni copie) : commit refusé, avec ce qui s'est passé et comment réparer", () => {
  const { d, git } = depotHook("pulse-hook-perdu-");
  assert.strictEqual(dans(d, "installer-hook").status, 0);
  fs.rmSync(path.join(d, "scripts", "verifier.js"));
  fs.rmSync(path.join(d, ".git", "pulse", "verifier.js"));
  fs.writeFileSync(path.join(d, "a.txt"), "bonjour\n");
  git("add", "a.txt");
  const r = git("commit", "-q", "-m", "x");
  assert.notStrictEqual(r.status, 0);
  const message = r.stderr + r.stdout;
  // Ce qui s'est passé, en mots simples.
  assert.match(message, /Commit annulé/);
  assert.match(message, /contrôle des secrets/);
  assert.match(message, /introuvable/);
  assert.match(message, /restent en place/, "la personne sait que son travail attend");
  // La solution : la commande Pulse, ou l'outil, puis refaire le commit.
  assert.match(message, /\/pulse:cicd/);
  assert.match(message, /pulse-aidd installer-hook/);
  assert.match(message, /refaites le commit/);
  // Les fichiers restent prêts : rien n'a été retiré de l'index.
  assert.match(git("diff", "--cached", "--name-only").stdout, /a\.txt/);
});

test("verifier --index : seulement les fichiers préparés, avec le message d'avant commit ; verifier seul inchangé", () => {
  const { d, git } = depotHook("pulse-verifier-index-");
  fs.writeFileSync(path.join(d, "a.txt"), "bonjour\n");
  git("add", "a.txt");
  assert.strictEqual(git("commit", "-q", "-m", "x").status, 0);
  fs.writeFileSync(path.join(d, "brouillon.js"), cleHook()); // pas préparé : hors du contrôle d'avant commit
  fs.writeFileSync(path.join(d, "b.txt"), "propre\n");
  git("add", "b.txt");
  const sain = dans(d, "verifier", "--index");
  assert.strictEqual(sain.status, 0, sain.stdout + sain.stderr);
  assert.match(sain.stdout, /\(1 fichiers contrôlés\)/);
  fs.writeFileSync(path.join(d, "app.js"), cleHook());
  git("add", "app.js");
  const refus = dans(d, "verifier", "--index");
  assert.strictEqual(refus.status, 1, refus.stdout + refus.stderr);
  assert.match(refus.stderr, /❌ Commit annulé : un secret allait être enregistré/);
  assert.match(refus.stderr, /app\.js/);
  assert.doesNotMatch(refus.stderr, /brouillon\.js/);
  const complet = dans(d, "verifier");
  assert.strictEqual(complet.status, 1);
  assert.match(complet.stderr, /❌ Vérification échouée/);
});

test("installer-hook : un hooksPath réglé pour tous les projets n'est jamais modifié", () => {
  const { d } = depotHook("pulse-hook-global-");
  const globaux = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-hooks-globaux-"));
  const config = path.join(globaux, "gitconfig");
  fs.writeFileSync(config, `[core]\n\thooksPath = ${globaux.split(path.sep).join("/")}\n`);
  const r = spawnSync("bash", [OUTIL, "installer-hook"], { cwd: d, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: config } });
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /node scripts\/verifier\.js --index/);
  assert.deepStrictEqual(fs.readdirSync(globaux), ["gitconfig"]);
});

test("référence « Examiner une tâche » : dans le contexte de review ; chargée par la boucle de spirc au premier examen", () => {
  const r = lancer("contexte", "review");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Examine a task ====="), "review");
  const spirc = lancer("contexte", "spirc");
  assert.strictEqual(spirc.status, 0, spirc.stderr);
  assert.ok(!spirc.stdout.includes("===== Examine a task ====="), "spirc : à la demande");
  assert.match(fsP.readFileSync(path.join(RACINE, "skills", "spirc", "SKILL.md"), "utf8"), /`pulse-aidd reference spirc\/boucle\.md deleguer\.md`/, "spirc charge la boucle");
  assert.match(fsP.readFileSync(path.join(RACINE, "skills", "spirc", "references", "boucle.md"), "utf8"), /\*\*Examine\*\*: at the first examination only, load `pulse-aidd reference examen\.md filet\.md`/, "la boucle charge l'examen");
  assert.ok(lancer("reference", "examen.md").stdout.includes("Examine a task"), "la référence s'affiche");
});

test("etape --sans-communes : les consignes du pack restent", () => {
  const r = projetAvecPack({ declare: "essai", installe: "essai" }).lancerIci("etape", "fix", "--sans-communes");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Consignes du pack pour fix/);
  assert.doesNotMatch(r.stdout, /===== Pulse common rules =====/);
});

test("etape --sans-communes : une ligne rappelle que les règles communes sont déjà chargées", () => {
  const sans = lancer("etape", "commit", "--sans-communes").stdout;
  assert.ok(sans.includes("(Common rules, core and modules: already loaded. Chained: its Process; reloaded after compaction: all its sections.)"));
  assert.ok(!lancer("etape", "commit").stdout.includes("Common rules: already loaded"));
});

test("contexte review : sans le modèle de rapport (chargé à l'étape du rapport) ni la checklist (chargée par le reviewer), chaque partie sous 30 000 caractères", () => {
  const r = lancer("contexte", "review");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(!r.stdout.includes("===== Template: review report ====="));
  // Les deux parties que le SKILL.md injecte redonnent tout le contexte ; la seconde est vide quand la première suffit (parties.js).
  const parties = [1, 2].map((n) => lancer("contexte", "review", "--partie", String(n)));
  parties.forEach((partie, i) => assert.ok(partie.status === 0 && partie.stdout.length < 30000, `partie ${i + 1} : ${partie.stdout.length} caractères`));
  assert.ok(parties[0].stdout.length > 0, "partie 1 affichée");
  assert.strictEqual(parties.map((p) => p.stdout.replace(/^\(Command context, part \d+ of \d+\.\)\n/, "")).join(""), r.stdout, "aucun bloc perdu entre les parties");
  assert.ok(!r.stdout.includes("===== Security checklist ====="));
  assert.ok(!lancer("contexte", "spirc").stdout.includes("===== Security checklist ====="), "spirc sans checklist");
  assert.ok(lancer("contexte", "plan").stdout.includes("===== Security checklist ="), "plan la garde");
  assert.ok(!lancer("contexte", "security").stdout.includes("===== Security checklist ====="), "security sans checklist : l'auditeur la charge");
});

test("contexte spirc : règles communes ; lexique, modèle de revue et références de réalisation à la demande", () => {
  const r = lancer("contexte", "spirc");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("===== Pulse common rules ====="), "règles communes");
  lexiqueALaDemande(r.stdout, "spirc");
  for (const titre of ["===== Template: review report =====", "===== Work in a worktree =====", "===== Automated tests =====", "===== Project memory rules =====", "===== Security checklist =====", "===== Sending the work ====="])
    assert.ok(!r.stdout.includes(titre), titre);
});

// ------------------------------------------------------------ Relais PowerShell et cmd

// Environnement d'un processus enfant : chaque clé donnée remplace celle du même nom, quelle que soit la casse (Path, PATH).
function environnement(remplacements) {
  const env = {};
  const cles = Object.keys(remplacements).map((k) => k.toLowerCase());
  for (const [k, v] of Object.entries(process.env)) if (!cles.includes(k.toLowerCase())) env[k] = v;
  return { ...env, ...remplacements };
}

const litteral = (texte) => `'${String(texte).replace(/'/g, "''")}'`;

// Lance un relais .ps1 depuis PowerShell, comme l'outil PowerShell de Claude Code ; le script passe en
// -EncodedCommand, pour que ses guillemets ne dépendent pas de la ligne de commande de ce test.
function viaPowerShell(exe, relais, args, options = {}) {
  const script = `& ${litteral(relais)} ${args.map(litteral).join(" ")}; if ($null -eq $LASTEXITCODE) { exit 1 }; exit $LASTEXITCODE`;
  const encode = Buffer.from(script, "utf16le").toString("base64");
  return spawnSync(exe, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encode], { encoding: "utf8", ...options });
}

// Windows PowerShell 5.1 (toujours présent sous Windows) et PowerShell 7 s'il est installé.
const POWERSHELLS =
  process.platform !== "win32"
    ? []
    : [
        path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
        ...(spawnSync("where", ["pwsh.exe"], { encoding: "utf8" }).stdout || "").split(/\r?\n/).filter(Boolean).slice(0, 1),
      ].filter((f) => fsP.existsSync(f));
const sansPowerShell = POWERSHELLS.length === 0 && "PowerShell absent (hors Windows)";
const RELAIS_PS1 = path.join(RACINE, "bin", "pulse-aidd.ps1");

test("relais .ps1 : bash relit les arguments dans l'environnement, tels quels, puis les efface", () => {
  // Ce que fait le relais .ps1, rejoué sur toutes les plateformes.
  const arg = 'a&b "c" d|e>f';
  const r = spawnSync("bash", ["bin/pulse-aidd"], { cwd: RACINE, encoding: "utf8", env: environnement({ PULSE_RELAIS_ARGC: "2", PULSE_RELAIS_ARG_0: "reference", PULSE_RELAIS_ARG_1: arg }) });
  assert.strictEqual(r.status, 1, r.stderr);
  assert.ok(r.stdout.includes(`Référence introuvable : ${arg}.`), r.stdout);
  // pulse-aidd pile <…> relance l'outil du pack : il ne doit plus voir ces variables.
  const pack = projetAvecPack({ declare: "essai", installe: "essai" });
  const p = spawnSync("bash", ["-c", `PATH="$(cd "${pack.bin}" && pwd):$PATH" exec bash "${OUTIL}"`], {
    cwd: pack.d,
    encoding: "utf8",
    env: environnement({ PULSE_RELAIS_ARGC: "2", PULSE_RELAIS_ARG_0: "pile", PULSE_RELAIS_ARG_1: "relais" }),
  });
  assert.strictEqual(p.stdout, "absent", p.stdout + p.stderr);
});

test("relais .ps1 : un nombre d'arguments non numérique ou démesuré ne s'exécute pas, et vaut zéro", () => {
  const d = fsP.mkdtempSync(path.join(osP.tmpdir(), "pulse-argc-"));
  const temoin = path.join(d, "execute").split(path.sep).join("/");
  for (const argc of [`a[$(touch "${temoin}")]`, `x[$(touch "${temoin}")]+1`, "99999999", "-1", "2+3"]) {
    const r = spawnSync("bash", ["bin/pulse-aidd"], { cwd: RACINE, encoding: "utf8", timeout: 20000, env: environnement({ PULSE_RELAIS_ARGC: argc, PULSE_RELAIS_ARG_0: "reference" }) });
    assert.strictEqual(r.status, 0, `${argc} : ${r.stderr}`);
    assert.match(r.stdout, /pulse-aidd contexte <commande>/, `${argc} : sans argument, l'aide`);
    assert.ok(!fsP.existsSync(path.join(d, "execute")), `${argc} : expression exécutée`);
  }
});

test("relais .ps1 : avec des arguments sur la ligne de commande, l'environnement est ignoré puis effacé", () => {
  const r = spawnSync("bash", ["bin/pulse-aidd", "reference", "x"], {
    cwd: RACINE,
    encoding: "utf8",
    env: environnement({ PULSE_RELAIS_ARGC: "2", PULSE_RELAIS_ARG_0: "secrets", PULSE_RELAIS_ARG_1: "envoyer" }),
  });
  assert.strictEqual(r.status, 1, r.stderr);
  assert.ok(r.stdout.includes("Référence introuvable : x."), r.stdout);
  const pack = projetAvecPack({ declare: "essai", installe: "essai" });
  const p = spawnSync("bash", ["-c", `PATH="$(cd "${pack.bin}" && pwd):$PATH" exec bash "${OUTIL}" pile relais`], {
    cwd: pack.d,
    encoding: "utf8",
    env: environnement({ PULSE_RELAIS_ARGC: "1", PULSE_RELAIS_ARG_0: "secrets", PULSE_RELAIS_ARG_7: "reste" }),
  });
  assert.strictEqual(p.stdout, "absent", p.stdout + p.stderr);
});

test("piles : les relais .ps1 et .cmd d'un pack ne comptent pas comme d'autres packs", () => {
  const avec = projetAvecPack({ installe: "essai" });
  for (const ext of ["ps1", "cmd"]) {
    const f = path.join(avec.d, "faux-bin", `pulse-pile-essai.${ext}`);
    fsP.writeFileSync(f, "#!/bin/sh\n");
    fsP.chmodSync(f, 0o755);
  }
  const r = avec.lancerIci("piles");
  assert.strictEqual((r.stdout.match(/^- essai /gm) || []).length, 1, r.stdout);
  assert.doesNotMatch(r.stdout, /essai\.(ps1|cmd)/);
});

test("relais .ps1 (Windows) : « & », espaces, guillemets et accents arrivent tels quels, sans rien exécuter", { skip: sansPowerShell }, () => {
  for (const exe of POWERSHELLS) {
    const d = fsP.mkdtempSync(path.join(osP.tmpdir(), "pulse-ps1-"));
    const arg = 'x&type>inj.txt c "d" é';
    const r = viaPowerShell(exe, RELAIS_PS1, ["reference", arg], { cwd: d });
    assert.strictEqual(r.status, 1, `${exe} : ${r.stdout}${r.stderr}`);
    assert.ok(r.stdout.includes(`Référence introuvable : ${arg}.`), `${exe} : ${r.stdout}`);
    assert.ok(!fsP.existsSync(path.join(d, "inj.txt")), `${exe} : la suite de « & » a été exécutée`);
    const v = viaPowerShell(exe, RELAIS_PS1, ["modele", "lexique.md"], { cwd: d });
    assert.strictEqual(v.status, 0, `${exe} : ${v.stderr}`);
    assert.strictEqual(v.stdout.replace(/\r\n/g, "\n"), fsP.readFileSync(path.join(RACINE, "templates", "lexique.md"), "utf8"), exe);
  }
});

const PWSH7 = POWERSHELLS.find((f) => /pwsh\.exe$/i.test(f));
test("relais .ps1 (PowerShell 7) : des appels en parallèle gardent chacun leurs arguments", { skip: !PWSH7 && "PowerShell 7 absent" }, () => {
  const script =
    `$r = 1..12 | ForEach-Object -ThrottleLimit 12 -Parallel { $o = (& ${litteral(RELAIS_PS1)} reference "v$_" "w$_") -join ' '; ` +
    `if ($o -notlike "*introuvable : v$_.*") { "melange $_ : $o" } }; $r; exit 0`;
  const r = spawnSync(PWSH7, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { encoding: "utf8", timeout: 120000 });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout.trim(), "", r.stdout);
});

test("relais .ps1 et .cmd (Windows) : depuis un dossier avec espaces et accents", { skip: sansPowerShell }, () => {
  const plugin = path.join(fsP.mkdtempSync(path.join(osP.tmpdir(), "pulse-chemin-")), "Jérôme et Cie", "plugin");
  fsP.mkdirSync(path.join(plugin, "bin"), { recursive: true });
  fsP.mkdirSync(path.join(plugin, "templates"));
  for (const f of ["pulse-aidd", "pulse-aidd.ps1", "pulse-aidd.cmd"]) fsP.copyFileSync(path.join(RACINE, "bin", f), path.join(plugin, "bin", f));
  fsP.copyFileSync(path.join(RACINE, "templates", "lexique.md"), path.join(plugin, "templates", "lexique.md"));
  const attendu = fsP.readFileSync(path.join(plugin, "templates", "lexique.md"), "utf8");
  for (const exe of POWERSHELLS) {
    const r = viaPowerShell(exe, path.join(plugin, "bin", "pulse-aidd.ps1"), ["modele", "lexique.md"]);
    assert.strictEqual(r.status, 0, `${exe} : ${r.stderr}`);
    assert.strictEqual(r.stdout.replace(/\r\n/g, "\n"), attendu, exe);
  }
  const c = spawnSync("cmd.exe", ["/d", "/c", path.join(plugin, "bin", "pulse-aidd.cmd"), "modele", "lexique.md"], { encoding: "utf8" });
  assert.strictEqual(c.status, 0, c.stderr);
  assert.strictEqual(c.stdout.replace(/\r\n/g, "\n"), attendu);
});

test("relais .ps1 et .cmd (Windows) : sans Git for Windows, un message clair et le code 127", { skip: sansPowerShell }, () => {
  const vide = fsP.mkdtempSync(path.join(osP.tmpdir(), "pulse-sans-git-"));
  const sys = process.env.SystemRoot || "C:\\Windows";
  const sansGit = (exe) =>
    environnement({
      Path: [path.join(sys, "System32"), sys, path.dirname(exe)].join(";"),
      ProgramW6432: vide,
      ProgramFiles: vide,
      "ProgramFiles(x86)": vide,
      LOCALAPPDATA: vide,
    });
  for (const exe of POWERSHELLS) {
    const r = viaPowerShell(exe, RELAIS_PS1, ["modele", "lexique.md"], { env: sansGit(exe) });
    assert.strictEqual(r.status, 127, `${exe} : ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /pulse-aidd : le bash de Git for Windows est introuvable/, exe);
  }
  const cmd = path.join(sys, "System32", "cmd.exe");
  const c = spawnSync(cmd, ["/d", "/c", path.join(RACINE, "bin", "pulse-aidd.cmd"), "modele", "lexique.md"], { encoding: "utf8", env: sansGit(cmd) });
  assert.strictEqual(c.status, 127, c.stdout + c.stderr);
  assert.match(c.stderr, /pulse-aidd : le bash de Git for Windows est introuvable/);
});

test("limite connue (Windows) : sous une stratégie Restricted, PowerShell refuse le relais .ps1 sans se replier sur le .cmd", { skip: sansPowerShell }, () => {
  // Une stratégie imposée par l'entreprise fait de même : la règle commune renvoie alors à l'outil Bash.
  const exe = POWERSHELLS[0];
  const script = `& ${litteral(RELAIS_PS1)} modele lexique.md; if ($null -eq $LASTEXITCODE) { exit 1 }; exit $LASTEXITCODE`;
  const r = spawnSync(exe, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Restricted", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { encoding: "utf8" });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /about_Execution_Policies/);
  assert.match(fsP.readFileSync(path.join(RACINE, "references", "regles-communes.md"), "utf8"), /tools with the Bash tool[^\n]*from PowerShell, their `\.ps1` relay runs them too, unless the company blocks scripts/);
});

// ------------------------------------------------------------ Aide et commandes inconnues

// Sous-commandes de premier niveau d'un outil bash : étiquettes « nom) » du dernier « case "$1" in ».
function sousCommandes(texte) {
  return [...texte.slice(texte.lastIndexOf('case "$1" in')).matchAll(/^ {2}([a-z][a-z|-]*)\)/gm)].flatMap((m) => m[1].split("|"));
}

test("aide : pulse-aidd sans argument liste exactement ses sous-commandes, et rien du code", () => {
  const aide = lancer().stdout;
  const listees = new Set([...aide.matchAll(/^ {2}pulse-aidd ([a-z][a-z-]*)/gm)].map((m) => m[1]));
  const code = new Set(sousCommandes(fsP.readFileSync(path.join(RACINE, "bin", "pulse-aidd"), "utf8")));
  assert.deepStrictEqual([...listees].sort(), [...code].sort());
  assert.doesNotMatch(aide, /RACINE=|PULSE_RELAIS|^#!/m);
});

test("aide : la ligne secrets cite chaque action de secrets.js", () => {
  const ligne = lancer().stdout.split("\n").find((l) => l.startsWith("  pulse-aidd secrets"));
  const citees = ligne.match(/\(([^;)]*)/)[1].split(",").map((s) => s.trim()).sort();
  const source = fsP.readFileSync(path.join(RACINE, "skills", "secrets", "scripts", "secrets.js"), "utf8");
  const actions = [...source.slice(source.indexOf("function principal")).matchAll(/case "([a-z-]+)":/g)].map((m) => m[1]).sort();
  assert.deepStrictEqual(citees, actions);
});

test("contexte d'une commande inconnue : un message, sans charger les règles communes", () => {
  for (const nom of ["inconnue", "", "../hooks"]) {
    const r = lancer("contexte", nom);
    assert.strictEqual(r.status, 0, "contexte ne sort jamais en erreur");
    assert.match(r.stdout, /commande inconnue/, nom);
    assert.doesNotMatch(r.stdout, /Pulse common rules/, nom);
  }
});

test("contexte de chaque commande du cœur : reconnue", () => {
  for (const s of fsP.readdirSync(path.join(RACINE, "skills"))) assert.doesNotMatch(lancer("contexte", s).stdout, /commande inconnue/, s);
});

// Modules des règles communes (tâches T, relecture C, réalisation R) : chaque commande reçoit ceux de sa ligne de la matrice.
const MODULES = { T: "===== Task rules =====", C: "===== Review rules =====", R: "===== Implementation rules =====" };
const MATRICE = {
  "": ["audit-website", "brainstorm", "cicd", "deploy", "explain", "learn", "memory", "nouveau", "overview", "perf", "prd", "rediger", "search-console", "secrets", "tech"],
  T: ["us", "spec", "plan", "refine", "guide", "get-help", "pr", "init"],
  C: ["security", "seo"],
  TC: ["ui"],
  TR: ["status", "commit", "annuler", "fix", "auto-fix"],
  TCR: ["test", "review", "implement", "spirc"],
};

test("contexte : le noyau puis les modules de la matrice (T tâches, C relecture, R réalisation)", () => {
  for (const [modules, commandes] of Object.entries(MATRICE)) {
    for (const commande of commandes) {
      const r = lancer("contexte", commande);
      assert.strictEqual(r.status, 0, r.stderr);
      assert.ok(r.stdout.includes("===== Pulse common rules ====="), `${commande} : noyau`);
      for (const [lettre, titre] of Object.entries(MODULES))
        assert.strictEqual(r.stdout.includes(titre), modules.includes(lettre), `${commande} : module ${lettre}`);
    }
  }
});

test("contexte explain n'a pas « ## 6. Les constats de relecture » ; contexte review l'a, dans les règles de relecture", () => {
  assert.ok(!lancer("contexte", "explain").stdout.includes("Each finding of a review"));
  assert.ok(lancer("contexte", "review").stdout.includes("Each finding of a review"));
});

test("etape --sans-communes : ni noyau ni modules", () => {
  const r = lancer("etape", "review", "--sans-communes");
  assert.strictEqual(r.status, 0, r.stderr);
  for (const titre of ["===== Pulse common rules =====", ...Object.values(MODULES)]) assert.ok(!r.stdout.includes(titre), titre);
  assert.ok(lancer("etape", "review").stdout.includes(MODULES.C), "sans l'option : les modules suivent");
});

test("MATRICE des modules : chaque commande du dossier skills/ y figure, une seule fois", () => {
  const dossiers = require("fs").readdirSync(path.join(RACINE, "skills")).sort();
  const listees = Object.values(MATRICE).flat();
  assert.deepStrictEqual([...listees].sort(), dossiers);
});

test("etape --sans-noyau : sans le noyau, avec les modules de l'étape, et une ligne qui le dit", () => {
  const r = lancer("etape", "commit", "--sans-noyau");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(!r.stdout.includes("===== Pulse common rules ====="), "sans le noyau");
  assert.ok(r.stdout.includes(MODULES.T) && r.stdout.includes(MODULES.R) && !r.stdout.includes(MODULES.C), "modules T et R de commit");
  assert.ok(r.stdout.includes("(Common rules (core): already loaded"), "la ligne dit que seul le noyau est omis");
  assert.ok(lancer("etape", "commit", "--sans-communes").stdout.includes("(Common rules, core and modules: already loaded"), "la ligne dit que noyau et modules sont omis");
  assert.match(lancer().stdout, /etape <commande> --sans-noyau/);
});
