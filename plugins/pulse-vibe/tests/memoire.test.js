// Tests de la synchronisation de la mémoire projet.
// Lancer : node --test plugins/pulse-vibe/tests/*.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "scripts", "memoire.js");
const DEBUT = "<!-- pulse_memoire:debut -->";
const FIN = "<!-- pulse_memoire:fin -->";

function projet(fichiers) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-memoire-"));
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    const complet = path.join(dossier, chemin);
    fs.mkdirSync(path.dirname(complet), { recursive: true });
    fs.writeFileSync(complet, contenu, "utf8");
  }
  return dossier;
}

function lancer(dossier, ...args) {
  return spawnSync("node", [SCRIPT, ...args], {
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: dossier, CLAUDE_PLUGIN_ROOT: "" },
  });
}

const lire = (dossier, chemin) => fs.readFileSync(path.join(dossier, chemin), "utf8");

const BANQUE = {
  "aidd_docs/memory/README.md": "# Mémoire\n\n<!-- fichiers:debut -->\n<!-- fichiers:fin -->\n",
  "aidd_docs/memory/project.md": "# Projet\n",
  "aidd_docs/memory/technical.md": "# Technique\n",
  "aidd_docs/memory/internal/.gitkeep": "",
  "aidd_docs/memory/internal/decisions/0001-stockage-local.md": "# Stockage\n",
  "aidd_docs/memory/external/.gitkeep": "",
};

test("remplit le bloc avec les imports et la liste à la demande", () => {
  const d = projet({ ...BANQUE, "CLAUDE.md": `# Projet\n\n## Mémoire\n\n${DEBUT}\n${FIN}\n\n## Suite\n` });
  const r = lancer(d);
  assert.strictEqual(r.status, 0);
  const claude = lire(d, "CLAUDE.md");
  assert.match(claude, /@aidd_docs\/memory\/project\.md\n@aidd_docs\/memory\/technical\.md/);
  assert.match(claude, /- aidd_docs\/memory\/internal\/decisions\/0001-stockage-local\.md/);
  assert.doesNotMatch(claude, /@aidd_docs\/memory\/README\.md/);
  assert.doesNotMatch(claude, /\.gitkeep/);
  assert.match(claude, /## Suite\n$/, "le reste du fichier est conservé");
});

test("met à jour la liste du README de la mémoire", () => {
  const d = projet({ ...BANQUE, "CLAUDE.md": `${DEBUT}\n${FIN}\n` });
  lancer(d);
  const lisezMoi = lire(d, "aidd_docs/memory/README.md");
  assert.match(lisezMoi, /- \[project\.md\]\(project\.md\)/);
  assert.match(lisezMoi, /- \[internal\/decisions\/0001-stockage-local\.md\]/);
});

test("est idempotent : un second passage ne change rien", () => {
  const d = projet({ ...BANQUE, "CLAUDE.md": `${DEBUT}\n${FIN}\n` });
  lancer(d);
  const premier = lire(d, "CLAUDE.md");
  const r = lancer(d, "--rapport");
  assert.strictEqual(lire(d, "CLAUDE.md"), premier);
  assert.match(r.stdout, /Déjà à jour/);
});

test("ignore un marqueur cité dans un bloc de code", () => {
  const exemple = "```\n" + DEBUT + "\n" + FIN + "\n```\n";
  const d = projet({ ...BANQUE, "CLAUDE.md": exemple });
  const r = lancer(d, "--rapport");
  assert.strictEqual(r.status, 1);
  assert.strictEqual(lire(d, "CLAUDE.md"), exemple);
});

test("préserve les fins de ligne Windows", () => {
  const d = projet({ ...BANQUE, "CLAUDE.md": `# P\r\n${DEBUT}\r\n${FIN}\r\n` });
  lancer(d);
  const claude = lire(d, "CLAUDE.md");
  assert.match(claude, /@aidd_docs\/memory\/project\.md\r\n/);
  assert.doesNotMatch(claude, /[^\r]\n/);
});

test("en mode hook, reste silencieux et ne bloque jamais", () => {
  const d = projet({ "CLAUDE.md": "# Sans bloc\n" });
  const r = lancer(d);
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, "");
});

test("en mode rapport, signale un bloc absent ou cassé", () => {
  const sansBloc = projet({ ...BANQUE, "CLAUDE.md": "# Sans bloc\n" });
  const r1 = lancer(sansBloc, "--rapport");
  assert.strictEqual(r1.status, 1);
  assert.match(r1.stdout, /ne contient pas le bloc mémoire/);

  const casse = projet({ ...BANQUE, "CLAUDE.md": `${DEBUT}\nsans fin\n` });
  const r2 = lancer(casse, "--rapport");
  assert.strictEqual(r2.status, 1);
  assert.match(r2.stdout, /un seul des deux marqueurs/);
});

