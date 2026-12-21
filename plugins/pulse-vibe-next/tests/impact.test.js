// Tests de `pulse-aidd impact` (cœur) avec le vrai module de visite du pack, sur la sortie du générateur d'entité posée
// sur le squelette : une entité, un gabarit de page, proxy.ts. Sans npm install.
// Lancer : node --test plugins/pulse-vibe-next/tests/impact.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const RACINE = path.join(__dirname, "..");
const COEUR = path.join(RACINE, "..", "pulse-vibe");
const { EXEMPLES } = require(path.join(RACINE, "scripts", "verifier-entite.js"));
const { validerDescription } = require(path.join(RACINE, "scripts", "entite.js"));
const { genererFichiers } = require(path.join(RACINE, "scripts", "entite-modeles.js"));
const { creerSquelette } = require(path.join(RACINE, "scripts", "squelette.js"));
const { enveloppes } = require(path.join(RACINE, "scripts", "overview-pack", "index.js"));
const PACK = path.join(RACINE, "scripts", "overview-pack", "index.js");
const options = { skip: !fs.existsSync(path.join(COEUR, "scripts", "impact.js")) && "cœur absent" };

let dossier = null;
function projet() {
  if (dossier) return dossier;
  dossier = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-impact-next-")), "app-essai");
  fs.mkdirSync(dossier);
  creerSquelette({ nom: "Essai", description: "Un essai.", base: "neon", dossier });
  for (const ex of EXEMPLES) {
    const fichiers = genererFichiers(validerDescription(ex.description).entite, { us: ex.us });
    for (const [chemin, contenu] of Array.isArray(fichiers) ? fichiers.map((f) => [f.chemin, f.contenu]) : Object.entries(fichiers)) {
      fs.mkdirSync(path.dirname(path.join(dossier, chemin)), { recursive: true });
      fs.writeFileSync(path.join(dossier, chemin), contenu);
    }
  }
  return dossier;
}

test("impact : une entité générée mène à ses actions, ses écrans et ses tests, sans l'autre entité", options, () => {
  const { analyser } = require(path.join(COEUR, "scripts", "impact.js"));
  const d = projet();
  const regle = "src/core/factures/facture.entity.ts";
  const r = analyser(d, [regle], { pack: PACK });
  assert.strictEqual(r.bilan, "calculé", r.raison);
  assert.ok(r.directs.length > 0);
  assert.ok(r.atteints.some((e) => e.sorte === "écran") && r.atteints.some((e) => e.sorte === "action"), JSON.stringify(r.atteints));
  assert.ok(r.tests.length > 0);
  assert.ok(![...r.directs, ...r.atteints.map((e) => e.chemin)].some((f) => /article|stock/.test(f)), "l'entité article reste en dehors");
  assert.deepStrictEqual(r.aCote, ["src/core/factures/facture.errors.ts"]);
});

test("enveloppes : un layout couvre ce qui s'affiche dans son dossier, proxy.ts toutes les adresses", () => {
  const fichiers = ["app/layout.tsx", "app/page.tsx", "app/(prive)/layout.tsx", "app/(prive)/notes/page.tsx", "app/error.tsx", "app/icon.tsx", "app/api/x/route.ts", "proxy.ts", "src/lib/layout.ts"];
  assert.deepStrictEqual(enveloppes(fichiers), {
    "app/layout.tsx": ["app/page.tsx", "app/(prive)/layout.tsx", "app/(prive)/notes/page.tsx", "app/error.tsx"],
    "app/(prive)/layout.tsx": ["app/(prive)/notes/page.tsx"],
    "proxy.ts": ["app/page.tsx", "app/(prive)/notes/page.tsx", "app/api/x/route.ts"],
  });
});
