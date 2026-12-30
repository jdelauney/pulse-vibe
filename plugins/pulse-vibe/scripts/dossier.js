#!/usr/bin/env node
// Pulse – les documents d'une user story en un seul appel (`pulse-aidd dossier <US-XXX>`), pour les commandes qui
// commencent par les lire tous (/pulse:spec, /pulse:plan). Chaque message de la conversation relit tout son contexte :
// un appel au lieu d'une dizaine de lectures. Lecture seule ; aucun fichier d'environnement n'y figure.
//
// Affiche, dans cet ordre : l'US, sa spec, son plan, puis les documents du projet (DOCUMENTS) ; ensuite les autres
// US du projet (spec et plan : statut, tâches), le plus grand numéro de tâche, et les fichiers du projet hors documents.
// Un document absent est dit « absent ». Au-delà de LIMITE caractères, un document entier est laissé de côté et nommé
// sous « à lire avec Read » : jamais de document coupé sans le dire.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { normaliserUs, numero } = require("./constats.js");
const { LIMITE: LIMITE_AFFICHAGE } = require("./parties.js");
const { lireTachesDetaillees } = require("./verifier-plan.js");

const DOCUMENTS = ["docs/user-stories.md", "docs/technical.md", "docs/prd.md", "docs/brief.md", "docs/lexique.md", "aidd_docs/memory/glossary.md", "aidd_docs/tasks/in-progress.md"];
const LIMITE = LIMITE_AFFICHAGE - 500;
const FICHIERS_MAX = 80;
// Réserve gardée pour les listes de fin (autres US, fichiers, documents à lire).
const RESERVE = 5000;

const lireSi = (f) => {
  try {
    return fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n").trim();
  } catch {
    return null;
  }
};

/** Les documents d'US rangés par epic : [{ sorte: "US"|"SPEC"|"PLAN", numero, chemin }]. */
function documentsDesUs(racine) {
  const base = path.join(racine, "aidd_docs", "tasks");
  if (!fs.existsSync(base)) return [];
  const trouves = [];
  for (const epic of fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
    for (const f of fs.readdirSync(path.join(base, epic)).sort()) {
      const m = /^(?:(PLAN-SPEC|SPEC)-)?US-(\d+)-.+\.md$/i.exec(f);
      if (m) trouves.push({ sorte: m[1] ? m[1].toUpperCase().replace("PLAN-SPEC", "PLAN") : "US", numero: Number(m[2]), chemin: `aidd_docs/tasks/${epic}/${f}` });
    }
  }
  return trouves;
}

const statutDe = (texte) => ((/^[->\s]*\*\*Statut\*\*\s*:\s*(.+)$/im.exec(texte || "") || [])[1] || "sans statut").trim();

/** Une ligne par autre document d'US : chemin, statut et, pour un plan, ses tâches ; le plus grand Tn de tous les plans. */
function autresUs(racine, documents, us) {
  let plusGrande = 0;
  const lignes = [];
  for (const d of documents) {
    const texte = d.sorte === "US" ? null : lireSi(path.join(racine, d.chemin));
    const taches = d.sorte === "PLAN" ? lireTachesDetaillees(texte || "") : [];
    for (const t of taches) plusGrande = Math.max(plusGrande, Number(t.id.slice(1)));
    if (d.numero === numero(us) || d.sorte === "US") continue;
    lignes.push(`- ${d.chemin} · ${statutDe(texte)}${taches.length ? ` · ${taches.map((t) => `${t.id} ${t.statut}`).join(", ")}` : ""}`);
  }
  return { lignes, plusGrande };
}

/** Les fichiers du projet hors documents, réglages et variables d'environnement : suivis par Git, ou nouveaux et non ignorés. */
function fichiersDuProjet(racine) {
  const r = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: racine, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) return null;
  const estFichier = (f) => {
    try {
      return fs.lstatSync(path.join(racine, f)).isFile();
    } catch {
      return false;
    }
  };
  return [...new Set(r.stdout.split(/\r?\n/).filter(Boolean))].filter((f) => !/^(docs|aidd_docs|\.claude)\//.test(f) && !/(^|\/)\.env/.test(f) && estFichier(f)).sort();
}

function dossier(racine, idUs, limite = LIMITE) {
  const us = normaliserUs(idUs);
  const documents = documentsDesUs(racine);
  const siens = ["US", "SPEC", "PLAN"].map((sorte) => ({ sorte, d: documents.find((x) => x.sorte === sorte && x.numero === numero(us)) }));
  const blocs = [];
  const aLire = [];
  const absents = siens.filter((x) => !x.d).map((x) => ({ US: "fichier de l'US", SPEC: "spec", PLAN: "plan" })[x.sorte]);
  let place = limite - RESERVE;
  for (const chemin of [...siens.filter((x) => x.d).map((x) => x.d.chemin), ...DOCUMENTS]) {
    const texte = lireSi(path.join(racine, chemin));
    if (texte === null) {
      absents.push(chemin);
      continue;
    }
    const bloc = `===== ${chemin} =====\n${texte}\n`;
    if (bloc.length > place) aLire.push(chemin);
    else {
      blocs.push(bloc);
      place -= bloc.length;
    }
  }
  const { lignes, plusGrande } = autresUs(racine, documents, us);
  const fichiers = fichiersDuProjet(racine);
  const fin = [`===== Autour de ${us} =====`, `absents: ${absents.join(", ") || "aucun"}`, `plus-grande-tache: ${plusGrande ? `T${plusGrande}` : "aucune"}`];
  if (aLire.length) fin.push(`à lire avec Read (trop longs pour cet appel): ${aLire.join(", ")}`);
  const ajouter = (titre, liste, max) => {
    const gardes = [];
    let longueur = 0;
    for (const l of liste.slice(0, max)) {
      longueur += l.length + 1;
      if (longueur > RESERVE / 2 - 400) break;
      gardes.push(l);
    }
    fin.push(titre, ...gardes);
    if (gardes.length < liste.length) fin.push(`… et ${liste.length - gardes.length} de plus (Glob)`);
  };
  ajouter("autres specs et plans:", lignes.length ? lignes : ["aucun"], 40);
  ajouter("fichiers du projet (hors documents):", fichiers === null ? ["inconnus (pas de dépôt Git) : Glob"] : fichiers.length ? fichiers : ["aucun"], FICHIERS_MAX);
  return `${blocs.join("\n")}\n${fin.join("\n")}`;
}

if (require.main === module) {
  const id = process.argv[2] || "";
  if (!/^US-?\d+$/i.test(id)) console.log("erreur: indiquez l'US, par exemple : pulse-aidd dossier US-003");
  else console.log(dossier(process.cwd(), id));
}

module.exports = { dossier, LIMITE, DOCUMENTS };
