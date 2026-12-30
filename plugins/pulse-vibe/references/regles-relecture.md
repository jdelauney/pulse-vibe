# Review rules: findings

**Finding or limit.** A finding cites `fichier:ligne` and its proof. A doubt without proof goes under « Limites de la relecture », uncorrected.

Each finding of a review (`pulse:reviewer`, `pulse:simplicity-reviewer`, `pulse:ux-reviewer`, `pulse:verifier`, `pulse:security-auditor`, `pulse:test-runner`) has a severity: 🔴 **Critique**, 🟠 **Haute**, 🟡 **Moyenne** or 🔵 **Basse**. Count as Critique: a ❌ criterion from the verifier, a ❌ failure from the test-runner, an inconclusive manual test, a ⛔ from the security audit. Count as Moyenne: a ⚠️ from the security audit.

| Severity | Handling |
|---|---|
| Critique, Haute, Moyenne | fix, then control review |
| Basse | **check against the code**: reread the cited passage, then fix if the problem exists in the current code and the fix is small, safe and within the task's scope; otherwise discard it, with the reason drawn from the code (a feature idea goes to « En attente » of `docs/prd.md`) |

- The orchestrating command checks the Basse findings itself, from the finding, the rule it states and the cited passage, without loading a quality family: only the one who writes the code loads them. The agent that wrote the code then applies all kept corrections together: one numbered list, one run per cycle.
- Outside autonomous mode, offer first (AskUserQuestion): « Corriger Critique, Haute, Moyenne et les Basses retenues (Recommandé) » / « Seulement les Critiques » / « Je regarde d'abord ». In autonomous mode, apply the table directly. In both modes, an end-review finding that blocks the US or exposes data is fixed without asking (`audit-fin.md` § 4).
- **Gap in the need** (« Écart de besoin »: the request itself needs revision): always the user's decision, in any mode.
- Write each decision (fixed, discarded and why, postponed, left at the user's request) in « Suite donnée aux constats » of the report.
- At most two fix cycles; a Critique that persists stops the task (`[~]`): explain it simply to the user, who can type `/pulse:get-help` to prepare a help request.
