#!/usr/bin/env node
// Pulse – `pulse-aidd overview` : la visite de l'application (/pulse:overview).
//
//   pulse-aidd overview                     collecter puis construire (usage de la commande)
//   pulse-aidd overview collecter           relève les faits du projet (dossier courant) dans donnees/inventaire.json
//   pulse-aidd overview collecter --pour-claude [US-XXX] [--suite]
//                                           relève les faits, puis affiche le résumé à partir duquel Claude rédige les
//                                           vues (resume.js), un lot à la fois ; « --suite » : le lot suivant
//   pulse-aidd overview vues                valide le brouillon de Claude (aidd_docs/overview.brouillon.json, vues.js),
//                                           range les vues acceptées dans donnees/vues.json, les refus dans
//                                           donnees/refus.json, et efface le brouillon dans tous les cas
//   pulse-aidd overview construire [--fini | --redaction]
//                                           recopie la page et écrit donnees/donnees.js (« redaction » : la page se
//                                           relit toutes les 3 secondes jusqu'à « fini » ; « --fini » donne aussi les
//                                           phrases à dire à la personne, dire.js)
//   --us US-XXX (avec ou sans action) : la page s'ouvre sur la fiche de cette fonctionnalité (meta.ouvrir).
//   --pack <chemin> : le module de visite du pack de pile déclaré (ligne overview: de son info, passée par pulse-aidd) ;
//                     ce qu'il relève dans le code rejoint la visite (pack.js). Sans lui, le lecteur commun
//                     (lecteur/index.js) lit le code dans tout langage reconnu.
// À chaque collecte, les vues déjà rédigées sont revérifiées (empreintes de leurs sources) : une vue dont une source a
// changé passe « à revoir » ; un brouillon laissé par une commande interrompue est effacé.
// Sortie : « Page de la visite : <chemin de index.html> », puis le compte par niveau et ce qui n'a pas pu être lu.
// Codes : 0 ; 2 quand des éléments du brouillon sont refusés (Claude corrige et relance) ; 1 pour une erreur
// d'écriture ou un brouillon illisible, avec sa raison.
"use strict";

const fs = require("fs");
const path = require("path");
const { Collecte } = require("./collecter");
const { dossierVisite, ecrireInventaire, ecrireAtomique, lireJson, construire } = require("./construire");
const { valider, verifierGardees } = require("./vues");
const { lot } = require("./resume");
const { phrasesDeFin } = require("./dire");
const { normaliserUs } = require("../constats");
const { Impact, impactDesChangements } = require("../impact");
const { travailEnCours, dernierEnregistrement } = require("../changements-git");

const USAGE = "Usage : pulse-aidd overview [collecter [--pour-claude [--suite]] | vues | construire [--fini | --redaction]] [--us US-XXX]";
const BROUILLON = "aidd_docs/overview.brouillon.json";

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

/** Le contexte de validation des vues : l'inventaire, et la lecture des lignes des fichiers du projet. */
function contexte(racine, inventaire) {
  const cache = new Map();
  return {
    inventaire: new Map((inventaire.elements || []).map((e) => [e.id, e])),
    lireLignes(chemin) {
      if (!cache.has(chemin)) {
        let lignes = null;
        try {
          const p = path.join(racine, chemin);
          if (fs.statSync(p).size <= 1024 * 1024) lignes = fs.readFileSync(p, "utf8").split(/\r?\n/);
        } catch {
          lignes = null;
        }
        cache.set(chemin, lignes);
      }
      return cache.get(chemin);
    },
  };
}

function effacerBrouillon(racine) {
  const f = path.join(racine, BROUILLON);
  if (!fs.existsSync(f)) return false;
  fs.rmSync(f, { force: true });
  return true;
}

