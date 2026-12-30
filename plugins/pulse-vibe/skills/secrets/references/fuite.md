# React to a key leak

Follow **the order of the steps** below. Absolute priority, step 2: revoke the key at its provider.

Image to give: « Une clé d'API, c'est la clé de votre local. Si elle est perdue, on change la serrure, puis on donne la nouvelle clé aux bonnes personnes. Effacer la photo de la clé ne change pas la serrure. »

## When it is a leak

The key is **exposed** when it was:

| Seen where | Exposure |
|---|---|
| in a **public** repository, or reported by an alert (GitHub, the provider) | certain: robots read public repositories within minutes |
| pasted in the conversation with an AI | certain: it is saved in the transcript and sent to the model's service |
| on screen during a share, a video, a sent capture | probable |
| in an email, a messaging app, a shared document | probable |
| in a **private** repository | possible: every person and integration with access may have read it, and a repository can become public later |

In all these cases, and when in doubt: revoke and replace.

## The steps

1. **Identify** (one question at a time). Short, calm first message that gives action no. 1 immediately (within the first 30 seconds). Example: « On s'en occupe tout de suite. Première chose : rendre l'ancienne clé inutilisable chez le fournisseur. Je vous guide. » Then a single question: which key (menu taken from `pulse-aidd secrets inventaire`, with « Je ne sais pas laquelle »). If the user does not know: look for traces with `pulse-aidd secrets historique`, and ask where it was exposed (table above). Refer to a key pasted in this conversation by its provider, without repeating it.
2. **Revoke first**, at the provider, with the exact path from the pack's sheet (`pulse-aidd pile secrets fiche <NOM>`, or the official documentation) and the **immediate** setting (no grace period after a leak). Announce the interruption: « Votre site ne pourra plus <payer / envoyer d'e-mails / lire la base> pendant quelques minutes. C'est voulu : cela ferme la porte. » Wait for the user's « C'est fait » before moving on to the replacement.
3. **Replace**: generate a secret invented by the project with `pulse-aidd secrets generer <NOM>` without `--versionne` (or with `--seul`), so that the old value no longer opens anything; new value in `.env` (actions of `secrets/sans-conversation.md`), `pulse-aidd secrets verifier <NOM>`, send to the host (`pulse-aidd secrets envoyer`), **redeployment** (`pulse-aidd secrets redeployer`), verification in production (`pulse-aidd sonder` and the test of the feature concerned).
4. **Cut off what stays open**: a changed database password leaves already open connections active until the database restarts; a changed session key leaves the sessions in the database. The pack's sheet says what to do for each variable.
5. **Look for traces of use**: the provider's logs over the whole exposure period (requests, sends, sign-ins, spending), the host's activity. Record each place checked and its result.
6. **Clean the source**: remove the key from the file (normal commit), delete the message or capture. Leave the Git history as is: a revoked key is useless. Rewriting the history remains the user's choice, to be done with a competent person (rewriting breaks existing copies and protects nothing without revocation).
7. **Personal data**: three closed questions, one at a time (next section). Pulse informs; the user decides.
8. **Write the incident journal** `docs/incidents/<AAAA-MM-JJ>-<sujet>.md` (`pulse-aidd modele secrets/incident.md`) and the rotation journal line: `pulse-aidd secrets journal <NOM> fuite --revoquee <date> --production oui`.
9. **Prevent a recurrence**: one sentence on the cause, then the missing protections (`deny` rule on `.env`, type Secret at the host, key with restricted rights, two-factor authentication on the provider account), and `/pulse:security` if there is no recent audit.

## Personal data: inform, without deciding for the user

The three questions:
1. Did the key give access to people's data (database, uploaded files, customers of a payment service, address book of an email service)?
2. Was the exposure public?
3. Is there any sign of use by a third party?

Information to give (general information, not legal advice):

- An exposed key is not, by itself, a data breach. It becomes one when unauthorized access to the data cannot be ruled out.
- **European Union (GDPR, « RGPD »)**: document every personal data breach in an internal register (the incident journal serves as one). When it presents a risk to people, notify the data protection authority (the CNIL in France) as soon as possible, if possible within 72 hours of becoming aware of it; inform the people concerned when the risk is high. The CNIL advises notifying when in doubt. Online service: https://notifications.cnil.fr/notifications/
- **Switzerland (« nLPD », art. 24)**: report to the Federal Commissioner (« PFPDT ») as soon as possible when the breach is likely to entail a high risk for people.
- Elsewhere: the country's data protection authority.
- The decision belongs to the person responsible for the processing, who may seek advice. Record it in the incident journal: what, by whom, when and why.

## Where to look for traces, by type of service

| Service | Where to look |
|---|---|
| Payment | API request log per key, unusual payments and refunds |
| Database | connection and query metrics, activity peaks, roles created |
| Email | send log, volumes, bounces, spam complaints |
| File storage | read and write metrics, objects added or deleted |
| Host | account activity log, unknown deployments, changed variables |
| Git repository | accesses, deploy keys, integrations added |

The pack's sheet gives the exact path at each provider of the stack.
