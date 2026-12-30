### 7. Verify

1. `npm run check && npm run typecheck && npm test` pass.
2. Generate the three secrets in `.env`: `pulse-aidd secrets generer CRON_SECRET`, then likewise `REVALIDATION_SECRET` and `WEBHOOK_SECRET`; restart `npm run dev`.
3. Called without secret or signature, each route refuses (401):

```bash
curl -i http://localhost:3000/api/taches/purge
curl -i -X POST http://localhost:3000/api/revalidation -d '{"etiquette":"contenus"}'
curl -i -X POST http://localhost:3000/api/webhooks/entrant -d '{"id":"e1","type":"essai"}'
```

4. Called with its secret, the task answers `{"fait":true}`: on a server, `bash scripts/tache.sh purge`; locally, a GET on `/api/taches/purge` with the header `Authorization: Bearer <CRON_SECRET>`.
5. A signed webhook passes once, then answers « deja-recu »: the route test checks it; after go-live, the service's "send a test event" button confirms it.
6. Online on Vercel: **Settings → Cron Jobs** tab of the project, the task appears; **Run** starts it at once.
