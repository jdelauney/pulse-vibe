// Tests de la page de la visite dans le navigateur du poste (Chrome, Edge ou Chromium, sans fenêtre) : aucune erreur,
// aucune ressource réseau, vues atteignables, lecture en texte des diagrammes, adresse, arbre au clavier, petit écran,
// mise à jour pendant la rédaction. Passés si aucun navigateur n'est présent (comme capturer.test.js).
// Lancer : node --test plugins/pulse-vibe/tests/overview-page.test.js
"use strict";
require("../../../outils/dossier-jetable");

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
const { ecrireInventaire, ecrireAtomique, dossierVisite, texteDonnees } = require(path.join(RACINE, "scripts", "overview", "construire.js"));
const { valider } = require(path.join(RACINE, "scripts", "overview", "vues.js"));

const navigateur = trouverNavigateur();
const sansNavigateur = navigateur ? false : "aucun navigateur (Chrome, Edge ou Chromium) sur ce poste";
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

// Une valeur qui suit la mise en page (zoom ajusté, place à l'écran) se lit une fois posée : trois lectures égales de suite.
async function posee(lire) {
  let valeur = await lire();
  for (let i = 0, egales = 0; i < 100 && egales < 3; i++) {
    await attendre(50);
    const suivante = await lire();
    egales = suivante === valeur ? egales + 1 : 0;
    valeur = suivante;
  }
  return valeur;
}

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
  // Une condition s'attend jusqu'à ce qu'elle soit vraie, 15 s au plus : sous charge, une durée fixe ne suffit pas toujours.
  // Rend la dernière valeur lue, à vérifier par assert.
  const jusqua = async (expression, ms = 15000) => {
    const fin = Date.now() + ms;
    for (;;) {
      const valeur = await ev(expression);
      if (valeur || Date.now() > fin) return valeur;
      await attendre(50);
    }
  };
  const adresse = "file:///" + fichier.replace(/\\/g, "/").replace(/^\//, "");
  // Les schémas Mermaid se dessinent après l'affichage de la vue : on attend chacun (dessin ou phrase de repli).
  const schemasPrets = async () => {
    for (let i = 0; i < 150 && !(await ev("[...document.querySelectorAll('.schema-mermaid')].every((c) => c.querySelector('svg, .vide'))")); i++) await attendre(100);
  };
  const aller = async (hash) => {
    // La page a fini de traiter le changement d'adresse (son écouteur, posé avant celui-ci) quand la promesse se résout.
    await ev(`new Promise((r) => { const avant = location.href; addEventListener('hashchange', () => setTimeout(r, 0), { once: true }); location.hash = ${JSON.stringify(hash)}; if (location.href === avant) r(); })`);
    await attendre(150);
    await schemasPrets();
  };
  // Machine lente : on attend l'affichage de la première vue, pas une durée fixe. La marque écarte la page d'avant un rechargement.
  const charger = async (methode, options) => {
    await ev("window.pageDAvant = true");
    await s.envoyer(methode, options);
    for (let i = 0; i < 300 && !(await ev("!window.pageDAvant && document.readyState === 'complete' && Boolean(document.querySelector('main h1'))")); i++) await attendre(100);
    await schemasPrets();
    await attendre(200);
  };
  await charger("Page.navigate", { url: adresse });
  return { s, ev, aller, erreurs, requetes, adresse, schemasPrets, jusqua, recharger: () => charger("Page.reload", {}) };
}

test("page : réservation, aucune erreur ni ressource réseau, chaque vue du menu s'affiche", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const p = page("reservation");
  const { s, ev, aller, erreurs, requetes } = await session(p.page);
  try {
    assert.strictEqual(await ev("document.querySelector('main h1').textContent"), "Atelier Terre");
    const vues = await ev("[...document.querySelectorAll('#menu a')].map((a) => a.getAttribute('href'))");
    assert.strictEqual(vues.length, 23, "vingt-trois vues au menu");
    for (const h of vues) {
      await aller(h);
      assert.ok(await ev("Boolean(document.querySelector('main h1') && document.querySelector('main h1').textContent.trim())"), h);
      assert.doesNotMatch(await ev("document.querySelector('main').innerText"), /\bnull\b|undefined|\[object /, h);
    }
    assert.doesNotMatch(await ev("document.getElementById('pied').innerText"), /\bnull\b|undefined/);
    await aller("#vue=carte");
    assert.match(await ev("document.querySelector('main .vide').textContent"), /Pulse rédige cette vue pendant \/pulse:overview/);
    await aller("#vue=classes");
    assert.match(await ev("document.querySelector('main .vide').textContent"), /Aucune classe repérée/);
    await aller("#vue=ecarts");
    assert.match(await ev("document.querySelector('main').innerText"), /Déjà inscrite/);
    assert.deepStrictEqual(erreurs, []);
    assert.deepStrictEqual(requetes.filter((u) => !/^(file|data):/.test(u)), []);
  } finally {
    await s.fermer();
  }
});

