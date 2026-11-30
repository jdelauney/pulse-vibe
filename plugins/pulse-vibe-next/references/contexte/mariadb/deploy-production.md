# Pack Pulse Next.js – base MariaDB, mode production

- **Retour arrière des données** : celui de l'hébergement dans `pulse-aidd pile reference base-mariadb.md`, recopié dans `docs/technical.md` (« Retour arrière ») à la place de celui de Neon. Essai : la personne affiche seulement la liste des copies (`ls sauvegardes/`, ou les sauvegardes du service en ligne) et relit la commande de restauration, sans restaurer.
- **Sonde de disponibilité** sur `<adresse>/api/sante` : toutes les 5 à 15 minutes (MariaDB ne se met pas en veille).
- **Docker** : chaque mise en ligne reprend la dernière image MariaDB de la même version (`compose.production.yml`) ; une nouvelle version de MariaDB se monte avec une copie de la base faite juste avant.
