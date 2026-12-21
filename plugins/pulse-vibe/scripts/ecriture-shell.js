// Pulse – reconnaît une commande du terminal qui écrit un fichier de code (cat > …, echo > …, tee, sed -i, perl -i,
// Set-Content, script python ou node qui écrit). Lu par sortie-courte.js (rappel d'écrire le code avec Write ou Edit,
// une fois par agent) et par outils/evals/mesurer-projet.js (part des écritures faites par le terminal).
// Niveau du rappel (doctrine des hooks) : informer. Le fichier écrit est contrôlé en fin de tour quoi qu'il arrive
// (instantane.js) ; le rappel garde le contrôle au plus près de l'écriture (garde-fous de Write et Edit).
// Exemples de chaque règle : tests/regles/ecriture-shell.js.
"use strict";

const ECRITURES = [
  /(?:^|[;&|\n]\s*)cat\s*>{1,2}\s*(?!\/dev\/null)\S/, // cat > fichier <<EOF
  /(?:^|[^\d&>])>{1,2}\s*["']?[\w./\\:-]+\.(?:[jt]sx?|mjs|cjs|json|css|scss|html|md|sql|rs|py|toml|ya?ml|env\w*)\b/, // echo … > fichier.ts
  /\btee\s+(?:-a\s+)?[^\s|]/,
  /\bsed\s+(?:-\w*\s+)*-i/,
  /\bperl\s+-[\w]*i/,
  /\b(?:Set-Content|Add-Content|Out-File)\b/,
  /\bpython3?\b[\s\S]*(?:open\([^)]*["'][wa]\+?["']|\.write_text\()/,
  /\bnode\b[\s\S]*\b(?:writeFileSync|appendFileSync|writeFile)\b/,
];

/** Un dossier de code cité par la commande (src/, app/, tests/…). */
const DOSSIERS_DE_CODE = /(?:^|[\s'"/=])(?:src|src-tauri|app|lib|components|__tests__|tests?|e2e|drizzle)\//;
/** Destinations qui ne sont pas du code de l'application : fichiers d'essai, dossiers temporaires, documents de la méthode. */
const HORS_CODE = /(?:^|[\s'"=])(?:\/tmp\/|\$TMPDIR|\.pulse\/|aidd_docs\/|docs\/)/;

const REGLES = { "code-par-le-terminal": "fichier de code écrit par une commande du terminal" };

/** Vrai quand la commande écrit un fichier (n'importe où). */
const ecritParShell = (commande) => ECRITURES.some((m) => m.test(String(commande || "")));

/** Vrai quand la commande écrit un fichier et cite un dossier de code, sans viser un dossier d'essai ou de documents. */
function ecritDuCode(commande) {
  const c = String(commande || "");
  return ecritParShell(c) && DOSSIERS_DE_CODE.test(c) && !HORS_CODE.test(c);
}

/** Les règles déclenchées par une commande (chaque-regle.test.js). */
const declenchees = (commande) => (ecritDuCode(commande) ? ["code-par-le-terminal"] : []);

const RAPPEL =
  "Pulse – un fichier de code vient d'être écrit par une commande du terminal. Écrivez et modifiez les fichiers avec Write et Edit : " +
  "leurs garde-fous (clés secrètes, tests figés) s'appliquent avant l'écriture. Le terminal sert à lancer les commandes. " +
  "Si Edit échoue (texte introuvable ou présent plusieurs fois), relisez le passage avec Read puis reprenez Edit avec un extrait plus long.";

module.exports = { ecritParShell, ecritDuCode, declenchees, DOSSIERS_DE_CODE, REGLES, RAPPEL };
