#!/usr/bin/env node
// Pulse – l'écran d'une application en marche mesuré à plusieurs largeurs (`pulse-aidd ecran mesurer`), pour le verifier.
//
//   pulse-aidd ecran mesurer <adresse http(s)> [--largeurs 1280,768,375] [--prefixe <chemin sans extension>]
//   pulse-aidd ecran mesurer <adresse>[,<adresse>…] --complet …   la page entière et tous les contrôles du rendu (ecran-complet.js)
//
// Pour chaque largeur : la page ouverte dans le navigateur du poste (scripts/navigateur.js, sans fenêtre), une capture
// du premier écran (<prefixe>-<largeur>.png ; par défaut dans le dossier temporaire), et les mesures reprises du relevé
// des maquettes (capturer.js) qui valent pour une vraie application : page plus large que l'écran 🔴, champ sans
// étiquette 🔴, cible tactile sous 44 × 44 px sur téléphone 🟠, image non chargée 🟠 ; plus les erreurs du navigateur
// pendant le chargement : erreur JavaScript non rattrapée 🔴, ressource en échec ou message d'erreur de la console 🟠.
// À la plus grande largeur (1 024 px au moins) : la touche Tab et le survol (gestes.js) ; focus invisible ou clavier bloqué
// 🔴, focus sur un élément caché 🟠, cible sans réponse au survol 🟢.
// Rien n'est cliqué ni saisi dans la page : l'outil regarde, les parcours restent aux tests de bout en bout.
// Codes de sortie : 0 aucun 🔴 ; 1 au moins un 🔴 ; 2 usage ; 3 aucun navigateur, page injoignable, mesure interrompue
// ou aucune capture écrite (« ❓ à vérifier » : le critère passe au test manuel).
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { trouverNavigateur, ouvrir } = require("../../../scripts/navigateur");
const { constatsDuRendu, RELEVES, nonVide } = require("./capturer");
const { essayer } = require("./gestes");

const LARGEURS = [1280, 768, 375];
const HAUTEUR = (largeur) => (largeur < 768 ? 844 : 800);
const GARDES = /^(La page déborde|Champ sans étiquette|Cibles tactiles|Image non chargée)/;
const ERREURS_MAX = 5;

