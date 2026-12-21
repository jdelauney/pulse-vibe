// Tests des gestes essayés dans le rendu : touche Tab et survol (skills/ui/scripts/gestes.js).
// Un vrai navigateur (Chrome, Edge ou Chromium) est nécessaire ; sans lui, les parcours sont ignorés.
// Lancer : node --test plugins/pulse-vibe/tests/gestes.test.js
"use strict";
require("../../../outils/dossier-jetable");

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const { essayer } = require(path.join(__dirname, "..", "skills", "ui", "scripts", "gestes.js"));
const { trouverNavigateur, ouvrir } = require(path.join(__dirname, "..", "scripts", "navigateur.js"));

const sansNavigateur = !trouverNavigateur() && "aucun navigateur sur ce poste";
let page;
let serveur;
let corps = "";
const requetes = [];

before(async () => {
  if (sansNavigateur) return;
  try {
    page = await ouvrir(trouverNavigateur().chemin);
  } catch {
    return; // navigateur impossible à lancer ici (bac à sable)
  }
  serveur = http.createServer((q, r) => {
    if (q.url !== "/favicon.ico") requetes.push(`${q.method} ${q.url}`);
    r.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    r.end(corps);
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  await page.envoyer("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
});
after(async () => {
  if (page) await page.fermer();
  if (serveur) serveur.close();
});

const BASE = "body{margin:40px;font:16px system-ui}a,button,input{margin:12px}:focus-visible{outline:2px solid blue;outline-offset:2px}button{border:0;padding:12px 20px;background:#ddd}button:hover{background:gold}a:hover{color:red}";

/** Essaie les gestes sur une page ; rend la liste « gravité nom ». */
async function gestes(html, style = "", options = {}) {
  corps = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${BASE}${style}</style></head><body><main>${html}</main></body></html>`;
  const charge = page.attendre("Page.loadEventFired");
  await page.envoyer("Page.navigate", { url: `http://127.0.0.1:${serveur.address().port}/` });
  await charge;
  requetes.length = 0;
  const r = await essayer(page, options);
  assert.deepStrictEqual(r.avertissements, []);
  return { ...r, noms: r.constats.map((c) => `${c.gravite} ${c.nom}`) };
}
const essai = (nom, fn) => test(nom, { skip: sansNavigateur, timeout: 60000 }, (t) => (page ? fn(t) : t.skip("navigateur impossible à lancer ici")));

essai("page saine : bouton, lien, champ, bloc sans boîte (display: contents), lien loin dans la page ; aucun constat", async () => {
  const { noms } = await gestes(`<button>Ajouter</button><a href="#a">Prix</a><div style="display:contents;opacity:0"><button class="b">Appeler</button></div><label>Nom <input></label><div style="height:2000px"></div><a class="bas" href="#b">Adresse</a>`);
  assert.deepStrictEqual(noms, []);
});

essai("focus sans changement visible : contour retiré, contour transparent, champ sans style malgré son curseur", async () => {
  const { noms } = await gestes(`<button class="nu">Ajouter</button><button class="clair">Classer</button><label>Nom <input class="nu"></label><button class="fond">Fermer</button>`,
    ".nu:focus-visible{outline:none}.clair:focus-visible{outline:2px solid transparent}.fond:focus-visible{outline:none;background:#fc0}");
  assert.deepStrictEqual(noms, ["🔴 Focus sans changement visible au clavier : 3 (button.nu « Ajouter » ; button.clair « Classer » ; input.nu)"]);
});

essai("focus sur un élément invisible ; lien d'évitement et case redessinée écartés", async () => {
  const { noms } = await gestes(`<a class="saut" href="#c">Aller au contenu</a><button>Ajouter</button><button class="loin" style="position:absolute;left:-999px">Caché</button>
<input type="checkbox" id="k" class="cache"><label for="k">Bio</label>`,
    ".saut{position:absolute;top:-80px}.saut:focus{top:0}.cache{position:absolute;opacity:0;width:1px;height:1px}.cache:focus-visible+label{outline:2px solid blue}");
  assert.deepStrictEqual(noms, ["🟠 Focus sur un élément invisible : 1 (button.loin « Caché »)"]);
});

essai("clavier bloqué ; champ de date et page à un seul élément écartés", async () => {
  const piege = await gestes(`<button>Un</button><textarea class="t" aria-label="Code" onkeydown="if(event.key==='Tab')event.preventDefault()"></textarea><button class="b">Deux</button>`);
  assert.deepStrictEqual(piege.noms, ["🔴 Clavier bloqué : la touche Tab reste sur textarea.t « Code »"]);
  assert.deepStrictEqual((await gestes(`<label>Jour <input type="date"></label><button>Valider</button>`)).noms, []);
  assert.deepStrictEqual((await gestes(`<button>Seul</button>`)).noms, []);
});

essai("survol : bouton et lien muets relevés ; déplacement seul, enfant seul, page en cours, désactivé, transition lente écartés", async () => {
  const { noms } = await gestes(`<button class="muet">Ajouter</button><a class="lien" href="#a">Prix</a><button class="bouge">Suivant</button><a class="parent" href="#b"><span>Atelier</span></a>
<nav><a class="ici" aria-current="page" href="#c">Accueil</a></nav><button class="off" disabled>Envoyer</button><button class="lent">Lent</button>`,
    ".muet:hover{background:#ddd}.lien:hover,.parent:hover,.ici:hover{color:-webkit-link}.bouge:hover{background:#ddd;transform:translateX(3px)}.parent:hover span{color:red}.lent{transition:background-color 400ms 100ms}");
  assert.deepStrictEqual(noms, ["🟠 Bouton sans réponse au survol : 1 (button.muet « Ajouter »)", "🟢 Lien sans réponse au survol : 1 (a.lien « Prix »)"]);
});

essai("zone animée au repos : un survol absent reste relevé ; cible recouverte écartée ; gravité réglable", async () => {
  const { noms } = await gestes(`<button class="muet"><i></i>Ajouter</button><div style="position:relative"><button class="dessous muet">Sous</button><div style="position:absolute;inset:0;background:#fff"></div></div>`,
    ".muet:hover{background:#ddd}i{display:inline-block;width:12px;height:12px;background:linear-gradient(90deg,red,blue);background-size:40px}main{animation:f 1s linear infinite}@keyframes f{from{background:#fff}to{background:#cde}}", { bouton: "🟢" });
  assert.ok(noms.includes("🟢 Bouton sans réponse au survol : 1 (button.muet « Ajouter »)"), noms.join("\n"));
});

essai("aucun clic, aucun envoi ; captures du focus et du survol écrites", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-gestes-"));
  const { captures } = await gestes(`<form method="post" action="/supprimer"><button>Supprimer</button><input type="submit" value="Envoyer"></form><button class="r" onclick="fetch('/clic')">Clic</button>`, "input[type=submit]:hover{background:gold}", { prefixe: path.join(d, "desktop-1280") });
  await new Promise((r) => setTimeout(r, 200));
  assert.deepStrictEqual(requetes, []);
  assert.deepStrictEqual(captures.map((f) => path.basename(f)), ["desktop-1280-focus.png", "desktop-1280-survol-1-avant.png", "desktop-1280-survol-1-apres.png", "desktop-1280-survol-2-avant.png", "desktop-1280-survol-2-apres.png"]);
  assert.ok(captures.every((f) => fs.statSync(f).size > 0));
});
