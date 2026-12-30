### 14. Adapt the skip link test

The skip link's text now comes from the message `Accessibilite.allerAuContenu`. In `e2e/accueil.spec.ts`, the test « le lien d'évitement est le premier arrêt au clavier » looks for `Aller au contenu`: nothing to change while the test browser is in French (step 13). If the test language or this message changes: put the new text in the test.

