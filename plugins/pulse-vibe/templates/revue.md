# Revue – {{TACHE}} – {{DATE}}

**Verdict** : ✅ Validé | ⚠️ À corriger | ⛔ Bloquant
**Mode** : {{/pulse:review | /pulse:spirc avec points de validation | /pulse:spirc autonome | /pulse:spirc rapide (toute l'US)}}

## Critères d'acceptation

| Critère | Résultat | Commentaire |
|---|---|---|
| {{critères réalisés, groupés sur une ligne ; puis un ❌ ou ❓ par ligne}} | ✅ / ❌ / ❓ à tester à la main | |

## Vérification

<!-- Verdict et tableau du verifier : chaque critère essayé sur l'application en marche. -->

- **Verdict** : {{✅ Prouvé | ❓ Partiellement prouvé | ❌ Échoue}}
- **Filet anti-régression** : {{N tests, tous verts (preuve à jour) | N tests de la tâche, tous verts (filet limité) | — (aucun test automatique) | — (aucun test écrit pour l'instant) | — (rythme rapide : fin d'US)}}

| Critère | Obtenu | Résultat | Preuve |
|---|---|---|---|
| | | ✅ / ❌ / ❓ à tester à la main | |

<!-- Preuve par critère : les lignes « critere N · … » de `pulse-aidd preuve criteres`, recopiées du verifier telles quelles (en bloc de code) ; sinon supprimer ce commentaire. -->

<!-- Avec des captures gardées par le verifier : une image par ligne, ![T1 critère 1, ordinateur](../../../../captures/US-XXX/T1-critere-1-ordinateur.png), puis la phrase « Ces images restent sur cet ordinateur, jusqu'à l'envoi de l'US. » ; sinon supprimer ce commentaire. -->

## Tests automatiques

<!-- Seulement avec les tests d'abord (option -t) ; sinon supprimer cette section, avec ce commentaire. Verdicts et tableaux du test-runner. -->

- **Rouge** : {{🔴 Rouge confirmé · n tests}}
- **Vert** : {{✅ Vert · n réussis · tests figés intacts}}

| Critère | Tests | Résultat |
|---|---|---|
| | | ✅ / ❌ / non couvert |

## Qualité et lisibilité

- …

## Adéquation au besoin

- ✅ conforme à l'intention / écart constaté : …

## Fidélité au design

- — (pas de docs/design.md ni de maquette) / ✅ conforme / ⚠️ écart : …

## Constats

1. 🔴 Critique / 🟠 Haute / 🟡 Moyenne / 🔵 Basse {{problème}} — {{fichier:ligne}} — {{Corriger / Remplacer / Valider ...}}

**Blocage** : {{aucun | persiste après 2 cycles : /pulse:get-help}}

## Limites de la relecture

<!-- Doutes sans preuve des relecteurs : aucune correction ; « aucune » sinon. -->

- {{doute, et ce qu'il faudrait pour le trancher | aucune}}

## Suite donnée aux constats

<!-- Rempli par la commande après la relecture. -->

| Constat | Décision | Raison |
|---|---|---|
| {{n°}} | corrigé / écarté / reporté (« En attente » du PRD) / laissé à la demande de la personne | {{pour un constat Basse : ce que le code montre}} |

## Relecture de contrôle

<!-- Dès qu'un constat Critique, Haute ou Moyenne est corrigé ; sinon supprimer cette section. Les relecteurs repassent sur les corrections. -->

- **Date** : {{AAAA-MM-JJ}}
- **Verdict** : {{✅ Validé | ⚠️ À corriger}}
- **Points restants** : {{aucun | …}}

## Test manuel à faire par vous

Fiche de test : [SMOKE-TEST-US-{{XXX}}-{{Tâche}}-{{titre}}.md](../../SMOKE-TEST-US-{{XXX}}-{{Tâche}}-{{titre}}.md)

## Test par la personne

<!-- Rempli après le test manuel. -->

- **Date** : {{AAAA-MM-JJ}}
- **Résultat** : ✅ concluant | ❌ non concluant | ⏳ reporté au test groupé de fin de plan (mode autonome)
- **Remarque** : {{ce qui n'allait pas, ou « aucune »}}
