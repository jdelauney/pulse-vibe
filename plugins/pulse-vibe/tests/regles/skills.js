// Règles K vérifiables par script (scripts/skill.js : pulse-aidd skill verifier ; règles dans
// plugins/pulse-skills/references/regles-skills.md). Une règle = un code de REGLES_VERIFIEES ; un exemple =
// { fichiers: { chemin: contenu }, chemin } : la skill (ou l'agent, ou le dossier) d'essai et le chemin vérifié.
"use strict";

const fs = require("fs");
const path = require("path");
const { REGLES_VERIFIEES, verifier } = require("../../scripts/skill");

const regles = () => Object.keys(REGLES_VERIFIEES);

function declenchees({ fichiers, chemin }, ctx) {
  const dossier = ctx.dossier();
  for (const [f, contenu] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(dossier, f)), { recursive: true });
    fs.writeFileSync(path.join(dossier, f), contenu);
  }
  return [...new Set(verifier(path.join(dossier, chemin)).map((c) => c.regle))];
}

const CORPS = `# Résumer

## Objectif

Résumer un fichier texte en cinq points.

## Règles

- Garder les mots de l'auteur.

## Contexte

Le fichier est donné par la personne.

## Processus

1. Lire le fichier.
2. Écrire cinq points.

## Exemples

« Résume notes.txt » → cinq points.

## Références

Aucune.
`;

const DESCRIPTION = "Résume un fichier texte en cinq points. À utiliser quand la personne demande un résumé.";
const md = ({ entete = {}, corps = CORPS } = {}) => {
  const champs = { name: "resumer", description: DESCRIPTION, "allowed-tools": "Read Bash(wc -l *)", ...entete };
  return `---\n${Object.entries(champs).map(([k, v]) => `${k}: ${v}`).join("\n")}\n---\n\n${corps}`;
};
/** Une skill « resumer », avec au besoin d'autres fichiers dans son dossier. */
const skill = (options, autres = {}) => ({
  fichiers: { "resumer/SKILL.md": md(options), ...Object.fromEntries(Object.entries(autres).map(([f, c]) => [`resumer/${f}`, c])) },
  chemin: "resumer",
});
const agent = (entete, corps) => ({
  fichiers: { "agents/relecteur.md": `---\nname: relecteur\ndescription: Relire le code d'une tâche en lecture seule.\n${entete}---\n\n${corps}` },
  chemin: "agents/relecteur.md",
});

const REMPLISSAGE = "Une phrase de contexte qui allonge la skill. ".repeat(450);
const COMMUN = ["Lire le fichier en entier.", "Noter chaque titre.", "Garder les chiffres.", "Citer la source.", "Relire le résumé.", "Montrer le résultat."];
const deuxSkills = (lignes) => ({
  fichiers: {
    "skills/alpha/SKILL.md": md({ corps: CORPS.replace("Aucune.", lignes.join("\n")) }),
    "skills/beta/SKILL.md": md({ entete: { name: "beta" }, corps: `# Bêta\n\n## Processus\n\n${lignes.join("\n")}\n` }),
  },
  chemin: "skills",
});
/** Une skill « resumer » écrite telle quelle (en-tête absent ou cassé). */
const brut = (texte) => ({ fichiers: { "resumer/SKILL.md": texte }, chemin: "resumer" });
/** Une description de n caractères, qui dit quand lancer la skill. */
const longue = (n) => {
  const debut = "Résume un fichier texte en cinq points. À utiliser quand la personne demande un résumé";
  return `${debut}${" de ses notes".repeat(Math.ceil(n / 13))}`.slice(0, n - 1) + ".";
};
const negations = (n) => CORPS.replace("- Garder les mots de l'auteur.", ["- Ne jamais inventer.", "- Ne jamais couper.", "- Ne jamais traduire."].slice(0, n).join("\n"));

