#!/usr/bin/env node
// Pulse – captures d'écran des maquettes de /pulse:ui, et contrôles qui demandent le rendu réel.
//
//   pulse-aidd maquettes capturer <fichier.html|dossier>
//
// Chaque page est ouverte dans le navigateur du poste (Chrome, Edge ou Chromium, sans fenêtre ; voir scripts/navigateur.js),
// animations réduites : mobile*.html à 390 px de large, desktop*.html à 1 280 px, les autres pages (coquille.html…) aux deux.
// À 1 920 px (sauf mobile*.html) : les 🔴, les lignes de plus de 100 caractères et une capture du premier écran.
// Une passe de plus en mouvement normal parcourt la page et relève ce qui reste invisible alors que les animations réduites
// le montrent (révélation cassée) ; à 1 280 px, elle essaie aussi la touche Tab et le survol (gestes.js) :
// <page>-1280-focus.png, <page>-1280-survol-<n>-avant.png et -apres.png.
// Les captures, une par hauteur d'écran (8 au plus, réparties jusqu'au bas d'une page plus longue ; 2 par état), vont dans
// captures/ à côté de la page :
// <page>-<largeur>-<n>.png pour l'état affiché à l'ouverture, <page>-<largeur>-<état>-<n>.png pour chaque autre état du
// sélecteur (boutons data-etat, le premier = l'état normal ; le conteneur data-selecteur-etats est masqué sur les captures).
// Contrôles du rendu : page plus large que l'écran (aussi à 320 px), cibles tactiles sous 44 × 44 px sur téléphone,
// image non chargée, cartes dans des cartes, grille de cartes identiques, champ sans étiquette visible, petites étiquettes
// en capitales au-dessus des titres (une pour trois sections au plus), nombres de tableau mal alignés ; police web non
// chargée signalée (les captures montrent alors la police de secours) ; échelle typographique (plus grand titre rapporté au
// texte courant, seuils selon data-registre et la largeur), sections bâties sur le même modèle, tout centré, composition
// sans rupture (vitrine), pastille au-dessus du titre d'ouverture, icônes en série dans des carrés arrondis colorés.
// Codes de sortie : 0 aucun 🔴 ; 1 au moins un 🔴 ; 2 usage ou chemin introuvable ; 3 aucun navigateur, lancement impossible,
// captures interrompues (navigateur fermé, sans réponse) ou page sans aucune capture écrite : jamais 0 sans capture.
"use strict";

const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { trouverNavigateur, ouvrir } = require("../../../scripts/navigateur");
const { essayer } = require("./gestes");

const HAUTEUR = (largeur) => (largeur < 768 ? 844 : 800);
const MAX_ECRANS = { normal: 8, etat: 2 };
const LIGNE_MAX = 100; // regles-ui.md § 2 vise 65 à 75 caractères ; « max-width: 75ch » en laisse passer 92 à 97 (ch = largeur du zéro)
const SOURCE = "regles-ui.md";

/** Largeurs capturées, seulement mesurées, et grand écran (mesuré, premier écran capturé), selon le nom de la page. */
function largeurs(nom) {
  if (/^mobile/i.test(nom)) return { capturees: [390], mesurees: [320], grandes: [] };
  if (/^desktop/i.test(nom)) return { capturees: [1280], mesurees: [], grandes: [1920] };
  return { capturees: [390, 1280], mesurees: [320], grandes: [1920] };
}

function nonVide(f) {
  try {
    return fs.statSync(f).size > 0;
  } catch {
    return false;
  }
}

/** Les pages dont aucune capture n'existe, non vide, sur le disque (chemins des captures relatifs à base). */
function pagesSansCapture(resultats, base) {
  return resultats.filter((r) => !r.captures.some((c) => c.fichiers.some((f) => nonVide(path.join(base, f))))).map((r) => r.page);
}

function pages(chemin) {
  if (fs.statSync(chemin).isFile()) return [chemin];
  const liste = [];
  const parcourir = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!["alternatives", "captures", "node_modules", ".git"].includes(e.name)) parcourir(p);
      } else if (/\.html$/i.test(e.name) && e.name !== "comparer.html") liste.push(p);
    }
  };
  parcourir(chemin);
  return liste.sort();
}

