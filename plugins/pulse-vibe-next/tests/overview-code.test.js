// Tests de ce que la visite lit dans le code (scripts/overview-pack/code.js, imports.js, index.js), sur la sortie réelle
// du générateur d'entité : les deux entités d'exemple de verifier-entite.js écrites dans un dossier temporaire, sans
// npm install. Écrans, actions et leurs champs, lectures, accès aux informations, graphe des imports.
// Lancer : node --test plugins/pulse-vibe-next/tests/overview-code.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const RACINE = path.join(__dirname, "..");
const { EXEMPLES } = require(path.join(RACINE, "scripts", "verifier-entite.js"));
const { validerDescription } = require(path.join(RACINE, "scripts", "entite.js"));
const { genererFichiers } = require(path.join(RACINE, "scripts", "entite-modeles.js"));
const { collecter } = require(path.join(RACINE, "scripts", "overview-pack", "index.js"));
const { Resolveur, lireTsconfig } = require(path.join(RACINE, "scripts", "overview-pack", "imports.js"));
const { adresseDe } = require(path.join(RACINE, "scripts", "overview-pack", "code.js"));

function lister(dossier) {
  const res = [];
  const parcourir = (rel) => {
    for (const e of fs.readdirSync(path.join(dossier, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) parcourir(r);
      else res.push(r);
    }
  };
  parcourir("");
  return res;
}

let projet = null;
function projetGenere() {
  if (projet) return projet;
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-code-"));
  for (const ex of EXEMPLES) {
    const { entite } = validerDescription(ex.description);
    const fichiers = genererFichiers(entite, { us: ex.us });
    for (const [chemin, contenu] of Array.isArray(fichiers) ? fichiers.map((f) => [f.chemin, f.contenu]) : Object.entries(fichiers)) {
      fs.mkdirSync(path.dirname(path.join(dossier, chemin)), { recursive: true });
      fs.writeFileSync(path.join(dossier, chemin), contenu);
    }
  }
  fs.copyFileSync(path.join(RACINE, "templates", "squelette", "tsconfig.json"), path.join(dossier, "tsconfig.json"));
  const r = collecter({ racine: dossier, fichiers: lister(dossier) });
  projet = { dossier, r, par: new Map(r.elements.map((e) => [e.id, e])) };
  return projet;
}

test("code : écrans, adresses et titres ; actions, qui peut les lancer, leurs champs", () => {
  const { par } = projetGenere();
  const ecrans = [...par.values()].filter((e) => e.type === "ecran").map((e) => `${e.details.adresse} ${e.titre}`).sort();
  assert.deepStrictEqual(ecrans.map((x) => x.split(" ")[0]), ["/articles", "/articles/:id", "/factures", "/factures/:id"]);
  assert.strictEqual(par.get("ecran:/factures").titre, "Mes factures");
  assert.strictEqual(par.get("ecran:/factures").details.acces, "une personne connectée");
  const actions = [...par.values()].filter((e) => e.type === "action").map((e) => e.id).sort();
  assert.deepStrictEqual(actions, ["action:creerArticle", "action:creerFacture", "action:modifierArticle", "action:modifierFacture", "action:supprimerArticle", "action:supprimerFacture"]);
  const creer = par.get("action:creerFacture");
  assert.strictEqual(creer.titre, "Créer facture");
  assert.strictEqual(creer.details.acces, "une personne connectée");
  assert.strictEqual(creer.sources[0].chemin, "src/features/factures/actions/creer-facture.action.ts");
  const champs = creer.relations.filter((x) => x.nature === "contient").map((x) => par.get(x.vers));
  assert.deepStrictEqual(champs.map((c) => c.details.cle), ["client", "notes", "quantite", "montant", "echeance", "statut", "payee"]);
  const champ = (cle) => champs.find((c) => c.details.cle === cle);
  assert.strictEqual(champ("echeance").titre, "Échéance");
  assert.strictEqual(champ("montant").details.type, "montant en euros");
  assert.strictEqual(champ("quantite").details.type, "nombre");
  assert.strictEqual(champ("client").details.obligatoire, true);
  assert.strictEqual(champ("notes").details.facultatif, true);
  assert.deepStrictEqual(champ("statut").details.choix, ["brouillon", "envoyee"]);
  const modifier = par.get("action:modifierFacture").relations.filter((x) => x.nature === "contient");
  assert.strictEqual(modifier.length, 7, "le schéma de modification étend celui de création (.extend)");
});

test("code : lectures, accès aux informations et tables écrites ou lues ; liens par les imports", () => {
  const { par } = projetGenere();
  assert.deepStrictEqual([...par.values()].filter((e) => e.type === "lecture").map((e) => e.id).sort(), ["lecture:listerArticles", "lecture:listerFactures", "lecture:trouverArticle", "lecture:trouverFacture"]);
  const depot = par.get("stockage:DrizzleFactureRepository");
  assert.strictEqual(depot.titre, "Facture");
  assert.ok(depot.relations.some((x) => x.vers === "table:factures" && x.nature === "ecrit"));
  assert.ok(depot.relations.some((x) => x.vers === "table:factures" && x.nature === "lit"));
  assert.ok(par.get("action:creerFacture").relations.some((x) => x.vers === "stockage:DrizzleFactureRepository" && x.nature === "appelle"));
  assert.ok(par.get("lecture:listerFactures").relations.some((x) => x.vers === "stockage:DrizzleFactureRepository"));
  const ecran = par.get("ecran:/factures").relations.map((x) => `${x.nature}:${x.vers}`).sort();
  assert.deepStrictEqual(ecran, ["appelle:action:creerFacture", "appelle:action:supprimerFacture", "lit:lecture:listerFactures"]);
  assert.ok(par.get("entite:Facture"));
  const table = par.get("table:factures");
  assert.strictEqual(table.niveau, "a-confirmer", "sans instantané (drizzle/meta), la table du code reste à confirmer");
  assert.match(table.raison, /npm run db:generate/);
});

test("code : graphe des imports (alias, chemins relatifs) et parcours de bout en bout reliés à leurs écrans", () => {
  const { r } = projetGenere();
  assert.ok(r.fichiers["src/features/factures/actions/creer-facture.action.ts"].includes("src/db/factures/facture.repository.ts"), "alias @src/");
  assert.ok(r.fichiers["src/features/factures/actions/creer-facture.action.ts"].includes("src/features/factures/schemas/facture.schema.ts"), "chemin relatif");
  assert.deepStrictEqual(r.fichiers["e2e/factures.spec.ts"], ["app/(connecte)/factures/page.tsx"]);
  assert.ok(!JSON.stringify(r).includes(projetGenere().dossier.split(path.sep).join("/")), "aucun chemin absolu");
  assert.deepStrictEqual(r.illisibles, []);
});

test("imports : alias, extensions, index, paquet et introuvable sans erreur ; tsconfig avec commentaires", () => {
  const ts = lireTsconfig(`{
    // commentaire
    "compilerOptions": { "paths": { "@src/*": ["./src/*"], "@app/*": ["./app/*"], }, /* bloc */ },
  }`);
  const r = new Resolveur(["src/a.ts", "src/b/index.ts", "app/page.tsx", "src/c.tsx"], ts);
  assert.strictEqual(r.resoudre("app/page.tsx", "@src/a"), "src/a.ts");
  assert.strictEqual(r.resoudre("src/a.ts", "./b"), "src/b/index.ts");
  assert.strictEqual(r.resoudre("src/b/index.ts", "../c.js"), "src/c.tsx");
  assert.strictEqual(r.resoudre("src/a.ts", "react"), null);
  assert.strictEqual(r.resoudre("src/a.ts", "./absent"), null);
  assert.strictEqual(lireTsconfig("{ illisible"), null);
  assert.strictEqual(adresseDe("app/(connecte)/factures/[id]/page.tsx"), "/factures/:id");
  assert.strictEqual(adresseDe("app/page.tsx"), "/");
  assert.strictEqual(adresseDe("app/blog/[...slug]/page.tsx"), "/blog/:slug");
});

test("imports : proxy.ts, à côté d'app/, entre dans le graphe ; un autre fichier de la racine reste hors du graphe", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-proxy-"));
  const ecrire = (f, t) => {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), t);
  };
  try {
    fs.copyFileSync(path.join(RACINE, "templates", "squelette", "tsconfig.json"), path.join(d, "tsconfig.json"));
    ecrire("proxy.ts", 'import { session } from "@src/lib/session";\nexport function proxy() { return session(); }\n');
    ecrire("next.config.ts", 'import { session } from "@src/lib/session";\nexport default {};\n');
    ecrire("src/lib/session.ts", "export function session() { return null; }\n");
    const r = collecter({ racine: d, fichiers: lister(d) });
    assert.deepStrictEqual(r.fichiers["proxy.ts"], ["src/lib/session.ts"]);
    assert.strictEqual(r.dependances.groupes["proxy.ts"], "(racine)");
    assert.strictEqual(r.fichiers["next.config.ts"], undefined);
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
});
