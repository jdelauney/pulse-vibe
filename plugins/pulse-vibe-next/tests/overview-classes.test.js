// Tests du lot K de la visite côté pack (scripts/overview-pack/) : classes et interfaces (classes.js), complexité
// (complexite.js), règles du sens des dépendances tirées de references/architecture.md (sens.js), et leur sortie dans
// collecter() sur la sortie réelle du générateur d'entité.
// Lancer : node --test plugins/pulse-vibe-next/tests/overview-classes.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const RACINE = path.join(__dirname, "..");
const PACK = path.join(RACINE, "scripts", "overview-pack");
const L = require(path.join(PACK, "lexique.js"));
const { lireClasses, lireInterfaces } = require(path.join(PACK, "classes.js"));
const { complexites } = require(path.join(PACK, "complexite.js"));
const { lireSens, reglesDuPack, groupeDe, estFourni } = require(path.join(PACK, "sens.js"));
const { collecter } = require(path.join(PACK, "index.js"));
const { EXEMPLES } = require(path.join(RACINE, "scripts", "verifier-entite.js"));
const { validerDescription } = require(path.join(RACINE, "scripts", "entite.js"));
const { genererFichiers } = require(path.join(RACINE, "scripts", "entite-modeles.js"));

const jetons = (texte, jsx = false) => L.jetons(texte, { jsx });

test("classes : extends, implements, méthodes publiques et paramètres, constructeur ; membres privés et propriétés écartés", () => {
  const [c] = lireClasses(jetons(`
export class DrizzleFactureRepository extends Base implements FactureRepository, Autre {
  #cache = new Map();
  private readonly x = f(1);
  rapide = (a) => a;
  constructor(private readonly db: Db, journal: Journal) { super(); }
  async trouver(id: string, { tri }: Options): Promise<Facture | null> { return null; }
  private interne(a: string) {}
  protected garde() {}
  static creer<T>(n: number) { return new DrizzleFactureRepository(n); }
}`));
  assert.strictEqual(c.nom, "DrizzleFactureRepository");
  assert.strictEqual(c.etend, "Base");
  assert.deepStrictEqual(c.implemente, ["FactureRepository", "Autre"]);
  assert.deepStrictEqual(c.methodes.map((m) => `${m.nom}(${m.parametres.map((p) => p.nom).join(", ")})`), ["trouver(id, {…})", "creer(n)"]);
  assert.deepStrictEqual(c.constructeur, [{ nom: "db", type: "Db" }, { nom: "journal", type: "Journal" }]);
  assert.strictEqual(c.exportee, true);
});

test("interfaces : méthodes, y compris déclarées en propriété ; une propriété simple n'est pas une méthode", () => {
  const [i] = lireInterfaces(jetons(`
export interface PaiementPort {
  payer(montant: number, devise?: string): Promise<boolean>;
  rembourser: (id: string) => Promise<void>;
  nom: string;
}`));
  assert.strictEqual(i.nom, "PaiementPort");
  assert.deepStrictEqual(i.methodes.map((m) => m.nom), ["payer", "rembourser"]);
  assert.deepStrictEqual(i.methodes[0].parametres, [{ nom: "montant", type: "number" }, { nom: "devise", type: "string" }]);
});

test("complexité : onze fonctions comptées à la main, pièges compris (?., ??=, chaîne « if ( », ternaire imbriqué, switch sans default)", () => {
  const texte = `
function optionnel(a) { return a?.b?.c; }
function nullish(a) { a.x ??= 1; return a; }
function chaine() { const s = "if (x) { while (y) }"; // if for while
  return s; }
function ternaires(a, b) { return a ? (b ? 1 : 2) : 3; }
function choix(x) { switch (x) { case 1: return "a"; case 2: case 3: return "b"; } }
const fleche = (x) => x && x.y || 0;
function typee(a: { b?: number }): number | undefined { return a.b; }
function imbriquee(a) { function dedans(b) { if (b) return 1; return 0; } if (a) return dedans(a); return 0; }
function elseif(a) { if (a > 1) return 1; else if (a > 0) return 2; else return 3; }
function essai() { try { f(); } catch (e) { g(); } finally { h(); } }
function boucles(l) { for (const x of l) {} while (l.length) l.pop(); do { l.push(1); } while (l.length < 2); }`;
  const res = Object.fromEntries(complexites(jetons(texte)).map((c) => [c.nom, c.valeur]));
  assert.deepStrictEqual(res, { optionnel: 1, nullish: 2, chaine: 1, ternaires: 3, choix: 4, fleche: 3, typee: 1, imbriquee: 2, dedans: 2, elseif: 3, essai: 2, boucles: 4 });
});

