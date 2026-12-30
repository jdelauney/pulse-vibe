# Code security

How to write the points S1 to S13 (`references/checklist-securite.md`) in code. Location of the data, read and write rights, where they are checked: « Données et contrôle d'accès » of `docs/technical.md`. Exact API of the chosen technology (validation, session, authentication): official documentation, every time.

## Guiding principle

**"If it is not forbidden on the server, it is allowed."**

- Everything that runs on the user's side (browser, installed application) is bypassed with one forged request: required field, disabled button, hidden field, client-side validation, masked screen. It is a comfort, **never a barrier**.
- The real barriers are **the server code** (checks before any action, secrets read from the environment) and **the database** (constraints, access rules).
- Any entry point that accepts a request is **public**, even if called only from a protected screen: each one does its own checks.

## When to apply what

| Entry point | Examples | Required protections | Points |
|---|---|---|---|
| Public form without account | contact, newsletter, request | Goes through server code; client **and** server validation; honeypot field + minimum delay; rate limit; origin checked; neutral response; minimal data | S5, S9, S10, S11 |
| Sign-in / sign-up | account creation, sign-in, forgotten password | Delegated to a proven authentication provider or a recognized library; minimum length; generic messages; rate limit; anti-bot if abused | S1, S5, S10, S11 |
| Authenticated form | profile, account-linked input | Identity taken from the verified session; access control on each read and write; access rules in the database if it allows them; server validation | S3, S4, S5 |
| Entry point that costs money | email, AI, payment, SMS | Server code only (secret key); origin checked; **reliable** rate limit (shared storage); verified user if possible; uniqueness constraint against duplicates | S2, S10, S11 |
| File upload | attachment, profile photo, document | Type and size checked on the server; private storage; temporary links | S7 |
| Whole site | all pages | Security headers | S12 |
| Application with accounts or actions that modify data | sign-in, actions, webhooks | Request origin checked (CSRF), protected session cookies, session that expires, webhook signature | S13 |

## 1. Server validation by allowlist (S5)

Refuse what is empty, too long, of the wrong type or malformed, on the server, **before** any saving or sending.

- **Field allowlist**: read only the expected fields, one by one; an unexpected field (`role`, `isAdmin`, `userId`, `price`) is ignored.
- **Type**: string, or finite number within a range.
- Minimum and maximum **length**, after trimming leading and trailing spaces; **format** (email, phone, date, identifier, value from a closed list); **total request size** bounded.
- Each field's rules fit in a table (`RULES = { email: { required: true, max: 254, format: EMAIL }, … }`) read by a single validation function, which returns the cleaned data or a simple message (« Merci de remplir tous les champs obligatoires. », « Un des champs est trop long. »); an optional field left empty skips the format check.
- If the database allows it, double with constraints (not null, length, format, uniqueness).

