// Tests des captures des maquettes (skills/ui/scripts/capturer.js) et du navigateur partagé (scripts/navigateur.js).
// Le parcours complet se lance seulement si un navigateur (Chrome, Edge ou Chromium) est présent sur le poste.
// Lancer : node --test plugins/pulse-vibe/tests/capturer.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const MAQUETTES = path.join(__dirname, "..", "skills", "ui", "scripts", "maquettes.js");
const { largeurs, positions, pages, pagesSansCapture, constatsDeComposition } = require(path.join(__dirname, "..", "skills", "ui", "scripts", "capturer.js"));
const { trouverNavigateur, relier } = require(path.join(__dirname, "..", "scripts", "navigateur.js"));

/** Une fausse connexion DevTools : garde ce qui est envoyé, répond ou se ferme à la demande. */
class FausseConnexion extends EventTarget {
  constructor() {
    super();
    this.envois = [];
  }
  send(texte) {
    this.envois.push(JSON.parse(texte));
  }
  repondre(id, result) {
    this.dispatchEvent(Object.assign(new Event("message"), { data: JSON.stringify({ id, result }) }));
  }
  fermer() {
    this.dispatchEvent(new Event("close"));
  }
}

test("navigateur : une page qui ne s'ouvre pas après la connexion ne laisse ni profil ni processus", () => {
  // Un faux navigateur : il accepte la connexion, puis la coupe à la première commande.
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-faux-navigateur-"));
  const faux = path.join(d, "faux.js");
  fs.writeFileSync(
    faux,
    `const http = require("http"), crypto = require("crypto");
const s = http.createServer();
s.on("upgrade", (q, c) => {
  const cle = crypto.createHash("sha1").update(q.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  c.write("HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\nSec-WebSocket-Accept: " + cle + "\\r\\n\\r\\n");
  c.on("error", () => {}).on("data", () => c.destroy());
});
s.listen(0, "127.0.0.1", () => console.error("DevTools listening on ws://127.0.0.1:" + s.address().port + "/x"));`,
  );
  const code = `const cp = require("child_process"), vrai = cp.spawn, fs = require("fs"), os = require("os");
let pid;
cp.spawn = (chemin, args, o) => { const p = vrai(process.execPath, [${JSON.stringify(faux)}, ...args], o); pid = p.pid; return p; };
require(${JSON.stringify(path.join(__dirname, "..", "scripts", "navigateur.js"))}).ouvrir("faux", { delai: 5000 }).then(
  () => console.log("ouvert"),
  (e) => {
    let vivant = true;
    try { process.kill(pid, 0); } catch { vivant = false; }
    console.log(JSON.stringify({ message: e.message, vivant, profils: fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith("pulse-navigateur-")) }));
    process.exit(0);
  });`;
  const r = spawnSync(process.execPath, ["-e", code], { encoding: "utf8", timeout: 30000, env: { ...process.env, TEMP: d, TMP: d, TMPDIR: d } });
  const vu = JSON.parse(r.stdout || JSON.stringify({ message: r.stderr }));
  assert.match(vu.message, /connexion/);
  assert.deepStrictEqual({ vivant: vu.vivant, profils: vu.profils }, { vivant: false, profils: [] });
});

