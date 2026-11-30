// Avant `npm pack` et `npm publish` (script prepack) : copie les plugins pulse et pulse-next du dépôt dans contenu/,
// sans les tests des plugins. Le paquet publié embarque ainsi la version des plugins du même commit.
"use strict";

const fs = require("fs");
const path = require("path");
const { PAQUET, PACKS, COEUR } = require("./chemins");

const PLUGINS = path.join(PAQUET, "..", "plugins");
const CONTENU = path.join(PAQUET, "contenu");

/**
 * Garder un chemin relatif à plugins/ : le dossier tests/ à la racine d'un plugin et tout node_modules/ restent hors du paquet ;
 * les tests/ des modèles (squelette du pack, posé tel quel dans les projets) en font partie.
 */
function garder(relatif) {
  const parties = relatif.split(/[\\/]/);
  if (parties.includes("node_modules")) return false;
  return parties[1] !== "tests";
}

function preparer() {
  fs.rmSync(CONTENU, { recursive: true, force: true });
  for (const dossier of [COEUR, ...Object.values(PACKS)]) {
    fs.cpSync(path.join(PLUGINS, dossier), path.join(CONTENU, dossier), {
      recursive: true,
      filter: (source) => garder(path.relative(PLUGINS, source)),
    });
  }
  console.log(`contenu/ prêt : ${[COEUR, ...Object.values(PACKS)].join(", ")}`);
}

if (require.main === module) preparer();

module.exports = { preparer, garder };