const exemples = {
  K2: [
    { nom: "en-tête absent", declenche: brut(CORPS), passe: skill({}) },
    { nom: "en-tête non fermé", declenche: brut(`---\nname: resumer\ndescription: ${DESCRIPTION}\n\n${CORPS}`), passe: skill({}) },
    { nom: "description vide", declenche: skill({ entete: { description: '""' } }), passe: skill({}) },
    {
      nom: "description trop longue",
      declenche: skill({ entete: { description: longue(1100), "disable-model-invocation": "true" } }),
      passe: skill({ entete: { description: longue(1000), "disable-model-invocation": "true" } }),
    },
    { nom: "sans « À utiliser quand »", declenche: skill({ entete: { description: "Résume un fichier texte en cinq points." } }), passe: skill({}) },
    { nom: "longue et chargée en permanence", declenche: skill({ entete: { description: longue(400) } }), passe: skill({ entete: { description: longue(280) } }) },
    {
      nom: "deux-points hors guillemets",
      declenche: skill({ entete: { description: "Résume : un fichier texte. À utiliser quand la personne demande un résumé." } }),
      passe: skill({ entete: { description: '"Résume : un fichier texte. À utiliser quand la personne demande un résumé."' } }),
    },
  ],
  K3: {
    declenche: skill({ entete: { "allowed-tools": "Read Write(docs/**)" } }),
    passe: skill({ entete: { "allowed-tools": "Read Write(docs/**)", "disable-model-invocation": "true" } }),
  },
  K4: {
    declenche: skill({ entete: { "allowed-tools": "Read Bash(git push *)" } }),
    passe: skill({ entete: { "allowed-tools": "Read Bash(git status *)" } }),
  },
  K5: [
    {
      nom: "Processus au-delà des premiers jetons",
      declenche: skill({ corps: CORPS.replace("## Processus", `${REMPLISSAGE}\n\n## Processus`) }),
      passe: skill({ corps: CORPS.replace("## Exemples\n", `## Exemples\n\n${REMPLISSAGE}\n`) }),
    },
    {
      nom: "injection avant la fin du Processus",
      declenche: skill({ corps: CORPS.replace("2. Écrire cinq points.", "2. Écrire cinq points.\n\n!`echo regles`") }),
      passe: skill({ corps: CORPS.replace("Aucune.", "!`echo regles`") }),
    },
    {
      nom: "aucune section Processus dans une longue skill",
      declenche: skill({ corps: CORPS.replace("## Processus", `## Déroulé\n\n${REMPLISSAGE}`) }),
      passe: skill({ corps: CORPS.replace("## Exemples\n", `## Exemples\n\n${REMPLISSAGE}\n`) }),
    },
    { nom: "section de la trame absente", declenche: skill({ corps: CORPS.replace("## Exemples\n\n« Résume notes.txt » → cinq points.\n\n", "") }), passe: skill({}) },
  ],
  K7: [
    { nom: "référence trop longue à lire", declenche: skill({}, { "references/gros.md": "é".repeat(31000) }), passe: skill({}, { "references/gros.md": "é".repeat(29000) }) },
    {
      nom: "référence au-delà de l'outil Read",
      declenche: skill({}, { "references/gros.md": "ligne\n".repeat(2100) }),
      passe: skill({}, { "references/gros.md": "ligne\n".repeat(1900) }),
    },
    { nom: "fichier de données trop long", declenche: skill({}, { "references/donnees.json": `"${"a".repeat(31000)}"` }), passe: skill({}, { "references/donnees.json": `"${"a".repeat(29000)}"` }) },
    {
      nom: "sortie coupée par head ou tail",
      declenche: skill({ corps: CORPS.replace("1. Lire le fichier.", "1. Lire le fichier : `cat notes.txt | head -20`.") }),
      passe: skill({ corps: CORPS.replace("1. Lire le fichier.", "1. Lire le fichier : `cat notes.txt`.") }),
    },
  ],
  K8: { declenche: deuxSkills(COMMUN), passe: deuxSkills(COMMUN.slice(0, 5)) },
  K9: { declenche: skill({ corps: negations(3) }), passe: skill({ corps: negations(2) }) },
  K11: {
    declenche: agent("disallowedTools: Write, Edit\nmodel: sonnet\n", "Écrire le rapport dans docs/ avec l'outil Write.\n"),
    passe: agent("disallowedTools: Edit\nmodel: sonnet\n", "Écrire le rapport dans docs/ avec l'outil Write.\n"),
  },
};

module.exports = { regles, declenchees, exemples };
