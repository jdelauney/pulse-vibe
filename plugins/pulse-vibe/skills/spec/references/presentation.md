# Screen presentation (`/pulse:spec`)

Presentation is the user's decision: ask, without choosing for them.

Without a question:

- A screen with neither information nor form: « sans objet » in the « Présentation » column.
- A screen already decided in another spec: reuse its presentation.

For every other screen, one round (common rule 5; recommended answer chosen by the criteria in parentheses, with its reason in a few words):

- **Show the information**: « Comment présenter <les factures> ? » → « Un tableau, une ligne par <facture> » (many items or columns to compare) / « Des cartes » (few items, an image or a summary) / « Une liste simple » (one or two details per item).
- **Create or edit**: « Où créer ou modifier <une facture> ? » → « Sur une page à part » (long form, more than 5 fields) / « Dans une fenêtre par-dessus la liste » (short form) / « Dans un volet sur le côté » (edit while keeping the list in view) / « Directement dans la liste » (one or two fields).
- **Delete**, if the screen allows it: « Supprimer <une facture> : demander confirmation (Recommandé) » / « Supprimer tout de suite, avec la possibilité d'annuler quelques secondes ».

Write each answer in the « Présentation » column of « Ce que l'utilisateur voit et fait ». Then offer (AskUserQuestion): « Voir 2 ou 3 propositions d'écran à comparer avant de coder (Recommandé) » / « Suivre ces choix, sans maquette » (when the `CLAUDE.md` profile is on fast pace, the second is recommended). Write the answer on the spec's « Maquettes » line; « Voir » leads to `/pulse:ui maquettes US-XXX` once the spec is locked.
