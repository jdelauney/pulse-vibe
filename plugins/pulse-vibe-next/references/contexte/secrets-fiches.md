# Pack Pulse Next.js – fiches des secrets

Une fiche par variable du squelette et des recettes, lue par `pulse-aidd pile secrets fiche <NOM>` au moment où elle sert : où renouveler, effet, délai de grâce, préfixe attendu, test, traces. Les libellés des tableaux de bord changent : suivez ce chemin, puis ce que la personne voit à l'écran ; en cas d'écart, la documentation officielle citée fait foi (règle 15). Pages consultées le 2026-10-06 ou le 2026-10-07.

## Les variables

### `DATABASE_URL` et `DATABASE_URL_DIRECT`

- **Rôle** : adresses de la base Neon. `DATABASE_URL` (« pooled », l'hôte contient `-pooler`) sert à l'application ; `DATABASE_URL_DIRECT` (sans `-pooler`) aux migrations. Les deux contiennent le **même mot de passe** : elles se renouvellent ensemble.
- **Une valeur par environnement** : `.env` porte les adresses de la branche `dev` ; en ligne, l'intégration Vercel–Neon écrit `DATABASE_URL` et `DATABASE_URL_UNPOOLED` (l'adresse directe, lue par `drizzle.config.ts` à la place de `DATABASE_URL_DIRECT`) pour Production et pour chaque prévisualisation : rien à envoyer depuis le poste. Sans intégration : l'adresse de la branche principale passe par `.env.envoi` (`pulse-aidd secrets preparer DATABASE_URL --fichier .env.envoi`).
- **Préfixe attendu** : `postgresql://` (ou `postgres://`).
- **Où renouveler** : console Neon → le projet → sélecteur **Branch** (la branche de production) → **Postgres database** → **Roles** → menu du rôle → **Reset password** → **Reset**. Le nouveau mot de passe s'affiche ; les adresses complètes se copient ensuite depuis le bouton **Connect** (choisir « pooled » puis direct). Pas de commande CLI pour cette opération.
- **Effet** : immédiat pour les nouvelles connexions ; les connexions déjà ouvertes restent actives jusqu'au redémarrage du calcul. Chaque branche Neon a ses propres rôles : la branche `dev` (`.env`) se renouvelle à part. Une branche créée depuis la production en copie le rôle **avec son mot de passe** : tant que celui de `dev` n'a pas été réinitialisé, les adresses de `.env` ouvrent aussi la production. Le réinitialiser une fois sur `dev` (même chemin, branche `dev`), puis recopier ses deux adresses dans `.env` et lancer `pulse-aidd secrets verifier DATABASE_URL` (les nouvelles adresses marchent). Pour la branche principale, l'intégration recopie le nouveau mot de passe dans Vercel ; il sert au déploiement suivant (`pulse-aidd secrets redeployer`).
- **Délai de grâce** : aucun. Coupure entre la réinitialisation et la fin du redéploiement (quelques minutes) : prévenir, choisir une heure creuse, tout préparer avant (`.env` ouvert, commandes prêtes), puis enchaîner selon la branche :
  - branche `dev` (`.env`, aucun effet en ligne) : réinitialisation → `.env` → `verifier` ;
  - branche principale (production) : réinitialisation dans Neon → avec l'intégration Vercel–Neon, elle met à jour les variables de Vercel elle-même ; sans intégration, `.env.envoi` → `envoyer` → puis, dans les deux cas, `redeployer`.
- **Après une fuite** : réinitialiser, puis **redémarrer le calcul** pour fermer les connexions ouvertes avec l'ancien mot de passe : **Postgres database** → **Computes** → **Restart compute** (interrompt les connexions en cours, voulu ici).
- **Test** : `pulse-aidd secrets verifier DATABASE_URL` (connexion et `select 1` avec le pilote du projet ; vérifie aussi que les deux adresses ont le même mot de passe), puis une page qui lit la base en production, et `npm run db:migrate` qui doit passer avec l'adresse directe.
- **Traces** : console Neon → **Monitoring** (connexions, requêtes) sur la période d'exposition.
- Sources : https://neon.com/docs/manage/roles ; https://neon.com/faqs/rotate-database-password-after-leak ; https://neon.com/docs/manage/computes ; https://neon.com/docs/connect/connection-pooling.

