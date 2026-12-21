// Entrées des hooks de chaque outil, enregistrées ou tirées de leur documentation (tests/fixtures/hotes/<outil>-<version>/),
// rejouées par `pulseia hook` : la décision attendue doit sortir, dans le format de l'outil.
// Format d'un fichier : { source, fichiers?: { chemin: contenu }, appels: [{ evenement, entree, attendu }] } ;
// {projet} = le dossier du projet d'essai, {secret} = une clé d'essai ; attendu = null (réponse vide ou {}),
// sinon { "chemin.dans.la.reponse": "valeur" ou "/motif/" }. Nouvelles entrées : PULSEIA_ENREGISTRER (lib/gardes.js).
// Lancer depuis la racine du dépôt : node --test cli/tests/*.test.js
"use strict";
require("../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const CLI = path.join(__dirname, "..");
const PULSEIA = path.join(CLI, "bin", "pulseia.js");
const NOUVEAU = path.join(CLI, "..", "plugins", "pulse-vibe", "skills", "init", "scripts", "nouveau-projet.js");
const HOTES = path.join(__dirname, "fixtures", "hotes");
const SECRET = ["sk", "test", "4eC39HqLyjWDarjtT1zdp7dc"].join("_");
const OUTILS = ["codex", "cursor", "copilot", "opencode"];

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "pulseia-hotes-"));

function projet() {
  const parent = tmp();
  const r = spawnSync("node", [NOUVEAU, "Essai", "--oui"], { cwd: parent, encoding: "utf8", env: { ...process.env, PULSE_OUTIL: "" } });
  assert.strictEqual(r.status, 0, r.stderr);
  return path.join(parent, "essai");
}

/** Les marques {projet} et {secret} remplacées, dans le texte JSON (chemin Windows échappé comme il faut). */
function remplir(valeur, dossier) {
  const texte = JSON.stringify(valeur).split("{projet}").join(JSON.stringify(dossier).slice(1, -1)).split("{secret}").join(SECRET);
  return JSON.parse(texte);
}

function lire(reponse, chemin) {
  return chemin.split(".").reduce((o, cle) => (o == null ? undefined : o[cle]), reponse);
}

const versions = fs.readdirSync(HOTES).filter((d) => fs.statSync(path.join(HOTES, d)).isDirectory());

test("chaque outil a ses entrées enregistrées : avant un appel d'outil, fin de tour, début de session", () => {
  for (const outil of OUTILS) {
    const siens = versions.filter((d) => d.startsWith(`${outil}-`));
    assert.ok(siens.length, `aucune entrée pour ${outil} dans tests/fixtures/hotes/`);
    for (const d of siens) for (const cas of ["avant", "fin", "debut"]) assert.ok(fs.existsSync(path.join(HOTES, d, `${cas}.json`)), `${d}/${cas}.json manquant`);
  }
});

for (const dossier of versions) {
  const outil = dossier.split("-")[0];
  for (const fichier of fs.readdirSync(path.join(HOTES, dossier)).filter((f) => f.endsWith(".json"))) {
    test(`${dossier}/${fichier} : rejoué, la décision attendue sort`, () => {
      const cas = JSON.parse(fs.readFileSync(path.join(HOTES, dossier, fichier), "utf8"));
      assert.ok(cas.source, "source de l'entrée (enregistrée, ou documentation et date)");
      const p = projet();
      for (const [chemin, contenu] of Object.entries(remplir(cas.fichiers || {}, p))) {
        fs.mkdirSync(path.dirname(path.join(p, chemin)), { recursive: true });
        fs.writeFileSync(path.join(p, chemin), contenu);
      }
      const maison = tmp();
      for (const appel of cas.appels) {
        assert.notStrictEqual(appel.attendu, "à compléter", `${fichier} : décision attendue à écrire après l'enregistrement`);
        const env = { ...process.env, PULSEIA_MAISON: maison };
        for (const v of ["PULSE_OUTIL", "PULSE_GARDE_OFF", "PULSE_GARDE_COMMANDES_OFF", "PULSEIA_ENREGISTRER"]) delete env[v];
        const r = spawnSync("node", [PULSEIA, "hook", outil, appel.evenement], { input: JSON.stringify(remplir(appel.entree, p)), encoding: "utf8", env });
        assert.strictEqual(r.status, 0, r.stderr);
        const reponse = r.stdout.trim() ? JSON.parse(r.stdout) : {};
        if (appel.attendu === null) {
          assert.deepStrictEqual(reponse, {}, `${appel.evenement} : réponse vide attendue`);
          continue;
        }
        for (const [chemin, attendu] of Object.entries(appel.attendu)) {
          const valeur = lire(reponse, chemin);
          const motif = /^\/(.*)\/$/s.exec(attendu);
          if (motif) assert.match(String(valeur ?? ""), new RegExp(motif[1]), `${appel.evenement} : ${chemin} = ${JSON.stringify(reponse).slice(0, 300)}`);
          else assert.strictEqual(valeur, attendu, `${appel.evenement} : ${chemin}`);
        }
      }
    });
  }
}

test("PULSEIA_ENREGISTRER : l'entrée brute gardée, sans chemin du poste", () => {
  const p = projet();
  const dossier = tmp();
  const entree = { session_id: "e1", cwd: p, hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: `ls ${os.homedir()}` } };
  const r = spawnSync("node", [PULSEIA, "hook", "codex", "PreToolUse"], { input: JSON.stringify(entree), encoding: "utf8", env: { ...process.env, PULSEIA_MAISON: tmp(), PULSEIA_ENREGISTRER: dossier } });
  assert.strictEqual(r.status, 0, r.stderr);
  const texte = fs.readFileSync(path.join(dossier, "codex", "PreToolUse-1.json"), "utf8");
  const garde = JSON.parse(texte);
  assert.strictEqual(garde.appels[0].entree.cwd, "{projet}");
  assert.strictEqual(garde.appels[0].entree.tool_input.command, "ls {maison}");
  assert.ok(!texte.includes(os.homedir().replace(/\\/g, "\\\\")) && !texte.includes(os.homedir()), "aucun chemin du poste");
});
