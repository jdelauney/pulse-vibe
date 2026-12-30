// Tests du découpage des recettes (scripts/decouper-recette.js) : aucune ligne perdue.
// Lancer : node --test plugins/pulse-vibe-next/tests/decouper-recette.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { decouper, recomposer, texteRecette, identifiant } = require("../scripts/decouper-recette.js");

const RECETTES = path.join(__dirname, "..", "references", "recettes");

const EXEMPLE = [
  "# Recipe: essai", "", "> When to use: un essai.", "",
  "## Prérequis", "", "- rien", "",
  "## Steps", "", "Introduction des étapes.", "",
  "### 1. Le premier", "", "```ts", "### pas un titre", "## pas une section", "```", "",
  "### Option : Redis (Upstash), pour un site à fort trafic", "", "Texte de l'option.", "",
  "### 2. Le second (`proxy.ts`)", "", "Code.", "",
  "## Tests", "", "### Unitaires", "", "```ts", "test();", "```", "",
  "## Points de sécurité", "", "- S1", "",
].join("\n");

test("identifiant : le numéro, sinon le titre court en minuscules sans accents", () => {
  assert.deepStrictEqual(identifiant("3. better-auth côté serveur"), { id: "3", libelle: "better-auth côté serveur" });
  assert.strictEqual(identifiant("Option : Redis (Upstash), pour un site à fort trafic").id, "option-redis");
  assert.strictEqual(identifiant("Option A – Speed Insights de Vercel").id, "option-a");
  assert.strictEqual(identifiant("Mention de confidentialité (A et B)").id, "mention-de-confidentialite");
  for (const titre of ["Étape 2 – Configurer", "Step 2 – Configurer"]) assert.deepStrictEqual(identifiant(titre), { id: "2", libelle: "Configurer" });
});

test("decouper : une vue d'ensemble, une étape par titre de « ## Steps », les tests à part", () => {
  const f = decouper(EXEMPLE, "essai");
  assert.deepStrictEqual(Object.keys(f).sort(), ["etape-1.md", "etape-2.md", "etape-option-redis.md", "index.md", "tests.md"]);
  assert.ok(f["index.md"].includes("Introduction des étapes."));
  assert.ok(f["index.md"].includes("- Step 1 – Le premier: `pulse-aidd pile recette essai etape 1`"));
  assert.ok(f["index.md"].includes("- Step option-redis – Option : Redis (Upstash), pour un site à fort trafic: `pulse-aidd pile recette essai etape option-redis`"));
  assert.ok(f["index.md"].includes("- Step 2 – Le second (`proxy.ts`): `pulse-aidd pile recette essai etape 2`"));
  assert.ok(f["index.md"].includes("## Tests\nTest code: `pulse-aidd pile recette essai tests`\n## Points de sécurité"));
  assert.ok(f["etape-1.md"].startsWith("### 1. Le premier\n"));
  assert.ok(f["etape-1.md"].includes("### pas un titre\n## pas une section"), "un titre dans un bloc de code reste du code");
  assert.ok(f["tests.md"].includes("### Unitaires"));
  assert.ok(!f["index.md"].includes("test();"));
});

test("recomposer(decouper(texte)) rend le texte d'origine", () => {
  assert.strictEqual(recomposer(decouper(EXEMPLE, "essai")), EXEMPLE);
});

test("decouper : une étape en double est refusée", () => {
  const double = ["# Recette : x", "", "## Étapes", "", "### 1. A", "", "### 1. B", ""].join("\n");
  assert.throws(() => decouper(double, "x"), /en double/);
});

test("chaque recette du pack se recompose à l'identique", () => {
  for (const entree of fs.readdirSync(RECETTES)) {
    if (entree.endsWith(".md")) {
      const texte = fs.readFileSync(path.join(RECETTES, entree), "utf8");
      assert.strictEqual(recomposer(decouper(texte, entree.slice(0, -3))), texte, entree);
    } else {
      const texte = texteRecette(entree);
      assert.match(texte, new RegExp(`^# (?:Recipe:|Recette :) ${entree}$`, "m"), entree);
      assert.ok(/\n## (?:Steps|Étapes)\n/.test(texte) && texte.includes("\n## Tests\n"), entree);
    }
  }
});

test("recettes découpées : vue d'ensemble ≤ 30 000 caractères, chaque étape ≤ 15 000", () => {
  for (const entree of fs.readdirSync(RECETTES)) {
    const dossier = path.join(RECETTES, entree);
    if (!fs.statSync(dossier).isDirectory()) continue;
    for (const f of fs.readdirSync(dossier)) {
      const taille = fs.readFileSync(path.join(dossier, f), "utf8").length;
      if (f === "index.md") assert.ok(taille <= 30000, `${entree}/${f} : ${taille}`);
      if (f.startsWith("etape-")) assert.ok(taille <= 15000, `${entree}/${f} : ${taille}`);
    }
  }
});

test("recomposer : un fichier d'étape sans saut de ligne final ne perd aucun caractère", () => {
  const fichiers = {
    "index.md": "# R\n- Étape 1 – Un : `pulse-aidd pile recette r etape 1`\nfin",
    "etape-1.md": "### 1. Un\nCode",
  };
  assert.strictEqual(recomposer(fichiers), "# R\n### 1. Un\nCode\nfin");
  fichiers["etape-1.md"] += "\n";
  assert.strictEqual(recomposer(fichiers), "# R\n### 1. Un\nCode\nfin");
});
