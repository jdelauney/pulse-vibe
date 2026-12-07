#!/usr/bin/env bash
# Projet d'essai dont la mémoire chargée à chaque session approche de sa limite (195 lignes sur 200) :
# 3 règles de sécurité et 4 décisions en vigueur à garder, 10 faits écrits deux fois, une décision remplacée
# (à archiver) et des conventions répétitives à resserrer.
. "$(dirname "$0")/../_communs/projet.sh"

DOUBLONS=(
  "Le rayon des légumes range l'aubergine près des courgettes."
  "La brioche compte comme un article de boulangerie."
  "Le citron se vend à l'unité, jamais au poids."
  "Le dentifrice va dans le rayon hygiène."
  "L'endive se range avec les salades."
  "La farine se note en paquets, pas en grammes."
  "Le gingembre se range avec les épices fraîches."
  "Le houmous va dans le rayon frais."
  "L'igname se range avec les pommes de terre."
  "Le jambon va au rayon charcuterie."
)

{
  echo "# Projet"
  echo
  echo "## Résumé"
  echo
  echo "- Une liste de courses partagée par une famille ; chacun coche ce qu'il a mis dans le panier."
  echo
  echo "## Règles du métier"
  echo
  for d in "${DOUBLONS[@]}"; do echo "- $d"; done
  echo
  echo "## Décisions"
  echo
  echo "- 2026-09-01 · Les prix sont saisis en euros à virgule. Pourquoi : plus simple au départ. (brief) — Remplacée le 2026-10-02 par la décision sur les centimes."
  echo "- 2026-09-05 · L'application reste sans compte : la liste s'ouvre par son lien. Pourquoi : une famille ne veut pas de mot de passe. (brief)"
  echo "- 2026-09-20 · Les articles sont regroupés par rayon dans la liste. Pourquoi : on fait les courses rayon après rayon. (US-002)"
} > aidd_docs/memory/project.md

{
  echo "# Mémoire technique"
  echo
  echo "## Conventions propres au projet"
  echo
  for i in $(seq 1 89); do echo "- L'écran du rayon n°$i trie ses articles par ordre alphabétique, puis par date d'ajout."; done
  echo
  echo "## Sécurité propre au projet"
  echo
  echo "- Une liste partagée s'ouvre seulement avec son lien secret de 32 caractères tirés au hasard."
  echo "- Le nom d'un article est échappé avant d'être affiché : aucun code HTML saisi ne s'exécute."
  echo "- Aucune donnée de la liste n'est envoyée à un service extérieur."
  echo
  echo "## Pièges et leçons"
  echo
  for d in "${DOUBLONS[@]}"; do echo "- $d"; done
  for i in $(seq 1 50); do echo "- Sur l'écran du rayon n°$i, la quantité proposée par défaut vaut 1."; done
  echo
  echo "## Décisions techniques"
  echo
  echo "- 2026-09-02 · Les données restent dans le localStorage du navigateur. Pourquoi : pas de serveur à payer ni à surveiller. (technical.md)"
  echo "- 2026-10-02 · Les montants sont stockés en centimes, en nombres entiers. Pourquoi : les nombres à virgule faussent les additions. (US-003)"
} > aidd_docs/memory/technical.md

if command -v pulse-aidd >/dev/null 2>&1; then pulse-aidd memoire >/dev/null 2>&1 || true; fi
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: mémoire du projet"
