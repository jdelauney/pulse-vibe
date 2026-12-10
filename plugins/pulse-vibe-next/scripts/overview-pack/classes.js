// Pulse Next.js – les classes et les interfaces d'un fichier, pour la vue Classes de la visite (/pulse:overview, lot K).
//
// Lu sur les jetons du découpeur (lexique.js), sans compilateur : pour une classe, son nom, la classe qu'elle étend,
// les interfaces qu'elle implémente, ses méthodes publiques (ni private, ni protected, ni #) avec leurs paramètres et
// les paramètres de son constructeur ({ nom, type }) ; pour une interface, son nom et ses méthodes.
//
// Module : lireClasses(jetons) → [{ nom, etend, implemente, methodes: [{ nom, parametres, ligne }], constructeur:
// [{ nom, type }], ligne, exportee }] ; lireInterfaces(jetons) → [{ nom, methodes, ligne, exportee }] ;
// ouvrante(jetons, i) : l'indice de la parenthèse, du crochet ou de l'accolade qui ouvre celle de l'indice i.
"use strict";

const { classes, fermante } = require("./lexique");

const MODIFICATEURS = new Set(["public", "private", "protected", "static", "async", "get", "set", "override", "readonly", "abstract", "declare"]);
const CACHES = new Set(["private", "protected"]);
const estMot = (t, v) => t && t.type === "mot" && (v === undefined || t.valeur === v);
const estPonct = (t, v) => t && t.type === "ponct" && t.valeur === v;

function ouvrante(j, i) {
  const paire = { ")": "(", "]": "[", "}": "{" }[j[i].valeur];
  let n = 0;
  for (let k = i; k >= 0; k--) {
    if (estPonct(j[k], j[i].valeur)) n++;
    else if (estPonct(j[k], paire) && --n === 0) return k;
  }
  return 0;
}

/** Les paramètres entre la parenthèse ouvrante a et sa fermante f : [{ nom, type }] (type : premier mot après « : »). */
function parametres(j, a, f) {
  const res = [];
  let courant = [];
  let profondeur = 0;
  const finir = () => {
    const deuxPoints = courant.findIndex((t, i) => estPonct(t, ":") && i > 0);
    const tete = deuxPoints >= 0 ? courant.slice(0, deuxPoints) : courant;
    const avant = tete.filter((t) => estMot(t) && !MODIFICATEURS.has(t.valeur));
    // Un paramètre déstructuré ({ a, b } ou [a, b]) n'a pas de nom propre.
    const nom = estPonct(tete[0], "{") || estPonct(tete[0], "[") ? "{…}" : avant.length ? avant[avant.length - 1].valeur : "";
    const type = deuxPoints >= 0 ? (courant.slice(deuxPoints + 1).find((t) => estMot(t)) || {}).valeur : undefined;
    if (nom) res.push(type ? { nom, type } : { nom });
    courant = [];
  };
  for (let k = a + 1; k < f; k++) {
    const t = j[k];
    if (estPonct(t, "(") || estPonct(t, "[") || estPonct(t, "{") || estPonct(t, "<")) profondeur++;
    else if (estPonct(t, ")") || estPonct(t, "]") || estPonct(t, "}") || estPonct(t, ">")) profondeur--;
    if (profondeur === 0 && estPonct(t, ",")) finir();
    else courant.push(t);
  }
  if (courant.length) finir();
  return res;
}

/** Les membres « nom(…) » au premier niveau d'un corps délimité par les accolades a et f. */
function membres(j, a, f, { interface: estInterface = false } = {}) {
  const res = [];
  let profondeur = 0;
  let modificateurs = [];
  // Un nom de membre se lit seulement au début d'un membre : après « { », « ; », « , » ou la fin d'un bloc.
  let debut = true;
  for (let k = a + 1; k < f; k++) {
    const t = j[k];
    if (estPonct(t, "{") || estPonct(t, "(") || estPonct(t, "[")) {
      profondeur++;
      continue;
    }
    if (estPonct(t, "}") || estPonct(t, ")") || estPonct(t, "]")) {
      profondeur--;
      if (profondeur === 0 && estPonct(t, "}")) (modificateurs = []), (debut = true);
      continue;
    }
    if (profondeur !== 0) continue;
    if (estPonct(t, ";") || estPonct(t, ",")) {
      modificateurs = [];
      debut = true;
      continue;
    }
    if (!debut) continue;
    if (estMot(t) && MODIFICATEURS.has(t.valeur) && (estMot(j[k + 1]) || estPonct(j[k + 1], "#"))) {
      modificateurs.push(t.valeur);
      continue;
    }
    const prive = estPonct(t, "#");
    const n = prive ? k + 1 : k;
    if (!estMot(j[n])) continue;
    let p = n + 1;
    if (estPonct(j[p], "?")) p++;
    if (estPonct(j[p], "<")) p = fermante(j, p) + 1;
    // Une interface peut aussi déclarer une méthode en propriété : « nom: (x: T) => R ».
    const fonctionEnPropriete = estInterface && estPonct(j[p], ":") && estPonct(j[p + 1], "(");
    if (!estPonct(j[p], "(") && !fonctionEnPropriete) {
      modificateurs = [];
      debut = false;
      continue;
    }
    const ouverture = fonctionEnPropriete ? p + 1 : p;
    const fin = fermante(j, ouverture);
    res.push({ nom: j[n].valeur, parametres: parametres(j, ouverture, fin), ligne: j[n].ligne, cache: prive || modificateurs.some((m) => CACHES.has(m)) });
    modificateurs = [];
    debut = false;
    k = fin;
  }
  return res;
}

function lireClasses(j) {
  return classes(j).map((c) => {
    const k = j.findIndex((t, i) => estMot(t, "class") && estMot(j[i + 1], c.nom) && t.ligne === c.ligne);
    let a = k + 2;
    while (a < j.length && !estPonct(j[a], "{")) a++;
    const f = fermante(j, a);
    const tous = membres(j, a, f);
    const constructeur = tous.find((m) => m.nom === "constructor");
    return {
      ...c,
      methodes: tous.filter((m) => m.nom !== "constructor" && !m.cache).map(({ nom, parametres: p, ligne }) => ({ nom, parametres: p, ligne })),
      constructeur: constructeur ? constructeur.parametres : [],
    };
  });
}

function lireInterfaces(j) {
  const res = [];
  for (let k = 0; k < j.length; k++) {
    if (!estMot(j[k], "interface") || !estMot(j[k + 1]) || (k > 0 && estPonct(j[k - 1], "."))) continue;
    let a = k + 2;
    while (a < j.length && !estPonct(j[a], "{")) a++;
    const f = fermante(j, a);
    res.push({ nom: j[k + 1].valeur, methodes: membres(j, a, f, { interface: true }).map(({ nom, parametres: p, ligne }) => ({ nom, parametres: p, ligne })), ligne: j[k].ligne, exportee: estMot(j[k - 1], "export") });
    k = f;
  }
  return res;
}

module.exports = { lireClasses, lireInterfaces, ouvrante, parametres };
