// Tests du lecteur commun de la visite (scripts/overview/lecteur/) : le code lu dans n'importe quel langage reconnu,
// sans pack de pile : nettoyage, fonctions et complexité, classes et contrats, imports par langage, écrans, actions,
// adresses et champs des cadres courants, tables, réglages ; puis la collecte et l'impact sur un projet Rust + TypeScript.
// Lancer : node --test plugins/pulse-vibe/tests/overview-lecteur.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const LECTEUR = path.join(__dirname, "..", "scripts", "overview", "lecteur");
const { langageDe } = require(path.join(LECTEUR, "langages"));
const { nettoyer } = require(path.join(LECTEUR, "nettoyer"));
const { structure } = require(path.join(LECTEUR, "structure"));
const { collecter } = require(path.join(LECTEUR, "index"));
const { Collecte } = require("../scripts/overview/collecter");
const { analyser } = require("../scripts/impact");
const { hotesDuTexte, paquetsDesManifestes, serviceDuPaquet } = require("../scripts/overview/services");

const lire = (f, texte) => {
  const l = langageDe(f);
  return structure(nettoyer(texte, l).code, l);
};

/** Un projet jetable : { chemin: contenu }. */
function projet(fichiers) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-lecteur-"));
  for (const [f, t] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), t);
  }
  return d;
}
const lancer = (fichiers) => {
  const racine = projet(fichiers);
  return { racine, r: collecter({ racine, fichiers: Object.keys(fichiers) }) };
};
const element = (r, id) => r.elements.find((e) => e.id === id);

test("nettoyer : commentaires et chaînes effacés, lignes gardées ; durée de vie Rust, chaîne brute, triple guillemets", () => {
  const rust = nettoyer('let a = \'a\'; // if\nfn f<\'a>(x: &\'a str) { let s = r#"if { "#; }\n/* /* if */ */', langageDe("a.rs"));
  assert.doesNotMatch(rust.code, /\bif\b/);
  assert.match(rust.code, /fn f<'a>\(x: &'a str\)/, "une durée de vie reste du code");
  assert.strictEqual(rust.code.split("\n").length, 3);
  assert.deepStrictEqual(rust.chaines.map((c) => c.valeur), ["if { "]);
  const py = nettoyer('x = """\nif a:\n"""\n# if\ny = "#pas un commentaire"', langageDe("a.py"));
  assert.doesNotMatch(py.code, /\bif\b|pas un/);
  assert.strictEqual(py.ligneDe(py.code.indexOf("y")), 5);
});

test("complexité : mots de décision et opérateurs de chaque langage, à la fonction la plus intérieure", () => {
  const valeur = (f, t, nom) => lire(f, t).fonctions.find((x) => x.nom === nom).valeur;
  assert.strictEqual(valeur("a.ts", "function f(a, b) { if (a && b) { return a ? 1 : 2; } const g = () => { if (b) {} }; return b ?? 3; }", "f"), 5);
  assert.strictEqual(valeur("a.rs", "fn f(x: u8) -> u8 { match x { 1 => 1, 2 => 2, _ => 3 } }", "f"), 4, "chaque branche de match");
  assert.strictEqual(valeur("a.py", "def f(a, b):\n    if a and b:\n        pass\n    elif a or b:\n        pass\n\ndef g():\n    if x:\n        pass\n", "f"), 5);
  assert.strictEqual(valeur("a.go", "func F(a int) int { for i := 0; i < a; i++ { if i > 2 || a < 0 { return i } }; switch a { case 1: return 1 }; return 0 }", "F"), 5);
  assert.strictEqual(valeur("A.cs", "class A {\n  public int F(int a) { if (a > 0) { return a; } foreach (var x in l) { } return a == 1 ? 1 : 0; } }", "F"), 4);
  assert.strictEqual(valeur("a.rb", "def f(a)\n  if a\n    1\n  elsif b && c\n    2\n  end\nend\n", "f"), 4);
});

