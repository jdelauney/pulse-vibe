# The Google key (PageSpeed Insights and CrUX)

The key is personal, free and valid for all the user's projects. Without it, PageSpeed Insights in practice refuses every request (error 429) and CrUX does not answer.

**Create the key** (once, by the user, guided step by step; check the Google Cloud console labels on screen):
1. Open https://console.cloud.google.com and sign in with a Google account.
2. Create a project (project selector → « Nouveau projet »), for example « mesure-vitesse ».
3. « API et services » → « Bibliothèque »: enable **PageSpeed Insights API**, then **Chrome UX Report API**.
4. « API et services » → « Identifiants » → « Créer des identifiants » → « Clé API ».
5. Restrict the key: « Restrictions d'API » → « Restreindre la clé » → tick only **PageSpeed Insights API** and **Chrome UX Report API** → « Enregistrer ». A leaked key is then useless for anything else.

**Store it on the machine**, in the environment variable `PULSE_PSI_CLE`, outside any project. The user pastes the value into their system's window themselves; the key stays out of the conversation.
- Windows: Start menu → « Modifier les variables d'environnement pour votre compte » → « Nouvelle… » → name `PULSE_PSI_CLE`, value: the key → OK.
- macOS and Linux: open `~/.zshrc` (macOS) or `~/.bashrc` (Linux) in a text editor, add the line `export PULSE_PSI_CLE="<la clé>"`, save.
- Then close and reopen the terminal and Claude Code (the variable is read at startup), and run `pulse-aidd perf cle`: it checks that the key is present and accepted, without displaying it.

**Elsewhere**: for the weekly CI job, the user enters the key in the repository secrets, under the name `PULSE_PSI_CLE`. Pulse's anti-secret guardrail blocks a Google key written in a project file.

**Compromised key** (pasted in a conversation, a file or a message): delete it in « Identifiants », create a new one, update the machine's variable and the CI secret.

Free quota shown in the console (« Quotas »); CrUX: 150 requests per minute.
