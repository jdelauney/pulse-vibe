# Recette : partage-par-lien

> Quand l'utiliser : la personne connectée montre un contenu privé à qui n'a pas de compte, par un lien secret qu'elle peut fermer.

## Prérequis

- La recette `connexion` est faite : `actionConnectee` (`src/lib/safe-action.ts`), `utilisateurConnecte()`, la table `user`, le groupe `app/(connecte)/`, `proxy.ts` et l'aide de test `e2e/aides/connexion.ts`.
- La recette `liste` est faite : la table `factures`, `LIBELLES_STATUT`, `formaterDate`, `formaterMontant`, la page « Mes factures » et le composant `native-select`. Pour partager un autre contenu, remplacez `factures` par la table du projet : seules l'étape 3 (jointure) et l'étape 5 (affichage) changent.
- Squelette du pack avec `src/config/site.ts` (`adresseDuSite()`) et, dans `next.config.ts`, les listes `cheminsPrives` et `cheminsNonIndexes` (pulse-next 0.60.0 ou plus : sinon, note de migration de cette version).
- Aucun paquet de plus : le jeton et son empreinte passent par Web Crypto, présent dans Node.
- Vérifiée automatiquement par la CI du pack (chaîne `connexion,liste,partage-par-lien` de `verifier-recettes.js`) : contrôles, types, tests unitaires et d'intégration (PGlite, et MariaDB pour sa variante), construction. Le parcours de bout en bout `e2e/partage.spec.ts` est essayé à la main (dates dans « Sources »).

## Variables d'environnement

Aucune nouvelle variable. Le lien est construit sur `SITE_URL` (recette `seo`, ou squelette) : sans elle en production, le lien prend le domaine fourni par Vercel.

## Fichiers créés ou modifiés

| Fichier | Rôle |
|---|---|
| `src/core/partages/jeton-de-partage.ts` | `nouveauJeton()` (128 bits), `formeDeJeton()`, `empreinteDuJeton()` (SHA-256) |
| `src/core/partages/partage.entity.ts` | Durées, `expirationPour()`, types `PartageVue` et `FacturePartagee` |
| `src/core/partages/partage-repository.port.ts` | Interface `PartageRepository` |
| `src/core/partages/use-cases/creer-partage.use-case.ts` | Use-case `CreerPartage` |
| `src/db/partages/partage.table.ts` | Table Drizzle `partages` (variante MariaDB) |
| `drizzle/<numéro>_<nom>.sql` | Migration générée par `npm run db:generate` |
| `src/db/partages/partage.repository.ts` | `DrizzlePartageRepository` : `factureDe`, `creer`, `listerOuverts`, `revoquer`, `lireFacturePartagee` |
| `src/features/partages/constants/partages.ts` | Libellés des durées, messages, `CHEMIN_PARTAGE` |
| `src/features/partages/schemas/partage.schema.ts` | Schémas Zod des actions, `identifiantSchema` |
| `src/features/partages/queries/lire-facture-partagee.query.ts` | Lecture publique par jeton (`server-only`) |
| `src/features/partages/queries/partages-de-facture.query.ts` | Facture de la personne et ses liens ouverts |
| `src/features/partages/actions/creer-partage.action.ts` | Action « créer un lien » |
| `src/features/partages/actions/revoquer-partage.action.ts` | Action « fermer un lien » |
| `src/features/partages/components/sections/facture-partagee.tsx` | Affichage public et message « lien plus valable » |
| `src/features/partages/components/sections/liens-ouverts.tsx` | Liste des liens ouverts |
| `src/features/partages/components/containers/facture-partagee.container.tsx` | Lit le jeton et la facture partagée |
| `src/features/partages/components/containers/creation-partage.container.tsx` | Durée, création, lien à copier (client) |
| `src/features/partages/components/containers/revoquer-partage.container.tsx` | Bouton « Fermer ce lien » (client) |
| `src/features/partages/components/containers/gestion-partage.container.tsx` | Page de gestion : session, facture, liens |
| `app/partage/[jeton]/page.tsx` | Page publique du lien (`noindex`, `no-referrer`) |
| `app/(connecte)/factures/[id]/partage/page.tsx` | Page de gestion des liens d'une facture |
| `next.config.ts` (modifié) | `/partage/:path*` dans `cheminsNonIndexes` et `cheminsPrives` |
| `src/features/factures/components/sections/tableau-factures.tsx` (modifié) | Lien « Partager » sous le nom du client |
| `src/core/partages/__tests__/jeton-de-partage.test.ts` | Tests unitaires du jeton |
| `src/core/partages/__tests__/creer-partage.use-case.test.ts` | Tests unitaires du use-case (doublure en mémoire) |
| `src/db/partages/__tests__/partage.repository.test.ts` | Tests d'intégration (PGlite, ou MariaDB) |
| `e2e/partage.spec.ts` | Parcours de bout en bout Playwright |

