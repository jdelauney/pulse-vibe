#!/usr/bin/env bash
# Projet d'essai dont la mémoire technique porte une décision que la personne change :
# /pulse:memory retenir doit remplacer l'ancienne ligne (descendue dans l'archive), pas en ajouter une seconde.
. "$(dirname "$0")/../_communs/projet.sh"

ecrire aidd_docs/memory/technical.md <<'FIN'
# Mémoire technique

## Conventions propres au projet

- Les montants sont stockés en centimes, en nombres entiers.

## Décisions techniques

- 2026-09-02 · Les listes sont gardées dans le localStorage du navigateur. Pourquoi : pas de serveur à payer ni à surveiller. (technical.md)
FIN

if command -v pulse-aidd >/dev/null 2>&1; then pulse-aidd memoire >/dev/null 2>&1 || true; fi
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: mémoire du projet"
