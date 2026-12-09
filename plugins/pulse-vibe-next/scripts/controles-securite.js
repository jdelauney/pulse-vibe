#!/usr/bin/env node
// Pulse Next.js – contrôles de sécurité du code, appliqués par le cœur (contrat des packs : ligne « controles: » de
// `pulse-pile-next info`) à la fin de chaque tour, sur les seuls fichiers écrits pendant le tour, et par
// `pulse-aidd defauts`.
//
// Les règles sont celles que chaque projet vérifie dans `npm test` (templates/squelette/tests/helpers/motifs-securite.mjs,
// une seule source), plus trois règles de relecture propres à ce module. Les routes et les appels que le projet a
// inscrits dans tests/securite.test.ts (ROUTES_SANS_ORIGINE, APPELS_COUTEUX) sont relus ici.
//
// Niveaux (doctrine des hooks, CLAUDE.md du dépôt) :
//  - exiger (🔴, fin de tour bloquée) : règles sans faux positif mesuré sur le squelette, le code de chaque recette et
//    les entités générées (tests/motifs-securite.test.js) : configuration-ouverte, sql-brut, secret-compare,
//    redirection-ouverte, corps-sans-borne, secret-public ;
//  - informer (🟠, pour le relecteur, par `pulse-aidd defauts`) : action-sans-client, route-sans-origine,
//    get-qui-ecrit, envoi-sans-limite (elles dépendent de ce que le projet a inscrit), html-brut, erreur-exposee,
//    adresse-variable (motifs plus larges).
//
// Module : constats(racine, fichier, contenu, { graves }) → [{ gravite, ligne, code, message }], REGLES.
"use strict";

const fs = require("fs");
const path = require("path");

const MOTIFS = path.join(__dirname, "..", "templates", "squelette", "tests", "helpers", "motifs-securite.mjs");
const GRAVES = new Set(["configuration-ouverte", "sql-brut", "secret-compare", "redirection-ouverte", "corps-sans-borne", "secret-public"]);
const APPELS_PAR_DEFAUT = ["getEnvoyeurEmail("];

/** Les règles du projet, chargées une fois (module ESM lu par require, sans l'avertissement de Node 22). */
let motifs = null;
function chargerMotifs() {
  if (motifs) return motifs;
  const emettre = process.emitWarning;
  process.emitWarning = () => {};
  try {
    motifs = require(MOTIFS);
  } finally {
    process.emitWarning = emettre;
  }
  return motifs;
}

/** ROUTES_SANS_ORIGINE et APPELS_COUTEUX lus dans tests/securite.test.ts du projet (valeurs par défaut sans lui). */
function reglagesDu(racine) {
  let texte = "";
  try {
    texte = fs.readFileSync(path.join(racine, "tests", "securite.test.ts"), "utf8");
  } catch {
    return { routesSansOrigine: {}, appelsCouteux: APPELS_PAR_DEFAUT };
  }
  const bloc = (nom, ouvre, ferme) => {
    const debut = texte.indexOf(nom);
    if (debut < 0) return "";
    const o = texte.indexOf(ouvre, texte.indexOf("=", debut));
    const f = texte.indexOf(ferme, o);
    return o < 0 || f < 0 ? "" : texte.slice(o, f);
  };
  const routesSansOrigine = {};
  for (const m of bloc("ROUTES_SANS_ORIGINE", "{", "};").matchAll(/"([^"]+)"\s*:\s*"([^"]*)"/g)) routesSansOrigine[m[1]] = m[2];
  const appels = [...bloc("APPELS_COUTEUX", "[", "];").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  return { routesSansOrigine, appelsCouteux: appels.length ? appels : APPELS_PAR_DEFAUT };
}

const SOURCE = /\.(ts|tsx)$/;
const ECARTES = /(^|\/)(node_modules|\.next|tests?|__tests__|e2e|drizzle|docs|aidd_docs)\/|\.(test|spec)\.tsx?$/;
const SERVEUR = (f, texte) => /(^|\/)(route|proxy)\.ts$|\.(webhook|action|adapter|repository|use-case)\.ts$/.test(f) || /^\s*["']use server["']/.test(texte) || /^import\s+["']server-only["']/m.test(texte);

/** Règles de relecture propres au module (🟠) : { code, message, concerne(f, texte), trouver(texte) → [ligne] }. */
const RELECTURE = [
  {
    code: "html-brut",
    message: "dangerouslySetInnerHTML insère du HTML sans protection : seul le composant JsonLd (données structurées) s'en sert ; un texte saisi passe par DOMPurify, ou s'affiche comme texte",
    concerne: (f) => /\.tsx$/.test(f),
    trouver: (texte) => (/DOMPurify|JsonLd|application\/ld\+json/.test(texte) ? [] : lignes(texte, /dangerouslySetInnerHTML/)),
  },
  {
    code: "erreur-exposee",
    message: "Le message d'une erreur technique part au navigateur : il peut révéler la base ou le code. Répondez avec reponseErreur() ou un message écrit pour la personne",
    concerne: SERVEUR,
    trouver: (texte) => lignes(texte, /(Response\.json|NextResponse\.json|returnServerError|new Response)\([^)\n]*(\b\w*(err|erreur|error|e)\.message\b|String\(\s*(err|erreur|error|e)\s*\))/),
  },
  {
    code: "adresse-variable",
    message: "fetch() côté serveur vers une adresse fournie de l'extérieur peut viser le réseau interne (SSRF) : vérifiez l'adresse avant l'appel (recette adresse-externe)",
    concerne: SERVEUR,
    trouver: (texte) => lignes(texte, /\bfetch\(\s*(?!["'`]|new URL\(\s*["'`]|env\.|process\.env\.)[a-z]\w*(\.\w+)*\s*[,)]/),
  },
];

function lignes(texte, motif) {
  const global = new RegExp(motif.source, `${motif.flags.replace("g", "")}g`);
  return [...texte.matchAll(global)].map((m) => texte.slice(0, m.index).split("\n").length);
}

/** Les constats d'un fichier (chemin relatif à la racine du projet) ; { graves: true } : les 🔴 seulement. */
function constats(racine, fichier, contenu, { graves = false } = {}) {
  const f = String(fichier).replace(/\\/g, "/");
  if (ECARTES.test(f) || !(SOURCE.test(f) || /^next\.config\.(ts|mjs|js)$/.test(f))) return [];
  const { constater, VERIFICATIONS, sansCommentaires } = chargerMotifs();
  const res = [];
  const ajouter = (code, message, ligne) => {
    const gravite = GRAVES.has(code) ? "🔴" : "🟠";
    if (graves && gravite !== "🔴") return;
    res.push({ gravite, ligne, code, message: `${f}, ligne ${ligne} : ${message} (sécurité, ${code}).` });
  };
  const messages = Object.fromEntries(VERIFICATIONS.map((v) => [v.code, v.message.replace(/\.$/, "")]));
  const trouves = constater([{ chemin: f, contenu }], reglagesDu(racine));
  for (const [code, liste] of Object.entries(trouves)) for (const c of liste) ajouter(code, messages[code], c.ligne);
  if (!graves) {
    const texte = sansCommentaires(contenu);
    for (const r of RELECTURE) if (r.concerne(f, texte)) for (const l of r.trouver(texte)) ajouter(r.code, r.message, l);
  }
  return res.sort((a, b) => a.ligne - b.ligne);
}

const REGLES = () => [...chargerMotifs().VERIFICATIONS.map((v) => v.code), ...RELECTURE.map((r) => r.code)];

module.exports = { constats, REGLES, RELECTURE, GRAVES, reglagesDu };