// Lancé dans la page (sérialisé par toString) : relevés du rendu à la largeur L.
/* global document, getComputedStyle */
function releverPage(L) {
  const decrire = (el) => {
    const classes = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2) : [];
    const texte = (el.getAttribute("aria-label") || el.textContent || el.value || "").trim().replace(/\s+/g, " ").slice(0, 30);
    return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (classes.length ? "." + classes.join(".") : "") + (texte ? " « " + texte + " »" : "");
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !el.closest("[data-selecteur-etats],[aria-hidden=true],[inert]");
  };
  const tous = [...document.body.querySelectorAll("*")].filter(visible);
  const sortie = { largeur: document.documentElement.scrollWidth, depassent: [], cibles: [], images: [], polices: [], etiquettes: 0, sections: 0, imbriquees: [], grilles: [], sansEtiquette: [], etiquetteCachee: [], nombresGauche: 0, nombresVariables: 0 };

  if (sortie.largeur > L + 1) {
    for (const el of tous) {
      if (el.getBoundingClientRect().right <= L + 1) continue;
      const parent = el.parentElement;
      if (parent && parent !== document.body && parent.getBoundingClientRect().right > L + 1) continue;
      sortie.depassent.push(decrire(el));
      if (sortie.depassent.length === 3) break;
    }
  }
  if (L < 768) {
    const cibles = "a[href], button, input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, summary, [role=button], [role=tab], [role=menuitem]";
    for (const el of document.querySelectorAll(cibles)) {
      if (!visible(el) || (el.tagName === "A" && el.closest("p"))) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 && r.height <= 1) continue; // lien d'évitement, montré au focus seulement
      if (r.width < 43.5 || r.height < 43.5) sortie.cibles.push(decrire(el) + " " + Math.round(r.width) + " × " + Math.round(r.height));
    }
  }
  for (const img of document.images) if (img.complete && img.naturalWidth === 0 && visible(img)) sortie.images.push(img.getAttribute("src") || decrire(img));
  for (const f of document.fonts) if (f.status === "error") sortie.polices.push(f.family.replace(/["']/g, ""));
  sortie.polices = [...new Set(sortie.polices)];

  // Petites étiquettes en capitales espacées posées juste au-dessus d'un titre.
  sortie.sections = Math.max(1, document.querySelectorAll("h2").length);
  for (const el of tous) {
    const suivant = el.nextElementSibling;
    if (!suivant || !/^H[1-3]$/.test(suivant.tagName) || /^(A|BUTTON|H[1-6])$/.test(el.tagName)) continue;
    const s = getComputedStyle(el);
    const texte = el.textContent.trim();
    const capitales = s.textTransform === "uppercase" || (/[A-ZÀ-Ý]/.test(texte) && texte === texte.toUpperCase());
    const espacees = parseFloat(s.letterSpacing) > 0.4;
    if (capitales && espacees && parseFloat(s.fontSize) <= 14.5 && texte && texte.split(/\s+/).length <= 5) sortie.etiquettes++;
  }

  // Cartes : blocs encadrés (bordure sur les quatre côtés, ou ombre), avec une marge intérieure.
  const HORS_CARTE = /^(INPUT|SELECT|TEXTAREA|BUTTON|IMG|SVG|TABLE|THEAD|TBODY|TR|TD|TH|A|LABEL|UL|OL|NAV|HEADER|FOOTER|MAIN|DIALOG)$/;
  const estCarte = (el) => {
    if (HORS_CARTE.test(el.tagName.toUpperCase())) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 160 || r.height < 80) return false;
    const s = getComputedStyle(el);
    const cote = (c) => parseFloat(s["border" + c + "Width"]) > 0 && s["border" + c + "Style"] !== "none" && !/rgba\(.*,\s*0\)$|transparent/.test(s["border" + c + "Color"]);
    const encadre = ["Top", "Right", "Bottom", "Left"].every(cote) || (s.boxShadow && s.boxShadow !== "none");
    return encadre && parseFloat(s.paddingTop) >= 8 && parseFloat(s.paddingLeft) >= 8;
  };
  const cartes = new Set(tous.filter(estCarte));
  for (const c of cartes) {
    for (let a = c.parentElement; a && a !== document.body; a = a.parentElement)
      if (cartes.has(a)) {
        sortie.imbriquees.push(decrire(c));
        break;
      }
  }
  // Grille de 3 à 6 cartes de même forme : chacune une icône, un titre, un texte court.
  const forme = (el, n = 2) => el.tagName + (n ? "(" + [...el.children].map((e) => forme(e, n - 1)).join(",") + ")" : "");
  for (const parent of new Set([...cartes].map((c) => c.parentElement))) {
    if (!parent) continue;
    const enfants = [...parent.children].filter(visible);
    if (enfants.length < 3 || enfants.length > 6 || !enfants.every((e) => cartes.has(e))) continue;
    const modele = forme(enfants[0]);
    const largeur = enfants[0].getBoundingClientRect().width;
    const pareilles = enfants.every(
      (e) => forme(e) === modele && Math.abs(e.getBoundingClientRect().width - largeur) < 2 && e.querySelector("svg") && e.querySelector("h2, h3, h4, h5, h6, strong") && e.textContent.trim().length < 200,
    );
    if (pareilles) sortie.grilles.push(decrire(parent) + " (" + enfants.length + " cartes)");
  }

  // Champs : une étiquette visible pour chacun.
  for (const el of document.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]), select, textarea")) {
    if (!visible(el)) continue;
    const parLabel = [...(el.labels || [])].some((l) => visible(l) && l.textContent.trim());
    const parId = (el.getAttribute("aria-labelledby") || "").split(/\s+/).some((id) => {
      const e = id && document.getElementById(id);
      return e && visible(e);
    });
    if (parLabel || parId) continue;
    if (el.getAttribute("aria-label")) {
      if (el.type !== "search") sortie.etiquetteCachee.push(decrire(el));
    } else sortie.sansEtiquette.push(decrire(el) + (el.placeholder ? " (texte d'exemple seul : « " + el.placeholder.slice(0, 30) + " »)" : ""));
  }

  // Échelle typographique : le plus grand titre (h1, h2, .affiche) rapporté au texte courant (médiane des paragraphes).
  sortie.registre = (document.documentElement.getAttribute("data-registre") || "").toLowerCase();
  const titres = [...document.querySelectorAll("h1, h2, .affiche")].filter(visible);
  if (titres.some((t) => t.matches("h1, .affiche"))) {
    const tailles = [...document.querySelectorAll("p, li, dd")].filter((e) => visible(e) && e.textContent.trim().length >= 40).map((e) => parseFloat(getComputedStyle(e).fontSize)).sort((a, b) => a - b);
    const corps = tailles.length ? tailles[Math.floor(tailles.length / 2)] : parseFloat(getComputedStyle(document.body).fontSize);
    sortie.typo = { corps, titre: Math.max(...titres.map((t) => parseFloat(getComputedStyle(t).fontSize))) };
  }

  // Composition des sections : colonnes de la première rangée, inégales ou non, titre centré, média plein cadre.
  const transparent = (c) => !c || c === "transparent" || /rgba\(.*,\s*0\)$/.test(c);
  const hauts = [...document.querySelectorAll("section")].filter((s) => visible(s) && !s.parentElement.closest("section"));
  const racine = document.querySelector("main") || document.body;
  const blocs = (hauts.length >= 3 ? hauts : [...racine.children].filter((e) => visible(e) && !/^(HEADER|FOOTER|NAV|SCRIPT|STYLE)$/.test(e.tagName))).filter((s) => s.getBoundingClientRect().height >= 160);
  sortie.compositions = blocs.map((s) => {
    const rs = s.getBoundingClientRect();
    let colonnes = 1;
    let inegales = false;
    const parcourir = (el, profondeur) => {
      const enfants = [...el.children].filter((e) => visible(e) && e.getBoundingClientRect().width >= 60);
      if (enfants.length >= 2) {
        const haut = Math.min(...enfants.map((e) => e.getBoundingClientRect().top));
        const rangee = enfants.filter((e) => Math.abs(e.getBoundingClientRect().top - haut) <= 12);
        if (rangee.length > colonnes) {
          colonnes = rangee.length;
          const l = rangee.map((e) => e.getBoundingClientRect().width);
          inegales = rangee.length <= 3 && Math.max(...l) / Math.min(...l) >= 1.4;
        }
      }
      if (profondeur < 4) for (const e of enfants) parcourir(e, profondeur + 1);
    };
    parcourir(s, 0);
    const titre = s.querySelector("h1, h2, h3, .affiche");
    let centre = false;
    if (titre && visible(titre)) {
      const rt = titre.getBoundingClientRect();
      centre = getComputedStyle(titre).textAlign === "center" || (rt.width < rs.width * 0.8 && Math.abs(rt.left + rt.width / 2 - (rs.left + rs.width / 2)) < 4);
    }
    const medias = [...s.querySelectorAll("img, video, picture, svg, canvas, *")].filter((e) => {
      if (!visible(e)) return false;
      const r = e.getBoundingClientRect();
      if (r.width < L * 0.95 || r.height < 240) return false;
      return /^(IMG|VIDEO|PICTURE|SVG|CANVAS)$/i.test(e.tagName) || getComputedStyle(e).backgroundImage !== "none";
    });
    const image = [...s.querySelectorAll("img, video, picture")].some((e) => {
      const r = e.getBoundingClientRect();
      return visible(e) && r.width * r.height > rs.width * rs.height * 0.1;
    });
    return { signature: `${colonnes} colonne(s)${centre ? ", titre centré" : ""}${image ? ", image" : ""}`, colonnes, inegales, centre, titre: Boolean(titre), plein: medias.length > 0 };
  });

  // Pastille posée juste au-dessus du premier titre.
  const h1 = [...document.querySelectorAll("h1")].find(visible);
  const avant = h1 && h1.previousElementSibling;
  if (avant && visible(avant)) {
    const r = avant.getBoundingClientRect();
    const s = getComputedStyle(avant);
    const mots = avant.textContent.trim().split(/\s+/).filter(Boolean).length;
    const habillee = !transparent(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0;
    if (r.height <= 44 && mots && mots <= 6 && habillee && parseFloat(s.borderTopLeftRadius) >= r.height / 2 - 1) sortie.pastille = decrire(avant);
  }

  // Icônes posées dans un carré arrondi coloré.
  sortie.iconesCarrees = tous.filter((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 28 || r.width > 80 || Math.abs(r.width - r.height) > 2 || el.textContent.trim()) return false;
    const s = getComputedStyle(el);
    return el.querySelectorAll("svg").length === 1 && !transparent(s.backgroundColor) && parseFloat(s.borderTopLeftRadius) > 0;
  }).length;

  // Plus longue ligne de chaque paragraphe, en caractères (largeur de la ligne rapportée à la largeur moyenne d'un caractère).
  sortie.lignes = [];
  for (const p of document.querySelectorAll("p, li, dd, blockquote")) {
    const n = p.textContent.trim().replace(/\s+/g, " ").length;
    if (n < 90 || !visible(p) || p.querySelector("p, li, dd, div")) continue;
    const plage = document.createRange();
    plage.selectNodeContents(p);
    const parLigne = new Map();
    for (const r of plage.getClientRects()) if (r.width) parLigne.set(Math.round(r.bottom / 8), (parLigne.get(Math.round(r.bottom / 8)) || 0) + r.width);
    const largeursLignes = [...parLigne.values()];
    const caracteres = Math.round((Math.max(...largeursLignes) * n) / largeursLignes.reduce((a, b) => a + b, 0));
    sortie.lignes.push({ caracteres, element: decrire(p) });
  }

  // Nombres des tableaux : alignés à droite, chiffres de même largeur.
  for (const td of document.querySelectorAll("tbody td")) {
    if (!visible(td)) continue;
    const t = td.textContent.trim();
    if (!/\d/.test(t) || !/^[-+−]?[\d\s.,]+\s?(%|€|\$|£|h|min|kg|g|km|m)?$/.test(t)) continue;
    const s = getComputedStyle(td);
    if (!/right|end/.test(s.textAlign)) sortie.nombresGauche++;
    if (!/tabular-nums/.test(s.fontVariantNumeric) && !/mono/i.test(s.fontFamily)) sortie.nombresVariables++;
  }
  return JSON.stringify(sortie);
}

