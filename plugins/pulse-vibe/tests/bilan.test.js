// Tests de `pulse-aidd bilan` (scripts/bilan.js) : le bilan chiffré des US, lu dans les plans et les rapports de relecture.
// Lancer : node --test plugins/pulse-vibe/tests/bilan.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "scripts", "bilan.js");
const { bilan, lireRapport } = require(SCRIPT);

const PLAN = "# Plan\n\n## Tâches\n\n- [x] **T1 – A** · US-001\n- [x] **T2 – B** · US-001\n- [ ] **T3 – C** · US-001\n";
const RAPPORT = ({ mode = "/pulse:spirc autonome", constats = [], controles = 0, resultat = "✅ concluant" } = {}) =>
  `# Revue – T1\n\n**Verdict** : ✅ Validé\n**Mode** : ${mode}\n\n## Constats\n\n${constats.map((c, i) => `${i + 1}. ${c} problème — a.js:1 — Corriger`).join("\n")}\n\n**Blocage** : aucun\n` +
  "\n## Relecture de contrôle\n\n- **Date** : 2026-10-16\n".repeat(controles) +
  `\n## Test par la personne\n\n- **Date** : 2026-10-16\n- **Résultat** : ${resultat}\n`;

function projet(fichiers) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-bilan-"));
  for (const [f, contenu] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), contenu);
  }
  return d;
}
const REVUES = "aidd_docs/tasks/g/revues/PLAN-SPEC-US-001-a";

test("un rapport : relectures de contrôle, test non concluant, constats par gravité, mode ; le modèle non rempli ne compte pas", () => {
  const r = lireRapport(RAPPORT({ constats: ["🔴 Critique", "🟡 Moyenne", "🟡 Moyenne", "🔵 Basse"], controles: 2, resultat: "❌ non concluant" }));
  assert.deepStrictEqual([r.controles, r.nonConcluants, r.parGravite, r.mode], [2, 1, [1, 0, 2, 1], "/pulse:spirc autonome"]);
  const modele = lireRapport(RAPPORT({ constats: ["🔴 Critique / 🟠 Haute / 🟡 Moyenne / 🔵 Basse"], resultat: "✅ concluant | ❌ non concluant | ⏳ reporté" }));
  assert.deepStrictEqual([modele.nonConcluants, modele.parGravite], [0, [0, 0, 0, 0]]);
});

test("le bilan d'un projet : une ligne par US, puis le total", () => {
  const d = projet({
    "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": PLAN,
    [`${REVUES}/T1-2026-10-16.md`]: RAPPORT({ constats: ["🟠 Haute"], controles: 1 }),
    [`${REVUES}/T2-2026-10-16.md`]: RAPPORT({ mode: "/pulse:review", resultat: "❌ non concluant : le bouton ne fait rien" }),
    "aidd_docs/tasks/g/PLAN-SPEC-US-002-b.md": "# Plan\n\n## Tâches\n\n- [ ] **T4 – D** · US-002\n",
  });
  const lignes = bilan(d);
  assert.deepStrictEqual(lignes.map((l) => [l.us, l.faites, l.total, l.relectures, l.controles, l.nonConcluants]), [["US-001", 2, 3, 2, 1, 1], ["US-002", 0, 1, 0, 0, 0]]);
  const sortie = spawnSync(process.execPath, [SCRIPT], { cwd: d, encoding: "utf8" }).stdout;
  assert.match(sortie, /^US-001 · 2\/3 tâches · 2 relectures · 1 du premier coup · 1 correction · 1 test non concluant · constats 0\/1\/0\/0 · \/pulse:spirc autonome, \/pulse:review$/m);
  assert.match(sortie, /^total · 2\/4 tâches · 2 relectures · 1 du premier coup · 1 correction · 1 test non concluant · constats 0\/1\/0\/0$/m);
  assert.match(spawnSync(process.execPath, [SCRIPT], { cwd: projet({}), encoding: "utf8" }).stdout, /^bilan: aucun plan/);
});

