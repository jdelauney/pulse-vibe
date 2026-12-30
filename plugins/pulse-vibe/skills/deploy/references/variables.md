# Environment variables at the host

Before the first deployment of a first go-live, and in production mode. With a stack pack, first run `pulse-aidd pile contexte deploy-variables`.

1. `pulse-aidd secrets inventaire`: names, presence in `.env` and at the host, type Secret or Config, without any value.
2. For each variable missing from production: apply "Keep a secret's value out of the conversation" (`pulse-aidd reference secrets/sans-conversation.md`): sent by the stack pack, or entered by the user in the host's settings, as type Secret for secrets. Each send changes production: Claude Code asks for the user's approval every time.
3. A changed variable takes effect at the next deployment: `pulse-aidd secrets redeployer --env production` (or the host's button).
4. Then suggest `/pulse:secrets` to keep `docs/secrets.md` up to date.