test("sans mémoire, ne crée rien", () => {
  const d = projet({ "CLAUDE.md": `${DEBUT}\n${FIN}\n` });
  const r = lancer(d, "--rapport");
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /Pas de mémoire projet/);
  assert.strictEqual(lire(d, "CLAUDE.md"), `${DEBUT}\n${FIN}\n`);
});

const EN_COURS = "aidd_docs/tasks/in-progress.md";
const TRAVAIL = "# Travail en cours\n\n- **Commande** : /pulse:prd\n- **Décision en attente** : Quelles 3 choses livrer dans quinze jours ?\n- **Pour reprendre** : /pulse:prd\n";

test("hook : sans travail en cours, aucune sortie", () => {
  const d = projet({ ...BANQUE, "CLAUDE.md": `${DEBUT}\n${FIN}\n` });
  const r = lancer(d);
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, "");
});

test("hook : un travail en cours est rappelé, avec la règle « redémarrer n'est pas valider »", () => {
  const d = projet({ ...BANQUE, "CLAUDE.md": `${DEBUT}\n${FIN}\n`, [EN_COURS]: TRAVAIL });
  const r = lancer(d);
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /^Pulse – travail en cours/);
  assert.match(r.stdout, /Quelles 3 choses livrer dans quinze jours \?/);
  assert.match(r.stdout, /ne vaut pas accord/);
});

test("hook : une ancienne reprise d'implement sans tâche s'affiche avec /pulse:spirc, une reprise avec tâche reste", () => {
  const note = (reprise) => "# Travail en cours\n\n- **Commande** : /pulse:implement\n- **Décision en attente** : votre test\n- **Pour reprendre** : `" + reprise + "`\n";
  const bloc = `${DEBUT}\n${FIN}\n`;
  const sans = lancer(projet({ ...BANQUE, "CLAUDE.md": bloc, [EN_COURS]: note("/pulse:implement -d US-002") }));
  assert.match(sans.stdout, /\*\*Pour reprendre\*\* : `\/pulse:spirc -d US-002`/);
  assert.doesNotMatch(sans.stdout, /pulse:implement -d/);
  const avec = lancer(projet({ ...BANQUE, "CLAUDE.md": bloc, [EN_COURS]: note("/pulse:implement US-002 T3") }));
  assert.match(avec.stdout, /\*\*Pour reprendre\*\* : `\/pulse:implement US-002 T3`/);
});

test("hook : une ancienne note de /pulse:express (renommée) s'affiche avec /pulse:nouveau", () => {
  const note = "# Travail en cours\n\n- **Commande** : `/pulse:express`\n- **Étape** : 6. Les choix techniques\n- **Pour reprendre** : `/pulse:express docs/depart/`\n";
  const r = lancer(projet({ ...BANQUE, "CLAUDE.md": `${DEBUT}\n${FIN}\n`, [EN_COURS]: note }));
  assert.match(r.stdout, /\*\*Commande\*\* : `\/pulse:nouveau`/);
  assert.match(r.stdout, /\*\*Pour reprendre\*\* : `\/pulse:nouveau docs\/depart\/`/);
  assert.doesNotMatch(r.stdout, /pulse:express/);
});

test("hook : le travail en cours est rappelé même sans mémoire projet", () => {
  const d = projet({ [EN_COURS]: TRAVAIL });
  const r = lancer(d);
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /Pulse – travail en cours/);
});

test("hook : un travail en cours très long est tronqué", () => {
  const d = projet({ [EN_COURS]: TRAVAIL + "x".repeat(5000) });
  const r = lancer(d);
  assert.ok(r.stdout.length < 3000, `sortie de ${r.stdout.length} caractères`);
  assert.match(r.stdout, /\(suite tronquée/);
});

test("hook : in-progress.md illisible (dossier), aucune erreur ni sortie", () => {
  const d = projet({ "aidd_docs/tasks/in-progress.md/.gitkeep": "" });
  const r = lancer(d);
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, "");
});

test("--rapport : le travail en cours n'est pas affiché", () => {
  const d = projet({ ...BANQUE, "CLAUDE.md": `${DEBUT}\n${FIN}\n`, [EN_COURS]: TRAVAIL });
  const r = lancer(d, "--rapport");
  assert.doesNotMatch(r.stdout, /travail en cours/);
});

test("hook : un travail en cours laissé dans un worktree est aussi rappelé, avec son emplacement", () => {
  const d = projet({ ".claude/worktrees/us-003-filtre/aidd_docs/tasks/in-progress.md": TRAVAIL });
  const r = lancer(d);
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /Pulse – travail en cours \(\.claude\/worktrees\/us-003-filtre\/aidd_docs\/tasks\/in-progress\.md\)/);
  assert.match(r.stdout, /Quelles 3 choses livrer/);
});

