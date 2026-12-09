// Pulse – lecture des scénarios d'une spec (bloc Gherkin) et des critères d'acceptation d'une US, pour la visite.
//
// lireScenarios(texte) → { fonctionnalite: { titre, ligne } | null, regles: [{ titre, ligne, scenarios }], scenarios }
//   scenario = { titre, ligne, ids: ["US-003-1"], niveau, regle, etapes: [{ mot, sorte, texte, ligne }], exemples? }
//   sorte : « contexte » (Étant donné, Soit, Given), « action » (Quand, Lorsque, When), « resultat » (Alors, Then) ;
//   « Et », « Mais », « And », « But » prennent la sorte de l'étape précédente. Numéros de ligne : ceux du fichier.
// lireCriteres(texte) → [{ n, intitule, ligne, lisible, contexte, action, resultat, texte }]
//   « 1. **Cas nominal** – **Étant donné** …, **lorsque** …, **alors** …. » ; lisible: false si les trois parties
//   ne se retrouvent pas.
//
// Module : lireScenarios(texte), lireCriteres(texte).
"use strict";

const NIVEAUX = ["unitaire", "integration", "bout-en-bout", "manuel"];
const SCENARIO = /^(Plan du sc[ée]nario|Sc[ée]nario Outline|Scenario Outline|Sc[ée]nario|Scenario|Exemple|Example)\s*:\s*(.*)$/i;
const MOTS = [
  [/^([ÉE]tant donn[ée]e?s?|Soit|Sachant que|Given)\s+(.*)$/i, "contexte"],
  [/^(Quand|Lorsque|Lorsqu['’]|When)\s*(.*)$/i, "action"],
  [/^(Alors|Then)\s+(.*)$/i, "resultat"],
  [/^(Et que|Et|Mais que|Mais|And|But)\s+(.*)$/i, null],
];

/** Les lignes des blocs ```gherkin du texte (ou, sans bloc, tout le texte : les lignes hors Gherkin ne correspondent à aucun mot-clé), avec leur numéro dans le fichier. */
function lignesGherkin(texte) {
  const lignes = String(texte || "").split(/\r?\n/);
  const blocs = [];
  let dans = false;
  lignes.forEach((l, i) => {
    if (/^\s*```\s*gherkin\b/i.test(l)) dans = true;
    else if (dans && /^\s*```/.test(l)) dans = false;
    else if (dans) blocs.push({ texte: l.trim(), ligne: i + 1 });
  });
  if (blocs.length) return blocs;
  return lignes.map((l, i) => ({ texte: l.trim(), ligne: i + 1 }));
}

function lireScenarios(texte) {
  const resultat = { fonctionnalite: null, regles: [], scenarios: [] };
  let regle = null;
  let etiquettes = [];
  let courant = null;
  let dansExemples = false;
  for (const { texte: t, ligne } of lignesGherkin(texte)) {
    if (!t || t.startsWith("#")) continue;
    let m;
    if ((m = /^(Fonctionnalit[ée]|Feature)\s*:\s*(.*)$/i.exec(t))) {
      resultat.fonctionnalite = { titre: m[2].trim(), ligne };
      continue;
    }
    if ((m = /^(R[èe]gle|Rule)\s*:\s*(.*)$/i.exec(t))) {
      regle = { titre: m[2].trim(), ligne, scenarios: [] };
      resultat.regles.push(regle);
      courant = null;
      continue;
    }
    if (t.startsWith("@")) {
      etiquettes = etiquettes.concat(t.split(/\s+/).map((e) => e.replace(/^@/, "")).filter(Boolean));
      continue;
    }
    if ((m = SCENARIO.exec(t))) {
      courant = {
        titre: m[2].trim(),
        ligne,
        ids: etiquettes.filter((e) => /^US-\d+-\d+$/i.test(e)).map((e) => e.toUpperCase()),
        niveau: etiquettes.find((e) => NIVEAUX.includes(e.toLowerCase())) || null,
        regle: regle ? regle.titre : null,
        etapes: [],
      };
      if (/^plan/i.test(m[1]) || /outline/i.test(m[1])) courant.exemples = [];
      etiquettes = [];
      dansExemples = false;
      resultat.scenarios.push(courant);
      if (regle) regle.scenarios.push(courant);
      continue;
    }
    if (!courant) continue;
    if (/^(Exemples|Examples)\s*:/i.test(t)) {
      dansExemples = true;
      if (!courant.exemples) courant.exemples = [];
      continue;
    }
    if (t.startsWith("|")) {
      if (dansExemples && courant.exemples) courant.exemples.push({ texte: t, ligne });
      continue;
    }
    for (const [re, sorte] of MOTS) {
      if ((m = re.exec(t))) {
        const precedente = courant.etapes[courant.etapes.length - 1];
        courant.etapes.push({ mot: m[1], sorte: sorte || (precedente ? precedente.sorte : "contexte"), texte: m[2].trim(), ligne });
        break;
      }
    }
  }
  return resultat;
}

const sansGras = (s) => s.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
const finPhrase = (s) => s.replace(/[\s,.;]+$/, "").trim();

/** Les critères d'acceptation numérotés de la section « Critères d'acceptation » d'une US. */
function lireCriteres(texte) {
  const lignes = String(texte || "").split(/\r?\n/);
  const debut = lignes.findIndex((l) => /^##\s+Crit[èe]res d'acceptation\s*$/i.test(l));
  if (debut < 0) return [];
  const criteres = [];
  for (let i = debut + 1; i < lignes.length && !/^##\s/.test(lignes[i]); i++) {
    const m = /^\s*(\d+)\.\s+(.*)$/.exec(lignes[i]);
    if (!m) continue;
    const brut = m[2];
    const gras = /^\*\*([^*]+)\*\*/.exec(brut);
    const intitule = gras ? gras[1].trim() : "";
    const corps = sansGras(gras ? brut.slice(gras[0].length) : brut).replace(/^[\s–—:-]+/, "");
    const p = /^(?:[ée]tant donn[ée]e?s?|soit)\s+(.+?),?\s+(?:lorsque\s+|lorsqu['’]\s*|quand\s+)(.+?),?\s+alors\s+(.+)$/i.exec(corps);
    criteres.push({
      n: Number(m[1]),
      intitule: intitule || corps.slice(0, 60),
      ligne: i + 1,
      lisible: Boolean(p),
      contexte: p ? finPhrase(p[1]) : "",
      action: p ? finPhrase(p[2]) : "",
      resultat: p ? finPhrase(p[3]) : "",
      texte: corps,
    });
  }
  return criteres;
}

module.exports = { lireScenarios, lireCriteres };
