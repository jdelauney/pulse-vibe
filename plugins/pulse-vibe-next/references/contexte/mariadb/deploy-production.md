# Pack Pulse Next.js – base MariaDB, mode production

- **Retour arrière des données** : celui de l'hébergement dans `pulse-aidd pile reference base-mariadb.md`, recopié dans `docs/technical.md` (« Retour arrière ») à la place de celui de Neon. Essai, sans restaurer : la personne affiche la liste des copies (`ls sauvegardes/`, ou les sauvegardes du service en ligne) et relit la commande de restauration.
- **Sonde de disponibilité** sur `<adresse>/api/sante` : toutes les 5 à 15 minutes (MariaDB ne se met pas en veille).
- **Docker** : chaque mise en ligne reprend la dernière image MariaDB de la même version (`compose.production.yml`). Avant de passer à une nouvelle version de MariaDB : copier la base.