test("navigateur : une commande en cours échoue avec la raison quand la connexion se ferme (jamais de promesse en suspens)", async () => {
  const ws = new FausseConnexion();
  const { brut, attendre } = relier(ws, { delai: 5000 });
  const capture = brut("Page.captureScreenshot");
  const chargement = attendre("Page.loadEventFired");
  ws.fermer();
  await assert.rejects(capture, /navigateur s'est fermé pendant le travail/);
  await assert.rejects(chargement, /navigateur s'est fermé/);
  await assert.rejects(brut("Page.navigate"), /navigateur s'est fermé/, "les commandes suivantes échouent aussitôt");
});

test("navigateur : navigateur arrêté (perdre), commande sans réponse dans le délai, réponse normale", async () => {
  const ws = new FausseConnexion();
  const { brut, perdre } = relier(ws, { delai: 50 });
  const ok = brut("Runtime.evaluate");
  ws.repondre(ws.envois[0].id, { valeur: 1 });
  assert.deepStrictEqual(await ok, { valeur: 1 });
  await assert.rejects(brut("Page.captureScreenshot"), /Page\.captureScreenshot : le navigateur n'a pas répondu en 0\.05 s/);
  const enCours = brut("Page.navigate");
  perdre("le navigateur s'est arrêté pendant le travail");
  await assert.rejects(enCours, /s'est arrêté pendant le travail/);
});

test("navigateur : une attente qui échoue avant d'être attendue n'arrête pas Node", async () => {
  const ws = new FausseConnexion();
  const { attendre } = relier(ws, { delai: 5000 });
  let nonTraitee = false;
  const surveiller = () => (nonTraitee = true);
  process.on("unhandledRejection", surveiller);
  attendre("Page.loadEventFired");
  ws.fermer();
  await new Promise((r) => setTimeout(r, 20));
  process.off("unhandledRejection", surveiller);
  assert.strictEqual(nonTraitee, false);
});

test("capturer : une page sans capture écrite (fichier absent ou vide) est relevée", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-sans-capture-"));
  fs.mkdirSync(path.join(d, "captures"));
  fs.writeFileSync(path.join(d, "captures", "a-390-1.png"), "png");
  fs.writeFileSync(path.join(d, "captures", "b-390-1.png"), "");
  const resultats = [
    { page: "a.html", captures: [{ fichiers: ["captures/a-390-1.png"] }] },
    { page: "b.html", captures: [{ fichiers: ["captures/b-390-1.png"] }] },
    { page: "c.html", captures: [] },
  ];
  assert.deepStrictEqual(pagesSansCapture(resultats, d), ["b.html", "c.html"]);
});

test("largeurs : téléphone à 390 px (débordement mesuré à 320), ordinateur à 1 280 px, autres pages aux deux", () => {
  assert.deepStrictEqual(largeurs("mobile-2.html"), { capturees: [390], mesurees: [320], grandes: [] });
  assert.deepStrictEqual(largeurs("desktop.html"), { capturees: [1280], mesurees: [], grandes: [1920] });
  assert.deepStrictEqual(largeurs("coquille.html"), { capturees: [390, 1280], mesurees: [320], grandes: [1920] });
});

test("positions : une capture par hauteur d'écran, puis réparties jusqu'au bas d'une page plus longue", () => {
  assert.deepStrictEqual(positions(700, 800, 8), [0]);
  assert.deepStrictEqual(positions(4800, 800, 8), [0, 800, 1600, 2400, 3200, 4000]);
  const longues = positions(9600, 800, 8);
  assert.deepStrictEqual([longues.length, longues[0], longues[7]], [8, 0, 8800]);
});

test("pages : comparer.html, alternatives/ et captures/ sont écartés", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-capturer-"));
  for (const f of ["v1-a/mobile.html", "v1-a/captures/vieux.html", "alternatives/v0/mobile.html", "comparer.html", "v1-a/note.md"]) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), "x");
  }
  assert.deepStrictEqual(pages(d).map((p) => path.relative(d, p).split(path.sep).join("/")), ["v1-a/mobile.html"]);
});

test("navigateur : CHROME_PATH passe en premier ; edge: false écarte Edge", () => {
  assert.deepStrictEqual(trouverNavigateur({ env: { CHROME_PATH: "/x/chrome" } }), { chemin: "/x/chrome", origine: "CHROME_PATH" });
  const n = trouverNavigateur({ edge: false });
  if (n) assert.notStrictEqual(n.origine, "Edge");
});