## Étapes

Exemple fil rouge : partager une **facture** de la recette `liste`. Le domaine `partages` a ses trois dossiers miroirs : `src/core/partages/`, `src/db/partages/`, `src/features/partages/`.

- Étape 1 – Le métier : jeton, durée, création d'un partage : `pulse-aidd pile recette partage-par-lien etape 1`
- Étape 2 – La table et sa migration : `pulse-aidd pile recette partage-par-lien etape 2`
- Étape 3 – Le repository : `pulse-aidd pile recette partage-par-lien etape 3`
- Étape 4 – Les constantes, les schémas, les lectures et les actions : `pulse-aidd pile recette partage-par-lien etape 4`
- Étape 5 – La page publique du lien : `pulse-aidd pile recette partage-par-lien etape 5`
- Étape 6 – La gestion des liens par la propriétaire : `pulse-aidd pile recette partage-par-lien etape 6`
- Étape 7 – Vérifier : `pulse-aidd pile recette partage-par-lien etape 7`

## Scénarios Gherkin à ajouter à la spec

```gherkin
# language: fr
Fonctionnalité: Partager une facture par un lien

  Règle: Le lien montre la facture à qui le reçoit, sans compte

    @US-XXX-1 @bout-en-bout
    Exemple: Un lien ouvert montre la facture
      Étant donné que Camille a créé un lien pour sa facture « Atelier Dupont »
      Quand une personne sans compte ouvre ce lien
      Alors elle voit le client, le montant, le statut et la date de la facture
      Et la page n'est pas proposée aux moteurs de recherche

  Règle: Seule la propriétaire partage et ferme ses liens

    @US-XXX-2 @integration
    Exemple: Léo ne partage pas la facture de Camille
      Étant donné une facture de Camille
      Quand Léo demande un lien pour cette facture
      Alors aucun lien n'est créé

  Règle: Un lien fermé, expiré ou inventé ne montre rien

    @US-XXX-3 @bout-en-bout
    Exemple: Un lien fermé ne montre plus la facture
      Étant donné un lien ouvert pour une facture de Camille
      Quand Camille ferme ce lien
      Alors la personne qui l'ouvre lit « Ce lien n'est plus valable. »

    @US-XXX-4 @unitaire
    Exemple: Un lien de 7 jours expire au bout de 7 jours
      Étant donné un lien créé le 1er décembre, valable 7 jours
      Alors il n'est plus valable après le 8 décembre
```

## Tâches de plan prêtes

- [ ] **Tn – Le lien de partage : métier et stockage** · US-XXX
  - Objectif : un lien secret se crée pour une facture de la personne, se ferme, et expire à sa date
  - Dépend de : recettes `connexion` et `liste`
  - Fichiers : à créer : `src/core/partages/jeton-de-partage.ts`, `src/core/partages/partage.entity.ts`, `src/core/partages/partage-repository.port.ts`, `src/core/partages/use-cases/creer-partage.use-case.ts`, `src/db/partages/partage.table.ts`, `src/db/partages/partage.repository.ts` · `drizzle/<numéro>_<nom>.sql` (migration générée)
  - Vérification : US-XXX critères 2 à 4 – `npm test`
  - Tests : « Léo ne partage pas la facture de Camille » (intégration, `src/db/partages/__tests__/partage.repository.test.ts`) ; « Un lien de 7 jours expire au bout de 7 jours » (unitaire, `src/core/partages/__tests__/creer-partage.use-case.test.ts`)
