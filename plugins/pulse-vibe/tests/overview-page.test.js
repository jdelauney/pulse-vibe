// Tests de la page de la visite dans le navigateur du poste (Chrome, Edge ou Chromium, sans fenêtre) : aucune erreur,
// aucune ressource réseau, vues atteignables, lecture en texte des diagrammes, adresse, arbre au clavier, petit écran,
// mise à jour pendant la rédaction. Passés si aucun navigateur n'est présent (comme capturer.test.js).
// Lancer : node --test plugins/pulse-vibe/tests/overview-page.test.js
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { trouverNavigateur, ouvrir } = require(path.join(RACINE, "scripts", "navigateur.js"));
const { construire } = require(path.join(RACINE, "scripts", "overview", "construire.js"));
const { Collecte } = require(path.join(RACINE, "scripts", "overview", "collecter.js"));
const { ecrireInventaire, dossierVisite, texteDonnees } = require(path.join(RACINE, "scripts", "overview", "construire.js"));

const navigateur = trouverNavigateur();
const sansNavigateur = navigateur ? false : "aucun navigateur (Chrome, Edge ou Chromium) sur ce poste";
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

function page(nom) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `pulse-overview-page-${nom}-`));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", nom), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  ecrireInventaire(dossierVisite(d).dossier, new Collecte(d).lancer().toJSON());
  return construire(d);
}

// Plusieurs fichiers de tests lancent le navigateur en même temps : sous charge, sa première connexion peut échouer.
async function ouvrirAvecRelance(essais = 3) {
  for (let i = 1; ; i++) {
    try {
      return await ouvrir(navigateur.chemin);
    } catch (e) {
      if (i >= essais) throw e;
      await attendre(500 * i);
    }
  }
}