test("classes et contrats : TypeScript, Rust (impl, trait), Python (Protocol), C#, Go, Kotlin, Java", () => {
  const ts = lire("a.ts", "export class S extends B implements P {\n  constructor(private repo: Repo) { super(); }\n  run(a: string) {}\n  #prive() {}\n}\nexport interface P { run(a: string): void }\ninterface Props { a: string }");
  assert.deepStrictEqual(ts.classes.map((c) => [c.sorte, c.nom]), [["classe", "S"], ["port", "P"]], "une interface sans méthode n'est pas un contrat");
  assert.deepStrictEqual(ts.classes[0], { ...ts.classes[0], etend: "B", implemente: ["P"], methodes: ["run(a)"], constructeur: ["repo: Repo"] });
  const rs = lire("a.rs", "pub trait Enc { fn enc(&self, f: &Frame); }\npub struct Rec { e: Box<dyn Enc> }\nimpl Rec { pub fn new(e: Box<dyn Enc>) -> Self { Self { e } } pub fn start(&mut self, path: &str) {} fn cache(&self) {} }\nimpl Enc for Mp4 { fn enc(&self, f: &Frame) {} }\nstruct Mp4;\n#[cfg(test)]\nmod tests { struct Faux; }");
  const rec = rs.classes.find((c) => c.nom === "Rec");
  assert.deepStrictEqual([rec.methodes, rec.constructeur], [["start(path)"], ["e: Box<dyn Enc>"]], "méthodes publiques, constructeur new");
  assert.deepStrictEqual(rs.classes.find((c) => c.nom === "Mp4").implemente, ["Enc"]);
  assert.deepStrictEqual(rs.classes.find((c) => c.nom === "Enc").methodes, ["enc(f)"]);
  assert.ok(!rs.classes.some((c) => c.nom === "Faux"), "module de test écarté");
  const py = lire("a.py", "class Repo(Protocol):\n    def save(self, x): ...\n\nclass Sql(Base):\n    def __init__(self, db: Db):\n        pass\n    def save(self, x):\n        pass\n    def _p(self):\n        pass\n");
  assert.deepStrictEqual(py.classes.map((c) => [c.sorte, c.nom, c.etend, c.methodes, c.constructeur]), [["port", "Repo", undefined, ["save(x)"], []], ["classe", "Sql", "Base", ["save(x)"], ["db: Db"]]]);
  const cs = lire("A.cs", "public class Svc : BaseSvc, ISvc\n{\n  public Svc(IRepo repo) {}\n  public int Place(Order o) { return 1; }\n  private void H() {}\n}\npublic interface ISvc { int Place(Order o); }");
  assert.deepStrictEqual([cs.classes[0].etend, cs.classes[0].implemente, cs.classes[0].methodes, cs.classes[0].constructeur], ["BaseSvc", ["ISvc"], ["Place(o)"], ["repo: IRepo"]]);
  const go = lire("a.go", "type Store interface { Get(id string) T }\ntype Mem struct {}\nfunc NewMem(seed []T) *Mem { return nil }\nfunc (m *Mem) Get(id string) T { return nil }\nfunc (m *Mem) prive() {}");
  assert.deepStrictEqual(go.classes.find((c) => c.nom === "Mem").methodes, ["Get(id)"]);
  const kt = lire("a.kt", "data class User(val id: String)\n\nclass Svc(private val repo: Repo) : Base(), Audit {\n  fun find(id: String): User? { return null }\n}\ninterface Repo { fun get(id: String): User? }");
  assert.deepStrictEqual(kt.classes.find((c) => c.nom === "Svc"), { ...kt.classes.find((c) => c.nom === "Svc"), etend: "Base", implemente: ["Audit"], constructeur: ["repo: Repo"] });
  const java = lire("A.java", "public class A extends B implements C, D {\n  public A(Repo repo) {}\n  public void run(String a) { }\n}");
  assert.deepStrictEqual([java.classes[0].etend, java.classes[0].implemente, java.classes[0].methodes], ["B", ["C", "D"], ["run(a)"]]);
});

