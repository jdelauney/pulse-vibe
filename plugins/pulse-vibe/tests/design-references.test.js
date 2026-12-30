// Garde des références de design de /pulse:ui : valeurs clés présentes, format des anti-patterns.
// Lancer : node --test plugins/pulse-vibe/tests/design-references.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const D = path.join(__dirname, "..", "skills", "ui", "references");
const lire = (f) => fs.readFileSync(path.join(D, f), "utf8");

test("règles d'interface : valeurs chiffrées de couleur, typographie, espacement, mouvement, accessibilité", () => {
  const t = lire("regles-ui.md");
  for (const attendu of ["Five shades", "0.005", "1.333", "1.5 to 1.6", "rem", "1280 px", "320, 390, 768, 1280 and 1920 px", "120 to 150 ms", "300 ms in", "50 to 60 ms", "WCAG 2.2", "18.66 px", "3:1", ":focus-visible", "aria-current", "underline offset", "does not repeat the title"])
    assert.ok(t.includes(attendu), attendu);
  assert.ok(!/ease-out-back|rebond permis|bounc\w* (is |are )?allowed/i.test(t), "jamais de rebond");
});

test("anti-patterns : 4 colonnes, une gravité, les six nouveaux motifs et le tableau par secteur", () => {
  const t = lire("anti-patterns.md");
  const motifs = t.split("\n").filter((l) => /^\| /.test(l) && /🔴|🟠|🟢/.test(l));
  for (const l of motifs) assert.strictEqual(l.split("|").length - 2, 4, l);
  for (const attendu of ["Ombres fortes partout", "Texte courant en majuscules", "Champs en pleine largeur", "Icônes génériques", "Introduction qui répète le titre", "Liens bleus par défaut", "| Sector |"])
    assert.ok(t.includes(attendu), attendu);
});

test("registres : ce que chaque registre écarte, et renvoi aux durées", () => {
  const t = lire("registres.md");
  for (const attendu of ["loading skeletons", "full-screen hero", "regles-ui.md"]) assert.ok(t.includes(attendu), attendu);
});

// --- Correctifs de la revue finale ---

test("revue : pas de contradiction interne (durées des registres, rapport d'échelle)", () => {
  assert.ok(!lire("registres.md").includes("150 to 250"), "registres.md renvoie aux durées de regles-ui.md");
  const t = lire("regles-ui.md");
  assert.ok(!/≥ 1\.25[^\n]*1\.2 to 1\.25/.test(t), "le rapport d'échelle ne contredit pas l'usage dense");
  assert.ok(t.includes("Sizes in `rem`"));
});

test("revue : toute courbe citée reste dans sa cible (aucun dépassement, donc aucun rebond)", () => {
  for (const f of ["regles-ui.md", "registres.md", "anti-patterns.md"])
    for (const m of lire(f).matchAll(/cubic-bezier\(([^)]*)\)/g)) {
      const [, y1, , y2] = m[1].split(",").map(Number);
      assert.ok(y1 >= 0 && y1 <= 1 && y2 >= 0 && y2 <= 1, `${f} : ${m[0]}`);
    }
});

test("revue : saturation baissée aux nuances extrêmes ; animations d'entrée en vitrine seulement", () => {
  const t = lire("regles-ui.md");
  assert.ok(t.includes("drops at very light or very dark shades"));
  assert.match(t, /In `vitrine`.{0,40}staggered entrances/i);
});

test("revue : le thème du pack exige 3:1 pour --input et --ring", () => {
  const theme = fs.readFileSync(path.join(__dirname, "..", "..", "pulse-vibe-next", "references", "theme.md"), "utf8");
  assert.ok(theme.includes("`--input` and `--ring` on `--background`: at least 3:1"));
});

test("motifs d'écrans : neuf sections et renvoi aux formulaires", () => {
  const t = lire("motifs.md");
  for (const titre of ["## 1. Messages and feedback", "## 2. Choosing from a list", "## 3. Panels and windows", "## 4. Data tables", "## 5. Indicators", "## 6. Navigation", "## 7. `vitrine` page", "## 8. Charts", "## 9. Icons, logo and share images"])
    assert.ok(t.includes(titre), titre);
  assert.ok(t.includes("qualite/experience.md"));
  assert.ok(!t.includes("—"), "aucun tiret cadratin");
});

// --- Correctifs de la revue finale du lot 2 (motifs) ---

