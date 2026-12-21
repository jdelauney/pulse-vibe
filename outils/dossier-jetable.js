// Un dossier temporaire à soi pour un fichier de tests, effacé à la fin de son processus.
//
//   require("../../../outils/dossier-jetable");   première ligne utile de chaque fichier de tests
//
// `node --test` lance chaque fichier dans son processus : os.tmpdir() y désigne alors un dossier `pulse-tests-…`, comme
// dans les programmes que le test lance (TEMP, TMP et TMPDIR transmis). Rien à nettoyer dans les tests eux-mêmes.
// Un processus tué n'efface rien : balayer(), appelé par outils/temoin.js, retire les dossiers restés plus de 24 h.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

const PREFIXE = "pulse-tests-";
const PERIME_MS = 24 * 3600 * 1000;

/** Efface un dossier ; un élément encore ouvert ailleurs reste seul, sans faire échouer l'appelant. */
function effacer(dossier) {
  const retirer = (chemin) => {
    try {
      fs.rmSync(chemin, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      return true;
    } catch {
      return false;
    }
  };
  if (retirer(dossier)) return true;
  // rmSync s'arrête au premier refus : le reste se retire élément par élément.
  for (const nom of fs.readdirSync(dossier)) retirer(path.join(dossier, nom));
  return retirer(dossier);
}

/** Retire de `base` les dossiers de tests interrompus depuis plus de 24 h ; rend leur nombre. */
function balayer(base = os.tmpdir(), maintenant = Date.now()) {
  let retires = 0;
  for (const nom of fs.readdirSync(base)) {
    if (!nom.startsWith(PREFIXE)) continue;
    const dossier = path.join(base, nom);
    try {
      const s = fs.lstatSync(dossier);
      if (s.isDirectory() && maintenant - s.mtimeMs > PERIME_MS && effacer(dossier)) retires++;
    } catch {
      // déjà retiré
    }
  }
  return retires;
}

/** Donne au processus son dossier temporaire, une seule fois ; rend son chemin. */
function installer() {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), PREFIXE));
  for (const nom of ["TEMP", "TMP", "TMPDIR"]) process.env[nom] = dossier;
  process.on("exit", () => {
    if (process.cwd().startsWith(dossier)) process.chdir(path.dirname(dossier)); // Windows garde le dossier courant
    effacer(dossier);
  });
  return dossier;
}

// Chargé par un fichier de tests : installé aussitôt. outils/temoin.js ne prend que balayer().
if (/\.test\.js$/.test(process.argv[1] || "")) installer();

module.exports = { balayer, PREFIXE };
