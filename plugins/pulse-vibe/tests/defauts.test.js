// Tests du contrôle des défauts « IA » dans le code de l'application (scripts/defauts.js, pulse-aidd defauts).
// Lancer : node --test plugins/pulse-vibe/tests/defauts.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const SCRIPT = path.join(RACINE, "scripts", "defauts.js");
const { constats, REGLES, antiPatterns } = require(SCRIPT);

const MAUVAIS = `export function Accueil() {
  return (
    <section>
      <div className="absolute -top-20 h-96 w-96 rounded-full bg-pink-400 blur-3xl" />
      <h1 className="bg-gradient-to-r from-indigo-500 to-pink-500 bg-clip-text text-transparent">Bienvenue</h1>
      <p>Lorem ipsum dolor sit amet</p>
      <button className="rounded-lg px-4 outline-none" onClick={() => ouvrir()}>Ouvrir</button>
    </section>
  );
}
// ==========================================
// Corrigé à la demande de la personne
// ... rest of the code remains the same
`;

const PROPRE = `import { cn } from "@/lib/utils";
const styles = cn("outline-none", "transition-all");
export function Page({ enfants }) {
  return (
    <main id="contenu" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <h2 tabIndex={-1} className="text-lg font-medium outline-none">Mes commandes</h2>
      <input className="h-11 w-full outline-none focus-visible:ring-3" placeholder="vous@exemple.fr" />
      <button onClick={() => x > 1} className="rounded-lg outline-none focus-visible:ring-2">Valider</button>
      <a href="/aide" className="underline">Aide (3 articles)</a>
      <div className="bg-gradient-to-r from-amber-100 to-orange-200" />
    </main>
  );
}
// Le total se calcule en centimes : un décimal arrondirait mal.
`;

const projet = (fichiers) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-defauts-"));
  spawnSync("git", ["init", "-q"], { cwd: d });
  for (const [f, c] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), c);
  }
  spawnSync("git", ["add", "."], { cwd: d });
  return d;
};
const sujets = (liste) => liste.map((c) => `${c.gravite} ${c.ligne} ${c.message.replace(/^.*?ligne \d+ : /, "").split(" (")[0]}`);

test("chaque règle cite une entrée réelle : anti-pattern du tableau (avec sa gravité) ou ligne de clean-code § 6", () => {
  const cleanCode = fs.readFileSync(path.join(RACINE, "references", "qualite", "clean-code.md"), "utf8");
  for (const r of REGLES) {
    if (r.source === "anti-patterns") assert.ok(antiPatterns().has(r.entree), r.entree);
    else {
      assert.ok(cleanCode.includes(r.entree), r.entree);
      assert.match(r.gravite, /^(🔴|🟠)$/);
    }
  }
});

test("fichier mauvais : chaque défaut trouvé, à sa ligne, avec sa gravité", () => {
  const d = projet({});
  assert.deepStrictEqual(sujets(constats(d, "src/app/page.tsx", MAUVAIS)), [
    "🔴 5 Texte en dégradé de couleur",
    "🔴 7 Focus clavier invisible",
    "🔴 13 du code a été remplacé par un commentaire « … le reste ne change pas » : écrivez le fichier en entier",
    "🟠 4 Halos flous décoratifs",
    "🟠 5 Dégradé violet ou bleu-violet décoratif",
    "🟠 6 Texte de remplissage générique au lieu de contenus réalistes",
    "🟠 11 bandeau de séparation dans un commentaire : séparez par des fonctions ou des fichiers",
    "🟠 12 commentaire d'historique : l'historique des changements reste dans Git",
  ]);
  assert.deepStrictEqual(constats(d, "src/app/page.tsx", MAUVAIS, { graves: true }).map((c) => c.gravite), ["🔴", "🔴", "🔴"]);
  assert.match(constats(d, "src/app/page.tsx", MAUVAIS)[0].message, /à la place : Une couleur unie du texte/);
});

test("fichier propre : rien à signaler (focus programmatique, anneau de focus, chaîne hors balise, dégradé de l'identité)", () => {
  assert.deepStrictEqual(constats(projet({}), "src/app/page.tsx", PROPRE), []);
});

test("CSS : texte en dégradé et focus supprimé sans remplacement ; :focus compensé par :focus-visible accepté", () => {
  const d = projet({});
  const mauvais = ".titre {\n  background-clip: text;\n  -webkit-text-fill-color: transparent;\n}\na:focus-visible { outline: none; }\n";
  assert.deepStrictEqual(sujets(constats(d, "app/globals.css", mauvais)), ["🔴 1 Texte en dégradé de couleur", "🔴 5 Focus clavier invisible"]);
  const bon = "button:focus { outline: none; }\nbutton:focus-visible { outline: 2px solid var(--accent); }\n.carte:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--anneau); }\n";
  assert.deepStrictEqual(constats(d, "app/globals.css", bon), []);
  assert.deepStrictEqual(constats(d, "src/a.tsx", "const s = { backgroundClip: 'text', color: 'transparent' };\n"), []);
});

test("tests, docs et anti-pattern choisi dans docs/design.md : laissés de côté", () => {
  assert.deepStrictEqual(constats(projet({}), "src/app/page.test.tsx", MAUVAIS), []);
  assert.deepStrictEqual(constats(projet({}), "docs/design/maquette.html", MAUVAIS), []);
  const d = projet({ "docs/design.md": "## À faire / à éviter\n\n- Texte en dégradé de couleur : voulu pour le logo, d'après la charte.\n" });
  assert.ok(!sujets(constats(d, "src/app/page.tsx", MAUVAIS)).some((s) => s.includes("Texte en dégradé")));
});

test("en ligne de commande : fichiers suivis par Git, code 1 avec un 🔴, 0 sinon, 2 pour un chemin introuvable", () => {
  const d = projet({ "src/app/page.tsx": MAUVAIS, "src/propre.tsx": PROPRE });
  const lancer = (...a) => spawnSync(process.execPath, [SCRIPT, ...a], { cwd: d, encoding: "utf8" });
  const r = lancer();
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /^🔴 src\/app\/page\.tsx, ligne 5 : Texte en dégradé de couleur/m);
  assert.strictEqual(lancer("src/propre.tsx").status, 0);
  assert.match(lancer("src/propre.tsx").stdout, /Aucun défaut détecté/);
  assert.strictEqual(lancer("absent").status, 2);
});