// Lancés dans la page : ce que montrent les animations réduites, puis ce qui n'apparaît jamais en mouvement normal.
function releverVisibles() {
  const chemin = (el) => {
    const pas = [];
    for (let e = el; e !== document.body; e = e.parentElement) pas.unshift([...e.parentElement.children].indexOf(e));
    return pas;
  };
  const sortie = [];
  for (const el of document.body.querySelectorAll("*")) {
    const texte = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!texte && !/^(IMG|VIDEO|SVG|CANVAS)$/i.test(el.tagName)) continue;
    if (el.closest("[data-selecteur-etats],[aria-hidden=true],[inert],script,style,noscript,template") || el.ownerSVGElement || !el.checkVisibility()) continue; // checkVisibility : panneau <details> fermé
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.right <= 0 || r.bottom + window.scrollY <= 0) continue;
    let opacite = 1;
    for (let e = el; e; e = e.parentElement) if (getComputedStyle(e).display !== "contents") opacite *= Number(getComputedStyle(e).opacity);
    if (opacite >= 0.5 && getComputedStyle(el).visibility === "visible") sortie.push({ chemin: chemin(el), balise: el.tagName, texte: el.textContent.trim().slice(0, 20) });
  }
  return JSON.stringify(sortie);
}
async function releverInvisibles(attendus) {
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  // Le bloc qui cache l'élément (opacité nulle, visibilité, découpe), ou null. display: none = remplacé exprès, écarté plus bas.
  const cache = (el) => {
    let opacite = 1;
    let bloc = null;
    if (getComputedStyle(el).visibility !== "visible") bloc = el;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === "contents") continue; // sans boîte : son opacité et sa découpe n'ont aucun effet
      opacite *= Number(s.opacity);
      if (Number(s.opacity) < 0.1 || /^inset\([^)]*\b100%/.test(s.clipPath)) bloc = e;
    }
    return bloc || (opacite < 0.1 ? el : null);
  };
  // Titre découpé en mots par un script : l'élément est vu dès qu'un de ses morceaux l'est.
  const vu = (el) => {
    const morceaux = [...el.querySelectorAll("*")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    const propre = !morceaux.length || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    return (propre && !cache(el)) || morceaux.some((e) => !cache(e));
  };
  let restants = [];
  for (const a of attendus) {
    let el = document.body;
    for (const i of a.chemin) el = el && el.children[i];
    if (el && el.tagName === a.balise && el.textContent.trim().slice(0, 20) === a.texte && el.checkVisibility()) restants.push(el);
  }
  const trier = () => (restants = restants.filter((el) => !vu(el)));
  const total = () => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  const pas = Math.max(window.innerHeight / 2, total() / 60);
  for (let y = 0; y < total() && restants.length; y += pas) {
    window.scrollTo({ top: y, behavior: "instant" });
    await pause(100);
    trier();
  }
  if (restants.length) await pause(1200);
  trier();
  // Seconde chance : chaque bloc caché, amené au milieu de l'écran le temps d'une révélation lente.
  for (const bloc of [...new Set(restants.map(cache))].filter(Boolean).slice(0, 8)) {
    bloc.scrollIntoView({ block: "center", behavior: "instant" });
    await pause(1000);
    trier();
  }
  const blocs = [];
  for (const bloc of new Set(restants.map(cache))) {
    if (!bloc || !bloc.getClientRects().length || blocs.some((b) => b.contains(bloc))) continue;
    // Une vue d'un carrousel : une autre vue occupe la même place.
    const r = bloc.getBoundingClientRect();
    const remplace = [...(bloc.parentElement ? bloc.parentElement.children : [])].some((e) => {
      if (e === bloc || cache(e)) return false;
      const s = e.getBoundingClientRect();
      const commun = Math.max(0, Math.min(r.right, s.right) - Math.max(r.left, s.left)) * Math.max(0, Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top));
      return commun > r.width * r.height * 0.5;
    });
    if (!remplace) blocs.push(bloc);
  }
  return JSON.stringify(
    blocs.map((b) => {
      const classe = typeof b.className === "string" ? b.className.trim().split(/\s+/)[0] : "";
      return b.tagName.toLowerCase() + (b.id ? "#" + b.id : "") + (classe ? "." + classe : "") + " « " + b.textContent.trim().replace(/\s+/g, " ").slice(0, 30) + " »";
    }),
  );
}
const RELEVES = (L) => `(${releverPage.toString()})(${L})`;

