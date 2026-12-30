# Quick security check (`/pulse:security rapide`)

Read-only, about 2 minutes: an overview, the full audit (`/pulse:security`) remains the reference.

Before starting, read « Pile retenue », « Commandes du projet », « Données et contrôle d'accès » and « Secrets et variables d'environnement » of `docs/technical.md`. If this file does not exist, observe the project (configuration files, declared dependencies) and keep to what is visible there. Use the tools of the chosen stack, each command verified in their official documentation.

Each check gives a status: ✅ good · ⚠️ to improve · ⛔ to fix right away · — not applicable (for example no server, no database, no accounts).

## 1. Dependencies

- If the stack has a vulnerability audit tool (see its documentation), run it, excluding development dependencies if possible → number of vulnerabilities by severity. ⛔ if critical or high. Proposed fix: the targeted update recommended by the tool; a forced fix that changes the major version only with the user's approval (it can break the app).
- The version lock file, if the tool produces one, is versioned. ⚠️ otherwise.
- Libraries loaded from an external address: each address pins a version. ⚠️ if "latest version" or unversioned.

## 2. Sensitive files

- `git ls-files | grep -E "(^|/)\.env($|\.)" | grep -v -E "\.env\.(example|sample|template)$"` → ⛔ if an environment file is tracked by Git. If the stack uses another environment file name (see « Secrets et variables d'environnement »), look for it too.
- `.gitignore` contains the local environment file and its variants, and ideally `*.pem`, `*.key`. ⚠️ otherwise.
- `git ls-files | grep -E "\.(pem|key|p12|pfx)$"` → ⛔ if found.

## 3. Secrets in the code

- `pulse-aidd verifier` (key formats of many providers, passwords in a database address…). ⛔ on any result.
- Variables exposed to the client: if the stack has a convention that makes a variable visible client-side (prefix, public configuration file; see its documentation), look for those whose name suggests a secret, for example `git grep -n -o -E "<préfixe public>[A-Z_]*(SECRET|SERVICE|PRIVATE|PASSWORD)"` (`-o`: the name alone, without the value). ⛔ if found.
- Pattern search in the client code: `git grep -n -i -o -E "secret|private.?key|password\s*[:=]"` (`-o`: the word found and its line, without the value), then examine each line listed. ⛔ if a real secret value goes to the client: refer to it by its file and line, without copying the value, and apply `pulse-aidd reference secrets/fuite.md` at once.

## 4. Input validation

- Each input is checked server-side (types, lengths, formats, field allowlist), in addition to the interface.
- Without a server (data kept on the device): the forms have checks in the interface (required, maximum length, type).
- With a server: list each server entry point actually present and check that it validates its input; check the database constraints (not null, check, length) if the schema is in the repository. ⚠️ per entry point or table without validation.

## 5. Security headers

- Find where the chosen stack configures the headers (server, host or framework configuration, per its documentation and « Hébergement et mise en ligne »).
- Expected: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options` (or `frame-ancestors` in the CSP), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`. ⚠️ per missing header → suggest `/pulse:security entetes`.
- If the site is online: `pulse-aidd sonder <adresse> --entetes` confirms what is actually sent.

## 6. Sign-in and rights

- Without accounts or shared data: —.
- Otherwise: the access control described in « Données et contrôle d'accès » is checked server-side or by database-level rules, for each table or collection; restricted rules on private data, never "everyone can do everything"; admin pages and actions protected server-side (hiding a button is only a complement). ⛔ otherwise.

## 7. Rate limiting

- Applies only if an entry point **costs** or **exposes**: email sending, AI, payment, sign-in, public form.
- `git grep -n -i -E "rate.?limit|ratelimit|too.?many.?requests|429"` in the server code, or an equivalent setting at the host or service. ⚠️ per entry point concerned without limiting (see the "Code security" quality reference, `pulse-aidd qualite securite`).

## Report (display it, do not write a file)

```
🛡️ Contrôle rapide – <projet> (pile : <résumé de « Pile retenue »>) – <date>
Score : <n>/10   (10 − 2 par ⛔ − 1 par ⚠️, minimum 0)

| Contrôle | Statut | Détail |
|---|---|---|
| Dépendances | ✅/⚠️/⛔/— | … |
| Fichiers sensibles | | |
| Secrets dans le code | | |
| Validation des saisies | | |
| En-têtes de sécurité | | |
| Connexion et droits | | |
| Limitation des appels | | |

⛔ À corriger tout de suite : <action à l'infinitif> …
⚠️ À améliorer : …
```

Then suggest: fixing the ⛔ now (« Recommandé »), `/pulse:security entetes` if headers are missing, or the full audit `/pulse:security`.
