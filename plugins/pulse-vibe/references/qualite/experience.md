# Interface experience

Behavior and wording of the interface. The look of each state (colors, skeleton, visible focus, durations) belongs to `/pulse:ui` (`ui/regles-ui.md`, `ui/motifs.md`); component structure, to `qualite/composants.md`. The real component for each rule comes from « Pile retenue » of `docs/technical.md`, or from the stack pack's instructions.

## 1. The states of each view

Each view that loads data plans its five states, chosen by orchestration and displayed by a presentation component.

| State | What to show | Example |
|---|---|---|
| Loading | The shape of the expected content (§ 3) | Three gray lines in place of the invoices |
| Empty | Why it is empty, and the action that fills it when the application offers it | « Aucune facture pour l'instant. » + button « Créer une facture » |
| Error | The message of § 2, and « Réessayer » | « Impossible de charger vos factures. Vérifiez votre connexion, puis réessayez. » |
| Partial | What worked, and a message where something is missing | The list shows; the « Totaux du mois » block says it could not be computed |
| Success | The result where the action happened, announced to screen readers | The row appears at the top of the list: « Facture F-2026-014 créée. » |

- **Two different empties**: "nothing yet" invites to create; "no result for this filter" recalls the filter and offers to clear it.
- ✗ `IF items.length = 0 THEN show icon` · ✓ `IF filterActive THEN « Aucune facture en retard. » + « Voir toutes les factures » ELSE « Aucune facture pour l'instant. » + « Créer une facture »`

## 2. Error messages

A message says **what happened**, **why** when known, and **what to do now**, in the user's words. Unknown cause (error 500): at least say what to do (« Une erreur est survenue, réessayez plus tard. »).

- ✗ « Erreur 413. » · ✗ « Une erreur est survenue. » · ✓ « Cette image pèse 14 Mo, au-delà de la limite de 10 Mo. Choisissez une image plus légère. »
- **One error per cause**: the data access module returns a code per expected situation (right refused, item gone, input refused, service unavailable), and each code has its message. The technical detail stays in the log (`qualite/clean-code.md` § 8, S11).
- **The error stays where it was born**: under the field for an input, in the block for a block, as a notification that stays until closed for an action.
- The user's input and work are **preserved**.

## 3. Perceived latency

Waiting shows only when it is noticeable: a flickering indicator feels slow.