test("page : diagramme avec sa lecture en texte, élément surligné par l'adresse, panneau des sources", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const p = page("reservation");
  const { s, ev, aller, jusqua } = await session(p.page);
  try {
    await s.envoyer("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await aller("#vue=processus&element=us:US-002");
    assert.strictEqual(await ev("document.querySelectorAll('.cadre-diagramme').length"), await ev("document.querySelectorAll('.bloc-lecture').length"));
    assert.strictEqual(await ev("document.querySelectorAll('.schema-noeud').length"), 9, "chaque nœud de l'organigramme Mermaid est cliquable");
    assert.strictEqual(await ev("getComputedStyle(document.querySelector('.choix-lateral')).position"), "sticky", "le choix de la fonctionnalité reste à gauche");
    assert.ok(!(await ev("Boolean(document.querySelector('.laterale-aide'))")), "plus d'aide en bas du menu");
    // Navigation : hauteur entre 20 % et 50 % de la fenêtre, boutons, molette, glisser sans ouvrir de fiche.
    const hauteur = await ev("document.querySelector('.schema-vue').clientHeight / innerHeight");
    assert.ok(hauteur >= 0.2 - 0.01 && hauteur <= 0.5 + 0.01, "hauteur du schéma : " + hauteur);
    const zoom = () => ev("document.querySelector('.niveau-zoom').textContent");
    const avant = await posee(zoom);
    await ev("document.querySelector('.bouton-schema[aria-label=\"Zoom avant\"]').click()");
    assert.notStrictEqual(await zoom(), avant, "zoom avant");
    await ev("document.querySelector('.bouton-schema[aria-label^=\"Ajuster\"]').click()");
    assert.ok(Math.abs(parseInt(await posee(zoom)) - parseInt(avant)) <= 2, "ajuster revient à la place (une barre de défilement peut changer la largeur d'un point)");
    // La page peut encore défiler vers le schéma : attendre que sa place ne bouge plus avant de viser.
    const place = () => ev("JSON.stringify(document.querySelector('.schema-vue').getBoundingClientRect())");
    const zone = JSON.parse(await posee(place));
    await s.envoyer("Input.dispatchMouseEvent", { type: "mouseWheel", x: zone.x + zone.width / 2, y: zone.y + zone.height / 2, deltaX: 0, deltaY: -300 });
    const changer = async (lire, ancien) => { for (let i = 0; i < 300 && (await lire()) === ancien; i++) await attendre(50); return lire(); };
    assert.notStrictEqual(await changer(zoom, avant), avant, "la molette zoome");
    const position = () => ev("document.querySelector('.schema-vue svg').style.transform");
    const depart = await posee(position);
    const centre = JSON.parse(await posee(place));
    const [x, y] = [centre.x + centre.width / 2, centre.y + centre.height / 2];
    await s.envoyer("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await s.envoyer("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + 10, y: y + 5, button: "left", buttons: 1 });
    await s.envoyer("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + 60, y: y + 30, button: "left", buttons: 1 });
    await s.envoyer("Input.dispatchMouseEvent", { type: "mouseReleased", x: x + 60, y: y + 30, button: "left", clickCount: 1 });
    assert.notStrictEqual(await changer(position, depart), depart, "glisser déplace le schéma");
    assert.match(await ev("location.hash"), /vue=processus/, "un glissé n'ouvre aucune fiche");
    // Plein écran : le cadre prend toute la fenêtre, Échap en sort.
    await ev("document.querySelector('.bouton-plein-ecran').click()");
    assert.ok(await jusqua("Boolean(document.querySelector('.schema-mermaid.plein-ecran'))"), "plein écran");
    assert.ok(await jusqua("document.querySelector('.schema-vue').clientHeight / innerHeight > 0.8"), "la zone du dessin prend presque toute la hauteur");
    assert.strictEqual(await ev("document.querySelector('.bouton-plein-ecran').getAttribute('aria-pressed')"), "true");
    // Plein écran du navigateur : il en sort par son bouton (Échap y est géré par le navigateur, pas par la page) ;
    // plein écran de repli (cadre étendu) : Échap.
    if (await ev("Boolean(document.fullscreenElement)")) await ev("document.querySelector('.bouton-plein-ecran').click()");
    else await ev("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
    assert.ok(await jusqua("!document.querySelector('.schema-mermaid.plein-ecran')"), "sortie du plein écran");
    await ev("document.querySelector('.bouton-schema[aria-label^=\"Ajuster\"]').click()");
    assert.match(await ev("document.querySelector('.lecture').textContent"), /Règle : Une réservation demande une place libre/);
    assert.strictEqual(await ev("document.querySelector('.surligne').dataset.id"), "us:US-002");
    await ev("document.querySelector('.sorte-resultat').focus(), document.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', bubbles: true }))");
    assert.strictEqual(await ev("document.getElementById('sources').hidden"), false);
    assert.match(await ev("document.getElementById('sources').innerText"), /SPEC-US-002-reserver\.md · ligne/);
    await ev("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
    assert.strictEqual(await ev("document.getElementById('sources').hidden"), true);
    await s.envoyer("Runtime.evaluate", { expression: "window.PULSE_OVERVIEW.meta.ouvrir = 'us:US-004'; history.replaceState(null, '', location.pathname); PulseOverview.demarrer()" });
    assert.ok(await jusqua("document.querySelector('main h1').textContent === 'Se connecter'"), "la page s'ouvre sur la fonctionnalité demandée");
    await aller("#element=scenario:US-002-1");
    assert.match(await ev("document.querySelector('main').innerText"), /Étant donné le créneau du 12 mars/);
  } finally {
    await s.fermer();
  }
});

test("page : arbre au clavier (flèches, Entrée) et visite guidée (Suivant, Quitter)", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const p = page("reservation");
  const { s, ev, aller, jusqua } = await session(p.page);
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
    assert.ok(await jusqua("/vue=fiche&element=critere%3AUS-001-1/.test(location.hash)"), "Entrée ouvre la fiche");
    await aller("#vue=visite");
    assert.ok(await jusqua("/Étape 1 sur \\d+/.test(document.getElementById('visite').innerText)"), "première étape");
    assert.match(await ev("location.hash"), /us%3AUS-004/, "le parcours commence par US-004");
    await ev("[...document.querySelectorAll('#visite button')].find((b) => b.textContent === 'Suivant').click()");
    assert.ok(await jusqua("/Étape 2 sur/.test(document.getElementById('visite').innerText)"), "Suivant");
    await ev("[...document.querySelectorAll('#visite button')].find((b) => b.textContent === 'Quitter la visite').click()");
    assert.ok(await jusqua("document.getElementById('visite').hidden"), "Quitter ferme la visite");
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
  ecrireAtomique(fichier, texteDonnees(donnees));
  const { s, ev, aller, jusqua } = await session(p.page);
  try {
    await aller("#vue=processus&element=us:US-002");
    assert.strictEqual(await ev("document.getElementById('bandeau-redaction').hidden"), false);
    const us = donnees.inventaire.find((e) => e.id === "us:US-002");
    us.titre = "Réserver une place";
    donnees.meta.etat = "fini";
    // Écrit comme le fait construire.js : la page, qui relit ce fichier toutes les 3 s, ne le lit jamais à moitié.
    ecrireAtomique(fichier, texteDonnees(donnees));
    assert.ok(await jusqua("/Réserver une place/.test((document.querySelector('.titre-fiche h2') || {}).textContent)", 30000), "le nouveau titre s'affiche");
    assert.match(await ev("location.hash"), /vue=processus/);
    assert.ok(await jusqua("document.getElementById('bandeau-redaction').hidden"), "le bandeau de rédaction disparaît");
  } finally {
    await s.fermer();
  }
});

test("page : vues rédigées par Pulse (carte, cycle, séquence, trajet, processus, fiche, visites), sources, à revoir, petit écran", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-page-vues-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  const inv = new Collecte(d).lancer().toJSON();
  // Une table et une action, comme les relèverait le module d'un pack : le trajet et la séquence y renvoient.
  inv.elements.push(
    { id: "table:reservations", type: "table", titre: "reservations", niveau: "repere", sources: [{ chemin: "src/db/reservations.table.ts", ligne: 3 }], details: { colonnes: [] } },
    { id: "action:reserver", type: "action", titre: "Réserver", niveau: "repere", sources: [{ chemin: "src/features/reservations/actions/reserver.action.ts", ligne: 5 }] });
  const dossier = dossierVisite(d).dossier;
  ecrireInventaire(dossier, inv);
  const brouillon = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "overview", "brouillon-reservation.json"), "utf8"));
  const lireLignes = (x) => (fs.existsSync(path.join(d, x)) ? fs.readFileSync(path.join(d, x), "utf8").split(/\r?\n/) : null);
  const r = valider(brouillon, { inventaire: new Map(inv.elements.map((e) => [e.id, e])), lireLignes });
  assert.deepStrictEqual(r.refus, []);
  const visite = r.vues.find((v) => v.type === "visite");
  // Le trajet et la seconde visite sont posés tels quels : la page ne revalide pas (le fixture n'a pas de champ saisi).
  const vues = r.vues.concat(
    { type: "trajet", id: "trajet:reservation", titre: "Une réservation", champ: "objet:reservation", etapes: [
      { role: "formulaire", libelle: "Le client choisit un créneau", niveau: "decrit", sources: [{ id: "acteur:client" }] },
      { role: "regles", libelle: "Pulse vérifie qu'il reste une place", niveau: "decrit", prevu: true, sources: [{ id: "regle:US-002-R1" }] },
      { role: "base", libelle: "La réservation est gardée", niveau: "decrit", sources: [{ id: "objet:reservation" }, { id: "table:reservations" }] }] },
    { ...visite, id: "visite:carte", titre: "Voir les parties", etapes: [{ ...visite.etapes[0], vue: "carte" }, { ...visite.etapes[1], vue: "trajet" }, visite.etapes[2]] });
  vues.find((v) => v.type === "carte").aRevoir = true;
  vues.find((v) => v.type === "cycle").etats.push({ id: "annulee", libelle: "Annulée", niveau: "decrit", sources: [{ id: "objet:reservation" }] });
  vues.find((v) => v.type === "sequence").messages[0].sources.push({ id: "action:reserver" });
  fs.writeFileSync(path.join(dossier, "donnees", "vues.json"), JSON.stringify({ vues }));
  const p = construire(d);
  const { s, ev, aller, erreurs, jusqua } = await session(p.page);
  const texte = () => ev("document.querySelector('main').innerText");
  try {
    assert.deepStrictEqual(await ev("[...document.querySelectorAll('#menu a.indisponible')].map((a) => a.getAttribute('href'))"), ["#vue=classes", "#vue=dependances", "#vue=atlas", "#vue=matrice", "#vue=tuiles", "#vue=decisions", "#vue=impact"]);
    await aller("#vue=carte");
    assert.strictEqual(await ev("document.querySelectorAll('.zone-carte').length"), 4);
    assert.match(await texte(), /Les clients[\s\S]*reçoit sa confirmation par e-mail/);
    assert.ok(await ev("Boolean(document.querySelector('.a-revoir'))"), "carte à revoir : bandeau");
    await ev("document.querySelector('.noeud-carte').focus(), document.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', bubbles: true }))");
    assert.match(await ev("document.getElementById('sources').innerText"), /rédigé par Pulse[\s\S]*Pulse a écrit cette phrase à partir de/);
    assert.ok(await ev("Boolean(document.querySelector('#sources a[href^=\"#vue=fiche&element=acteur\"]'))"), "une source de l'inventaire mène à sa fiche");
    await aller("#vue=cycle");
    assert.strictEqual(await ev("document.querySelectorAll('.noeud-etat').length"), 3);
    assert.match(await texte(), /L'état « Annulée » n'a aucun passage décrit/);
    assert.match(await ev("document.querySelector('.lecture').textContent"), /Annulée[\s\S]*On ne sait pas encore ce qui fait entrer dans cet état ni en sortir/);
    assert.match(await ev("document.querySelector('.lecture').textContent"), /Demandée → Confirmée : Une place est libre/);
    assert.ok(!(await ev("Boolean(document.querySelector('.a-revoir'))")));
    await aller("#vue=sequence");
    assert.strictEqual(await ev("document.querySelectorAll('.sequence .schema-mermaid svg .messageLine0, .sequence .schema-mermaid svg .messageLine1').length"), 3, "trois messages dessinés par Mermaid");
    assert.strictEqual(await ev("document.querySelector('.sequence .schema-mermaid').schema.source.split('-->>').length - 1"), 1, "un message prévu, en pointillés");
    assert.match(await texte(), /L'écran → Les règles : vérifie qu'il reste une place/);
    assert.strictEqual(await ev("document.querySelector('.liste-sequence li a.lien-etape').getAttribute('href')"), "#vue=fiche&element=action%3Areserver");
    await aller("#vue=trajet");
    assert.strictEqual(await ev("document.querySelectorAll('.etape-trajet').length"), 3);
    assert.strictEqual(await ev("document.querySelectorAll('.etape-trajet.prevu .mention-prevu').length"), 1);
    assert.strictEqual(await ev("document.querySelector('.etape-trajet:last-child .lien-etape a').getAttribute('href')"), "#vue=donnees&element=table%3Areservations");
    await aller("#vue=processus&element=us:US-002");
    assert.match(await texte(), /Ce qui s'enchaîne[\s\S]*Si le créneau est plein, le client peut en choisir un autre/);
    assert.strictEqual(await ev("document.querySelector('.schema-mermaid').schema.source.split('-.->').length - 1"), 1, "l'enchaînement prévu en pointillés");
    await aller("#element=us:US-002");
    assert.match(await texte(), /La règle qui compte le plus\s*On ne réserve qu'un créneau qui a encore une place/);
    assert.match(await texte(), /Voir le cycle de vie : Une réservation/);
    await aller("#vue=visite");
    assert.match(await texte(), /Choisissez une visite[\s\S]*Suivre une réservation \(3 étapes\)[\s\S]*Voir les parties/);
    await aller("#vue=visite&element=visite:carte");
    assert.ok(await jusqua("/Étape 1 sur 3 · Voici la fonctionnalité Réserver/.test(document.getElementById('visite').innerText)"), "la visite choisie démarre");
    assert.ok(await jusqua("/vue=carte/.test(location.hash)"), "sur la carte");
    await s.envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await aller("#vue=sequence");
    assert.strictEqual(await ev("getComputedStyle(document.querySelector('.sequence')).display"), "none");
    assert.strictEqual(await ev("document.querySelectorAll('.liste-sequence li').length"), 3);
    assert.ok(await ev("document.documentElement.scrollWidth <= 390"), "aucun défilement horizontal sur la séquence");
    await aller("#vue=carte");
    assert.ok(await ev("document.documentElement.scrollWidth <= 390"), "aucun défilement horizontal sur la carte");
    assert.deepStrictEqual(erreurs, []);
  } finally {
    await s.fermer();
  }
});

