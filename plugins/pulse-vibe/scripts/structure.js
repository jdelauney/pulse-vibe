// Pulse – la place des composants d'interface : LRS (Layer React Structure), un dossier par niveau
// (references/qualite/composants.md § 2 : containers/, sections/, composites/, elements/).
//
// Un composant posé directement dans le dossier d'une fonctionnalité (`features/<nom>/`, son `ui/` ou `components/`)
// ou dans `components/` n'a pas de niveau. Laissés de côté, car ils ne sont pas des composants à ranger, ou suivent une
// place imposée : tests, histoires, hooks (`use-…`), fournisseurs et contextes, `index`, `components/ui/` de shadcn,
// et un sous-dossier choisi par le projet (`components/layout/`).
// Un projet range autrement ses composants quand « Organisation des fichiers » de docs/technical.md le dit, sur une ligne
// « **Composants** : … » sans « LRS » : le contrôle se tait.
//
// Niveaux (doctrine des hooks) : verifier-plan.js le dit « à corriger » pour un fichier à créer ; fin-de-tour.js l'exige
// pour un fichier né depuis le dernier commit.
// Module : sansNiveau(chemin), lrsAttendue(racine), message(chemin).
"use strict";

const fs = require("fs");
const path = require("path");

const COMPOSANT = /\.(tsx|jsx|vue|svelte|component\.ts)$/i;
const A_PART = /\.(test|spec|stories|story)\.[a-z]+$|(^|\/)index\.[a-z]+$|(provider|context)\.[a-z]+$/i;
const HOOK = /(^|\/)use(-|[A-Z])[^/]*$/;
const DOSSIER_PLAT = /(^|\/)(features\/[^/]+(\/(ui|components|composants))?|components|composants)$/i;

/** Vrai pour un composant posé dans un dossier qui attend un niveau. */
function sansNiveau(chemin) {
  const f = String(chemin || "").replace(/\\/g, "/").replace(/^\.\//, "");
  return COMPOSANT.test(f) && !A_PART.test(f) && !HOOK.test(f) && DOSSIER_PLAT.test(path.posix.dirname(f));
}

/** Faux quand docs/technical.md choisit une autre organisation des composants. */
function lrsAttendue(racine) {
  try {
    const ligne = /^[\s>*-]*\*\*Composants\*\*\s*:\s*(.+)$/m.exec(fs.readFileSync(path.join(racine, "docs", "technical.md"), "utf8"));
    return !ligne || /\{\{|\bLRS\b/.test(ligne[1]);
  } catch (e) {
    return true;
  }
}

const message = (f) =>
  `« ${f} » : ce composant n'est pas dans le dossier de son niveau (LRS). Le ranger dans containers/ (lit les données, déclenche les actions), sections/ (bloc d'écran), composites/ (quelques éléments assemblés) ou elements/ (une seule chose) : \`pulse-aidd qualite composants --structure\``;

module.exports = { sansNiveau, lrsAttendue, message };