async function session(fichier) {
  const s = await ouvrirAvecRelance();
  const erreurs = [];
  const requetes = [];
  s.ecouter("Runtime.exceptionThrown", (p) => erreurs.push(p.exceptionDetails.exception ? p.exceptionDetails.exception.description : p.exceptionDetails.text));
  s.ecouter("Runtime.consoleAPICalled", (p) => p.type === "error" && erreurs.push(p.args.map((a) => a.value || a.description).join(" ")));
  await s.envoyer("Network.enable");
  s.ecouter("Network.requestWillBeSent", (p) => requetes.push(p.request.url));
  const ev = async (expression) => (await s.envoyer("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
  const adresse = "file:///" + fichier.replace(/\\/g, "/").replace(/^\//, "");
  const aller = async (hash) => {
    await ev(`location.hash = ${JSON.stringify(hash)}`);
    await attendre(150);
  };
  await s.envoyer("Page.navigate", { url: adresse });
  await attendre(800);
  return { s, ev, aller, erreurs, requetes, adresse };
}

test("page : réservation, aucune erreur ni ressource réseau, chaque vue du menu s'affiche", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const p = page("reservation");
  const { s, ev, aller, erreurs, requetes } = await session(p.page);
  try {
    assert.strictEqual(await ev("document.querySelector('main h1').textContent"), "Atelier Terre");
    const vues = await ev("[...document.querySelectorAll('#menu a')].map((a) => a.getAttribute('href'))");
    assert.strictEqual(vues.length, 11, "dix vues et les écarts");
    for (const h of vues) {
      await aller(h);
      assert.ok(await ev("Boolean(document.querySelector('main h1') && document.querySelector('main h1').textContent.trim())"), h);
      assert.doesNotMatch(await ev("document.querySelector('main').innerText"), /\bnull\b|undefined|\[object /, h);
    }
    await aller("#vue=carte");
    assert.match(await ev("document.querySelector('main .vide').textContent"), /prochaine version/);
    await aller("#vue=ecarts");
    assert.match(await ev("document.querySelector('main').innerText"), /Déjà inscrite/);
    assert.deepStrictEqual(erreurs, []);
    assert.deepStrictEqual(requetes.filter((u) => !u.startsWith("file:")), []);
  } finally {
    await s.fermer();
  }
});

test("page : diagramme avec sa lecture en texte, élément surligné par l'adresse, panneau des sources", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const p = page("reservation");
  const { s, ev, aller } = await session(p.page);
  try {
    await aller("#vue=processus&element=us:US-002");
    assert.strictEqual(await ev("document.querySelectorAll('.cadre-diagramme').length"), await ev("document.querySelectorAll('.bloc-lecture').length"));
    assert.strictEqual(await ev("document.querySelectorAll('.noeud').length"), 9);
    assert.match(await ev("document.querySelector('.lecture').textContent"), /Règle : Une réservation demande une place libre/);
    assert.strictEqual(await ev("document.querySelector('.surligne').dataset.id"), "us:US-002");
    await ev("document.querySelector('.noeud-resultat').focus(), document.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', bubbles: true }))");
    assert.strictEqual(await ev("document.getElementById('sources').hidden"), false);
    assert.match(await ev("document.getElementById('sources').innerText"), /SPEC-US-002-reserver\.md · ligne/);
    await ev("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
    assert.strictEqual(await ev("document.getElementById('sources').hidden"), true);
    await s.envoyer("Runtime.evaluate", { expression: "window.PULSE_OVERVIEW.meta.ouvrir = 'us:US-004'; history.replaceState(null, '', location.pathname); PulseOverview.demarrer()" });
    await attendre(200);
    assert.strictEqual(await ev("document.querySelector('main h1').textContent"), "Se connecter");
    await aller("#element=scenario:US-002-1");
    assert.match(await ev("document.querySelector('main').innerText"), /Étant donné le créneau du 12 mars/);
  } finally {
    await s.fermer();
  }
});

test("page : arbre au clavier (flèches, Entrée) et visite guidée (Suivant, Quitter)", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const p = page("reservation");
  const { s, ev, aller } = await session(p.page);
  const touche = (key) => ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true }))`);
  try {
    await aller("#vue=arborescence");
    await ev("document.querySelector('[role=treeitem][tabindex=\"0\"]').focus()");
    assert.strictEqual(await ev("document.activeElement.dataset.id"), "groupe:ateliers");
    await touche("ArrowDown");
    assert.strictEqual(await ev("document.activeElement.dataset.id"), "us:US-001");
    await touche("ArrowRight");
    assert.strictEqual(await ev("document.activeElement.getAttribute('aria-expanded')"), "true");
    await touche("ArrowRight");
    assert.match(await ev("document.activeElement.dataset.id"), /^critere:US-001-1$/);
    await touche("Enter");
    await attendre(150);
    assert.match(await ev("location.hash"), /vue=fiche&element=critere%3AUS-001-1/);
    await aller("#vue=visite");
    await attendre(200);
    assert.match(await ev("document.getElementById('visite').innerText"), /Étape 1 sur \d+/);
    assert.match(await ev("location.hash"), /us%3AUS-004/, "le parcours commence par US-004");
    await ev("[...document.querySelectorAll('#visite button')].find((b) => b.textContent === 'Suivant').click()");
    await attendre(200);
    assert.match(await ev("document.getElementById('visite').innerText"), /Étape 2 sur/);
    await ev("[...document.querySelectorAll('#visite button')].find((b) => b.textContent === 'Quitter la visite').click()");
    await attendre(150);
    assert.strictEqual(await ev("document.getElementById('visite').hidden"), true);
  } finally {
    await s.fermer();
  }
});

test("page : petit écran, lecture en texte affichée d'office ; projet sans fonctionnalité, états vides", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const p = page("reservation");
  const { s, ev, aller } = await session(p.page);
  try {
    await s.envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await aller("#vue=processus&element=us:US-001");
    assert.notStrictEqual(await ev("getComputedStyle(document.querySelector('.lecture')).display"), "none");
  } finally {
    await s.fermer();
  }
  const vide = page("idee-seule");
  const v = await session(vide.page);
  try {
    assert.strictEqual(await v.ev("document.querySelector('main h1').textContent"), "Potager partagé");
    for (const h of ["#vue=arborescence", "#vue=processus", "#vue=visite", "#vue=donnees"]) {
      await v.aller(h);
      assert.ok(await v.ev("Boolean(document.querySelector('main .vide'))"), h);
    }
    assert.deepStrictEqual(v.erreurs, []);
  } finally {
    await v.s.fermer();
  }
});

test("page : pendant la rédaction, la page relit ses données et garde la vue ouverte", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const p = page("reservation");
  const fichier = path.join(p.dossier, "donnees", "donnees.js");
  const donnees = { meta: { ...p.inventaire.meta, etat: "redaction" }, inventaire: p.inventaire.elements, vues: [] };
  fs.writeFileSync(fichier, texteDonnees(donnees));
  const { s, ev, aller } = await session(p.page);
  try {
    await aller("#vue=processus&element=us:US-002");
    assert.strictEqual(await ev("document.getElementById('bandeau-redaction').hidden"), false);
    const us = donnees.inventaire.find((e) => e.id === "us:US-002");
    us.titre = "Réserver une place";
    donnees.meta.etat = "fini";
    fs.writeFileSync(fichier, texteDonnees(donnees));
    await attendre(4500);
    assert.match(await ev("document.querySelector('.titre-fiche h2').textContent"), /Réserver une place/);
    assert.match(await ev("location.hash"), /vue=processus/);
    assert.strictEqual(await ev("document.getElementById('bandeau-redaction').hidden"), true);
  } finally {
    await s.fermer();
  }
});
