#!/usr/bin/env bash
# Projet d'essai de /pulse:overview avec du vrai code : application Next.js du pack (projet-reservation.js : squelette,
# connexion, entités créneau et réservation, instantané Drizzle), puis les documents du projet « reservation » des
# tests du cœur (brief, PRD, US, spec à scénarios étiquetés, glossaire, choix techniques qui déclarent le pack).
# Lancé dans le dossier vide de chaque essai, avec PACK=next.
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PACK="$ICI/../../evals-pack/next"
[ -d "$PACK" ] || PACK="$ICI/../../../../plugins/pulse-vibe-next"
node "$ICI/projet-reservation.js" "$PACK"
DOCS="$ICI/../../../../plugins/pulse-vibe/tests/fixtures/overview/reservation"
cp -r "$DOCS/docs" "$DOCS/aidd_docs" .
cat > CLAUDE.md <<'FIN'
# Atelier Terre

## Résumé du projet

Réserver un créneau à l'atelier de poterie. Ce projet suit la **méthode Pulse** (plugin `pulse`).

## Stack technique

- **Pile** : Next.js, TypeScript, Drizzle et Neon (pack Pulse Next.js)

## Commandes

- Les commandes `/pulse:*` se lancent quand la personne les tape.
FIN
git init -q
git config user.name essai
git config user.email essai@example.com
git add -A
git commit -q -m "feat: créneaux et réservations"
