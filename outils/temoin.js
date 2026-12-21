#!/usr/bin/env node
// Suite complète du dépôt, relancée seulement quand l'arbre a changé depuis sa dernière réussite.
//
//   node outils/temoin.js            lance la suite, sauf si elle a déjà réussi sur cette empreinte
//   node outils/temoin.js --forcer   la lance dans tous les cas
//   node outils/temoin.js --bilan    temps gagné sur les 7 derniers jours
//
// Empreinte : le commit courant, les modifications (indexées ou non, `git diff HEAD --binary`) et le contenu des fichiers
// non suivis hors .gitignore. Après une réussite, l'empreinte est gardée dans .git/pulse-temoin.json, seulement si l'arbre
// n'a pas changé pendant la suite ; chaque suite évitée y note la durée de la dernière réussite, pour le bilan.
// Avant de lancer la suite, les dossiers temporaires de suites interrompues depuis plus de 24 h sont retirés (dossier-jetable.js).
// Code de sortie : celui de la suite (0 quand elle est évitée).
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { balayer } = require("./dossier-jetable");

const DEPOT = path.join(__dirname, "..");
// 20 fichiers de tests en parallèle au plus : sans réglage, Node en lance un par cœur, et le poste de l'auteur plante.
const SUITE = ["--test", "--test-concurrency=20", "plugins/*/tests/*.test.js", "cli/tests/*.test.js"];
const SEMAINE_MS = 7 * 24 * 3600 * 1000;

function git(args) {
  const r = spawnSync("git", args, { cwd: DEPOT, encoding: "buffer", maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} : ${String(r.stderr).trim()}`);
  return r.stdout;
}

/** Empreinte de l'arbre de travail : commit, modifications, fichiers non suivis (nom et contenu). */
function empreinte() {
  const h = crypto.createHash("sha256");
  h.update(git(["rev-parse", "HEAD"]));
  h.update(git(["diff", "HEAD", "--binary"]));
  const nonSuivis = String(git(["ls-files", "--others", "--exclude-standard", "-z"])).split("\0").filter(Boolean).sort();
  for (const f of nonSuivis) {
    h.update(`\0${f}\0`);
    try {
      h.update(fs.readFileSync(path.join(DEPOT, f)));
    } catch {
      h.update("(illisible)");
    }
  }
  return h.digest("hex");
}

const fichierTemoin = () => path.join(String(git(["rev-parse", "--absolute-git-dir"])).trim(), "pulse-temoin.json");

function lireTemoin() {
  try {
    return JSON.parse(fs.readFileSync(fichierTemoin(), "utf8"));
  } catch {
    return { reussite: null, evitees: [] };
  }
}

const ecrireTemoin = (t) => fs.writeFileSync(fichierTemoin(), `${JSON.stringify(t, null, 2)}\n`);
const minutes = (ms) => `${(ms / 60000).toFixed(1)} min`;

function bilan(t) {
  const depuis = Date.now() - SEMAINE_MS;
  const recentes = t.evitees.filter((e) => Date.parse(e.date) >= depuis);
  const gagne = recentes.reduce((s, e) => s + e.dureeMs, 0);
  console.log(`7 derniers jours : ${recentes.length} suite(s) évitée(s), ${minutes(gagne)} gagnées.`);
}

function principal(args) {
  const t = lireTemoin();
  if (args.includes("--bilan")) return bilan(t), 0;
  const avant = empreinte();
  if (!args.includes("--forcer") && t.reussite && t.reussite.empreinte === avant) {
    t.evitees = [...t.evitees.filter((e) => Date.now() - Date.parse(e.date) < SEMAINE_MS), { date: new Date().toISOString(), dureeMs: t.reussite.dureeMs }];
    ecrireTemoin(t);
    console.log(`Suite déjà réussie sur cet arbre (${t.reussite.date}, ${minutes(t.reussite.dureeMs)}) : pas relancée. --forcer pour la relancer.`);
    return 0;
  }
  balayer(); // dossiers temporaires des suites interrompues
  const debut = Date.now();
  const r = spawnSync(process.execPath, SUITE, { cwd: DEPOT, stdio: "inherit" });
  const dureeMs = Date.now() - debut;
  if (r.status !== 0) return r.status ?? 1;
  if (empreinte() === avant) {
    t.reussite = { empreinte: avant, date: new Date().toISOString(), dureeMs };
    ecrireTemoin(t);
  } else console.log("L'arbre a changé pendant la suite : réussite non retenue.");
  return 0;
}

if (require.main === module) process.exitCode = principal(process.argv.slice(2));

module.exports = { empreinte };
