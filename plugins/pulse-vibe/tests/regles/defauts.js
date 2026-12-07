// Défauts « IA » du code de l'application (scripts/defauts.js, pulse-aidd defauts).
// Une règle = une entrée de REGLES (son code = `entree`) ; un exemple = { fichier, contenu }.
"use strict";

// ECARTES : comme constats(), tests, docs, dépendances et dossiers construits laissés de côté.
const { REGLES, ECARTES } = require("../../scripts/defauts");

const regles = () => REGLES.map((r) => r.entree);

function declenchees({ fichier, contenu }) {
  const f = fichier.replace(/\\/g, "/");
  if (ECARTES.test(f)) return [];
  return REGLES.filter((r) => r.fichiers.test(f) && r.trouver(contenu, f).length > 0).map((r) => r.entree);
}

const page = "src/app/page.tsx";
const exemples = {
  "Texte en dégradé de couleur": {
    declenche: { fichier: page, contenu: '<h1 className="bg-gradient-to-r from-amber-500 to-pink-500 bg-clip-text text-transparent">Bienvenue</h1>\n' },
    passe: { fichier: page, contenu: '<h1 className="bg-gradient-to-r from-amber-500 to-pink-500 bg-clip-text text-amber-900">Bienvenue</h1>\n' },
  },
  "Focus clavier invisible": {
    declenche: { fichier: page, contenu: '<button className="rounded-lg px-4 outline-none" onClick={() => ouvrir()}>Ouvrir</button>\n' },
    passe: { fichier: page, contenu: '<button className="rounded-lg px-4 outline-none focus-visible:ring-2" onClick={() => ouvrir()}>Ouvrir</button>\n' },
  },
  "écrit en entier": {
    declenche: { fichier: "src/lib/total.ts", contenu: "export const total = 1;\n// ... rest of the code remains the same\n" },
    passe: { fichier: "src/lib/total.ts", contenu: "export const total = 1;\n// Le total se calcule en centimes.\n" },
  },
  "Halos flous décoratifs": {
    declenche: { fichier: page, contenu: '<div className="absolute -top-20 h-96 w-96 rounded-full bg-pink-400 blur-3xl" />\n' },
    passe: { fichier: page, contenu: '<div className="absolute -top-20 h-96 w-96 rounded-full bg-pink-400" />\n' },
  },
  "Dégradé violet ou bleu-violet décoratif": {
    declenche: { fichier: page, contenu: '<div className="bg-gradient-to-r from-indigo-500 to-pink-500" />\n' },
    passe: { fichier: page, contenu: '<div className="bg-gradient-to-r from-amber-100 to-orange-200" />\n' },
  },
  "Texte de remplissage générique au lieu de contenus réalistes": {
    declenche: { fichier: page, contenu: "<p>Lorem ipsum dolor sit amet</p>\n" },
    passe: { fichier: page, contenu: "<p>Vos commandes de la semaine</p>\n" },
  },
  "plutôt que des bandeaux": {
    declenche: { fichier: "src/lib/total.ts", contenu: "// ==========================================\nexport const total = 1;\n" },
    passe: { fichier: "src/lib/total.ts", contenu: "// Total des commandes\nexport const total = 1;\n" },
  },
  "l'historique des changements reste dans Git": {
    declenche: { fichier: "src/lib/total.ts", contenu: "// Corrigé à la demande de la personne\nexport const total = 1;\n" },
    passe: { fichier: "src/lib/total.ts", contenu: "// Arrondi au centime près\nexport const total = 1;\n" },
  },
};

module.exports = { regles, declenchees, exemples };