test("imports : alias TypeScript, Python, Rust, Go, Java, C#, PHP, C, Dart, Lua, CSS, HTML ; paquets à part", () => {
  const { r } = lancer({
    "tsconfig.json": '{ // commentaire\n "compilerOptions": { "paths": { "@lib/*": ["src/lib/*"] } } }',
    "src/a.ts": 'import { b } from "./b";\nimport type { T } from "@lib/t";\nimport x from "@/c";\nimport React from "react";\n// import { z } from "./z";\nconst d = await import("./d");',
    "src/b.ts": "export const b = 1;", "src/lib/t.ts": "export type T = 1;", "src/c.tsx": "export default 1;", "src/d.js": "", "src/z.ts": "",
    "pkg/__init__.py": "", "pkg/mod.py": "from .outil import f\nfrom pkg.sous import g\nimport requests\n", "pkg/outil.py": "def f(): pass", "pkg/sous.py": "",
    "noyau/Cargo.toml": '[package]\nname = "noyau"\n', "noyau/src/lib.rs": "mod capture;\npub mod reglages;\nuse crate::reglages::{Reglages, charger};\nuse serde::Deserialize;\nfn f() { crate::capture::demarrer(); }",
    "noyau/src/capture.rs": "use super::reglages::Reglages;", "noyau/src/reglages/mod.rs": "",
    "go.mod": "module exemple.fr/app\n", "cmd/main.go": 'package main\nimport (\n  "fmt"\n  "exemple.fr/app/store"\n)\n', "store/mem.go": "package store", "store/mem_test.go": "package store",
    "src/main/java/fr/ex/App.java": "package fr.ex;\nimport fr.ex.svc.Service;\nimport java.util.List;\nclass App {}", "src/main/java/fr/ex/svc/Service.java": "package fr.ex.svc;\npublic class Service {}",
    "Api/Program.cs": "using Api.Services;\nusing System;\nvar m = new Mailer();\n", "Api/Services/Mailer.cs": "namespace Api.Services;\npublic class Mailer {}", "Api/Services/Autre.cs": "namespace Api.Services;\npublic class Autre {}",
    "composer.json": '{ "autoload": { "psr-4": { "App\\\\": "app/" } } }', "app/Http/Ctrl.php": "<?php\nuse App\\Models\\User;\nrequire __DIR__ . '/aide.php';", "app/Models/User.php": "<?php class User {}", "app/Http/aide.php": "<?php",
    "c/main.c": '#include "util.h"\n#include <stdio.h>', "c/util.h": "",
    "pubspec.yaml": "name: appli\n", "lib/main.dart": "import 'package:appli/ecran.dart';\nimport 'package:flutter/material.dart';", "lib/ecran.dart": "",
    "lua/init.lua": 'local m = require("lua.outils")', "lua/outils.lua": "",
    "styles/a.scss": '@use "base";\n@import "./autre.css";', "styles/_base.scss": "", "styles/autre.css": "",
    "index.html": '<script type="module" src="/src/a.ts"></script>',
  });
  const g = r.fichiers;
  assert.deepStrictEqual(g["src/a.ts"].sort(), ["src/b.ts", "src/c.tsx", "src/d.js", "src/lib/t.ts"], "alias, @/, import dynamique ; commentaire ignoré");
  assert.ok(r.dependances.imports["src/a.ts"].some((i) => i.vers === "src/lib/t.ts" && i.types), "import type noté");
  assert.deepStrictEqual(r.dependances.paquets["src/a.ts"].map((p) => p.nom), ["react"]);
  assert.deepStrictEqual(g["pkg/mod.py"].sort(), ["pkg/outil.py", "pkg/sous.py"]);
  assert.deepStrictEqual(r.dependances.paquets["pkg/mod.py"].map((p) => p.nom), ["requests"]);
  assert.deepStrictEqual(g["noyau/src/lib.rs"].sort(), ["noyau/src/capture.rs", "noyau/src/reglages/mod.rs"]);
  assert.deepStrictEqual(g["noyau/src/capture.rs"], ["noyau/src/reglages/mod.rs"], "super::");
  assert.deepStrictEqual(r.dependances.paquets["noyau/src/lib.rs"].map((p) => p.nom), ["serde"]);
  assert.deepStrictEqual(g["cmd/main.go"], ["store/mem.go"], "paquet du module, sans ses tests");
  assert.deepStrictEqual(g["src/main/java/fr/ex/App.java"], ["src/main/java/fr/ex/svc/Service.java"]);
  assert.deepStrictEqual(g["Api/Program.cs"], ["Api/Services/Mailer.cs"], "using : seulement le fichier du type nommé");
  assert.deepStrictEqual(g["app/Http/Ctrl.php"].sort(), ["app/Http/aide.php", "app/Models/User.php"]);
  assert.deepStrictEqual(g["c/main.c"], ["c/util.h"]);
  assert.deepStrictEqual(g["lib/main.dart"], ["lib/ecran.dart"]);
  assert.deepStrictEqual(g["lua/init.lua"], ["lua/outils.lua"]);
  assert.deepStrictEqual(g["styles/a.scss"].sort(), ["styles/_base.scss", "styles/autre.css"]);
  assert.deepStrictEqual(g["index.html"], ["src/a.ts"]);
  assert.deepStrictEqual(r.langages.Rust, 3);
});

