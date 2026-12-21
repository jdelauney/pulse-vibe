// Rappel d'écrire le code avec Write ou Edit (scripts/ecriture-shell.js, lu par sortie-courte.js).
// Une règle = un code de REGLES ; un exemple = une commande du terminal.
"use strict";

const { REGLES, declenchees } = require("../../scripts/ecriture-shell");

const regles = () => Object.keys(REGLES);

const exemples = {
  "code-par-le-terminal": [
    { nom: "cat avec texte en ligne", declenche: "cat > src/lib/prix.ts <<'EOF'\nexport const x = 1;\nEOF", passe: "cat src/lib/prix.ts > /dev/null" },
    { nom: "redirection", declenche: "echo 'export {}' > src/a.ts", passe: "npm test > .pulse/essais/log.txt" },
    { nom: "sed sur place", declenche: "sed -i 's/a/b/' src/app/page.tsx", passe: "sed -n 1,20p src/app/page.tsx" },
    { nom: "python qui écrit", declenche: "python - <<'EOF'\nopen('src/a.ts','w').write('x')\nEOF", passe: "python - <<'EOF'\nprint(open('src/a.ts').read())\nEOF" },
    { nom: "PowerShell", declenche: "Set-Content -Path src/a.ts -Value 'x'", passe: "Get-Content src/a.ts" },
    { nom: "dossier temporaire", declenche: "tee src/a.ts < modele.txt", passe: "cat > /tmp/src/a.ts <<'EOF'\nx\nEOF" },
  ],
};

module.exports = { regles, declenchees, exemples };
