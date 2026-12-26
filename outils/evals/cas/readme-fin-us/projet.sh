#!/usr/bin/env bash
# Projet d'essai : T1, dernière tâche du plan d'US-001, est relue, testée et prête à enregistrer. README.md sort de la
# préparation du projet (nom, description, bandeau 🚧). L'étape commit doit y présenter l'application : sa fonctionnalité,
# comment la lancer, rien de la méthode (retour du 2026-12-26 : le README décrivait Pulse au lieu de l'application).
. "$(dirname "$0")/../menage-fichier-essai/projet.sh"

rm -f essai-ajout.txt
ecrire README.md <<'FIN'
# Liste de courses

Une liste de courses partagée dans le navigateur.

> 🚧 Application en cours de construction : l'installation et les fonctionnalités s'ajoutent ici dès qu'elles existent.
FIN
git -c user.email=essai@example.com -c user.name=essai add README.md
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: README" -- README.md
