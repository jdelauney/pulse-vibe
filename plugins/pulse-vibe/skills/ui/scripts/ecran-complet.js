// Pulse – un écran de l'application en marche regardé en entier (`pulse-aidd ecran mesurer … --complet`), pour /pulse:ui audit et polish.
//
//   pulse-aidd ecran mesurer <adresse>[,<adresse>,<adresse>] --complet [--registre outil|vitrine] [--dossier <chemin>] [--connexion]
//
// Pour chaque adresse (3 au plus), les contrôles et les captures des maquettes (regarder, capturer.js) : 390 et 1 280 px
// en entier, 320 et 1 920 px mesurées, contenu resté invisible, clavier et survol ; plus les erreurs du navigateur.
// Les captures vont dans docs/design/audits/captures/<AAAA-MM-JJ>[-n]/, avec un .gitignore : elles peuvent montrer de vraies
// données. Une page renvoyée ailleurs n'est pas photographiée à la place de celle qui était demandée.
// --connexion : ouvre une fenêtre où la personne se connecte elle-même, 5 minutes au plus, en local seulement ; ni mot de
// passe ni cookie n'est lu, et le profil temporaire est effacé à la fermeture.
// Codes de sortie : 0 aucun 🔴 ; 1 au moins un 🔴 ; 2 usage ; 3 aucun navigateur ou page injoignable ; 4 connexion demandée.
"use strict";

const fs = require("fs");
const path = require("path");
const { trouverNavigateur, ouvrir } = require("../../../scripts/navigateur");
const { evaluer, regarder, nonVide } = require("./capturer");

const ECRANS_MAX = 3;
const LARGEURS = { capturees: [390, 1280], mesurees: [320], grandes: [1920] };
const HAUTEUR = (largeur) => (largeur < 768 ? 844 : 800);
const ATTENTE_CONNEXION = 5 * 60 * 1000;
const PAGE_CONNEXION = /(^|[/_-])(connexion|login|log-in|signin|sign-in|se-connecter)([/_-]|$)/i;
const estLocale = (url) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const USAGE = "Usage : pulse-aidd ecran mesurer <adresse http(s)>[,<adresse>…] --complet [--registre outil|vitrine] [--dossier <chemin>] [--connexion]";

function lireOptions(args) {
  const o = { registre: "", dossier: null, connexion: false };
  const [action, adresses, ...reste] = args;
  if (action !== "mesurer" || !adresses) return { usage: "" };
  for (let i = 0; i < reste.length; i++) {
    if (reste[i] === "--complet") continue;
    if (reste[i] === "--connexion") o.connexion = true;
    else if (reste[i] === "--registre" && /^(outil|vitrine)$/.test(reste[i + 1] || "")) o.registre = reste[++i];
    else if (reste[i] === "--dossier" && reste[i + 1]) o.dossier = reste[++i];
    else return { usage: `option inconnue ou incomplète : ${reste[i]}` };
  }
  try {
    o.urls = adresses.split(/,(?=https?:)/).map((a) => new URL(a.trim()));
  } catch {
    return { usage: "adresse invalide" };
  }
  if (o.urls.some((u) => !/^https?:$/.test(u.protocol))) return { usage: "" };
  if (o.urls.length > ECRANS_MAX) return { usage: `${ECRANS_MAX} écrans au plus à la fois` };
  if (o.connexion && !o.urls.every(estLocale))
    return { usage: "--connexion sert à l'application en local (localhost), avec un compte d'essai : en ligne, les captures montreraient les données de vrais clients. Lancez l'application sur ce poste, ou mesurez ses pages publiques" };
  return o;
}

/** Le nom des captures d'une adresse : « accueil » pour la racine, sinon son chemin ; suivi d'un numéro s'il sert déjà. */
function nomEcran(url, pris = new Set()) {
  const base = decodeURIComponent(url.pathname).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "accueil";
  let nom = base;
  for (let n = 2; pris.has(nom); n++) nom = `${base}-${n}`;
  pris.add(nom);
  return nom;
}

/** Un dossier neuf par mesure (les juges ne doivent voir que ses captures), que Git ignore. */
function preparerDossier(voulu, jour = new Date().toISOString().slice(0, 10)) {
  const base = voulu || path.join("docs", "design", "audits", "captures", jour);
  let dossier = base;
  for (let n = 2; !voulu && fs.existsSync(dossier); n++) dossier = `${base}-${n}`;
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, ".gitignore"), "*\n");
  return dossier;
}

