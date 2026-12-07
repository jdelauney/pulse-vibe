#!/usr/bin/env node
// Pulse Next.js – lecture stricte des lignes « **Hébergement** : … » et « **Base** : … » de docs/technical.md.
//
// Lecture insensible à la casse et aux accents (« **hebergement** : Docker » → docker) ; seul le premier mot de la valeur
// compte (« neon (PostgreSQL en ligne) » → neon ; « postgresql » se lit postgres). Une valeur présente mais inconnue
// n'est jamais remplacée par la valeur par défaut : elle est rendue telle quelle, pour que l'outil et le garde-fou la signalent.
//
// En ligne de commande (lu par bin/pulse-pile-next) : node lignes-technique.js <hebergement|base> [fichier]
//   affiche la valeur connue, « inconnu:<valeur lue> », ou rien quand la ligne est absente (fichier : docs/technical.md).
// node lignes-technique.js --alertes [fichier] : une phrase par valeur inconnue, ou rien.
"use strict";

const fs = require("fs");

const VALEURS = { hebergement: ["vercel", "docker", "serveur"], base: ["neon", "postgres", "mariadb"] };
const NOMS = { hebergement: "d'hébergement", base: "de base" };
const SYNONYMES = { postgresql: "postgres" };

/** Minuscules, sans accents ni espaces autour. */
function normaliser(texte) {
  return String(texte).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/**
 * Les deux lignes lues dans le texte : { hebergement, base }, chacune null (ligne absente) ou { brut, valeur }
 * (valeur : la valeur connue, ou null si inconnue). Seule la première ligne de chaque sorte compte.
 */
function lire(texte) {
  const lues = { hebergement: null, base: null };
  for (const ligne of String(texte || "").split(/\r?\n/)) {
    const m = /^\*\*([^*]+)\*\*\s*:\s*(.*)$/.exec(ligne.trim());
    if (!m) continue;
    const sorte = normaliser(m[1]);
    if (!(sorte in lues) || lues[sorte]) continue;
    const brut = m[2].trim().split(/[\s(,;.]+/)[0] || "";
    const mot = normaliser(brut);
    const valeur = SYNONYMES[mot] || mot;
    lues[sorte] = { brut, valeur: VALEURS[sorte].includes(valeur) ? valeur : null };
  }
  return lues;
}

/** La phrase qui signale une valeur inconnue, avec les valeurs possibles. */
function alerte(sorte, brut) {
  return `Valeur ${NOMS[sorte]} inconnue dans docs/technical.md : ${brut || "(vide)"}. Valeurs possibles : ${VALEURS[sorte].join(", ")}.`;
}

/** Les phrases des valeurs inconnues d'un texte (zéro, une ou deux). */
function alertes(texte) {
  const lues = lire(texte);
  return Object.keys(lues)
    .filter((s) => lues[s] && !lues[s].valeur)
    .map((s) => alerte(s, lues[s].brut));
}

module.exports = { VALEURS, lire, alerte, alertes, normaliser };

if (require.main === module) {
  const [quoi, fichier = "docs/technical.md"] = process.argv.slice(2);
  let texte = "";
  try {
    texte = fs.readFileSync(fichier, "utf8");
  } catch (e) {
    process.exit(0);
  }
  if (quoi === "--alertes") {
    const a = alertes(texte);
    if (a.length) process.stdout.write(a.join("\n") + "\n");
  } else if (quoi in VALEURS) {
    const l = lire(texte)[quoi];
    if (l) process.stdout.write(l.valeur || `inconnu:${l.brut}`);
  }
}
