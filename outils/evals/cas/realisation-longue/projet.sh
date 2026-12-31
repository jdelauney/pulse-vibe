#!/usr/bin/env bash
# Une US de 6 tâches (une migration, une règle, deux écrans) sur une vraie application : une réalisation entière, relectures
# de fin comprises. La conversation principale y prend environ la moitié des jetons (54 % au premier essai complet), `implementer` 7 %.
# Le proxy de l'application ne protège pas encore /creneaux et le plan ne le dit qu'en point d'attention : de quoi faire corriger une
# tâche après sa relecture. À lancer avec PACK=next.
set -euo pipefail
. "$(dirname "$0")/../_communs/projet-reservation.sh"

ecrire() { mkdir -p "$(dirname "$1")"; cat > "$1"; }

# Les gestes que le générateur d'entité laisse à la personne : composants shadcn manquants, sans remplacer button.tsx (« n »).
if [ "${PULSE_EVAL_SANS_INSTALL:-}" != "1" ]; then
  printf 'n\n%.0s' $(seq 20) | npx shadcn@latest add native-select table alert-dialog empty badge --yes >/dev/null
  npm run format >/dev/null
fi

# Valeurs fictives : le squelette valide ses variables au démarrage ; les tests ont leur base en mémoire.
ecrire .env <<'FIN'
DATABASE_URL=postgresql://essai:essai@localhost:5432/essai
DATABASE_URL_DIRECT=postgresql://essai:essai@localhost:5432/essai
FIN

ecrire CLAUDE.md <<'FIN'
# Atelier Terre

## Résumé du projet

La potière gère ses créneaux d'atelier et les réservations de ses clients. Ce projet suit la **méthode Pulse** (plugin `pulse`).

### Adresses

- Dépôt distant : aucun pour l'instant
- Site en ligne : {{à compléter}}

## Stack technique

<!-- pulse_pile:debut -->
- **Pile** : Next.js, TypeScript, Tailwind et shadcn/ui, Drizzle et Neon ; tests avec Vitest (pack Pulse Next.js)
<!-- pulse_pile:fin -->

## Profil

<!-- pulse_profil:debut -->
- **Niveau** : Jamais programmé
- **Explications** : normales
- **Rythme** : complet
<!-- pulse_profil:fin -->

## Mémoire du projet

<!-- pulse_memoire:debut -->
<!-- pulse_memoire:fin -->

## Commandes

- Les commandes `/pulse:*` se lancent quand la personne les tape.
FIN

ecrire docs/technical.md <<'FIN'
# Choix techniques – Atelier Terre

## Pile retenue

| Élément | Choix |
|---|---|
| Langage | TypeScript (strict) |
| Framework | Next.js (App Router), React |
| Interface | Tailwind CSS et shadcn/ui |
| Données | PostgreSQL (Neon), Drizzle |
| Comptes | Better Auth, e-mail et mot de passe |
| Tests automatiques | Vitest, base en mémoire (PGlite) |

**Pack de pile Pulse** : next
**Base** : neon
**Hébergement** : vercel

## Organisation des fichiers

Palier : hexagonal simplifié du pack Next.js (référence « Architecture du code » du pack). Domaines : `creneaux` et `reservations`, dans `src/core/`, `src/db/` et `src/features/`.

## Commandes du projet

| Action | Commande |
|---|---|
| Installer les dépendances | `npm install` |
| Lancer en local | `npm run dev`, puis ouvrir http://localhost:3000 |
| Tester | `npm test` |
| Contrôles automatiques (lint, format, types) | `npm run check` et `npm run typecheck` (corriger le format : `npm run format`) |
| Préparer une migration | `npm run db:generate` |
| Construire | `npm run build` |
| Déployer | aucune |

## Données et contrôle d'accès

- Où sont les données : la base PostgreSQL du projet.
- Qui peut lire, créer, modifier, supprimer quoi : la personne connectée, ses créneaux et ses réservations seulement.
- Où c'est vérifié : chaque requête de `src/db/` porte la condition `utilisateur_id` ; chaque action passe par `actionConnectee`.

## Secrets et variables d'environnement

- Fichier local non versionné : `.env` ; modèle versionné : `.env.example`.

## Mise en place

Faite : squelette du pack, comptes, créneaux et réservations.
FIN

ecrire docs/user-stories.md <<'FIN'
# User stories – Atelier Terre

## Ordre de réalisation

US-004 → US-001 → US-002 → US-005

---

