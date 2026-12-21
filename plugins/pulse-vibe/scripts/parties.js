#!/usr/bin/env node
// Coupe le contexte d'une commande en parties affichées en entier par Claude Code (pulse-aidd contexte <commande> --partie <n>).
//
//   pulse-aidd contexte plan | node scripts/parties.js <n>
//
// Au-delà de 30 000 caractères, Claude Code range la sortie d'une commande dans un fichier et n'en montre qu'un aperçu :
// chaque SKILL.md au contexte plus long l'injecte donc en plusieurs parties. La coupe se fait entre deux blocs
// « ===== titre ===== », dans l'ordre ; un bloc plus long que la limite se coupe entre deux lignes.
// Une partie qui n'existe pas n'affiche rien (le pack de pile en ajoute une dans les projets qui le déclarent).
"use strict";

const LIMITE = 29500; // caractères, sous les 30 000 de Claude Code : il reste la place de l'en-tête de la partie

/** Les blocs « ===== titre ===== » d'un contexte, ceux qui dépassent `limite` coupés entre deux lignes. */
function blocs(texte, limite) {
  return texte.split(/^(?====== .+ =====$)/m).flatMap((bloc) => {
    const morceaux = [];
    let reste = bloc;
    while (reste.length > limite) {
      const coupe = reste.lastIndexOf("\n", limite - 1) + 1 || limite;
      morceaux.push(reste.slice(0, coupe));
      reste = reste.slice(coupe);
    }
    return [...morceaux, reste];
  });
}

/** Le texte en parties de `limite` caractères au plus ; mises bout à bout, elles redonnent le texte. */
function decouper(texte, limite = LIMITE) {
  const parties = [""];
  for (const bloc of blocs(texte, limite)) {
    if (parties.at(-1).length + bloc.length > limite) parties.push(bloc);
    else parties[parties.length - 1] += bloc;
  }
  return parties;
}

module.exports = { LIMITE, decouper };

if (require.main === module) {
  const n = Number(process.argv[2]);
  const parties = decouper(require("fs").readFileSync(0, "utf8"));
  if (parties[n - 1]) process.stdout.write(`(Contexte de la commande, partie ${n} sur ${parties.length}.)\n${parties[n - 1]}`);
}
