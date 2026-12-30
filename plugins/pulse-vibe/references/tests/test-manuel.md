# Manual test

The user performs the manual test in the application, as an end user. It is **always due**, even when automated tests exist.

## 1. Prepare the sheet

The sheet, written in French for a non-developer, is followed step by step, with nothing to guess.

- **One sheet per task**, written in a file next to the spec: `aidd_docs/tasks/<epic>/SMOKE-TEST-US-XXX-<Tâche>-<titre-de-la-tache>.md` (task title in lowercase, without accents, words joined by hyphens; ex. `SMOKE-TEST-US-003-T4-creer-une-tache.md`), from the template `pulse-aidd modele smoke-test.md`. A new test after a fix rewrites the same sheet. For a grouped test (end of the US), a single complete sheet: `SMOKE-TEST-US-XXX-<nom>.md`.
- **Only gestures in the application**: open a page, click, type, choose, look. The assistant runs the automatic checks (§ 4): the sheet gives their result in one line, and never asks to type a command.
- **Observed facts**: the checks cited really ran, with their result (otherwise « aucun contrôle automatique lancé » and the reason); the address is the one displayed at startup (`localhost:3000` for Next.js, `localhost:1420` for Tauri); the start command comes from « Commandes du projet ».
- **Each gesture is precise**: where the element is (« en haut à droite », « sous le titre »), its exact text in bold (**Enregistrer**), what to type, word for word, with realistic fictitious data (« tapez : `Acheter du pain` »). Explain an unavoidable technical term in a few words.
- **Each step says what should be seen**, concretely (text, color, place on screen), with a checkbox: « Cliquez sur **Enregistrer** sans remplir le titre : un message rouge « Le titre est obligatoire » apparaît sous le champ. »
- **« Avant de commencer »** says how to open the application: the assistant starts it itself in the background (« lancer en local » command of « Commandes du projet ») before giving the sheet, gives the exact address to type in the browser, and stops it after the user's answer. For a later rereading, the sheet also gives the gestures to start the application oneself, with the exact command, and to stop it. Then the fictitious account to use, and what to have at hand.
- **Explain every technical gesture** with the sentences of `pulse-aidd reference gestes.md#4` (private browsing, phone size, browser console…): « Navigation privée » alone is not enough, the sheet says how to open it.
- The cases come from the task's acceptance criteria (those the assistant could not prove first), the four states (`qualite/composants.md`) and the refused cases; keep the useful headings among those of § 2.

## 2. Example sheet: create, view, edit, delete

### Créer
- [ ] Le formulaire s'ouvre.
- [ ] Tous les champs se remplissent.
- [ ] Une saisie invalide affiche un message à côté du champ concerné.
- [ ] Un champ obligatoire vide empêche l'enregistrement.
- [ ] Un message confirme l'enregistrement.
- [ ] L'application mène à la bonne page après l'enregistrement (si prévu).
- [ ] Le nouvel élément apparaît dans la liste.

### Consulter
- [ ] La liste s'affiche correctement.
- [ ] Chaque élément est visible.
- [ ] La page de détail montre toutes les informations.
- [ ] Un indicateur de chargement apparaît pendant l'attente.
- [ ] Sans aucun élément, un message explique que la liste est vide et propose quoi faire.

### Modifier
- [ ] Le formulaire s'ouvre avec les valeurs actuelles.
- [ ] Les changements s'enregistrent.
- [ ] Une saisie invalide est refusée avec un message.
- [ ] Un message confirme la modification.
- [ ] Les nouvelles valeurs s'affichent.

### Supprimer
- [ ] Une confirmation est demandée avant de supprimer.
- [ ] La suppression fonctionne.
- [ ] Un message confirme la suppression.
- [ ] L'élément disparaît de la liste.

### Erreurs
- [ ] Sans connexion internet, un message clair s'affiche et rien ne se perd.
- [ ] Une erreur du serveur affiche un message compréhensible.
- [ ] Les erreurs de saisie s'affichent à côté des champs.
- [ ] Les notifications de succès apparaissent puis disparaissent ; une notification d'erreur reste jusqu'à ce que vous la fermiez.

### Affichage
- [ ] Sur téléphone, tout est lisible et utilisable.
- [ ] Sur tablette, tout est lisible et utilisable.
- [ ] Sur ordinateur, la mise en page est correcte.
- [ ] Le mode sombre fonctionne (si prévu).
- [ ] Un indicateur de chargement apparaît pendant les actions.
- [ ] Les boutons sont désactivés pendant un envoi (pas de double clic).

### Rapidité et propreté
- [ ] La page s'affiche en moins de 2 secondes.
- [ ] La console du navigateur ne montre ni erreur ni avertissement.
- [ ] Les interactions sont fluides.

## 3. Browser check by the assistant

For a feature that changes the interface a lot, the assistant can, with a browser automation tool, make a first pass before the user:

1. Open the feature.
2. Follow the journeys of the sheet.
3. Try the edge cases and refused cases.
4. Check the display at several screen sizes.
5. Check basic accessibility: keyboard navigation, names of buttons and fields.

This pass does not replace the user's test.

## 4. Expected result before validating

The assistant (implementer, verifier, test-runner) runs the automatic checks (« Commandes du projet » of `docs/technical.md`) and notes their result in the review report and at the top of the sheet. The user only does the sheet.

| Check | Expected |
|---|---|
| Formatting | Applied automatically |
| Lint | 0 errors |
| Types | 0 errors |
| Automated tests | All green |
| Test sheet (by the user) | All boxes checked, or each deviation noted and handled |
