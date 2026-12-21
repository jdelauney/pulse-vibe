// Pulse – les gestes d'une personne sur une page ouverte : la touche Tab et la souris (/pulse:ui, verifier).
//
// essayer(page, { prefixe, bouton }) : `page` vient de scripts/navigateur.js, déjà chargée, à la largeur voulue et en
// mouvement normal. Rend { constats, avertissements, captures } ; prefixe : où écrire <prefixe>-focus.png et
// <prefixe>-survol-<n>-avant.png / -apres.png (sans lui, aucune image) ; bouton : gravité d'un bouton sans réponse au survol.
//
// Clavier : Tab depuis le haut de la page ; focus sans changement visible 🔴, clavier bloqué sur un élément 🔴, focus sur
// un élément invisible 🟠. Survol : une cible par modèle (balise, classes, zone) ; bouton sans réponse 🟠, liens 🟢.
// Une cible répond quand un style calculé change (elle, ses pseudo-éléments, ses enfants) ou que l'image de sa zone change ;
// une zone qui bouge déjà au repos se juge sur les styles seuls.
// Aucun clic, aucune touche Entrée, aucune saisie : rien ne s'envoie, rien ne se supprime dans une vraie application.
// Un geste qui échoue donne un avertissement, jamais un constat.
"use strict";

const fs = require("fs");

const ARRETS_MAX = 40;
const CIBLES_MAX = 12;
const DUREE = { clavier: 8000, survol: 6000 }; // ms au plus ; un parcours complet en prend 4 à 8 sur une page courante

// Installé dans la page (sérialisé par toString) : ce que partagent les deux parcours.
/* global document, window, getComputedStyle */
function installer() {
  const style = document.createElement("style");
  style.textContent = "*{caret-color:transparent!important}html{scroll-behavior:auto!important}";
  document.head.appendChild(style);
  const PROPRIETES = ["color", "backgroundColor", "backgroundImage", "backgroundSize", "backgroundPosition", "borderTopColor", "borderBottomColor", "borderTopWidth", "borderBottomWidth", "boxShadow", "textDecorationLine", "textDecorationColor", "textUnderlineOffset", "textDecorationThickness", "opacity", "visibility", "transform", "translate", "scale", "rotate", "clipPath", "filter", "letterSpacing", "fontWeight", "width", "height", "fill", "stroke"];
  const p = {
    decrire(el) {
      const classe = typeof el.className === "string" ? el.className.trim().split(/\s+/)[0] : "";
      const texte = (el.getAttribute("aria-label") || el.textContent || el.value || el.getAttribute("placeholder") || el.getAttribute("name") || "").trim().replace(/\s+/g, " ").slice(0, 30);
      return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (classe ? "." + classe : "") + (texte ? " « " + texte + " »" : "");
    },
    modele: (el) => [el.tagName, el.type || "", typeof el.className === "string" ? el.className.trim().split(/\s+/).sort().join(".") : "", (el.closest("header, nav, main, aside, footer") || document.body).tagName].join("|"),
    visible(el) {
      if (!el.checkVisibility()) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || r.top >= window.innerHeight || r.left >= window.innerWidth) return false;
      let opacite = 1;
      for (let e = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.display === "contents") continue; // sans boîte : son opacité n'a aucun effet
        opacite *= Number(s.opacity);
        if (s.visibility === "hidden" && e === el) return false;
        if (/^inset\([^)]*\b(100|50)%/.test(s.clipPath)) return false;
      }
      return opacite >= 0.1;
    },
    // Une case ou un choix redessiné : le champ est caché, son étiquette porte l'apparence.
    porteur(el) {
      const etiquette = el.labels && el.labels[0];
      return !p.visible(el) && etiquette && p.visible(etiquette) ? etiquette : el;
    },
    styles(el) {
      const lire = (e, pseudo) => {
        const s = getComputedStyle(e, pseudo);
        return PROPRIETES.map((n) => s[n]).join("|") + (s.outlineStyle === "none" ? "" : [s.outlineStyle, s.outlineWidth, s.outlineColor, s.outlineOffset].join("|"));
      };
      return [lire(el), lire(el, "::before"), lire(el, "::after"), ...[...el.querySelectorAll("*")].slice(0, 20).map((e) => lire(e))].join("#");
    },
    // La plus longue transition de l'élément et de ses enfants, en ms (600 au plus).
    attente(el) {
      const ms = (liste) => Math.max(0, ...liste.split(",").map((d) => (d.includes("ms") ? parseFloat(d) : parseFloat(d) * 1000) || 0));
      const durees = [el, ...[...el.querySelectorAll("*")].slice(0, 20)].flatMap((e) => [null, "::before", "::after"].map((x) => {
        const s = getComputedStyle(e, x);
        return Math.max(ms(s.transitionDuration) + ms(s.transitionDelay), s.animationName === "none" ? 0 : ms(s.animationDuration));
      }));
      return Math.min(600, Math.max(0, ...durees)) + 40;
    },
    zone(el) {
      const r = el.getBoundingClientRect();
      const gauche = Math.max(0, r.left - 8);
      const haut = Math.max(0, r.top - 8);
      return { x: gauche + window.scrollX, y: haut + window.scrollY, width: Math.max(1, Math.min(window.innerWidth, r.right + 8) - gauche), height: Math.max(1, Math.min(window.innerHeight, r.bottom + 8) - haut) };
    },
    /** Un point de l'élément où la souris le touche vraiment, ou null (recouvert). */
    point(el) {
      const r = [...el.getClientRects()].sort((a, b) => b.width * b.height - a.width * a.height)[0];
      if (!r) return null;
      for (const [fx, fy] of [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.2], [0.5, 0.8]]) {
        const [x, y] = [r.left + r.width * fx, r.top + r.height * fy];
        const dessus = document.elementFromPoint(x, y);
        if (dessus && (el === dessus || el.contains(dessus))) return { x, y };
      }
      return null;
    },
    tabulables: () => [...document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]")].filter((e) => e.tabIndex >= 0 && !e.disabled && e.checkVisibility()).length,
    cibles() {
      const plein = (c) => c && c !== "transparent" && !/(,|\/)\s*0\)$/.test(c);
      const vus = new Map();
      for (const el of document.querySelectorAll("a[href], button, summary, [role=button], input[type=submit], input[type=button]")) {
        if (el.disabled || el.closest("[data-selecteur-etats],[aria-hidden=true],[inert],[aria-disabled=true]")) continue;
        if (el.getAttribute("aria-current") && el.getAttribute("aria-current") !== "false") continue;
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        if (!el.checkVisibility() || r.width < 4 || r.height < 4 || s.visibility === "hidden" || vus.has(p.modele(el))) continue;
        const habille = el.tagName !== "SUMMARY" && (el.tagName !== "A" || (parseFloat(s.paddingLeft) >= 8 && (plein(s.backgroundColor) || (parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0 && plein(s.borderTopColor)))));
        vus.set(p.modele(el), { el, bouton: habille, rang: habille ? 0 : el.closest("footer") ? 3 : el.closest("header, nav") ? 2 : 1 });
      }
      p.liste = [...vus.values()].sort((a, b) => a.rang - b.rang);
      return p.liste.map((c) => ({ nom: p.decrire(c.el), bouton: c.bouton }));
    },
  };
  window.__pulseGestes = p;
  window.scrollTo(0, 0);
  return true;
}

