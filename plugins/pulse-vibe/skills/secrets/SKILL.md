---
description: Les secrets du projet - inventaire sans aucune valeur, renouvellement sans coupure, réaction à une fuite de clé (révoquer d'abord) ; la valeur ne passe jamais par la conversation
argument-hint: "[inventaire | renouveler <NOM> | fuite [<NOM>]] (par défaut : inventaire)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte secrets) Bash(pulse-aidd contexte secrets --partie *) Bash(pulse-aidd reference secrets/*) Bash(pulse-aidd reference fichiers-projet.md) Bash(pulse-aidd reference cycle.md) Bash(pulse-aidd modele *) Bash(pulse-aidd secrets inventaire*) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets historique*) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd sonder *) Bash(pulse-aidd verifier) Bash(git status *) Bash(git log *) Bash(git ls-files *) Bash(git check-ignore *) Bash(git remote -v) Bash(git remote get-url *) Write(docs/secrets.md) Edit(docs/secrets.md) Write(docs/incidents/**) Edit(docs/incidents/**) Write(docs/lexique.md) Edit(docs/lexique.md) Bash(pulse-aidd reference gestes.md)
---

# /pulse:secrets – The project's secrets

## Goal

Keep the inventory of the project's secrets in `docs/secrets.md`, without any value; renew them without interruption; react to a key leak by revoking it first. A secret's value stays out of the conversation.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte secrets` and read its whole output, saved file included) throughout the command.

### Principle

1. **The value stays out of the conversation**: common rule 7; the gestures are in `secrets/sans-conversation.md`, loaded only by `renouveler` and `fuite`.
2. **Two orders to remember.** Planned renewal: the new lock first, the old one afterwards. Leak: the old lock condemned at once.
3. **A changed variable applies to the next deployment.** After each send to the host: redeploy, then verify in production.

Role, provider and renewal page of each variable: the stack pack's index ("Stack pack"). Details (provider's exact page, effect, grace period, expected prefix, test): `pulse-aidd pile secrets fiche <NOM>`, run by `renouveler` and `fuite`. Without a pack: « Secrets et variables d'environnement » of `docs/technical.md` and the provider's official documentation.

`generer`, `envoyer`, `elaguer` and `redeployer` change a value or production: Claude Code asks for the user's approval. Before each request, say in one sentence what they are about to authorize.

## Context

Requested action: `$ARGUMENTS` (empty = `inventaire`)

### Choose the action

| Action | When |
|---|---|
| `fuite [<NOM>]` (**priority**) | A key was seen anywhere other than `.env`: repository, conversation with the AI, screen, capture, email, alert from GitHub or a provider. Also for « j'ai collé ma clé dans le chat », « GitHub m'a envoyé une alerte » |
| `renouveler <NOM>` | Planned rotation: someone leaving, end of a contractor's assignment, yearly review. A key seen by someone else, even briefly: `fuite` |
| `inventaire` (default) | At any time; before a go-live; suggested by `/pulse:deploy` and `/pulse:security` |

An ambiguous request suggesting an exposure goes to `fuite`. When hesitating between `renouveler` and `fuite`: ask where the key was exposed (repository, conversation, screen, capture, email); if a doubt remains, treat it as a leak.

## Process

### inventaire

1. Run `pulse-aidd secrets inventaire`.
2. Present the table as is, then each alert of the script, from most to least serious, with the action it gives:
   - `deny` rule to add: suggest it in one sentence (« Cette règle empêche l'IA de lire vos clés », the block on request) and write it in `.claude/settings.json` after approval;
   - secret of type Config: the user recreates it as type Secret at the host;
   - variable present in Production and Preview: ask whether the values differ; if they are identical and the secret is generated, suggest `renouveler`.
3. Write or update `docs/secrets.md` (`pulse-aidd modele secrets/secrets.md`, only when writing it): the inventory with each variable's role, the provider and the page where to renew it (pack index), the linked variables. Write only names and dates in it. Ask before replacing an existing file; always keep its rotation journal.
4. Suggest `pulse-aidd secrets historique` if the history has never been checked: a key that once went into Git stays readable in the history.

### renouveler <NOM>

At the start, run in one message `pulse-aidd reference secrets/renouveler.md secrets/sans-conversation.md` and `pulse-aidd pile secrets fiche <NOM>`, then follow the first: no interruption, the old value stays valid until the new one is proven in production.

### fuite [<NOM>]

Before the first message, run `pulse-aidd reference secrets/fuite.md secrets/sans-conversation.md`, then apply the first step by step, in its order: a short, calm first message with action no. 1, the key revoked first. At step 8, write the incident journal from `pulse-aidd modele secrets/incident.md`, without any value.

### Lexicon

Terms for the lexicon: « secret », « révoquer », « rotation », « délai de grâce », « redéployer », « variable Secret / Config », « variable d'environnement ».

End with the end-of-command block. Next step: after `inventaire`, fixing the most serious point (or `/pulse:deploy`); after `renouveler` or `fuite`, `/pulse:commit` to commit `docs/secrets.md` (and the incident journal).

## Examples

- `/pulse:secrets`: the table of the user's keys, without any value, and the points to fix, from most to least serious.
- `/pulse:secrets renouveler STRIPE_SECRET_KEY`: the new key is created alongside the old one, sent online and tested; the old one is cut off only after the user's « Ça marche ».
- `/pulse:secrets fuite` after pasting a key in the chat: first make it unusable at the provider, then replace it, step by step.

## Command references

!`pulse-aidd contexte secrets --partie 1`

!`pulse-aidd contexte secrets --partie 2`
