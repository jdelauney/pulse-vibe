// Pulse Next.js – la complexité de chaque fonction d'un fichier, pour la vue Dépendances de la visite (lot K).
//
// Mesure (complexité cyclomatique, définition classique) : 1, plus un par if, case, catch, for, while, do, &&, ||, ??
// (et ??=, &&=, ||=) et ? d'un ternaire ; « else if » compte par son if ; chaque case compte, même vide. Lu sur les
// jetons du découpeur : chaînes, gabarits et commentaires ne comptent pas, ?. non plus.
// Une décision compte pour la fonction la plus intérieure qui la contient : une fonction fléchée passée en argument a
// sa propre mesure. Seules les fonctions nommées sont rendues : déclarations, méthodes, constantes fonctions (composants
// React compris) et propriétés fonctions.
//
// Module : complexites(jetons) → [{ nom, ligne, valeur }], dans l'ordre du fichier.
"use strict";

const { fermante } = require("./lexique");
const { ouvrante } = require("./classes");

const MOTS = new Set(["if", "case", "catch", "for", "while", "do"]);
const PONCTS = new Set(["&&", "||", "??"]);
const RESERVES = new Set(["if", "for", "while", "switch", "catch", "function", "return", "typeof", "new", "await", "do", "else"]);
const estMot = (t, v) => t && t.type === "mot" && (v === undefined || t.valeur === v);
const estPonct = (t, v) => t && t.type === "ponct" && t.valeur === v;

/** Un « ? » de ternaire, pas un paramètre ou une propriété facultatifs (« x?: T », « x?) », « x?, »). */
const estTernaire = (j, k) => estPonct(j[k], "?") && !(j[k + 1] && j[k + 1].type === "ponct" && [":", ")", ",", "=", ";", "]"].includes(j[k + 1].valeur));

/** Le premier « { » au premier niveau à partir de k (après une annotation de type) ; -1 si un « ; » ou « => » vient avant. */
function corpsApres(j, k) {
  let n = 0;
  for (let i = k; i < j.length; i++) {
    if (estPonct(j[i], "<") || estPonct(j[i], "(") || estPonct(j[i], "[")) n++;
    else if (estPonct(j[i], ">") || estPonct(j[i], ")") || estPonct(j[i], "]")) n--;
    else if (n <= 0 && estPonct(j[i], "{")) return i;
    else if (n <= 0 && (estPonct(j[i], ";") || estPonct(j[i], "=>"))) return -1;
  }
  return -1;
}

/** La fin d'une expression qui commence en k : le « , », « ; », « ) », « ] » ou « } » qui la ferme au premier niveau. */
function finExpression(j, k) {
  let n = 0;
  for (let i = k; i < j.length; i++) {
    if (estPonct(j[i], "(") || estPonct(j[i], "[") || estPonct(j[i], "{")) n++;
    else if (estPonct(j[i], ")") || estPonct(j[i], "]") || estPonct(j[i], "}")) {
      if (n === 0) return i - 1;
      n--;
    } else if (n === 0 && (estPonct(j[i], ",") || estPonct(j[i], ";"))) return i - 1;
  }
  return j.length - 1;
}

/** Le nom d'une fonction fléchée ou anonyme dont l'expression commence en d : « const nom = », « nom: », « nom = ». */
function nomAvant(j, d) {
  if (estPonct(j[d - 1], "=") && estMot(j[d - 2]) && !RESERVES.has(j[d - 2].valeur)) return j[d - 2];
  if (estPonct(j[d - 1], ":") && estMot(j[d - 2]) && (estPonct(j[d - 3], "{") || estPonct(j[d - 3], ","))) return j[d - 2];
  // « const Nom: FC<P> = (…) => » : l'annotation de type se saute jusqu'au nom.
  if (estPonct(j[d - 1], "=")) {
    for (let i = d - 2; i > 0 && d - i < 40; i--) if (estPonct(j[i], ":") && estMot(j[i - 1]) && (estMot(j[i - 2], "const") || estMot(j[i - 2], "let"))) return j[i - 1];
  }
  return null;
}