async function evaluer(page, expression) {
  const r = await page.envoyer("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

function lireOptions(args) {
  const [action, adresse, ...reste] = args;
  const o = { action, adresse, largeurs: LARGEURS, prefixe: null };
  for (let i = 0; i < reste.length; i++) {
    if (reste[i] === "--largeurs" && reste[i + 1]) o.largeurs = reste[++i].split(",").map(Number);
    else if (reste[i] === "--prefixe" && reste[i + 1]) o.prefixe = reste[++i];
    else return { usage: `option inconnue : ${reste[i]}` };
  }
  let url = null;
  try {
    url = new URL(adresse);
  } catch {
    url = null;
  }
  if (action !== "mesurer" || !url || !/^https?:$/.test(url.protocol)) return { usage: "" };
  if (!o.largeurs.length || o.largeurs.some((l) => !Number.isInteger(l) || l < 200 || l > 4000)) return { usage: "largeurs attendues : des nombres entiers de pixels, ex. 1280,768,375" };
  return { ...o, url };
}

/** Les erreurs du navigateur pendant un chargement : exceptions, messages d'erreur de la console, ressources en échec. */
function suivreErreurs(page) {
  const erreurs = [];
  const noter = (gravite, texte) => erreurs.length < 50 && erreurs.push({ gravite, texte: String(texte).split("\n")[0].slice(0, 160) });
  const arrets = [
    page.ecouter("Runtime.exceptionThrown", (p) => noter("🔴", `Erreur JavaScript : ${p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || "inconnue"}`)),
    page.ecouter("Runtime.consoleAPICalled", (p) => p.type === "error" && noter("🟠", `Console : ${(p.args || []).map((a) => a.value ?? a.description ?? "").join(" ")}`)),
    page.ecouter("Log.entryAdded", (p) => p.entry?.level === "error" && !/\/favicon\.ico(\?|$)/.test(p.entry.url || "") && noter("🟠", `${p.entry.source === "network" ? "Ressource en échec" : "Erreur"} : ${p.entry.text}${p.entry.url ? ` (${p.entry.url})` : ""}`)),
  ];
  return { erreurs, arreter: () => arrets.forEach((a) => a()) };
}

async function mesurerLargeur(page, url, largeur, fichier) {
  await page.envoyer("Emulation.setDeviceMetricsOverride", { width: largeur, height: HAUTEUR(largeur), deviceScaleFactor: 1, mobile: largeur < 768 });
  const suivi = suivreErreurs(page);
  try {
    const charge = page.attendre("Page.loadEventFired", 30000);
    const nav = await page.envoyer("Page.navigate", { url: url.href });
    if (nav.errorText) throw new Error(`page injoignable (${nav.errorText})`);
    await charge;
    await evaluer(page, "new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => r(true))), 300))");
    const releve = JSON.parse(await evaluer(page, RELEVES(largeur)));
    const constats = constatsDuRendu(releve, largeur).filter((c) => GARDES.test(c.nom));
    const { data } = await page.envoyer("Page.captureScreenshot", { format: "png" });
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    fs.writeFileSync(fichier, Buffer.from(data, "base64"));
    const vues = new Set();
    const erreurs = suivi.erreurs.filter((e) => !vues.has(e.texte) && vues.add(e.texte));
    return { largeur, fichier, constats: [...constats.map((c) => ({ gravite: c.gravite, texte: c.nom })), ...erreurs.slice(0, ERREURS_MAX)] };
  } finally {
    suivi.arreter();
  }
}

/** Où vont les captures lancées sans --prefixe ; vidé après 24 h par `pulse-aidd menage --appliquer`. */
const dossierSansPrefixe = () => path.join(os.tmpdir(), "pulse-ecran");

async function principal(args) {
  if (args.includes("--complet")) return require("./ecran-complet").principal(args);
  const o = lireOptions(args);
  if (o.usage !== undefined) {
    console.error([o.usage, "Usage : pulse-aidd ecran mesurer <adresse http(s)> [--largeurs 1280,768,375] [--prefixe <chemin sans extension>]"].filter(Boolean).join("\n"));
    return 2;
  }
  const navigateur = trouverNavigateur();
  if (!navigateur || !fs.existsSync(navigateur.chemin)) {
    console.log("❓ à vérifier : aucun navigateur trouvé (Google Chrome, Microsoft Edge ou Chromium) ; installez Chrome ou Edge, ou indiquez son chemin dans CHROME_PATH. Le critère passe au test manuel.");
    return 3;
  }
  const prefixe = o.prefixe || path.join(dossierSansPrefixe(), `${o.url.hostname}-${o.url.port || "80"}${o.url.pathname.replace(/[^a-z0-9]+/gi, "-").replace(/-$/, "")}`);
  let page;
  try {
    page = await ouvrir(navigateur.chemin);
  } catch (e) {
    console.log(`❓ à vérifier : le navigateur (${navigateur.origine}) n'a pas pu s'ouvrir : ${e.message}.`);
    return 3;
  }
  const resultats = [];
  try {
    await page.envoyer("Log.enable");
    const grande = Math.max(...o.largeurs);
    for (const largeur of o.largeurs) {
      const r = await mesurerLargeur(page, o.url, largeur, `${prefixe}-${largeur}.png`);
      resultats.push(r);
      if (largeur !== grande || largeur < 1024) continue;
      r.gestes = await essayer(page, { bouton: "🟢" });
      r.constats.push(...r.gestes.constats.map((c) => ({ gravite: c.gravite, texte: c.nom })));
    }
  } catch (e) {
    console.log(`❓ à vérifier : mesure de ${o.url.href} interrompue : ${e.message}.`);
    return 3;
  } finally {
    await page.fermer();
  }
  const sansCapture = resultats.filter((r) => !nonVide(r.fichier)).map((r) => r.largeur);
  if (sansCapture.length) {
    console.log(`❓ à vérifier : aucune capture écrite à ${sansCapture.join(", ")} px.`);
    return 3;
  }
  console.log(`Écran ${o.url.href} (navigateur : ${navigateur.origine}) :`);
  for (const r of resultats) {
    const pire = ["🔴", "🟠", "🟢"].find((g) => r.constats.some((c) => c.gravite === g));
    console.log(`- ${r.largeur} px · ${pire && pire !== "🟢" ? pire : "✅"} · capture : ${r.fichier.split(path.sep).join("/")}`);
    for (const c of r.constats) console.log(`  ${c.gravite} ${c.texte}`);
    for (const a of (r.gestes || { avertissements: [] }).avertissements) console.log(`  ⚠️ ${a}`);
  }
  return resultats.some((r) => r.constats.some((c) => c.gravite === "🔴")) ? 1 : 0;
}

module.exports = { dossierSansPrefixe, principal, lireOptions, suivreErreurs, ERREURS_MAX };

if (require.main === module) principal(process.argv.slice(2)).then((code) => (process.exitCode = code));
