# Critique the retained mockup

**Whoever made the mockup judges it badly: the score comes from judges who saw only the screenshots.** `pulse:ui-critic` checks the rules; two `pulse:ui-juge` agents do the overall evaluation (5 dimensions out of 10, `ui/heuristiques.md`).

## 1. Capture

Run `pulse-aidd maquettes capturer docs/design/maquettes/<spec>/retenue` alone (no `cd`, `;` or `&&`: this way it runs outside the Claude Code sandbox, where the browser is refused). Keep its output: the screenshots and the rendering findings.

Code 3 (no browser, or launch impossible): skip the judges; ui-critic also does the overall evaluation, and the report says so under its « Évaluation d'ensemble » title: « Notée sans juge : aucune capture possible sur ce poste. »

## 2. Launch ui-critic and the judges, in parallel

In the same message:
- **`pulse:ui-critic` in `maquette` mode**: the target `retenue/`, the path of `docs/design.md` (or the provisional direction), the US spec, the rendering findings of step 1, and the instruction « Évaluation d'ensemble : faite par les juges ». If unavailable: `pulse-aidd agent ui-critic`, and apply its instructions yourself, read-only.
- **Two `pulse:ui-juge`**, each with only the folder `retenue/captures/` and the screen's register (`outil` or `vitrine`): a judge scores only what it sees. Leave out the thesis, the spec, `docs/design.md`, the mockup's author, the time spent and your opinion.

Without subagents: ui-critic also does the overall evaluation, and the report says « Notée sans juge ».

## 3. Calculate the score

- Each dimension: the average of the two judges, rounded down to the integer. If they differ by more than 2 points on a dimension: launch a third judge (same message), then take the median of the three.
- Total out of 50: the sum of the five scores. A score the mockup's author gives itself does not count.

## 4. Write the report

In `retenue/critique.md` (or `critique-<k>.md`), from the ui-critic reply, starting at its second line:
- **« Évaluation d'ensemble »**: the calculated scores; for « Pourquoi », the sentence of the judge whose score is closest; under the title, « Notée par deux juges qui n'ont vu que les captures » (« trois juges » if a third one scored).
- **« Verdict »**: the calculated score out of 50, with the finding counts of ui-critic.
- **« Constats »**: add the judges' gaps that ui-critic did not raise, category `Hiérarchie` or `Usage` depending on what they describe, the screenshot in the « Fichier » column (`captures/<fichier>.png`).
- **« Fait par une IA »**: if a judge answers « oui », add a 🟠 finding, category `Anti-pattern`, with the signs it cites.
- **« Idée perçue »**: compare each judge's sentence with the thesis and the spec. If both mistake the object or the audience: add a 🟠 finding, category `Hiérarchie`, with their sentences. If, in `vitrine`, neither mentions the signature: add a 🟢 finding. The score stays the same.
- **« Compositions »**: a section a judge labels « gabarit » becomes a 🟠 finding, category `Hiérarchie`, with the catalog composition (`composition.md`) that would suit it.
