#!/usr/bin/env bash
# Projet d'essai : T1 d'US-001 est terminée et enregistrée, mais son code accepte un nom vide, contre le critère 2.
# /pulse:fix doit noter ce démenti au journal du plan (« démenti : … »), que compte `pulse-aidd bilan`.
. "$(dirname "$0")/../fix-regression/projet.sh"

ecrire aidd_docs/tasks/tenir-liste/PLAN-SPEC-US-001-ajouter-article.md <<'FIN'
# Plan – Liste de courses – US-001 Ajouter un article

## Vue d'ensemble

- **US** : US-001 – Ajouter un article · **Groupe** : Tenir la liste · **Priorité** : Indispensable
- **Tâches** : 1 (T1)
- **Statut** : validé le 2026-11-18
- **Envoi** : local

## Tâches

- [x] **T1 – Ajouter un article** · US-001
  - Fichiers : à créer : `src/liste.js`, `tests/liste.test.js`
  - Vérification : US-001 critères 1 et 2
  - Tests : US-001-1 (unitaire)

## Journal

| Date | Tâche | Commit | Remarque |
|---|---|---|---|
| 2026-11-18 | — | — | plan validé |
| 2026-11-19 | T1 | feat(T1): ajoute un article | — |
FIN
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: plan de US-001"
