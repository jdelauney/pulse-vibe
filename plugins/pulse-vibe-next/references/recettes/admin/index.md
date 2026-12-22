# Recette : admin

> Quand l'utiliser : des pages réservées à qui administre le site (FAQ, articles, demandes reçues).

## Prérequis

- Recettes `connexion`, `envoi-email` et `email` appliquées : une personne ne se connecte qu'avec une adresse vérifiée. Sans vérification, n'importe qui pourrait créer un compte avec l'adresse de l'administrateur et en prendre la place.
- Vérifiée automatiquement par la CI du pack (chaîne `connexion,envoi-email,email,admin` de `verifier-recettes.js`) : contrôles, types, tests unitaires, construction. Le parcours de bout en bout `e2e/admin.spec.ts` (avec Mailpit) se lance à la main.
- Pour les données que l'administration gère : `pulse-aidd pile entite <description.json>` avec `"acces": "admin"` (`pulse-aidd pile reference entite.md`).

## Variables d'environnement

| Nom | Rôle |
|---|---|
| `ADMIN_EMAILS` | Les adresses des personnes qui administrent le site, séparées par des virgules (`camille@exemple.fr,leo@exemple.fr`). Vide ou absente : personne n'administre le site. Une adresse compte seulement une fois vérifiée. |

Ajoutez le nom à `.env.example`, **sans valeur** :

<!-- ajout: .env.example -->
```
# Adresses des personnes qui administrent le site, séparées par des virgules (adresse vérifiée exigée).
ADMIN_EMAILS=
```

