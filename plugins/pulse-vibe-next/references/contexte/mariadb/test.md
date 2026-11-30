# Pack Pulse Next.js – base MariaDB, pour les tests

- **Base de test : MariaDB**, celle de `docker-compose.yml` (`npm run db:up`, Docker Desktop ouvert), à la place de PGlite. `tests/helpers/preparer-mariadb.ts` vérifie au départ qu'elle répond (sinon un message dit quoi faire) et retire les bases de test d'un lancement précédent ; `creerBaseDeTest()` rend une base `tests_<n>` par processus de test, migrations appliquées, vidée à chaque appel. La base `app` du développement reste intacte.
- `TEST_DATABASE_URL` désigne un autre serveur de test (le service MariaDB de la CI : `mysql://root:mariadb@127.0.0.1:3306`).
- Sans base (construction de l'image Docker, mise en ligne sur un serveur, construction chez Vercel) : `TESTS_SANS_BASE=1` saute les fichiers de tests qui utilisent `base-de-test` ; ils passent sur le poste et dans la CI.
