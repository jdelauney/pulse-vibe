### 7. Vérifier

1. `npm run check && npm run typecheck && npm test` passent.
2. Les trois secrets dans `.env` : `pulse-aidd secrets generer CRON_SECRET`, puis `REVALIDATION_SECRET` et `WEBHOOK_SECRET` ; relancez `npm run dev`.
3. Sans secret, chaque route refuse (401) :

```bash
curl -i http://localhost:3000/api/taches/purge
curl -i -X POST http://localhost:3000/api/revalidation -d '{"etiquette":"contenus"}'
curl -i -X POST http://localhost:3000/api/webhooks/entrant -d '{"id":"e1","type":"essai"}'
```

4. Avec le secret, la tâche passe : `bash scripts/tache.sh purge` (serveur) ou, en local, le même appel que la tâche de Vercel répond `{"fait":true}`.
5. Le webhook signé passe une fois, puis répond « deja-recu » : le test d'intégration le vérifie ; chez le service, son bouton « envoyer un événement de test » le confirme après la mise en ligne.
6. En ligne sur Vercel : onglet **Settings → Cron Jobs** du projet, la tâche apparaît ; **Run** la lance tout de suite.
