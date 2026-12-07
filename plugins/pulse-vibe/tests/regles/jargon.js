// Termes refusés dans ce que voit la personne (tests/jargon.js, utilisé par coherence.test.js et wiki.test.js).
// Une règle = une alternative des deux expressions ; un exemple = une phrase de description.
"use strict";

const { SIGLES_JARGON, MOTS_JARGON } = require("../jargon");

/** Les alternatives d'une expression \b(a|b|c)\b, telles qu'écrites. */
const alternatives = (re) => /^\\b\((.*)\)\\b$/.exec(re.source)[1].split("|");

const codes = () => [...alternatives(SIGLES_JARGON), ...alternatives(MOTS_JARGON)];

function declenchees(phrase) {
  return codes().filter((c) => {
    const sigle = alternatives(SIGLES_JARGON).includes(c);
    return new RegExp(`\\b(${c})\\b`, sigle ? "" : "i").test(phrase);
  });
}

const exemples = {
  CI: { declenche: "Vérifie la CI du projet", passe: "Vérifie la cible du projet" },
  CD: { declenche: "Prépare le CD", passe: "Prépare le disque" },
  PR: { declenche: "Ouvre une PR", passe: "Ouvre une proposition" },
  CSV: { declenche: "Exporte un CSV", passe: "Exporte un tableau" },
  INVEST: { declenche: "Contrôle INVEST des histoires", passe: "Contrôle des histoires" },
  MoSCoW: { declenche: "Priorités MoSCoW", passe: "Priorités du projet" },
  TBD: { declenche: "Date TBD", passe: "Date à fixer" },
  MVP: { declenche: "Le MVP du projet", passe: "La première version du projet" },
  "worktrees?": { declenche: "Crée un worktree", passe: "Crée une copie de travail" },
  "pull requests?": { declenche: "Relis la pull request", passe: "Relis la proposition" },
  "demandes? de fusion": { declenche: "Ouvre une demande de fusion", passe: "Ouvre une demande d'aide" },
  lint: { declenche: "Lance le lint", passe: "Lance la relecture" },
  lighthouse: { declenche: "Score Lighthouse", passe: "Score de vitesse" },
  "epics?": { declenche: "Découpe l'epic", passe: "Découpe le chapitre" },
  squelette: { declenche: "Pose le squelette", passe: "Pose la base" },
  aidd_docs: { declenche: "Range dans aidd_docs", passe: "Range dans les documents" },
  "test-runner": { declenche: "Appelle le test-runner", passe: "Lance les tests" },
  "test-writer": { declenche: "Appelle le test-writer", passe: "Écrit les tests" },
  kanban: { declenche: "Le tableau kanban", passe: "Le tableau des tâches" },
  storytelling: { declenche: "Un storytelling soigné", passe: "Un récit soigné" },
  "sous-agents?": { declenche: "Un sous-agent relit", passe: "Un relecteur relit" },
  feynman: { declenche: "Méthode Feynman", passe: "Méthode simple" },
  "definition of ready": { declenche: "La definition of ready", passe: "Les conditions de départ" },
};

module.exports = { regles: codes, declenchees, exemples };
