// Tests de la collecte et de la construction de la visite (scripts/overview/collecter.js, construire.js, index.js).
// Les projets d'essai de tests/fixtures/overview/ sont copiés dans un dossier temporaire, puis initialisés en dépôt Git.
// Lancer : node --test plugins/pulse-vibe/tests/overview-collecte.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const ESSAIS = path.join(__dirname, "fixtures", "overview");
const { Collecte } = require(path.join(RACINE, "scripts", "overview", "collecter.js"));
const { valider } = require(path.join(RACINE, "scripts", "overview", "format.js"));
const { construire, dossierVisite, texteDonnees } = require(path.join(RACINE, "scripts", "overview", "construire.js"));

const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8" });
function projet(nom, { depot = true } = {}) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), `pulse-overview-${nom}-`));
  fs.cpSync(path.join(ESSAIS, nom), dossier, { recursive: true });
  if (depot) git(dossier, "init", "-q");
  return dossier;
}
const collecter = (dossier) => new Collecte(dossier).lancer().toJSON();
const par = (inv) => new Map(inv.elements.map((e) => [e.id, e]));
const lancer = (cwd, ...args) => spawnSync("bash", [path.join(RACINE, "bin", "pulse-aidd"), "overview", ...args], { cwd, encoding: "utf8" });

test("collecte : projet de réservation, faits par type et par niveau, inventaire valide", () => {
  const inv = collecter(projet("reservation"));
  assert.deepStrictEqual(valider(inv), []);
  const e = par(inv);
  assert.strictEqual(e.get("application:application").titre, "Atelier Terre");
  assert.deepStrictEqual(inv.elements.filter((x) => x.type === "us").map((x) => x.id).sort(), ["us:US-001", "us:US-002", "us:US-003", "us:US-004"]);
  assert.ok(e.get("acteur:client").sources.length >= 3, "client, cliente et clients regroupés");
  assert.strictEqual(e.get("scenario:US-002-1").niveau, "repere");
  assert.ok(e.get("scenario:US-002-1").liens.includes("critere:US-002-1"));
  assert.strictEqual(e.get("scenario:US-002-3").details.ecart, "non-repere", "scénario d'intégration qu'aucun test ne cite");
  assert.strictEqual(e.get("us:US-002").niveau, "repere");
  assert.strictEqual(e.get("us:US-001").niveau, "decrit");
  assert.deepStrictEqual(e.get("us:US-002").details.plan, { fichier: "aidd_docs/tasks/ateliers/PLAN-SPEC-US-002-reserver.md", taches: 3, faites: 2 });
  assert.ok(e.get("fonctionnalite:reserver-un-creneau").liens.includes("us:US-002"));
  assert.strictEqual(e.get("service:resend").details.role, "envoi d'e-mails");
  assert.strictEqual(e.get("objet:creneau").titre, "Créneau");
  assert.deepStrictEqual(inv.meta.parcours, ["US-004", "US-001", "US-002", "US-003"]);
  assert.strictEqual(inv.meta.pack, "next");
  assert.strictEqual(inv.elements.filter((x) => x.niveau === "a-confirmer").length, 0, "US-003 « détaillée lors de sa spec » et sans fiche n'est pas un écart");
});