/** Les fonctions du fichier : [{ nom, ligne, debut, fin }] (nom null pour une fonction anonyme). */
function fonctions(j) {
  const res = [];
  for (let k = 0; k < j.length; k++) {
    const t = j[k];
    if (estMot(t, "function") && !(k > 0 && estPonct(j[k - 1], "."))) {
      let p = k + 1;
      if (estPonct(j[p], "*")) p++;
      const nomJeton = estMot(j[p]) ? j[p] : null;
      if (nomJeton) p++;
      if (estPonct(j[p], "<")) p = fermante(j, p) + 1;
      if (!estPonct(j[p], "(")) continue;
      const c = corpsApres(j, fermante(j, p) + 1);
      if (c < 0) continue;
      const debutExpression = estMot(j[k - 1], "async") ? k - 1 : k;
      const nom = nomJeton || nomAvant(j, debutExpression);
      res.push({ nom: nom && nom.valeur, ligne: (nom || t).ligne, debut: c, fin: fermante(j, c) });
    } else if (estPonct(t, "=>")) {
      let d = k - 1;
      if (estPonct(j[d], ")")) d = ouvrante(j, d);
      else if (estPonct(j[d], ">")) continue;
      if (estPonct(j[d - 1], ">")) {
        // Paramètre de type « <T,>(x) => » : rare, le nom n'est pas cherché.
        res.push({ nom: null, ligne: t.ligne, debut: k + 1, fin: estPonct(j[k + 1], "{") ? fermante(j, k + 1) : finExpression(j, k + 1) });
        continue;
      }
      if (estMot(j[d - 1], "async")) d--;
      const nom = nomAvant(j, d);
      const fin = estPonct(j[k + 1], "{") ? fermante(j, k + 1) : finExpression(j, k + 1);
      res.push({ nom: nom && nom.valeur, ligne: (nom || t).ligne, debut: k + 1, fin });
    } else if (estMot(t) && estPonct(j[k + 1], "(") && !RESERVES.has(t.valeur) && (estPonct(j[k - 1], "{") || estPonct(j[k - 1], "}") || estPonct(j[k - 1], ";") || estPonct(j[k - 1], ",") || estPonct(j[k - 1], "#") || estMot(j[k - 1]) && ["async", "static", "public", "get", "set", "override", "private", "protected"].includes(j[k - 1].valeur))) {
      // Méthode d'une classe ou d'un objet : « nom(…) { … } ».
      const f = fermante(j, k + 1);
      const c = corpsApres(j, f + 1);
      if (c < 0) continue;
      res.push({ nom: t.valeur, ligne: t.ligne, debut: c, fin: fermante(j, c) });
    }
  }
  return res;
}

function complexites(j) {
  const fs = fonctions(j);
  const valeurs = fs.map(() => 1);
  for (let k = 0; k < j.length; k++) {
    const t = j[k];
    const decision = (t.type === "mot" && MOTS.has(t.valeur) && !(k > 0 && estPonct(j[k - 1], "."))) || (t.type === "ponct" && PONCTS.has(t.valeur)) || estTernaire(j, k);
    if (!decision) continue;
    // « while » d'un « do … while » : le do a déjà compté.
    if (estMot(t, "while") && estPonct(j[k - 1], "}") && estMot(j[ouvrante(j, k - 1) - 1], "do")) continue;
    let meilleure = -1;
    for (let i = 0; i < fs.length; i++) if (fs[i].debut <= k && k <= fs[i].fin && (meilleure < 0 || fs[i].fin - fs[i].debut < fs[meilleure].fin - fs[meilleure].debut)) meilleure = i;
    if (meilleure >= 0) valeurs[meilleure]++;
  }
  return fs.map((f, i) => ({ nom: f.nom, ligne: f.ligne, valeur: valeurs[i] })).filter((f) => f.nom);
}

module.exports = { complexites, fonctions };