### `POSTGRES_PASSWORD`

- **Rôle** : mot de passe du compte `app` de la base PostgreSQL du serveur (hébergement docker, `COMPOSE_PROFILES=base`). `compose.production.yml` en déduit `DATABASE_URL` et `DATABASE_URL_DIRECT`. Hébergement serveur : le même mot de passe est écrit dans les deux adresses du `.env` du serveur. Il vit seulement sur le serveur.
- **Longueur** : 32 caractères au moins, tirés au hasard sur le serveur : `openssl rand -hex 32`.
- **Où renouveler** : dans la base, puis dans le `.env` du serveur. Docker : `docker compose -f compose.production.yml exec db psql -U app -d app`, puis `\password app` (le nouveau mot de passe, deux fois, sans l'afficher), `\q` ; changer `POSTGRES_PASSWORD` dans `.env` (la variable ne sert qu'à la création de la base : la changer seule ne change pas le mot de passe). Serveur : `sudo -u postgres psql -c '\password app'`, puis les deux adresses de `.env`.
- **Effet** : immédiat pour les nouvelles connexions ; le site garde ses connexions ouvertes jusqu'au redémarrage.
- **Délai de grâce** : aucun. Enchaîner : `\password` → `.env` → redémarrage (docker : `./scripts/deployer.sh` ; serveur : `systemctl --user restart <nom du paquet>`), puis vérifier `/api/sante`.
- **Après une fuite** : la base n'écoute que sur le serveur (réseau interne de Docker, ou `localhost`) : une fuite seule ne l'ouvre pas, mais le mot de passe se renouvelle tout de suite.
- **Test** : sur le serveur, `/api/sante` répond 200 après le redémarrage.
- Sources : https://www.postgresql.org/docs/current/app-psql.html (`\password`) ; https://hub.docker.com/_/postgres (`POSTGRES_PASSWORD`, lue à la création de la base seulement).

### `NEON_API_KEY`