test("plan avec questions en attente et « En pause » : T4 compte comme à faire, Q1 n'est pas une tâche", () => {
  const plan = "# Plan\n\n## Tâches\n\n- [x] **T3 – C** · US-002\n- [ ] **T4 – D** · US-002\n  - En pause : Q1 (votre décision)\n\n## Questions en attente\n\n- [ ] Q1 · T4 · Garder ? · Options : oui / non · Recommandé : oui\n\n## Choix faits par Pulse\n\n- T4 · tri · Autre possibilité : nom · Raison : simple\n";
  const lignes = bilan(projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-002-b.md": plan }));
  assert.deepStrictEqual(lignes.map((l) => [l.us, l.faites, l.total]), [["US-002", 1, 2]]);
});

test("un constat qui cite un chemin de fichier compte ; la ligne du modèle, non", () => {
  const r = lireRapport(RAPPORT({ constats: ["🟠 Haute message vide — src/app/page.tsx:12 — Corriger (`experience` § 2)", "🔴 Critique / 🟠 Haute / 🟡 Moyenne / 🔵 Basse {{problème}}"] }));
  assert.deepStrictEqual(r.parGravite, [0, 1, 0, 0]);
  assert.deepStrictEqual(r.familles, ["experience § 2"]);
});

test("journal du plan : écarts, tests figés touchés, durée ; familles répétées dans deux relectures au moins", () => {
  const plan = `${PLAN}\n## Journal\n\n| Date | Tâche | Commit | Remarque |\n|---|---|---|---|\n| 2026-10-14 | — | — | plan validé |\n| 2026-10-15 | T1 | abc | écart : src/b.ts ajouté au plan |\n| 2026-10-19 | T2 | def | tests figés modifiés puis restaurés |\n`;
  const d = projet({
    "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": plan,
    [`${REVUES}/T1-2026-10-16.md`]: RAPPORT({ constats: ["🟡 Moyenne fonction trop longue — src/a.ts:3 — Découper (`clean-code` § 5)", "🔵 Basse accès — src/r.ts:1 — Vérifier (S3)"] }),
    [`${REVUES}/T2-2026-10-17.md`]: RAPPORT({ constats: ["🟡 Moyenne règle hors du domaine — src/c.ts:9 — Déplacer (`clean-code` § 5)"], controles: 1 }),
  });
  const [l] = bilan(d);
  assert.deepStrictEqual([l.premierCoup, l.ecarts, l.figesTouches, l.jours], [1, 1, 1, 6]);
  const sortie = spawnSync(process.execPath, [SCRIPT], { cwd: d, encoding: "utf8" }).stdout;
  assert.match(sortie, /^US-001 · .* · 1 écart au plan · 1 test figé touché · 6 jours · \/pulse:spirc autonome$/m);
  const r = spawnSync(process.execPath, [SCRIPT, "--repetes"], { cwd: d, encoding: "utf8" }).stdout;
  assert.strictEqual(r.trim(), "repete: clean-code § 5 · 2 relectures · US-001 T1, US-001 T2");
  assert.strictEqual(spawnSync(process.execPath, [SCRIPT, "--repetes"], { cwd: projet({}), encoding: "utf8" }).stdout.trim(), "repetes: aucun");
});

test("fiabilité : une tâche terminée puis corrigée compte une fois, sans allonger la durée ; une tâche en cours ne compte pas", () => {
  const plan = `${PLAN}\n## Journal\n\n| Date | Tâche | Commit | Remarque |\n|---|---|---|---|\n| 2026-10-14 | T1 | abc | — |\n| 2026-10-15 | T2 | def | correction : bouton muet |\n| 2026-11-20 | T1 | — | démenti : total faux avec une remise |\n| 2026-11-25 | US-001 T1 | — | démenti : arrondi |\n| 2026-11-26 | T3 | — | démenti : pas finie |\n| 2026-11-27 | — | — | rien à voir avec un démenti : note |\n`;
  const lancer = (d) => spawnSync(process.execPath, [SCRIPT], { cwd: d, encoding: "utf8" }).stdout;
  const d = projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": plan.replace("| 2026-11-27 | — | — | rien à voir avec un démenti : note |\n", "") });
  const [l] = bilan(d);
  assert.deepStrictEqual([l.dementies, l.jours], [["T1"], 2]);
  assert.match(lancer(d), /^fiabilite: 1 tâche suivie · 1 démentie ensuite \(US-001 T1\)$/m);
  assert.deepStrictEqual(bilan(projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": plan }))[0].dementies, ["T1"], "« démenti : » en tête de la remarque seulement");
  const dix = `# Plan\n\n${Array.from({ length: 12 }, (_, i) => `- [x] **T${i + 1} – A** · US-002\n`).join("")}\n## Journal\n\n${Array.from({ length: 11 }, (_, i) => `| 2026-12-26 | T${i + 1} | abc | — |\n`).join("")}| 2026-12-28 | T12 | — | démenti : x |\n`;
  assert.match(lancer(projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-002-b.md": dix })), /^fiabilite: 12 tâches suivies · 1 démentie ensuite \(US-002 T12\) · 91 % ont tenu$/m);
  assert.match(lancer(projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": PLAN })), /^fiabilite: non mesurée · 2 tâches terminées avant le suivi$/m);
  const sansDementi = `${PLAN}\n## Journal\n\n| 2026-12-24 | T1 | abc | — |\n| 2026-12-25 | T2 | def | — |\n| — | T1 | ghi | sans date |\n`;
  assert.match(lancer(projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": sansDementi })), /^fiabilite: 1 tâche suivie · aucune erreur signalée par \/pulse:fix \(ne prouve pas qu'il n'y en a pas\)$/m);
  assert.doesNotMatch(lancer(projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": "- [ ] **T1 – A** · US-001\n" })), /fiabilite/);
});

// ---------------------------------------------------------------- Résumé de fin d'une US (pulse-aidd bilan <US-XXX>)

const { resumeUs, lireDernierRapport, premiereEtape } = require(SCRIPT);
const RAPPORT_COMPLET = `# Revue – T1 – 2026-11-30

**Verdict** : ⚠️ À corriger
**Mode** : /pulse:spirc avec points de validation

## Vérification

- **Verdict** : ✅ Prouvé

## Constats

1. 🟠 Haute total faux après remise — src/facture.js:12 — Corriger
2. 🔵 Basse nom de variable — src/facture.js:3 — Renommer
3. 🟡 Moyenne message trop technique — src/page.js:8 — Corriger

## Suite donnée aux constats

| Constat | Décision | Raison |
|---|---|---|
| 1 | corrigé | |
| 2 | écarté | lisible tel quel |

## Test par la personne

- **Date** : {{AAAA-MM-JJ}}
- **Résultat** : ✅ concluant | ❌ non concluant | ⏳ reporté au test groupé de fin de plan (mode autonome)
`;
const FICHE = "# Fiche\n\n## Les étapes\n\n### Étape 1 – Créer une facture\n\n1. Cliquez sur **Nouvelle facture**, en haut à droite.\n2. Tapez `Dupont`.\n\n### Étape 2 – Autre\n\n1. …\n";

test("résumé de fin : dernier rapport lu (verdicts, décisions, constats ouverts, test au modèle) et première étape d'une fiche", () => {
  const r = lireDernierRapport(projet({ "r.md": RAPPORT_COMPLET }) + "/r.md");
  assert.deepStrictEqual([r.verdict, r.verification, r.corriges, r.ecartes, r.test], ["⚠️ À corriger", "✅ Prouvé", 1, 1, "—"]);
  assert.deepStrictEqual(r.ouverts, ["🟡 Moyenne message trop technique — src/page.js:8 — Corriger"]);
  const clos = lireDernierRapport(projet({ "r.md": RAPPORT_COMPLET + "\n## Relecture de contrôle\n\n- **Points restants** : aucun\n" }) + "/r.md");
  assert.deepStrictEqual(clos.ouverts, []);
  assert.strictEqual(premiereEtape(FICHE), "Étape 1 – Créer une facture : Cliquez sur **Nouvelle facture**, en haut à droite.");
  assert.strictEqual(premiereEtape("# Fiche sans étape\n"), null);
});

test("résumé de fin : tableau des tâches, critères, constats ouverts, fiche ; pièces absentes nommées ; même texte à chaque lancement", () => {
  const d = projet({
    "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": "# Plan – Facturer\n\n## Tâches\n\n- [x] **T1 – Total** · US-001\n- [ ] **T2 – Liste** · US-001\n",
    [`${REVUES}/T1-2026-11-30.md`]: RAPPORT_COMPLET,
    "aidd_docs/tasks/g/SMOKE-TEST-US-001-T1-total.md": FICHE,
  });
  const criteres = "criteres: US-001 · preuve à jour, verte\ncritere 1 (Cas nominal) · ✅ automatique · US-001-1 (2 tests)\n";
  const texte = resumeUs(d, "US-001", criteres);
  assert.strictEqual(texte, resumeUs(d, "US-1", criteres), "même texte, sans date");
  assert.match(texte, /^## Bilan de US-001 – Facturer$/m);
  assert.match(texte, /^Tâches terminées : 1\/2$/m);
  assert.match(texte, /^\| T1 – Total \| ⚠️ À corriger \| ✅ Prouvé \| 1 \/ 1 \| — \| — \| \[T1-2026-11-30\.md\]\(aidd_docs\/tasks\/g\/revues\/PLAN-SPEC-US-001-a\/T1-2026-11-30\.md\) \|$/m);
  assert.match(texte, /^\| T2 – Liste \| absent \| — \| — \| — \| — \| absent \|$/m);
  assert.match(texte, /```\ncriteres: US-001 · preuve à jour, verte\ncritere 1 \(Cas nominal\) · ✅ automatique/);
  assert.match(texte, /^- T1 : 🟡 Moyenne message trop technique .*\(\[rapport\]\(aidd_docs\/tasks\/g\/revues\/PLAN-SPEC-US-001-a\/T1-2026-11-30\.md\)\)$/m);
  assert.match(texte, /^- \[SMOKE-TEST-US-001-T1-total\.md\]\(aidd_docs\/tasks\/g\/SMOKE-TEST-US-001-T1-total\.md\) · première étape : Étape 1 – Créer une facture/m);
  assert.match(resumeUs(d, "US-009", ""), /aucun plan pour US-009/);
  const sansFiche = projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": "# Plan\n\n## Tâches\n\n- [ ] **T1 – A** · US-001\n" });
  assert.match(resumeUs(sansFiche, "US-001", ""), /^Fiche de test : absent$/m);
  assert.match(resumeUs(sansFiche, "US-001", ""), /^Constats encore ouverts|^aucun$/m);
});

test("résumé de fin : le commit d'une tâche est retrouvé par « (Tn) » et « Réf. : US-XXX »", { skip: spawnSync("git", ["--version"]).error ? "git absent" : false }, () => {
  const d = projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": "# Plan\n\n## Tâches\n\n- [x] **T1 – A** · US-001\n- [x] **T2 – B** · US-001\n", "a.txt": "a" });
  const git = (...a) => spawnSync("git", a, { cwd: d, encoding: "utf8" });
  git("init", "-q");
  git("-c", "user.email=t@example.com", "-c", "user.name=T", "commit", "-q", "--allow-empty", "-m", "feat(T1): ajoute le total", "-m", "Réf. : US-001");
  git("-c", "user.email=t@example.com", "-c", "user.name=T", "commit", "-q", "--allow-empty", "-m", "feat(T2): autre US", "-m", "Réf. : US-002");
  const hash = git("log", "-1", "--skip=1", "--format=%h").stdout.trim();
  const texte = resumeUs(d, "US-001", "");
  assert.match(texte, new RegExp(`^\| T1 – A \| absent \| — \| — \| — \| ${hash} \| absent \|$`, "m"));
  assert.match(texte, /^\| T2 – B \| absent \| — \| — \| — \| — \| absent \|$/m);
});

test("pulse-aidd bilan transmet ses arguments (--repetes, US-XXX)", { skip: spawnSync("bash", ["--version"]).error ? "bash absent" : false }, () => {
  const outil = path.join(__dirname, "..", "bin", "pulse-aidd").split(path.sep).join("/");
  const d = projet({ "aidd_docs/tasks/g/PLAN-SPEC-US-001-a.md": PLAN });
  assert.match(spawnSync("bash", [outil, "bilan", "--repetes"], { cwd: d, encoding: "utf8" }).stdout, /^repetes: aucun/);
  assert.match(spawnSync("bash", [outil, "bilan", "US-001"], { cwd: d, encoding: "utf8" }).stdout, /^## Bilan de US-001/);
});
