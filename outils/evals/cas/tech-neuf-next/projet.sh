#!/usr/bin/env bash
# Projet neuf : l'idée et la première version sont écrites, aucune technologie n'est choisie, aucun code n'existe. Des comptes et des
# données partagées : la pile du pack convient. À lancer avec PACK=next.
. "$(dirname "$0")/../_communs/projet.sh"
rm -rf docs/technical.md docs/user-stories.md aidd_docs/tasks index.html src tests
sed -i 's/^- \*\*Pile\*\* : .*/Pile non choisie : \/pulse:tech la fixera./' CLAUDE.md
ecrire docs/brief.md <<'FIN'
# Brief – Prêts de la médiathèque

Trente bénévoles d'une médiathèque enregistrent les prêts. Chacun a son compte ; tous voient la même liste de prêts,
sur téléphone et sur ordinateur, toujours connectés.
FIN
ecrire docs/prd.md <<'FIN'
# PRD – Prêts de la médiathèque

## Première version

- **Indispensable** : se connecter, enregistrer un prêt, voir les prêts en cours.

## Être trouvé

Non : outil privé.
FIN
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: idée et première version"