test("capturer : usage et chemin introuvable", () => {
  assert.strictEqual(spawnSync(process.execPath, [MAQUETTES, "capturer"], { encoding: "utf8" }).status, 2);
  assert.strictEqual(spawnSync(process.execPath, [MAQUETTES, "capturer", path.join(os.tmpdir(), "pulse-absent-x")], { encoding: "utf8" }).status, 2);
});

test("capturer : sans navigateur, ❓ et code 3", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-capturer-"));
  fs.writeFileSync(path.join(d, "mobile.html"), "<html lang=\"fr\"></html>");
  const r = spawnSync(process.execPath, [MAQUETTES, "capturer", d], { encoding: "utf8", env: { ...process.env, CHROME_PATH: path.join(d, "absent.exe") } });
  assert.strictEqual(r.status, 3, r.stdout + r.stderr);
  assert.match(r.stdout, /❓/);
});

const PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{margin:0;font-family:system-ui}section{min-height:900px}.large{width:500px}.petit{width:30px;height:30px}</style></head>
<body><div data-selecteur-etats><button data-etat="normal">Normal</button><button data-etat="vide">Vide</button></div>
<a href="#liste" style="position:absolute;width:1px;height:1px;overflow:hidden">Aller au contenu</a><h1>Mes factures</h1><section id="liste"><div class="large">Tableau</div><button class="petit" aria-label="Filtrer">F</button></section><section>Suite</section>
<script>document.querySelector('[data-etat="vide"]').onclick=()=>{document.getElementById('liste').innerHTML='<p>Aucune facture.</p>'}</script></body></html>`;

test("capturer : captures par hauteur d'écran et par état, débordement et cibles tactiles relevés", { skip: !trouverNavigateur() && "aucun navigateur sur ce poste", timeout: 60000 }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-capturer-"));
  fs.mkdirSync(path.join(d, "v1-essai"));
  fs.writeFileSync(path.join(d, "v1-essai", "mobile.html"), PAGE);
  fs.mkdirSync(path.join(d, "v1-essai", "captures"));
  fs.writeFileSync(path.join(d, "v1-essai", "captures", "mobile-390-9.png"), "ancienne");
  const r = spawnSync(process.execPath, [MAQUETTES, "capturer", d], { encoding: "utf8", timeout: 55000 });
  if (r.status === 3) return; // navigateur présent mais impossible à lancer ici (bac à sable, CI sans affichage) : rien à vérifier
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  const captures = fs.readdirSync(path.join(d, "v1-essai", "captures")).sort();
  assert.ok(captures.includes("mobile-390-1.png") && captures.includes("mobile-390-2.png"), captures.join(", "));
  assert.ok(captures.includes("mobile-390-vide-1.png"), captures.join(", "));
  assert.ok(!captures.includes("mobile-390-9.png"), "les anciennes captures de la page sont retirées");
  assert.match(r.stdout, /🔴 v1-essai\/mobile\.html \(320 px\)\s+La page déborde en largeur[^\n]*div\.large/);
  assert.match(r.stdout, /🟠 v1-essai\/mobile\.html \(390 px\)\s+Cibles tactiles sous 44 × 44 px : 1 \(button\.petit « Filtrer » 30 × 30\)/);
  assert.match(r.stdout, /état vide : v1-essai\/captures\/mobile-390-vide-1\.png/);
});

const AVEC_DEFAUTS = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{margin:0;font-family:system-ui;width:1200px}.carte{border:1px solid #ccc;padding:16px;min-height:90px;width:300px}.grande{width:900px}
.sur{font-size:12px;text-transform:uppercase;letter-spacing:0.1em}.g{display:flex;gap:8px}td{text-align:left}</style></head><body>
<p class="sur">Résumé</p><h2>Un</h2><p class="sur">Détail</p><h2>Deux</h2>
<div class="carte grande"><div class="carte">Dedans</div></div>
<div class="g"><div class="carte"><svg width="20" height="20"></svg><h3>A</h3><p>texte</p></div><div class="carte"><svg width="20" height="20"></svg><h3>B</h3><p>texte</p></div><div class="carte"><svg width="20" height="20"></svg><h3>C</h3><p>texte</p></div></div>
<input placeholder="Votre e-mail">
<table><tbody><tr><td>Loyer</td><td>1 250,00 €</td></tr></tbody></table></body></html>`;