test("imports implicites : un type nommé mène au fichier qui le déclare (Swift, C#, Go du même dossier)", () => {
  const { r } = lancer({
    "App/Vue.swift": "struct Accueil { let s = Panier() }", "App/Panier.swift": "final class Panier {}",
    "svc/a.go": "package svc\nfunc A() { aider() }", "svc/b.go": "package svc\nfunc aider() {}", "autre/c.go": "package autre\nfunc aider() {}",
  });
  assert.deepStrictEqual(r.fichiers["App/Vue.swift"], ["App/Panier.swift"]);
  assert.deepStrictEqual(r.fichiers["svc/a.go"], undefined, "nom déclaré deux fois : aucun lien deviné");
});

test("cadres : commande Tauri, ses champs et l'appel invoke ; écran …Window (réexport compris) relié à l'action", () => {
  const { r } = lancer({
    "src-tauri/Cargo.toml": '[package]\nname = "app"\n',
    "src-tauri/src/lib.rs": "#[tauri::command(async)]\npub async fn start_recording(app: AppHandle, state: State<'_, S>, path: String, fps: Option<u32>) -> Result<(), String> { Ok(()) }",
    "src/api.ts": 'import { invoke } from "@tauri-apps/api/core";\nexport const demarrer = (p: string) => invoke<void>("start_recording", { path: p });',
    "src/bar/bar.tsx": 'import { demarrer } from "../api";\nexport function RecordingBarWindow() { return null; }',
    "src/app/panel.tsx": 'export { Panel as PanelWindow } from "../panel/panel";', "src/panel/panel.tsx": "export function Panel() {}",
  });
  const action = element(r, "action:start_recording");
  assert.strictEqual(action.titre, "Start recording");
  const champs = action.relations.filter((x) => x.nature === "contient").map((x) => element(r, x.vers));
  assert.deepStrictEqual(champs.map((c) => [c.details.cle, c.details.type, c.details.facultatif]), [["path", "texte", undefined], ["fps", "nombre", true]], "AppHandle et State écartés");
  assert.deepStrictEqual(r.fichiers["src/api.ts"], ["src-tauri/src/lib.rs"], "invoke relie l'appel à la commande");
  assert.ok(element(r, "ecran:RecordingBarWindow").relations.some((x) => x.vers === "action:start_recording" && x.nature === "appelle"));
  assert.ok(element(r, "ecran:PanelWindow"));
});

