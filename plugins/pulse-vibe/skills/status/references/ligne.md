# The Pulse status line

A self-updating line at the bottom of the Claude Code screen, set in the project's local settings: the current US and task, progress, the decision awaiting the user (« Pulse · US-002 · T5 en cours · 7/12 tâches · ⏸ test manuel de T4 »).

1. Explain it in two sentences, then ask (AskUserQuestion): « L'afficher (Recommandé) » / « Ne rien changer ». It is set in `.claude/settings.local.json`, specific to this computer, and adds the copy `.claude/pulse-ligne-etat.js` (two lines are added to `.gitignore` if missing there).
2. Accepted: announce « Claude Code va vous demander l'accord : c'est un réglage de Claude Code », then `pulse-aidd ligne-etat --installer`. Reply `deja:`: another status line is set; ask « Garder la vôtre (Recommandé) » / « La remplacer par celle de Pulse » (`pulse-aidd ligne-etat --installer --remplacer`). The line appears after the next message.
3. `ligne retirer`: `pulse-aidd ligne-etat --retirer`, after the same agreement.
