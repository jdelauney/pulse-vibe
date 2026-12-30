# The checks Pulse offers

Offer each check when its rule becomes useful (syntax of a checked rule: `regles-controlees.md`). Ask with AskUserQuestion: « Oui (Recommandé) » / « Non ».

- **Oui**: add the check's line to « Conventions propres au projet » of `aidd_docs/memory/technical.md`.
- **Non**: add to the same section `- Contrôle écarté : <identifiant> (AAAA-MM-JJ)`. Never offer again a check already dismissed or present.

**Line with `sauf`**: before writing it, run `pulse-aidd copies`. With `verifier: ancienne`, the pre-commit copy of the check ignores `sauf`: first offer to update it, `pulse-aidd copies --mettre-a-jour`. With `verifier: adaptee`, write the line without `sauf` only if the pattern stays safe without an exception; otherwise, keep the rule as an instruction and say so in one sentence.

## `couleurs-variables`

- **When**: `/pulse:ui identite`, once `docs/design.md` is written and the identity translated into code.
- **Condition**: the project has a color variables file (given by the stack pack's context, otherwise the file where the identity has just been translated into code).
- **Sentence**: « Voulez-vous que Pulse refuse, à chaque enregistrement, une couleur écrite en dur dans un style ? Les couleurs restent ainsi dans un seul fichier, et changer l'identité reste simple. »
- **Line** (`{{fichier des variables}}`: the scope given by the pack):

```
- Les couleurs viennent des variables de l'identité. — Contrôle : interdit `/#[0-9a-fA-F]{3,8}\b/` dans `*.css` sauf `{{fichier des variables}}`
```

## Stack pack checks

The pack's `tech` context lists its own checks (identifier, when, sentence, line): offer them the same way.

## Recurring finding

A checked rule is also offered when the same remark comes back on two tasks of a US and a safe pattern expresses it (`examen.md` § 3).