/** Ce que touchent les changements pas encore enregistrés, sinon le dernier enregistrement ; null s'il n'y a rien à dire. */
function impactDeLaVisite(racine, collecte) {
  try {
    const impact = new Impact(racine, { collecte });
    for (const lire of [travailEnCours, dernierEnregistrement]) {
      const c = lire(racine);
      if (!c) continue;
      const r = impactDesChangements(impact, c.fichiers);
      if (r.bilan === "aucun") continue;
      const changes = impact.code.filter((e) => r.cibles.includes(e.sources[0].chemin) && !["champ", "reglage", "decision", "piege"].includes(e.type));
      return {
        origine: c.origine, date: c.date, message: c.message, fichiers: r.cibles, changes: changes.map((e) => e.id),
        atteints: r.atteints.filter((e) => e.pas > 0).map((e) => ({ id: e.id, pas: e.pas })), reessayer: r.reessayer.map((e) => e.id),
        tests: r.tests.map((chemin) => ({ chemin, modifie: r.testsModifies.includes(chemin) })), bilan: r.bilan, raison: r.raison || undefined,
      };
    }
  } catch {
    // Une vue en moins ne doit pas empêcher la visite de s'ouvrir.
  }
  return null;
}

function collecter(racine, pack) {
  const lignes = [];
  if (effacerBrouillon(racine)) lignes.push(`Un brouillon laissé par une visite interrompue (${BROUILLON}) a été effacé.`);
  const collecte = new Collecte(racine, { versionPulse: versionPulse(), pack });
  const inventaire = collecte.lancer();
  const impact = impactDeLaVisite(racine, collecte);
  if (impact) inventaire.meta.impact = impact;
  const { dossier } = dossierVisite(racine);
  const donnees = inventaire.toJSON();
  ecrireInventaire(dossier, donnees);
  // Les vues rédigées gardées sont revérifiées sur le projet tel qu'il est maintenant.
  const fichierVues = path.join(dossier, "donnees", "vues.json");
  const anciennes = lireJson(fichierVues, null);
  if (anciennes && Array.isArray(anciennes.vues) && anciennes.vues.length) {
    const vues = verifierGardees(anciennes.vues, contexte(racine, donnees));
    ecrireAtomique(fichierVues, `${JSON.stringify({ ...anciennes, vues }, null, 1)}\n`);
    const aRevoir = vues.filter((v) => v.aRevoir).length;
    if (aRevoir) lignes.push(`Vues rédigées à revoir (le projet a changé depuis) : ${aRevoir} sur ${vues.length}.`);
  }
  const n = inventaire.compter();
  lignes.push(`Faits relevés : ${pluriel(n.decrit, "décrit", "décrits")} dans les documents, ${pluriel(n.repere, "repéré", "repérés")} dans le code, ${n["a-confirmer"]} à confirmer.`);
  const ecarts = [...inventaire.elements.values()].filter((e) => e.details && e.details.ecart);
  if (ecarts.length) {
    lignes.push(`Écarts entre les documents et le code : ${ecarts.length}.`);
    const dire = (e) => (e.details.ecart === "non-repere"
      ? `« ${e.titre} » (${e.id}) : prévu pour un test automatique, aucun test ne le cite`
      : e.type === "test"
        ? `un test cite un exemple que les documents ne décrivent pas (${e.id.split("@")[0].replace(/^test:/, "")})`
        : `« ${e.titre} » (${e.id}) : dans le code, relié à aucune fonctionnalité`);
    lignes.push(...ecarts.slice(0, 5).map((e) => `- ${dire(e)}`));
    if (ecarts.length > 5) lignes.push(`- et ${ecarts.length - 5} autres, dans la vue « Écarts ».`);
  }
  if (!inventaire.get("application:application")) lignes.push("Aucun brief (docs/brief.md) : la visite reste vide tant que l'idée n'est pas décrite.");
  const code = inventaire.meta.code;
  if (code) {
    const langues = Object.entries(code.langages || {}).sort((x, y) => y[1] - x[1]).map(([nom]) => nom);
    const par = code.lecteur === "commun" ? "par Pulse" : code.lecteur === "pack" ? `avec le pack ${code.pack || "de pile"}` : `avec le pack ${code.pack || "de pile"} et par Pulse`;
    lignes.push(`Code de l'application lu ${par}${langues.length ? ` (${langues.slice(0, 6).join(", ")})` : ""} : ${pluriel(code.elements, "élément", "éléments")}.`);
  }
  const p = inventaire.meta.perimetre;
  if (p.illisibles.length) lignes.push(`Non lus : ${p.illisibles.join(", ")}.`);
  return { lignes, donnees };
}