// Un faux module de pack : trois tables reliées, une table technique, une action et un écran rattachés à US-002.
const MODULE_PACK = `
const col = (nom, type, o = {}) => ({ nom, type, obligatoire: true, ...o });
exports.collecter = () => ({
  elements: [
    { id: "table:creneaux", type: "table", titre: "creneaux", niveau: "repere", sources: [{ chemin: "src/db/ateliers/creneau.table.ts", ligne: 4 }], liens: ["objet:creneau"],
      details: { colonnes: [col("id", "identifiant", { cle: true, technique: true }), col("places", "nombre entier")], liensTables: [] } },
    { id: "table:reservations", type: "table", titre: "reservations", niveau: "repere", sources: [{ chemin: "src/db/ateliers/reservation.table.ts", ligne: 3 }],
      details: { colonnes: [col("creneau_id", "identifiant", { vers: "creneaux" }), col("statut", "choix parmi une liste", { choix: ["en_attente", "confirmee"] }), col("note", "texte", { obligatoire: false })],
        liensTables: [{ vers: "table:creneaux", colonnes: ["creneau_id"], multiplicite: "plusieurs-vers-un", obligatoire: true, suppression: "cascade" }],
        index: [{ nom: "reservations_creneau_statut_idx", colonnes: ["creneau_id", "statut"] }] } },
    { id: "table:profils", type: "table", titre: "profils", niveau: "a-confirmer", raison: "Table déclarée dans le code, absente du dernier instantané : lancez npm run db:generate pour mettre l'instantané à jour.", sources: [{ chemin: "src/db/compte/profil.table.ts" }],
      details: { colonnes: [], liensTables: [{ vers: "table:reservations", colonnes: ["reservation_id"], multiplicite: "un-vers-un", obligatoire: false }] } },
    { id: "table:session", type: "table", titre: "session", niveau: "repere", sources: [{ chemin: "src/db/compte/auth.table.ts" }], details: { technique: true, colonnes: [] } },
    { id: "action:reserver", type: "action", titre: "Réserver", niveau: "repere", sources: [{ chemin: "src/features/ateliers/actions/reserver.action.ts", ligne: 5 }], details: { acces: "une personne connectée" },
      relations: [{ vers: "table:reservations", nature: "ecrit" }] },
  ],
  fichiers: { "src/core/reservations/__tests__/reserver.test.ts": ["src/features/ateliers/actions/reserver.action.ts"] },
});
`;

