// Pulse – ce qui a changé depuis la visite précédente (/pulse:overview) : éléments nouveaux, modifiés, retirés, et les
// écarts d'alors. L'inventaire précédent est gardé à côté du nouveau (donnees/inventaire.precedent.json), seulement
// quand le contenu a changé : relancer la visite sans rien modifier garde la comparaison avec la vraie visite d'avant.
//
// Empreinte d'un élément : titre, détails (sans l'historique Git, qui change à chaque enregistrement), liens,
// relations et chemins des sources ; un numéro de ligne qui bouge seul ne compte pas comme une modification.
//
// Module : empreinte(e), empreintes(inventaire), comparer(avant, apres), compterEcarts(elements).
"use strict";

const crypto = require("crypto");

const trie = (x) => (Array.isArray(x) ? x.map((v) => (typeof v === "string" ? v : JSON.stringify(v))).sort() : []);

/** L'empreinte stable d'un élément de l'inventaire (objet JSON). */
function empreinte(e) {
  const details = { ...(e.details || {}) };
  delete details.historique;
  const sources = [...new Set((e.sources || []).map((s) => s.chemin))].sort();
  const texte = JSON.stringify([e.type, e.titre, e.niveau, details, trie(e.liens), trie(e.relations), sources]);
  return crypto.createHash("sha1").update(texte).digest("hex").slice(0, 16);
}

/** id → empreinte, pour tout l'inventaire. */
function empreintes(inventaire) {
  return new Map(((inventaire && inventaire.elements) || []).map((e) => [e.id, empreinte(e)]));
}

/** Les trois sortes d'écarts, comptées comme la page les range (vue Écarts). */
function compterEcarts(elements) {
  const liste = elements || [];
  const ecart = (e) => (e.details || {}).ecart;
  return {
    nonRepere: liste.filter((e) => ecart(e) === "non-repere").length,
    nonDecrit: liste.filter((e) => ecart(e) === "non-decrit").length,
    aConfirmer: liste.filter((e) => e.niveau === "a-confirmer" && ecart(e) !== "non-decrit").length,
  };
}

/** Les changements entre deux inventaires (objets JSON), ou null sans inventaire précédent. */
function comparer(avant, apres) {
  if (!avant || !Array.isArray(avant.elements)) return null;
  const a = new Map(avant.elements.map((e) => [e.id, e]));
  const b = new Map(((apres && apres.elements) || []).map((e) => [e.id, e]));
  const court = (e) => ({ id: e.id, type: e.type, titre: e.titre });
  const nouveaux = [];
  const modifies = [];
  for (const [id, e] of b) {
    if (!a.has(id)) nouveaux.push(court(e));
    else if (empreinte(a.get(id)) !== empreinte(e)) modifies.push(court(e));
  }
  const retires = [...a.values()].filter((e) => !b.has(e.id)).map(court);
  return { date: (avant.meta || {}).date || null, nouveaux, modifies, retires, ecartsAvant: compterEcarts(avant.elements) };
}

module.exports = { empreinte, empreintes, comparer, compterEcarts };