test("complexité : composant React et méthode de classe ; la fonction fléchée passée en argument a sa propre mesure", () => {
  const texte = `
export function Liste({ items, vide }: { items: string[]; vide?: boolean }) {
  return vide ? <p>Rien</p> : <ul>{items.map((i) => i && <li key={i}>{i}</li>)}</ul>;
}
class Service { traiter(a) { if (a) { return 1; } return a || 2; } }`;
  const res = Object.fromEntries(complexites(jetons(texte, true)).map((c) => [c.nom, c.valeur]));
  assert.strictEqual(res.Liste, 2, "le ternaire du rendu ; le && de la flèche compte pour elle");
  assert.strictEqual(res.traiter, 3);
});

test("sens : chaque ligne du tableau de l'architecture donne une règle ; paquets, types permis et exception repris", () => {
  const texte = fs.readFileSync(path.join(RACINE, "references", "architecture.md"), "utf8");
  const section = texte.slice(texte.indexOf("## 3. Sens des dépendances"), texte.indexOf("## 4."));
  const lignes = section.split("\n").filter((l) => /^\| `/.test(l));
  const regles = reglesDuPack();
  assert.strictEqual(regles.length, lignes.length, "une règle par ligne du tableau");
  const de = (d) => regles.find((r) => r.depuis === d);
  assert.deepStrictEqual(de("src/core/").interdit.filter((i) => i.paquets).map((i) => i.paquets.join("+")), ["next", "react+react-dom", "drizzle-orm", "server-only"]);
  assert.ok(de("src/core/").interdit.some((i) => i.dossier === "src/db/"));
  assert.ok(de("src/lib/").interdit.some((i) => i.dossier === "src/core/" && i.saufTypes), "les types de core restent permis à lib");
  assert.deepStrictEqual(de("src/adapters/").sauf, [{ depuis: "src/adapters/auth/", dossier: "src/db/" }]);
  assert.deepStrictEqual(de("app/").interdit, []);
  assert.deepStrictEqual(lireSens("# Sans tableau"), []);
});

test("sens : groupes des fichiers et code fourni par Pulse", () => {
  assert.strictEqual(groupeDe("src/features/factures/actions/creer.action.ts"), "src/features/factures");
  assert.strictEqual(groupeDe("src/core/shared/result.ts"), "src/core/shared");
  assert.strictEqual(groupeDe("src/lib/helpers/format/format.ts"), "src/lib");
  assert.strictEqual(groupeDe("app/(connecte)/factures/page.tsx"), "app");
  assert.ok(estFourni("src/components/ui/button.tsx"));
  assert.ok(!estFourni("src/components/shared/elements/badge.tsx"));
});

test("collecter : ports, stockages qui les réalisent, imports et paquets, règles du sens, code fourni, complexité", () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-classes-"));
  const ecrire = (chemin, contenu) => {
    fs.mkdirSync(path.dirname(path.join(dossier, chemin)), { recursive: true });
    fs.writeFileSync(path.join(dossier, chemin), contenu);
  };
  for (const ex of EXEMPLES) {
    const { entite } = validerDescription(ex.description);
    const fichiers = genererFichiers(entite, { us: ex.us });
    for (const [chemin, contenu] of Array.isArray(fichiers) ? fichiers.map((f) => [f.chemin, f.contenu]) : Object.entries(fichiers)) ecrire(chemin, contenu);
  }
  fs.copyFileSync(path.join(RACINE, "templates", "squelette", "tsconfig.json"), path.join(dossier, "tsconfig.json"));
  ecrire("src/core/shared/result.ts", fs.readFileSync(path.join(RACINE, "templates", "squelette", "src", "core", "shared", "result.ts"), "utf8"));
  ecrire("src/core/factures/complexe.ts", `export function trier(a, b, c) {\n${Array.from({ length: 11 }, (_, i) => `  if (a === ${i}) return ${i};`).join("\n")}\n  return b && c;\n}\n`);
  const lister = (rel = "") => fs.readdirSync(path.join(dossier, rel), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? lister(rel ? `${rel}/${e.name}` : e.name) : [rel ? `${rel}/${e.name}` : e.name]));
  const r = collecter({ racine: dossier, fichiers: lister() });
  const par = new Map(r.elements.map((e) => [e.id, e]));

  const port = par.get("port:FactureRepository");
  assert.strictEqual(port.titre, "Stockage de facture");
  assert.deepStrictEqual(port.details.methodes, ["trouver(id, utilisateurId)", "inserer(utilisateurId, donnees)", "modifier(id, utilisateurId, donnees)", "supprimer(id, utilisateurId)"]);
  const stockage = par.get("stockage:DrizzleFactureRepository");
  assert.ok(stockage.relations.some((x) => x.vers === "port:FactureRepository" && x.nature === "implemente"));
  assert.deepStrictEqual(stockage.details.constructeur, ["db: Db"]);
  assert.ok(par.get("entite:Facture").details.methodes.length > 0);

  const d = r.dependances;
  assert.deepStrictEqual(d.imports["src/db/factures/facture.repository.ts"].find((i) => i.vers === "src/core/factures/facture-repository.port.ts"), { vers: "src/core/factures/facture-repository.port.ts", ligne: 4, types: true });
  assert.deepStrictEqual(d.paquets["src/db/factures/facture.repository.ts"].map((p) => p.nom), ["server-only", "drizzle-orm"]);
  assert.ok(!Object.keys(d.imports).some((f) => /__tests__|\.spec\./.test(f)), "les tests ne comptent pas");
  assert.strictEqual(d.groupes["src/db/factures/facture.repository.ts"], "src/db/factures");
  assert.ok(d.fourni.includes("src/core/shared/result.ts"), "fichier du squelette inchangé");
  assert.ok(d.fourni.includes("src/lib/helpers/format/format.ts"));
  assert.ok(d.sens.length >= 5);

  assert.deepStrictEqual(r.complexite.map((c) => [c.chemin, c.nom, c.valeur]), [["src/core/factures/complexe.ts", "trier", 13]]);
  assert.ok(!JSON.stringify(r).includes(dossier.split(path.sep).join("/")), "aucun chemin absolu");
});

test("code fourni : un fichier posé tel quel par une recette l'est ; modifié ensuite, ou à un autre chemin, il ne l'est plus", () => {
  const { deRecette } = require(path.join(PACK, "index.js"));
  const md = fs.readFileSync(path.join(RACINE, "references", "recettes", "connexion", "etape-10.md"), "utf8").replace(/\r\n/g, "\n");
  const m = /<!--\s*fichier:\s*(\S+)[^\n]*-->\s*\n(`{3,})[^\n]*\n([\s\S]*?)\n\2/.exec(md);
  assert.ok(m, "la recette de connexion pose un fichier entier");
  const [, chemin, , contenu] = m;
  assert.ok(deRecette(chemin, `${contenu}\n`));
  assert.ok(deRecette(chemin, `${contenu.replace(/\n/g, "\r\n")}\r\n`), "fins de ligne Windows");
  assert.ok(!deRecette(chemin, `${contenu}\n// modifié\n`), "modifié après la recette : propre à l'application");
  assert.ok(!deRecette(chemin.replace("compte", "factures"), `${contenu}\n`), "même contenu, autre chemin");
  assert.ok(!deRecette(chemin, null));
});