test("cadres : routes HTTP (Express, FastAPI, Spring, ASP.NET, Laravel, Go, Axum), protection, fetch relié ; routage par fichiers et React Router", () => {
  const { r } = lancer({
    "server/app.js": 'app.get("/api/factures", lister);\napp.post("/api/factures", requireAuth, creer);',
    "web/client.js": 'export const charger = () => fetch("/api/factures");',
    "api/main.py": '@app.delete("/items/{id}")\n@login_required\ndef supprimer(id): pass\n@router.get("/items")\ndef lister(): pass',
    "src/main/java/A.java": '@RestController\n@RequestMapping("/v1")\nclass A {\n  @PreAuthorize("hasRole(\'ADMIN\')")\n  @PostMapping("/commandes")\n  void creer() {}\n}',
    "Api/Ctrl.cs": '[Route("api/[controller]")]\npublic class FacturesController {\n  [Authorize]\n  [HttpPut("{id}")]\n  public void Maj() {}\n}',
    "routes/web.php": "<?php Route::patch('/profil', [P::class, 'maj']);",
    "main.go": 'r.GET("/sante", sante)\nhttp.HandleFunc("POST /envois", envoyer)',
    "src/routes.rs": 'Router::new().route("/notes", get(lister).post(creer));',
    "app/(boutique)/produits/[id]/page.tsx": "export const metadata = { title: \"Produit\" };\nexport default function P() {}",
    "src/routes.tsx": 'import { Accueil } from "./Accueil";\n<Route path="/accueil" element={<Accueil />} />',
    "src/Accueil.tsx": "export function Accueil() {}",
  });
  assert.deepStrictEqual(element(r, "entree:/api/factures").details.methodes, ["GET"]);
  assert.deepStrictEqual(element(r, "action:POST /api/factures").details.acces, "une personne connectée");
  assert.deepStrictEqual(r.fichiers["web/client.js"], ["server/app.js"], "fetch relie l'appel à la route");
  assert.strictEqual(element(r, "action:DELETE /items/{id}").details.acces, "une personne connectée");
  assert.ok(element(r, "entree:/items"));
  assert.strictEqual(element(r, "action:POST /v1/commandes").details.acces, "un administrateur");
  assert.ok(element(r, "action:PUT api/factures/{id}") || element(r, "action:PUT /api/factures/{id}"));
  assert.ok(element(r, "action:PATCH /profil"));
  assert.ok(element(r, "entree:/sante") && element(r, "action:POST /envois"));
  assert.ok(element(r, "action:POST /notes") && element(r, "entree:/notes"));
  assert.strictEqual(element(r, "ecran:/produits/:id").titre, "Produit");
  assert.deepStrictEqual([element(r, "ecran:/accueil").sources[0].chemin, element(r, "ecran:/accueil").titre], ["src/Accueil.tsx", "Accueil"]);
});

test("tables : SQL (fichier et chaîne du code), Prisma ; statut à choix ; écriture reliée à l'action", () => {
  const { r } = lancer({
    "migrations/001.sql": "CREATE TABLE clients (id INTEGER PRIMARY KEY, nom TEXT NOT NULL);\nCREATE TABLE commandes (\n  id SERIAL PRIMARY KEY,\n  client_id INTEGER NOT NULL REFERENCES clients(id),\n  statut TEXT CHECK (statut IN ('brouillon', 'payee'))\n);",
    "migrations/002.sql": "ALTER TABLE commandes ADD COLUMN total NUMERIC NOT NULL;\nCREATE TABLE vieux (id int);\nDROP TABLE vieux;",
    "src-tauri/src/db.rs": 'const SCHEMA: &str = "CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, texte TEXT)";\npub fn ajouter(c: &Conn) { c.execute("INSERT INTO notes (texte) VALUES (?1)", []); }',
    "src-tauri/src/lib.rs": "mod db;\n#[tauri::command]\nfn noter(texte: String) { db::ajouter(); }\nuse crate::db;",
    "prisma/schema.prisma": "enum Etat {\n  OUVERT\n  FERME\n}\nmodel Ticket {\n  id Int @id\n  etat Etat\n  auteur String?\n}",
  });
  const commandes = element(r, "table:commandes");
  assert.deepStrictEqual(commandes.details.colonnes.map((c) => c.nom), ["id", "client_id", "statut", "total"]);
  assert.deepStrictEqual(commandes.details.colonnes.find((c) => c.nom === "statut").choix, ["brouillon", "payee"]);
  assert.deepStrictEqual(commandes.details.liensTables[0], { vers: "table:clients", colonnes: ["client_id"], multiplicite: "plusieurs-vers-un", obligatoire: true });
  assert.ok(!element(r, "table:vieux"), "table supprimée");
  assert.ok(element(r, "table:notes"));
  assert.ok(element(r, "action:noter").relations.some((x) => x.vers === "table:notes" && x.nature === "ecrit"), "l'action écrit la table par ce qu'elle appelle");
  const ticket = element(r, "table:Ticket");
  assert.deepStrictEqual(ticket.details.colonnes.map((c) => [c.nom, c.choix, c.obligatoire]), [["id", undefined, true], ["etat", ["OUVERT", "FERME"], true], ["auteur", undefined, false]]);
});

