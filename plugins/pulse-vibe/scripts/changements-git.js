// Pulse – les fichiers changés dans Git, en lecture seule, chemins relatifs au projet (scripts/impact.js, visite).
//
//   travailEnCours(racine)         changés depuis le dernier enregistrement (commit), fichiers nouveaux compris
//   dernierEnregistrement(racine)  changés par le dernier enregistrement, avec sa date et son message ; les fusions sont sautées
// Rend { origine: "travail" | "enregistrement", date?, message?, fichiers: [chemin] }, ou null hors d'un dépôt Git.
"use strict";

const { spawnSync } = require("child_process");

function git(racine, args) {
  const r = spawnSync("git", ["-c", "core.quotePath=false", ...args], { cwd: racine, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  return !r.error && r.status === 0 ? r.stdout : null;
}
const noms = (texte) => (texte || "").split("\0").filter(Boolean);

function travailEnCours(racine) {
  const nouveaux = git(racine, ["ls-files", "-o", "--exclude-standard", "-z"]);
  if (nouveaux === null) return null;
  // Sans aucun enregistrement, HEAD n'existe pas : tout ce qui est préparé compte comme changé.
  const suivis = git(racine, ["diff", "--name-only", "--no-renames", "--relative", "-z", "HEAD"]) ?? git(racine, ["ls-files", "-z"]);
  return { origine: "travail", fichiers: [...new Set([...noms(suivis), ...noms(nouveaux)])].sort() };
}

function dernierEnregistrement(racine) {
  const entete = git(racine, ["log", "-1", "--no-merges", "--format=%H%x00%cs%x00%s"]);
  if (!entete || !entete.trim()) return null;
  const [id, date, message] = entete.trim().split("\0");
  const fichiers = git(racine, ["diff-tree", "--root", "--no-commit-id", "--name-only", "--no-renames", "--relative", "-r", "-z", id]);
  return { origine: "enregistrement", date, message: (message || "").slice(0, 160), fichiers: noms(fichiers).sort() };
}

module.exports = { travailEnCours, dernierEnregistrement };
