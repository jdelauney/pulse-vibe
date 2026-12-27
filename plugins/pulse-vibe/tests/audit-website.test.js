// Tests de l'audit d'un site (scripts/audit-website/audit-website.js) sur des serveurs locaux.
// Chaque contrôle, un exemple qui le déclenche et un proche : tests/regles/audit-website.js et audit-website-securite.js.
// --rapide partout : le navigateur et la vitesse se jugent ici sur des relevés, sans rien ouvrir ni télécharger.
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
  const r = await lancer([url, "--rapide", "--delai", "0", "--json"]);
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
  const r = await lancer([url, "--rapide", "--delai", "0"]);
  s.close();
  const priorites = r.sortie.split("## Priorités")[1].split("\n## ")[0].match(/^\d+\. /gm);
  assert.ok(priorites.length <= 3, priorites.join());
  assert.match(r.sortie, /## Non vérifié[\s\S]*❓ T6/);
  assert.doesNotMatch(r.sortie, /✅ T6/);
});

test("lecture arrêtée au plafond : le rapport le dit", async () => {
  const { s, url } = await site(DEFAUTS);
  const r = await lancer([url, "--rapide", "--delai", "0", "--pages", "1"]);
  s.close();
  assert.match(r.sortie, /Lecture arrêtée à 1 page/);
});

test("--liens-externes : le site disparu est signalé, le refus reste non vérifié, la désinscription n'est jamais ouverte", async () => {
  const S = require("../scripts/audit-website/regles-site");
  const { constats, incertains } = S.reglesLiensExternes([{ url: "https://a.ch/", statut: 404, depuis: "x" }, { url: "https://b.ch/", statut: 429, depuis: "x" }, { url: "https://c.ch/", statut: 200, depuis: "x" }]);
  assert.deepStrictEqual(constats.map((c) => c.code), ["T6"]);
  assert.deepStrictEqual(incertains, ["https://b.ch/"]);
  const { s, url } = await site((ch) => (ch === "/" ? '<a href="https://site-inexistant.invalid/">Ami</a><a href="https://autre-site.invalid/unsubscribe?u=1">Se désabonner</a>' : null));
  const r = await lancer([url, "--rapide", "--delai", "0", "--liens-externes", "--json"]);
  s.close();
  assert.doesNotMatch(JSON.stringify(JSON.parse(r.sortie).constats) + JSON.stringify(JSON.parse(r.sortie).nonVerifies), /unsubscribe/);
});

test("--dossier : un .json et un .md, sans remplacer le rapport du jour", async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-audit-"));
  const { s, url } = await site(DEFAUTS);
  await lancer([url, "--rapide", "--delai", "0", "--dossier", dossier]);
  await lancer([url, "--rapide", "--delai", "0", "--dossier", dossier]);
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
  const sans = await lancer([url, "--rapide", "--delai", "0", "--json"], projet);
  const avec = await lancer([url, "--rapide", "--delai", "0", "--json", "--fiche", "docs/seo.md"], projet);
  s.close();
  const prive = (r) => JSON.parse(r.sortie).constats.some((c) => /déclaré privé/.test(c.message));
  assert.strictEqual(prive(sans), false);
  assert.strictEqual(prive(avec), true, avec.sortie.slice(0, 400));
});