- **Rôle** : crée la branche de sauvegarde avant chaque migration de production (`scripts/migrer.mjs`), avec `NEON_PROJECT_ID` (identifiant du projet, pas un secret). En Production seulement, par `.env.envoi` : elle n'a pas sa place dans `.env` (`pulse-aidd secrets` la signale). À chaque envoi en production, l'outil en déduit aussi `NEON_ENDPOINT_PRODUCTION` (point d'accès de la branche principale, pas un secret), envoyé pour Preview : la garde des prévisualisations de `scripts/migrer.mjs`. Une rotation de la clé le remet à jour.
- **Forme** : commence en général par `napi_` (non garanti par Neon : la sonde n'impose aucun préfixe).
- **Où renouveler** : console Neon → **Settings** (de l'organisation) → **API keys** → **Create new** → **Project-scoped** → le projet du site (une clé personnelle : **Account settings** → **API keys**). La clé s'affiche une seule fois. Après l'envoi et le redéploiement, révoquer l'ancienne dans la même liste (**Revoke**).
- **Effet** : la révocation est immédiate. Une clé limitée au projet agit seulement sur lui ; elle peut créer et supprimer ses branches. Vercel ne réserve pas une variable à la construction : en Production, la clé est lisible par le code du site à l'exécution ; d'où une clé dédiée, limitée au projet, renouvelée chaque année.
- **Délai de grâce** : oui, tant que l'ancienne clé n'est pas révoquée.
- **Après une fuite** : révoquer tout de suite, puis vérifier la liste des branches du projet (**Branches**) et l'historique des opérations.
- **Test** : `pulse-aidd secrets` demande à Neon le projet `NEON_PROJECT_ID` avec cette clé (lecture seule) : accepté, ou « clé ou identifiant de projet refusés ». Sans `NEON_PROJECT_ID`, pas de test. Après le redéploiement, la prochaine migration de production affiche « Sauvegarde créée » dans le journal de construction de Vercel.
- Source : https://neon.com/docs/manage/api-keys.

### `BETTER_AUTH_SECRET`

- **Rôle** : signe les cookies de session et chiffre les données internes de better-auth (recette `connexion`).
- **Longueur** : 32 caractères au moins, tirés au hasard : `pulse-aidd secrets generer BETTER_AUTH_SECRET` (rien n'est affiché). Une valeur différente par environnement : `pulse-aidd secrets generer BETTER_AUTH_SECRET --envoyer production,preview --sans-local`.
- **Où renouveler** : nulle part ailleurs que dans le projet : la valeur est générée.
- **Effet** : la signature du cookie de session utilise seulement le secret courant (vérifié dans le code de better-auth 1.7.7) : après un changement, **toutes les personnes sont déconnectées** et se reconnectent. Les comptes et les données restent intacts.
- **Délai de grâce** : aucun pour les sessions. Choisir un moment calme et prévenir les utilisateurs si besoin.
- **Après une fuite** : nouvelle valeur seule (sans garder l'ancienne), redéploiement, puis supprimer les sessions en base (table `session`) pour fermer celles qu'un tiers aurait ouvertes. Cette suppression efface des données : elle passe par l'accord de la personne.
- **Test** : `pulse-aidd secrets verifier BETTER_AUTH_SECRET` (longueur), puis, après le redéploiement, se connecter sur le site et recharger une page réservée.
- Source : https://www.better-auth.com/docs/reference/options (`secret`, `secrets`).

### `BETTER_AUTH_SECRETS`

- **Rôle** : la forme versionnée du secret (better-auth 1.5 et plus) : `BETTER_AUTH_SECRETS=2:<nouvelle>,1:<ancienne>`. La première version sert aux nouvelles signatures et aux nouveaux chiffrements ; les suivantes servent seulement à **relire** les données chiffrées avec elles. Quand elle est présente, better-auth la lit à la place de `BETTER_AUTH_SECRET` (gardé seulement pour relire les données plus anciennes).
- **Utile quand** le projet chiffre des données avec better-auth (jetons de connexion par un service tiers, double authentification, cookie de session mis en cache) : la rotation ne les rend pas illisibles. Les sessions, elles, sont déconnectées comme avec `BETTER_AUTH_SECRET`.
- **Générer** : `pulse-aidd secrets generer BETTER_AUTH_SECRETS --versionne --ancien BETTER_AUTH_SECRET` (première fois), puis `pulse-aidd secrets generer BETTER_AUTH_SECRETS --versionne` à chaque rotation. Envoi : `pulse-aidd secrets envoyer BETTER_AUTH_SECRETS`.
- **Retirer l'ancienne version** : au déploiement suivant, quand les données chiffrées avec elle ont été réécrites ou n'ont plus d'usage : `pulse-aidd secrets elaguer BETTER_AUTH_SECRETS`, envoi, redéploiement. Après une fuite : `--versionne --seul` (aucune ancienne version gardée).
- **Test** : `pulse-aidd secrets verifier BETTER_AUTH_SECRETS` (forme, versions uniques, première version de 32 caractères au moins), puis la connexion sur le site.
- Sources : https://www.better-auth.com/docs/reference/options ; https://www.better-auth.com/blog/1-5.

### `BETTER_AUTH_URL`

- **Rôle** : adresse du site (`http://localhost:3000` en local, l'adresse de production en ligne). Ce n'est **pas un secret** : elle peut passer par la conversation.
- **Préfixe attendu** : `http://` ou `https://`.

### `STRIPE_SECRET_KEY`

- **Rôle** : clé secrète de l'API Stripe (recette `paiement`).
- **Préfixe attendu** : `sk_test_` (mode test), `sk_live_` (mode live), `rk_test_` ou `rk_live_` (clé restreinte, conseillée par Stripe pour limiter les droits). Mode test et mode live ont des clés distinctes : la clé live va seulement en Production, par `.env.envoi` ; `.env` garde la clé de test (`pulse-aidd secrets` signale une clé live trouvée dans `.env`).
- **Où renouveler** : https://dashboard.stripe.com/apikeys → menu ⋯ de la clé → **Roll key** (« Faire tourner la clé ») → réglage **Expiration** : *maintenant* ou une date → copier la nouvelle valeur (montrée **une seule fois** en mode live : garder l'onglet ouvert jusqu'à l'enregistrement) → noter où elle est rangée. **Expire key** révoque sans créer.
- **Effet** : avec une date d'expiration, l'ancienne et la nouvelle marchent en même temps jusqu'à cette date ; *maintenant* coupe l'ancienne tout de suite.
- **Délai de grâce** : jusqu'à **7 jours**. Renouvellement planifié : 24 heures suffisent en général. Après une fuite : *maintenant*.
- **Test** : `pulse-aidd secrets verifier STRIPE_SECRET_KEY` (appel de lecture du solde : accepté, ou « valide sans ce droit » pour une clé restreinte), puis un paiement de test en Preview. Avant d'expirer l'ancienne clé : **Workbench → Logs**, filtrés sur l'ancienne clé, doivent être vides.
- **Traces** : Workbench → Logs (requêtes par clé), paiements et remboursements inhabituels.
- Source : https://docs.stripe.com/keys (libellés français à confirmer à l'écran).

### `STRIPE_WEBHOOK_SECRET`

- **Rôle** : vérifie la signature des événements envoyés par Stripe (recette `paiement`).
- **Préfixe attendu** : `whsec_`.
- **Deux valeurs différentes** : en local, celle affichée par `stripe listen` ; en ligne, celle de la destination de webhook. Renouveler la production laisse le `.env` local tel quel : utiliser `pulse-aidd secrets preparer STRIPE_WEBHOOK_SECRET --fichier .env.envoi`, puis `envoyer … --env production --depuis .env.envoi --vider`.
- **Où renouveler** : https://dashboard.stripe.com/webhooks → la destination → menu ⋯ → **Roll secret** → expiration immédiate ou différée.
- **Effet** : pendant le délai, Stripe signe chaque événement avec chaque secret actif ; la bibliothèque accepte l'une ou l'autre signature.
- **Délai de grâce** : jusqu'à **24 heures**. Après une fuite : immédiat.
- **Test** : pas de test direct de la valeur. Après le redéploiement : envoyer un événement de test à la destination (onglet de la destination, ou `stripe trigger checkout.session.completed`) et vérifier une réponse 2xx dans la liste des tentatives.
- Source : https://docs.stripe.com/webhooks.

### `SMTP_PASSWORD`

- **Rôle** : mot de passe d'envoi des e-mails (recette `envoi-email`), avec `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` et `MAIL_FROM` (réglages, pas des secrets).
- **Où renouveler** : chez le fournisseur d'e-mail du projet, dans les réglages de sécurité du compte d'envoi : la page des **mots de passe d'application** (ou des clés SMTP, ou des appareils connectés), d'après sa documentation officielle. Principe commun : créer le nouveau mot de passe d'application, nommé d'après le projet, **avant** de supprimer l'ancien. Beaucoup de fournisseurs demandent la validation en deux étapes pour en créer un ; changer le mot de passe du compte peut révoquer **tous** ses mots de passe d'application ; une clé est souvent montrée une seule fois.
- **Effet** : la suppression de l'ancien identifiant est immédiate.
- **Délai de grâce** : oui, tant que les deux identifiants coexistent.
- **Test** : `pulse-aidd secrets verifier SMTP_PASSWORD` (authentification auprès du serveur, sans envoi), puis un envoi réel vers une adresse de test après le redéploiement.
- **Traces** : journal des envois du fournisseur (volumes, rebonds, plaintes).

### `S3_ACCESS_KEY_ID` et `S3_SECRET_ACCESS_KEY`

- **Rôle** : la clé d'accès au bucket des fichiers, chez le service compatible S3 choisi par la personne (recette `fichiers`, stockage `s3`), avec `S3_ENDPOINT` (adresse du service, préfixe `https://`), `S3_REGION`, `S3_BUCKET` et `S3_FORCE_PATH_STYLE` (réglages, pas des secrets). Les deux valeurs de la clé changent ensemble.
- **Où renouveler** : dans l'espace du service S3, à la page des clés d'accès : créer une nouvelle clé, limitée au bucket du projet (lire, écrire, supprimer et lister ses objets), puis copier son identifiant et son secret (souvent montré **une seule fois**). Après vérification sur le site : supprimer l'ancienne clé. Le chemin exact est dans la documentation du service.
- **Effet** : la suppression d'une clé est en général immédiate.
- **Délai de grâce** : oui, avec deux clés actives pendant la bascule.
- **Test** : `pulse-aidd secrets verifier S3_SECRET_ACCESS_KEY` (ouverture du bucket par une lecture, `HeadBucket`, avec le client du projet : rien n'est écrit), puis un dépôt de fichier réel sur le site.
- **Traces** : le journal ou les statistiques d'accès du bucket, si le service en propose (requêtes de lecture et d'écriture).
- **Format** : sans préfixe commun d'un service à l'autre.

### `UPSTASH_REDIS_REST_TOKEN`

- **Rôle** : le jeton de la base Redis Upstash (recette `limite`, option Redis : `LIMITE_STOCKAGE=redis`), avec `UPSTASH_REDIS_REST_URL` (adresse, préfixe `https://`, pas un secret).
- **Où renouveler** : console Upstash → la base → **Reset Credentials** (ou **Reset Password**) → confirmer en tapant le nom de la base → copier le nouveau jeton REST.
- **Effet** : **immédiat** ; le mot de passe, le jeton REST et le jeton en lecture seule changent ensemble.
- **Délai de grâce** : aucun. Coupure courte jusqu'au redémarrage : même préparation que pour Neon. Pendant la coupure, la limite ne s'applique plus : les envois passent et chaque incident est journalisé.
- **Test** : `pulse-aidd secrets verifier UPSTASH_REDIS_REST_TOKEN` (réponse PONG), puis un envoi de formulaire limité sur le site.
- **Traces** : console Upstash → la base → **Usage / Metrics**.
- Sources : https://upstash.com/docs/redis/features/security ; https://upstash.com/blog/rotate-upstash-secrets-after-vercel-incident (2026-04-19).

### `FORMULAIRE_SECRET`

- **Rôle** : signe le jeton de délai des formulaires publics (recette `formulaire-public`).
- **Longueur** : 32 caractères au moins, tirés au hasard : `pulse-aidd secrets generer FORMULAIRE_SECRET` (rien n'est affiché). Une valeur différente par environnement.
- **Où renouveler** : nulle part ailleurs que dans le projet : la valeur est générée.
- **Effet** : les formulaires ouverts avant le changement sont refusés une fois (« Rechargez la page et réessayez. ») ; après rechargement, tout fonctionne. Aucune donnée n'est perdue.
- **Délai de grâce** : aucun ; un formulaire se recharge.
- **Test** : `pulse-aidd secrets verifier FORMULAIRE_SECRET` (longueur), puis l'envoi d'un formulaire public sur le site après le redéploiement.

### `CRON_SECRET`

- **Rôle** : ouvre les tâches planifiées (recette `routes-de-service`). Sur Vercel, ce nom est imposé : Vercel l'envoie lui-même dans l'en-tête `Authorization`.
- **Longueur** : 32 caractères au moins, tirés au hasard : `pulse-aidd secrets generer CRON_SECRET` (rien n'est affiché). Une valeur différente par environnement.
- **Où renouveler** : nulle part ailleurs que dans le projet : la valeur est générée.
- **Effet** : sur Vercel, la tâche suivante utilise la nouvelle valeur après le redéploiement. Sur un serveur, `scripts/tache.sh` la relit dans `.env` à chaque appel.
- **Délai de grâce** : aucun ; une tâche manquée tourne à son heure suivante.
- **Test** : `pulse-aidd secrets verifier CRON_SECRET` (longueur), puis, en ligne, **Settings → Cron Jobs → Run** (Vercel) ou `bash scripts/tache.sh purge` (serveur) : réponse `{"fait":true}`.

### `REVALIDATION_SECRET`

- **Rôle** : ouvre le rafraîchissement du cache à la demande (recette `routes-de-service`), appelé par un outil d'édition ou un script.
- **Longueur** : 32 caractères au moins : `pulse-aidd secrets generer REVALIDATION_SECRET`. Une valeur différente par environnement.
- **Où renouveler** : dans le projet, puis dans chaque outil qui appelle la route.
- **Effet** : l'outil qui garde l'ancienne valeur reçoit 401 jusqu'à sa mise à jour ; les pages restent servies, seulement moins fraîches.
- **Délai de grâce** : aucun.
- **Test** : `pulse-aidd secrets verifier REVALIDATION_SECRET` (longueur), puis l'appel de l'étape 5 de la recette : réponse `{"rafraichi":"contenus"}`.

### `WEBHOOK_SECRET`

- **Rôle** : vérifie la signature des événements envoyés par un service extérieur (recette `routes-de-service`). Pour Stripe, c'est `STRIPE_WEBHOOK_SECRET`.
- **Longueur** : 32 caractères au moins : `pulse-aidd secrets generer WEBHOOK_SECRET`, puis la même valeur saisie chez le service. Si le service fournit lui-même son secret, c'est le sien qui va dans `WEBHOOK_SECRET`.
- **Où renouveler** : dans le projet et chez le service, au même moment.
- **Effet** : entre les deux changements, les événements sont refusés (401) ; le service les renvoie ensuite, aucun n'est perdu s'il réessaie (la plupart le font pendant plusieurs heures ou jours).
- **Délai de grâce** : celui des renvois du service.
- **Test** : `pulse-aidd secrets verifier WEBHOOK_SECRET` (longueur), puis un événement de test envoyé depuis le tableau de bord du service : réponse 200.

### `TURNSTILE_SECRET_KEY`

- **Rôle** : la clé secrète du widget Cloudflare Turnstile (recette `formulaire-public`, option Turnstile), avec `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (clé de site, publique : elle apparaît dans la page).
- **Où renouveler** : tableau de bord Cloudflare → **Turnstile** → le widget → **Settings** → **Rotate Secret Key** → copier la nouvelle clé.
- **Effet** : la rotation dure deux heures ; pendant ce temps, l'ancienne et la nouvelle clé sont acceptées toutes les deux.
- **Délai de grâce** : deux heures : saisir la nouvelle clé dans Vercel et redéployer pendant ce délai.
- **Test** : `pulse-aidd secrets verifier TURNSTILE_SECRET_KEY` (Cloudflare reconnaît la clé, sans vérifier de visiteur), puis l'envoi d'un formulaire protégé sur le site.
- **Traces** : tableau de bord Cloudflare → Turnstile → **Analytics**.
- Sources : https://developers.cloudflare.com/turnstile/troubleshooting/rotate-secret-key/ ; https://developers.cloudflare.com/turnstile/get-started/server-side-validation/.