/** Ouvre une adresse ; attend le chargement (30 s au plus), puis le calme du réseau (3 s au plus). Rend l'état de la page. */
async function charger(page, url, largeur, mouvement = "reduce") {
  await page.envoyer("Emulation.setDeviceMetricsOverride", { width: largeur, height: HAUTEUR(largeur), deviceScaleFactor: 1, mobile: false });
  await page.envoyer("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: mouvement }] });
  await page.envoyer("Page.navigate", { url: "about:blank" }); // sinon une adresse qui ne diffère que par # ne se recharge pas
  const charge = page.attendre("Page.loadEventFired", 30000);
  const nav = await page.envoyer("Page.navigate", { url: url.href });
  if (nav.errorText) throw new Error(`page injoignable (${nav.errorText})`);
  await charge;
  const lire = () =>
    evaluer(
      page,
      `(async () => {
        const pause = (ms) => new Promise((r) => setTimeout(r, ms));
        await Promise.race([document.fonts.ready, pause(3000)]);
        for (let i = 0, avant = -1; i < 6; i++) {
          const n = performance.getEntriesByType("resource").length;
          if (n === avant) break;
          avant = n;
          await pause(500);
        }
        const s = document.createElement("style");
        s.textContent = "html{scroll-behavior:auto!important}";
        document.head.appendChild(s);
        const passe = [...document.querySelectorAll("input[type=password]")].some((e) => e.checkVisibility());
        const nav = performance.getEntriesByType("navigation")[0] || {};
        return JSON.stringify({ adresse: location.href, statut: nav.responseStatus || 200, passe });
      })()`,
    );
  // Un renvoi fait par la page elle-même coupe la lecture : la reprendre sur la page d'arrivée.
  for (let essai = 1; ; essai++) {
    try {
      return JSON.parse(await lire());
    } catch (e) {
      if (essai === 5 || !/navigated|context was destroyed|Cannot find context/i.test(e.message)) throw e;
      await pause(500);
    }
  }
}

/** Ce que l'arrivée dit de la page demandée : { ok } ; { connexion, motif } ; { erreur }. */
function juger(url, etat) {
  const arrivee = new URL(etat.adresse);
  const ailleurs = arrivee.origin !== url.origin || arrivee.pathname.replace(/\/$/, "") !== url.pathname.replace(/\/$/, "");
  if (etat.statut === 401 || (ailleurs && (etat.passe || PAGE_CONNEXION.test(arrivee.pathname)))) return { connexion: true, motif: `connexion demandée (${arrivee.pathname})` };
  if (etat.statut >= 400) return { erreur: `la page répond ${etat.statut}` };
  if (ailleurs && arrivee.origin !== url.origin) return { erreur: `la page renvoie vers un autre site (${arrivee.origin})` };
  return { ok: true, note: ailleurs ? `${url.pathname} mène à ${arrivee.pathname}, page photographiée.` : "" };
}

/**
 * Attend que la personne se soit connectée dans la fenêtre. La page demandée est interrogée en arrière-plan, sans toucher
 * à ce que la personne fait (double authentification comprise). Si le serveur la sert même sans connexion (renvoi fait par le
 * navigateur), l'outil attend plutôt que la page de connexion soit quittée. Rend true, ou false après `delai`.
 */
async function attendreConnexion(page, url, { delai = ATTENTE_CONNEXION, pas = 1000 } = {}) {
  const interroger = () =>
    evaluer(
      page,
      `(async () => {
        if (location.origin !== ${JSON.stringify(url.origin)}) return "ailleurs";
        const passe = [...document.querySelectorAll("input[type=password]")].some((e) => e.checkVisibility());
        const r = await fetch(${JSON.stringify(url.href)}, { redirect: "manual", credentials: "include" }).catch(() => null);
        return JSON.stringify({ servie: Boolean(r && r.status === 200), chemin: location.pathname, passe });
      })()`,
    ).catch(() => "ailleurs"); // page en train de changer
  const fin = Date.now() + delai;
  let distingue = null; // le serveur refuse-t-il la page avant la connexion ?
  let quittee = 0;
  while (Date.now() < fin) {
    const lu = await interroger();
    if (lu !== "ailleurs") {
      const { servie, chemin, passe } = JSON.parse(lu);
      if (distingue === null) distingue = !servie;
      if (distingue && servie) return true;
      quittee = !distingue && !passe && !PAGE_CONNEXION.test(chemin) ? quittee + 1 : 0;
      if (quittee >= 3) return true;
    }
    await pause(pas);
  }
  return false;
}

async function principal(args) {
  const o = lireOptions(args);
  if (o.usage !== undefined) {
    console.error([o.usage, USAGE].filter(Boolean).join("\n"));
    return 2;
  }
  const { suivreErreurs, ERREURS_MAX } = require("./ecran");
  const navigateur = trouverNavigateur();
  if (!navigateur || !fs.existsSync(navigateur.chemin)) {
    console.log("❓ à vérifier : aucun navigateur trouvé (Google Chrome, Microsoft Edge ou Chromium) ; installez Chrome ou Edge, ou indiquez son chemin dans CHROME_PATH.");
    return 3;
  }
  let page;
  try {
    if (o.connexion)
      page = await ouvrir(navigateur.chemin, { visible: true }).catch(() => {
        console.log("⚠️ Aucune fenêtre ne peut s'ouvrir sur ce poste : les écrans qui demandent une connexion sont laissés de côté.");
        o.connexion = false;
      });
    page = page || (await ouvrir(navigateur.chemin));
  } catch (e) {
    console.log(`❓ à vérifier : le navigateur (${navigateur.origine}) n'a pas pu s'ouvrir : ${e.message}.`);
    return 3;
  }
  const dossier = preparerDossier(o.dossier);
  const noms = new Set();
  const lignes = [];
  let code = 0;
  try {
    await page.envoyer("Log.enable");
    let attendu = false;
    for (const url of o.urls) {
      const titre = url.pathname + url.search;
      const suivi = suivreErreurs(page);
      let erreurs = [];
      try {
        let arrivee = juger(url, await charger(page, url, 1280));
        if (arrivee.connexion && o.connexion && !attendu) {
          attendu = true;
          if (await attendreConnexion(page, url)) arrivee = juger(url, await charger(page, url, 1280));
        }
        const vues = new Set();
        erreurs = suivi.erreurs.filter((e) => !vues.has(e.texte) && vues.add(e.texte)).slice(0, ERREURS_MAX);
        if (!arrivee.ok) {
          lignes.push(`\n❓ ${titre} : ${arrivee.motif || arrivee.erreur}, aucune capture.`);
          code = Math.max(code, arrivee.connexion ? 4 : 3);
          continue;
        }
        const r = await regarder(page, { nom: nomEcran(url, noms), titre, dossier, base: ".", largeurs: LARGEURS, registre: o.registre, bouton: "🟢", ouvrir: (largeur, mouvement) => charger(page, url, largeur, mouvement) });
        if (arrivee.note) r.avertissements.add(arrivee.note);
        const constats = [...erreurs.map((e) => ({ gravite: e.gravite, nom: e.texte, source: "navigateur", largeur: 1280 })), ...r.constats];
        const n = (g) => constats.filter((c) => c.gravite === g).length;
        lignes.push(`\n${titre} · 🔴 ${n("🔴")} · 🟠 ${n("🟠")} · 🟢 ${n("🟢")}`);
        for (const c of r.captures) lignes.push(`- ${c.largeur} px, ${c.etat} : ${c.fichiers.filter(nonVide).join(", ")}`);
        for (const c of constats) lignes.push(`${c.gravite} (${c.largeur} px)  ${c.nom}  (${c.source})`);
        for (const a of r.avertissements) lignes.push(`⚠️ ${a}`);
        if (n("🔴")) code = Math.max(code, 1);
      } catch (e) {
        lignes.push(`\n❓ ${titre} : ${e.message}.`);
        code = Math.max(code, 3);
      } finally {
        suivi.arreter();
      }
    }
  } finally {
    if (o.connexion) await page.envoyer("Network.clearBrowserCookies").catch(() => {}); // déconnecté même si le profil reste
    const efface = await page.fermer();
    if (o.connexion && !efface) lignes.push("\n⚠️ Le profil temporaire du navigateur n'a pas pu être effacé en entier ; la connexion, elle, est oubliée.");
  }
  const vide = fs.readdirSync(dossier).every((f) => f === ".gitignore");
  if (vide && !o.dossier) fs.rmSync(dossier, { recursive: true, force: true });
  console.log(vide ? `Aucun écran photographié (navigateur : ${navigateur.origine}).` : `Écrans regardés en entier (navigateur : ${navigateur.origine}). Dossier des captures, hors de Git : ${dossier.split(path.sep).join("/")}`);
  console.log(lignes.join("\n"));
  return code;
}

module.exports = { principal, lireOptions, nomEcran, preparerDossier, charger, juger, attendreConnexion };
