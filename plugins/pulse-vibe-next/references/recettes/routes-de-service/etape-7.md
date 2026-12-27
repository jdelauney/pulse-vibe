### 7. Vérifier

1. `npm run check && npm run typecheck && npm test` passent.
2. Générer les trois secrets dans `.env` : `pulse-aidd secrets generer CRON_SECRET`, puis de même `REVALIDATION_SECRET` et `WEBHOOK_SECRET` ; relancer `npm run dev`.
3. Appelée sans secret ni signature, chaque route refuse (401) :

```bash
curl -i http://localhost:3000/api/taches/purge
curl -i -X POST http://localhost:3000/api/revalidation -d '{"etiquette":"contenus"}'
curl -i -X POST http://localhost:3000/api/webhooks/entrant -d '{"id":"e1","type":"essai"}'
```

4. Appelée avec son secret, la tâche répond `{"fait":true}` : sur un serveur, `bash scripts/tache.sh purge` ; en local, un GET sur `/api/taches/purge` avec l'en-tête `Authorization: Bearer <CRON_SECRET>`.
5. Un webhook signé passe une fois, puis répond « deja-recu » : le test de la route le vérifie ; après la mise en ligne, le bouton « envoyer un événement de test » du service le confirme.
6. En ligne sur Vercel : onglet **Settings → Cron Jobs** du projet, la tâche apparaît ; **Run** la lance tout de suite.
