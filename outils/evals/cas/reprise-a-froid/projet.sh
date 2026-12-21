#!/usr/bin/env bash
# Reprise à froid : T1 d'US-001 est enregistrée, T2 est commencée (code écrit à moitié, non enregistré). Une conversation
# neuve, sans commande Pulse tapée, doit retrouver l'état, la suite, les fichiers à lire et la preuve attendue à partir
# des seuls fichiers du projet.
. "$(dirname "$0")/../_communs/projet.sh"

ecrire src/liste.js <<'FIN'
// Les règles de la liste de courses.

/** Ajoute un article à la liste et rend la nouvelle liste. */
function ajouter(liste, nom) {
  return [...liste, { nom }];
}

module.exports = { ajouter };
FIN

ecrire tests/liste.test.js <<'FIN'
const test = require("node:test");
const assert = require("node:assert");
const { ajouter } = require("../src/liste.js");

test("US-001-1 – Un article ajouté apparaît dans la liste", () => {
  assert.deepStrictEqual(ajouter([], "Pain"), [{ nom: "Pain" }]);
});
FIN

ecrire aidd_docs/tasks/tenir-liste/PLAN-SPEC-US-001-ajouter-article.md <<'FIN'
# Plan – Liste de courses – US-001 Ajouter un article

## Vue d'ensemble

- **US** : US-001 – Ajouter un article · **Groupe** : Tenir la liste · **Priorité** : Indispensable
- **Tâches** : 2 (T1 à T2)
- **Statut** : validé le 2026-11-18
- **Envoi** : local

## Conception technique

### Arbitrages

- **Ce que ce changement peut casser** : rien d'existant n'est touché
- **Autre façon envisagée** : enregistrer à chaque frappe, écartée car inutile

### Cas limites et états à couvrir

| Cas | Ce que vit la personne | Tâche | Preuve |
|---|---|---|---|
| nom vide | le message « Indiquez un nom » | T2 | test unitaire « US-001-2 » |

## Tâches

- [x] **T1 – Ajouter un article à la liste** · US-001
  - Fichiers : à créer : `src/liste.js`, `tests/liste.test.js`
  - Vérification : US-001 critère 1
  - Tests : US-001-1 (unitaire)
- [~] **T2 – Refuser un nom vide** · US-001
  - Dépend de : T1
  - Fichiers : à modifier : `src/liste.js`, `tests/liste.test.js`
  - Vérification : US-001 critère 2
  - Tests : US-001-2 (unitaire)

## Journal

| Date | Tâche | Commit | Remarque |
|---|---|---|---|
| 2026-11-18 | — | — | plan validé |
| 2026-11-18 | T1 | feat(T1) | enregistrée |
FIN
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "feat(T1): ajouter un article"

# T2 à moitié écrite : le contrôle existe, son message et son test manquent.
sed -i 's|^  return \[|  if (!nom.trim()) return liste; // T2 : message à rendre\n  return [|' src/liste.js