test("hook : la coupe à 2 000 caractères ne casse pas un caractère (emoji, accent)", () => {
  const debut = "# Travail en cours\n";
  const d = projet({ [EN_COURS]: debut + "é".repeat(2000 - debut.length - 1) + "📌" + "x".repeat(100) });
  const r = lancer(d);
  assert.strictEqual(r.status, 0);
  assert.ok(!r.stdout.includes("�"), "aucune moitié d'emoji orpheline (remplacée par U+FFFD à l'écriture)");
  assert.match(r.stdout, /\(suite tronquée/);
});

test("hook : fichier avec BOM ou encodé en Latin-1, rappel affiché sans erreur", () => {
  const d = projet({});
  fs.mkdirSync(path.join(d, "aidd_docs", "tasks"), { recursive: true });
  fs.writeFileSync(path.join(d, EN_COURS), "﻿# Travail en cours\n- **Décision en attente** : choisir\n", "utf8");
  let r = lancer(d);
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /^Pulse – travail en cours/);
  fs.writeFileSync(path.join(d, EN_COURS), Buffer.from("# Travail en cours\n- Décision : réponse\n", "latin1"));
  r = lancer(d);
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /Pulse – travail en cours/);
});

test("signale une mémoire chargée à 95 % de sa limite, au démarrage comme en rapport", () => {
  const longue = Array.from({ length: 190 }, (_, i) => `- point ${i}`).join("\n");
  const d = projet({ ...BANQUE, "aidd_docs/memory/technical.md": longue, "CLAUDE.md": `${DEBUT}\n${FIN}\n` });
  assert.match(lancer(d).stdout, /mémoire chargée à chaque session compte \d+ lignes/);
  assert.match(lancer(d, "--rapport").stdout, /\/pulse:memory compacter/);
});

test("signale une mémoire peu nombreuse en lignes mais longue en caractères ; le rapport donne les deux mesures", () => {
  const longue = Array.from({ length: 120 }, (_, i) => `- point ${i} ${"x".repeat(140)}`).join("\n");
  const d = projet({ ...BANQUE, "aidd_docs/memory/technical.md": longue, "CLAUDE.md": `${DEBUT}\n${FIN}\n` });
  assert.match(lancer(d).stdout, /compte \d+ caractères, soit \d+ % de sa limite \(14000\)/);
  assert.match(lancer(d, "--rapport").stdout, /Taille chargée à chaque session : \d+ lignes sur 200, \d+ caractères sur 14000/);
});

test("reste silencieux sur la taille d'une mémoire courte", () => {
  const d = projet({ ...BANQUE, "CLAUDE.md": `${DEBUT}\n${FIN}\n` });
  assert.doesNotMatch(lancer(d).stdout, /de sa limite/);
});

test("reste silencieux juste sous le seuil de 95 %", () => {
  const presque = Array.from({ length: 180 }, (_, i) => `- point ${i}`).join("\n");
  const d = projet({ ...BANQUE, "aidd_docs/memory/technical.md": presque, "CLAUDE.md": `${DEBUT}\n${FIN}\n` });
  assert.doesNotMatch(lancer(d).stdout, /de sa limite/);
});

test("hook : signale une mise à jour disponible (version.js), en plus de la synchronisation", () => {
  const dossier = projet({ ...BANQUE, "CLAUDE.md": `${DEBUT}\n${FIN}\n` });
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-memoire-version-"));
  const ecrire = (f, objet) => {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(objet));
  };
  const plugin = path.join(base, "plugin");
  const catalogue = path.join(base, "catalogue");
  const claude = path.join(base, "claude");
  ecrire(path.join(plugin, ".claude-plugin", "plugin.json"), { name: "pulse", version: "0.35.0" });
  ecrire(path.join(catalogue, ".claude-plugin", "marketplace.json"), { name: "pulseia", plugins: [{ name: "pulse", source: "./plugins/pulse-vibe" }] });
  ecrire(path.join(catalogue, "plugins", "pulse-vibe", ".claude-plugin", "plugin.json"), { name: "pulse", version: "0.36.0" });
  ecrire(path.join(claude, "plugins", "known_marketplaces.json"), { pulseia: { installLocation: catalogue, lastUpdated: new Date().toISOString() } });
  ecrire(path.join(claude, "plugins", "installed_plugins.json"), { version: 2, plugins: { "pulse@pulseia": [{ scope: "user", version: "0.35.0" }] } });
  const r = spawnSync("node", [SCRIPT], { encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dossier, CLAUDE_PLUGIN_ROOT: plugin, CLAUDE_CONFIG_DIR: claude } });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /mise à jour disponible : pulse 0\.36\.0 \(installé : 0\.35\.0\)/);
  assert.match(lire(dossier, "CLAUDE.md"), /@aidd_docs\/memory\/project\.md/, "la synchronisation a eu lieu");
});
