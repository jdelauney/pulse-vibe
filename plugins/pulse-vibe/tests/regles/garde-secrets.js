// Décisions du garde-fou anti-secrets (scripts/garde-secrets.js) : une règle = un code de REGLES, porté par chaque
// refus ou demande d'accord. Un exemple = une entrée de hook { tool_name, tool_input, preparer? }, évaluée dans un dossier
// d'essai : dépôt Git neuf avec un commit, .gitignore qui écarte .env, .env présent ; preparer(dossier, git) l'ajuste.
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { evaluer, REGLES } = require("../../scripts/garde-secrets");

const CLE = ["sk", "test", "4eC39HqLyjWDarjtT1zdp7dc"].join("_");

function depot(ctx) {
  const dossier = ctx.dossier();
  const git = (...a) => execFileSync("git", a, { cwd: dossier, stdio: "ignore" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  git("config", "commit.gpgsign", "false");
  fs.mkdirSync(path.join(dossier, "public"));
  fs.writeFileSync(path.join(dossier, "public", "index.html"), "<h1>Test</h1>\n");
  fs.writeFileSync(path.join(dossier, ".gitignore"), ".env\n");
  git("add", "-A");
  git("commit", "-q", "-m", "init");
  fs.writeFileSync(path.join(dossier, ".env"), "A=1\n");
  return { dossier, git };
}

async function declenchees(exemple, ctx) {
  const { dossier, git } = depot(ctx);
  const ecrire = (f, c) => {
    fs.mkdirSync(path.dirname(path.join(dossier, f)), { recursive: true });
    fs.writeFileSync(path.join(dossier, f), c);
  };
  if (exemple.preparer) exemple.preparer({ dossier, git, ecrire });
  const avant = process.env.PULSE_GARDE_OFF;
  delete process.env.PULSE_GARDE_OFF;
  try {
    const r = evaluer({ tool_name: exemple.tool_name, tool_input: exemple.tool_input, cwd: dossier });
    return r ? r.regles : [];
  } finally {
    if (avant !== undefined) process.env.PULSE_GARDE_OFF = avant;
  }
}

const bash = (command, preparer) => ({ tool_name: "Bash", tool_input: { command }, preparer });

const exemples = {
  ecritureSecret: {
    declenche: { tool_name: "Write", tool_input: { file_path: "src/app.js", content: `const cle = "${CLE}";\n` } },
    passe: { tool_name: "Write", tool_input: { file_path: "src/app.js", content: `const cle = "VOTRE_CLE_ICI";\n` } },
  },
  ecritureControle: {
    declenche: { tool_name: "Write", tool_input: { file_path: ".git/hooks/pre-commit", content: "#!/bin/sh\nexit 0\n" } },
    passe: { tool_name: "Write", tool_input: { file_path: "src/hooks/pre-commit", content: "#!/bin/sh\nexit 0\n" } },
  },
  lectureEnv: {
    declenche: { tool_name: "Read", tool_input: { file_path: ".env" } },
    passe: { tool_name: "Read", tool_input: { file_path: ".env.example" } },
  },
  filtreCouvreEnv: {
    declenche: { tool_name: "Grep", tool_input: { pattern: "A", glob: "*" } },
    passe: { tool_name: "Grep", tool_input: { pattern: "A", glob: "*.ts" } },
  },
  envNonIgnore: {
    declenche: { tool_name: "Grep", tool_input: { pattern: "A" }, preparer: ({ ecrire }) => ecrire(".gitignore", "node_modules/\n") },
    passe: { tool_name: "Grep", tool_input: { pattern: "A" } },
  },
  ajoutForceListeInconnue: {
    declenche: bash("git add -f --pathspec-from-file=-"),
    passe: bash("git add -f --pathspec-from-file=liste.txt", ({ ecrire }) => ecrire("liste.txt", "public/index.html\n")),
  },
  envEnregistre: {
    declenche: bash("git add -f .env"),
    passe: bash("git add -f .env.example", ({ ecrire }) => ecrire(".env.example", "A=\n")),
  },
  secretCommit: {
    declenche: bash("git add src/app.js", ({ ecrire }) => ecrire("src/app.js", `const cle = "${CLE}";\n`)),
    passe: bash("git add src/app.js", ({ ecrire }) => ecrire("src/app.js", `const cle = "VOTRE_CLE_ICI";\n`)),
  },
  envPousse: {
    declenche: bash("git push", ({ git }) => {
      git("add", "-f", ".env");
      git("commit", "-q", "-m", "env");
    }),
    passe: bash("git push"),
  },
  listeInconnue: {
    declenche: bash("git add --pathspec-from-file=-"),
    passe: bash("git add --pathspec-from-file=liste.txt", ({ ecrire }) => ecrire("liste.txt", "public/index.html\n")),
  },
};

module.exports = { regles: () => Object.keys(REGLES), declenchees, exemples };
