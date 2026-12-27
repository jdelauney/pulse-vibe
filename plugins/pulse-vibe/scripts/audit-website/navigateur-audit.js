// Pulse – les pages d'un site ouvertes dans le navigateur du poste, pour `pulse-aidd audit-website` : l'écran (E1 à E5) et
// l'accessibilité (X1, axe-core).
//
//   choisirPages(pages, max)      une page par modèle : l'accueil, une page avec formulaire, puis les modèles les plus fréquents
//   chargerAxe({ dossier, … })    axe-core, version exacte : pris sur npm à la première utilisation, empreinte vérifiée à
//                                 chaque lecture, gardé dans ~/.cache/pulse ; rend { code, locale }
//   regarderPages(adresses, …)    { constats, nonVerifies, ouvertes, clavier, aVerifier? } ; clavier : les pages où la touche Tab a été essayée
//
// Rien n'est cliqué ni saisi : la page est chargée, parcourue, mesurée ; la touche Tab et le survol viennent de gestes.js.
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { trouverNavigateur, ouvrir } = require("../navigateur");
const { constatsDuRendu, RELEVES, evaluer } = require("../../skills/ui/scripts/capturer");
const { suivreErreurs } = require("../../skills/ui/scripts/ecran");
const { essayer } = require("../../skills/ui/scripts/gestes");
const { constat: c } = require("./regles-site");

const CONTROLES = {
  E1: ["ecran", "La page tient dans la largeur de l'écran"],
  E2: ["ecran", "Boutons et liens assez grands pour le doigt"],
  E3: ["ecran", "Toutes les images se chargent"],
  E4: ["ecran", "Aucune erreur pendant le chargement"],
  E5: ["ecran", "Site utilisable au clavier"],
  X1: ["accessibilite", "Règles d'accessibilité WCAG A et AA (contrôles automatiques)"],
};

// Version que Lighthouse 13.9 utilise aussi. En changer : `npm view axe-core@<version> dist.integrity`.
const AXE = { version: "4.14.1", integrite: "sha512-FHfa+lmNjQZfJz1q8wKqIDwC6DExcHt/pkjNQb09a3NPjCKg2rhu5qb2S4r76ASyFNNtuFooJpZe37OgudVGtQ==" };
const LARGEURS = [390, 1280];
const PAGES_AUX_GESTES = 2;

// ---------------------------------------------------------------- Choix des pages

/** /blog/a et /blog/b ont le même modèle ; /contact et /tarifs, non. */
function modeleDe(url) {
  const segments = new URL(url).pathname.split("/").filter(Boolean);
  return segments.length < 2 ? `/${segments.join("")}` : `/${segments.slice(0, -1).join("/")}/*`;
}

function choisirPages(pages, max) {
  const modeles = new Map();
  for (const p of pages) {
    const m = modeleDe(p.url);
    if (!modeles.has(m)) modeles.set(m, []);
    modeles.get(m).push(p);
  }
  const accueil = pages[0];
  const formulaire = pages.find((p) => p !== accueil && p.html.formulaires.some((f) => f.champs.length > 1));
  const reste = [...modeles.values()].sort((a, b) => b.length - a.length).map((l) => l[0]);
  const choisies = [];
  for (const p of [accueil, formulaire, ...reste]) {
    if (p && choisies.length < max && !choisies.some((x) => modeleDe(x.url) === modeleDe(p.url))) choisies.push(p);
  }
  return choisies.map((p) => p.url);
}

// ---------------------------------------------------------------- axe-core

/** Un fichier d'une archive tar (format ustar). */
function fichierDuTar(tar, nom) {
  for (let i = 0; i + 512 <= tar.length; ) {
    const texte = (de, a) => tar.toString("utf8", i + de, i + a).replace(/\0.*$/s, "");
    const taille = parseInt(texte(124, 136).trim() || "0", 8);
    const complet = [texte(345, 500), texte(0, 100)].filter(Boolean).join("/");
    if (complet === nom) return tar.toString("utf8", i + 512, i + 512 + taille);
    i += 512 + Math.ceil(taille / 512) * 512;
  }
  throw new Error(`${nom} absent de l'archive`);
}

