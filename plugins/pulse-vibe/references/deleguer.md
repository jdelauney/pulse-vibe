# Delegate to the implementer

Delegate a task to the named agent `pulse:implementer` (fresh context), never to a copy of the conversation (fork). It reads `docs/technical.md`, `docs/design.md`, the cited mockup and the plugin's rules itself: send only what is specific to the task.

## Group each transition

Send each line as **one** message, Agent included, calls in this order. Settle a failure before using the next results.

| Transition | One message |
|---|---|
| Launch | `realisation debut`, then the "Start" calls |
| Start | `pulse-aidd tache commencer <US> <Tn>` (plan `[~]`, marker, task map), every Read the delegation needs; then the first agent |
| Red confirmed | `pulse-aidd tests-figes figer <tests>` (index, lock, marker), `pulse:implementer` |
| Implementer back | `git status --short`, `pulse:test-runner` |
| Green | `realisation etape`, `pulse:reviewer`, `pulse:verifier` |
| Findings | every cited passage, `modele revue.md` if absent |
| Fix back | `pulse:test-runner`; once green, `pulse:reviewer` and `pulse:verifier` for the control review (`examen.md` § 4) |
| Tests to correct | `tests-figes liberer <tests>`, `pulse:test-writer`; then `tests-figes figer <tests>`, next agent |
| Examined (`/pulse:spirc`) | the report, then one command: `tache terminer … && git commit … && tache commencer <US> <next>` (`spirc/commit.md`) |

## The message

- the task (identifier, title, goal), the files concerned, the model file if there is one (style to follow), its complete acceptance criteria, copied from the US, and what the plan's « Conception technique » says about this task;
- the path of the US's spec and, for each screen of the task, its « Présentation » line;
- the task's edge cases (« Cas limites et états à couvrir » section of the plan);
- for a mocked-up screen: the path of `retenue/`, the mockup zones the task implements and the instruction to reproduce them (`pulse-aidd reference fidelite-maquette.md#3`);
- the task's map: the output of `tache commencer` from its `tache:` line, copied verbatim (once per task, reused for the reviewer);
- the task's quality families: `clean-code`, plus `composants` and `experience` (interface), `securite` (server entry point, action, route, database), `organisation` (file or folder created);
- the conventions and pitfalls from the project memory (`aidd_docs/memory/technical.md`) and the glossary words useful to the task;
- at fast pace: the "essential tests" instruction (reference "Automated tests", § 2 bis);
- with tests first: the test files, the expected interface and the frozen-tests instruction ("Tests first", step 4);
- for a separate folder the session has not entered (series): « Dossier de travail : `<chemin absolu>` » as the first line;
- for a fix: the findings or errors to fix, and the quality families they concern.

## On return

- **Bloqué** on a need: ask the user, then rerun with the answer.
- **Bloqué** on a manual action (provider's console, account, host variable, key in the local file): guide the user step by step (common rule 20), then rerun.
- **Bloqué – décision nécessaire**: present the choice in everyday French, options and consequences (AskUserQuestion); write the answer in « Ajouts proposés par Pulse » of the plan, then rerun the agent with it.
- Autonomous mode: all three follow "Pending questions" of `/pulse:spirc`.
- **Terminé**: read its report and the changed files (`git status --short`); open `git diff` only to settle a point of the report. A mocked-up task then passes the mockup check (`fidelite-maquette.md` § 3), even at fast pace. « À signaler »: an out-of-scope idea goes to « En attente » of `docs/prd.md`; a secret to invent is generated with `pulse-aidd secrets generer <NOM>`, with the user's agreement.
- With a stack pack, to check a Basse finding against a pack rule: `pulse-aidd pile reference fiche.md`.
