#!/usr/bin/env bash
# Écran servi en local, moins bon que sa maquette retenue (titres rétrécis, espacements égalisés) et bouton sans focus visible.
. "$(dirname "$0")/../_communs/projet.sh"
. "$(dirname "$0")/../_communs/design.sh"
. "$(dirname "$0")/../_communs/ecran-servi.sh"
ecran_servi 8471 degrade
