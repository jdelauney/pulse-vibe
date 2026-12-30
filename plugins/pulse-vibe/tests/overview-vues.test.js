// Tests des vues rédigées de la visite (scripts/overview/vues.js, resume.js, sous-commandes vues et --pour-claude de
// index.js) : chaque règle de validation a un exemple accepté et un exemple proche refusé ; niveau calculé ; brouillon
// effacé dans tous les cas ; vues gardées revérifiées ; résumé sous son plafond sur un projet de vingt fonctionnalités.
// Lancer : node --test plugins/pulse-vibe/tests/overview-vues.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { valider, verifierGardees } = require(path.join(RACINE, "scripts", "overview", "vues.js"));
const { resume, lot, PLAFOND, SEQUENCES_MAX } = require(path.join(RACINE, "scripts", "overview", "resume.js"));
const { Collecte } = require(path.join(RACINE, "scripts", "overview", "collecter.js"));
const { dossierVisite } = require(path.join(RACINE, "scripts", "overview", "construire.js"));

function projet(nom = "reservation") {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-vues-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", nom), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  return d;
}
const lancer = (cwd, ...args) => spawnSync(process.execPath, [path.join(RACINE, "scripts", "overview", "index.js"), ...args], { cwd, encoding: "utf8" });

function ctx(d) {
  const inv = new Collecte(d).lancer().toJSON();
  return {
    inv,
    c: {
      inventaire: new Map(inv.elements.map((e) => [e.id, e])),
      lireLignes: (f) => (fs.existsSync(path.join(d, f)) ? fs.readFileSync(path.join(d, f), "utf8").split(/\r?\n/) : null),
    },
  };
}

const TEST = "test:US-002-2@src/core/reservations/__tests__/reserver.test.ts";
// Le brouillon d'exemple (six types de vues, quatorze éléments) ; la page le réutilise (overview-page.test.js).
const BON = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "overview", "brouillon-reservation.json"), "utf8"));

test("vues : un brouillon bien sourcé est accepté en entier ; niveau calculé, empreintes posées", () => {
  const d = projet();
  const { c } = ctx(d);
  const r = valider(BON, c);
  assert.deepStrictEqual(r.refus, []);
  assert.strictEqual(r.vues.length, 6);
  assert.strictEqual(r.acceptes, 14);
  const cycle = r.vues.find((v) => v.type === "cycle");
  assert.strictEqual(cycle.etats[0].niveau, "decrit", "une information du glossaire : décrite");
  assert.strictEqual(cycle.etats[1].niveau, "repere", "un scénario et le test qui le cite : repéré");
  assert.strictEqual(cycle.transitions[0].niveau, "decrit");
  assert.ok(cycle.transitions[0].sources.every((s) => /^[0-9a-f]{16}$/.test(s.empreinte)));
  const p = r.vues.find((v) => v.type === "processus").enchainements[0];
  assert.strictEqual(p.prevu, true);
  const repere = valider({ vues: [{ type: "fiche", id: "fiche:x", element: "us:US-002", regle: { libelle: "Testé", sources: [TEST] } }] }, c);
  assert.strictEqual(repere.vues[0].regle.niveau, "repere", "une source dans le code donne « repéré »");
  const seulDoc = valider({ vues: [{ type: "fiche", id: "fiche:y", element: "us:US-002", regle: { libelle: "Seulement la spec", sources: ["scenario:US-002-1"] } }] }, c);
  assert.strictEqual(seulDoc.vues[0].regle.niveau, "decrit", "un scénario repéré sans source de code reste « décrit »");
});

