// Tests de l'écran d'une application regardé en entier (skills/ui/scripts/ecran-complet.js, `ecran mesurer --complet`).
// Les parcours demandent un navigateur (Chrome, Edge ou Chromium) ; sans lui, ils sont ignorés.
// Lancer : node --test plugins/pulse-vibe/tests/ecran-complet.test.js
"use strict";
require("../../../outils/dossier-jetable");

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const ECRAN = path.join(__dirname, "..", "skills", "ui", "scripts", "ecran.js");
const { lireOptions, nomEcran, juger, attendreConnexion, charger } = require(path.join(__dirname, "..", "skills", "ui", "scripts", "ecran-complet.js"));
const { trouverNavigateur, ouvrir } = require(path.join(__dirname, "..", "scripts", "navigateur.js"));

const sansNavigateur = !trouverNavigateur() && "aucun navigateur sur ce poste";
const options = (...a) => lireOptions(["mesurer", ...a, "--complet"]);

test("options : plusieurs adresses, registre, connexion en local seulement", () => {
  const o = options("http://localhost:3000/a,http://localhost:3000/b?x=1,2", "--registre", "vitrine", "--connexion");
  assert.deepStrictEqual([o.urls.map((u) => u.href), o.registre, o.connexion], [["http://localhost:3000/a", "http://localhost:3000/b?x=1,2"], "vitrine", true]);
  assert.match(options("https://exemple.fr/compte", "--connexion").usage, /application en local/);
  assert.match(options("http://localhost/1,http://localhost/2,http://localhost/3,http://localhost/4").usage, /3 écrans au plus/);
  assert.match(options("http://localhost/", "--registre", "beau").usage, /option inconnue ou incomplète/);
  assert.strictEqual(options("file:///c/a.html").usage, "");
});

test("noms des captures : accueil, chemin sans accent, numéro quand il sert déjà", () => {
  const pris = new Set();
  assert.deepStrictEqual(["/", "/Réservé/été", "/?page=2"].map((p) => nomEcran(new URL(p, "http://localhost"), pris)), ["accueil", "reserve-ete", "accueil-2"]);
});

test("arrivée : connexion reconnue ; page de connexion demandée, simple renvoi et page introuvable distingués", () => {
  const de = (demande, arrivee, statut = 200, passe = false) => juger(new URL(demande, "http://localhost:3000"), { adresse: new URL(arrivee, "http://localhost:3000").href, statut, passe });
  assert.ok(de("/compte", "/connexion?retour=/compte").connexion);
  assert.ok(de("/compte", "/entrer", 200, true).connexion, "renvoyée vers une page avec un mot de passe");
  assert.ok(de("/compte", "/compte", 401).connexion);
  assert.ok(de("/connexion", "/connexion", 200, true).ok, "la page de connexion elle-même se regarde");
  assert.ok(de("/", "/", 200, false).ok);
  assert.match(de("/", "/fr").note, /mène à \/fr/);
  assert.match(de("/perdu", "/perdu", 404).erreur, /404/);
  assert.match(de("/", "https://exemple.fr/").erreur, /autre site/);
});

const HAUTE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>
body{margin:0;font:16px/1.5 system-ui}h1{font-size:40px}section{height:800px;max-width:600px}button{min-height:44px;min-width:44px}:focus-visible{outline:3px solid blue}button:hover{background:gold}.nu:focus-visible{outline:none}</style></head>
<body><h1>Réservations</h1><a href="/connexion" style="display:inline-block;min-height:44px;min-width:44px">Se connecter</a><button data-etat="a" onclick="fetch('/clic',{method:'POST'})">Normal</button><button class="nu" data-etat="b" onclick="fetch('/clic',{method:'POST'})">Supprimer</button>
<section>1</section><section>2</section><section>3</section><section>4</section></body></html>`;
const CONNEXION = `<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body><form><label>Mot de passe <input type="password"></label></form>
<script>if(!location.search)setTimeout(()=>{document.cookie="session=1;path=/";location.href="/etape-2"},3000)</script></body></html>`;
const ETAPE = `<!doctype html><html lang="fr"><body><h1>Code reçu</h1><script>setTimeout(()=>{document.cookie="code=1;path=/";location.href="/tableau"},2500)</script></body></html>`;

let serveur;
let racine;
const recues = [];
before(async () => {
  if (sansNavigateur) return;
  serveur = http.createServer((q, r) => {
    const chemin = q.url.split("?")[0];
    recues.push(`${q.method} ${chemin}`);
    if (chemin === "/compte" && !/code=1/.test(q.headers.cookie || "")) return r.writeHead(307, { location: "/connexion" }), r.end();
    const pages = { "/": HAUTE, "/connexion": CONNEXION, "/etape-2": ETAPE, "/tableau": HAUTE, "/ancien": '<!doctype html><html lang="fr"><body><script>location.replace("/")</script></body></html>', "/compte": HAUTE };
    r.writeHead(pages[chemin] ? 200 : 404, { "content-type": "text/html; charset=utf-8" });
    r.end(pages[chemin] || "<h1>Introuvable</h1>");
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  racine = `http://127.0.0.1:${serveur.address().port}`;
});
after(() => serveur && serveur.close());