test("revue motifs : chargés par le designer, cités par /pulse:ui et /pulse:plan", () => {
  const P = path.join(__dirname, "..");
  const l = (...p) => fs.readFileSync(path.join(P, ...p), "utf8");
  assert.ok(l("agents", "designer.md").includes("pulse-aidd reference ui/motifs.md"));
  for (const r of ["ui/regles-ui.md", "ui/anti-patterns.md"]) assert.ok(l("skills", "ui", "SKILL.md").includes(`pulse-aidd reference ${r}`), r);
  assert.ok(l("skills", "plan", "SKILL.md").includes("ui/motifs.md"));
  assert.match(l("references", "tests", "test-manuel.md"), /notifications[^\n]*erreur[^\n]*ferm/i);
});

test("revue motifs : pas de chevauchement, squelette selon le registre, renvois sans doublon", () => {
  const t = lire("motifs.md");
  assert.ok(t.includes("| 2 to 6 |") && t.includes("| 7 to 15 |"), "tranches 2 à 6 puis 7 à 15");
  assert.match(t, /in the `outil` register[^\n]*skeleton/i);
  for (const attendu of ["1 à 20 sur 134", "5 at most", "a few steps", "Histogram (", "Donut (", "regles-ui.md` § 7", "experience.md` § 6"])
    assert.ok(t.includes(attendu), attendu);
  assert.ok(!/Esc(ape)?\b[^\n]*clos/i.test(t), "le comportement de la modale reste dans experience.md");
});

// --- Lot 3 : critique élargie ---

const P = path.join(__dirname, "..");
const lireP = (...p) => fs.readFileSync(path.join(P, ...p), "utf8");
const RUBRIQUES = ["Fidélité au design", "Hiérarchie", "Usage", "Anti-pattern", "État manquant", "Accessibilité", "Textes"];

test("heuristiques : les 10 heuristiques et les 5 dimensions avec leurs paliers", () => {
  const t = lire("heuristiques.md");
  for (let n = 1; n <= 10; n++) assert.match(t, new RegExp(`^### ${n}\. `, "m"), `heuristique ${n}`);
  for (const d of ["Intention", "Hiérarchie", "Finition", "Usage", "Personnalité"]) assert.match(t, new RegExp(`^### ${d}`, "m"), d);
  for (const palier of ["0 to 2", "3 to 4", "5 to 6", "7 to 8", "9 to 10"]) assert.ok(t.includes(palier), palier);
  assert.ok(!t.includes("—"), "aucun tiret cadratin");
});

test("ui-critic : charge heuristiques et motifs, 7 rubriques, mode maquette, corrections rapides", () => {
  const t = lireP("agents", "ui-critic.md");
  for (const attendu of ["ui/heuristiques.md", "ui/motifs.md", "mockup mode", "Corrections rapides", "Évaluation d'ensemble", ...RUBRIQUES.map((r) => "`" + r + "`")])
    assert.ok(t.includes(attendu), attendu);
});

test("modèle revue-ui : évaluation d'ensemble, corrections rapides, 7 rubriques", () => {
  const t = lireP("skills", "ui", "assets", "revue-ui.md");
  for (const attendu of ["## Évaluation d'ensemble", "## Corrections rapides", "/ 50", RUBRIQUES.join(" / ")]) assert.ok(t.includes(attendu), attendu);
});

test("skill ui : critique de la maquette retenue, références à jour", () => {
  const t = lireP("skills", "ui", "SKILL.md") + lire("maquettes.md");
  for (const attendu of ["Critiquer la maquette retenue (Recommandé)", "retenue/critique.md", "**`maquette` mode**"]) assert.ok(t.includes(attendu), attendu);
  assert.ok(!/trois références|three references/.test(t), "plus de « trois références »");
});

// --- Correctifs de la revue finale du lot 3 ---

test("revue critique : mode maquette juste (variables :root, consignes du pack), commandes autorisées", () => {
  const t = lireP("agents", "ui-critic.md");
  for (const attendu of ["In code mode, a color, font or spacing value", "`:root` variables", "In both modes", "`pulse-aidd pile contexte ui`, `pulse-aidd textes verifier`", "desktop*.html:ligne", "3 at most", "the heuristic's number and name"])
    assert.ok(t.includes(attendu), attendu);
  assert.ok(!/one main action per screen/i.test(t), "renvoi à regles-ui.md § 5 plutôt que recopie");
});

