// Pulse – ce que /pulse:overview dit à la personne quand la visite est prête : trois phrases au plus, tirées des faits
// relevés et des vues acceptées, que Claude recopie. Un compte rendu calculé ne peut ni oublier une fonctionnalité sans
// vues détaillées, ni grossir jusqu'à répéter la page.
// Module : phrasesDeFin({ elements, vues }) → [phrase, …].
"use strict";

const enumerer = (liste) => (liste.length > 1 ? `${liste.slice(0, -1).join(", ")} et ${liste[liste.length - 1]}` : liste[0] || "");
const minuscule = (t) => t.charAt(0).toLowerCase() + t.slice(1);
/** « Vie d'une réservation », « La vie d'une réservation » → « le cycle de vie d'une réservation ». */
const nomDuCycle = (titre) => minuscule(titre).replace(/^(?:la |le )?(?:cycle de )?vie /, "le cycle de vie ");
const CYCLES_MAX = 3;
const US_MAX = 3;

/** Les user stories sans règle, critère ni exemple : leurs vues restent minimales. */
function usSansDetail(elements) {
  const decrites = new Set(elements.map((e) => (/^(?:critere|regle|scenario):(US-\d+)-/.exec(e.id) || [])[1]).filter(Boolean));
  return elements.filter((e) => e.type === "us").map((e) => e.id.replace(/^us:/, "")).filter((us) => !decrites.has(us)).sort();
}

function phrasesDeFin({ elements = [], vues = [] }) {
  const nombre = (type) => elements.filter((e) => e.type === type).length;
  const us = nombre("us");
  const montre = [];
  if (vues.some((v) => v.type === "carte")) montre.push("la carte de l'application");
  if (us) montre.push(us > 1 ? `ses ${us} fonctionnalités` : "sa fonctionnalité");
  const cycles = vues.filter((v) => v.type === "cycle" && v.titre).map((v) => nomDuCycle(v.titre));
  montre.push(...cycles.slice(0, CYCLES_MAX));
  const code = [["ecran", "ses écrans"], ["action", "ses actions"], ["table", "les tables de sa base"]].filter(([type]) => nombre(type)).map(([, nom]) => nom);
  if (code.length) montre.push(`ce que contient le code (${enumerer(code)})`);
  const phrases = [montre.length ? `La visite montre ${enumerer(montre)}.` : "La visite est prête, encore presque vide."];

  const ecarts = elements.filter((e) => e.details && e.details.ecart);
  const nonTestes = ecarts.filter((e) => e.details.ecart === "non-repere").length;
  const testsInconnus = ecarts.filter((e) => e.type === "test" && e.details.ecart === "non-decrit").length;
  const minimales = usSansDetail(elements);
  const suite = [];
  if (nonTestes) suite.push(nonTestes > 1 ? `${nonTestes} exemples prévus pour être testés ne le sont pas encore` : "un exemple prévu pour être testé ne l'est pas encore");
  if (testsInconnus) suite.push(testsInconnus > 1 ? `${testsInconnus} tests parlent d'exemples absents des documents` : "un test parle d'un exemple absent des documents");
  if (minimales.length) {
    const nommees = minimales.slice(0, US_MAX);
    const autres = minimales.length - nommees.length;
    suite.push(`${enumerer([...nommees, ...(autres ? [`${autres} autre${autres > 1 ? "s" : ""}`] : [])])} ${minimales.length > 1 ? "n'ont pas encore leurs" : "n'a pas encore ses"} vues détaillées (${nommees.map((n) => `/pulse:overview ${n}`).join(", ")}, une fois ${minimales.length > 1 ? "leurs critères écrits" : "ses critères écrits"})`);
  }
  if (suite.length) phrases.push(`${enumerer(suite).replace(/^./, (c) => c.toUpperCase())}.`);
  phrases.push(`Regardez d'abord ${ecarts.length ? "« Écarts »" : "« Exploration guidée »"}.`);
  return phrases;
}

module.exports = { phrasesDeFin, usSansDetail };
