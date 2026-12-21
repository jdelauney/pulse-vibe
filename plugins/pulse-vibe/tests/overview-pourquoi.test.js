// Tests des décisions et des pièges de la visite (scripts/overview/memoire.js, collecter.js) et de meta.impact (index.js).
// Lancer : node --test plugins/pulse-vibe/tests/overview-pourquoi.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { Collecte } = require(path.join(RACINE, "scripts", "overview", "collecter.js"));
const { lireMemoire } = require(path.join(RACINE, "scripts", "overview", "memoire.js"));
const { valider } = require(path.join(RACINE, "scripts", "overview", "format.js"));
const { dossierVisite } = require(path.join(RACINE, "scripts", "overview", "construire.js"));

const ACTION = "src/actions/reserver.ts";
const MODULE = `exports.collecter = () => ({
  elements: [
    { id: "action:reserver", type: "action", titre: "Réserver", sources: [{ chemin: "${ACTION}", ligne: 1 }] },
    { id: "champ:reserver#email", type: "champ", titre: "E-mail", sources: [{ chemin: "${ACTION}", ligne: 2 }] },
    { id: "ecran:/reserver", type: "ecran", titre: "Réserver un créneau", sources: [{ chemin: "app/reserver/page.tsx" }], details: { adresse: "/reserver" } },
  ],
  fichiers: { "app/reserver/page.tsx": ["${ACTION}"] },
  dependances: { imports: { "app/reserver/page.tsx": [{ vers: "${ACTION}", ligne: 1 }] } },
});`;
const TECHNIQUE = `# Mémoire technique

## Pièges et leçons

- Un double clic crée deux réservations : le bouton se bloque pendant l'envoi. (fichiers : ${ACTION} ; 2026-01-10)

## Décisions techniques

<!-- - 2026-01-01 · Exemple du modèle. Pourquoi : rien. -->
- 2026-01-05 · Les dates sont gardées en heure universelle. Pourquoi : les clients voyagent. (Camille)
- 2026-01-06 · Pas de paiement en ligne, voir internal/decisions/0001-pas-de-paiement.md. (US-002)
- 2026-01-07 · {{décision}}. Pourquoi : {{raison}}.
- 2026-01-08 · La clé est sk_live_${"a1B2c3D4e5F6g7H8i9J0k1L2"}. Pourquoi : essai.
`;
const FICHIER = `# 0001 – Pas de paiement en ligne

> 2026-01-06 · Statut : acceptée

La facture part par e-mail, car les ateliers se paient sur place (\`${ACTION}\`).

## Options écartées
- Stripe : des frais pour des petites sommes
`;

const git = (d, date, ...args) => spawnSync("git", ["-c", "user.email=a@b.c", "-c", "user.name=essai", ...args], { cwd: d, encoding: "utf8", env: { ...process.env, GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date } });
function projet() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-pourquoi-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  const ecrire = (f, t) => (fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }), fs.writeFileSync(path.join(d, f), t));
  ecrire(ACTION, "// action\n");
  ecrire("app/reserver/page.tsx", "// page\n");
  ecrire("aidd_docs/memory/technical.md", TECHNIQUE);
  ecrire("aidd_docs/memory/internal/decisions/0001-pas-de-paiement.md", FICHIER);
  git(d, "2026-01-02T12:00:00", "init", "-q");
  git(d, "2026-01-02T12:00:00", "add", "-A");
  assert.strictEqual(git(d, "2026-01-02T12:00:00", "commit", "-q", "-m", "départ").status, 0);
  const pack = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-pourquoi-module-")), "index.js");
  fs.writeFileSync(pack, MODULE);
  return { d, pack };
}
const collecter = ({ d, pack }) => {
  const inv = new Collecte(d, { pack }).lancer().toJSON();
  assert.deepStrictEqual(valider(inv), []);
  return new Map(inv.elements.map((e) => [e.id, e]));
};

test("mémoire : décision en une ligne, fichier de décision et sa ligne réunis ; modèle, commentaire et clé laissés de côté", () => {
  const e = collecter(projet());
  const faits = [...e.values()].filter((x) => ["decision", "piege"].includes(x.type));
  assert.deepStrictEqual(faits.map((x) => x.titre).sort(), ["Les dates sont gardées en heure universelle", "Pas de paiement en ligne", "Un double clic crée deux réservations : le bouton se bloque pendant l'envoi"]);
  const dates = faits.find((x) => /dates/.test(x.titre));
  assert.deepStrictEqual(dates.details, { date: "2026-01-05", pourquoi: "les clients voyagent.", origine: "Camille" });
  const paiement = e.get("decision:0001-pas-de-paiement");
  assert.strictEqual(paiement.sources.length, 2, "le fichier et la ligne qui y renvoie");
  assert.deepStrictEqual(paiement.details.ecartees, ["Stripe : des frais pour des petites sommes"]);
  assert.strictEqual(paiement.details.statut, "acceptée");
  assert.doesNotMatch(JSON.stringify([...e.values()]), /sk_live_/);
});

test("mémoire : reliée à ce que porte le fichier cité et à l'US citée ; sans ancrage, à rien", () => {
  const e = collecter(projet());
  assert.deepStrictEqual(e.get("decision:0001-pas-de-paiement").liens.sort(), ["action:reserver", "us:US-002"]);
  const piege = [...e.values()].find((x) => x.type === "piege");
  assert.deepStrictEqual(piege.liens, ["action:reserver"], "ni le champ du même fichier, ni l'écran qui l'utilise");
  assert.deepStrictEqual([...e.values()].find((x) => /dates/.test(x.titre)).liens, []);
});

test("mémoire : fichier ancré changé après la date → à confirmer, avec la raison ; inchangé → décrit", () => {
  const p = projet();
  const piege = () => [...collecter(p).values()].find((x) => x.type === "piege");
  assert.strictEqual(piege().niveau, "decrit");
  fs.appendFileSync(path.join(p.d, ACTION), "// changé\n");
  git(p.d, "2026-02-01T12:00:00", "commit", "-qam", "change l'action");
  assert.strictEqual(piege().niveau, "a-confirmer");
  assert.match(piege().raison, /src\/actions\/reserver\.ts modifié le 2026-02-01/);
});

test("mémoire : projet sans mémoire, rien", () => {
  assert.deepStrictEqual(lireMemoire({ lire: () => null, fichiers: [] }), []);
});

test("visite : l'impact part du travail en cours, sinon du dernier enregistrement qui touche le code", () => {
  const p = projet();
  const { principal } = require(path.join(RACINE, "scripts", "overview", "index.js"));
  const impact = () => {
    const ecrire = console.log;
    console.log = () => {};
    try {
      principal(["collecter", "--pack", p.pack], p.d);
    } finally {
      console.log = ecrire;
    }
    return JSON.parse(fs.readFileSync(path.join(dossierVisite(p.d).dossier, "donnees", "inventaire.json"), "utf8")).meta.impact;
  };
  assert.strictEqual(impact().origine, "enregistrement");
  fs.appendFileSync(path.join(p.d, ACTION), "// changé\n");
  const i = impact();
  assert.strictEqual(i.origine, "travail");
  assert.deepStrictEqual([i.fichiers, i.changes, i.reessayer, i.tests, i.bilan], [[ACTION], ["action:reserver"], ["ecran:/reserver"], [], "calculé"]);
});
