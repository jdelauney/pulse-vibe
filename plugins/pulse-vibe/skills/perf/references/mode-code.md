# `/pulse:perf code <cible>`

Say: « On mesure d'abord ; on garde une optimisation seulement si elle se voit dans les chiffres. »

1. **Target and metric**: the given target, otherwise ask for it (« Qu'est-ce qui vous paraît lent ? »). The goal: « Performance » line of the plan task, otherwise the user (AskUserQuestion, one recommended proposal with a figure).
2. **Measure**: launch the `pulse:perf-auditor` subagent, mode `mesurer`, with the target, metric and goal (without subagents: `pulse-aidd agent perf-auditor`, instructions applied yourself, without modifying the project). Present in 3 lines the baseline (median, spread), the bottleneck and the proposed optimization. If it answers « Rien d'utile à optimiser »: say so and go to step 5.
3. **Apply**, with the user's agreement: a single optimization, through `pulse:implementer` (a fix, family `clean-code`, the optimization and its file in the message), then the automatic checks and tests of « Commandes du projet ».
4. **Check**: `pulse:perf-auditor`, mode `controler`, with the baseline report. If it answers « Retirer »: say so with the figures, then restore the previous code with the user's agreement.
5. **Write** the report `docs/performance/code-<AAAA-MM-JJ>.md` (template: `perf/code.md` § 4) and one « Historique » row in `docs/performance.md` if it exists. Suggest `/pulse:commit`.

A second optimization goes through steps 2 to 5 again.
