#!/usr/bin/env node
// Pulse – `pulse-aidd overview` : la visite de l'application (/pulse:overview).
//
//   pulse-aidd overview                     collecter puis construire (usage de la commande)
//   pulse-aidd overview collecter           relève les faits du projet (dossier courant) dans donnees/inventaire.json
//   pulse-aidd overview construire [--fini | --redaction]
//                                           recopie la page et écrit donnees/donnees.js (« redaction » : la page se
//                                           relit toutes les 3 secondes jusqu'à « fini »)
//   --us US-XXX (avec ou sans action) : la page s'ouvre sur la fiche de cette fonctionnalité (meta.ouvrir).
//   --pack <chemin> : le module de visite du pack de pile déclaré (ligne overview: de son info, passée par pulse-aidd) ;
//                     ce qu'il relève dans le code rejoint la visite (pack.js).
// Sortie : « Page de la visite : <chemin de index.html> », puis le compte par niveau et ce qui n'a pas pu être lu.
// Code 0, même quand les documents manquent (la page le dit) ; 1 pour une erreur d'écriture, avec sa raison.
"use strict";

const fs = require("fs");
const path = require("path");
const { Collecte } = require("./collecter");
const { dossierVisite, ecrireInventaire, construire } = require("./construire");
const { normaliserUs } = require("../constats");

const USAGE = "Usage : pulse-aidd overview [collecter | construire [--fini | --redaction]] [--us US-XXX]";

const valeur = (args, option) => {
  const i = args.indexOf(option);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : "";
};

function versionPulse() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", ".claude-plugin", "plugin.json"), "utf8")).version || "";
  } catch {
    return "";
  }
}

function pluriel(n, un, plusieurs) {
  return `${n} ${n > 1 ? plusieurs : un}`;
}

function collecter(racine, pack) {
  const inventaire = new Collecte(racine, { versionPulse: versionPulse(), pack }).lancer();
  const { dossier } = dossierVisite(racine);
  ecrireInventaire(dossier, inventaire.toJSON());
  const n = inventaire.compter();
  const lignes = [
    `Faits relevés : ${pluriel(n.decrit, "décrit", "décrits")} dans les documents, ${pluriel(n.repere, "repéré", "repérés")} dans le code, ${n["a-confirmer"]} à confirmer.`,
  ];
  const ecarts = [...inventaire.elements.values()].filter((e) => e.details && e.details.ecart).length;
  if (ecarts) lignes.push(`Écarts entre les documents et le code : ${ecarts}.`);
  if (!inventaire.get("application:application")) lignes.push("Aucun brief (docs/brief.md) : la visite reste vide tant que l'idée n'est pas décrite.");
  if (inventaire.meta.code) lignes.push(`Code de l'application lu avec le pack ${inventaire.meta.code.pack || "de pile"} : ${pluriel(inventaire.meta.code.elements, "élément", "éléments")}.`);
  const p = inventaire.meta.perimetre;
  if (p.illisibles.length) lignes.push(`Non lus : ${p.illisibles.join(", ")}.`);
  return lignes;
}

function principal(args, racine = process.cwd()) {
  const action = args[0] && !args[0].startsWith("--") ? args[0] : "";
  if (action && !["collecter", "construire"].includes(action)) {
    console.log(USAGE);
    return 1;
  }
  const lignes = [];
  if (!action || action === "collecter") lignes.push(...collecter(racine, valeur(args, "--pack")));
  if (!action || action === "construire") {
    const i = args.indexOf("--us");
    const us = i >= 0 && /^US-\d+$/i.test(args[i + 1] || "") ? normaliserUs(args[i + 1]) : "";
    const r = construire(racine, { fini: !args.includes("--redaction"), ouvrir: us ? `us:${us}` : "" });
    lignes.unshift(`Page de la visite : ${r.page}`);
    if (!r.git) lignes.push("Ce dossier n'est pas un dépôt Git : la page est rangée dans le dossier temporaire de l'ordinateur.");
  }
  console.log(lignes.join("\n"));
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = principal(process.argv.slice(2));
  } catch (e) {
    console.log(`overview: erreur : ${e.message}`);
    process.exitCode = 1;
  }
}

module.exports = { principal };