test("page : base de données du pack (schéma, multiplicités, lecture en texte, tables techniques), fiche d'une action", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-page-pack-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  const mod = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-module-")), "index.js");
  fs.writeFileSync(mod, MODULE_PACK);
  ecrireInventaire(dossierVisite(d).dossier, new Collecte(d, { pack: mod }).lancer().toJSON());
  const p = construire(d);
  const { s, ev, aller, erreurs, schemasPrets, jusqua } = await session(p.page);
  try {
    await aller("#vue=donnees");
    assert.strictEqual(await ev("document.querySelectorAll('.noeud-table').length"), 4, "toutes les tables dessinées");
    assert.strictEqual(await ev("document.querySelectorAll('.noeud-table.table-technique').length"), 1, "la table technique en pointillés");
    assert.strictEqual(await ev("document.querySelectorAll('.cadre-diagramme').length"), 1);
    assert.match(await ev("document.querySelector('.noeud-table[data-id=\"table:creneaux\"]').textContent"), /Créneau/, "nom pris dans le glossaire");
    const source = await ev("document.querySelector('.schema-mermaid').schema.source");
    assert.match(source, /^erDiagram/);
    assert.match(source, / \|\|--o\{ /, "plusieurs vers un, obligatoire");
    assert.match(source, / \|o--o\| /, "un vers un, facultatif");
    assert.match(source, /creneau_id FK "index avec statut"/, "clé de renvoi et index notés sur la colonne");
    assert.match(source, /id PK/, "identifiant noté");
    assert.match(await ev("document.querySelector('.noeud-table[data-id=\"table:reservations\"] title').textContent"), /peut en avoir plusieurs/, "la multiplicité en mots au survol");
    await ev("document.querySelector('.noeud-table[data-id=\"table:creneaux\"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))");
    assert.match(await ev("location.hash"), /vue=fiche&element=table%3Acreneaux|element=table:creneaux/, "Entrée sur une table ouvre sa fiche");
    await aller("#vue=donnees");
    await ev("document.getElementById('bouton-theme').click()");
    await attendre(150);
    await schemasPrets();
    assert.ok(await jusqua("document.querySelectorAll('.noeud-table').length === 4"), "le schéma redessiné au changement de thème garde ses tables cliquables");
    await ev("document.getElementById('bouton-theme').click()");
    await schemasPrets();
    await ev("document.querySelector('.bouton-lecture').click()");
    const lecture = await ev("document.querySelector('.lecture').innerText");
    assert.match(lecture, /Chaque ligne de « reservations » renvoie à une seule ligne de « Créneau » ; une ligne de « Créneau » peut en avoir plusieurs dans « reservations »\. Supprimer la ligne de « Créneau » supprime aussi les siennes\./);
    assert.match(lecture, /statut \(choix : en_attente, confirmee\)/);
    assert.match(lecture, /note \(texte, facultatif\)/);
    assert.match(await ev("document.querySelector('main').innerText"), /npm run db:generate/);
    assert.match(lecture, /Recherche rapide par creneau_id \+ statut\./, "index en mots");
    assert.match(lecture, /session : .*Table technique, posée par la connexion\./);
    await aller("#vue=fiche&element=table%3Areservations");
    assert.match(await ev("document.querySelector('main').innerText"), /Index\s+Recherche rapide par creneau_id \+ statut \(reservations_creneau_statut_idx\)/);
    await aller("#vue=fiche&element=action%3Areserver");
    const fiche = await ev("document.querySelector('main').innerText");
    assert.match(fiche, /Qui peut l'utiliser\s+une personne connectée/);
    assert.match(fiche, /Écrit dans reservations/);
    await aller("#vue=fiche&element=us%3AUS-002");
    assert.match(await ev("document.querySelector('main').innerText"), /Dans le code[\s\S]*Réserver · Action/);
    await aller("#vue=fiche&element=table%3Areservations");
    assert.match(await ev("document.querySelector('table.colonnes').innerText"), /creneau_id\s+identifiant, renvoie à « creneaux »\s+oui/);
    assert.deepStrictEqual(erreurs, []);
  } finally {
    await s.fermer();
  }
});

const MODULE_PACK_K = `
const src = (chemin, ligne) => [{ chemin, ligne }];
exports.collecter = () => ({
  elements: [
    { id: "port:ReservationRepository", type: "port", titre: "Reservation repository", sources: src("src/core/ateliers/reservation-repository.port.ts", 3), details: { interface: "ReservationRepository", methodes: ["inserer(donnees)"] } },
    { id: "cas:Reserver", type: "cas", titre: "Réserver", sources: src("src/core/ateliers/use-cases/reserver.use-case.ts", 4), details: { classe: "Reserver", constructeur: ["depot: ReservationRepository"] }, relations: [{ vers: "port:ReservationRepository", nature: "utilise" }] },
    { id: "stockage:DrizzleReservationRepository", type: "stockage", titre: "Reservation", sources: src("src/db/ateliers/reservation.repository.ts", 8), details: { classe: "DrizzleReservationRepository", implemente: ["ReservationRepository"] }, relations: [{ vers: "port:ReservationRepository", nature: "implemente" }] },
    { id: "classe:ErreurService", type: "classe", titre: "Erreur service", sources: src("src/lib/errors/erreur-service.ts", 2), details: { classe: "ErreurService", fourni: true } },
  ],
  dependances: {
    imports: {
      "src/core/ateliers/a.ts": [{ vers: "src/core/ateliers/b.ts", ligne: 1 }],
      "src/core/ateliers/b.ts": [{ vers: "src/core/ateliers/a.ts", ligne: 2 }],
      "src/db/ateliers/reservation.repository.ts": [{ vers: "src/core/ateliers/reservation-repository.port.ts", ligne: 4, types: true }],
      "src/features/ateliers/actions/reserver.action.ts": [{ vers: "src/core/ateliers/use-cases/reserver.use-case.ts", ligne: 3 }, { vers: "src/lib/errors/erreur-service.ts", ligne: 4 }],
    },
    paquets: { "src/core/ateliers/use-cases/reserver.use-case.ts": [{ nom: "drizzle-orm", ligne: 2 }], "src/features/ateliers/actions/reserver.action.ts": [{ nom: "next", ligne: 1 }] },
    groupes: { "src/core/ateliers/a.ts": "src/core/ateliers", "src/core/ateliers/b.ts": "src/core/ateliers", "src/core/ateliers/reservation-repository.port.ts": "src/core/ateliers", "src/core/ateliers/use-cases/reserver.use-case.ts": "src/core/ateliers", "src/db/ateliers/reservation.repository.ts": "src/db/ateliers", "src/features/ateliers/actions/reserver.action.ts": "src/features/ateliers", "src/lib/errors/erreur-service.ts": "src/lib" },
    fourni: ["src/lib/errors/erreur-service.ts"],
    sens: [{ depuis: "src/core/", interdit: [{ paquets: ["drizzle-orm"], libelle: "Drizzle" }] }, { depuis: "src/features/", interdit: [{ dossier: "app/", libelle: "app/" }] }],
  },
  complexite: [{ chemin: "src/features/ateliers/actions/reserver.action.ts", nom: "verifierCreneau", ligne: 12, valeur: 14 }, { chemin: "src/lib/x.ts", nom: "petite", ligne: 1, valeur: 9 }],
});
`;
// Lot I : la complexité de chaque fonction, pour l'atlas.
const MODULE_PACK_I = MODULE_PACK_K.replace('fourni: ["src/lib/errors/erreur-service.ts"],', 'fourni: ["src/lib/errors/erreur-service.ts"], mesures: { "src/features/ateliers/actions/reserver.action.ts": [[14, "verifierCreneau", 12], [3, "reserver", 30]], "src/core/ateliers/a.ts": [2] },');

test("page : classes (bandes, liens, code fourni replié) et dépendances (schéma, boucle pas à pas, sens, complexité)", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-page-k-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  const mod = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-module-")), "index.js");
  fs.writeFileSync(mod, MODULE_PACK_K);
  ecrireInventaire(dossierVisite(d).dossier, new Collecte(d, { pack: mod }).lancer().toJSON());
  const p = construire(d);
  const { s, ev, aller, erreurs } = await session(p.page);
  try {
    await aller("#vue=classes");
    assert.deepStrictEqual(await ev("[...document.querySelectorAll('.bande-classes h2')].map((h) => h.textContent)"), ["Traitements", "Contrats", "Réalisations"]);
    const contrat = await ev("document.querySelector('.carte-classe[data-id=\"port:ReservationRepository\"]').innerText");
    assert.match(contrat, /Réalisé par « Reservation » \(accès aux informations\)/);
    assert.match(contrat, /Reçu par « Réserver »/);
    assert.match(await ev("document.querySelector('main').innerText"), /Code fourni par Pulse \(1\)/);
    assert.strictEqual(await ev("document.querySelectorAll('.bande-classes [data-id=\"classe:ErreurService\"]').length"), 0, "le code fourni reste replié");
    await aller("#vue=dependances");
    assert.strictEqual(await ev("document.querySelectorAll('.schema-mermaid .schema-noeud').length"), 3, "src/lib, fourni, est replié ; chaque partie dessinée par Mermaid est cliquable");
    assert.strictEqual(await ev("document.querySelectorAll('.cadre-diagramme').length"), await ev("document.querySelectorAll('.bloc-lecture').length"));
    await ev("[...document.querySelectorAll('button')].find((b) => b.textContent === 'Suivre la boucle').click()");
    assert.match(await ev("document.querySelector('.etat-boucle').textContent"), /Étape 1 sur 2 : a\.ts importe b\.ts, ligne 1\./);
    await ev("[...document.querySelectorAll('button')].find((b) => b.textContent === 'Suivant').click()");
    assert.match(await ev("document.querySelector('.etat-boucle').textContent"), /Étape 2 sur 2 : b\.ts importe a\.ts, ligne 2\. La boucle revient/);
    assert.strictEqual(await ev("document.querySelectorAll('.etape-boucle.surligne').length"), 1);
    const texte = await ev("document.querySelector('main').innerText");
    assert.match(texte, /reserver\.use-case\.ts · ligne 2 utilise drizzle-orm ; d'après l'architecture, src\/core\/ laisse de côté Drizzle\. à vérifier/);
    assert.doesNotMatch(texte, /reserver\.action\.ts · ligne 1 utilise next/, "next n'est pas laissé de côté par features");
    assert.match(texte, /verifierCreneau : 14 chemins possibles/);
    assert.doesNotMatch(texte, /petite/, "9 chemins : sous le seuil");
    assert.doesNotMatch(texte, /\bnull\b|undefined|\[object /);
    assert.deepStrictEqual(erreurs, []);
  } finally {
    await s.fermer();
  }
});

// Lot E (spec du 2026-12-18) : Ce qui est vérifié, Qui a droit à quoi, Services et réglages, Glossaire, accueil
// (depuis la dernière visite, mise en ligne), pastilles « nouveau ».
const MODULE_PACK_E = `
exports.collecter = () => ({
  elements: [
    { id: "ecran:/creneaux", type: "ecran", titre: "Les créneaux", niveau: "repere", sources: [{ chemin: "src/app/creneaux/page.tsx", ligne: 1 }], details: { adresse: "/creneaux", acces: "tout le monde" } },
    { id: "action:reserver", type: "action", titre: "Réserver", niveau: "repere", sources: [{ chemin: "src/features/ateliers/actions/reserver.action.ts", ligne: 5 }], details: { acces: "une personne connectée" } },
    { id: "reglage:RESEND_API_KEY", type: "reglage", titre: "RESEND_API_KEY", niveau: "repere", sources: [{ chemin: "src/config/env.ts", ligne: 3 }], details: { secret: true, service: "resend" } },
    { id: "reglage:LIMITE", type: "reglage", titre: "LIMITE", niveau: "repere", sources: [{ chemin: "src/config/env.ts", ligne: 4 }], details: { facultatif: true } },
  ],
  fichiers: { "src/core/reservations/__tests__/reserver.test.ts": ["src/features/ateliers/actions/reserver.action.ts"] },
});
`;

test("page : vues du lot E (vérifié, droits, services, glossaire) et accueil (changements, mise en ligne)", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-page-e-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  fs.writeFileSync(path.join(d, "aidd_docs", "tasks", "ateliers", "SMOKE-TEST-US-002-reserver.md"), "# Tester la réservation\n");
  const mod = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-module-e-")), "index.js");
  fs.writeFileSync(mod, MODULE_PACK_E);
  const { dossier } = dossierVisite(d);
  const premier = new Collecte(d).lancer().toJSON();
  ecrireInventaire(dossier, premier);
  ecrireInventaire(dossier, new Collecte(d, { pack: mod }).lancer().toJSON());
  const p = construire(d);
  const { s, ev, aller } = await session(p.page);
  try {
    await aller("#vue=accueil");
    const accueil = await ev("document.querySelector('main').innerText");
    assert.match(accueil, /Depuis votre dernière visite/);
    assert.match(accueil, /Nouveau : .*action/i, "l'action ajoutée par le pack est nouvelle");
    assert.match(accueil, /Mise en ligne[\s\S]*Site en ligne\s+pas encore/);
    await aller("#vue=verifie");
    const verif = await ev("document.querySelector('main').innerText");
    assert.match(verif, /Vérifié par un test : 2/, "deux scénarios automatisés cités par un test");
    assert.match(verif, /Test prévu, pas encore écrit : 1/);
    assert.match(verif, /Fiche de test à la main : Tester la réservation/);
    await aller("#vue=droits");
    assert.strictEqual(await ev("document.querySelector('tr[data-id=\"action:reserver\"] td[aria-label]').getAttribute('aria-label')"), "autorisé : une personne connectée");
    assert.strictEqual(await ev("document.querySelectorAll('.tableau-droits thead th').length"), 4, "écran ou action, tout le monde, une personne connectée, non relevé");
    assert.match(await ev("document.querySelector('tr[data-id=\"action:reserver\"]').innerText"), /nouveau/, "pastille « nouveau »");
    await aller("#vue=services");
    const services = await ev("document.querySelector('main').innerText");
    assert.match(services, /Autres réglages[\s\S]*LIMITE · facultatif/);
    assert.match(services, /RESEND_API_KEY · secret/);
    assert.ok(!/re_/.test(await ev("JSON.stringify(window.PULSE_OVERVIEW.inventaire.filter(e => e.type === 'reglage').map(e => e.details))")));
    await aller("#vue=glossaire");
    assert.match(await ev("document.querySelector('main').innerText"), /Créneau[\s\S]*Apparaît à \d+ endroit/);
    await aller("#vue=fiche&element=us%3AUS-002");
    assert.match(await ev("document.querySelector('main').innerText"), /Test à la main\s+Tester la réservation/);
  } finally {
    await s.fermer();
  }
});

