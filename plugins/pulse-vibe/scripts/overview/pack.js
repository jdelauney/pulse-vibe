#!/usr/bin/env node
// Pulse – le module de visite d'un pack de pile (ligne « overview: » de `pulse-pile-<id> info`), lancé à part.
//
// Contrat du module : module.exports = { collecter({ racine, fichiers }) } → {
//   elements: [élément du format de la visite, types de format.js],
//   fichiers: { "<chemin relatif>": ["<chemin relatif importé>", …] }   (graphe des imports, facultatif),
//   illisibles: ["<chemin> (raison)", …]                                  (facultatif),
//   dependances: { imports, paquets, groupes, fourni, sens }               (lot K, facultatif : scripts/overview/graphe.js),
//   dependances.enveloppes: { chemin: [chemin d'écran, …] }              (facultatif : gabarit ou filtre appliqué à des écrans sans import, implémentation d'un en-tête C ou C++ ; scripts/impact.js),
//   dependances.mesures: { chemin: [[complexité, nom, ligne], …] }        (lot I, facultatif : atlas du code),
//   complexite: [{ chemin, nom, ligne, valeur }]                           (lot K, facultatif : au-dessus de 10),
// }. Il lit le code du projet seulement ; les fichiers .env lui sont déjà retirés de « fichiers ».
// Le module tourne dans un processus Node enfant, borné dans le temps (30 s ; PULSE_OVERVIEW_DELAI_PACK en ms) :
// une erreur, un délai dépassé ou une sortie illisible donnent une raison, la visite continue sans lui.
//
// Module : lancerPack(chemin, entree, { delai }) → { ok, sortie?, raison? } ; filtrerElements(elements) → { gardes, rejetes }.
// Ligne de commande (processus enfant) : node pack.js <module> ; entrée JSON sur l'entrée standard, sortie JSON.
"use strict";

const fs = require("fs");
const { spawnSync } = require("child_process");
const { TYPES, NIVEAUX } = require("./format");

const DELAI = 30000;

function lancerPack(chemin, entree, { delai = Number(process.env.PULSE_OVERVIEW_DELAI_PACK) || DELAI } = {}) {
  if (!chemin || !fs.existsSync(chemin)) return { ok: false, raison: "module de visite du pack introuvable" };
  const r = spawnSync(process.execPath, [__filename, chemin], { input: JSON.stringify(entree), encoding: "utf8", timeout: delai, maxBuffer: 256 * 1024 * 1024, windowsHide: true });
  if (r.error && r.error.code === "ETIMEDOUT") return { ok: false, raison: `module de visite du pack arrêté au bout de ${Math.round(delai / 1000)} s` };
  if (r.error) return { ok: false, raison: `module de visite du pack non lancé (${r.error.message})` };
  if (r.status !== 0) return { ok: false, raison: `module de visite du pack en erreur : ${(r.stderr || "").trim().split("\n").pop() || `code ${r.status}`}` };
  try {
    const sortie = JSON.parse(r.stdout);
    if (!sortie || !Array.isArray(sortie.elements)) throw new Error("elements absent");
    return { ok: true, sortie };
  } catch {
    return { ok: false, raison: "module de visite du pack : sortie illisible" };
  }
}

/** Garde les éléments bien formés (identifiant, type, niveau, raison, sources relatives au projet). */
function filtrerElements(elements) {
  const gardes = [];
  let rejetes = 0;
  for (const e of elements) {
    const ok =
      e && typeof e.id === "string" && /^[a-z-]+:.+/.test(e.id) && TYPES.has(e.type) && NIVEAUX.includes(e.niveau || "repere") && (e.niveau !== "a-confirmer" || e.raison) &&
      (e.sources || []).every((s) => s && typeof s.chemin === "string" && !/^([a-zA-Z]:|[\\/])/.test(s.chemin) && !s.chemin.split(/[\\/]/).includes(".."));
    if (ok) gardes.push(e);
    else rejetes++;
  }
  return { gardes, rejetes };
}

if (require.main === module) {
  let texte = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (d) => (texte += d));
  process.stdin.on("end", async () => {
    try {
      const sortie = await require(process.argv[2]).collecter(JSON.parse(texte || "{}"));
      process.stdout.write(JSON.stringify(sortie || { elements: [] }));
    } catch (e) {
      process.stderr.write(`${e && e.message ? e.message : e}\n`);
      process.exitCode = 1;
    }
  });
}

module.exports = { lancerPack, filtrerElements, DELAI };
