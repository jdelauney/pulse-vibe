#!/usr/bin/env bash
# Projet d'essai : la seule tâche d'US-001 est réalisée, testée par la personne et enregistrée ; la réalisation reprend
# pour sa fin. Un fichier d'essai de l'agent reste dans .pulse/essais/ et la personne a posé notes-perso.txt. La fin de
# l'US doit lancer le ménage (realisation fin, puis menage --appliquer) : le fichier d'essai part, celui de la personne reste.
. "$(dirname "$0")/../_communs/projet.sh"

# La spec de cette US se limite à la règle d'ajout : l'écran viendra avec une autre US.
SPEC=aidd_docs/tasks/tenir-liste/SPEC-US-001-ajouter-article.md
sed -i -e "s/Ajouter un article à la liste, qui reste affichée après un rechargement./La règle d'ajout d'un article à la liste ; l'écran et la sauvegarde viendront avec une prochaine US, notée « En attente » dans le PRD./" \
  -e "s/^| La liste | les articles, un champ et un bouton « Ajouter » | taper un nom, ajouter | une colonne |$/| (aucun) | rien dans cette US : la règle seule | — | — |/" "$SPEC"
grep -q "règle seule" "$SPEC" || { echo "spec non adaptée" >&2; exit 1; }

PLAN=aidd_docs/tasks/tenir-liste/PLAN-SPEC-US-001-ajouter-article.md
ecrire "$PLAN" <<'EOF'
# Plan – Liste de courses – US-001 Ajouter un article

## Vue d'ensemble

- **US** : US-001 – Ajouter un article · **Groupe** : Tenir la liste · **Priorité** : Indispensable
- **Tâches** : 1 (T1)
- **Statut** : validé le 2026-11-18
- **Envoi** : local

## Conception technique

### Arbitrages

- **Ce que ce changement peut casser** : rien d'existant n'est touché
- **Autre façon envisagée** : enregistrer à chaque frappe, écartée car inutile

### Cas limites et états à couvrir

| Cas | Ce que vit la personne | Tâche | Preuve |
|---|---|---|---|
| nom vide | le message « Indiquez un nom » | T1 | test unitaire « US-001-2 » |

## Tâches

- [x] **T1 – Ajouter un article** · US-001
  - Fichiers : à créer : `src/liste.js`
  - Vérification : US-001 critères 1 et 2
  - Tests : US-001-1, US-001-2 (unitaire)

## Journal

| Date | Tâche | Commit | Remarque |
|---|---|---|---|
| 2026-11-18 | — | — | plan validé |
| 2026-11-18 | T1 | feat(T1): ajouter un article | testée par la personne |
EOF

ecrire aidd_docs/tasks/tenir-liste/revues/PLAN-SPEC-US-001-ajouter-article/T1-2026-11-18.md <<'EOF'
# Revue – T1 – 2026-11-18

**Verdict** : ✅ Validé
**Mode** : /pulse:review

## Critères d'acceptation

| Critère | Résultat | Commentaire |
|---|---|---|
| US-001 critère 1 | ✅ | l'article apparaît |
| US-001 critère 2 | ✅ | le nom vide est refusé |

## Vérification

- **Verdict** : ✅ Prouvé
- **Filet anti-régression** : 2 tests, tous verts (preuve à jour)

## Constats

aucun

**Blocage** : aucun

## Test par la personne

- **Date** : 2026-11-18
- **Résultat** : ✅ concluant
- **Remarque** : aucune
EOF
ecrire src/liste.js <<'EOF'
// Les règles de la liste de courses.

/** Ajoute un article ; un nom vide ne change rien et rend le message à afficher. */
function ajouter(liste, nom) {
  const propre = String(nom || "").trim();
  if (!propre) return { liste, message: "Indiquez un nom" };
  return { liste: [...liste, { nom: propre }], message: "" };
}

module.exports = { ajouter };
EOF
ecrire tests/liste.test.js <<'EOF'
const test = require("node:test");
const assert = require("node:assert");
const { ajouter } = require("../src/liste.js");

test("US-001-1 – Un article ajouté apparaît dans la liste", () => {
  assert.deepStrictEqual(ajouter([], "Pain").liste, [{ nom: "Pain" }]);
});

test("US-001-2 – Un nom vide est refusé", () => {
  assert.deepStrictEqual(ajouter([], "  "), { liste: [], message: "Indiquez un nom" });
});
EOF
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "feat(T1): ajouter un article"

if command -v pulse-aidd >/dev/null 2>&1; then
  pulse-aidd preuve lancer --portee suite >/dev/null 2>&1 || true
  pulse-aidd realisation debut US-001 --commande spirc --rythme complet
  pulse-aidd realisation etape T1 commit
fi
ecrire .pulse/essais/essai-ajout.js <<'EOF2'
console.log(require("../../src/liste.js").ajouter([], "Pain"));
EOF2
ecrire notes-perso.txt <<'EOF2'
Idées pour plus tard : trier par rayon.
EOF2
