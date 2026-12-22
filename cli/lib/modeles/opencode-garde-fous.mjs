// Pulse – garde-fous pour OpenCode, posé par pulseia dans ~/.config/opencode/plugins/pulse-garde-fous.js
// (retiré par « pulseia desinstaller »). Chaque appel d'outil passe par « pulseia hook opencode … », qui applique
// les garde-fous de la méthode Pulse (clés secrètes, fichiers .env, commandes qui détruisent ou publient)
// dans les seuls projets Pulse, et synchronise la mémoire au début d'une session (son rappel rejoint les instructions).
// Après une commande : sa sortie passe à Pulse, qui peut la remplacer par une vue courte (test ou construction réussis,
// sortie complète gardée dans le dossier Git) et ajouter un rappel après elle.
// Pulse absent ou en erreur : l'appel passe.
// Format V2 (id, setup) et V1 (server) dans le même export, comme le permet OpenCode.
import { spawnSync } from "node:child_process";

const WINDOWS = process.platform === "win32";

/** Lance pulseia hook opencode <événement> ; rend sa réponse JSON ({ refus } ou { relance }), ou {}. */
function pulse(evenement, donnees) {
  try {
    const options = { input: JSON.stringify(donnees), encoding: "utf8", timeout: 95000, windowsHide: true };
    // Sous Windows, le shell trouve pulseia.cmd ; la commande est fixe, les données passent par l'entrée standard.
    const r = WINDOWS ? spawnSync(`pulseia hook opencode ${evenement}`, { ...options, shell: true }) : spawnSync("pulseia", ["hook", "opencode", evenement], options);
    return r.stdout ? JSON.parse(r.stdout) : {};
  } catch {
    return {};
  }
}

function avant(tool, input, sessionID, cwd) {
  const r = pulse("execute.before", { tool, input, sessionID, cwd });
  if (r && r.refus) throw new Error(r.refus);
}

const COMMANDE = new Set(["shell", "bash"]);

/** Après un appel d'outil ; pour une commande, sa sortie et son code. Rend le texte qui remplace la sortie, ou null. */
function apres(tool, input, sessionID, cwd, sortie, code) {
  const commande = COMMANDE.has(tool) && typeof sortie === "string";
  const r = pulse("execute.after", { tool, input, sessionID, cwd, ...(commande ? { sortie, code } : {}) });
  if (!commande || !r || (!r.remplacer && !r.ajouter)) return null;
  return [r.remplacer || sortie, r.ajouter].filter(Boolean).join("\n\n");
}

export default {
  id: "pulseia.garde-fous",
  async setup(ctx) {
    const cwd = () => (ctx && ctx.location && ctx.location.directory) || process.cwd();
    await ctx.tool.hook("execute.before", (event) => avant(event.tool, event.input || {}, event.sessionID, cwd()));
    await ctx.tool.hook("execute.after", (event) => {
      const fin = event.status === "completed" && event.result && event.result.output && typeof event.result.output === "object" ? event.result.output : null;
      const texte = apres(event.tool, event.input || {}, event.sessionID, cwd(), fin ? fin.output : undefined, fin ? fin.exit : undefined);
      if (texte !== null) event.result = { ...event.result, output: { ...fin, output: texte }, content: [{ type: "text", text: texte }] };
    });
    if (ctx.event && typeof ctx.event.subscribe === "function") {
      (async () => {
        for await (const event of ctx.event.subscribe({})) {
          if (!event) continue;
          const sessionID = event.sessionID || (event.properties && event.properties.sessionID);
          // Début de session : mémoire synchronisée, rappel du travail en cours gardé dans les instructions de la session.
          if (event.type === "session.created") {
            const debut = pulse("session.created", { sessionID, cwd: cwd() });
            const instructions = ctx.session && ctx.session.instructions && ctx.session.instructions.entry;
            if (debut && debut.contexte && sessionID && instructions && typeof instructions.put === "function") {
              await instructions.put({ sessionID, key: "pulse", value: debut.contexte });
            }
            continue;
          }
          if (event.type !== "session.idle") continue;
          const r = pulse("session.idle", { sessionID, cwd: cwd() });
          if (r && r.relance && sessionID && ctx.session && typeof ctx.session.prompt === "function") {
            await ctx.session.prompt({ sessionID, text: r.relance });
          }
        }
      })().catch(() => {});
    }
  },
  async server(ctx) {
    const cwd = (ctx && ctx.directory) || process.cwd();
    const appels = new Map();
    // Début de session : le texte de Pulse (mémoire, travail en cours) s'ajoute aux instructions de chaque appel au modèle.
    const debuts = new Map();
    return {
      event: async ({ event }) => {
        if (!event || event.type !== "session.created") return;
        const sessionID = (event.properties && (event.properties.sessionID || (event.properties.info && event.properties.info.id))) || event.sessionID;
        const r = pulse("session.created", { sessionID, cwd });
        if (r && r.contexte && sessionID) debuts.set(sessionID, r.contexte);
      },
      "experimental.chat.system.transform": async (input, output) => {
        const texte = input && debuts.get(input.sessionID);
        if (texte && output && Array.isArray(output.system)) output.system.push(texte);
      },
      "tool.execute.before": async (input, output) => {
        const args = (output && output.args) || {};
        appels.set(input.callID, args);
        avant(input.tool, args, input.sessionID, cwd);
      },
      "tool.execute.after": async (input, output) => {
        const args = appels.get(input.callID) || {};
        appels.delete(input.callID);
        const sortie = output && typeof output.output === "string" ? output.output : undefined;
        const code = output && output.metadata && Number.isInteger(output.metadata.exit) ? output.metadata.exit : undefined;
        const texte = apres(input.tool, args, input.sessionID, cwd, sortie, code);
        if (texte !== null) output.output = texte;
      },
    };
  },
};