Inputs such as `<script>` or `' OR 1=1 --` are saved **as is**: protection comes from parameterized queries (never concatenate an input into a query's text) and from display as text (section 11).

## 2. Access control on each read and write (S3, S4)

- **Identity comes from the server**: from the verified session or token (`user = verifiedSession(request)`), never from an identifier, role or field sent by the client (parameter, hidden field, request body).
- **Each** read and **each** write checks the right to act on **this** data: ownership ("is this row theirs?") and role ("can they do this action?"). Read the role **from the database**, based on the verified identity.
- Redirecting signed-out visitors protects **only the page**: each entry point checks its own actions.
- Responses: not signed in → 401; signed in without the right → 403 (or 404 to conceal a resource's existence).

## 3. Access rules at data level

If the chosen database allows it (row-level rules, access policies, filtered views), **enable them on each** exposed **table**, with explicit rules: who can read, create, modify, delete. A user sees and modifies only their own rows, except for an authorized role. A table without rules stays closed to the public key.

## 4. Honeypot field and minimum delay (S10)

**Honeypot field**: invisible to humans and assistive technologies, excluded from tabbing and autofill, placed off-screen (some bots detect a hidden-type field or suppressed display). Its name evokes no field that the browser or a password manager fills by itself (name, company, address, email, phone).

**Minimum delay**: the server knows when the form was opened, preferably through a **token signed by the server** at opening (timestamp + form name + HMAC signature), which the browser cannot forge; failing that, a duration measured on the client (clocks differ), which can be forged. A submission in under 2 to 3 seconds, or an unreadable value, signals a probable bot.

Bot detected: request dropped, honeypot value discarded without being saved, refusal logged. Response: a **neutral message that says what to do** (« Rechargez la page et réessayez. »), a way out for a user whose browser filled the honeypot, or **a fake success**. These two measures stop only naive bots: combine them with the rate limit.

## 5. Rate limiting (S10)

Counting key: `action + IP address` for a visitor, `action + identifier` for a signed-in user.

- **In-memory counter**: specific to each server instance, reset at each restart; sufficient only for a modest public form.
- **Reliable version**, mandatory for an entry point that costs money: **shared storage** (database table, shared cache), counter incremented **atomically** within a time window, accessible only by server code. If the storage fails: **refuse**, as a precaution.
- Limits offered by the hosting platform or the authentication provider: check their documentation before relying on them.
- Reasonable thresholds (for example 5 submissions per 10 minutes for a contact form): several people can share an IP.
- IPs are personal data (S9): automatic purge, mention in the privacy page, never in the logs.

## 6. Request origin and CSRF (S4, S10)

A request that **modifies** something (creation, modification, deletion, sending) uses a write method; `GET` only serves to consult.

- **Cookie authentication** (sent automatically by the browser): real CSRF risk. Check the request's origin (origin header compared with the list of allowed addresses) **and** use the chosen technology's built-in CSRF protection as is if it exists; otherwise, an anti-CSRF token.
- **Token sent explicitly** in a header by the client code: low CSRF risk; still check the origin for public forms and entry points that cost money.
- List of allowed addresses in an environment variable (production, local, previews).
- A service-to-service call (a provider's notification) has no origin: verify it by the provider's **signature**, per its documentation.
- Cross-origin sharing headers: the precise list of allowed origins, never "all origins".
- This check blocks only third-party sites: a command-line tool forges the origin.

## 7. Passwords and authentication (S1, S5, S11)

- **Delegate** to a proven authentication provider or a recognized library (chosen in « Pile retenue »): account creation, sign-in, reset, sessions. If none is chosen, go back to `/pulse:tech` before coding sign-in.
- **Never** store a password in clear text, use homemade hashing, or put a password in a log or a response.
- **Length over complexity**: at least 12 characters, bounded maximum, no "3 capitals, 2 digits" rule. Same value in the provider's settings and in the form.
- **Generic messages**: « Email ou mot de passe incorrect. »; for the reset, whether or not an account exists: « Si un compte existe pour cette adresse, un email vient d'être envoyé. »
- Redirect addresses after sign-in or reset are declared in the provider's settings, never taken as is from the request.

## 8. Anti-bot (S10)

Rely on these measures, in order, never on a computation imposed on the browser or a homemade challenge:

1. Honeypot field + minimum delay + rate limit: enough in most cases.
2. If spam persists, after the user's agreement: a recognized **challenge service**, whose response is **verified on the server** with the secret key, per its documentation.
3. If the authentication provider offers built-in anti-bot protection, enable it for sign-in and sign-up.

A third-party service receives technical data about the visitor: cite it in the privacy page (S9).

## 9. Secrets (S1, S2)

- Secrets (API keys, database administration keys, connection strings) are read **on the server only**, from **environment variables**, outside the code and the history, declared without a value in the example file; names and where to enter them: « Secrets et variables d'environnement » of `docs/technical.md`.
- Only values that are **public by nature** (a service's address, an explicitly public key) may reach the client or a variable exposed to it.
- Server code checks at the start of each entry point that the needed configuration is present; otherwise: log without detail, 500 response.

## 10. Responses, HTTP codes and log (S11, S9)

| Code | When | Message displayed |
|---|---|---|
| Neutral 200, or 400 | Bot detected (honeypot field, delay) | Same message as success, or « Rechargez la page et réessayez. » |
| 400 | Validation failed, unreadable body | Simple message from the validation |
| 401 | No session or invalid session | « Merci de vous reconnecter. » |
| 403 | Origin refused, insufficient right | « Action non autorisée. » |
| 405 | Unexpected method (with the list of allowed methods) | « Méthode non autorisée. » |
| 429 | Rate limit reached | « Trop de tentatives, réessayez dans quelques minutes. » |
| 500 | Missing configuration, service failure, unexpected error | « Une erreur est survenue, réessayez plus tard. » |

- **A response contains only the planned message**: raw message of a service, database query, call stack, file path, environment variable name and key stay on the server.
- **Minimal log**: an action prefix and a code (`"contact: envoi échoué", statut`). No email, name, message, token or IP.

## 11. Display without injection (S6)

- All data entered or coming from the database is displayed **as text**, through the normal escaping mechanism of the chosen technology.
- **Never** build markup by joining an input into a string, nor insert raw markup that bypasses escaping. If rich content is essential, clean it with a recognized library, after agreement.
- An address supplied by a user becomes a link only after its scheme is checked (`https:`).
- Email subject and headers are fixed values in the code, never built with an input (header injection).


## 12. File upload (S7)

- Check **on the server** the real type (from the content, beyond the extension and the type declared by the client) and the **maximum size**.
- Rename the stored file (generated identifier); never reuse the supplied name as a path.
- **Private storage** for any personal document; download through **temporary links** generated after access control.

## 13. Skeleton of a secured entry point

Example: public contact form that triggers an email. Order of the checks: the cheapest first, the action last.

```
CONSTANT SERVER_ERROR = "Une erreur est survenue, réessayez plus tard."
CONSTANT SUCCESS      = "Merci, votre message a bien été envoyé."

function handleContact(request):
  IF a required variable is missing THEN log("contact: configuration manquante"); RETURN response(500, SERVER_ERROR)
  IF request.method ≠ WRITE THEN RETURN response(405, "Méthode non autorisée.")
  IF request.origin ∉ ALLOWED_ORIGINS THEN RETURN response(403, "Action non autorisée.")
  // Rate limit (shared storage for an entry point that costs money)
  result = hitRateLimit("contact:" + visitorIp(request), max = 5, window = 600)
  IF result = failure THEN RETURN response(500, SERVER_ERROR)
  IF result = refused THEN RETURN response(429, "Trop de tentatives, réessayez dans quelques minutes.")
  // Anti-bot: honeypot field and minimum delay → neutral success, nothing is done
  IF honeypotFilled(request.body) OR sentTooFast(request.body) THEN RETURN response(200, SUCCESS)
  { data, error } = validate(request.body, RULES)
  IF error THEN RETURN response(400, error)
  // Access control (if the form is restricted: identity taken from the verified session)
  // Action, with the secret key read on the server
  TRY sendEmail(subject = "Nouveau message du site", text = data)   // fixed subject
  ON ERROR: log("contact: envoi échoué", code); RETURN response(500, SERVER_ERROR)
  RETURN response(200, SUCCESS)
```

## 14. Checklist before delivering

- [ ] Secrets on the server only, in environment variables declared without a value in the example file (S1).
- [ ] No secret key in the code sent to the client; calls that need one go through the server (S2).
- [ ] Access rules active on each table if the database allows it; « Client B » does not see the data of « Client A » (S3).
- [ ] Each restricted action checks identity (taken from the session) and role (read from the database) on the server; no identifier or role accepted from the client (S4).
- [ ] Each client-side check has its server-side equivalent, on a field allowlist; parameterized queries (S5).
- [ ] Inputs displayed as text, never inserted as markup (S6).
- [ ] Files: type and size checked on the server, private storage, temporary links (S7).
- [ ] Security libraries recognized, existing, version pinned, added with agreement (S8).
- [ ] Minimal data; stored IPs purged; third-party services cited in the privacy page (S9).
- [ ] Public form: honeypot field + minimum delay + rate limit; entry point that costs money: reliable limit in shared storage, uniqueness constraint against duplicates (S10).
- [ ] Correct HTTP codes, generic messages, no internal detail, no log of personal data, tokens or IPs (S11).
- [ ] Security headers in place: see `/pulse:security entetes` (S12).
- [ ] Modifying actions: origin checked (CSRF), cookies `HttpOnly` `Secure` `SameSite`, session that expires and closes on the server, webhook signature verified (S13).
- [ ] Tested "as a burglar": empty form, huge text, `<img src=x onerror=alert(1)>`, ten rapid submissions, direct call to the entry point without going through the interface, restricted action called while signed out.
