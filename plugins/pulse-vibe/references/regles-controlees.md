# The project's checked rules

A project convention that a simple code search can verify carries its **check**, verified at every commit, at the end of its line in « Conventions propres au projet » of `technical.md`:

```
- Les montants s'écrivent en centimes. — Contrôle : interdit `parseFloat(` dans `src/prix/`
- Chaque page déclare son titre. — Contrôle : obligatoire `/export const metadata\b/` dans `app/**/page.tsx`
```

- **`interdit`**: no file in the scope contains the pattern; **`obligatoire`**: every file in the scope contains it.
- The pattern is text searched as is, or an expression between `/…/`. The scope is a folder (`src/prix/`), a file, or a path pattern (`*.ts`, `app/**/page.tsx`); separate several scopes with commas.
- **`sauf`**: a scope exempt from the rule, after the checked scope, with the same forms, commas and backticks; a single `sauf` clause per rule:

```
- Couleurs en variables. — Contrôle : interdit `/#[0-9a-fA-F]{3,8}\b/` dans `*.css` sauf `app/globals.css`
```

- `pulse-aidd verifier`, the check before each commit and the automatic online verification then refuse a file that breaks the rule, citing it; the end-of-turn check covers the files written during the turn.
- Offer a check, with its exact line, only if the pattern cannot hit legitimate code; otherwise, the rule stays an instruction (catalog: `controles-proposes.md`).
