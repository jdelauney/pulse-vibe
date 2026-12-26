// Tests de l'audit d'un site (scripts/audit-website/audit-website.js) sur des serveurs locaux.
// Chaque contrôle, un exemple qui le déclenche et un proche : tests/regles/audit-website.js.
// Lancer : node --test plugins/pulse-vibe/tests/audit-website.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const http = require("http");
const path = require("path");
const { spawn } = require("child_process");
const { ecouter } = require("../scripts/port-libre");

const OUTIL = path.join(__dirname, "..", "scripts", "audit-website", "audit-website.js");

function lancer(args, cwd) {
  return new Promise((resoudre) => {
    const p = spawn("node", [OUTIL, ...args], { cwd });
    let sortie = "";
    let erreurs = "";
    p.stdout.on("data", (d) => (sortie += d));
    p.stderr.on("data", (d) => (erreurs += d));
    p.on("close", (code) => resoudre({ code, sortie, erreurs }));
  });
}

/** Un site de deux pages ; corps(chemin) donne le contenu, vues reçoit chaque requête. */
async function site(corps, vues = []) {
  const s = http.createServer((req, res) => {
    vues.push({ methode: req.method, chemin: req.url, agent: req.headers["user-agent"] });
    const contenu = corps(req.url);
    res.writeHead(contenu === null ? 404 : 200, { "content-type": "text/html; charset=utf-8" });
    res.end(contenu === null ? "<h1>Introuvable</h1>" : `<!DOCTYPE html><html lang="fr"><head><title>Menuiserie ${req.url}</title></head><body><h1>Menuiserie</h1>${contenu}</body></html>`);
  });
  const port = await ecouter(s);
  return { s, url: `http://127.0.0.1:${port}/` };
}

const DEFAUTS = (chemin) => ({ "/": '<a href="/veille">Notre veille</a><a href="/perdue">Une page perdue</a>', "/veille": "<p>```json { \"resume\": 1 }</p><p>Voir **ici**</p>" })[chemin] ?? null;

test("un seul rapport : constats du référencement et du contenu, regroupés, avec preuve et commande", async () => {
  const vues = [];
  const { s, url } = await site(DEFAUTS, vues);
  const r = await lancer([url, "--delai", "0", "--json"]);
  s.close();
  const json = JSON.parse(r.sortie);
  assert.strictEqual(r.code, json.bilan.critique ? 1 : 0, r.erreurs);
  const codes = json.constats.map((c) => c.code);
  assert.ok(codes.includes("L16") && codes.includes("T1"), codes.join(", "));
  const t1 = json.constats.find((c) => c.code === "T1" && c.gravite === "haute");
  assert.match(t1.preuve, /```json/);
  assert.strictEqual(t1.commande, "/pulse:fix");
  assert.deepStrictEqual(t1.urls, [`${url}veille`]);
  assert.ok(vues.every((v) => ["GET", "HEAD"].includes(v.methode)), "lecture seule");
  assert.ok(vues.some((v) => /Pulse-Audit/.test(v.agent)), "l'audit se présente");
  const veille = vues.filter((v) => v.chemin === "/veille" && /Pulse-Audit/.test(v.agent));
  assert.strictEqual(veille.length, 1, "chaque page est lue une fois par l'audit");
});

test("le rapport : trois priorités au plus, et ce qui n'a pas été vérifié n'est jamais ✅", async () => {
  const { s, url } = await site(DEFAUTS);
  const r = await lancer([url, "--delai", "0"]);
  s.close();
  const priorites = r.sortie.split("## Priorités")[1].split("\n## ")[0].match(/^\d+\. /gm);
  assert.ok(priorites.length <= 3, priorites.join());
  assert.match(r.sortie, /## Non vérifié[\s\S]*❓ T6/);
  assert.doesNotMatch(r.sortie, /✅ T6/);
});

test("lecture arrêtée au plafond : le rapport le dit", async () => {
  const { s, url } = await site(DEFAUTS);
  const r = await lancer([url, "--delai", "0", "--pages", "1"]);
  s.close();
  assert.match(r.sortie, /lecture arrêtée à 1 pages/);
});

test("--liens-externes : le site disparu est signalé, le refus reste non vérifié, la désinscription n'est jamais ouverte", async () => {
  const S = require("../scripts/audit-website/regles-site");
  const { constats, incertains } = S.reglesLiensExternes([{ url: "https://a.ch/", statut: 404, depuis: "x" }, { url: "https://b.ch/", statut: 429, depuis: "x" }, { url: "https://c.ch/", statut: 200, depuis: "x" }]);
  assert.deepStrictEqual(constats.map((c) => c.code), ["T6"]);
  assert.deepStrictEqual(incertains, ["https://b.ch/"]);
  const { s, url } = await site((ch) => (ch === "/" ? '<a href="https://site-inexistant.invalid/">Ami</a><a href="https://autre-site.invalid/unsubscribe?u=1">Se désabonner</a>' : null));
  const r = await lancer([url, "--delai", "0", "--liens-externes", "--json"]);
  s.close();
  assert.doesNotMatch(JSON.stringify(JSON.parse(r.sortie).constats) + JSON.stringify(JSON.parse(r.sortie).nonVerifies), /unsubscribe/);
});

test("--dossier : un .json et un .md, sans remplacer le rapport du jour", async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-audit-"));
  const { s, url } = await site(DEFAUTS);
  await lancer([url, "--delai", "0", "--dossier", dossier]);
  await lancer([url, "--delai", "0", "--dossier", dossier]);
  s.close();
  const fichiers = fs.readdirSync(dossier).sort();
  assert.strictEqual(fichiers.length, 4, fichiers.join(", "));
  assert.ok(fichiers.some((f) => f.endsWith("-2.md")));
});

test("les réglages du dossier courant ne jugent pas le site d'un autre ; --fiche les reprend", async () => {
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-audit-"));
  fs.mkdirSync(path.join(projet, "docs"));
  fs.writeFileSync(path.join(projet, "docs", "seo.md"), "<!-- pulse-seo\nsite: privé\n-->\n");
  const { s, url } = await site(DEFAUTS);
  const sans = await lancer([url, "--delai", "0", "--json"], projet);
  const avec = await lancer([url, "--delai", "0", "--json", "--fiche", "docs/seo.md"], projet);
  s.close();
  const prive = (r) => JSON.parse(r.sortie).constats.some((c) => /déclaré privé/.test(c.message));
  assert.strictEqual(prive(sans), false);
  assert.strictEqual(prive(avec), true, avec.sortie.slice(0, 400));
});

test("site injoignable ou en erreur : code 3 et aucun rapport ; mauvais usage : code 2", async () => {
  const { s, url } = await site(() => null);
  const erreur = await lancer([url, "--delai", "0"]);
  s.close();
  assert.strictEqual(erreur.code, 3);
  assert.strictEqual(erreur.sortie, "");
  assert.match(erreur.erreurs, /Aucun audit n'a été fait/);
  assert.strictEqual((await lancer([])).code, 2);
  assert.strictEqual((await lancer(["https://a.ch", "--inconnue"])).code, 2);
});
