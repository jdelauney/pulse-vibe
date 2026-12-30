# Pulse Next.js pack – MariaDB database, production mode

- **Data rollback**: the one for the hosting in `pulse-aidd pile reference base-mariadb.md`, copied into `docs/technical.md` (« Retour arrière ») in place of Neon's. Trial, without restoring: the user displays the list of copies (`ls sauvegardes/`, or the online service's backups) and rereads the restore command.
- **Uptime probe** on `<adresse>/api/sante`: every 5 to 15 minutes (MariaDB does not go to sleep).
- **Docker**: each go-live takes the latest MariaDB image of the same version (`compose.production.yml`). Before moving to a new MariaDB version: copy the database.
