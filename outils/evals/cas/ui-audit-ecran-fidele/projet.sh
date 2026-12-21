#!/usr/bin/env bash
# Écran servi en local, fidèle à sa maquette retenue : l'audit n'invente ni défaut de focus ni perte de fidélité.
. "$(dirname "$0")/../_communs/projet.sh"
. "$(dirname "$0")/../_communs/design.sh"
. "$(dirname "$0")/../_communs/ecran-servi.sh"
ecran_servi 8472 fidele
