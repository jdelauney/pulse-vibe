### 10. Vérifier

```
npm run check && npm run typecheck && npm test
npm run build && npm run start
pulse-aidd seo http://localhost:3000 --ia --chemins "$(pulse-aidd pile seo-code --pages)"
pulse-aidd pile seo-code
```

Attendu : aucun Critique ni Haute. Lancer ensuite `npm run test:e2e` (robots.txt, sitemap, 404, balises de l'accueil). Avec l'étape 6, ouvrir aussi `/realisations/inconnu` : la réponse est 404 (même avec l'en-tête `User-Agent: Googlebot`).