async function evaluer(page, expression) {
  const r = await page.envoyer("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

const attendreRendu = (page) => evaluer(page, "new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))");

/** Laisse finir les transitions en cours (une révélation photographiée à mi-chemin paraît pâle) ; 1,5 s au plus, animations sans fin écartées. */
const attendreTransitions = (page) =>
  evaluer(
    page,
    `(async () => {
      const deux = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await deux();
      const finies = document.getAnimations().filter((a) => a.playState === "running" && a.effect && a.timeline === document.timeline && a.effect.getComputedTiming().endTime !== Infinity);
      await Promise.race([Promise.allSettled(finies.map((a) => a.finished)), new Promise((r) => setTimeout(r, 1500))]);
      await deux();
      return true;
    })()`,
  );

async function charger(page, fichier, largeur, mouvement = "reduce") {
  await page.envoyer("Emulation.setDeviceMetricsOverride", { width: largeur, height: HAUTEUR(largeur), deviceScaleFactor: 1, mobile: false });
  await page.envoyer("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: mouvement }] });
  const charge = page.attendre("Page.loadEventFired");
  await page.envoyer("Page.navigate", { url: pathToFileURL(path.resolve(fichier)).href });
  await charge;
  await evaluer(page, "Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))]).then(() => true)");
  await evaluer(
    page,
    `(() => { const s = document.createElement("style"); s.textContent = "[data-selecteur-etats]{display:none!important}html{scroll-behavior:auto!important}"; document.head.appendChild(s); return true; })()`,
  );
  await attendreRendu(page);
}

/** Les positions des captures : une par hauteur d'écran, ou max positions réparties du haut au bas d'une page plus longue. */
function positions(totale, hauteur, max) {
  const n = Math.max(1, Math.ceil((totale - 2) / hauteur));
  if (n <= max || max < 2) return Array.from({ length: Math.min(n, max) }, (_, k) => k * hauteur);
  return Array.from({ length: max }, (_, k) => Math.round((k * (totale - hauteur)) / (max - 1)));
}

/** Captures d'une hauteur d'écran, du haut de la page vers le bas. */
async function capturerEcrans(page, largeur, max, prefixe) {
  const hauteur = HAUTEUR(largeur);
  const totale = await evaluer(page, "Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)");
  const n = Math.max(1, Math.ceil((totale - 2) / hauteur));
  const fichiers = [];
  for (const [k, haut] of positions(totale, hauteur, max).entries()) {
    await evaluer(page, `(window.scrollTo({ top: ${haut}, behavior: "instant" }), true)`);
    await attendreTransitions(page);
    const { data } = await page.envoyer("Page.captureScreenshot", { format: "png" });
    const fichier = `${prefixe}-${k + 1}.png`;
    fs.writeFileSync(fichier, Buffer.from(data, "base64"));
    fichiers.push(fichier);
  }
  await evaluer(page, `(window.scrollTo({ top: 0, behavior: "instant" }), true)`);
  return { fichiers, coupee: n > max ? n : 0 };
}

/** Seuils de regles-ui.md § 2 : le plus grand titre rapporté au texte courant. */
const SEUIL_TITRE = (registre, largeur) => (registre !== "vitrine" ? 2 : largeur >= 1024 ? 4.5 : 2.5);

/** Échelle typographique, composition et tics d'IA visibles dans le rendu (regles-ui.md § 2, composition.md, anti-patterns.md). */
function constatsDeComposition(releve, largeur) {
  const constats = [];
  const vitrine = releve.registre === "vitrine";
  const virgule = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
  if (releve.typo) {
    const fois = releve.typo.titre / releve.typo.corps;
    const seuil = SEUIL_TITRE(releve.registre, largeur);
    if (fois < seuil)
      constats.push({ gravite: "🟠", nom: `Échelle typographique timide : le plus grand titre fait ${virgule(fois)} fois le texte (${Math.round(releve.typo.titre)} px pour ${Math.round(releve.typo.corps)} px), ${virgule(seuil)} fois au moins${vitrine ? " en vitrine à cette largeur" : ""}`, source: "regles-ui.md" });
  }
  const sections = releve.compositions || [];
  if (largeur >= 1024 && sections.length >= 3) {
    if (vitrine)
      for (let k = 0; k + 2 < sections.length; k++)
        if (sections[k].signature === sections[k + 1].signature && sections[k].signature === sections[k + 2].signature) {
          constats.push({ gravite: "🟠", nom: `Sections bâties sur le même modèle : sections ${k + 1} à ${k + 3} (${sections[k].signature})`, source: "anti-patterns.md" });
          break;
        }
    const avecTitre = sections.filter((s) => s.titre);
    if (avecTitre.length >= 3 && avecTitre.filter((s) => s.centre).length / avecTitre.length >= 0.75)
      constats.push({ gravite: "🟠", nom: `Tout est centré : ${avecTitre.filter((s) => s.centre).length} titres de section sur ${avecTitre.length}`, source: "anti-patterns.md" });
    const affiche = releve.typo && releve.typo.titre / releve.typo.corps >= 6;
    if (vitrine && !sections.some((s) => s.inegales || s.plein) && !affiche)
      constats.push({ gravite: "🟠", nom: "Composition sans rupture : ni colonnes inégales, ni plein cadre, ni titre d'affiche", source: "composition.md" });
  }
  if (releve.pastille) constats.push({ gravite: "🟠", nom: `Pastille au-dessus du titre d'ouverture : ${releve.pastille}`, source: "anti-patterns.md" });
  if (releve.iconesCarrees >= 3) constats.push({ gravite: "🟠", nom: `Icônes dans des carrés arrondis colorés, en série : ${releve.iconesCarrees}`, source: "anti-patterns.md" });
  return constats;
}

function constatsDuRendu(releve, largeur) {
  const constats = [];
  if (releve.depassent.length || releve.largeur > largeur + 1)
    constats.push({ gravite: "🔴", nom: `La page déborde en largeur (${releve.largeur} px pour un écran de ${largeur} px)${releve.depassent.length ? " : " + releve.depassent.join(" ; ") : ""}`, source: SOURCE });
  if (releve.cibles.length) constats.push({ gravite: "🟠", nom: `Cibles tactiles sous 44 × 44 px : ${releve.cibles.length} (${releve.cibles.slice(0, 3).join(" ; ")}${releve.cibles.length > 3 ? " ; …" : ""})`, source: SOURCE });
  for (const src of releve.images) constats.push({ gravite: "🟠", nom: `Image non chargée : ${src}`, source: "rendu" });
  const exemples = (liste) => `${liste.slice(0, 3).join(" ; ")}${liste.length > 3 ? " ; …" : ""}`;
  if (releve.imbriquees.length) constats.push({ gravite: "🔴", nom: `Cartes dans des cartes : ${releve.imbriquees.length} (${exemples(releve.imbriquees)})`, source: "anti-patterns.md" });
  for (const g of releve.grilles) constats.push({ gravite: "🔴", nom: `Grille de cartes identiques icône + titre + texte : ${g}`, source: "anti-patterns.md" });
  if (releve.sansEtiquette.length) constats.push({ gravite: "🔴", nom: `Champ sans étiquette : ${releve.sansEtiquette.length} (${exemples(releve.sansEtiquette)})`, source: "anti-patterns.md" });
  if (releve.etiquetteCachee.length) constats.push({ gravite: "🟠", nom: `Champ sans étiquette visible (nom lu seulement par les lecteurs d'écran) : ${releve.etiquetteCachee.length} (${exemples(releve.etiquetteCachee)})`, source: SOURCE });
  const permises = Math.ceil(releve.sections / 3);
  if (releve.etiquettes > permises) constats.push({ gravite: "🟠", nom: `Petites étiquettes en capitales au-dessus des titres : ${releve.etiquettes} pour ${releve.sections} section(s), ${permises} au plus`, source: "anti-patterns.md" });
  constats.push(...constatsDeComposition(releve, largeur));
  const longues = largeur >= 1600 ? (releve.lignes || []).filter((l) => l.caracteres > LIGNE_MAX) : [];
  if (longues.length) constats.push({ gravite: "🟠", nom: `Ligne trop longue sur grand écran : ${longues.length} (${exemples(longues.map((l) => `${l.element}, ${l.caracteres} caractères`))}), 65 à 75 visés`, source: SOURCE });
  if (releve.nombresGauche) constats.push({ gravite: "🟢", nom: `Nombres de tableau non alignés à droite : ${releve.nombresGauche} cellule(s)`, source: "motifs.md" });
  if (releve.nombresVariables) constats.push({ gravite: "🟢", nom: `Nombres de tableau sans chiffres de même largeur (font-variant-numeric: tabular-nums) : ${releve.nombresVariables} cellule(s)`, source: "motifs.md" });
  return constats;
}

/** Une maquette : ses captures vont dans captures/, à côté d'elle. */
function capturerPage(page, fichier, base) {
  return regarder(page, {
    nom: path.basename(fichier, ".html"),
    titre: path.relative(base, fichier).split(path.sep).join("/"),
    dossier: path.join(path.dirname(fichier), "captures"),
    base,
    largeurs: largeurs(path.basename(fichier)),
    etats: true,
    ouvrir: (largeur, mouvement) => charger(page, fichier, largeur, mouvement),
  });
}

/**
 * Regarde une page entière, maquette ou application en marche (ecran-complet.js) : captures, contrôles du rendu, contenu
 * resté invisible, gestes. ouvrir(largeur, mouvement) la recharge ; registre : celui d'une page qui ne le déclare pas ;
 * etats : cliquer sur le sélecteur d'états d'une maquette (jamais dans une application : l'outil n'y clique pas) ;
 * bouton : gravité d'un bouton sans réponse au survol. Rend { page, captures, constats, avertissements }.
 */
async function regarder(page, { nom, titre, dossier, base, largeurs: { capturees, mesurees, grandes }, ouvrir: rouvrir, etats: parcourirEtats = false, registre, bouton }) {
  const relever = async (largeur) => {
    const releve = JSON.parse(await evaluer(page, RELEVES(largeur)));
    return { ...releve, registre: releve.registre || registre || "" };
  };
  fs.mkdirSync(dossier, { recursive: true });
  for (const f of fs.readdirSync(dossier)) if (f.startsWith(`${nom}-`) && /^(390|1280|1920)-.*\.png$/.test(f.slice(nom.length + 1))) fs.rmSync(path.join(dossier, f), { force: true });
  const relatif = (f) => path.relative(base, f).split(path.sep).join("/");
  const resultat = { page: titre, captures: [], constats: [], avertissements: new Set() };

  for (const largeur of mesurees) {
    await rouvrir(largeur);
    for (const c of constatsDuRendu(await relever(largeur), largeur)) if (c.gravite === "🔴") resultat.constats.push({ ...c, largeur });
  }
  for (const largeur of capturees) {
    await rouvrir(largeur);
    const releve = await relever(largeur);
    for (const c of constatsDuRendu(releve, largeur)) resultat.constats.push({ ...c, largeur });
    for (const p of releve.polices) resultat.avertissements.add(`Police web non chargée : ${p} (réseau coupé, ou domaine absent du bac à sable) ; les captures montrent la police de secours.`);

    const normal = await capturerEcrans(page, largeur, MAX_ECRANS.normal, path.join(dossier, `${nom}-${largeur}`));
    resultat.captures.push({ largeur, etat: "normal", fichiers: normal.fichiers.map(relatif) });
    if (normal.coupee) resultat.avertissements.add(`${nom} à ${largeur} px : ${normal.coupee} hauteurs d'écran, ${MAX_ECRANS.normal} captures réparties du haut au bas.`);

    const attendus = await evaluer(page, `(${releverVisibles.toString()})()`);

    const etats = !parcourirEtats ? [] : JSON.parse(await evaluer(page, `JSON.stringify([...new Set([...document.querySelectorAll("[data-etat]")].map((e) => e.getAttribute("data-etat")))])`));
    for (const etat of etats.slice(1)) {
      const nomEtat = String(etat).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "etat";
      await evaluer(page, `(() => { const b = document.querySelector('[data-etat="${String(etat).replace(/["\\]/g, "")}"]'); if (b) b.click(); return true; })()`);
      await attendreRendu(page);
      const r = await relever(largeur);
      for (const c of constatsDuRendu(r, largeur)) if (c.gravite === "🔴") resultat.constats.push({ ...c, largeur, etat });
      const ecrans = await capturerEcrans(page, largeur, MAX_ECRANS.etat, path.join(dossier, `${nom}-${largeur}-${nomEtat}`));
      resultat.captures.push({ largeur, etat, fichiers: ecrans.fichiers.map(relatif) });
    }

    await rouvrir(largeur, "no-preference");
    const invisibles = JSON.parse(await evaluer(page, `(${releverInvisibles.toString()})(${attendus})`));
    if (invisibles.length)
      resultat.constats.push({ gravite: "🔴", nom: `Contenu resté invisible en mouvement normal : ${invisibles.length} (${invisibles.slice(0, 3).join(" ; ")}${invisibles.length > 3 ? " ; …" : ""})`, source: "rendu", largeur });
    if (largeur >= 1024) {
      const gestes = await essayer(page, { prefixe: path.join(dossier, `${nom}-${largeur}`), bouton });
      for (const c of gestes.constats) resultat.constats.push({ ...c, largeur });
      for (const a of gestes.avertissements) resultat.avertissements.add(`${nom} à ${largeur} px : ${a}`);
      if (gestes.captures.length) resultat.captures.push({ largeur, etat: "gestes (clavier, survol avant et après)", fichiers: gestes.captures.map(relatif) });
    }
  }
  for (const largeur of grandes) {
    await rouvrir(largeur);
    for (const c of constatsDuRendu(await relever(largeur), largeur)) if (c.gravite === "🔴" || /^Ligne trop longue/.test(c.nom)) resultat.constats.push({ ...c, largeur });
    const ecran = await capturerEcrans(page, largeur, 1, path.join(dossier, `${nom}-${largeur}`));
    resultat.captures.push({ largeur, etat: "normal, premier écran", fichiers: ecran.fichiers.map(relatif) });
  }
  return resultat;
}

async function principal(args) {
  const chemin = args[0];
  if (!chemin) {
    console.error("Usage : pulse-aidd maquettes capturer <fichier.html|dossier>");
    return 2;
  }
  if (!fs.existsSync(chemin)) {
    console.error(`Chemin introuvable : ${chemin}`);
    return 2;
  }
  const liste = pages(chemin);
  if (!liste.length) {
    console.error(`Aucune page HTML dans ${chemin}.`);
    return 2;
  }
  const navigateur = trouverNavigateur();
  if (!navigateur) {
    console.log("❓ Aucun navigateur trouvé (Google Chrome, Microsoft Edge ou Chromium) : captures impossibles. Installez Chrome ou Edge, ou indiquez le chemin du navigateur dans la variable CHROME_PATH.");
    return 3;
  }
  let page;
  try {
    page = await ouvrir(navigateur.chemin);
  } catch (e) {
    console.log(`❓ Le navigateur (${navigateur.origine}) n'a pas pu s'ouvrir : ${e.message}. Captures impossibles.`);
    return 3;
  }
  const base = fs.statSync(chemin).isFile() ? path.dirname(chemin) : chemin;
  const resultats = [];
  try {
    for (const f of liste) resultats.push(await capturerPage(page, f, base));
  } catch (e) {
    console.log(`❓ Captures interrompues : ${e.message}.`);
    return 3;
  } finally {
    await page.fermer();
  }

  const sansCapture = pagesSansCapture(resultats, base);
  if (sansCapture.length) {
    console.log(`❓ Aucune capture produite pour : ${sansCapture.join(", ")} (navigateur : ${navigateur.origine}). Relancez la commande ; si cela recommence, fermez les fenêtres du navigateur ouvertes et réessayez.`);
    return 3;
  }

  console.log(`Captures (navigateur : ${navigateur.origine}), à ouvrir avec l'outil Read :`);
  for (const r of resultats) for (const c of r.captures) console.log(`- ${r.page}, ${c.largeur} px, état ${c.etat} : ${c.fichiers.join(", ")}`);
  const avertissements = resultats.flatMap((r) => [...r.avertissements]);
  if (avertissements.length) console.log("\n" + [...new Set(avertissements)].map((a) => `⚠️ ${a}`).join("\n"));
  const constats = resultats.flatMap((r) => r.constats.map((c) => ({ ...c, page: r.page })));
  if (!constats.length) {
    console.log("\nAucun défaut détecté dans le rendu. Regardez les captures pour le reste.");
    return 0;
  }
  console.log("");
  for (const c of constats) console.log(`${c.gravite} ${c.page} (${c.largeur} px${c.etat ? `, état ${c.etat}` : ""})  ${c.nom}  (${c.source})`);
  const n = (g) => constats.filter((c) => c.gravite === g).length;
  console.log(`\n${constats.length} constat(s) : 🔴 ${n("🔴")} · 🟠 ${n("🟠")} · 🟢 ${n("🟢")}`);
  return n("🔴") ? 1 : 0;
}

if (require.main === module) principal(process.argv.slice(2)).then((code) => (process.exitCode = code));

module.exports = { principal, largeurs, positions, pages, pagesSansCapture, constatsDeComposition, constatsDuRendu, RELEVES, nonVide, evaluer, regarder };
