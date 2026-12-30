### 1. The variable `FORMULAIRE_SECRET`

Make the three additions of the section "Environment variables": `src/config/env.ts`, `.env.example`, and `FORMULAIRE_SECRET: "x".repeat(32),` in `VARIABLES_VALIDES` of `tests/helpers/env-de-test.ts`. Generate the value in `.env`: `pulse-aidd secrets generer FORMULAIRE_SECRET`. Run `npm test`.

