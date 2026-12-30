# Fix a problem on the live site

For `/pulse:fix en-ligne`, or a problem described on the published site (« le site ne s'ouvre plus », uptime probe alert). With a stack pack, run `pulse-aidd pile contexte fix-en-ligne`: its instructions apply at each stage. A key leak follows `/pulse:secrets fuite`, not this reference.

Say first: « Le site en ligne a un problème. On regarde d'abord ce qui se passe, on remet le site en état si besoin, puis on corrige la cause tranquillement. »

## 1. Observe

1. The site's address: « Site en ligne » line of `CLAUDE.md`. Run `pulse-aidd sonder <adresse>`, then on the monitored address of the « Surveillance » line of `docs/technical.md`, if any: does the site respond, with which code?
2. Since when: compare what the user or the probe says with the date of the last go-live (`git log -1 --format=%ci origin/main`, or the host's log).
3. The errors: guide the user to the host's logs (the pack's instructions, otherwise its documentation) and have them copy the error line or the reference shown on screen. Do it right away: logs are kept for a short time. The user pastes the message, never a key's value.

Summarize in two sentences: what does not work, and since when.

## 2. Contain

Problem that appeared right after the last go-live and prevents using the site (page that no longer opens, login impossible, payment failing): first propose (AskUserQuestion) « Revenir à la version d'avant, le temps de corriger (Recommandé) » / « Corriger directement ». The rollback follows the « Retour arrière » section of `docs/technical.md`, already tried with `/pulse:deploy production`; then check that the site responds (`pulse-aidd sonder`). Restore data only if a migration or a write damaged them, and with the user's explicit agreement.

Minor problem (a text, a secondary page): straight to stage 3.

## 3. Fix

Follow steps 2 to 5 of `/pulse:fix` locally, with fictitious data, test included. A cause specific to production (variable missing or different at the host, third-party service down, free plan limit reached) is settled at the host or the service, guided step by step, without changing the code.

Change too wide (a behavior, several screens): note it as a request, `/pulse:spirc <US-XXX> "<demande>"`, and make here only the smallest change that restores the site.

## 4. Check online

Commit and send the fix (commit step, Claude Code's authorization for the push), wait for the go-live (host's log), then:

- `pulse-aidd sonder <adresse>`: the site responds as before;
- the user redoes online what failed, with a test account: « Est-ce que ça fonctionne maintenant ? »;
- after a rollback at stage 2: restore automatic go-live (the pack's or host's instructions), and check it.

## 5. Retain

- Write the record `docs/incidents/<AAAA-MM-JJ>-<sujet>.md` from `pulse-aidd modele fix/incident.md`, shown to the user before being committed with the fix.
- A finished task of a plan is at fault: the « démenti : … » line in its journal (step 7 of the command).
- The cause can come back: propose a line for « Pièges et leçons » of `aidd_docs/memory/technical.md`, shown before being written.
- No uptime probe (« Surveillance » is « aucune »): propose one with `/pulse:deploy production`, to be warned before the visitors.