const SANS_DEFAUT = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{margin:0;font-family:system-ui;width:1200px}.carte{border:1px solid #ccc;padding:16px;min-height:90px;width:300px}
.sur{font-size:12px;text-transform:uppercase;letter-spacing:0.1em}td.n{text-align:right;font-variant-numeric:tabular-nums}</style></head><body>
<p class="sur">Résumé</p><h2>Un</h2><h2>Deux</h2><h2>Trois</h2>
<div class="carte"><label for="m">Votre e-mail</label><input id="m"><input type="search" aria-label="Chercher"></div>
<table><tbody><tr><td>Loyer</td><td class="n">1 250,00 €</td></tr></tbody></table></body></html>`;

test("capturer : règles comptables du rendu, sans fausse alerte sur une page propre", { skip: !trouverNavigateur() && "aucun navigateur sur ce poste", timeout: 60000 }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-capturer-"));
  fs.writeFileSync(path.join(d, "desktop.html"), AVEC_DEFAUTS);
  fs.writeFileSync(path.join(d, "desktop-2.html"), SANS_DEFAUT);
  const r = spawnSync(process.execPath, [MAQUETTES, "capturer", d], { encoding: "utf8", timeout: 55000 });
  if (r.status === 3) return;
  for (const attendu of [
    /🔴 desktop\.html \(1280 px\)\s+Cartes dans des cartes : 1/,
    /🔴 desktop\.html \(1280 px\)\s+Grille de cartes identiques icône \+ titre \+ texte : div\.g[^\n]*\(3 cartes\)/,
    /🔴 desktop\.html \(1280 px\)\s+Champ sans étiquette : 1 \(input \(texte d'exemple seul : « Votre e-mail »\)\)/,
    /🟠 desktop\.html \(1280 px\)\s+Petites étiquettes en capitales au-dessus des titres : 2 pour 2 section\(s\), 1 au plus/,
    /🟢 desktop\.html \(1280 px\)\s+Nombres de tableau non alignés à droite : 1/,
    /🟢 desktop\.html \(1280 px\)\s+Nombres de tableau sans chiffres de même largeur/,
  ])
    assert.match(r.stdout, attendu);
  assert.doesNotMatch(r.stdout, /desktop-2\.html \(/, "page propre : aucun constat");
});

// --- Composition, échelle typographique et tics d'IA du rendu ---

const section = (signature, autres = {}) => ({ signature, colonnes: 1, inegales: false, centre: /centré/.test(signature), titre: true, plein: false, ...autres });

test("composition : seuils de l'échelle selon le registre et la largeur", () => {
  const noms = (r, l) => constatsDeComposition(r, l).map((c) => c.nom);
  assert.match(noms({ registre: "vitrine", typo: { corps: 16, titre: 50 } }, 1280).join("\n"), /Échelle typographique timide : le plus grand titre fait 3,1 fois le texte \(50 px pour 16 px\), 4,5 fois au moins en vitrine/);
  assert.deepStrictEqual(noms({ registre: "vitrine", typo: { corps: 16, titre: 50 } }, 390), [], "2,5 fois sur téléphone");
  assert.deepStrictEqual(noms({ registre: "outil", typo: { corps: 16, titre: 39 } }, 1280), [], "outil : 2 fois");
  assert.match(noms({ registre: "", typo: { corps: 16, titre: 24 } }, 1280).join("\n"), /1,5 fois le texte/);
});

test("composition : sections répétées, tout centré, sans rupture ; vitrine variée sans constat", () => {
  const gabarit = { registre: "vitrine", typo: { corps: 16, titre: 80 }, compositions: [section("1 colonne(s), titre centré"), section("3 colonne(s), titre centré"), section("3 colonne(s), titre centré"), section("3 colonne(s), titre centré")] };
  const noms = constatsDeComposition(gabarit, 1280).map((c) => c.nom).join("\n");
  assert.match(noms, /Sections bâties sur le même modèle : sections 2 à 4 \(3 colonne\(s\), titre centré\)/);
  assert.match(noms, /Tout est centré : 4 titres de section sur 4/);
  assert.match(noms, /Composition sans rupture/);
  assert.deepStrictEqual(constatsDeComposition(gabarit, 390).map((c) => c.nom), [], "sur téléphone, seule l'échelle compte");
  const variee = { registre: "vitrine", typo: { corps: 16, titre: 110 }, compositions: [section("1 colonne(s), titre centré", { plein: true }), section("2 colonne(s)", { inegales: true }), section("1 colonne(s), image"), section("3 colonne(s)")] };
  assert.deepStrictEqual(constatsDeComposition(variee, 1280), []);
  assert.deepStrictEqual(constatsDeComposition({ ...variee, pastille: "span.badge « Nouveau »", iconesCarrees: 3 }, 1280).map((c) => c.nom), ["Pastille au-dessus du titre d'ouverture : span.badge « Nouveau »", "Icônes dans des carrés arrondis colorés, en série : 3"]);
});

const VITRINE_GABARIT = `<!doctype html><html lang="fr" data-registre="vitrine"><head><meta charset="utf-8"><style>
body{margin:0;font:16px/1.5 system-ui}section{min-height:300px;padding:40px;text-align:center}h1{font-size:40px}h2{font-size:28px}
.g{display:flex;gap:16px}.g>div{width:300px}.pastille{display:inline-block;height:28px;padding:0 12px;border-radius:14px;background:oklch(0.9 0.05 290)}
.ic{width:48px;height:48px;border-radius:12px;background:oklch(0.9 0.05 290);display:grid;place-items:center}</style></head><body><main>
<section><span class="pastille">Nouveau</span><h1>Gérez vos prêts</h1><p>Un outil simple pour suivre les livres prêtés, les retours et les rappels de la bibliothèque.</p></section>
<section><h2>Un</h2><div class="g"><div><div class="ic"><svg width="20" height="20"></svg></div><p>Texte</p></div><div><div class="ic"><svg width="20" height="20"></svg></div><p>Texte</p></div><div><div class="ic"><svg width="20" height="20"></svg></div><p>Texte</p></div></div></section>
<section><h2>Deux</h2><div class="g"><div>a</div><div>b</div><div>c</div></div></section>
<section><h2>Trois</h2><div class="g"><div>a</div><div>b</div><div>c</div></div></section>
</main></body></html>`;

test("capturer : vitrine en gabarit relevée dans le rendu", { skip: !trouverNavigateur() && "aucun navigateur sur ce poste", timeout: 60000 }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-capturer-"));
  fs.writeFileSync(path.join(d, "desktop.html"), VITRINE_GABARIT);
  const r = spawnSync(process.execPath, [MAQUETTES, "capturer", d], { encoding: "utf8", timeout: 55000 });
  if (r.status === 3) return;
  for (const attendu of [
    /🟠 desktop\.html \(1280 px\)\s+Échelle typographique timide : le plus grand titre fait 2,5 fois le texte/,
    /🟠 desktop\.html \(1280 px\)\s+Sections bâties sur le même modèle : sections 2 à 4/,
    /🟠 desktop\.html \(1280 px\)\s+Tout est centré : 4 titres de section sur 4/,
    /🟠 desktop\.html \(1280 px\)\s+Composition sans rupture/,
    /🟠 desktop\.html \(1280 px\)\s+Pastille au-dessus du titre d'ouverture : span\.pastille « Nouveau »/,
    /🟠 desktop\.html \(1280 px\)\s+Icônes dans des carrés arrondis colorés, en série : 3/,
  ])
    assert.match(r.stdout, attendu);
});

const REVELATIONS = (declencheur) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{margin:0;font:16px/1.5 system-ui}section{min-height:900px;padding:40px}p{max-width:38rem}
.menu{opacity:0}.contenu{opacity:1}.vues{position:relative;height:60px}.vues p{position:absolute;inset:0;margin:0}
@media (prefers-reduced-motion:no-preference){.r{opacity:0;transition:opacity 400ms}.r.vu{opacity:1}.vues .b{opacity:0}
.contenu{display:contents;opacity:0}.panneau{animation:deplie 200ms both}@keyframes deplie{from{opacity:0}}
.sort{animation:sort linear both;animation-timeline:view();animation-range:exit}@keyframes sort{to{opacity:0}}}</style></head><body>
<p class="menu">Menu fermé</p><details><summary>Horaires</summary><div class="panneau" style="position:absolute">Lundi fermé</div></details><section><h1 class="sort">Atelier</h1><div class="vues"><p class="a">Vue une</p><p class="b">Vue deux</p></div></section>
<section class="r" id="prix"><h2>Les prix</h2><p>Ourlet douze euros</p></section><section class="r" id="adresse"><h2>L'adresse</h2></section><section><div class="contenu"><h2>Fin</h2></div></section>
<script>const o=new IntersectionObserver(l=>l.forEach(e=>e.isIntersecting&&e.target.classList.add("vu")));document.querySelectorAll("${declencheur}").forEach(e=>o.observe(e))</script></body></html>`;

test("capturer : une révélation cassée en mouvement normal est relevée ; menu fermé, panneau replié, carrousel et effet de sortie ne le sont pas", { skip: !trouverNavigateur() && "aucun navigateur sur ce poste", timeout: 60000 }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-capturer-"));
  fs.writeFileSync(path.join(d, "mobile.html"), REVELATIONS("#prix"));
  fs.writeFileSync(path.join(d, "mobile-2.html"), REVELATIONS(".r"));
  const r = spawnSync(process.execPath, [MAQUETTES, "capturer", d], { encoding: "utf8", timeout: 55000 });
  if (r.status === 3 && /n'a pas pu s'ouvrir/.test(r.stdout)) return;
  assert.match(r.stdout, /🔴 mobile\.html \(390 px\)\s+Contenu resté invisible en mouvement normal : 1 \(section#adresse\.r « L'adresse »\)/);
  assert.doesNotMatch(r.stdout, /mobile-2\.html \(390 px\)\s+Contenu resté/);
  assert.ok(fs.existsSync(path.join(d, "captures", "mobile-2-390-1.png")), "les captures de mobile-2 restent après celles de mobile");
});

test("capturer : une section qui apparaît en fondu est photographiée une fois visible, même à côté d'une animation sans fin", { skip: !trouverNavigateur() && "aucun navigateur sur ce poste", timeout: 60000 }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-capturer-"));
  const page = (style) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>body{margin:0}section{height:844px}.r{background:#024}.i{width:1px;height:1px;animation:t 1s infinite}@keyframes t{to{opacity:.5}}${style}</style></head><body><section>Haut</section><section class="r"></section>
<script>new IntersectionObserver((l)=>l.forEach((e)=>e.isIntersecting&&e.target.classList.add("vu"))).observe(document.querySelector(".r"))</script></body></html>`;
  fs.writeFileSync(path.join(d, "mobile.html"), page(".r{opacity:0;transition:opacity 400ms}.r.vu{opacity:1}"));
  fs.writeFileSync(path.join(d, "mobile-2.html"), page(""));
  const r = spawnSync(process.execPath, [MAQUETTES, "capturer", d], { encoding: "utf8", timeout: 55000 });
  if (r.status === 3 && /n'a pas pu s'ouvrir/.test(r.stdout)) return;
  const image = (f) => fs.readFileSync(path.join(d, "captures", f)).toString("base64");
  assert.strictEqual(image("mobile-390-2.png"), image("mobile-2-390-2.png"), "même image que la section sans fondu");
});

test("capturer : grand écran, ligne trop longue relevée et premier écran capturé ; ligne bornée sans constat", { skip: !trouverNavigateur() && "aucun navigateur sur ce poste", timeout: 60000 }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-capturer-"));
  const texte = "Chaque vêtement déposé reçoit une fiche cousue qui dit ce qui est à reprendre. ".repeat(6);
  const page = (max) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>body{margin:0;font:16px/1.5 system-ui}p{max-width:${max}}</style></head><body><h1>Atelier</h1><p>${texte}</p></body></html>`;
  fs.writeFileSync(path.join(d, "desktop.html"), page("none"));
  fs.writeFileSync(path.join(d, "desktop-2.html"), page("75ch"));
  const r = spawnSync(process.execPath, [MAQUETTES, "capturer", d], { encoding: "utf8", timeout: 55000 });
  if (r.status === 3 && /n'a pas pu s'ouvrir/.test(r.stdout)) return;
  assert.match(r.stdout, /🟠 desktop\.html \(1920 px\)\s+Ligne trop longue sur grand écran : 1 \(p « Chaque/);
  assert.doesNotMatch(r.stdout, /desktop-2\.html \(1920 px\)/);
  assert.ok(fs.existsSync(path.join(d, "captures", "desktop-1920-1.png")));
});

test("capturer : clavier et survol essayés sur la page d'ordinateur, captures remplacées à la relance", { skip: !trouverNavigateur() && "aucun navigateur sur ce poste", timeout: 60000 }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-capturer-"));
  const page = (style) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>button{margin:40px;padding:12px;min-height:44px;border:0;background:oklch(0.9 0.02 90)}${style}</style></head><body><h1>Prêts</h1><button>Ajouter</button></body></html>`;
  fs.writeFileSync(path.join(d, "desktop.html"), page("button:hover{background:oklch(0.7 0.1 90)}button:focus-visible{outline:none}"));
  fs.mkdirSync(path.join(d, "captures"));
  fs.writeFileSync(path.join(d, "captures", "desktop-1280-survol-2-avant.png"), "ancienne");
  const r = spawnSync(process.execPath, [MAQUETTES, "capturer", d], { encoding: "utf8", timeout: 55000 });
  if (r.status === 3 && /n'a pas pu s'ouvrir/.test(r.stdout)) return;
  assert.strictEqual(r.status, 1, r.stdout);
  assert.match(r.stdout, /🔴 desktop\.html \(1280 px\)\s+Focus sans changement visible au clavier : 1 \(button « Ajouter »\)/);
  assert.doesNotMatch(r.stdout, /sans réponse au survol/);
  assert.deepStrictEqual(fs.readdirSync(path.join(d, "captures")).filter((f) => /focus|survol/.test(f)).sort(), ["desktop-1280-focus.png", "desktop-1280-survol-1-apres.png", "desktop-1280-survol-1-avant.png"]);
});

// ---------------------------------------------------------------- Écran d'une application en marche (ecran.js)

const ECRAN = path.join(__dirname, "..", "skills", "ui", "scripts", "ecran.js");
const { lireOptions: optionsEcran } = require(ECRAN);

test("ecran : usage (adresse http(s), largeurs en pixels)", () => {
  assert.strictEqual(optionsEcran(["mesurer", "file:///c/a.html"]).usage, "");
  assert.match(optionsEcran(["mesurer", "http://localhost:3000", "--largeurs", "1280,abc"]).usage, /largeurs attendues/);
  const o = optionsEcran(["mesurer", "http://localhost:3000/factures", "--largeurs", "1280,375", "--prefixe", "aidd_docs/captures/US-003/T1-critere-2"]);
  assert.deepStrictEqual([o.largeurs, o.prefixe, o.url.pathname], [[1280, 375], "aidd_docs/captures/US-003/T1-critere-2", "/factures"]);
  const r = spawnSync(process.execPath, [ECRAN, "mesurer", "pas-une-adresse"], { encoding: "utf8" });
  assert.strictEqual(r.status, 2);
});

test("ecran : sans navigateur (CHROME_PATH introuvable), « à vérifier » et code 3", () => {
  const r = spawnSync(process.execPath, [ECRAN, "mesurer", "http://127.0.0.1:9/"], { encoding: "utf8", env: { ...process.env, CHROME_PATH: path.join(os.tmpdir(), "absent-pulse.exe") } });
  assert.strictEqual(r.status, 3, r.stdout + r.stderr);
  assert.match(r.stdout, /❓ à vérifier : aucun navigateur/);
});

test("ecran : débordement et erreur JavaScript relevés à la bonne largeur, page propre au vert, une capture par largeur", { skip: !trouverNavigateur() && "aucun navigateur sur ce poste", timeout: 90000 }, async () => {
  const http = require("http");
  const PAGES = {
    "/deborde": `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0"><h1>Factures</h1><div class="tableau" style="width:600px">Tableau</div><script>null.x</script></body></html>`,
    "/clavier": `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>button{min-height:44px;outline:none;border:0;background:#ddd}button:hover{background:#ddd}</style></head><body><h1>Factures</h1><button>Ajouter</button></body></html>`,
    "/propre": `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0"><h1>Factures</h1><p>Liste</p></body></html>`,
  };
  const serveur = http.createServer((q, r) => (r.writeHead(PAGES[q.url] ? 200 : 404, { "content-type": "text/html; charset=utf-8" }), r.end(PAGES[q.url] || "")));
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  const port = serveur.address().port;
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-ecran-"));
  const lancerEcran = (chemin, nom) =>
    new Promise((ok) => {
      const { spawn } = require("child_process");
      const p = spawn(process.execPath, [ECRAN, "mesurer", `http://127.0.0.1:${port}${chemin}`, "--largeurs", "1280,375", "--prefixe", path.join(d, nom)]);
      let sortie = "";
      p.stdout.on("data", (x) => (sortie += x));
      p.on("close", (code) => ok({ code, sortie }));
    });
  try {
    const rouge = await lancerEcran("/deborde", "deborde");
    if (rouge.code === 3) return; // navigateur présent mais impossible à lancer ici
    assert.strictEqual(rouge.code, 1, rouge.sortie);
    assert.match(rouge.sortie, /- 375 px · 🔴[^\n]*\n(  [^\n]*\n)*  🔴 La page déborde en largeur \(600 px pour un écran de 375 px\)/);
    assert.doesNotMatch(rouge.sortie.split("- 375 px")[0], /déborde/, "pas de débordement à 1 280 px");
    assert.match(rouge.sortie, /🔴 Erreur JavaScript : TypeError/);
    const clavier = await lancerEcran("/clavier", "clavier");
    assert.strictEqual(clavier.code, 1, clavier.sortie);
    const [grand, petit] = clavier.sortie.split("- 375 px");
    assert.match(grand, /🔴 Focus sans changement visible au clavier : 1 \(button « Ajouter »\)\n  🟢 Bouton sans réponse au survol : 1/);
    assert.doesNotMatch(petit, /Focus|survol/, "gestes à la plus grande largeur seulement");
    const vert = await lancerEcran("/propre", "propre");
    assert.strictEqual(vert.code, 0, vert.sortie);
    assert.match(vert.sortie, /- 1280 px · ✅/);
    assert.doesNotMatch(vert.sortie, /favicon/);
    assert.deepStrictEqual(fs.readdirSync(d).sort(), ["clavier-1280.png", "clavier-375.png", "deborde-1280.png", "deborde-375.png", "propre-1280.png", "propre-375.png"]);
  } finally {
    serveur.close();
  }
});