/** Valide le brouillon, range les vues acceptées (remplaçant celles du même id) et les refus ; efface le brouillon. */
function rangerVues(racine) {
  const fichier = path.join(racine, BROUILLON);
  if (!fs.existsSync(fichier)) return { code: 1, lignes: [`Aucun brouillon à valider : écrivez d'abord ${BROUILLON}.`] };
  const texte = fs.readFileSync(fichier, "utf8");
  effacerBrouillon(racine);
  let brouillon;
  try {
    brouillon = JSON.parse(texte);
  } catch (e) {
    const pos = Number((/position (\d+)/.exec(e.message) || [])[1]);
    let ou = "";
    if (Number.isInteger(pos)) {
      const avant = texte.slice(0, pos).split("\n");
      ou = ` (ligne ${avant.length}, colonne ${avant[avant.length - 1].length + 1})`;
    }
    return { code: 1, lignes: [`Brouillon illisible${ou} : ${e.message}. Réécrivez-le en JSON valide, puis relancez pulse-aidd overview vues.`] };
  }
  const { dossier } = dossierVisite(racine);
  const inventaire = lireJson(path.join(dossier, "donnees", "inventaire.json"), null);
  if (!inventaire) return { code: 1, lignes: ["Aucun inventaire : lancez d'abord pulse-aidd overview collecter."] };
  const fichierVues = path.join(dossier, "donnees", "vues.json");
  const existantes = lireJson(fichierVues, { vues: [] }).vues || [];
  const r = valider(brouillon, { ...contexte(racine, inventaire), existantes: new Map(existantes.map((v) => [v.id, v])) });
  const gardees = existantes.filter((v) => !r.vues.some((n) => n.id === v.id));
  ecrireAtomique(fichierVues, `${JSON.stringify({ meta: { date: new Date().toISOString(), refuses: r.refus.length }, vues: [...gardees, ...r.vues] }, null, 1)}\n`);
  ecrireAtomique(path.join(dossier, "donnees", "refus.json"), `${JSON.stringify({ refus: r.refus }, null, 1)}\n`);
  const lignes = [`${pluriel(r.acceptes, "élément accepté", "éléments acceptés")} dans ${pluriel(r.vues.length, "vue", "vues")}, ${pluriel(r.refus.length, "refusé", "refusés")}.`];
  if (r.refus.length) lignes.push("Refus (corrigez ces éléments seulement : réécrivez le brouillon avec eux seuls et « \"reprise\": true », puis relancez) :", ...r.refus.map((x) => `- ${x}`));
  return { code: r.refus.length ? 2 : 0, lignes };
}

function principal(args, racine = process.cwd()) {
  const action = args[0] && !args[0].startsWith("--") ? args[0] : "";
  if (action && !["collecter", "construire", "vues"].includes(action)) {
    console.log(USAGE);
    return 1;
  }
  const usBrut = valeur(args, "--us") || valeur(args, "--pour-claude");
  const us = /^US-\d+$/i.test(usBrut) ? normaliserUs(usBrut) : "";
  if (action === "vues") {
    const r = rangerVues(racine);
    console.log(r.lignes.join("\n"));
    return r.code;
  }
  const lignes = [];
  if (!action || action === "collecter") {
    const c = collecter(racine, valeur(args, "--pack"));
    if (args.includes("--pour-claude")) {
      const { dossier } = dossierVisite(racine);
      const vues = lireJson(path.join(dossier, "donnees", "vues.json"), { vues: [] }).vues || [];
      // « --suite » : le lot suivant du même lancement, sans redemander ce qui a déjà été tenté.
      const fichierTentees = path.join(dossier, "donnees", "tentees.json");
      const tentees = new Set(args.includes("--suite") ? lireJson(fichierTentees, []) : []);
      const r = lot(c.donnees, { us, vues, tentees });
      ecrireAtomique(fichierTentees, `${JSON.stringify([...tentees, ...r.demandees])}\n`);
      console.log(r.texte);
      return 0;
    }
    lignes.push(...c.lignes);
  }
  if (!action || action === "construire") {
    const r = construire(racine, { fini: !args.includes("--redaction"), ouvrir: us ? `us:${us}` : "" });
    lignes.unshift(`Page de la visite : ${r.page}`);
    if (!r.git) lignes.push("Ce dossier n'est pas un dépôt Git : la page est rangée dans le dossier temporaire de l'ordinateur.");
    if (args.includes("--fini")) lignes.push("À dire, tel quel :", phrasesDeFin({ elements: r.inventaire.elements, vues: r.vues }).join(" "));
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

module.exports = { principal, BROUILLON };
