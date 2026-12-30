# Reproduce the error with a test (non-regression test)

For step 4 of `/pulse:fix`, before any fix. The test describes the expected behavior and stays in the project.

## 1. When to write the test

- **Yes** when « Commandes du projet » of `docs/technical.md` has a « tester » command and the cause lies in a rule a program can observe: a calculation, a validation, an access right, data saved or read, the response of a route or an action.
- **No** when the error shows only on screen (layout, color, text), or comes from the environment (variable missing at the host, service stopped, dependency not installed) or a tool's configuration: go to step 5.
- **No « tester » command**: say so and propose adding one with `/pulse:test`, without blocking the fix.

Sentence to say, the first time: « J'écris d'abord un petit test qui montre l'erreur. Il échoue maintenant ; après la correction, il passera, et il préviendra si l'erreur revient. »

## 2. The cycle

1. **Write the test**: delegate to **`pulse:test-writer`** (Agent tool, `model: "sonnet"`), mode « reproduire un bogue »: the symptom, the cause in one sentence, the expected behavior, the files concerned, the path that triggers the error (with the fictitious data), and, when the behavior comes from a US, the paths of its US and spec. Agent unavailable: `pulse-aidd agent test-writer`, applied strictly here.
2. **Check that it fails for the right reason**: delegate to **`pulse:test-runner`**, phase « rouge attendu », with the instruction « l'échec attendu est celui du bogue : <symptôme> ».
   - 🔴 Red, and the result is the symptom: continue.
   - ⚠️ The test passes, or fails for another reason: send the test-runner's finding back to the test-writer, then run the test-runner again; two cycles at most. Still passing after these cycles: the cause is not the one found, go back to step 2 of `/pulse:fix` with this fact.
   - ⛔ Impossible to run: explain it in one sentence and continue without a test (proof by the user at step 6).
3. **Freeze the test**: `git add <fichiers de test>`, then `pulse-aidd tests-figes figer <fichiers de test>`; the guardrail then refuses any change to them.
4. **Fix** (step 5 of `/pulse:fix`): the message to `pulse:fixer` also gives the frozen test files, and the command that runs this test as the proof command.
5. **Check that it passes**: delegate to **`pulse:test-runner`**, phase « vert attendu », with the test files and the fixed files. A test the fixer disputes (« Test contesté : … ») and that is really wrong: `pulse-aidd tests-figes liberer <fichier>`, fix by the test-writer (mode « corriger »), `git add` and `pulse-aidd tests-figes figer <fichier>`, then a new check. Two fix cycles at most, as in step 6 of `/pulse:fix`.
6. **Release**: `pulse-aidd tests-figes liberer` once the test is green. The test is part of the fix's commit.

## 3. In the summary

The `Preuve` line of the « 🩺 Correction » block cites the test: `✅ test « <titre> » : rouge avant la correction, vert après — <fichier>`.
