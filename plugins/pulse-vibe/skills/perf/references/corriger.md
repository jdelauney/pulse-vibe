# `/pulse:perf corriger`

**Prerequisite**: a measurement with priorities (`docs/performance.md`, « Priorités », and its JSON in `docs/performance/mesures/`). Otherwise, "mesurer" first.

1. **Choose**: present the priorities « à faire » (AskUserQuestion, multiple choice, all recommended if Pulse fixes them alone). For a priority that depends on the user's choice (third-party tool, font, home page video, hosting): present 2 or 3 options with their consequences.
2. **Comparison point**:
   - PageSpeed Insights source: the last measurement serves as the "before";
   - local source: first measure the "before" on this machine, current production build, `--passages 5 --json docs/performance/mesures/<AAAA-MM-JJ>-avant.json`.
3. **Fix**: apply the quality rules (`pulse-aidd qualite clean-code` and `pulse-aidd qualite composants`), the "Stack pack" instructions and the stack's official documentation; change only what the priority requires. Then run the automatic checks and the « Construire » command of « Commandes du projet », and fix every error before going further.
4. **Measure the "after"**:
   - local source: serve the new build, then `pulse-aidd perf mesurer … --source local --passages 5 --json docs/performance/mesures/<AAAA-MM-JJ>-apres.json`;
   - PageSpeed Insights source: commit (`pulse-aidd etape commit --sans-communes` and `pulse-aidd reference regles-taches.md regles-realisation.md`, two calls in the same message; argument `push`), go live with the user's agreement (`pulse-aidd etape deploy --sans-communes`), check with `pulse-aidd sonder <adresse>`, then measure with `--passages 5`.
5. **Compare**: `pulse-aidd perf comparer <avant.json> <apres.json>`. Announce an improvement only on « mieux » lines; report « dans le bruit » as is, and offer to measure again.
6. **Write** in `docs/performance.md`: status of each priority (« corrigé le … », or « écarté : raison »), « Dernière mesure », one « Historique » row with the before/after. Suggest `/pulse:commit` for the code and the document, then the go-live if still to be done.
7. **Implementation report** (common rules § 4): the proof of a fix is the « mieux » line of `pulse-aidd perf comparer`.

Next step: `/pulse:perf suivre` if the real measurement or the budget is missing.