- [ ] **Tn+1 – Les pages du partage** · US-XXX
  - Objectif : la propriétaire crée et ferme ses liens ; la personne qui reçoit le lien voit la facture
  - Dépend de : Tn
  - Fichiers : à créer : `src/features/partages/` (constantes, schémas, lectures, actions, sections, containers), `app/partage/[jeton]/page.tsx`, `app/(connecte)/factures/[id]/partage/page.tsx`, `e2e/partage.spec.ts` · à modifier : `next.config.ts`, `src/features/factures/components/sections/tableau-factures.tsx`
  - Vérification : US-XXX critères 1 et 3 – la page du lien répond avec `X-Robots-Tag: noindex` et `Cache-Control: private, no-store`
  - Tests : « Un lien ouvert montre la facture » et « Un lien fermé ne montre plus la facture » (bout en bout, `e2e/partage.spec.ts`)

## Tests
Le code des tests : `pulse-aidd pile recette partage-par-lien tests`

## Points de sécurité

- **Jeton** : 128 bits tirés par `crypto.getRandomValues`, jamais un identifiant de la base ni un `slug` lisible. Deviner un lien demanderait des milliards de milliards d'essais : aucune limite d'essais n'est nécessaire.
- **Empreinte** : la base garde le SHA-256 du jeton. Une fuite de la base, une sauvegarde ou un journal ne donnent aucun lien valable. Un jeton long et aléatoire n'a pas besoin d'un hachage lent (bcrypt, argon2), réservé aux mots de passe.
- **Fermeture immédiate** : chaque ouverture relit la base (aucun `"use cache"`), et `Cache-Control: private, no-store` empêche un cache partagé de garder une copie.
- **Même réponse** pour un lien inconnu, fermé ou expiré : la page ne dit jamais si un jeton a existé.
- **Hors des moteurs** : `noindex` dans la page et `X-Robots-Tag` sur tout le préfixe ; hors du sitemap ; pas de `Disallow` dans `robots.txt`.
- **Fuite par l'adresse** : `referrer: "no-referrer"` sur la page du lien ; le jeton ne se journalise pas (ni dans l'action ni dans le journal des requêtes).
- **Propriété** : `utilisateurId` vient de la session, jamais de la saisie ; la jointure de la lecture publique exige aussi que la facture appartienne à la personne qui a créé le lien.

## Pièges connus

- **Lien perdu** : la base ne peut pas le redonner. Fermez-le et créez-en un autre.
- **`Disallow: /partage/` dans `robots.txt`** : le préfixe devient public, et Google peut quand même indexer l'adresse vue ailleurs, sans pouvoir lire son `noindex`.
- **Lien collé dans une messagerie** : certaines ouvrent l'adresse pour en faire un aperçu. Le lien reste valable ; l'aperçu ne montre que le titre « Facture partagée ».
- **`notFound()` pour un lien fermé** : sous `<Suspense>`, la page répond 200 de toute façon (la réponse est déjà partie). D'où un message dans la page, la même pour tous les cas.
- **Identifiant de facture non valable dans l'adresse** (`/factures/abc/partage`) : `partagesDeFacture` l'écarte avant la base ; sans ce contrôle, PostgreSQL répond par une erreur de type `uuid`.
- **Autre contenu que des factures** : renommer `factures` dans la jointure de `lireFacturePartagee` et dans `factureDe`, et garder la condition de propriété dans la jointure.

## Sources

- Web Crypto : `crypto.getRandomValues`, `crypto.subtle.digest("SHA-256")`, globaux de Node (≥ 19) et des navigateurs.
- Next.js 16.4, documentation embarquée : `01-app/03-api-reference/04-functions/generate-metadata.md` (`robots`, `referrer`) ; `05-config/01-next-config-js/headers.md` (`X-Robots-Tag`) ; `03-file-conventions/loading.md` (statut déjà envoyé sous `<Suspense>`).
- Google Search Central, « Bloquer l'indexation avec noindex » : une page bloquée par `robots.txt` ne peut pas voir son `noindex`.

## Points à vérifier

- Le parcours `e2e/partage.spec.ts` : essayé à la main le 2026-12-09 (projet de la chaîne, base PGlite, ordinateur et téléphone), pas encore lancé par la CI.
