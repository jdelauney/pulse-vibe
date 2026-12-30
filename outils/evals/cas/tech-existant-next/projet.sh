#!/usr/bin/env bash
# Projet existant posé sur la pile du pack, sans docs/technical.md : la pile se documente d'après le code et le pack.
# À lancer avec PACK=next.
. "$(dirname "$0")/../_communs/projet-next.sh"
rm -rf docs/technical.md docs/user-stories.md aidd_docs/tasks
sed -i 's/^- \*\*Pile\*\* : .*/Pile non choisie : \/pulse:tech la fixera./' CLAUDE.md
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: pile à documenter" || true
