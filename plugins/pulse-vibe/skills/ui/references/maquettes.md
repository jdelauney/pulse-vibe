# The mockups of a US (`/pulse:ui maquettes`)

Generation, comparison, hybrid and choice: "Proposals" section of the command.

1. **Screens.** Read the spec section « Ce que l'utilisateur voit et fait » (« Écrans » in an older spec). Have the user choose the screens to mock up (AskUserQuestion multiSelect, main path recommended), **3 screens at most** per pass. In `vitrine`, tell the user they can drop their images in `docs/design/images/`, and that each missing image will have a placeholder to replace. If `docs/design/maquettes/<spec>/` already exists: « Compléter avec d'autres écrans » / « Refaire » / « Garder ».
   - « Garder » ends the command: end-of-command block, next step `/pulse:plan <US-XXX>`.
   - « Refaire »: the old `retenue/` stays in place until the new choice, when `--retenir` files it.
   - « Compléter »: at step 7, add the new screens to `retenue/` as `desktop-<k>.html` and `mobile-<k>.html` (k = 2, 3…) instead of `--retenir`, then file the variants with `--ranger`; the `note.md` of `retenue/` states which screens each file covers.
2. **Variant plan.** N variants: 3 by default, 2 to 4 if the user asks. Each has a thesis and a difference in organization or interaction (navigation, information order, input mode, density). Show the plan in 3 lines, then generate right away, without asking for agreement.
3. **Generate**: launch the generation agents (type `maquette`), one per variant, folder `docs/design/maquettes/<spec>/v<n>-<slug>/`. Each writes `mobile.html`, then `desktop.html`, and `note.md`, with the brandkit variables, following `docs/design.md` and the blacklist, with realistic fictional data (glossary, US) and each screen's key states shown (empty, loading, error).
4. **Check the difference.** If two variants differ only in style, say so and offer: « Régénérer celle-ci avec une autre thèse (Recommandé) » / « Garder ainsi ».
5. **Compare.** Run `pulse-aidd comparer docs/design/maquettes/<spec>` (same message: `pulse-aidd reference ouvrir-page.md`), open the page, explain each thesis in one line. Say that the page also lets them reply: « Ça me va » / « À revoir », a remark, then « Copier ma réponse ».
6. **Choose in the chat**: one variant for both formats; « desktop = a, mobile = b »; a hybrid; or « aucune, … » (back to step 2). For a new round: generate the retained mix and 2 close variants, keeping what is validated as is.
7. **Save.**
   - Retain the choice: `pulse-aidd comparer docs/design/maquettes/<spec> --retenir <variante>`; for « desktop = a, mobile = b »: `--retenir a --mobile b`.
   - Update the `note.md` of `retenue/` when saving it, from the template `pulse-aidd modele ui/maquette-note.md` (where each part comes from).
   - The spec stays as is: the plan finds the retained mockup at this location and cites it in its « Conception technique » (if the plan already exists, add the « Maquette » line to it, with the user's agreement).
   - **Shell**: create or complete it per `pulse-aidd reference ui/coquille.md` § 2.
   - Leave the commit to a later step.
8. **Critique.** Offer « Critiquer la maquette retenue (Recommandé) » / « Passer au plan ». To critique:
   - Follow `pulse-aidd reference ui/critique-maquette.md`: screenshots, `pulse:ui-critic` in **`maquette` mode** and blind judges; report in `docs/design/maquettes/<spec>/retenue/critique.md` (after « Compléter », in `critique-<k>.md`, with the same `<k>` as the new screens).
   - Show the verdict, the score out of 50 and the quick fixes.
   - Have the user choose the findings to fix, as in step 3 of "polish". Suggest `/pulse:refine` for the findings sent elsewhere (they change the spec).
   - Before fixing, load `pulse-aidd reference ui/regles-ui.md ui/anti-patterns.md`, then fix the HTML of `retenue/` following `docs/design.md`, the blacklist and the pack instructions for mockups. In the report, mark fixed findings ✅ and the others « ↪️ laissé »; note the changes in `note.md`.
   - Open `retenue/mobile.html` for the user to look at the result.

Finish with the end-of-command block. Next step: `/pulse:plan <US-XXX>`.
