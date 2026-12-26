# Règles de relecture : les constats

Ces règles complètent les « Règles communes Pulse » pour les commandes qui relisent, vérifient ou auditent.

**Constat ou limite.** Un constat cite `fichier:ligne` et sa preuve. Un doute sans preuve va sous « Limites de la relecture », sans correction.

Chaque constat d'une relecture (`pulse:reviewer`, `pulse:simplicity-reviewer`, `pulse:ux-reviewer`, `pulse:verifier`, `pulse:security-auditor`, `pulse:test-runner`) a une gravité : 🔴 **Critique**, 🟠 **Haute**, 🟡 **Moyenne** ou 🔵 **Basse**. Un critère ❌ du verifier, un échec ❌ du test-runner, un test manuel non concluant ou un ⛔ de l'audit de sécurité comptent comme Critique ; un ⚠️ de l'audit de sécurité compte comme Moyenne.

| Gravité | Traitement |
|---|---|
| Critique, Haute, Moyenne | corriger, puis relecture de contrôle |
| Basse | **confronter au code** : relire le passage cité, puis corriger si le problème existe dans le code actuel et que la correction est petite, sans risque et dans le périmètre de la tâche ; sinon l'écarter, avec la raison tirée du code (une idée de fonctionnalité va dans « En attente » de `docs/prd.md`) |

- La commande qui orchestre confronte elle-même les constats Basse au code ; l'agent qui a écrit le code applique ensuite les corrections retenues, toutes ensemble : une liste numérotée, un seul lancement par cycle.
- Hors mode autonome, proposer d'abord (AskUserQuestion) : « Corriger Critique, Haute, Moyenne et les Basses retenues (Recommandé) » / « Seulement les Critiques » / « Je regarde d'abord ». En mode autonome, appliquer directement le traitement du tableau. Dans les deux modes, un constat des relectures de fin qui bloque l'US ou expose des données se corrige sans demander (`audit-fin.md` § 4).
- Un **écart de besoin** (la demande elle-même est à revoir) se tranche toujours avec la personne, quel que soit le mode.
- Chaque décision (corrigé, écarté et pourquoi, reporté, laissé à la demande de la personne) s'écrit dans la section « Suite donnée aux constats » du rapport.
- Deux cycles de correction au plus ; un constat Critique qui persiste arrête la tâche (statut `[~]`) et s'explique simplement à la personne, qui peut taper `/pulse:get-help` pour préparer une demande d'aide.
