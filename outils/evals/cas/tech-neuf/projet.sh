#!/usr/bin/env bash
# Projet neuf : l'idée et la première version sont écrites, aucune technologie n'est choisie, aucun code n'existe.
. "$(dirname "$0")/../_communs/projet.sh"
rm -rf docs/technical.md docs/user-stories.md aidd_docs/tasks index.html src tests
sed -i 's/^- \*\*Pile\*\* : .*/Pile non choisie : \/pulse:tech la fixera./' CLAUDE.md
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: idée et première version"