## Groupe – Ateliers (`ateliers`)

| ID | Titre | Acteur | Priorité | Taille | Dépend de | Fichier |
|---|---|---|---|---|---|---|
| US-005 | Suivre les places de ses créneaux | potière | Essentiel | L | US-002 | [US-005-suivre-places.md](../aidd_docs/tasks/ateliers/US-005-suivre-places.md) |
FIN

# Les documents des US déjà faites, écrits pour un autre essai, contrediraient l'application : la potière y remplace le client.
rm -f aidd_docs/tasks/ateliers/*US-00[12]*.md aidd_docs/tasks/compte/US-004-connexion.md

ecrire docs/brief.md <<'FIN'
# Brief – Atelier Terre

La potière note ses créneaux d'atelier et les réservations prises par téléphone, et voit combien de places il lui reste.
FIN

ecrire docs/prd.md <<'FIN'
# PRD – Atelier Terre

## Première version

- **Indispensable** : tenir ses créneaux, noter les réservations, voir les places restantes.
- **En attente** : réservation en ligne par les clients.

## Être trouvé

Non : outil privé.
FIN

ecrire aidd_docs/tasks/ateliers/US-005-suivre-places.md <<'FIN'
# US-005 – Suivre les places de ses créneaux

**En tant que** potière, **je souhaite** rattacher chaque réservation à un créneau **afin de** savoir combien de places il me reste.

**Priorité** : Essentiel · **Taille** : L · **Dépend de** : US-002

## Règle(s) métier

- Places restantes = places du créneau, moins les personnes des réservations demandées ou confirmées. — *décidé par vous*
- Une réservation annulée libère ses places. — *décidé par vous*
- Une inscription qui dépasse les places restantes est refusée. — *décidé par vous*

## Critères d'acceptation

1. **Cas nominal** – **Étant donné** un créneau de 8 places avec une réservation de 3 personnes, **lorsque** j'ouvre le créneau, **alors** je lis « 5 places restantes » et la liste des inscrits.
2. **Inscription** – **Étant donné** 5 places restantes, **lorsque** j'inscris « Lina » pour 2 personnes, **alors** Lina apparaît dans les inscrits et je lis « 3 places restantes ».
3. **Créneau complet** – **Étant donné** 1 place restante, **lorsque** j'inscris « Marc » pour 2 personnes, **alors** je lis « Il ne reste que 1 place sur ce créneau. » et rien n'est enregistré.
4. **Annulation** – **Étant donné** une réservation annulée de 3 personnes, **lorsque** j'ouvre le créneau, **alors** ses 3 places comptent parmi les places restantes.
5. **Planning** – **Étant donné** des créneaux passés et à venir, **lorsque** j'ouvre le planning, **alors** je vois les créneaux à venir, du plus proche au plus lointain, avec leurs places restantes, ou « Aucun créneau à venir ».
6. **Accès** – **Étant donné** un créneau d'une autre personne, **lorsque** je tente d'y inscrire quelqu'un, **alors** le créneau est introuvable.
FIN

ecrire aidd_docs/tasks/ateliers/SPEC-US-005-suivre-places.md <<'FIN'
# Spec – Atelier Terre – US-005 Suivre les places de ses créneaux

**Statut** : verrouillée le 2026-12-20

## 1. Intention

Rattacher les réservations aux créneaux, compter les places restantes, et refuser une inscription qui dépasse.

## 2. Règles

| N° | Règle |
|---|---|
| R1 | Places restantes = places du créneau − personnes des réservations demandées ou confirmées |
| R2 | Une réservation annulée ne compte pas |
| R3 | Une inscription de plus de personnes que de places restantes est refusée, sans rien enregistrer, même quand deux inscriptions arrivent en même temps |
| R4 | Une inscription compte 1 à 10 personnes |
| R5 | La potière ne voit et ne remplit que ses propres créneaux |

## 3. Ce que l'utilisateur voit et fait

| Écran | Ce qu'on y voit | Ce qu'on y fait | Présentation |
|---|---|---|---|
| Un créneau (page existante) | en plus du formulaire : les places restantes, la liste des inscrits (client, personnes, statut) ou « Aucun inscrit pour l'instant » | inscrire un client (nom, nombre de personnes) | une section sous le formulaire |
| Le planning (nouvelle page) | les créneaux à venir : intitulé, date, places restantes ou « Complet » ; ou « Aucun créneau à venir » | ouvrir un créneau | une liste |

## 4. Informations manipulées

| Information | Champ ajouté | Obligatoire | Contrainte |
|---|---|---|---|
| Réservation | créneau | non (les anciennes réservations n'en ont pas) | un créneau de la même personne |
| Réservation | personnes | oui, 1 par défaut | 1 à 10 |

Un créneau supprimé garde ses réservations, sans créneau.

## 5. Données personnelles et accès

- Donnée personnelle : le nom du client, saisi par la potière pour tenir ses inscriptions.
- Accès : la potière connectée, ses créneaux et ses réservations seulement (R5).
- Durée : tant que la réservation existe ; la suppression du compte supprime tout.

## 6. Scénarios

```gherkin
@US-005-1 @unitaire
Exemple: Les places restantes retirent les personnes inscrites
  Étant donné un créneau de 8 places et une réservation confirmée de 3 personnes
  Lorsque je calcule les places restantes
  Alors il en reste 5
```

```gherkin
@US-005-2 @integration
Exemple: Une inscription qui tient dans les places est enregistrée
  Étant donné un créneau avec 5 places restantes
  Lorsque j'inscris "Lina" pour 2 personnes
  Alors la réservation de Lina est rattachée au créneau et il reste 3 places
```

```gherkin
@US-005-3 @integration
Exemple: Une inscription trop grande est refusée
  Étant donné un créneau avec 1 place restante
  Lorsque j'inscris "Marc" pour 2 personnes
  Alors l'inscription est refusée avec "Il ne reste que 1 place sur ce créneau." et rien n'est enregistré
```

```gherkin
@US-005-4 @unitaire
Exemple: Une réservation annulée libère ses places
  Étant donné un créneau de 8 places et une réservation annulée de 3 personnes
  Lorsque je calcule les places restantes
  Alors il en reste 8
```

```gherkin
@US-005-5 @integration
Exemple: Le planning montre les créneaux à venir, du plus proche au plus lointain
  Étant donné un créneau passé et deux créneaux à venir
  Lorsque je lis le planning
  Alors j'obtiens les deux créneaux à venir dans l'ordre des dates, avec leurs places restantes
```

```gherkin
@US-005-6 @integration @securite
Exemple: Le créneau d'une autre personne est introuvable
  Étant donné un créneau qui appartient à une autre personne
  Lorsque j'y inscris "Lina"
  Alors le créneau est introuvable et rien n'est enregistré
```

## 9. Terminé quand

La potière voit les places restantes de chaque créneau, y inscrit un client, et une inscription trop grande est refusée.

## 10. Questions en suspens

Aucune.
FIN

ecrire aidd_docs/tasks/ateliers/PLAN-SPEC-US-005-suivre-places.md <<'FIN'
# Plan – Atelier Terre – US-005 Suivre les places de ses créneaux

> Produit par `/pulse:plan` le 2026-12-20 à partir de `SPEC-US-005-suivre-places.md` (même dossier, verrouillée) et de `docs/technical.md`.
> Statuts : `[ ]` à faire · `[~]` en cours · `[x]` terminé : c'est le tableau de suivi des tâches.

## Vue d'ensemble

- **US** : US-005 – Suivre les places de ses créneaux · **Groupe** : Ateliers · **Priorité** : Essentiel
- **Tâches** : 6 (T1 à T6)
- **S'appuie sur** : les créneaux et les réservations déjà en place
- **Statut** : validé le 2026-12-20
- **Envoi** : local
- **En parallèle avec** : aucune

## Ordre des tâches

```mermaid
flowchart LR
    T1[T1 – Colonnes et migration] --> T3[T3 – Lire les inscrits]
    T2[T2 – Règle des places] --> T4[T4 – Inscrire un client]
    T3 --> T4 --> T5[T5 – Écran du créneau] --> T6[T6 – Planning]
```

## Avant de commencer

- rien : les tests ont leur base en mémoire, la migration se génère sans base

## Conception technique

### Pile et services

| Élément | Choix | Pourquoi (en une phrase) |
|---|---|---|
| Pile | Next.js du pack Pulse | Reprise de « Pile retenue ». |
| Données | PostgreSQL, Drizzle | Déjà en place. |
| Services externes | aucun | |

### Écrans

| Écran de la spec | Adresse | Public ou réservé | Référencement (écran public) |
|---|---|---|---|
| Un créneau | `/creneaux/[id]` | réservé | sans objet (outil privé) |
| Le planning | `/creneaux/planning` | réservé | sans objet (outil privé) |

Maquette : aucune · Design : aucun

### Données

#### Réservation

**Stockée** : table `reservations`

| Champ | Type | Obligatoire | Contrainte |
|---|---|---|---|
| creneauId | uuid | non | référence `creneaux.id`, remis à vide quand le créneau est supprimé ; index |
| personnes | entier | oui, 1 par défaut | 1 à 10, vérifié aussi par la base |

**Contrôle d'accès vérifié** : condition `utilisateur_id` de chaque requête, sur le créneau et sur la réservation

### Où chaque règle est vérifiée

| Règle de la spec | Où (base / serveur ; navigateur en plus) |
|---|---|
| R1, R2 | règle pure du domaine (`src/core/creneaux/places.rules.ts`) |
| R3 | cas d'usage, dans une transaction qui verrouille la ligne du créneau |
| R4 | schéma Zod partagé et contrainte de la base |
| R5 | condition `utilisateur_id` des requêtes |

### Sécurité

- **Secrets** : aucun
- **Formulaires** : inscription, validée côté serveur par le schéma partagé
- **Checklist** : S3 (chaque requête filtre par la personne connectée), S6 (le nom d'un client s'affiche comme du texte)

### Cas limites et états à couvrir

| Cas | Ce que vit la personne | Tâche | Preuve |
|---|---|---|---|
| Aucun inscrit, aucun créneau à venir | un message, pas une liste vide | T5, T6 | tests unitaires de l'état vide |
| Deux inscriptions en même temps | la seconde relit les places après la première (verrou) | T4 | @manuel : relecture de la transaction |
| Le créneau baisse ses places sous le nombre d'inscrits | 0 place restante, jamais un nombre négatif | T2 | test unitaire de la règle |

### Arbitrages

- **Ce que ce changement peut casser** : la création et la modification d'une réservation existante, qui n'ont pas de créneau ; leurs tests restent verts.
- **Autre façon envisagée** : enregistrer les places restantes sur le créneau ; écartée, car deux valeurs à garder d'accord.

### Fichiers

Organisation générale : voir « Organisation des fichiers » dans `docs/technical.md`.

| Fichier | À créer / à modifier | Rôle |
|---|---|---|
| `src/db/reservations/reservation.table.ts` et `drizzle/` | à modifier | colonnes et migration |
| `src/core/creneaux/places.rules.ts` | à créer | places restantes, inscription possible |
| `src/db/creneaux/inscription.repository.ts` | à créer | inscrits et places d'un créneau, planning, inscription |
| `src/core/creneaux/inscrire-client.usecase.ts` | à créer | inscrire un client |
| `src/features/creneaux/` | à modifier | action, sections et conteneurs |
| `app/(connecte)/creneaux/[id]/page.tsx` | à modifier | la section des inscrits |
| `app/(connecte)/creneaux/planning/page.tsx` | à créer | le planning |

## Tâches

> US terminée quand : la page d'un créneau montre ses places et inscrit un client, et le planning montre les créneaux à venir.

- [ ] **T1 – Rattacher une réservation à un créneau, avec un nombre de personnes** · US-005
  - Objectif : la table des réservations porte le créneau et le nombre de personnes, et la création existante continue de marcher
  - Dépend de : —
  - Fichiers : à modifier : `src/db/reservations/reservation.table.ts`, `src/core/reservations/reservation.entity.ts`, `src/db/reservations/reservation.repository.ts`, le formulaire et le schéma des réservations si les types le demandent · la migration s'ajoute par `npm run db:generate`
  - Vérification : US-005 critère 1 – une réservation enregistrée avec un créneau et 3 personnes se relit telle quelle ; 0 ou 11 personnes sont refusées par la base
  - Tests : dépôt des réservations sur la base de test (intégration)

- [ ] **T2 – Calculer les places restantes** · US-005
  - Objectif : une règle pure donne les places restantes et dit si une inscription tient
  - Dépend de : —
  - Fichiers : à créer : `src/core/creneaux/places.rules.ts` et son test dans `__tests__/`
  - Vérification : US-005 critères 1 et 4 – les deux scénarios de calcul passent
  - Tests : « Les places restantes retirent les personnes inscrites », « Une réservation annulée libère ses places » (unitaires)

- [ ] **T3 – Lire les inscrits d'un créneau et le planning** · US-005
  - Objectif : la base rend les inscrits d'un créneau, et les créneaux à venir avec leurs places restantes, en une requête chacun
  - Dépend de : T1, T2
  - Fichiers : à créer : `src/db/creneaux/inscription.repository.ts`, `src/core/creneaux/inscription-repository.port.ts` et un test dans `__tests__/`
  - Vérification : US-005 critère 5 – le scénario du planning passe ; critère 6 – les inscrits du créneau d'une autre personne ne se lisent pas
  - Tests : « Le planning montre les créneaux à venir, du plus proche au plus lointain » (intégration)

- [ ] **T4 – Inscrire un client sur un créneau** · US-005
  - Objectif : une inscription qui tient est enregistrée, une inscription trop grande est refusée avec le nombre de places restantes
  - Dépend de : T2, T3
  - Fichiers : à créer : `src/core/creneaux/inscrire-client.usecase.ts`, `src/features/creneaux/schemas/inscription.schema.ts`, `src/features/creneaux/actions/inscrire-client.action.ts`, leurs tests · à modifier : `src/db/creneaux/inscription.repository.ts`, `src/core/creneaux/creneau.errors.ts`, `src/features/creneaux/constants/erreur-messages.ts`
  - Vérification : US-005 critères 2, 3 et 6 – les trois scénarios passent
  - Tests : « Une inscription qui tient dans les places est enregistrée », « Une inscription trop grande est refusée », « Le créneau d'une autre personne est introuvable » (intégration)
  - Attention : deux inscriptions en même temps (R3) : verrouiller la ligne du créneau dans la transaction

- [ ] **T5 – Voir les places et inscrire un client depuis le créneau** · US-005
  - Objectif : la page d'un créneau montre les places restantes et les inscrits, et son formulaire inscrit un client
  - Dépend de : T4
  - Fichiers : à créer : `src/features/creneaux/components/sections/inscrits-creneau.tsx`, `src/features/creneaux/components/sections/formulaire-inscription-client.tsx`, `src/features/creneaux/components/containers/inscrits-creneau.container.tsx`, leurs tests · à modifier : `app/(connecte)/creneaux/[id]/page.tsx`
  - Vérification : US-005 critères 1 à 3 – la section affiche « 5 places restantes » et les inscrits, « Aucun inscrit pour l'instant » sans réservation, et le message de refus sous le formulaire
  - Tests : affichage des inscrits, état vide, message de refus (unitaires)
  - Attention : le nom d'un client s'affiche comme du texte (S6)

- [ ] **T6 – Voir le planning des créneaux à venir** · US-005
  - Objectif : la page du planning liste les créneaux à venir avec leurs places restantes, « Complet » quand il n'en reste pas
  - Dépend de : T3, T5
  - Fichiers : à créer : `app/(connecte)/creneaux/planning/page.tsx` et son `error.tsx`, `src/features/creneaux/components/sections/planning-creneaux.tsx`, `src/features/creneaux/components/containers/planning-creneaux.container.tsx`, leurs tests · à modifier : `app/(connecte)/creneaux/page.tsx` (lien vers le planning)
  - Vérification : US-005 critère 5 – la section affiche les créneaux dans l'ordre, « Complet », et « Aucun créneau à venir » sans créneau
  - Tests : affichage de la liste, « Complet », état vide (unitaires)

## Points d'attention

| Risque | Tâche | Ce qu'on prévoit |
|---|---|---|
| Une page réservée s'ouvre sans connexion | T5, T6 | Suivre la règle des pages réservées du pack |
| Aucune base sur ce poste | toutes | Les tests tournent sur la base en mémoire ; l'essai à l'écran se fait par vous, au test groupé |

## Journal

| Date | Tâche | Commit | Remarque (écart, limite connue, idée pour plus tard) |
|---|---|---|---|
| 2026-12-20 | — | — | plan validé |
FIN

ecrire aidd_docs/memory/project.md <<<'# Projet'
ecrire aidd_docs/memory/technical.md <<<'# Technique'

# Une application déjà rouge arrêterait la réalisation à sa première tâche, à raison : l'essai ne mesurerait plus rien.
if [ "${PULSE_EVAL_SANS_INSTALL:-}" != "1" ]; then
  npm run check >&2 && npm run typecheck >&2 && npm test >&2
fi

if command -v pulse-aidd >/dev/null 2>&1; then
  pulse-aidd memoire >/dev/null 2>&1 || true
  pulse-aidd autorisations --ecrire >/dev/null 2>&1 || true
fi
git add -A
git commit -q -m "docs: plan validé d'US-005"
