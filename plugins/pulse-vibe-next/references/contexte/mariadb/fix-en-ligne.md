# Pack Pulse Next.js – base MariaDB, corriger un problème du site en ligne

- **Un 503 de `/api/sante`** oriente vers la base : docker, `docker compose -f compose.production.yml ps` (conteneur `db`) puis `docker compose -f compose.production.yml logs db` ; serveur, `systemctl status mariadb` ; Vercel, la page d'état et le tableau de bord du service de la base.
- **Causes fréquentes** : `Access denied` (mot de passe de `DATABASE_URL` changé, ou un caractère spécial du mot de passe à écrire en `%XX` dans l'adresse) ; `Too many connections` (la limite de l'offre du service : chaque fonction de Vercel ouvre ses connexions) ; connexion chiffrée refusée (`ssl` absent de l'adresse, ou demandé alors que le service ne chiffre pas) ; disque plein sur le serveur (copies de `sauvegardes/`).
- **Sur l'ordinateur** : un test qui s'arrête sur « La base MariaDB des tests ne répond pas » demande Docker Desktop ouvert, puis `npm run db:up`.
