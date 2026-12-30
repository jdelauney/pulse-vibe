# Keep a secret's value out of the conversation

Rule: **the value goes from the provider to the `.env` file through the user's hands, then from the file to the host through a script that displays nothing.** Work with names, never with values.

Why: everything that passes through the conversation is recorded on the computer (transcript kept 30 days by default) and sent to the model's service. A value pasted into the conversation is therefore exposed.

## The gestures, in order

| Step | Who | How |
|---|---|---|
| Prepare the line | you | `pulse-aidd secrets preparer <NOM>`: adds `NOM=` (without a value) to `.env`, creates the file if missing and checks that it stays outside Git |
| Enter the value | the user | they open `.env` in their editor, paste the value right after `=`, save, then **close the tab** (the editor may share an open file with Claude Code) |
| Secret to invent (session key, signature…) | you | `pulse-aidd secrets generer <NOM>`: writes a random value to `.env`, without displaying it |
| Check | you | `pulse-aidd secrets verifier <NOM>`: presence, copy-paste pitfalls, expected prefix, real test; no character of the value is displayed |
| Send to the host | you | `pulse-aidd secrets envoyer <NOM> --env production,preview`: the value goes through the standard input of the host's tool, never in a visible command |
| Production-specific value ("live" key, production database) | the user, then you | `pulse-aidd secrets preparer <NOM> --fichier .env.envoi`; the user pastes the value there; `pulse-aidd secrets envoyer <NOM> --env production --depuis .env.envoi --vider` (`--vider` empties the line after sending). For a variable the pack marks « propre à chaque environnement », `envoyer` from `.env` to production stops and points to this path; use `--meme-valeur` only when the user confirms that their local value is also the production one |
| Redeploy | you | `pulse-aidd secrets redeployer --env production` |

Without a stack pack able to send to the host: the user pastes the value themselves in the host's settings; guide them screen by screen, from the official documentation.

## What to do instead

- Know the variables: `pulse-aidd secrets inventaire` (names, presence, type at the host), and `.env.example`.
- Know whether a value is right: `pulse-aidd secrets verifier <NOM>`.
- Retrieve a value shown by a provider (API response, creation page): the user copies it into `.env`; run only commands whose output does not contain the value.
- Generate a secret: `pulse-aidd secrets generer`, instead of generators that display their result (`openssl rand`, `npx auth secret`…).
- A **public** identifier value (account identifier, bucket name, site address, publishable key meant for the browser) may pass through the conversation. The test: "Can someone who reads this value act in the user's place?" If so, it is a secret.

## Protections in place

- The plugin's guardrail refuses the reading of `.env` by Claude Code's tools and by commands that display a file (`cat`, `type`, `Get-Content`, `grep`…). `.env.example` stays readable.
- Claude Code's `permissions.deny` rule (`Read(./.env)`, `Read(./.env.local)`, `Read(./.env.*.local)`, `Read(./.env.envoi)` in `.claude/settings.json`) also leaves `.env.example` readable, where recipes add names. It adds a second protection: offer it when the inventory reports it missing.
- Pulse scripts read `.env` in a separate process and display only statuses.
- `.env` holds test values: a package that read it would have no access to production. `inventaire` and `verifier` report a production value there ("live" key, key reserved for production): offer the test value, production going through `.env.envoi`.
- Personal read accesses (Search Console) are stored outside the project, in the user's Pulse configuration folder: `pulse-aidd reference search-console/search-console.md`.

## If a value still ends up in the conversation

Say so immediately, without repeating it, then apply `pulse-aidd reference secrets/fuite.md`: revoke and replace the exposed value. Replacing the text of the conversation is not enough.

Sentence to give: « Cette clé est maintenant écrite dans l'historique de notre conversation. Par sécurité, on la change : c'est rapide, je vous guide. »
