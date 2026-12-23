// Pulse – longueur du texte qu'un hook donne à Claude.
//
// Claude Code range dans un fichier le texte d'un hook qui dépasse 10 000 caractères (partagés entre les hooks d'un même
// événement) : Claude doit alors le lire, une étape de plus qui relit toute la conversation. Chaque hook de Pulse reste
// donc sous une part de TEXTE_HOOK_MAX, et la somme des hooks d'un même événement sous TEXTE_HOOK_MAX :
//   SessionStart : memoire.js (PART_MEMOIRE) + relais.js (PART_RELAIS) + realisation.js --rappel (court) ;
//   Stop, SubagentStop : fin-de-tour.js (TEXTE_HOOK_MAX) ; PreCompact : relais.js (court).
"use strict";

const TEXTE_HOOK_MAX = 9000;
const PART_MEMOIRE = 3000;
const PART_RELAIS = 5000;

/** Le texte coupé à `max` caractères au plus, à la fin d'une ligne quand c'est possible, suivi de `suite`. */
function borner(texte, max = TEXTE_HOOK_MAX, suite = "\n… (texte coupé pour rester court : la fin manque)") {
  const t = String(texte);
  if (t.length <= max) return t;
  const place = Math.max(0, max - suite.length);
  const coupe = t.lastIndexOf("\n", place);
  return (coupe > place / 2 ? t.slice(0, coupe) : t.slice(0, place)) + suite;
}

module.exports = { TEXTE_HOOK_MAX, PART_MEMOIRE, PART_RELAIS, borner };
