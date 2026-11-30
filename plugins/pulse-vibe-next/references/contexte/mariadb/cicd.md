# Pack Pulse Next.js – base MariaDB, pour les contrôles automatiques

Les tests d'intégration ont besoin d'une MariaDB : le travail de la CI déclare un service, avec les identifiants de développement de `docker-compose.yml` (pas des secrets : le service vit le temps du contrôle), et passe son adresse à `npm test` et aux tests de bout en bout :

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

Bout en bout : `npm run db:migrate` avant `npm run test:e2e`. Le travail tourne sous Ubuntu (`runs-on: ubuntu-latest`) : les services de GitHub Actions y sont disponibles.
