# Gherkin scenarios

Scenarios are written in the spec (section « Scénarios »), in French, **in business language**, readable without programming knowledge: the user validates the behavior before the code, the test-writer derives one test per example in the chosen test tool (no Gherkin runner is imposed), and the manual test reuses them.

## 1. The French keywords

| Keyword | Role |
|---|---|
| `Fonctionnalité:` | The subject, one per spec (the US title) |
| `Règle:` | A business rule of the US, phrased as a true sentence |
| `Exemple:` | A concrete case illustrating the rule (synonym: `Scénario:`) |
| `Contexte:` | The « Étant donné » steps common to all examples of a rule |
| `Étant donné` | The starting situation |
| `Quand` | The action, a single one |
| `Alors` | The observable result |
| `Et`, `Mais` | Extend the previous step, with the same type |
| `Plan du scénario:` + `Exemples:` | The same scenario with several sets of values (table) |

## 2. Write a good scenario

- **Declarative**: say *what happens* for the user rather than *how they click*. « Quand Camille enregistre une facture sans montant » rather than « Quand je clique sur le champ montant, que je le vide et que je clique sur #save ».
- **Concrete, fictitious data** from the project's domain: « une facture de 120 € échue le 9 mars » rather than « une facture en retard ».
- **The glossary's words** (`aidd_docs/memory/glossary.md`), with the same meaning everywhere.
- **One behavior per example**: a single `Quand` step; `Et` extends `Alors` only for the same result (the message and the updated list).
- **Short**: 3 to 6 steps.
- **Example title = situation and result**: « Facture échue hier et non payée : elle est en retard ».
- **Observable**: `Alors` describes what the user sees or gets (a message, a list, a refusal, an email received) rather than the code's internal state.

## 3. Choose the examples

For each rule, keep the useful cases of the Z.O.M.B.I.E.S list (`tests/ecrire-un-test.md` §5):

- the **nominal case** (always);
- the **limits**: exact threshold, just before, just after;
- the **refused cases**: invalid input, permission denied, missing resource;
- the **empty** case when it makes sense for the user (empty list, first use).

Aim for **2 to 5 examples per rule**. Several values for one behavior: a `Plan du scénario` with a table.

## 4. Tags

Each example carries its tags on the line above:

| Tag | Meaning |
|---|---|
| `@US-003-1` | Illustrates acceptance criterion no. 1 of US-003 (at least one per example) |
| `@unitaire`, `@integration`, `@bout-en-bout` | Planned automated test level, per `tests/strategie.md` §2; at fast pace (profile in `CLAUDE.md`), only `@integration` (including `@securite`) where a rule is checked on the server side; the rest, main journey included, is `@manuel` |
| `@manuel` | Checked by the manual test only (visual rendering, comfort, non-automated journey) |
| `@securite` | Access or protection rule (checklist S1 to S13) |

At least one example covers each acceptance criterion of the US.

## 5. Full example

```gherkin
# language: fr
Fonctionnalité: Relance des factures en retard

  Règle: Une facture non payée après son échéance est en retard

    @US-003-1 @unitaire
    Exemple: Facture échue hier et non payée : elle est en retard
      Étant donné nous sommes le 10 mars 2026
      Et une facture de 120 € pour « Atelier Dupont », échue le 9 mars 2026, envoyée et non payée
      Quand on consulte les factures en retard
      Alors la facture de « Atelier Dupont » apparaît comme en retard

    @US-003-2 @unitaire
    Plan du scénario: Une facture n'est pas en retard tant qu'elle est payée ou pas encore échue
      Étant donné nous sommes le 10 mars 2026
      Et une facture échue le <échéance>, au statut <statut>
      Quand on consulte les factures en retard
      Alors la facture n'apparaît pas comme en retard

      Exemples:
        | échéance      | statut  |
        | 9 mars 2026   | payée   |
        | 10 mars 2026  | envoyée |

  Règle: Seul le propriétaire du compte voit ses factures

    @US-003-3 @integration @securite
    Exemple: Une autre personne connectée ne voit pas les factures de Camille
      Étant donné Camille a une facture pour « Atelier Dupont »
      Et Léo est connecté avec son propre compte
      Quand Léo demande la liste des factures
      Alors la facture de Camille n'y figure pas
```

## 6. From scenario to test

| Gherkin | Test (`tests/ecrire-un-test.md`) |
|---|---|
| `Fonctionnalité` / `Règle` / `Exemple` | Nested test groups (first level, then rule) and test, with the same titles |
| `Contexte` | Setup before each test |
| `Étant donné …` | `sut.given…(…)`, with the scenario's values |
| `Quand …` | `sut.when…()` |
| `Alors …` | `sut.then…(…)` |
| Row of `Exemples:` | One test per row |
| `@unitaire` / `@integration` / `@bout-en-bout` | Test file of the matching level (`qualite/organisation.md` §7) |
| `@manuel` | A step of the manual test sheet (`tests/test-manuel.md`) |
| `@US-003-1` | Start of the test title: `US-003-1 – <titre de l'exemple>` |

**Traceability**: once all tasks of a plan are finished, the title of at least one test must cite each automated example (`@unitaire`, `@integration`, `@bout-en-bout`) of its spec; otherwise the check before go-live (`pulse-aidd verifier`, and CI) fails. `pulse-aidd scenarios` shows which examples are tested, without a test or manual.

If a scenario cannot become a test as is (imprecise value, non-observable result), make it more precise in the spec, with the user if it affects the need.