async function telechargerAxe() {
  const r = await fetch(`https://registry.npmjs.org/axe-core/-/axe-core-${AXE.version}.tgz`, { signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`npm a répondu ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function chargerAxe({ dossier = path.join(os.homedir(), ".cache", "pulse"), telecharger = telechargerAxe, integrite = AXE.integrite } = {}) {
  const fichier = path.join(dossier, `axe-core-${AXE.version}.tgz`);
  const juste = (b) => `sha512-${crypto.createHash("sha512").update(b).digest("base64")}` === integrite;
  let archive = fs.existsSync(fichier) ? fs.readFileSync(fichier) : null;
  if (!archive || !juste(archive)) {
    archive = await telecharger();
    if (!juste(archive)) throw new Error("le fichier reçu n'est pas celui attendu (empreinte différente)");
    fs.mkdirSync(dossier, { recursive: true });
    fs.writeFileSync(fichier, archive);
  }
  const tar = zlib.gunzipSync(archive);
  return { code: fichierDuTar(tar, "package/axe.min.js"), locale: fichierDuTar(tar, "package/locales/fr.json") };
}

const OPTIONS_AXE = { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"], rules: { "heading-order": { enabled: true }, "target-size": { enabled: true } }, resultTypes: ["violations", "incomplete"], iframes: false };
const GRAVITE_AXE = { critical: "haute", serious: "haute", moderate: "moyenne", minor: "basse" };

/** releve : { violations, incomplete }, chacun [{ id, impact, help, helpUrl, cibles, extrait }]. */
function constatsAxe(releve, url) {
  return releve.violations.map((v) => c("X1", GRAVITE_AXE[v.impact] || "moyenne", `${v.help} (${v.id}).`, `Explications : ${v.helpUrl}`, url, `${v.cibles.length} élément(s), dont ${v.extrait}`));
}

// ---------------------------------------------------------------- Écran

const REGLES_ECRAN = [
  { motif: /^La page déborde/, code: "E1", gravite: "haute", message: "La page est plus large que l'écran : il faut la faire glisser de côté.", conseil: "Trouver l'élément qui dépasse et le laisser rétrécir (/pulse:ui audit)." },
  { motif: /^Cibles tactiles/, code: "E2", gravite: "basse", message: "Boutons ou liens petits pour le doigt sur téléphone (44 × 44 px conseillés).", conseil: "Agrandir la zone qui réagit au toucher." },
  { motif: /^Image non chargée/, code: "E3", gravite: "haute", message: "Une image ne se charge pas.", conseil: "Corriger son adresse, ou la remettre en ligne." },
  { motif: /^Focus sans changement visible|^Clavier bloqué/, code: "E5", gravite: "haute", message: "Au clavier, on ne voit pas où l'on est, ou l'on reste bloqué.", conseil: "Rendre le contour de l'élément actif visible, et laisser la touche Tab circuler." },
  { motif: /^Focus sur un élément invisible/, code: "E5", gravite: "moyenne", message: "Au clavier, la touche Tab passe par des éléments cachés.", conseil: "Retirer ces éléments du parcours tant qu'ils sont cachés." },
];

/** Les constats de ecran.js et gestes.js, avec les codes de l'audit ; les champs sans étiquette sont jugés par axe. */
function constatsEcran(noms, url) {
  return noms.flatMap((nom) => REGLES_ECRAN.filter((r) => r.motif.test(nom)).map((r) => c(r.code, r.gravite, r.message, r.conseil, url, nom)));
}

/** erreurs : celles de suivreErreurs. Un message de console n'est pas un défaut en soi : seules comptent une exception et une ressource du site absente. */
function constatsErreurs(erreurs, url) {
  const origine = new URL(url).origin;
  const constats = [];
  const exception = erreurs.find((e) => e.texte.startsWith("Erreur JavaScript"));
  const absente = erreurs.find((e) => /^Ressource en échec/.test(e.texte) && e.texte.includes(origine) && /\b(404|410|5\d\d)\b/.test(e.texte));
  if (exception) constats.push(c("E4", "moyenne", "Erreur JavaScript pendant le chargement : une partie de la page peut ne pas marcher.", "Reproduire l'erreur dans la console du navigateur, puis la corriger.", url, exception.texte));
  if (absente) constats.push(c("E4", "moyenne", "Un fichier du site manque pendant le chargement.", "Remettre le fichier en ligne, ou retirer ce qui le demande.", url, absente.texte));
  return constats;
}

/** La page parcourue de haut en bas, pour que les contenus révélés au défilement soient là, puis remise en haut. */
const PARCOURIR = `(async () => {
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let y = 0, n = 0; y < document.documentElement.scrollHeight && n < 40; y += innerHeight, n++) { scrollTo({ top: y, behavior: "instant" }); await pause(60); }
  scrollTo({ top: 0, behavior: "instant" });
  await pause(500);
  return true;
})()`;

const lancerAxe = `(async () => {
  const r = await axe.run(document, ${JSON.stringify(OPTIONS_AXE)});
  const court = (l) => l.map((v) => ({ id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl, cibles: v.nodes.map((n) => n.target.join(" ")), extrait: v.nodes[0] ? v.nodes[0].html.slice(0, 160) : "" }));
  return JSON.stringify({ violations: court(r.violations), incomplete: court(r.incomplete) });
})()`;

async function charger(page, url, largeur) {
  await page.envoyer("Emulation.setDeviceMetricsOverride", { width: largeur, height: largeur < 768 ? 844 : 800, deviceScaleFactor: 1, mobile: largeur < 768 });
  const charge = page.attendre("Page.loadEventFired", 30000);
  const nav = await page.envoyer("Page.navigate", { url });
  if (nav.errorText) throw new Error(nav.errorText);
  await charge;
  await evaluer(page, PARCOURIR);
  const arrivee = await evaluer(page, "location.origin");
  if (arrivee !== new URL(url).origin) throw new Error(`la page mène à ${arrivee}`);
}

async function regarderPages(adresses, { chrome = trouverNavigateur(), axe = null } = {}) {
  const resultat = { constats: [], nonVerifies: [], ouvertes: [], clavier: [] };
  const rater = (codes, raison) => codes.forEach((code) => resultat.nonVerifies.push({ code, raison }));
  if (!chrome || !fs.existsSync(chrome.chemin)) {
    rater(Object.keys(CONTROLES), "aucun navigateur trouvé (Google Chrome, Microsoft Edge ou Chromium)");
    return resultat;
  }
  let outil = axe;
  if (!outil) {
    try {
      outil = await chargerAxe();
    } catch (e) {
      rater(["X1"], `axe-core n'a pas pu être préparé (${(e.cause && e.cause.code) || e.message})`);
    }
  }
  let page;
  try {
    page = await ouvrir(chrome.chemin);
  } catch (e) {
    resultat.nonVerifies = [];
    rater(Object.keys(CONTROLES), `le navigateur n'a pas pu s'ouvrir (${e.message.slice(0, 200)})`);
    return resultat;
  }
  const incertains = new Map();
  try {
    await page.envoyer("Log.enable");
    for (const [i, url] of adresses.entries()) {
      const vus = new Set();
      try {
        for (const largeur of LARGEURS) {
          // Mouvement réduit : un contenu à mi-animation fausserait les contrastes.
          await page.envoyer("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
          const suivi = suivreErreurs(page);
          try {
            await charger(page, url, largeur);
          } finally {
            suivi.arreter();
          }
          const releve = JSON.parse(await evaluer(page, RELEVES(largeur)));
          resultat.constats.push(...constatsEcran(constatsDuRendu(releve, largeur).map((x) => x.nom), url), ...constatsErreurs(suivi.erreurs, url));
          if (outil) {
            await evaluer(page, `${outil.code}\n;axe.configure({ locale: ${outil.locale} });true`);
            const r = JSON.parse(await evaluer(page, lancerAxe));
            const nouvelles = r.violations.filter((v) => !vus.has(v.id) && vus.add(v.id));
            resultat.constats.push(...constatsAxe({ violations: nouvelles }, url));
            for (const v of r.incomplete) incertains.set(v.help, Math.max(incertains.get(v.help) || 0, v.cibles.length));
          }
          if (largeur >= 1024 && i < PAGES_AUX_GESTES) {
            await page.envoyer("Emulation.setEmulatedMedia", { features: [] });
            const g = await essayer(page, { bouton: "🟢" });
            resultat.clavier.push(url);
            resultat.constats.push(...constatsEcran(g.constats.map((x) => x.nom), url));
          }
        }
        resultat.ouvertes.push(url);
      } catch (e) {
        rater([null], `${url} : non mesurée en entier dans le navigateur (${e.message.slice(0, 160)})`);
      }
    }
  } catch (e) {
    rater([null], `navigateur interrompu (${e.message.slice(0, 160)})`);
  } finally {
    await page.fermer();
  }
  if (!resultat.ouvertes.length) rater(Object.keys(CONTROLES).filter((k) => !resultat.nonVerifies.some((n) => n.code === k)), "aucune page n'a pu être mesurée dans le navigateur");
  for (const [aide, n] of incertains) resultat.aVerifier = [...(resultat.aVerifier || []), `${aide} : ${n} élément(s) à regarder`];
  return resultat;
}

module.exports = { CONTROLES, AXE, choisirPages, chargerAxe, constatsAxe, constatsEcran, constatsErreurs, regarderPages };
