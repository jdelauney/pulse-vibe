# Pulse Next.js pack – MariaDB database, for automatic checks

Integration tests need a MariaDB: the CI job declares a service, with the development credentials of `docker-compose.yml` (not secrets: the service lives only during the check), and passes its address to `npm test` and to the end-to-end tests:

```yaml
    services:
      mariadb:
        image: mariadb:12.3 # la version de docker-compose.yml
        env:
          MARIADB_ROOT_PASSWORD: mariadb
          MARIADB_DATABASE: app
          MARIADB_USER: app
          MARIADB_PASSWORD: app
        ports:
          - 3306:3306
        options: >-
          --health-cmd "healthcheck.sh --connect --innodb_initialized"
          --health-interval 2s --health-timeout 5s --health-retries 30
    env:
      TEST_DATABASE_URL: mysql://root:mariadb@127.0.0.1:3306
      DATABASE_URL: mysql://app:app@127.0.0.1:3306/app
```

End to end: `npm run db:migrate` before `npm run test:e2e`. The job runs on Ubuntu (`runs-on: ubuntu-latest`), where GitHub Actions services are available.