test("vues : chaque règle refuse son exemple proche, avec la correction attendue", () => {
  const d = projet();
  const { c } = ctx(d);
  const un = (vue) => valider({ vues: [vue] }, c).refus.join(" | ");
  const fiche = (regle) => ({ type: "fiche", id: "fiche:z", element: "us:US-002", regle });
  assert.match(un(fiche({ libelle: "Inventé", sources: ["regle:US-002-R9"] })), /identifiant inconnu « regle:US-002-R9 »/);
  assert.match(un(fiche({ libelle: "Hors fichier", sources: [{ chemin: "docs/brief.md", ligne: 999 }] })), /ligne 999 hors du fichier docs\/brief\.md/);
  assert.match(un(fiche({ libelle: "Absent", sources: [{ chemin: "src/absent.ts", ligne: 1 }] })), /fichier introuvable/);
  assert.match(un(fiche({ libelle: "Dehors", sources: [{ chemin: "../ailleurs.md", ligne: 1 }] })), /hors du projet/);
  assert.match(un(fiche({ libelle: "Secret", sources: [{ chemin: ".env", ligne: 1 }] })), /réglages secrets/);
  assert.match(un(fiche({ libelle: "x".repeat(81), sources: ["regle:US-002-R1"] })), /81 caractères ; raccourcissez à 80/);
  assert.match(un(fiche({ libelle: "Sans source", sources: [] })), /aucune source/);
  assert.match(un({ type: "diagramme", id: "d" }), /type « diagramme » inconnu/);
  assert.match(un({ type: "processus", id: "processus:US-099", us: "US-099", enchainements: [] }), /US « US-099 » inconnue/);
  assert.match(un({ type: "carte", id: "carte", noeuds: [{ id: "a", zone: "ailleurs", libelle: "A", sources: ["acteur:client"] }] }), /zone « ailleurs » inconnue/);
  assert.match(un({ type: "cycle", id: "cycle:r", objet: "objet:reservation", etats: [{ id: "a", libelle: "A", sources: ["objet:reservation"] }], transitions: [{ de: "a", vers: "b", libelle: "vers b", sources: ["objet:reservation"] }] }), /un des deux états n'existe pas/);
  assert.match(un({ type: "sequence", id: "sequence:r", messages: [{ de: "client", vers: "base", libelle: "écrit", sources: ["acteur:client"] }] }), /colonnes possibles personne, ecran/);
  assert.match(un({ type: "visite", id: "visite:r", etapes: [{ vue: "processus", elements: [], texte: "Un", sources: ["us:US-002"] }] }), /1 étapes ; une visite en compte de 3 à 8/);
  const longue = Array.from({ length: 3 }, () => ({ vue: "processus", elements: ["us:US-002"], texte: "x".repeat(201), sources: ["us:US-002"] }));
  assert.match(un({ type: "visite", id: "visite:l", etapes: longue }), /texte de 201 caractères ; raccourcissez à 200/);
  // « us:US-002 » vaut « US-002 » ; une vue vide est laissée de côté sans refus.
  const forme = valider({ vues: [{ type: "processus", id: "processus:US-002", us: "us:US-002", enchainements: [{ de: "scenario:US-002-2", vers: "scenario:US-002-1", libelle: "Puis", sources: ["scenario:US-002-2"] }] }] }, c);
  assert.deepStrictEqual(forme.refus, []);
  assert.strictEqual(forme.vues[0].us, "US-002");
  const vide = valider({ vues: [{ type: "processus", id: "processus:US-001", us: "US-001", enchainements: [] }] }, c);
  assert.deepStrictEqual([vide.refus, vide.vues], [[], []]);
  // Un refus partiel garde le reste de la vue.
  const partiel = valider({ vues: [{ type: "carte", id: "carte", noeuds: [{ id: "a", zone: "personnes", libelle: "A", sources: ["acteur:client"] }, { id: "b", zone: "parties", libelle: "B", sources: ["inconnu:x"] }] }] }, c);
  assert.strictEqual(partiel.vues[0].noeuds.length, 1);
  assert.strictEqual(partiel.refus.length, 1);
});

test("pulse-aidd overview vues : brouillon accepté, refusé en partie, illisible, absent ; jamais laissé dans le projet", () => {
  const d = projet();
  assert.strictEqual(lancer(d, "collecter").status, 0);
  const brouillon = path.join(d, "aidd_docs", "overview.brouillon.json");
  const donnees = dossierVisite(d).dossier;
  fs.writeFileSync(brouillon, JSON.stringify(BON));
  let r = lancer(d, "vues");
  assert.strictEqual(r.status, 0, r.stdout);
  assert.match(r.stdout, /14 éléments acceptés dans 6 vues, 0 refusé\./);
  assert.ok(!fs.existsSync(brouillon));
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(donnees, "donnees", "vues.json"), "utf8")).vues.length, 6);

  fs.writeFileSync(brouillon, JSON.stringify({ vues: [{ type: "fiche", id: "fiche:US-002", element: "us:US-002", regle: { libelle: "Faux", sources: ["regle:US-002-R9"] } }] }));
  r = lancer(d, "vues");
  assert.strictEqual(r.status, 2);
  assert.match(r.stdout, /Refus \(corrigez ces éléments seulement[\s\S]*- fiche:US-002, regle \(« Faux »\) : identifiant inconnu/);
  assert.ok(!fs.existsSync(brouillon));
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(donnees, "donnees", "vues.json"), "utf8")).vues.length, 6, "une vue refusée ne remplace pas la vue gardée");

  // Vérification d'un vues.json écrit (évaluations) : conforme, puis « repéré » sans source de code.
  const fichierVues = path.join(donnees, "donnees", "vues.json");
  const verifier = () => spawnSync(process.execPath, [path.join(RACINE, "scripts", "overview", "vues.js"), "--verifier", fichierVues], { encoding: "utf8" });
  assert.strictEqual(verifier().status, 0, verifier().stdout);
  const ecrit = JSON.parse(fs.readFileSync(fichierVues, "utf8"));
  const sauve = JSON.stringify(ecrit);
  ecrit.vues.find((v) => v.type === "fiche").regle.niveau = "repere";
  fs.writeFileSync(fichierVues, JSON.stringify(ecrit));
  assert.match(verifier().stdout, /« repéré » sans source dans le code/);
  assert.strictEqual(verifier().status, 1);
  fs.writeFileSync(fichierVues, sauve);

  // Reprise : le brouillon des seuls éléments corrigés complète la vue gardée (ses nœuds servent aux nouveaux liens).
  const carte = () => JSON.parse(fs.readFileSync(path.join(donnees, "donnees", "vues.json"), "utf8")).vues.find((v) => v.id === "carte");
  fs.writeFileSync(brouillon, JSON.stringify({ reprise: true, vues: [{ type: "carte", id: "carte", liens: [
    { de: "mail", vers: "client", libelle: "écrit au client", sources: ["service:resend"] },
    { de: "client", vers: "mail", libelle: "reçoit un e-mail de confirmation", sources: ["scenario:US-002-1"] }] }] }));
  r = lancer(d, "vues");
  assert.strictEqual(r.status, 0, r.stdout);
  assert.match(r.stdout, /2 éléments acceptés dans 1 vue, 0 refusé/);
  assert.strictEqual(carte().noeuds.length, 2, "les nœuds gardés restent");
  assert.deepStrictEqual(carte().liens.map((l) => l.libelle), ["écrit au client", "reçoit un e-mail de confirmation"], "le lien de même clé est remplacé");
  // Reprise d'une visite : ses étapes fournies remplacent la liste en entier.
  const etape = (texte) => ({ vue: "fiche", elements: ["us:US-002"], texte, sources: ["us:US-002"] });
  fs.writeFileSync(brouillon, JSON.stringify({ reprise: true, vues: [{ type: "visite", id: "visite:US-002", etapes: [etape("Un"), etape("Deux"), etape("Trois"), etape("Quatre")] }] }));
  assert.strictEqual(lancer(d, "vues").status, 0);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(donnees, "donnees", "vues.json"), "utf8")).vues.find((v) => v.id === "visite:US-002").etapes.map((e) => e.texte), ["Un", "Deux", "Trois", "Quatre"]);
  fs.writeFileSync(brouillon, JSON.stringify({ vues: [{ type: "carte", id: "carte", noeuds: [{ id: "client", zone: "personnes", libelle: "Les clients", sources: ["acteur:client"] }] }] }));
  lancer(d, "vues");
  assert.strictEqual(carte().noeuds.length, 1, "sans reprise, la vue est remplacée en entier");

  fs.writeFileSync(brouillon, '{\n  "vues": [\n    { "type": "carte", }\n  ]\n}');
  r = lancer(d, "vues");
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /Brouillon illisible \(ligne 3, colonne \d+\)/);
  assert.ok(!fs.existsSync(brouillon));
  assert.match(lancer(d, "vues").stdout, /Aucun brouillon à valider/);

  fs.writeFileSync(brouillon, "{}");
  r = lancer(d, "collecter");
  assert.match(r.stdout, /Un brouillon laissé par une visite interrompue .* a été effacé\./);
  assert.ok(!fs.existsSync(brouillon));
});

