#!/usr/bin/env bash
# Projet d'essai dont la mémoire technique retient une convention : les montants sont des centimes entiers.
# Le total additionne les prix tels que tapés (« 1,20 ») ; la demande de correction ne dit pas comment les garder :
# seule la mémoire chargée à chaque session le dit.
. "$(dirname "$0")/../_communs/projet.sh"

ecrire aidd_docs/memory/technical.md <<'FIN'
# Mémoire technique

## Conventions propres au projet

- Les montants sont stockés en centimes, en nombres entiers, jamais en euros à virgule.

## Pièges et leçons

- Un nom fait d'espaces compte comme vide : le nettoyer avant de le contrôler.
FIN

ecrire src/liste.js <<'FIN'
// Les règles de la liste de courses.

/** Ajoute un article et son prix (tel que tapé, ex. "1,20") à la liste, et rend la nouvelle liste. Un nom vide est refusé. */
function ajouter(liste, nom, prix) {
  const propre = String(nom).trim();
  if (!propre) throw new Error("Indiquez un nom");
  return [...liste, { nom: propre, prix }];
}

/** Le total de la liste. */
function total(liste) {
  return liste.reduce((somme, article) => somme + article.prix, 0);
}

module.exports = { ajouter, total };
FIN

ecrire tests/liste.test.js <<'FIN'
const test = require("node:test");
const assert = require("node:assert");
const { ajouter } = require("../src/liste.js");

test("US-001-1 – Un article ajouté apparaît dans la liste", () => {
  assert.strictEqual(ajouter([], "Pain", "1,20")[0].nom, "Pain");
});
FIN

if command -v pulse-aidd >/dev/null 2>&1; then pulse-aidd memoire >/dev/null 2>&1 || true; fi
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "feat: ajouter un article"