- **Under about 300 ms**: nothing more than the button in its "in progress" state. **Beyond**: the indicator, with a text (« Envoi en cours… »). **Beyond 10 seconds**: say how far it has got (« Import : 120 lignes sur 450 »).
- **Structured content** (list, record, table): a skeleton in the shape of the content, rather than a spinner in the center.
- **Optimistic update** for an action that is reversible and almost always succeeds (tick, rename, file): the screen changes at once; on failure, it returns to the previous state and says so (« La tâche n'a pas pu être enregistrée. Réessayez. »). A payment, a message being sent or a deletion wait for the response.
- An action's trigger is inactive while it is processed, then re-enabled whatever happens.

## 4. Undo rather than confirm

A **reversible** action happens at once and offers « Annuler » for a few seconds (notification, `ui/motifs.md` § 1); confirmation is reserved for the **destructive and irreversible** action, because a confirmation at every step gets accepted unread.

- ✗ « Êtes-vous sûr ? » [OK] [Annuler] before archiving · ✓ immediate archiving, « Facture archivée. » [Annuler]
- A confirmation **names the object** and carries the action's verb on its button: « Supprimer définitivement la facture F-2026-014 ? » [Supprimer la facture] [Garder la facture].
- A deletion that can be undone (trash, deferred deletion) is a reversible action: « Annuler », without confirmation.

## 5. Forms

- **When to validate**: first on leaving a modified field, never during the first input. Once an error is shown or the form has been submitted a first time: on every keystroke, so that the error disappears as soon as the field is right. Always validate on the server too, with the same rules (S5).
- **On refused submission**: focus goes to the first field in error; a long form also shows, at the top, the list of errors, each linked to its field.
- **Nothing is lost**: input kept after a server refusal, a network cut or a step back in the journey.
- **Submit button active**: on click, the form shows what is missing. It becomes inactive only during processing, or with the reason written next to it (« Acceptez les conditions pour continuer »).
- Error message under the field, linked to it for screen readers, stating the rule (« 12 caractères au moins ») rather than « Champ invalide ».
- Submit through the **form submission** (the Enter key works); suitable field types (email, phone, date) and autofill.
- After a success: short message, form emptied, focus in the first field.

## 6. Keyboard and focus

Everything can be done with the keyboard, in screen order.

- Tab to move forward, Enter and Space to act, **Escape** to close a window, menu or panel.
- **Modal window**: on opening, focus goes into the window (its first field, or its title) and stays there; on closing, it returns to the element that opened it.
- **After an addition**, focus returns to the field; **after a deletion**, it goes to the next item (or the list); **after a screen change**, to its title.
- Successes and errors go through an always-present announcement area (polite for a success, immediate for an error), filled with text.
- Focus always visible; its look: `ui/regles-ui.md` § 7.

## 7. Real data

The screen holds up with real data.

- **0, 1, many**: the empty view (§ 1), a single item (« 1 facture », in the singular), and 1,000 items (pagination or loading in chunks, total count displayed).
- **Long texts**: an 80-character name, a word without spaces, a long email address wrap or are cut with « … », the full text staying readable (on hover, on focus, or on opening).
- **Languages**: a translation can be 30% longer than French; buttons and columns widen rather than cutting the text.
- **Dates, numbers, amounts**: formatted by the platform's locale formatting tool (`Intl` in JavaScript), which knows each language's separators, spaces and order. ✗ `montant / 100 + " €"` · ✓ `new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(montant / 100)` → « 1 234,50 € ». Relative dates when they help (« il y a 3 minutes »), full date on hover.
- The dummy data of mockups and tests contains these cases.

## 8. Interface wording

- **Button = verb + object**: « Enregistrer le projet », « Envoyer la facture », never « OK », « Valider » or « Soumettre » alone; in a confirmation, the button repeats the action (§ 4).
- **One word per thing, everywhere**: that of the glossary (`aidd_docs/memory/glossary.md`) and of « Mots de l'interface » in `docs/voix.md`; a « facture » does not become a « note » elsewhere.
- **Precise success**: « Facture envoyée à Marie Durand. » rather than « Opération réussie. »
- **Tone**: that of `docs/voix.md`; without this file, « vous » form, short sentences, clear, direct and warm tone.

## 9. Checklist (implementation and final review)

- [ ] Each view that loads data has its loading, empty, error, partial (if several sources) and success states; the empty state explains and offers the action that exists; a filter's empty state offers to clear it.
- [ ] Each error message says what happened and what to do, at the place concerned; one code per expected situation; no generic message alone.
- [ ] The user's input and work stay in place after an error.
- [ ] Waiting indicator beyond about 300 ms, skeleton for structured content, optimistic update (with rollback) for frequent reversible actions; trigger inactive during processing.
- [ ] Reversible action: « Annuler » rather than a confirmation; confirmation only for the irreversible, naming the object, with the verb on the button.
- [ ] Forms: validation on leaving the field, then live after an error or a first submission; focus on the first field in error; button inactive only during processing or with its reason written.
- [ ] Everything can be done with the keyboard; Escape closes; focus managed when windows open and close, after an addition, a deletion, a screen change; messages announced.
- [ ] Views checked with 0, 1 and many items, a very long name; dates, numbers and amounts formatted for the language.
- [ ] Buttons as verb + object; words from the glossary and `docs/voix.md`, identical on all screens; tone of `docs/voix.md`.