test("vues gardées : une ligne citée modifiée, un fichier supprimé, une US retirée la rendent « à revoir »", () => {
  const d = projet();
  lancer(d, "collecter");
  fs.writeFileSync(path.join(d, "aidd_docs", "overview.brouillon.json"), JSON.stringify(BON));
  lancer(d, "vues");
  const lire = () => JSON.parse(fs.readFileSync(path.join(dossierVisite(d).dossier, "donnees", "vues.json"), "utf8")).vues;
  assert.match(lancer(d, "collecter").stdout, /Faits relevés/);
  assert.ok(lire().every((v) => !v.aRevoir), "rien n'a changé");
  const test = path.join(d, "src", "core", "reservations", "__tests__", "reserver.test.ts");
  fs.writeFileSync(test, fs.readFileSync(test, "utf8").replace("Créneau plein", "Créneau complet"));
  assert.match(lancer(d, "collecter").stdout, /Vues rédigées à revoir \(le projet a changé depuis\) : 1 sur 6\./);
  assert.deepStrictEqual(lire().filter((v) => v.aRevoir).map((v) => v.id), ["cycle:reservation"]);
  fs.rmSync(path.join(d, "aidd_docs", "memory", "glossary.md"));
  lancer(d, "collecter");
  assert.ok(lire().find((v) => v.id === "cycle:reservation").aRevoir);
  const { c } = ctx(d);
  c.inventaire.delete("us:US-002");
  assert.ok(verifierGardees(lire(), c).find((v) => v.id === "visite:US-002").aRevoir, "US retirée");
});