test("réglages : noms lus dans l'environnement en plusieurs langages, secret marqué ; variables du système écartées", () => {
  const { r } = lancer({
    "a.ts": "const k = process.env.STRIPE_SECRET_KEY; const u = import.meta.env.VITE_API_URL; const h = process.env.HOME;",
    "b.py": 'import os\nx = os.getenv("DATABASE_URL")', "c.rs": 'let p = std::env::var("PORT");', "d.go": 'v := os.Getenv("SMTP_PASSWORD")',
    "e.rb": 'ENV.fetch("RAILS_MASTER_KEY")', "f.ps1": "$env:WOUZZ_DEBUG", "g.ts": "// process.env.EN_COMMENTAIRE",
  });
  const noms = r.elements.filter((e) => e.type === "reglage").map((e) => [e.titre, !!e.details.secret]);
  assert.deepStrictEqual(noms, [["DATABASE_URL", true], ["PORT", false], ["RAILS_MASTER_KEY", true], ["SMTP_PASSWORD", true], ["STRIPE_SECRET_KEY", true], ["VITE_API_URL", false], ["WOUZZ_DEBUG", false]]);
});

test("groupes et exclusions : sous-projet, dossiers de rangement et de paquet Java ; tests dans le graphe seulement ; vendor et fichiers produits ignorés", () => {
  const { r } = lancer({
    "src-tauri/Cargo.toml": "[package]\nname = \"a\"", "src-tauri/src/features/camera/a.rs": "fn a() {}", "src-tauri/src/lib.rs": "",
    "src/main/java/com/societe/projet/service/S.java": "class S {}", "src/features/panel/ui/p.tsx": "export const p = 1;",
    "tests/a.test.ts": 'import { p } from "../src/features/panel/ui/p";', "vendor/lib.js": "function x() {}", "src/types.d.ts": "", "dist/app.js": "",
    "docs/design/maquette.html": "<script src='x.js'></script>",
  });
  const g = r.dependances.groupes;
  assert.strictEqual(g["src-tauri/src/features/camera/a.rs"], "src-tauri/src/features/camera");
  assert.strictEqual(g["src-tauri/src/lib.rs"], "src-tauri/src");
  assert.strictEqual(g["src/main/java/com/societe/projet/service/S.java"], "src/main/java/com/societe/projet/service");
  assert.strictEqual(g["src/features/panel/ui/p.tsx"], "src/features/panel");
  assert.deepStrictEqual(r.fichiers["tests/a.test.ts"], ["src/features/panel/ui/p.tsx"], "un test entre dans le graphe");
  assert.ok(!("tests/a.test.ts" in g) && !("tests/a.test.ts" in r.dependances.imports));
  for (const f of ["vendor/lib.js", "src/types.d.ts", "docs/design/maquette.html"]) assert.ok(!(f in g) && !(f in r.fichiers), f);
});

test("services : manifestes de chaque écosystème, adresses du code (nom d'hôte seul compris), registres et exemples écartés", () => {
  const d = projet({
    "src-tauri/Cargo.toml": '[dependencies]\nrusqlite = "0.31"\nsentry = { version = "0.34" }\n[target.\'cfg(windows)\'.dependencies]\nwindows = "0.58"',
    "requirements.txt": "stripe==8.0\nrequests>=2", "go.mod": "module x\nrequire github.com/aws/aws-sdk-go-v2/service/s3 v1.0.0", "Api/Api.csproj": '<PackageReference Include="SendGrid" Version="9" />',
  });
  const trouves = paquetsDesManifestes(["src-tauri/Cargo.toml", "requirements.txt", "go.mod", "Api/Api.csproj"], (f) => fs.readFileSync(path.join(d, f), "utf8"));
  assert.deepStrictEqual(trouves.map((p) => serviceDuPaquet(p.ecosysteme, p.nom)).filter(Boolean).map((s) => s.id), ["sqlite", "sentry", "stripe", "s3", "sendgrid"]);
  const hotes = hotesDuTexte('const a = "https://api.github.com/repos/x";\n// https://huggingface.co/en-commentaire\nconst H = "huggingface.co";\nconst e = "https://example.com"; const r = "https://registry.npmjs.org/x";\nconst m = "https://api.monservice.fr/v1";');
  assert.deepStrictEqual(hotes.map((h) => [h.hote, h.ligne]), [["api.github.com", 1], ["huggingface.co", 3], ["api.monservice.fr", 5]]);
});

