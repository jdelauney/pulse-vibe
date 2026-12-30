### 14. Go live

`s3` storage: enter the `S3_…` variables at the host (Vercel: Production and Preview; server: its `.env`), add the online site address to the bucket's CORS rule, then go live. Docker: the image builds without `.env`; pass it the service address and the bucket name (not secrets), for the CSP:

<!-- ajout: Dockerfile après: ARG SITE_URL hebergement: docker stockage: s3 -->
```dockerfile
# Recette fichiers : adresse du service S3 et bucket, lus par next.config.ts pour la CSP (pas des secrets).
ARG S3_ENDPOINT
ARG S3_BUCKET
```

<!-- ajout: compose.production.yml après: SITE_URL: ${SITE_URL:-} hebergement: docker stockage: s3 -->
```yaml
        S3_ENDPOINT: ${S3_ENDPOINT:-}
        S3_BUCKET: ${S3_BUCKET:-}
```

`dossier` storage: write `FICHIERS_DOSSIER` and `FICHIERS_SECRET` in the server's `.env`. Server hosting: a folder outside the site versions (`FICHIERS_DOSSIER=<dossier du site>/fichiers`, full path: a relative path is read from `versions/<date>`, replaced at each go-live). Docker: `FICHIERS_DOSSIER=/app/fichiers`, a volume the image prepares for the site's user:

<!-- ajout: Dockerfile après: RUN mkdir -p .next/cache && chown node:node .next/cache hebergement: docker stockage: dossier -->
```dockerfile
RUN mkdir -p fichiers && chown node:node fichiers
```

<!-- ajout: compose.production.yml après: env_file: .env hebergement: docker stockage: dossier -->
```yaml
    # Fichiers envoyés par les visiteurs (recette fichiers) : gardés d'une mise en ligne à l'autre.
    volumes:
      - fichiers:/app/fichiers
```

<!-- ajout: compose.production.yml hebergement: docker stockage: dossier -->
```yaml
  fichiers:
```

The database copy (`sauvegardes/`) does not contain the folder's files. Turn on server backups at the host, or copy the folder from time to time (docker: `docker run --rm -v <projet>_fichiers:/f -v "$PWD":/s alpine tar czf /s/fichiers.tgz -C /f .`).
