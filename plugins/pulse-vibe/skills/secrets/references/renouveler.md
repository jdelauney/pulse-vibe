# `/pulse:secrets renouveler <NOM>`

The old value stays valid until the new one is proven to work in production.

1. **Read the variable's sheet**: effect of the renewal, grace period, value shown only once, linked variables, test. Summarize it in three lines for the user. If the sheet says the provider has no grace period: announce a short interruption, suggest an off-peak time, prepare everything beforehand (host page open, commands ready), then proceed without a pause.
2. **Create the new value alongside the old one**:
   - provider's secret: the user creates the new key while keeping the old one active (grace period, second key, new identifier), following the sheet's exact path; if the value is shown only once, they keep the tab open until step 3;
   - secret invented by the project: `pulse-aidd secrets generer <NOM>`; with a versioned form provided for by the sheet (`--versionne`), the old value stays readable during the transition.
3. **Entry**: `pulse-aidd secrets preparer <NOM>` (or `--fichier .env.envoi` for a production-only value), entered by the user in their editor, tab closed, then `pulse-aidd secrets verifier <NOM>` (same `--fichier`). Fix a ❌ before going further. Handle linked variables together, through the same steps.
4. **Send** to the host: `pulse-aidd secrets envoyer <NOM> --env production,preview` (with `--depuis .env.envoi --vider` for a production-only value). Generated secret: one value per environment, with `pulse-aidd secrets generer <NOM> --envoyer production,preview`. An incomplete send stops the rotation: rerun it until complete, before any revocation. A « ✋ » line (host that cannot receive sends, such as a server): nothing was sent; give the user the displayed procedure, then wait for their confirmation.
5. **Redeploy**: `pulse-aidd secrets redeployer --env production` (and `preview` if the sheet advises it). Explain: « Le site en ligne garde l'ancienne valeur tant qu'il n'est pas reconstruit. »
6. **Verify in production**: `pulse-aidd sonder <adresse du site>` (« Adresses » section of `CLAUDE.md`), then the sheet's functional test, done by the user (signing in, a test payment, an email, a file upload). Ask for the result (AskUserQuestion: « Ça marche ✅ » / « Ça ne marche pas ❌ » / « Je ne sais pas comment tester »). A ❌: the old value is still active, nothing is broken; find the cause before going further.
7. **Revoke the old value**, only after the ✅ of step 6: the sheet's exact path (or let the chosen grace period expire). Versioned form: remove the old version when the sheet says (`pulse-aidd secrets elaguer <NOM>`, send, redeployment).
8. **Journal**: `pulse-aidd secrets journal <NOM> <raison> --revoquee <AAAA-MM-JJ> --production oui`; complete `docs/secrets.md` if the variable is missing from it.