test("site injoignable ou en erreur : code 3 et aucun rapport ; mauvais usage : code 2", async () => {
  const { s, url } = await site(() => null);
  const erreur = await lancer([url, "--rapide", "--delai", "0"]);
  s.close();
  assert.strictEqual(erreur.code, 3);
  assert.strictEqual(erreur.sortie, "");
  assert.match(erreur.erreurs, /Aucun audit n'a été fait/);
  assert.strictEqual((await lancer([])).code, 2);
  assert.strictEqual((await lancer(["https://a.ch", "--inconnue"])).code, 2);
});

// ---------------------------------------------------------------- Politesse et sites des autres

/** Un serveur dont repondre(req) donne { statut, entetes, corps }. */
async function serveur(repondre, vues = []) {
  const s = http.createServer((req, res) => {
    vues.push({ chemin: req.url, agent: req.headers["user-agent"] });
    const { statut = 200, entetes = {}, corps = "" } = repondre(req) || { statut: 404 };
    res.writeHead(statut, { "content-type": "text/html; charset=utf-8", ...entetes });
    res.end(corps);
  });
  const port = await ecouter(s);
  return { s, url: `http://127.0.0.1:${port}/`, vues };
}
const page = (corps) => `<!DOCTYPE html><html lang="fr"><head><title>Menuiserie</title></head><body><h1>Menuiserie</h1>${corps}</body></html>`;

test("site d'un autre : aucune adresse interne, aucun autre nom, robots.txt suivi ; son propre site : tout est vérifié", async () => {
  const repondre = (req) => {
    if (req.url === "/robots.txt") return { entetes: { "content-type": "text/plain" }, corps: "User-agent: *\nDisallow: /prive\n" };
    if (req.url === "/") return { corps: page('<a href="/prive">Privé</a>') };
    if (req.url === "/prive") return { corps: page("<p>Page fermée aux robots</p>") };
    if (req.url === "/.env") return { entetes: { "content-type": "text/plain" }, corps: "BASE_URL=valeur-inventee\n" };
    return { statut: 404 };
  };
  const autre = await serveur(repondre);
  const r = await lancer([autre.url, "--rapide", "--delai", "0", "--json"]);
  autre.s.close();
  const internes = (vues) => vues.filter((v) => /^\/(\.env|\.git|backup|dump|database)/.test(v.chemin));
  assert.deepStrictEqual(internes(autre.vues), []);
  assert.ok(!autre.vues.some((v) => v.chemin === "/prive"), "page fermée par robots.txt laissée de côté");
  assert.ok(autre.vues.every((v) => /Pulse-Audit/.test(v.agent)), "jamais sous un autre nom");
  assert.ok(JSON.parse(r.sortie).nonVerifies.some((n) => n.code === "S7"));

  const mien = await serveur(repondre);
  const m = await lancer([mien.url, "--mon-site", "--rapide", "--delai", "0", "--json"]);
  mien.s.close();
  assert.ok(internes(mien.vues).length >= 8);
  assert.ok(mien.vues.some((v) => v.chemin === "/prive"));
  const s7 = JSON.parse(m.sortie).constats.find((c) => c.code === "S7");
  assert.strictEqual(s7.gravite, "critique");
  assert.strictEqual(m.code, 1);
  assert.doesNotMatch(m.sortie, /valeur-inventee/, "le contenu du fichier n'entre pas dans le rapport");
});

test("site qui demande de ralentir : l'audit s'arrête et ce qui manque est non vérifié", async () => {
  let n = 0;
  const x = await serveur((req) => (req.url === "/" && n++ === 0 ? { corps: page('<a href="/a">A</a><a href="/b">B</a>') } : { statut: 429, entetes: { "retry-after": "3600" } }));
  const r = await lancer([x.url, "--rapide", "--delai", "0", "--json"]);
  x.s.close();
  const json = JSON.parse(r.sortie);
  assert.ok(json.nonVerifies.some((y) => /ralentir/.test(y.raison)), JSON.stringify(json.nonVerifies));
  assert.ok(!json.constats.some((c) => c.code === "L16"), "une page non lue n'est pas un lien cassé");
  assert.ok(x.vues.length < 6, `${x.vues.length} requêtes`);
});

test("un site public qui renvoie vers une adresse privée n'est pas suivi", async () => {
  const { creerClient } = require("../skills/seo/scripts/seo");
  const x = await serveur(() => ({ corps: page("") }));
  const rep = await creerClient(0, "essai", { publicSeulement: true }).lire(x.url);
  x.s.close();
  assert.match(rep.erreur, /réseau privé/);
  assert.strictEqual(x.vues.length, 0);
});

// ---------------------------------------------------------------- Navigateur, vitesse, comparaison

const N = require("../scripts/audit-website/navigateur-audit");

test("choisirPages : l'accueil, une page avec formulaire, puis une page par modèle", () => {
  const p = (chemin, champs = 0) => ({ url: `https://a.ch${chemin}`, html: { formulaires: champs ? [{ champs: Array(champs).fill({}) }] : [] } });
  const choisies = N.choisirPages([p("/"), p("/blog/a"), p("/blog/b"), p("/tarifs"), p("/contact", 3)], 4);
  assert.deepStrictEqual(choisies, ["https://a.ch/", "https://a.ch/contact", "https://a.ch/blog/a", "https://a.ch/tarifs"]);
});

/** Une archive tar.gz de quelques fichiers, comme en rend npm. */
function archive(fichiers) {
  const blocs = Object.entries(fichiers).flatMap(([nom, texte]) => {
    const tete = Buffer.alloc(512);
    tete.write(nom, 0);
    tete.write(Buffer.byteLength(texte).toString(8).padStart(11, "0"), 124);
    const corps = Buffer.alloc(Math.ceil(Buffer.byteLength(texte) / 512) * 512);
    corps.write(texte);
    return [tete, corps];
  });
  return require("zlib").gzipSync(Buffer.concat([...blocs, Buffer.alloc(1024)]));
}

test("axe-core : téléchargé une fois, refusé si son empreinte diffère, repris si le fichier gardé est abîmé", async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-axe-"));
  const bonne = archive({ "package/axe.min.js": "axe", "package/locales/fr.json": "{}" });
  const integrite = `sha512-${require("crypto").createHash("sha512").update(bonne).digest("base64")}`;
  let n = 0;
  const telecharger = async () => (n++, bonne);
  await assert.rejects(N.chargerAxe({ dossier, integrite, telecharger: async () => Buffer.from("autre") }), /empreinte/);
  assert.deepStrictEqual(fs.readdirSync(dossier), [], "un fichier refusé n'est pas gardé");
  assert.deepStrictEqual(await N.chargerAxe({ dossier, integrite, telecharger }), { code: "axe", locale: "{}" });
  await N.chargerAxe({ dossier, integrite, telecharger });
  assert.strictEqual(n, 1);
  fs.writeFileSync(path.join(dossier, fs.readdirSync(dossier)[0]), "abîmé");
  await N.chargerAxe({ dossier, integrite, telecharger });
  assert.strictEqual(n, 2);
});

