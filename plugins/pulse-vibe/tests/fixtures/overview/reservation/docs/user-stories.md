# User stories – Atelier Terre

## Groupes

| Groupe | Dossier | Objectif | US |
|---|---|---|---|
| Ateliers | `aidd_docs/tasks/ateliers/` | Trouver et réserver un atelier | US-001 à US-003 |
| Compte | `aidd_docs/tasks/compte/` | Se connecter | US-004 |

## Parcours utilisateur

US-004 → US-001 → US-002 → US-003

## Ordre de réalisation

> D'abord ce dont les autres dépendent.

US-004 → US-001 → US-002 → US-003

---

## Groupe – Ateliers (`ateliers`)

| ID | Titre | Acteur | Priorité | Taille | Dépend de | Fichier |
|---|---|---|---|---|---|---|
| US-001 | Consulter les créneaux | client | Indispensable | S | — | [US-001-consulter.md](../aidd_docs/tasks/ateliers/US-001-consulter.md) |
| US-002 | Réserver un créneau | client | Indispensable | M | US-001 | [US-002-reserver.md](../aidd_docs/tasks/ateliers/US-002-reserver.md) |
| US-003 | Annuler une réservation | cliente | Indispensable | S | US-002 | — (détaillée lors de sa spec) |

## Groupe – Compte (`compte`)

| ID | Titre | Acteur | Priorité | Taille | Dépend de | Fichier |
|---|---|---|---|---|---|---|
| US-004 | Se connecter | client | Indispensable | S | — | [US-004-connexion.md](../aidd_docs/tasks/compte/US-004-connexion.md) |
