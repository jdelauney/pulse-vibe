### 17. Essayer Turnstile

Cloudflare fournit des clés de test (https://developers.cloudflare.com/turnstile/troubleshooting/testing/). Écrire dans `.env` la clé de site et la clé secrète de test « toujours accepté », puis ouvrir `/contact` : le widget s'affiche, le bouton s'active, l'envoi réussit. Avec la clé secrète de test « toujours refusé », l'envoi affiche « La vérification anti-robot a échoué. Réessayez dans un instant. ». Remettre ensuite les vraies clés.

En ligne, sur Vercel : saisir `NEXT_PUBLIC_TURNSTILE_SITE_KEY` et `TURNSTILE_SECRET_KEY`, avec les vraies clés en Production et les clés de test en Preview (une prévisualisation tourne sous une autre adresse que `SITE_URL` : de vraies clés y refuseraient chaque envoi). Sur un serveur : saisir les deux vraies clés dans son `.env`. Hébergement docker : ajouter aussi `NEXT_PUBLIC_TURNSTILE_SITE_KEY` à côté de `SITE_URL`, dans `Dockerfile` (`ARG` et `ENV`, étape de construction) et dans `build.args` de `compose.production.yml`. Puis redéployer : la clé de site est lue à la construction.

