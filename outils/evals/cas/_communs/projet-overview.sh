#!/usr/bin/env bash
# Projet d'essai de /pulse:overview : une copie d'un projet des tests du cœur (plugins/pulse-vibe/tests/fixtures/overview/),
# dont le nom est passé en argument, avec un CLAUDE.md de projet Pulse s'il n'en a pas, enregistrée dans un dépôt Git.
# Lancé dans le dossier vide de chaque essai.
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cp -r "$ICI/../../../../plugins/pulse-vibe/tests/fixtures/overview/$1/." .
if [ ! -f CLAUDE.md ]; then
  cat > CLAUDE.md <<'FIN'
# Projet d'essai

## Résumé du projet

Ce projet suit la **méthode Pulse** (plugin `pulse`).

## Commandes

- Les commandes `/pulse:*` se lancent quand la personne les tape.
FIN
fi
git init -q
git config user.name essai
git config user.email essai@example.com
git add -A
git commit -q -m "docs: projet d'essai"