async function evaluer(page, expression) {
  const r = await page.envoyer("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
/** Lance une fonction dans la page, avec p = les outils installés ; rend sa valeur. */
const dans = async (page, fonction, ...args) => JSON.parse((await evaluer(page, `Promise.resolve((${fonction.toString()})(window.__pulseGestes, ...${JSON.stringify(args)})).then((v) => JSON.stringify(v === undefined ? null : v))`)));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const imageDe = async (page, clip) => (await page.envoyer("Page.captureScreenshot", { format: "png", clip: { ...clip, scale: 1 } })).data;
const souris = (page, x, y) => page.envoyer("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });

async function tabuler(page) {
  for (const type of ["rawKeyDown", "keyUp"]) await page.envoyer("Input.dispatchKeyEvent", { type, key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
}

async function parcourirClavier(page, ecrire, echeance) {
  const muets = [];
  const invisibles = [];
  let bloque = null;
  let interrompu = 0;
  const modeles = new Set();
  const total = await dans(page, (p) => p.tabulables());
  for (let n = 1; n <= ARRETS_MAX; n++) {
    if (Date.now() > echeance) {
      interrompu = n - 1;
      break;
    }
    await tabuler(page);
    const arret = await dans(page, async (p) => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      p.repete = p.el === el ? (p.repete || 1) + 1 : 1;
      p.premier = p.premier || el;
      const boucle = p.el && p.el !== el && el === p.premier;
      p.el = el;
      let porteur = p.porteur(el);
      // Bloc pas encore révélé au défilement : lui laisser le temps d'apparaître.
      if (!p.visible(porteur)) await new Promise((r) => setTimeout(r, 700));
      porteur = p.porteur(el);
      p.cible = porteur;
      const visible = p.visible(porteur);
      if (visible && !p.point(porteur)) porteur.scrollIntoView({ block: "center", behavior: "instant" });
      // Ces éléments gardent le focus pendant que Tab parcourt leurs propres commandes.
      const interne = /^(IFRAME|OBJECT|EMBED|VIDEO|AUDIO)$/.test(el.tagName) || Boolean(el.shadowRoot) || /^(date|time|month|week|datetime-local)$/.test(el.type || "");
      return { nom: p.decrire(el), modele: p.modele(el), visible, boucle, repete: interne ? 1 : p.repete, interne, attente: p.attente(porteur), zone: p.zone(porteur) };
    });
    if (!arret || arret.boucle) break;
    if (arret.repete >= 3) {
      if (total > 1) bloque = arret.nom;
      break;
    }
    if (arret.repete > 1 || arret.interne) continue;
    if (!arret.visible) {
      invisibles.push(arret.nom);
      continue;
    }
    if (modeles.has(arret.modele)) continue;
    modeles.add(arret.modele);
    await pause(arret.attente);
    const avec = { styles: await dans(page, (p) => p.styles(p.cible)), image: await imageDe(page, arret.zone) };
    if (modeles.size === 1) ecrire("focus", avec.image);
    await dans(page, (p) => p.el.blur());
    await pause(arret.attente);
    const sans = { styles: await dans(page, (p) => p.styles(p.cible)), image: await imageDe(page, arret.zone) };
    const stable = sans.image === (await imageDe(page, arret.zone));
    await dans(page, (p) => p.el.focus({ preventScroll: true }));
    // Zone immobile : l'image tranche (un contour transparent change un style, pas ce qui se voit).
    if (stable ? avec.image === sans.image : avec.styles === sans.styles) muets.push(arret.nom);
  }
  await dans(page, () => document.activeElement && document.activeElement.blur());
  return { muets, invisibles, bloque, interrompu, total };
}

async function parcourirSurvol(page, ecrire, echeance) {
  const cibles = await dans(page, (p) => p.cibles());
  const muets = [];
  let essayees = 0;
  let images = 0;
  for (const [i, cible] of cibles.slice(0, CIBLES_MAX).entries()) {
    if (Date.now() > echeance) break;
    essayees++;
    await souris(page, 0, 0);
    const place = await dans(page, async (p, k) => {
      const { el } = p.liste[k];
      el.scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise((r) => setTimeout(r, 60));
      if (!p.visible(el)) await new Promise((r) => setTimeout(r, 700));
      return p.visible(el) ? { point: p.point(el), zone: p.zone(el), attente: p.attente(el) } : null;
    }, i);
    if (!place || !place.point) continue; // recouverte ou invisible : rien à juger ici
    const styles = () => dans(page, (p, k) => p.styles(p.liste[k].el), i);
    const avant = { styles: await styles(), image: await imageDe(page, place.zone) };
    const stable = avant.image === (await imageDe(page, place.zone));
    await souris(page, place.point.x, place.point.y);
    await pause(place.attente);
    const apres = { styles: await styles(), image: await imageDe(page, place.zone) };
    if (images < 2) {
      images++;
      ecrire(`survol-${images}-avant`, avant.image);
      ecrire(`survol-${images}-apres`, apres.image);
    }
    if (avant.styles === apres.styles && (!stable || avant.image === apres.image)) muets.push(cible);
  }
  await souris(page, 0, 0);
  return { muets, essayees, total: cibles.length };
}

async function essayer(page, { prefixe = null, bouton = "🟠" } = {}) {
  const constats = [];
  const avertissements = [];
  const captures = [];
  const ecrire = (nom, image) => {
    if (!prefixe) return;
    const fichier = `${prefixe}-${nom}.png`;
    fs.writeFileSync(fichier, Buffer.from(image, "base64"));
    captures.push(fichier);
  };
  const exemples = (liste) => `${liste.length} (${liste.slice(0, 3).join(" ; ")}${liste.length > 3 ? " ; …" : ""})`;
  try {
    const adresse = await evaluer(page, "location.href.split('#')[0]");
    await evaluer(page, `(${installer.toString()})()`);
    const c = await parcourirClavier(page, ecrire, Date.now() + DUREE.clavier);
    if (c.muets.length) constats.push({ gravite: "🔴", nom: `Focus sans changement visible au clavier : ${exemples(c.muets)}`, source: "anti-patterns.md" });
    if (c.bloque) constats.push({ gravite: "🔴", nom: `Clavier bloqué : la touche Tab reste sur ${c.bloque}`, source: "regles-ui.md" });
    if (c.invisibles.length) constats.push({ gravite: "🟠", nom: `Focus sur un élément invisible : ${exemples(c.invisibles)}`, source: "regles-ui.md" });
    if (c.interrompu) avertissements.push(`Clavier : ${c.interrompu} arrêts essayés sur ${c.total} éléments, le reste n'a pas été parcouru.`);
    if ((await evaluer(page, "location.href.split('#')[0]")) !== adresse) throw new Error("la page a changé d'adresse pendant le parcours au clavier");
    const s = await parcourirSurvol(page, ecrire, Date.now() + DUREE.survol);
    const boutons = s.muets.filter((m) => m.bouton).map((m) => m.nom);
    const liens = s.muets.filter((m) => !m.bouton).map((m) => m.nom);
    if (boutons.length) constats.push({ gravite: bouton, nom: `Bouton sans réponse au survol : ${exemples(boutons)}`, source: "regles-ui.md" });
    if (liens.length) constats.push({ gravite: "🟢", nom: `Lien sans réponse au survol : ${exemples(liens)}`, source: "regles-ui.md" });
    if (s.essayees < s.total) avertissements.push(`Survol : ${s.essayees} modèles de cibles essayés sur ${s.total}.`);
  } catch (e) {
    avertissements.push(`Gestes interrompus : ${String(e.message).split("\n")[0]}.`);
  }
  return { constats, avertissements, captures };
}

module.exports = { essayer, ARRETS_MAX, CIBLES_MAX };
