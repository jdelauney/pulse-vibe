### 12. The CSP allows the S3 service

`dossier` storage: nothing to do, the upload targets the site itself (`'self'`). `s3` storage:

The browser sends the file directly to the S3 service (`fetch` with `PUT`), and the CSP blocks any call to an address absent from `connect-src`. In the `sources` object of `next.config.ts`, replace the line `"connect-src": ["'self'"],` with:

<!-- remplacer-ligne: next.config.ts début: "connect-src": stockage: s3 -->
```ts
  // Envoi direct des fichiers vers le service S3 (recette fichiers) : l'adresse signée vise
  // « <bucket>.<hôte> » ou, avec S3_FORCE_PATH_STYLE=true, « <hôte>/<bucket> ».
  "connect-src": [
    "'self'",
    ...(process.env.S3_ENDPOINT && process.env.S3_BUCKET
      ? [
          new URL(process.env.S3_ENDPOINT).origin,
          `https://${process.env.S3_BUCKET}.${new URL(process.env.S3_ENDPOINT).host}`,
        ]
      : []),
  ],
```

The address signed by the adapter has the form `https://<bucket>.<hôte de S3_ENDPOINT>/<clé>`, or `https://<hôte>/<bucket>/<clé>` with `S3_FORCE_PATH_STYLE=true`: the CSP allows these two hosts only. The CSP is fixed at build time: `S3_ENDPOINT` and `S3_BUCKET` must be known **before**. Locally, Next.js reads `.env` before `next.config.ts`; Vercel: enter them for Production and Preview; server: write them in its `.env`; docker: step 14. Downloads go through `/api/fichiers/<id>` (a site link), outside `connect-src`.
