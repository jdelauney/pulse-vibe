# Pack Pulse Next.js – pour la sécurité

## En-têtes de sécurité (`/pulse:security entetes`, point S12)

- **Où** : `next.config.ts`, fonction `headers()`, appliquée à toutes les adresses (`/:path*`). Le squelette envoie déjà huit en-têtes (CSP, HSTS, COOP, CORP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`), jamais `X-Powered-By`. Listes par adresse : `sourcesCrossOrigin` (fichier chargé par un autre site), `cheminsPrives` (`private, no-store` : chaque page connectée), `cheminsNonIndexes` (`noindex`). Pas de COEP : il bloquerait l'anti-robot et les contenus intégrés. `next.config.ts` sans objet `sources` (projet plus ancien) : appliquer sa note de `pulse-aidd pile reference migrations.md`.
- **Ajouter un service à la CSP** : compléter l'objet `sources` de `next.config.ts`, dans la directive concernée (`connect-src` pour un appel depuis le navigateur, `img-src` pour une image, `script-src` pour un script, `frame-src` pour un contenu intégré : ajouter la clé `frame-src` si elle manque). Écrire l'adresse exacte donnée par la documentation du service. Garder un seul `headers()` : si deux règles posent le même en-tête sur la même adresse, la dernière remplace la première.
- **Pourquoi `'unsafe-inline'` dans `script-src`** : Next.js insère des scripts dans chaque page. L'autre méthode, un nonce, recalcule chaque page à chaque visite : plus de prérendu (`cacheComponents`) ni de cache. Les empreintes (`experimental.sri`) laissent bloqués les scripts insérés (essayé avec Next.js 16.4.0). La CSP protège quand même : scripts limités au site et aux sources listées, ni plugin, ni formulaire envoyé ailleurs, ni cadre. L'affichage sans injection repose sur React et `<JsonLd>` (S6).
- **HSTS** : `max-age=63072000` ; `includeSubDomains` se décide à la mise en ligne. Vercel envoie aussi cet en-tête ; la valeur du projet vaut chez tout hébergeur. L'option `preload` inscrit le domaine dans les navigateurs, pour tous ses sous-domaines, et se retire difficilement : l'ajouter seulement si la personne le décide, après lui avoir expliqué cette conséquence.
- **`proxy.ts`** (ajouté par la recette `connexion`) fait seulement un renvoi rapide vers la connexion. L'autorisation se décide côté serveur : `actionConnectee` pour les actions, `utilisateurConnecte()` pour les pages.
- **Sources ajoutées par les recettes** : `fichiers` (stockage `s3`) ajoute à `connect-src` l'hôte du service S3 et celui du bucket ; `mesure-reelle` (option A) ajoute `https://va.vercel-scripts.com` à `script-src`, en développement seulement ; `formulaire-public` (option Turnstile) ajoute `https://challenges.cloudflare.com` à `script-src` et à `frame-src`. Les autres recettes passent par le serveur et gardent la CSP telle quelle.
- **Prévisualisations Vercel** : Vercel y ajoute sa barre d'outils, chargée depuis `https://vercel.live`. La CSP la bloque (violations dans la console) : les accepter sur une prévisualisation, ou couper la barre dans les réglages Vercel ; la CSP reste telle quelle.

Audit : grille en 17 points du pack, avec preuves et choix assumés (`pulse-aidd pile reference grille-securite.md`).

## Outils du squelette (`src/lib/securite/`)

Corps d'une requête : `lireCorpsBorne(requete, max)` (413 au-delà) ; adresse de retour : `cheminDeRetour` ; secret ou jeton : `secretEgal`, `porteurValide`, jamais `===` ; IP : `ipDuClient` ; adresse saisie : `adresseWeb` ; type d'un fichier : `typeReel`. Une route qui écrit sans contrôler l'origine (webhook signé, jeton) s'inscrit avec sa raison dans `ROUTES_SANS_ORIGINE` de `tests/securite.test.ts`, un appel payant dans `APPELS_COUTEUX` ; `npm test` vérifie ces règles ; la fin du tour, leurs 🔴.

## Vérifier

1. `npm run build`, puis `npm run start`.
2. `pulse-aidd sonder http://localhost:3000 --entetes` : les huit en-têtes apparaissent, sans `x-powered-by`.
3. `npm run test:e2e` : `e2e/securite.spec.ts` vérifie les en-têtes servis et l'absence de violation de la CSP.
4. Après la mise en ligne : `pulse-aidd sonder <adresse du site> --entetes` montre une seule ligne `strict-transport-security`, puis https://securityheaders.com.

Pour situer un fichier (actions, lectures, adapters, proxy) : `pulse-aidd pile reference architecture.md`. Règles de la pile : `pulse-aidd pile reference fiche.md` (§ 3 et 4).
