// Transformations de texte communes : du format Claude Code vers un texte valable dans chaque outil d'IA.
"use strict";

/** Découpe un fichier Markdown à frontmatter : { champs: Map<clé, valeur brute>, corps }. */
function lireFrontmatter(texte) {
  const t = texte.replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(t);
  if (!m) return { champs: new Map(), corps: t };
  const champs = new Map();
  let cle = null;
  for (const ligne of m[1].split("\n")) {
    const c = /^([A-Za-z][\w-]*):\s?(.*)$/.exec(ligne);
    if (c) {
      cle = c[1];
      champs.set(cle, c[2].trim());
    } else if (cle && /^\s+\S/.test(ligne)) {
      champs.set(cle, `${champs.get(cle)} ${ligne.trim()}`.trim());
    }
  }
  return { champs, corps: t.slice(m[0].length) };
}

/** Valeur d'un champ, guillemets retirés. */
function valeur(brute) {
  if (brute === undefined) return undefined;
  const v = brute.trim();
  if (/^".*"$/.test(v)) {
    try {
      return JSON.parse(v);
    } catch {
      return v.slice(1, -1);
    }
  }
  if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}

/** Une chaîne YAML entre guillemets doubles (échappements JSON, valides en YAML). */
const yaml = (texte) => JSON.stringify(String(texte));

/**
 * Réécrit les mentions propres à Claude Code dans un texte de Pulse :
 * `/pulse:spec` → `/pulse-spec`, `pulse:reviewer` → `pulse-reviewer`, AskUserQuestion → choice question,
 * l'installation par /plugin → npx pulseia.
 */
function reecrire(texte) {
  return texte
    .replace(/\/plugin install pulse(?:-([a-z0-9-]+))?@pulseia/g, (_, id) => (id ? `npx pulseia installer --pack ${id}` : "npx pulseia installer"))
    .replace(/\brestart Claude Code/g, "restart your AI tool")
    .replace(/(?:re)?démarrer Claude Code/g, (m) => `${m.startsWith("re") ? "re" : ""}démarrer votre outil d'IA`)
    .replace(/(?<![\w-])pulse:(?=[a-z*<])/g, "pulse-")
    .replace(/AskUserQuestion/g, "choice question");
}

/** Syntaxe d'appel d'une commande Pulse dans les outils, pour les textes destinés au modèle. */
const appel = (commande) => `\`/pulse-${commande}\` (Codex: \`$pulse-${commande}\`)`;

/** Ajouté à la sortie de `pulse-aidd contexte` et `pulse-aidd etape` hors de Claude Code. */
const NOTE_OUTILS = `
===== Pulse in your AI tool =====

Pulse's rules are written for Claude Code. In your tool:

- **Pulse commands**: \`/pulse-<command>\` (Codex: \`$pulse-<command>\`). Name them this way to the user.
- **"choice question"**: your environment's choice-question tool (Cursor: AskQuestion; OpenCode: question; Copilot: ask_user or askQuestions; Codex: request_user_input). If it is missing: write the question as text, the answers numbered, the recommended one first, then wait for the user's answer.
- **Subagent \`pulse-<name>\`**: launch it with your environment's delegation tool (Cursor: Task; OpenCode: subagent; Copilot: agent; Codex: ask for the agent by name). Without subagents: do its work yourself by following \`pulse-aidd agent <name>\`, and say so.
- **Tools cited** (Read, Write, Edit, Glob, Grep, Bash, PowerShell, WebFetch, TodoWrite, Agent): their equivalents in your environment.
- **Output in several parts** ("Part 1/3"): run the \`pulse-aidd suite\` command given for each next part, and read everything before continuing.
- **Project instructions**: \`CLAUDE.md\` (\`AGENTS.md\` points to it); each \`@path\` line of its memory block is a file to read.
`;

/** Ligne de la note sur les garde-fous, selon qu'ils sont installés dans l'outil (pulseia installer --gardes). */
const noteGardes = (actifs) =>
  actifs
    ? "- **Automatic guardrails** of Pulse active: explain simply to the user a call refused by « 🔒 Pulse », then apply the alternative given. A command that asks for the user's agreement runs only after their explicit « oui ».\n"
    : "- **Automatic guardrails** of Pulse missing from this tool: apply Pulse's security rules yourself, and ask for the user's agreement before any command that deletes, overwrites, sends or publishes.\n";

/** L'injection de Claude Code qui ferme chaque SKILL.md : !`pulse-aidd contexte <commande>`, en une ligne ou une par partie (--partie <n>). */
const INJECTION = /^!`((?:pulse-aidd|pulse-pile-[a-z0-9-]+) contexte [a-z0-9-]+)(?: --partie 1`(?:\s+!`\1 --partie \d+`)*|`)\s*$/m;

/**
 * Le SKILL.md d'une commande du cœur, au format Agent Skills commun (dossier ~/.agents/skills/pulse-<commande>/).
 * L'injection devient une première étape explicite, $ARGUMENTS le texte écrit après la commande.
 */
function skillPortable(commande, texte) {
  const { champs, corps } = lireFrontmatter(texte);
  const lignes = ["---", `name: pulse-${commande}`, `description: ${yaml(reecrire(valeur(champs.get("description")) || ""))}`];
  if (champs.has("argument-hint")) lignes.push(`argument-hint: ${yaml(valeur(champs.get("argument-hint")))}`);
  if (champs.has("disable-model-invocation")) lignes.push(`disable-model-invocation: ${valeur(champs.get("disable-model-invocation")) === "true"}`);
  lignes.push("---", "");
  const injection = INJECTION.exec(corps);
  const contexte = injection ? injection[1] : `pulse-aidd contexte ${commande}`;
  let c = corps
    .replace(INJECTION, `Context loaded at the first step: \`${contexte}\`.`)
    .replace(/`\$ARGUMENTS`|\$ARGUMENTS/g, "the text the user wrote after the command name (empty if none)")
    // L'identifiant de session est propre à Claude Code : ailleurs, pulse-aidd sessions et annuler se lancent sans lui.
    .replace(/(?:ID|Identifier) of this session: `\$\{CLAUDE_SESSION_ID\}` \(pass it to `pulse-aidd sessions`([^)]*)\)\./g, "Session identifier: this tool gives none; run `pulse-aidd sessions` without it$1.")
    .replace(/ --session \$\{CLAUDE_SESSION_ID\}/g, "");
  const avant =
    `> **First step**: run \`${contexte}\` and read its whole output, all parts included, unless it is already in the conversation. ` +
    `The user calls this command ${appel(commande)}.`;
  c = /^# .*$/m.test(c) ? c.replace(/^(# .*)$/m, `$1\n\n${avant}`) : `${avant}\n\n${c}`;
  return `${lignes.join("\n")}\n${reecrire(c).replace(/^\n+/, "")}`;
}

module.exports = { lireFrontmatter, valeur, yaml, reecrire, appel, skillPortable, NOTE_OUTILS, noteGardes, INJECTION };