test("collecte sans pack : le lecteur commun lit Rust et TypeScript ; services du code et de technical.md ; impact calculé", () => {
  const racine = projet({
    "docs/brief.md": "# Notes\n",
    "docs/technical.md": "# Choix\n\n| Élément | Choix |\n|---|---|\n| Services externes | le modèle de Hugging Face, une fois |\n",
    "src-tauri/Cargo.toml": '[package]\nname = "notes"\n[dependencies]\nrusqlite = "0.31"\n',
    "src-tauri/src/lib.rs": 'mod maj;\n#[tauri::command]\nfn verifier() { maj::verifier(); }',
    "src-tauri/src/maj.rs": 'pub fn verifier() { let u = "https://api.github.com/repos/moi/notes/releases/latest"; }',
    "src/api.ts": 'import { invoke } from "@tauri-apps/api/core";\nexport const verifier = () => invoke("verifier");',
    "src/fenetre.tsx": 'import { verifier } from "./api";\nexport function MajWindow() { return null; }',
  });
  spawnSync("git", ["init", "-q"], { cwd: racine });
  const inv = new Collecte(racine, {}).lancer();
  assert.deepStrictEqual([inv.meta.code.lecteur, inv.meta.code.pack], ["commun", null]);
  assert.deepStrictEqual(Object.keys(inv.meta.code.langages).sort(), ["Rust", "TypeScript"]);
  assert.deepStrictEqual(inv.parType("service").map((s) => [s.id, s.niveau]).sort(), [["service:github", "repere"], ["service:huggingface", "decrit"], ["service:sqlite", "repere"]]);
  assert.ok(inv.get("ecran:MajWindow").relations.some((x) => x.vers === "action:verifier"));
  const r = analyser(racine, ["src-tauri/src/maj.rs"], {});
  assert.strictEqual(r.bilan, "calculé");
  assert.ok(r.atteints.some((e) => e.id === "ecran:MajWindow"), "le changement du cœur Rust atteint la fenêtre");
  const sansLecteur = new Collecte(racine, { pack: false }).lancer();
  assert.strictEqual(sansLecteur.meta.code, undefined, "pack: false : aucun code lu");
});

test("collecte avec pack : le pack lit son langage, le lecteur commun les autres ; pack en échec, le lecteur commun lit tout", () => {
  const racine = projet({
    "package.json": '{ "dependencies": { "next": "16" } }',
    "src/app/page.tsx": "export default function Accueil() {}",
    "src/server/api.ts": 'app.get("/api/ts", h);',
    "worker/main.py": 'from fastapi import FastAPI\napp = FastAPI()\n@app.post("/taches")\ndef lancer(): pass',
  });
  spawnSync("git", ["init", "-q"], { cwd: racine });
  // Un pack d'essai : il lit TypeScript seulement (son graphe et ses éléments).
  const module = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-pack-essai-")), "pack-essai.js");
  fs.writeFileSync(module, 'exports.collecter = () => ({ elements: [{ id: "ecran:/", type: "ecran", titre: "Accueil", sources: [{ chemin: "src/app/page.tsx", ligne: 1 }] }], fichiers: { "src/app/page.tsx": [] }, dependances: { groupes: { "src/app/page.tsx": "app" } } });');
  const inv = new Collecte(racine, { pack: module }).lancer();
  assert.strictEqual(inv.meta.code.lecteur, "pack+commun");
  assert.deepStrictEqual(Object.keys(inv.meta.code.langages).sort(), ["Python", "TypeScript"]);
  assert.ok(inv.get("ecran:/") && inv.get("action:POST /taches"), "écran du pack, action Python du lecteur commun");
  assert.ok(!inv.get("entree:/api/ts"), "TypeScript reste au pack");
  assert.ok(inv.meta.code.dependances.groupes.some((g) => g.id === "app") && inv.meta.code.dependances.groupes.some((g) => g.fichiers.includes("worker/main.py")));
  fs.writeFileSync(module, "exports.collecter = () => { throw new Error('panne'); };");
  const secours = new Collecte(racine, { pack: module }).lancer();
  assert.strictEqual(secours.meta.code.lecteur, "commun");
  assert.ok(secours.get("entree:/api/ts") && secours.get("action:POST /taches"), "le lecteur commun lit tout le code");
  assert.ok(secours.meta.perimetre.illisibles.some((x) => /panne.*lu par Pulse à la place/.test(x)));
});
