# The optimization plan and the before / after summary

Used by `/pulse-skills:optimize-skill`. Both parts are added, in this order, in French, at the end of the skill's audit report (`docs/audits-skills/<nom>-<AAAA-MM-JJ>.md`).

## Write the plan

- One point per change, numbered, blocking ones first, then the points to fix, then the advice. Each point comes from a finding of the report and cites its rule `K<n>`.
- Limit a point to one file and one rule, so that the user can choose point by point.
- **« Gain attendu »**: measured with the sizes of `pulse-aidd skill mesurer` (characters, and estimated tokens = characters ÷ 2.8 in English, ÷ 2.4 in French), at launch or at the read that changes; for a gain that cannot be measured (a risk avoided): one sentence.
- **« Risque pour la qualité »**: what could be lost, and what keeps it. Each point respects K12 and K6 (rules of the command). If the point changes the description of a skill that Claude can launch: say that it changes what triggers it.
- **« Gardé tel quel »**: what stays, and why (a key question, a validation, a guardrail, a text that serves at each launch, a fix judged too risky).

```markdown
## Plan d'optimisation

Mesure avant : SKILL.md <car> car · <jetons> jetons estimés ; chargé au lancement <car> car ; fin du Processus <jetons> jetons estimés ; contrôle : <b> bloquants · <c> à corriger · <d> conseils.

| N° | Règle | Changement | Gain attendu | Risque pour la qualité |
|---|---|---|---|---|
| 1 | K<n> | <fichier : ce qui change> | <−<car> car au lancement, ou à l'étape <n>> | <ce qui pourrait se perdre, et ce qui le garde> |

### Gardé tel quel

- <ce qui reste, et pourquoi>
```

## Write the summary

- The "before" measurements come from step 1, the "after" ones from step 6 (or step 7 if it changed the skill); give the difference in characters and as a percentage.
- The review: the verdict of `pulse-skills:skill-auditor`, after the second review if there was one; each loss restored, or remaining with the user's choice (backup restored, or skill kept as is).
- The backup: its path.

```markdown
## Bilan avant / après

Points appliqués : <n°> ; laissés : <n°, et pourquoi>.

| Mesure | Avant | Après | Écart |
|---|---|---|---|
| SKILL.md | <car> car · <jetons> jetons estimés | | |
| Chargé au lancement (SKILL.md et injections) | <car> car | | |
| Fin du Processus | <jetons> jetons estimés | | |
| Plus grande lecture | <fichier> <car> car | | |
| Description chargée en permanence | <car> car, ou « aucune » | | |
| Contrôle par script | <b> bloquants · <c> à corriger · <d> conseils | | |

Relecture avant / après : <aucune perte | pertes (<n>) : rendues, ou restantes (sauvegarde remise | gardée ainsi)>.

Sauvegarde : `<docs/audits-skills/sauvegardes/<nom>-<AAAA-MM-JJ>/ | ~/.claude/skills-sauvegardes/<nom>-<AAAA-MM-JJ>/>`.
```