test("sans navigateur : l'écran et l'accessibilité sont non vérifiés, jamais réussis", async () => {
  const r = await N.regarderPages(["https://a.ch/"], { chrome: null });
  assert.deepStrictEqual(r.nonVerifies.map((x) => x.code), Object.keys(N.CONTROLES));
  assert.deepStrictEqual(r.constats, []);
});

test("écran : relevés traduits en constats ; un message de console seul n'en est pas un", () => {
  assert.deepStrictEqual(N.constatsEcran(["La page déborde de 40 px", "Texte trop petit"], "https://a.ch/").map((c) => c.code), ["E1"]);
  const e = (texte) => N.constatsErreurs([{ texte }], "https://a.ch/").map((c) => c.code);
  assert.deepStrictEqual(e("Erreur JavaScript : x is not defined"), ["E4"]);
  assert.deepStrictEqual(e("Ressource en échec (404) : https://a.ch/logo.png"), ["E4"]);
  assert.deepStrictEqual(e("Ressource en échec (404) : https://pub.example/x.js"), []);
  assert.deepStrictEqual(e("Console : avertissement"), []);
  const axe = N.constatsAxe({ violations: [{ id: "color-contrast", impact: "serious", help: "Contraste", helpUrl: "https://x", cibles: ["p"], extrait: "<p>" }] }, "https://a.ch/");
  assert.deepStrictEqual(axe.map((c) => [c.code, c.gravite]), [["X1", "haute"]]);
});

test("vitesse : bonne, à améliorer, mauvaise", () => {
  const { constatsVitesse } = require("../scripts/audit-website/vitesse");
  const juger = (mediane) => constatsVitesse({ pages: [{ url: "https://a.ch/", mediane, instable: [], diagnostics: [] }] }).map((c) => [c.code, c.gravite]);
  assert.deepStrictEqual(juger({ lcp: 1200, cls: 0.02, tbt: 90 }), []);
  assert.deepStrictEqual(juger({ lcp: 3500, cls: 0.02, tbt: 90 }), [["V1", "moyenne"]]);
  assert.deepStrictEqual(juger({ lcp: 9000, cls: 0.6, tbt: 90 }), [["V1", "haute"], ["V2", "haute"]]);
});

test("perf : la commande qui lance Lighthouse se prépare sans clé Google ni réglage d'essai", () => {
  const avant = process.env.PULSE_PERF_LIGHTHOUSE;
  delete process.env.PULSE_PERF_LIGHTHOUSE;
  try {
    const { cmd, args } = require("../skills/perf/scripts/perf").commandeNpx(["--yes", "lighthouse"]);
    assert.ok(cmd && args.includes("lighthouse"));
  } finally {
    if (avant !== undefined) process.env.PULSE_PERF_LIGHTHOUSE = avant;
  }
});

test("comparer : corrigés, nouveaux, restants ; une page ou un contrôle absents d'un côté ne prouvent rien", () => {
  const { comparer, FORMAT } = require("../scripts/audit-website/audit-website");
  const u = (c) => `https://a.ch${c}`;
  const rapport = (constats, plus = {}) => ({ format: FORMAT, origine: "https://a.ch", date: "2026-12-01", pages: [{ url: u("/") }, { url: u("/a") }], ouvertes: [], clavier: [], vitesse: [], controles: ["T1", "T2", "L16", "S1"], nonVerifies: [], constats, ...plus });
  const g = (code, message, ...urls) => ({ code, message, urls });
  const c = comparer(
    rapport([g("T1", "3 textes bruts", u("/a")), g("L16", "Lien cassé", u("/")), g("T2", "Remplissage", u("/a"))]),
    rapport([g("T1", "1 textes bruts", u("/a")), g("S1", "Secret", u("/"))], { nonVerifies: [{ code: "T2", raison: "x" }] }),
  );
  assert.deepStrictEqual([c.corriges, c.nouveaux, c.restants, c.nonComparables], [["L16 Lien cassé"], ["S1 Secret"], ["T1 1 textes bruts"], ["T2 Remplissage"]]);
  const moins = comparer(rapport([g("T1", "x", u("/a"))]), rapport([], { pages: [{ url: u("/") }] }));
  assert.deepStrictEqual([moins.corriges, moins.nonComparables], [[], ["T1 x"]]);
  assert.throws(() => comparer(rapport([]), rapport([], { origine: "https://b.ch" })), /ce rapport est celui de/);
});