// Lot U (spec du 2026-12-18) : lien VS Code, recherche, filtre par fonctionnalité, export, survol de la base de
// données, suivre une action, notes personnelles, version imprimable.
test("page : outils du lot U (VS Code, recherche, filtre, export, survol, suivre, notes, livret)", { skip: sansNavigateur, timeout: 120000 }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-page-u-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  const mod = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-module-u-")), "index.js");
  fs.writeFileSync(mod, MODULE_PACK);
  ecrireInventaire(dossierVisite(d).dossier, new Collecte(d, { pack: mod }).lancer().toJSON());
  const p = construire(d);
  const { s, ev, aller, schemasPrets, recharger, jusqua } = await session(p.page);
  try {
    await s.envoyer("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    // VS Code : chemin absolu du projet, puis la ligne.
    await aller("#vue=fiche&element=table%3Acreneaux");
    await ev("document.querySelector('.titre-fiche .bouton-sources').click()");
    const href = await ev("document.querySelector('#sources .lien-editeur').getAttribute('href')");
    assert.match(href, /^vscode:\/\/file\/.+\/src\/db\/ateliers\/creneau\.table\.ts:4$/);
    await ev("PulseOverview.fermerSources()");
    // Recherche : Ctrl+K, « reserv », Entrée ouvre la fiche.
    await s.envoyer("Input.dispatchKeyEvent", { type: "keyDown", key: "k", code: "KeyK", modifiers: 2, windowsVirtualKeyCode: 75 });
    assert.ok(await jusqua("!document.getElementById('recherche').hidden"), "Ctrl+K ouvre la recherche");
    await s.envoyer("Input.insertText", { text: "reserv" });
    assert.ok(await jusqua("document.querySelectorAll('#recherche-liste [role=option]').length > 0"));
    const trouves = await ev("[...document.querySelectorAll('#recherche-liste [role=option] strong')].map((x) => x.textContent).join('|')");
    assert.match(trouves, /Réserver/, "l'action trouvée");
    assert.match(trouves, /reservations/i, "la table trouvée");
    await s.envoyer("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    assert.ok(await jusqua("/vue=fiche/.test(location.hash)"), "Entrée ouvre une fiche");
    assert.ok(await ev("document.getElementById('recherche').hidden"));
    // Filtre : US-002 met en avant ses éléments, atténue les autres.
    await aller("#vue=arborescence");
    await ev("PulseOverview.choisirFiltre('us:US-002')");
    assert.ok(await ev("document.querySelectorAll('#contenu .hors-filtre').length > 0"), "des éléments atténués");
    assert.ok(!(await ev("document.querySelector('#contenu [data-id=\"us:US-002\"]').classList.contains('hors-filtre')")), "l'US filtrée reste pleine");
    assert.strictEqual(await ev("document.getElementById('filtre-us').value"), "us:US-002");
    await ev("PulseOverview.choisirFiltre('')");
    assert.strictEqual(await ev("document.querySelectorAll('#contenu .hors-filtre').length"), 0);
    // Export : le SVG d'un schéma, avec son fond.
    await aller("#vue=donnees");
    await schemasPrets();
    const svg = await ev("PulseOverview.texteSvg(document.querySelector('.schema-mermaid'))");
    assert.match(svg, /^<\?xml[\s\S]*<svg[\s\S]*<rect /);
    // Survol : la table sans lien s'atténue quand on survole « reservations ».
    await ev("document.querySelector('.noeud-table[data-id=\"table:reservations\"]').dispatchEvent(new MouseEvent('mouseenter'))");
    assert.ok(await ev("document.querySelector('.noeud-table[data-id=\"table:session\"]').classList.contains('attenue')"), "table non reliée atténuée");
    assert.ok(!(await ev("document.querySelector('.noeud-table[data-id=\"table:creneaux\"]').classList.contains('attenue')")), "table reliée pleine");
    await ev("document.querySelector('.noeud-table[data-id=\"table:reservations\"]').dispatchEvent(new MouseEvent('mouseleave'))");
    assert.strictEqual(await ev("document.querySelectorAll('.schema-mermaid .attenue').length"), 0);
    // Suivre une action : l'action et la table qu'elle écrit, nœuds cliquables.
    await aller("#vue=suivre&element=action%3Areserver");
    await schemasPrets();
    assert.match(await ev("document.querySelector('.schema-mermaid').schema.source"), /Réserver[\s\S]*-->\|"écrit"\|/);
    assert.ok(await ev("Boolean(document.querySelector('.schema-noeud[data-id=\"table:reservations\"]'))"));
    // Notes : gardées dans le navigateur, retrouvées après rechargement, copiables.
    await aller("#vue=fiche&element=table%3Acreneaux");
    await ev("document.querySelector('.bouton-note').click()");
    await ev("(() => { const z = document.querySelector('.zone-note'); z.value = 'Pourquoi des places ?'; z.dispatchEvent(new Event('input')); })()");
    await recharger();
    await aller("#vue=fiche&element=table%3Acreneaux");
    assert.strictEqual(await ev("document.querySelector('.zone-note').value"), "Pourquoi des places ?");
    await aller("#vue=notes");
    assert.match(await ev("document.querySelector('.texte-notes').value"), /creneaux \(Table\) : Pourquoi des places \?/);
    // Livret : ses sections, schémas dessinés.
    await aller("#vue=livret");
    await schemasPrets();
    const sections = await ev("[...document.querySelectorAll('.section-livret')].map((x) => x.dataset.vue).join(',')");
    assert.match(sections, /^accueil,.*fiche,processus.*donnees/);
    assert.ok(await ev("document.querySelectorAll('.section-livret .schema-mermaid svg').length >= 2"));
    // Le processus d'une US prend toute la largeur : son panneau de choix est retiré du livret.
    assert.ok(await ev("[...document.querySelectorAll('.section-livret .schema-mermaid')].every((c) => c.getBoundingClientRect().width > 600)"), "schémas du livret pleine largeur");
  } finally {
    await s.fermer();
  }
});

// Lot I (spec du 2026-12-19) : fiche rapide, amont et aval, chemin, pas à pas, aide des raccourcis.
test("page : interactions du lot I sur les schémas (fiche rapide, aval, chemin, pas à pas, aide)", { skip: sansNavigateur, timeout: 120000 }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-page-i-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  const mod = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-module-i-")), "index.js");
  fs.writeFileSync(mod, MODULE_PACK);
  ecrireInventaire(dossierVisite(d).dossier, new Collecte(d, { pack: mod }).lancer().toJSON());
  const p = construire(d);
  const { s, ev, aller, erreurs, jusqua } = await session(p.page);
  try {
    await s.envoyer("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await aller("#vue=processus");
    assert.ok(await jusqua("document.querySelectorAll('.schema-noeud').length > 2"));
    // R1 : clic sur le départ → fiche rapide ; « Ce qui en découle » allume ses suivants, Échap rétablit.
    await ev("document.querySelector('.schema-noeud.sorte-debut').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
    assert.match(await ev("document.querySelector('.fiche-rapide').innerText"), /En découle[\s\S]*Ce qui en découle \(\d+\)[\s\S]*Ouvrir la fiche/);
    await ev("[...document.querySelectorAll('.fiche-rapide button')].find((b) => b.textContent.startsWith('Ce qui en découle')).click()");
    assert.ok(await ev("document.querySelector('.schema-mermaid svg').classList.contains('graphe-actif')"));
    const allumes = await ev("document.querySelectorAll('.schema-mermaid g.node.allume').length");
    const tous = await ev("document.querySelectorAll('.schema-mermaid g.node').length");
    assert.ok(allumes > 1 && allumes <= tous, "le départ et ce qui en découle sont allumés");
    assert.ok(await ev("document.querySelectorAll('.schema-mermaid path.allume').length >= 1"), "les traits suivis sont allumés");
    assert.match(await ev("document.querySelector('.etat-graphe').innerText"), /Ce qui découle de/);
    await ev("document.querySelector('.schema-noeud.sorte-debut').focus(), document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
    assert.ok(!(await ev("document.querySelector('.schema-mermaid svg').classList.contains('graphe-actif')")), "Échap rétablit le schéma");
    // R2 : chemin du départ à un résultat.
    await ev("document.querySelector('.schema-noeud.sorte-debut').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
    await ev("[...document.querySelectorAll('.fiche-rapide button')].find((b) => b.textContent === 'Chemin vers…').click()");
    assert.match(await ev("document.querySelector('.etat-graphe').innerText"), /choisissez l'arrivée/);
    await ev("document.querySelector('.schema-noeud.sorte-resultat').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
    assert.match(await ev("document.querySelector('.etat-graphe').innerText"), /^Chemin de « .+ » à « .+ »/);
    assert.ok(await ev("document.querySelector('.schema-noeud.sorte-resultat').classList.contains('allume') && document.querySelector('.schema-noeud.sorte-debut').classList.contains('allume')"));
    // R3 : pas à pas.
    await ev("[...document.querySelectorAll('.pas-a-pas button')].find((b) => b.textContent === 'Suivant').click()");
    assert.match(await ev("document.querySelector('.pas-compteur').textContent"), /^Étape 1 sur \d+$/);
    assert.ok(await ev("document.querySelectorAll('.pas-a-pas li.pas-courant').length === 1 && document.querySelectorAll('.schema-mermaid g.node.allume').length >= 2"));
    // Suivre une action : pas à pas aussi.
    await aller("#vue=suivre");
    assert.ok(await jusqua("document.querySelectorAll('.schema-noeud').length > 1"));
    assert.ok(await ev("document.querySelectorAll('.pas-a-pas li').length >= 1"));
    // R4 : aide des raccourcis.
    await ev("document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }))");
    assert.ok(await ev("document.getElementById('aide-raccourcis').open"));
    assert.match(await ev("document.getElementById('aide-raccourcis').innerText"), /Dans un schéma[\s\S]*fiche rapide/);
    await ev("document.getElementById('aide-raccourcis').close()");
    assert.deepStrictEqual(erreurs, []);
  } finally {
    await s.fermer();
  }
});

// Lot I : atlas du code (plan en couches, 3D), matrice des dépendances, carte en tuiles et « Ce qui en dépend ».
test("page : atlas du code (plan en couches, 3D), matrice, tuiles et ce qui en dépend", { skip: sansNavigateur, timeout: 120000 }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-page-atlas-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  const mod = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-module-atlas-")), "index.js");
  fs.writeFileSync(mod, MODULE_PACK_I);
  const inventaire = new Collecte(d, { pack: mod }).lancer().toJSON();
  // R6 : données de l'atlas.
  const a = inventaire.meta.code.dependances.atlas;
  assert.strictEqual(a.fichiers.length, 7);
  assert.ok(a.imports.length >= 4, "imports entre fichiers");
  assert.deepStrictEqual(a.fonctions.map(([, v]) => v).sort((x, y) => x - y), [2, 3, 14]);
  ecrireInventaire(dossierVisite(d).dossier, inventaire);
  const p = construire(d);
  const { s, ev, aller, erreurs, jusqua } = await session(p.page);
  try {
    await s.envoyer("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    // R5 : ce qui dépend d'un contrat.
    await aller("#vue=fiche&element=port%3AReservationRepository");
    assert.match(await ev("document.querySelector('main').innerText"), /Ce qui en dépend[\s\S]*Réserver · Traitement/);
    // R7 : plan en couches (une carte par partie, le code fourni replié en une carte).
    await aller("#vue=atlas");
    await jusqua("document.querySelectorAll('.plan-carte').length");
    assert.strictEqual(await ev("document.querySelectorAll('.plan-carte').length"), 4, "trois parties et le code fourni replié");
    assert.strictEqual(await ev("document.querySelectorAll('.plan-resume').length"), 1);
    assert.ok(await ev("document.querySelectorAll('.plan-fleche').length") >= 1, "une flèche par paire de parties");
    assert.match(await ev("document.querySelector('.atlas-legende').innerText"), /Bande[\s\S]*Carte[\s\S]*Flèche orange[\s\S]*Tuiles[\s\S]*Métier/);
    await ev("document.querySelector('.plan-carte[data-partie=\"src/core/ateliers\"]').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))");
    assert.ok(await ev("document.querySelector('.atlas-plan').classList.contains('atlas-actif') && document.querySelectorAll('.plan-fleche.allume').length >= 1"), "le survol allume les flèches de la partie");
    await ev("document.querySelector('.plan-carte[data-partie=\"src/core/ateliers\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
    assert.match(await ev("document.querySelector('.atlas-detail').innerText"), /Partie choisie[\s\S]*4 fichiers[\s\S]*Tout réafficher/);
    await jusqua("document.querySelectorAll('.plan-tuile').length");
    assert.strictEqual(await ev("document.querySelectorAll('.plan-tuile').length"), 4, "la carte choisie montre ses fichiers en tuiles");
    // Une tuile de fichier compliqué : son infobulle donne la fonction, son nom et ses chemins.
    await ev("document.querySelector('.plan-carte[data-partie=\"src/features/ateliers\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
    await jusqua("document.querySelectorAll('.plan-tuile[data-partie=\"src/features/ateliers\"]').length");
    assert.match(await ev("(() => { const t = [...document.querySelectorAll('.plan-tuile')].find((g) => g.querySelector('circle')); t.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 10, clientY: 10 })); return document.querySelector('.atlas-bulle').innerText; })()"), /verifierCreneau : 14 chemins/);
    assert.match(await ev("document.querySelector('.atlas-panneau').innerText"), /Boucles d'imports/);
    assert.strictEqual(await ev("document.querySelectorAll('.atlas-tableau tbody tr').length"), 4, "une ligne par partie");
    // Le code fourni se déplie.
    await ev("[...document.querySelectorAll('.atlas-detail button')].find((b) => b.textContent === 'Tout réafficher').click()");
    assert.ok(await jusqua("Boolean(document.querySelector('.plan-resume')) && !document.querySelector('.plan-tuile')"), "tout réaffiché");
    await ev("document.querySelector('.plan-resume').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
    await jusqua("!document.querySelector('.plan-resume')");
    assert.ok(await ev("!!document.querySelector('.plan-carte[data-partie=\"src/lib\"]')"), "le code fourni déplié montre ses parties");
    // Matrice des dépendances : une ligne par partie, une case cliquée liste ses fichiers.
    await aller("#vue=matrice");
    assert.strictEqual(await ev("document.querySelectorAll('.matrice tbody tr').length"), 4);
    await ev("document.querySelector('.matrice td:not(.diagonale) button').click()");
    assert.match(await ev("document.querySelector('.matrice-detail').innerText"), /utilise[\s\S]*import[\s\S]*→/);
    // Carte en tuiles : une tuile par fichier, bord orange pour le fichier compliqué, clic : son détail.
    await aller("#vue=tuiles");
    await jusqua("document.querySelectorAll('.tuile').length");
    assert.strictEqual(await ev("document.querySelectorAll('.tuile').length"), a.fichiers.length);
    assert.strictEqual(await ev("document.querySelectorAll('.tuile circle').length"), 1, "un fichier avec une fonction à plus de 10 chemins");
    await ev("document.querySelector('.tuile').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
    assert.match(await ev("document.querySelector('.atlas-detail').innerText"), /Fichier choisi/);
    // R8 : atlas 3D dessiné, le glissé le fait tourner.
    await aller("#vue=atlas&element=3d");
    assert.ok(await jusqua("(() => { const t = document.querySelector('.atlas-toile'); if (!t || !t.width || !t.height) return false; const px = t.getContext('2d').getImageData(0, 0, t.width, t.height).data; for (let i = 3; i < px.length; i += 4) if (px[i]) return true; return false; })()"), "le canvas est dessiné");
    const avant = await ev("document.querySelector('.atlas-toile').etat.lacet");
    await ev("(() => { const t = document.querySelector('.atlas-toile'); const r = t.getBoundingClientRect(); const o = { bubbles: true, pointerId: 1, clientX: r.left + 100, clientY: r.top + 100 }; t.dispatchEvent(new PointerEvent('pointerdown', o)); t.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: r.left + 200 })); t.dispatchEvent(new PointerEvent('pointerup', { ...o, clientX: r.left + 200 })); })()");
    assert.notStrictEqual(await ev("document.querySelector('.atlas-toile').etat.lacet"), avant);
    assert.deepStrictEqual(erreurs, []);
  } finally {
    await s.fermer();
  }
});

// Lots « pourquoi » et « impact » (spec du 2026-12-21).
test("page : décisions et pièges, « Pourquoi c'est comme ça » dans la fiche, ce que vos changements touchent", { skip: sansNavigateur, timeout: 90000 }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-page-pourquoi-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  fs.writeFileSync(path.join(d, "aidd_docs", "memory", "technical.md"), "## Décisions techniques\n\n- 2026-01-05 · Un client réserve une place à la fois. Pourquoi : les groupes appellent. (US-002)\n- 2026-01-06 · Aucun compte pour consulter. Pourquoi : plus simple.\n");
  const mod = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-module-pourquoi-")), "index.js");
  fs.writeFileSync(mod, MODULE_PACK_E);
  const inventaire = new Collecte(d, { pack: mod }).lancer().toJSON();
  inventaire.meta.impact = { origine: "travail", fichiers: ["src/features/ateliers/actions/reserver.action.ts"], changes: ["action:reserver"], atteints: [{ id: "ecran:/creneaux", pas: 2 }], reessayer: ["ecran:/creneaux"], tests: [{ chemin: "e2e/reserver.spec.ts", modifie: false }], bilan: "partiel", raison: "src/x.ts (absent du projet)" };
  ecrireInventaire(dossierVisite(d).dossier, inventaire);
  const { s, ev, aller, erreurs } = await session(construire(d).page);
  const texte = () => ev("document.querySelector('main').innerText");
  try {
    await aller("#vue=decisions");
    assert.match(await texte(), /Les décisions \(2\)[\s\S]*Aucun compte pour consulter[\s\S]*Un client réserve une place à la fois[\s\S]*Pourquoi : les groupes appellent\.[\s\S]*5 janvier 2026/, "la plus récente d'abord");
    await aller("#vue=fiche&element=us%3AUS-002");
    assert.match(await texte(), /Pourquoi c'est comme ça[\s\S]*Un client réserve une place à la fois · Décision/);
    assert.doesNotMatch(await texte(), /Aucun compte pour consulter/, "une décision sans ancrage reste dans la vue générale");
    await aller("#vue=fiche&element=us%3AUS-001");
    assert.doesNotMatch(await texte(), /Pourquoi c'est comme ça/);
    await aller("#vue=impact");
    assert.match(await texte(), /pas encore enregistrés[\s\S]*Calcul incomplet[\s\S]*À réessayer vous-même \(1\)[\s\S]*Les créneaux · Écran · \/creneaux[\s\S]*à 2 pas[\s\S]*e2e\/reserver\.spec\.ts · inchangé/);
    assert.deepStrictEqual(erreurs, []);
  } finally {
    await s.fermer();
  }
});