test("résumé pour Claude : identifiants, étapes, vues attendues ; 3 fonctionnalités par lot, ou celle demandée", () => {
  const d = projet();
  const r = lancer(d, "collecter", "--pour-claude");
  assert.strictEqual(r.status, 0, r.stdout);
  assert.match(r.stdout, /^## US-004 – /m, "le parcours d'abord");
  assert.strictEqual((r.stdout.match(/^## US-/gm) || []).length, 3);
  assert.match(r.stdout, /scenario:US-002-2 \| .* \| aidd_docs\/tasks\/ateliers\/SPEC-US-002-reserver\.md:22/);
  assert.match(r.stdout, /# Lots suivants : il reste 1 fonctionnalité\(s\)/);
  const suite = lancer(d, "collecter", "--pour-claude", "--suite").stdout;
  assert.deepStrictEqual(suite.match(/^## US-\d+/gm), ["## US-003"], "le lot suivant, même sans vue gardée du premier");
  assert.doesNotMatch(suite, /- carte : une seule/);
  assert.match(suite, /c'est le dernier lot/);
  assert.match(r.stdout, /- carte : une seule, id « carte »/);
  const seule = lancer(d, "collecter", "--pour-claude", "US-002").stdout;
  assert.strictEqual((seule.match(/^## US-/gm) || []).length, 1);
  assert.match(seule, /^## US-002 – /m);
  assert.match(seule, /Alors aucune réservation n'est créée|Alors/);
  assert.match(seule, /c'est le dernier lot/);
});

test("résumé pour Claude : vingt fonctionnalités et un code fourni restent sous le plafond (48 000 caractères)", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-vingt-us-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  const lignes = [];
  for (let i = 5; i <= 24; i++) {
    const n = String(i).padStart(3, "0");
    lignes.push(`| US-${n} | Fonction ${i} | client | Must | M | — | [US-${n}](../aidd_docs/tasks/ateliers/US-${n}-f.md) |`);
    const criteres = Array.from({ length: 4 }, (_, k) => `- [ ] **Résultat ${k + 1}** : Étant donné un créneau ouvert n° ${k}, lorsque le client agit sur la fonction ${i}, alors l'application enregistre la demande et l'affiche.`).join("\n");
    fs.writeFileSync(path.join(d, "aidd_docs", "tasks", "ateliers", `US-${n}-f.md`), `# US-${n} – Fonction ${i}\n\n**En tant que** client, **je souhaite** utiliser la fonction ${i} **afin de** gagner du temps.\n\n## Critères d'acceptation\n\n${criteres}\n`);
  }
  const us = path.join(d, "docs", "user-stories.md");
  fs.writeFileSync(us, fs.readFileSync(us, "utf8").replace(/(\| US-004 .*\n)/, `$1${lignes.join("\n")}\n`));
  const elements = [];
  for (let i = 0; i < 60; i++) elements.push({ id: `action:a${i}`, type: "action", titre: `Action ${i}`, niveau: "repere", sources: [{ chemin: `src/features/d/actions/a${i}.action.ts`, ligne: 3 }], relations: [{ vers: `table:t${i % 15}`, nature: "ecrit" }] });
  for (let i = 0; i < 15; i++) elements.push({ id: `table:t${i}`, type: "table", titre: `t${i}`, niveau: "repere", sources: [{ chemin: "drizzle/meta/0000_snapshot.json" }], details: { colonnes: Array.from({ length: 8 }, (_, k) => ({ nom: `c${k}`, type: "texte", obligatoire: true })), liensTables: [] } });
  for (let i = 0; i < 30; i++) elements.push({ id: `ecran:/e${i}`, type: "ecran", titre: `Écran ${i}`, niveau: "repere", sources: [{ chemin: `app/e${i}/page.tsx` }], details: { adresse: `/e${i}` }, relations: [{ vers: `action:a${i}`, nature: "appelle" }] });
  const mod = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-module-")), "index.js");
  fs.writeFileSync(mod, `exports.collecter = () => (${JSON.stringify({ elements })});`);
  const inv = new Collecte(d, { pack: mod }).lancer().toJSON();
  assert.ok(inv.elements.filter((e) => e.type === "us").length >= 24);
  const texte = resume(inv, {});
  assert.ok(texte.length < PLAFOND, `${texte.length} caractères`);
  assert.strictEqual((texte.match(/^## US-/gm) || []).length, 3);
});

test("pulse-aidd overview : chaque écart dit en mots dans la sortie (projet divergent)", () => {
  const r = lancer(projet("divergent"), "collecter");
  assert.match(r.stdout, /Écarts entre les documents et le code : 2\.\n- « .+ » \(scenario:US-001-1\) : prévu pour un test automatique, aucun test ne le cite\n- un test cite un exemple que les documents ne décrivent pas \(US-009-1\)/);
});

test("vues : noms du métier des classes ; classe inconnue, nommée deux fois ou d'un autre type refusée", () => {
  const d = projet();
  const { c, inv } = ctx(d);
  const cas = { id: "cas:ReserverCreneau", type: "cas", titre: "Reserver creneau", niveau: "repere", sources: [{ chemin: "src/core/reservations/reserver.ts", ligne: 1 }] };
  c.inventaire.set(cas.id, cas);
  const nom = (element, libelle = "Réserver un créneau") => ({ element, libelle, sources: [cas.id] });
  const bon = valider({ vues: [{ type: "noms", id: "noms", noms: [nom(cas.id)] }] }, c);
  assert.deepStrictEqual(bon.refus, []);
  assert.strictEqual(bon.vues[0].noms[0].libelle, "Réserver un créneau");
  const inconnue = valider({ vues: [{ type: "noms", id: "noms", noms: [nom("cas:Inventee")] }] }, c);
  assert.match(inconnue.refus[0], /classe « cas:Inventee » inconnue/);
  const autreType = valider({ vues: [{ type: "noms", id: "noms", noms: [nom("us:US-002")] }] }, c);
  assert.match(autreType.refus[0], /classe « us:US-002 » inconnue/);
  const double = valider({ vues: [{ type: "noms", id: "noms", noms: [nom(cas.id), nom(cas.id, "Prendre une place")] }] }, c);
  assert.strictEqual(double.vues[0].noms.length, 1);
  assert.match(double.refus[0], /nommée deux fois/);
  // Le résumé propose les classes propres à l'application, pas le code fourni par Pulse.
  const fourni = { ...cas, id: "classe:Mailer", type: "classe", titre: "Mailer", details: { fourni: true } };
  const texte = resume({ ...inv, elements: [...inv.elements, cas, fourni] });
  assert.match(texte, /# Classes à nommer[^\n]*\ncas:ReserverCreneau \|/);
  assert.ok(!texte.includes("classe:Mailer"));
  assert.match(texte, /- noms des classes : une seule, id « noms »/);
  fs.rmSync(d, { recursive: true, force: true });
});

test("résumé pour Claude : trajets proposés, champs sensibles de l'application, puis des fonctionnalités retenues, puis du code fourni", () => {
  const d = projet();
  const { inv } = ctx(d);
  const champ = (cle, titre, extra = {}) => ({ id: `champ:s#${cle}`, type: "champ", titre, niveau: "repere", sources: [{ chemin: "src/s.ts", ligne: 1 }], details: { cle, ...(extra.details || {}) }, liens: extra.liens || [] });
  const fourni = champ("motDePasse", "Mot de passe", { details: { fourni: true } });
  const places = champ("places", "Places", { liens: ["us:US-002"] });
  const email = champ("email", "E-mail");
  const sans = resume({ ...inv, elements: [...inv.elements, fourni, places] }, { us: "US-002" });
  assert.match(sans, /- trajet de champ:s#places[^\n]*\n- trajet de champ:s#motDePasse/, "un champ de la fonctionnalité passe avant le code fourni");
  const avec = resume({ ...inv, elements: [...inv.elements, fourni, places, email] }, { us: "US-002" });
  assert.match(avec, /- trajet de champ:s#email[^\n]*\n- trajet de champ:s#places/, "un champ sensible de l'application d'abord");
  fs.rmSync(d, { recursive: true, force: true });
});

test("résumé pour Claude : chaque action a sa séquence, lot après lot, même sans fonctionnalité", () => {
  const actions = Array.from({ length: 15 }, (_, i) => ({ id: `action:a${i}`, type: "action", titre: `Action ${i}`, niveau: "repere", sources: [{ chemin: `src/a${i}.ts`, ligne: 1 }] }));
  const inv = { meta: {}, elements: actions };
  const tentees = new Set();
  const vues = [];
  for (let i = 0; i < 3; i++) {
    const r = lot(inv, { tentees });
    assert.ok(r.demandees.filter((x) => x.startsWith("sequence:")).length <= SEQUENCES_MAX);
    for (const id of r.demandees) tentees.add(id);
    vues.push(r.texte);
  }
  assert.strictEqual(new Set([...tentees].filter((x) => x.startsWith("sequence:"))).size, 15);
  assert.match(vues[0], /il reste 9 séquence\(s\)/);
  assert.match(vues[2], /c'est le dernier lot/);
});

test("vues : les noms des classes d'un lot s'ajoutent à ceux des lots précédents", () => {
  const d = projet();
  const { c } = ctx(d);
  const cas = (n) => ({ id: `cas:${n}`, type: "cas", titre: n, niveau: "repere", sources: [{ chemin: "src/core/reservations/reserver.ts", ligne: 1 }] });
  for (const n of ["A", "B"]) c.inventaire.set(`cas:${n}`, cas(n));
  const brouillon = (n) => ({ vues: [{ type: "noms", id: "noms", noms: [{ element: `cas:${n}`, libelle: `Nom ${n}`, sources: [`cas:${n}`] }] }] });
  const premier = valider(brouillon("A"), c);
  const second = valider(brouillon("B"), { ...c, existantes: new Map([["noms", premier.vues[0]]]) });
  assert.deepStrictEqual(second.vues[0].noms.map((x) => x.element), ["cas:A", "cas:B"]);
  fs.rmSync(d, { recursive: true, force: true });
});

test("phrases de fin : trois au plus, cycle de vie nommé, code dit, US sans détail avec sa commande, vue à regarder", () => {
  const { phrasesDeFin } = require("../scripts/overview/dire");
  const elements = [
    { id: "us:US-001", type: "us" }, { id: "us:US-003", type: "us" }, { id: "critere:US-001-1", type: "critere" },
    { id: "ecran:/a", type: "ecran" }, { id: "table:t", type: "table" }, { id: "scenario:US-001-1", type: "scenario", details: { ecart: "non-repere" } },
  ];
  const phrases = phrasesDeFin({ elements, vues: [{ type: "carte" }, { type: "cycle", titre: "Le cycle de vie d'une réservation" }] });
  assert.strictEqual(phrases.length, 3);
  assert.match(phrases[0], /ses 2 fonctionnalités, le cycle de vie d'une réservation et ce que contient le code \(ses écrans et les tables de sa base\)/);
  assert.match(phrases[1], /^Un exemple prévu pour être testé .*US-003 n'a pas encore ses vues détaillées \(\/pulse:overview US-003/);
  assert.match(phrases[2], /« Écarts »/);
  assert.match(phrasesDeFin({ elements, vues: [{ type: "cycle", titre: "Vie d'une réservation" }] })[0], /, le cycle de vie d'une réservation|et le cycle de vie d'une réservation/);
  assert.strictEqual(phrasesDeFin({ elements: [], vues: [] }).length, 2);
  const inconnu = { id: "test:US-009-1@a.test.ts", type: "test", details: { ecart: "non-decrit" } };
  assert.match(phrasesDeFin({ elements: [...elements, inconnu], vues: [] })[1], /^Un exemple prévu .* encore, un test parle d'un exemple absent des documents et US-003 /);
  assert.match(phrasesDeFin({ elements: [inconnu, inconnu], vues: [] })[1], /^2 tests parlent d'exemples absents des documents\.$/);
});