test("revue critique : choix des constats possible au-delà de 4, maquette regardée après correction", () => {
  const t = lireP("skills", "ui", "SKILL.md") + lire("maquettes.md");
  // Le choix est écrit une fois, dans polish ; la critique d'une maquette y renvoie.
  assert.strictEqual(t.split("Je donne les numéros").length - 1, 1, "polish");
  assert.match(lire("maquettes.md"), /choose the findings to fix, as in step 3 of "polish"/, "maquettes");
  for (const attendu of ["pack instructions for mockups", "↪️ laissé", "critique-<k>.md"]) assert.ok(t.includes(attendu), attendu);
  assert.match(lireP("skills", "ui", "assets", "revue-ui.md"), /\*\*Verdict\*\*[^\n]*\/ 50/);
  assert.match(fs.readFileSync(path.join(P, "README.md"), "utf8"), /ui-critic[^\n]*maquette retenue/);
});

test("revue critique : heuristiques positives, sans doublon ni intention prêtée au design", () => {
  const t = lire("heuristiques.md");
  for (const absent of ["No decoration", "as you go", "Does the design know", "Does the interface speak", "how to get out"]) assert.ok(!t.includes(absent), absent);
  assert.ok(t.includes("regles-ui.md` § 8"), "H9 renvoie aux messages d'erreur");
});

// --- Lot 4 : méthode de génération ---

test("directions : 5 familles, 15 styles, conseil de choix", () => {
  const t = lire("directions.md");
  for (const f of ["Éditoriale", "Moderne", "Technique", "Affirmée", "Chaleureuse"]) assert.match(t, new RegExp(`^## ${f}`, "m"), f);
  const styles = t.split("Styles:\n").slice(1).map((b) => b.split("\n\n")[0].split("\n").filter((l) => l.startsWith("- **")).length);
  assert.deepStrictEqual(styles, [3, 3, 3, 3, 3], "3 styles par famille");
  assert.ok(t.includes("## Choose a family"));
  assert.ok(!t.includes("—"), "aucun tiret cadratin");
});

test("trois couches : règle dans regles-ui.md, nuances dans le modèle design.md", () => {
  const r = lire("regles-ui.md");
  assert.ok(r.includes("three layers") && r.includes("--<teinte>-100"));
  // Les nuances et les rôles de docs/design.md viennent du brandkit (pulse-aidd brandkit resume, testé dans brandkit.test.js).
  const d = lireP("skills", "ui", "assets", "design.md");
  assert.ok(d.includes("pulse-aidd brandkit resume") && d.includes("brandkit.json"));
});

test("génération : designer, ui-critic et skill ui emploient directions, extraction et contrôle", () => {
  const d = lireP("agents", "designer.md");
  for (const attendu of ["pulse-aidd maquettes verifier", "ui/directions.md", "var(--"]) assert.ok(d.includes(attendu), `designer : ${attendu}`);
  const c = lireP("agents", "ui-critic.md");
  assert.ok(c.includes("`pulse-aidd maquettes verifier`"), "ui-critic : commande autorisée");
  assert.match(c, /mockup mode[^\n]*pulse-aidd maquettes verifier/, "ui-critic : lancé en mode maquette");
  const u = lireP("skills", "ui", "SKILL.md") + lire("identite.md");
  for (const attendu of ["pulse-aidd identite extraire", "ui/directions.md", "not found"]) assert.ok(u.includes(attendu), `skill ui : ${attendu}`);
});

// --- Correctifs de la revue finale du lot 4 ---

test("revue génération : designer autorisé à lancer le contrôle, écarts justifiés permis", () => {
  const d = lireP("agents", "designer.md");
  assert.match(d, /Use Bash only[^\n]*`pulse-aidd pile contexte ui`[^\n]*`pulse-aidd maquettes verifier …`/);
  assert.ok(d.includes("deviation justified in `docs/design.md`"));
});

test("revue génération : exemples de rôles sans collision avec --accent de shadcn ; catalogue juste", () => {
  for (const t of [lire("regles-ui.md"), lireP("agents", "designer.md")]) assert.ok(!t.includes("--accent: var("), "exemple neutre");
  const th = fs.readFileSync(path.join(P, "..", "pulse-vibe-next", "references", "theme.md"), "utf8");
  for (const attendu of ["--sidebar-ring", "A missing role color"]) assert.ok(th.includes(attendu), attendu);
  const ui = fs.readFileSync(path.join(P, "..", "pulse-vibe-next", "references", "contexte", "ui.md"), "utf8");
  for (const attendu of ["corresponds to `--primary`", "`--ring`, `--input`"]) assert.ok(ui.includes(attendu), attendu);
  const dir = lire("directions.md");
  for (const absent of ["without bounce", "greens, earth tones"]) assert.ok(!dir.includes(absent), absent);
  for (const attendu of ["weight (", "outside the reflex fonts"]) assert.ok(dir.includes(attendu), attendu);
});
