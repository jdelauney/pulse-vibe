# Security checklist


Reports cite each point by its identifier. Mark a point « non concerné » when its condition (**server, database, accounts**…) is absent from the application. How to check depends on the chosen stack: read « Pile retenue », « Données et contrôle d'accès » and « Secrets et variables d'environnement » of `docs/technical.md`, and the technology's official documentation.

## S1 – Secrets out of the code
- Keys, passwords and connection strings stay out of the code and the Git history.
- The local environment file is listed in `.gitignore`. `.env.example` exists and contains only variable names (empty or dummy values).
- At the host, each secret variable is saved with type **Secret** (not readable again), with different values in production and preview for generated secrets.
- Test: `git ls-files` shows at most `.env.example` as an environment file; `pulse-aidd verifier` stays silent.
- Test: `pulse-aidd secrets historique` stays silent; `pulse-aidd secrets inventaire` reports no ⛔.

## S2 – Client-side keys (if the application calls a service with a key)
- Only **public** keys (meant by the service to be visible) appear in the code sent to the client (browser, installed application).
- Secret keys (full database access, payment, email, AI…) and the calls that need them stay in server code: never in code sent to the client, nor in a variable exposed to the client (see the chosen stack's convention in its documentation).

## S3 – Data access control (if the application has a shared database or accounts)
- Access control is checked **on the server or by database-level rules**, for each table or collection, as described in « Données et contrôle d'accès ».
- Each table or collection has explicit rules: who can read, create, modify, delete. Private data has restricted rules, never "everyone can do everything".
- Users see and modify only **their own** data, except for an authorized role (admin, manager).
- Database data is **backed up** automatically (feature of the database host), and **restoring** has been tried once; the procedure is written in « Données et contrôle d'accès » of `docs/technical.md`.
- Burglar test: signed in as « Client B », can one see or modify data of « Client A » by changing an identifier in the address or the request?

## S4 – Restricted pages and actions (if the application has accounts or roles)
- Admin pages and actions are protected **on the server or in the database** (role checked at each request); hiding a button only comes as a complement.
- `robots.txt` is public and only serves search engines: a restricted page is protected by sign-in.
- Test: open the admin page's address directly with a non-admin account.

## S5 – Input validation
- Required fields, maximum lengths and formats are checked **on the server** (server code, database constraints: not null, check, length) in addition to the interface. Without a server, validation in the interface is enough, since the data stays on the device.
- Only expected fields are accepted (allowlist).
- Database queries are **parameterized** (prepared statements, or the stack's query builder): an input always stays a value, separate from the query text.
- A return address received in a request (`next`, `redirect`, `returnTo`…) leads only to a page of the site: relative path, or allowlisted domain (otherwise: open redirect, useful for phishing).
- The server calls only expected addresses: an address supplied by the user (link preview, import) goes through a domain allowlist, and internal addresses (`localhost`, private network, `169.254.169.254`) stay out of reach (SSRF).
- Test: send an empty form, a very long text, special characters (`<script>`, `' OR 1=1 --`, emojis); add `?redirect=https://exemple.com` to the sign-in address and check that you stay on the site.

## S6 – Injection-free display (XSS)
- Data entered by a user is **displayed as text**, with the chosen technology's safe display mechanism.
- **Never** interpret HTML built from an input. Indispensable rich content is cleaned by a recognized library.
- Test: create an item titled `<img src=x onerror=alert(1)>` and check that it displays as text.

## S7 – Files (if the application stores uploaded files)
- Storage spaces holding private documents are **private**. Downloads use **temporary links** (signed, time-limited).
- The type and size of uploaded files are checked on the server.
- Test: copy a download link, sign out, open it in private browsing.

## S8 – Dependencies
- Each library is known, exists under that exact name (checked in its official documentation or registry), and its **version is pinned** (a precise number rather than "latest version").
- If the stack's dependency manager produces a **lockfile**, it is versioned in Git.
- The stack's **vulnerability audit tool** (see its documentation) reports zero critical or high vulnerability.
- Each library is really useful and loaded from an official source.

## S9 – Personal data
- Only **necessary** data is collected (minimization).
- A privacy notice explains what data is collected, why, where it is hosted, and how to request its deletion (template: `pulse-aidd modele confidentialite.md`).
- A person's data can be deleted on request.
- Development and prompts use only fictitious personal data.

## S10 – Abuse and costs
- Public forms are protected against spam (invisible honeypot field, rate limit, or confirmation).
- Features that cost money (email, AI, SMS) are protected against looped triggering by a stranger (server-side rate limiting).
- Sensitive operations avoid duplicates (same operation saved twice, double payment) through a uniqueness constraint in the database.

## S11 – Error messages
- Errors shown to users are understandable; internal detail (key, database query, file path) stays on the server.
- Logs are free of personal data and tokens.

## S12 – Security headers (if the application is served over the web)
- The site sends security headers (CSP, HSTS, X-Frame-Options or `frame-ancestors`, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, Cross-Origin-Opener-Policy), configured where the chosen stack allows it: see `/pulse:security entetes`.

## S13 – CSRF, sessions and cookies (if the application has accounts or actions that modify data)
- Each action that modifies data checks the request's origin: anti-CSRF token, or `Origin` header check by the framework (see its documentation). A `GET` request leaves data intact.
- Session cookies carry `HttpOnly`, `Secure` and `SameSite` (`Lax` or `Strict`), with a limited lifetime.
- The session expires after a period of inactivity, changes identifier at sign-in, and becomes unusable on the server at sign-out.
- A received webhook (payment, external service) is accepted only after checking its **signature** with the secret supplied by the service.
- Test: sign out, go back with the browser, then reload: the private page asks for sign-in again.

---

## Burglar sheet (manual tests, no technical skill needed)

Adapted to the project by `/pulse:security`, in French as below. Each test is ticked ✅ (protected) or ❌ (flaw).

1. **Sans être connecté** : en navigation privée, ouvrez chaque page de l'appli. Voyez-vous des données ?
2. **Changer de compte** : connectez-vous avec le compte test « Client B ». Voyez-vous une donnée du « Client A », y compris en changeant un numéro dans l'adresse ?
3. **Action interdite** : avec un compte simple, essayez une action réservée (page admin, modification, suppression).
4. **Secrets** : sur le dépôt en ligne, ouvrez les fichiers du projet. Voyez-vous une clé, un mot de passe ou un fichier d'environnement ?
5. **Formulaire malmené** : envoyez un formulaire vide, un texte énorme, et `<img src=x onerror=alert(1)>`.
6. **Doublon** : essayez de faire deux fois la même chose en même temps (enregistrer deux fois la même opération, payer deux fois).
7. **Déconnexion** : déconnectez-vous, revenez en arrière avec le navigateur, puis rechargez la page. Voyez-vous encore vos données ?
