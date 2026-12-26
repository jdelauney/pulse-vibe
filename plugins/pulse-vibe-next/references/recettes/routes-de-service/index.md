# Recette : routes-de-service

> Quand l'utiliser : une tâche à heure fixe, des événements envoyés par un service (webhook), ou le cache rafraîchi depuis un autre outil.

## Prérequis

- Squelette du pack avec `src/lib/securite/` (`secretEgal`, `porteurValide`, `lireCorpsBorne`) et `tests/securite.test.ts` (pulse-next 0.62.0 ou plus : sinon, notes de migration de 0.60.0 et 0.62.0).
- Aucun paquet de plus : la signature passe par `node:crypto`.
- Pour le paiement par Stripe, la recette `paiement` a déjà son webhook, avec la bibliothèque de Stripe : cette recette sert aux autres services.
- Vérifiée automatiquement par la CI du pack (chaîne `routes-de-service` de `verifier-recettes.js`, sur Vercel et sur un serveur) : contrôles, types, tests unitaires, des routes et d'intégration (PGlite, et MariaDB pour sa variante), construction. La minuterie du serveur et la tâche de Vercel se constatent après la mise en ligne.

## Variables d'environnement

| Nom | Rôle |
|---|---|
| `CRON_SECRET` | Tâches planifiées (nom imposé par Vercel, qui l'envoie lui-même) |
| `REVALIDATION_SECRET` | Rafraîchissement du cache à la demande |
| `WEBHOOK_SECRET` | Signature des événements du service extérieur |

Générer chaque secret (`pulse-aidd secrets generer <NOM>`, 32 caractères au moins), avec une valeur par environnement. Les trois sont facultatifs : une route dont le secret manque répond 503. L'étape 1 les ajoute à `env.ts` et à `.env.example`.

## Fichiers créés ou modifiés

| Fichier | Rôle |
|---|---|
| `src/config/env.ts` (modifié) | Les trois secrets, facultatifs |
| `.env.example` (modifié) | Leurs noms, sans valeur |
| `src/lib/securite/reponses-de-service.ts` | `secretManquant()` (503 et journal), `refuse()` (401) |
| `src/lib/securite/signature-webhook.ts` | `signatureAttendue()`, `signatureValide()` (HMAC-SHA256, 5 minutes) |
| `src/core/evenements/evenement.entity.ts` | Type `EvenementRecu`, `CONSERVATION_JOURS` |
| `src/core/evenements/evenement-repository.port.ts` | Interface `EvenementRepository` |
| `src/core/evenements/use-cases/recevoir-evenement.use-case.ts` | `RecevoirEvenement` : traité une seule fois |
| `src/core/evenements/use-cases/purger-evenements.use-case.ts` | `PurgerEvenements` : efface au-delà de 30 jours |
| `src/db/evenements/evenement.table.ts` | Table Drizzle `evenements_recus` (variante MariaDB) |
| `drizzle/<numéro>_<nom>.sql` | Migration générée par `npm run db:generate` |
| `src/db/evenements/evenement.repository.ts` | `DrizzleEvenementRepository` |
| `src/features/webhooks/traiter-evenement.ts` | Le traitement de chaque type d'événement |
| `app/api/webhooks/entrant/route.ts` | Webhook entrant signé |
| `app/api/revalidation/route.ts` | Rafraîchissement d'une étiquette de cache |
| `app/api/taches/purge/route.ts` | Tâche planifiée de purge |
| `tests/securite.test.ts` (modifié) | Webhook et revalidation dans `ROUTES_SANS_ORIGINE` |
| `vercel.json` (modifié, Vercel) | La tâche planifiée |
| `scripts/tache.sh` (serveur, docker) | Appel d'une tâche par la minuterie du serveur |
| `src/lib/securite/__tests__/signature-webhook.test.ts` | Tests unitaires de la signature |
| `src/core/evenements/__tests__/evenements.use-case.test.ts` | Tests unitaires des use-cases |
| `app/api/webhooks/entrant/__tests__/route.test.ts` | Tests de la route du webhook |
| `app/api/taches/purge/__tests__/route.test.ts` | Tests de la route de la tâche |
| `src/db/evenements/__tests__/evenement.repository.test.ts` | Tests d'intégration (PGlite, ou MariaDB) |

## Étapes

- Étape 1 – Les secrets : `pulse-aidd pile recette routes-de-service etape 1`
- Étape 2 – La signature d'un webhook : `pulse-aidd pile recette routes-de-service etape 2`
- Étape 3 – Les événements reçus : métier et stockage : `pulse-aidd pile recette routes-de-service etape 3`
- Étape 4 – Le webhook entrant : `pulse-aidd pile recette routes-de-service etape 4`
- Étape 5 – Le rafraîchissement du cache à la demande : `pulse-aidd pile recette routes-de-service etape 5`
- Étape 6 – La tâche planifiée : `pulse-aidd pile recette routes-de-service etape 6`
- Étape 7 – Vérifier : `pulse-aidd pile recette routes-de-service etape 7`

## Scénarios Gherkin à ajouter à la spec

```gherkin
# language: fr
Fonctionnalité: Routes appelées par des services

  Règle: Seul le service qui connaît le secret est écouté

    @US-XXX-1 @unitaire
    Exemple: Un événement signé par le service est accepté
      Étant donné un événement signé avec le secret du webhook
      Quand il arrive sur le site
      Alors il est traité

    @US-XXX-2 @unitaire
    Exemple: Un événement modifié en chemin est refusé
      Étant donné un événement signé dont le contenu a changé d'un caractère
      Quand il arrive sur le site
      Alors il est refusé et rien n'est traité

    @US-XXX-3 @unitaire
    Exemple: Un événement rejoué plus tard est refusé
      Étant donné un événement signé il y a 6 minutes
      Quand il arrive sur le site
      Alors il est refusé

  Règle: Un événement renvoyé n'est traité qu'une fois

    @US-XXX-4 @integration
    Exemple: Le service renvoie le même événement
      Étant donné un événement déjà traité
      Quand le service l'envoie à nouveau
      Alors le site répond « déjà reçu » sans le traiter une seconde fois

  Règle: La tâche planifiée ne s'ouvre qu'avec son secret

    @US-XXX-5 @unitaire
    Exemple: L'appel de la tâche planifiée lance la purge
      Quand la tâche est appelée avec le secret des tâches
      Alors les événements de plus de 30 jours sont effacés

    @US-XXX-6 @unitaire
    Exemple: Un lien vers la tâche ne lance rien
      Quand l'adresse de la tâche est ouverte sans le secret
      Alors la réponse est 401 et rien n'est effacé
```

## Tâches de plan prêtes

- [ ] **Tn – Le webhook entrant** · US-XXX
  - Objectif : les événements du service sont vérifiés, puis traités une seule fois
  - Dépend de : —
  - Fichiers : à créer : `src/lib/securite/reponses-de-service.ts`, `src/lib/securite/signature-webhook.ts`, `src/core/evenements/` (entité, port, use-cases), `src/db/evenements/evenement.table.ts`, `src/db/evenements/evenement.repository.ts`, `src/features/webhooks/traiter-evenement.ts`, `app/api/webhooks/entrant/route.ts` · `drizzle/<numéro>_<nom>.sql` (migration générée) · à modifier : `src/config/env.ts`, `.env.example`, `tests/securite.test.ts`
  - Vérification : US-XXX critères 1 à 4 – `npm test`
  - Tests : signature, use-cases et route du webhook (unitaires), « Le service renvoie le même événement » (intégration, `src/db/evenements/__tests__/evenement.repository.test.ts`)
  - Action manuelle : la personne saisit `WEBHOOK_SECRET` chez le service, puis envoie un événement de test depuis son tableau de bord
- [ ] **Tn+1 – La tâche planifiée et le rafraîchissement** · US-XXX
  - Objectif : la purge tourne chaque nuit ; le cache se rafraîchit depuis un autre outil
  - Dépend de : Tn
  - Fichiers : à créer : `app/api/taches/purge/route.ts`, `app/api/revalidation/route.ts`, `scripts/tache.sh` (serveur, docker) · à modifier : `vercel.json` (Vercel), `tests/securite.test.ts`
  - Vérification : US-XXX critères 5 et 6 – `curl -i <site>/api/taches/purge` répond 401
  - Tests : route de la tâche (unitaire, `app/api/taches/purge/__tests__/route.test.ts`)
  - Action manuelle : sur un serveur, la minuterie (étape 6) ; sur Vercel, vérifier la tâche dans **Settings → Cron Jobs**

## Tests
Le code des tests : `pulse-aidd pile recette routes-de-service tests`

## Points de sécurité

- **Un secret par route**, comparé en temps constant (`secretEgal`, `porteurValide`). Secret absent : la route reste fermée (503 ; « Bearer undefined » ne passe pas).
- **Signature sur le corps brut**, lu sans dépasser 64 Ko, **avant** toute lecture en JSON ; horodatage à 5 minutes près contre le rejeu ; identifiant gardé contre le double traitement.
- **Réponses sans détail** : 401, 413, 400 ou 503 sans texte ; le journal dit quel secret manque, jamais une valeur ni le corps reçu.
- **GET de la tâche planifiée** : Vercel n'appelle qu'en GET. La route ne fait rien sans le secret ; un robot ou un lien reçoivent 401.
- **Rafraîchissement limité** à une liste d'étiquettes : un secret volé ne vide pas tout le cache.
- **Pas d'origine à vérifier** : un service n'envoie pas d'en-tête `Origin`. Les deux routes POST sont inscrites dans `ROUTES_SANS_ORIGINE` avec leur raison.
- **Sur un serveur**, `scripts/tache.sh` passe le secret à `curl` par son entrée : il n'apparaît pas dans la liste des programmes.
- La sonde `/api/sante` du squelette reste ouverte : elle ne dit que « ok » ou 503, sans détail sur la base ni sur la version.

## Pièges connus

- **Secret collé avec un espace ou un retour à la ligne** : chaque appel répond 401. Générer avec `pulse-aidd secrets generer`, ne pas retaper.
- **Tâche planifiée sur l'offre gratuite de Vercel** : une fois par jour au plus ; une expression plus fréquente fait échouer la mise en ligne. Elle se déclenche dans l'heure prévue, pas à la minute.
- **Tâches en prévisualisation** : Vercel ne les lance qu'en production.
- **Signature calculée sur le JSON relu** (`JSON.stringify(JSON.parse(corps))`) : l'ordre ou les espaces changent, la signature ne correspond plus. Toujours sur le corps tel que reçu.
- **Horloge du serveur décalée** : au-delà de 5 minutes, tout est refusé. Un serveur se synchronise par NTP (`timedatectl`).
- **Traitement qui n'est pas idempotent** : deux envois simultanés du même événement peuvent passer `dejaRecu` ensemble ; le second échoue à l'enregistrement, mais son traitement a déjà eu lieu. Écrire chaque traitement pour qu'un second passage ne change rien (« marquer payée » plutôt qu'« ajouter un paiement »).
- **Type d'événement inattendu** : il est seulement noté au journal et compté comme reçu ; ajouter son traitement dans `TRAITEMENTS`.