const lancer = (cwd, ...args) =>
  new Promise((ok) => {
    const p = spawn(process.execPath, [ECRAN, "mesurer", ...args], { cwd });
    let sortie = "";
    p.stdout.on("data", (x) => (sortie += x));
    p.stderr.on("data", (x) => (sortie += x));
    p.on("close", (code) => ok({ code, sortie }));
  });
const projet = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-complet-"));
  spawnSync("git", ["init", "-q"], { cwd: d });
  return d;
};

test("--complet : page photographiée jusqu'en bas, gestes et rendu contrôlés, aucun clic, captures hors de Git", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const d = projet();
  recues.length = 0;
  const { code, sortie } = await lancer(d, racine + "/", "--complet");
  if (code === 3 && /n'a pas pu s'ouvrir/.test(sortie)) return;
  assert.strictEqual(code, 1, sortie);
  assert.match(sortie, /🔴 \(1280 px\)\s+Focus sans changement visible au clavier : 1 \(button\.nu « Supprimer »\)/);
  const [jour] = fs.readdirSync(path.join(d, "docs/design/audits/captures"));
  const captures = fs.readdirSync(path.join(d, "docs/design/audits/captures", jour)).filter((f) => f.endsWith(".png"));
  for (const f of ["accueil-1280-1.png", "accueil-1280-5.png", "accueil-390-4.png", "accueil-1920-1.png", "accueil-1280-focus.png"]) assert.ok(captures.includes(f), `${f} : ${captures.join(", ")}`);
  assert.strictEqual(spawnSync("git", ["status", "--porcelain"], { cwd: d, encoding: "utf8" }).stdout, "");
  assert.deepStrictEqual(recues.filter((q) => q.startsWith("POST")), [], "ni les boutons ni leur attribut data-etat ne sont cliqués");
});

test("--complet : connexion demandée, code 4 sans capture ; page introuvable, code 3", { skip: sansNavigateur, timeout: 60000 }, async () => {
  const d = projet();
  const compte = await lancer(d, racine + "/compte", "--complet");
  if (/n'a pas pu s'ouvrir/.test(compte.sortie)) return;
  assert.strictEqual(compte.code, 4, compte.sortie);
  assert.match(compte.sortie, /\/compte : connexion demandée \(\/connexion\), aucune capture/);
  const ancien = await lancer(d, racine + "/ancien", "--complet", "--dossier", path.join(d, "ancien"));
  assert.match(ancien.sortie, /\/ancien mène à \/, page photographiée/, "renvoi fait par la page elle-même");
  const perdu = await lancer(d, racine + "/perdu", "--complet");
  assert.strictEqual(perdu.code, 3, perdu.sortie);
  assert.match(perdu.sortie, /la page répond 404/);
  assert.deepStrictEqual(fs.readdirSync(path.join(d, "docs/design/audits/captures")), [], "aucun dossier vide laissé");
});

test("connexion attendue : la double authentification n'est pas interrompue ; délai dépassé, false", { skip: sansNavigateur, timeout: 60000 }, async (t) => {
  const page = await ouvrir(trouverNavigateur().chemin).catch(() => null);
  if (!page) return t.skip("navigateur impossible à lancer ici");
  try {
    const url = new URL("/compte", racine);
    assert.ok(juger(url, await charger(page, url, 1280)).connexion);
    recues.length = 0;
    assert.strictEqual(await attendreConnexion(page, url, { delai: 15000, pas: 200 }), true);
    assert.ok(recues.includes("GET /etape-2"), "l'étape du code est allée à son terme");
    assert.ok(juger(url, await charger(page, url, 1280)).ok);
    await page.envoyer("Network.clearBrowserCookies");
    await page.envoyer("Page.navigate", { url: racine + "/connexion?attendre" });
    assert.strictEqual(await attendreConnexion(page, url, { delai: 1500, pas: 200 }), false);
  } finally {
    assert.strictEqual(await page.fermer(), true, "profil temporaire effacé");
  }
});
