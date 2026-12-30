# Pulse Next.js pack – MariaDB database, for tests

- **Test database: MariaDB**, the one of `docker-compose.yml` (`npm run db:up`, Docker Desktop open), in place of PGlite. `tests/helpers/preparer-mariadb.ts` checks at the start that it responds (otherwise a message says what to do) and removes the test databases of a previous run; `creerBaseDeTest()` returns one `tests_<n>` database per test process, migrations applied, emptied at each call. The development database `app` stays intact.
- `TEST_DATABASE_URL` points to another test server (the CI's MariaDB service: `mysql://root:mariadb@127.0.0.1:3306`).
- Without a database (Docker image build, go-live on a server, build on Vercel): `TESTS_SANS_BASE=1` skips the test files that use `base-de-test`; they run on the computer and in CI.