## Sources

- Vercel, documentation « Cron Jobs » (« Managing Cron Jobs », « Usage and Pricing », `vercel.json` → `crons`) : en-tête `Authorization: Bearer <CRON_SECRET>`, une tâche par jour sur l'offre gratuite, production seulement.
- Next.js 16.4, documentation embarquée : `01-app/03-api-reference/04-functions/revalidateTag.mdx` (profil `"max"`) ; `02-guides/migrating-to-cache-components.mdx` (`updateTag` réservé aux actions).
- Essai du 2026-12-09 (chaîne construite, `next start`, base PGlite) : tâche sans secret, avec « Bearer undefined » ou avec un autre secret : 401 ; avec `CRON_SECRET` : 200. Webhook non signé, signé il y a 10 minutes : 401 ; signé : « traite », puis « deja-recu » au renvoi ; 70 Ko : 413. Rafraîchissement sans secret : 401, étiquette inconnue : 400, `contenus` : 200. Sans aucun secret réglé : 503 pour les trois. `scripts/tache.sh purge` (`.env` avec `APP_PORT` et `CRON_SECRET`) : `{"fait":true}` ; tâche `../x` refusée (code 2).
- systemd : `systemd.timer` (`OnCalendar`, `Persistent`) ; curl : option `--config -` (lecture des options sur l'entrée).

## Points à vérifier

- La tâche de Vercel et la minuterie systemd : à constater après la première mise en ligne (journal de la tâche, réponse `{"fait":true}`).