Mettez votre adresse dans `.env.local` (développement) et dans les réglages de l'hébergeur (production). Pour les tests de bout en bout, ajoutez en local seulement l'adresse de test `admin@pulse-e2e.test` (domaine réservé aux essais : personne ne peut y recevoir d'e-mail en dehors de Mailpit).

## Fichiers créés ou modifiés

| Fichier | Rôle |
|---|---|
| `src/config/env.ts` (modifié), `.env.example` (modifié) | `ADMIN_EMAILS` |
| `src/core/compte/administration.rules.ts` | `estAdministrateur()` : adresse vérifiée et présente dans la liste |
| `src/lib/safe-action.ts` (modifié) | `actionAdmin`, le client d'action réservé à l'administration |
| `src/features/compte/queries/admin-connecte.query.ts` | `adminConnecte()`, côté pages : sans session, `/connexion` ; sans droit, la page « introuvable » |
| `app/(admin)/layout.tsx`, `app/(admin)/admin/page.tsx`, `src/features/compte/components/containers/administration.container.tsx` | Le groupe des pages d'administration (hors de Google) et sa page d'accueil `/admin` |
| `proxy.ts`, `next.config.ts` (modifiés) | `/admin` : renvoi rapide vers la connexion, aucune mise en cache |
| `src/core/compte/__tests__/administration.rules.test.ts`, `src/lib/__tests__/action-admin.test.ts` | Tests unitaires |
| `e2e/aides/admin.ts`, `e2e/admin.spec.ts` | Parcours de bout en bout (Mailpit) |

## Étapes

- Étape 1 – La variable : `pulse-aidd pile recette admin etape 1`
- Étape 2 – La règle : `pulse-aidd pile recette admin etape 2`
- Étape 3 – Le client d'action « admin » : `pulse-aidd pile recette admin etape 3`
- Étape 4 – La personne qui administre, côté pages : `pulse-aidd pile recette admin etape 4`
- Étape 5 – Les pages d'administration : `pulse-aidd pile recette admin etape 5`
- Étape 6 – Le renvoi rapide et le cache : `pulse-aidd pile recette admin etape 6`
- Étape 7 – Essayer : `pulse-aidd pile recette admin etape 7`
- Étape 8 – Mettre en ligne : `pulse-aidd pile recette admin etape 8`
## Scénarios Gherkin à ajouter à la spec

```gherkin
# language: fr
Fonctionnalité: Administration du site

  Règle: Seules les adresses vérifiées de la liste administrent le site

    @US-XXX-1 @unitaire
    Exemple: Une adresse de la liste, vérifiée, administre le site
      Étant donné la liste « camille@exemple.fr »
      Quand Camille est connectée avec cette adresse, vérifiée
      Alors elle administre le site

    @US-XXX-2 @unitaire
    Exemple: Une adresse de la liste, pas encore vérifiée, n'administre pas le site
      Étant donné la liste « camille@exemple.fr »
      Quand un compte avec cette adresse n'a pas confirmé son e-mail
      Alors il n'administre pas le site

  Règle: Les pages et les actions d'administration restent fermées aux autres

    @US-XXX-3 @unitaire
    Exemple: Léo ne lance pas une action d'administration
      Étant donné que Léo est connecté, sans être dans la liste
      Quand il envoie une action d'administration
      Alors il lit « Action réservée à l'administration du site. »

    @US-XXX-4 @bout-en-bout
    Exemple: Léo n'ouvre pas la page d'administration
      Étant donné que Léo est connecté, sans être dans la liste
      Quand il ouvre /admin
      Alors la page « introuvable » s'affiche
```

## Tâches de plan prêtes

- [ ] **Tn – L'administration du site** · US-XXX
  - Objectif : les adresses vérifiées de `ADMIN_EMAILS` ouvrent `/admin` et lancent les actions d'administration ; les autres non
  - Dépend de : recettes `connexion`, `envoi-email` et `email`
  - Fichiers : à créer : `src/core/compte/administration.rules.ts`, `src/features/compte/queries/admin-connecte.query.ts`, `src/features/compte/components/containers/administration.container.tsx`, `app/(admin)/layout.tsx`, `app/(admin)/admin/page.tsx`, `src/core/compte/__tests__/administration.rules.test.ts`, `src/lib/__tests__/action-admin.test.ts`, `e2e/aides/admin.ts`, `e2e/admin.spec.ts` · à modifier : `src/config/env.ts`, `.env.example`, `src/lib/safe-action.ts`, `proxy.ts`, `next.config.ts`
  - Vérification : US-XXX critères 1 à 4 – `npm test` ; `/admin` ouverte avec un compte de la liste, puis avec un autre
  - Tests : critères 1 et 2 (unitaire, `administration.rules.test.ts`) ; critère 3 (unitaire, `action-admin.test.ts`) ; critère 4 (bout en bout, `e2e/admin.spec.ts`)

## Tests
Le code des tests : `pulse-aidd pile recette admin tests`
## Points de sécurité

- **Adresse vérifiée exigée** : `estAdministrateur` refuse une adresse non confirmée, en plus de la recette `email` qui refuse déjà la connexion sans confirmation. Sans cela, il suffirait de créer un compte avec l'adresse de l'administrateur.
- **Vérification côté serveur, à chaque appel** : `actionAdmin` relit la session pour chaque action, `adminConnecte()` pour chaque page. Masquer un lien ne protège rien.
- **Administration discrète** : une personne sans droit reçoit la page « introuvable », pas « accès refusé » ; les pages sont `noindex` et hors cache (`cheminsPrives`).
- **Liste hors du code** : `ADMIN_EMAILS` vit dans `.env.local` et chez l'hébergeur ; retirer une adresse retire le droit au prochain chargement, sans migration.
- **Adresse de test** : `admin@pulse-e2e.test` (domaine `.test`, réservé aux essais) reste dans `.env.local` ; personne ne peut confirmer une adresse de ce domaine en ligne.

## Pièges connus

- **Adresse ajoutée, droit absent** : le serveur lit `ADMIN_EMAILS` au démarrage. Relancez `npm run dev` ; en ligne, redéployez.
- **Majuscules et espaces** : `Camille@Exemple.fr , leo@exemple.fr` fonctionne : la comparaison les ignore.
- **`notFound()` sous `<Suspense>`** : la page répond 200 (la réponse est déjà partie) avec le contenu « introuvable ». Les tests vérifient donc le texte, pas le statut.
- **Plusieurs rôles** (rédaction, modération) : cette recette n'en a qu'un. Au-delà, un rôle en base (extension `admin` de better-auth) devient préférable.

## Sources

- better-auth, documentation « Email & Password » : `requireEmailVerification`, champ `emailVerified` de la session.
- Next.js 16.4, documentation embarquée : `04-functions/not-found.md`, `03-file-conventions/route-groups.md`.
- RFC 2606 : le domaine `.test` est réservé aux essais.

## Points à vérifier

- Le parcours `e2e/admin.spec.ts` : se lance à la main (Mailpit), pas encore par la CI.