test("collecte : chaque règle « à confirmer » se déclenche, et un exemple proche ne la déclenche pas", () => {
  const e = par(collecter(projet("divergent")));
  // Déclenchées.
  assert.match(e.get("us:US-004").raison, /renvoie vers sa fiche/);
  assert.match(e.get("us:US-006").raison, /manque dans la liste/);
  assert.match(e.get("critere:US-001-2").raison, /Étant donné/);
  assert.match(e.get("scenario:US-001-3").raison, /Aucun critère n° 3/);
  assert.match(e.get("scenario:US-001-s1").raison, /pas d'étiquette/);
  const t = e.get("test:US-009-1@tests/reserver.test.js");
  assert.strictEqual(t.details.ecart, "non-decrit");
  // Exemples proches : US « En attente » dont la fiche manque, critère lisible, scénario avec critère.
  assert.strictEqual(e.get("us:US-005").niveau, "decrit");
  assert.strictEqual(e.get("critere:US-001-1").niveau, "decrit");
  assert.notStrictEqual(e.get("scenario:US-001-1").niveau, "a-confirmer");
});

test("collecte : deux acteurs aux noms proches sont à confirmer, des noms éloignés ou une variante ne le sont pas", () => {
  const d = projet("idee-seule");
  fs.appendFileSync(path.join(d, "docs", "brief.md"), "| Jardinière | Une voisine | Une parcelle |\n| Gestionnaire | La mairie | Suivre |\n| Gestionaire | Faute de frappe | Suivre |\n| Trésorier | L'association | Encaisser |\n");
  const e = par(collecter(d));
  assert.ok(e.get("acteur:jardinier"), "jardinier et jardinière regroupés");
  assert.match(e.get("acteur:gestionair").raison || "", /même personne/);
  assert.strictEqual(e.get("acteur:gestionnair").niveau, "decrit");
  assert.strictEqual(e.get("acteur:tresorier").niveau, "decrit");
});

test("collecte : les fichiers d'environnement ne sont jamais lus ni nommés, seulement comptés", () => {
  const d = projet("reservation");
  fs.writeFileSync(path.join(d, ".env"), "SECRET_PULSE_TEST=ne-pas-lire\n");
  fs.writeFileSync(path.join(d, ".env.example"), "SECRET_PULSE_TEST=\n");
  fs.mkdirSync(path.join(d, "tests"), { recursive: true });
  fs.writeFileSync(path.join(d, "tests", ".env.test"), "US-002-3=SECRET_PULSE_TEST\n");
  const inv = collecter(d);
  const texte = JSON.stringify(inv);
  assert.doesNotMatch(texte, /SECRET_PULSE_TEST|\.env/);
  assert.strictEqual(inv.meta.perimetre.exclus, 3);
});

test("collecte : mêmes identifiants d'un lancement à l'autre ; projet hors Git lu par son dossier", () => {
  const d = projet("reservation");
  const ids = (inv) => inv.elements.map((x) => x.id).sort();
  assert.deepStrictEqual(ids(collecter(d)), ids(collecter(d)));
  const sansGit = projet("documente-sans-code", { depot: false });
  const e = par(collecter(sansGit));
  assert.ok(e.get("scenario:US-001-2"));
  assert.strictEqual(e.get("scenario:US-001-2").details.ecart, "non-repere");
});

test("construire : page et données dans le dossier Git, donnees.js sûr, fichier obsolète retiré", () => {
  const d = projet("reservation");
  const r = lancer(d);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^Page de la visite : .*pulse-overview[\\/]index\.html$/m);
  assert.match(r.stdout, /Faits relevés : \d+ décrits/);
  const { dossier, git: dansGit } = dossierVisite(d);
  assert.ok(dansGit);
  assert.strictEqual(path.dirname(dossier), path.join(fs.realpathSync.native(d), ".git"), "Git rend le chemin réel (sans nom court de Windows)");
  for (const f of ["index.html", "overview.css", "overview.js", "vues/processus.js", "donnees/inventaire.json", "donnees/vues.json", "donnees/donnees.js"]) assert.ok(fs.existsSync(path.join(dossier, f)), f);
  assert.deepStrictEqual(fs.readdirSync(d).sort(), fs.readdirSync(path.join(ESSAIS, "reservation")).concat(".git").sort(), "rien d'ajouté dans le projet");
  fs.writeFileSync(path.join(dossier, "vues", "ancienne-vue.js"), "");
  construire(d);
  assert.ok(!fs.existsSync(path.join(dossier, "vues", "ancienne-vue.js")));
  const js = texteDonnees({ meta: {}, inventaire: [{ titre: "</script><script>alert(1)</script>\u2028" }] });
  assert.doesNotMatch(js, /<\/script>|\u2028/);
  const fenetre = {};
  new Function("window", js)(fenetre);
  assert.strictEqual(fenetre.PULSE_OVERVIEW.inventaire[0].titre, "</script><script>alert(1)</script>\u2028");
  assert.strictEqual(lancer(d, "--us", "us-2").status, 0);
  assert.match(fs.readFileSync(path.join(dossier, "donnees", "donnees.js"), "utf8"), /"ouvrir":"us:US-002"/);
  assert.strictEqual(lancer(d, "construire", "--redaction").status, 0);
  assert.doesNotMatch(fs.readFileSync(path.join(dossier, "donnees", "donnees.js"), "utf8"), /"ouvrir"/);
  assert.match(fs.readFileSync(path.join(dossier, "donnees", "donnees.js"), "utf8"), /"etat":"redaction"/);
});

test("construire : dossier de travail à part (worktree) et projet hors Git", () => {
  const d = projet("documente-sans-code");
  git(d, "-c", "user.email=a@b.c", "-c", "user.name=essai", "commit", "-q", "--allow-empty", "-m", "départ");
  const travail = `${d}-travail`;
  assert.strictEqual(git(d, "worktree", "add", "-q", travail).status, 0);
  const { dossier } = dossierVisite(travail);
  assert.match(dossier.split(path.sep).join("/"), /\.git\/worktrees\/[^/]+\/pulse-overview$/);
  assert.strictEqual(lancer(travail).status, 0);
  const hors = projet("idee-seule", { depot: false });
  const r = lancer(hors);
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /n'est pas un dépôt Git/);
  assert.ok(fs.existsSync(path.join(dossierVisite(hors).dossier, "index.html")));
});

test("overview : sous-commande inconnue → aide ; projet vide → page produite et phrase sur le brief", () => {
  const vide = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-vide-"));
  git(vide, "init", "-q");
  assert.strictEqual(lancer(vide, "inconnue").status, 1);
  const r = lancer(vide);
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /Aucun brief/);
});
