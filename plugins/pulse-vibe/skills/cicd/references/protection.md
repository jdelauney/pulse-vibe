# After the first green CI (`/pulse:cicd`)

## 7. Protect the main branch (optional)

Offer (AskUserQuestion): « Accepter une version parallèle seulement si ses contrôles sont verts (Recommandé si vous publiez par versions parallèles) » / « Plus tard ». Explain: « La branche principale est celle qui part en ligne : avec cette protection, une version parallèle y est rassemblée seulement si ses contrôles automatiques sont verts. »

- The user sets it on the repository's website, guided step by step from the provider's official documentation (branch protection rules).
- Check in the provider's documentation whether its plan allows this protection for a free **private** repository; if unavailable, say so simply. The red cross stays visible on each merge request.
- If plans have « **Envoi** : branche principale »: remind the user that with the protection, direct pushes to the main branch may be refused, and offer to switch to PR mode (`/pulse:refine US-XXX "changer l'envoi"`).

## 8. Dependency updates (optional)

Offer (AskUserQuestion): « Recevoir chaque semaine une proposition pour les nouvelles versions des dépendances (Recommandé) » / « Plus tard ». Explain: « Un robot du dépôt propose les nouvelles versions, failles corrigées comprises ; la CI vérifie chacune avant que vous l'acceptiez. »

- GitHub: Dependabot (file `.github/dependabot.yml`); GitLab or another provider: Renovate. Write the configuration from the tool's official documentation: the ecosystem of the chosen stack, and that of the CI actions; weekly frequency.
- Show the file, explain each block in one line, then commit and send it as in § 5.
- The user reviews and merges each request received themselves, on the repository's website, once the CI is green.
