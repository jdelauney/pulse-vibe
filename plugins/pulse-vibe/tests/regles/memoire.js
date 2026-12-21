// Contrôle de la mémoire du projet (scripts/memoire-controle.js : pulse-aidd memoire --controle).
// Une règle = un code de REGLES (M1…) ; un exemple = { fichiers: { chemin: contenu }, cible } : le projet d'essai et
// le fichier de mémoire contrôlé.
"use strict";

const fs = require("fs");
const path = require("path");
const { REGLES, constatsFichier, liensCasses } = require("../../scripts/memoire-controle");

const regles = () => Object.keys(REGLES);

function declenchees({ fichiers, cible }, ctx) {
  const dossier = ctx.dossier();
  for (const [f, contenu] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(dossier, f)), { recursive: true });
    fs.writeFileSync(path.join(dossier, f), contenu);
  }
  return [...constatsFichier(dossier, cible), ...liensCasses(dossier)].map((c) => c.regle);
}

const TECH = "aidd_docs/memory/technical.md";
const memoire = (contenu, autres = {}) => ({ fichiers: { "src/lib/prix.ts": "export {};\n", [TECH]: contenu, ...autres }, cible: TECH });
const PHRASE = "- Les montants sont toujours stockés en centimes entiers dans la base pour éviter les erreurs d'arrondi.\n";

const exemples = {
  M1: { declenche: memoire(`- ${"mot ".repeat(90)}\n`), passe: memoire(`- ${"mot ".repeat(70)}\n`) },
  M2: { declenche: memoire("- Le calcul est dans `src/lib/tva.ts`.\n"), passe: memoire("- Le calcul est dans `src/lib/prix.ts`.\n") },
  M3: { declenche: memoire("- Nom : {{NOM}}\n"), passe: memoire("- Nom : Boutique\n") },
  M4: {
    declenche: memoire(`- Clé de test : ${["sk", "live", "4eC39HqLyjWDarjtT1zdp7dc"].join("_")}\n`),
    passe: memoire("- Clé de test : rangée dans .env\n"),
  },
  M5: {
    declenche: memoire(PHRASE, { "aidd_docs/memory/project.md": PHRASE }),
    passe: memoire(PHRASE, { "aidd_docs/memory/project.md": "- Les montants sont en centimes : voir technical.md.\n" }),
  },
  M6: {
    declenche: memoire("## Conventions propres au projet\n\n- On utilise Next 16.4 pour les pages.\n"),
    passe: memoire("## Conventions propres au projet\n\n- On utilise Next pour les pages.\n"),
  },
  M7: {
    declenche: memoire("## Pièges et leçons\n\n<!-- Une ligne par piège. Supprimer ce commentaire à la première entrée. -->\n- Les dates sont en UTC.\n"),
    passe: memoire("## Pièges et leçons\n\n- Les dates sont en UTC.\n"),
  },
  M8: {
    declenche: memoire("## Décisions techniques\n\n- Base Neon retenue.\n"),
    passe: memoire("## Décisions techniques\n\n- 2026-12-01 · Base Neon retenue. Pourquoi : offre gratuite. (décision de la personne)\n"),
  },
  M9: {
    declenche: memoire("- Les dates sont en UTC.\n", { "docs/prd.md": "Voir [le brief](brief.md).\n" }),
    passe: memoire("- Les dates sont en UTC.\n", { "docs/brief.md": "# Brief\n", "docs/prd.md": "Voir [le brief](brief.md#idee), [le site](https://exemple.fr/x), `[modèle](absent.md)` et [l'US]({{fichier}}).\n<!-- [exemple](absent.md) -->\n" }),
  },
};

module.exports = { regles, declenchees, exemples };
