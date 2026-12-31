#!/usr/bin/env node
// Pulse – le bilan chiffré des user stories du projet (`pulse-aidd bilan`), lu dans les plans et les rapports de relecture.
//
// Pour chaque US qui a un plan : ses tâches (terminées / toutes), les relectures (rapports), les relectures de contrôle
// (une par cycle de correction), les tests de la personne non concluants, les constats par gravité (🔴 Critique,
// 🟠 Haute, 🟡 Moyenne, 🔵 Basse) et les modes de réalisation lus dans les rapports. Une ligne par US, puis le total :
//   US-001 · 4/4 tâches · 5 relectures · 2 corrections · 1 test non concluant · constats 0/1/3/2 · spirc rapide
//   total · 7/9 tâches · 8 relectures · 3 corrections · 1 test non concluant · constats 0/2/5/4
// Avec aussi : les tâches validées du premier coup (aucune relecture de contrôle), les écarts au plan et les tests figés
// touchés (lignes du journal du plan), la durée du journal (premier et dernier jour) :
//   US-001 · 4/4 tâches · 5 relectures · 3 du premier coup · 2 corrections · … · constats 0/1/3/2 · 1 écart au plan · 6 jours · spirc rapide
// Puis la fiabilité des « terminé » : les tâches terminées dont /pulse:fix a corrigé une erreur après coup (ligne du journal
// du plan « démenti : <problème> », sur une tâche [x]) ; seules comptent les tâches suivies : au journal du plan depuis que
// les démentis se relèvent (SUIVI_DEPUIS). Sans démenti, aucun pourcentage : zéro relevé ne prouve rien. Il vient à partir de
// 10 tâches terminées. Seules les erreurs passées par /pulse:fix sont connues :
//   fiabilite: 18 tâches suivies · 2 démenties ensuite (US-001 T3, US-002 T5) · 88 % ont tenu
// `pulse-aidd bilan --repetes` : les familles de constats (`clean-code` § 5, S3…) vues dans au moins deux relectures,
// tous plans confondus, avec où : « repete: clean-code § 5 · 3 relectures · US-001 T2, US-002 T1, US-002 T3 ».
// `pulse-aidd bilan <US-XXX>` : le résumé de fin de l'US, en Markdown, calculé (montré tel quel par /pulse:spirc) : tableau
// des tâches (examen, vérification, constats corrigés / écartés, test, commit, rapport), preuve de chaque critère
// (`pulse-aidd preuve criteres`), constats encore ouverts, fiche de test et sa première étape ; une pièce manquante : « absent ».
// Sans date : relancé sans changement, il redonne le même texte.
// Sert à voir où le temps se perd, sur des faits. Sort toujours avec le code 0.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const lireSi = (f) => {
  try {
    return fs.readFileSync(f, "utf8");
  } catch {
    return null;
  }
};
const dossiers = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : []);
const SUIVI_DEPUIS = "2026-12-25"; // pulse 0.89.0 : première version qui note les démentis
const SEUIL_FIABILITE = 10; // en dessous, un pourcentage ne dit rien
const DEMENTI = /\|\s*d[ée]menti\s*:/i;
const GRAVITES = ["🔴", "🟠", "🟡", "🔵"];

/** Les chiffres d'un rapport de relecture (modèle « revue »). */
function lireRapport(texte) {
  const sections = texte.split(/^##[ \t]+/m);
  const constats = (sections.find((s) => /^Constats\b/.test(s)) || "").split(/\r?\n/).filter((l) => /^\d+\.\s/.test(l.trim()));
  // Un vrai constat porte une seule gravité ; la ligne du modèle (« 🔴 Critique / 🟠 Haute / … ») les porte toutes.
  const reels = constats.filter((l) => GRAVITES.filter((g) => l.includes(g)).length === 1 && !l.includes("{{"));
  const parGravite = GRAVITES.map((g) => reels.filter((l) => l.includes(g)).length);
  const resultats = [...texte.matchAll(/^[-*][ \t]+\*\*R[ée]sultat\*\*[ \t]*:(.*)$/gim)].map((m) => m[1]);
  return {
    controles: sections.filter((s) => /^Relecture de contr[ôo]le\b/i.test(s)).length,
    nonConcluants: resultats.filter((r) => !r.includes("|") && /❌|non concluant/i.test(r)).length + (/\*\*Remarque\*\*[^\n]*❌/.test(texte) ? 1 : 0),
    parGravite,
    mode: ((/^\*\*Mode\*\*\s*:\s*(.+)$/m.exec(texte) || [])[1] || "").replace(/\{\{.*?\}\}/g, "").trim(),
    familles: famillesDe(reels),
  };
}

/** Les familles citées par des lignes de constats : « clean-code § 5 », « experience § 2 », « S3 ». */
function famillesDe(lignes) {
  const familles = new Set();
  for (const l of lignes) {
    for (const m of l.matchAll(/`?([a-z][a-z-]+)`?\s*§\s*(\d+(?:\s*bis|\s*ter)?)/g)) familles.add(`${m[1]} § ${m[2].replace(/\s+/g, " ")}`);
    for (const m of l.matchAll(/\b(S\d{1,2})\b/g)) familles.add(m[1]);
    if (/\(\s*`?m[ée]moire`?\s*\)/i.test(l)) familles.add("memoire");
  }
  return [...familles];
}

/** Ce que dit le journal du plan : écarts au plan, tests figés touchés, tâches démenties après coup, durée en jours (premier au dernier jour, démentis exclus). */
function lireJournal(plan) {
  const journal = (plan.split(/^##[ \t]+Journal\b/m)[1] || "").split(/^##[ \t]/m)[0];
  const lignes = journal.split(/\r?\n/).filter((l) => /^\|\s*\d{4}-\d{2}-\d{2}/.test(l));
  const tacheDe = (l) => (/\bT\d+\b/i.exec(l.split("|")[2] || "") || [""])[0].toUpperCase();
  const dementies = [...new Set(lignes.filter((l) => DEMENTI.test(l)).map(tacheDe).filter(Boolean))];
  const dates = lignes.filter((l) => !DEMENTI.test(l)).map((l) => Date.parse(/\d{4}-\d{2}-\d{2}/.exec(l)[0])).filter((t) => !Number.isNaN(t));
  return {
    ecarts: lignes.filter((l) => /[ée]cart/i.test(l)).length,
    figesTouches: lignes.filter((l) => /tests fig[ée]s modifi[ée]s/i.test(l)).length,
    dementies,
    // Un démenti prouve à lui seul que sa tâche est suivie.
    suivies: [...new Set([...lignes.filter((l) => /\d{4}-\d{2}-\d{2}/.exec(l)[0] >= SUIVI_DEPUIS).map(tacheDe).filter(Boolean), ...dementies])],
    jours: dates.length ? Math.round((Math.max(...dates) - Math.min(...dates)) / 86400000) + 1 : 0,
  };
}

/** Le bilan de chaque US qui a un plan : [{ us, faites, total, relectures, controles, nonConcluants, parGravite, modes }]. */
function bilan(racine) {
  const taches = path.join(racine, "aidd_docs", "tasks");
  const lignes = [];
  for (const epic of dossiers(taches)) {
    for (const f of fs.readdirSync(path.join(taches, epic)).filter((x) => /^PLAN-SPEC-US-\d+-.+\.md$/i.test(x)).sort()) {
      const plan = lireSi(path.join(taches, epic, f)) || "";
      const cases = [...plan.matchAll(/^- \[(.)\]\s+\*\*(T\d+)/gm)];
      const statuts = cases.map((m) => m[1]);
      const finies = new Set(cases.filter((m) => /x/i.test(m[1])).map((m) => m[2].toUpperCase()));
      const revues = path.join(taches, epic, "revues", f.replace(/\.md$/i, ""));
      const rapports = fs.existsSync(revues) ? fs.readdirSync(revues).filter((x) => x.endsWith(".md")).sort().map((x) => ({ tache: (/^(T\d+)-/i.exec(x) || [])[1], ...lireRapport(lireSi(path.join(revues, x)) || "") })) : [];
      const somme = (cle) => rapports.reduce((n, r) => n + r[cle], 0);
      // Tâches relues du premier coup : aucun de leurs rapports n'a de relecture de contrôle.
      const parTache = new Map();
      for (const r of rapports.filter((x) => x.tache)) parTache.set(r.tache, (parTache.get(r.tache) || 0) + r.controles);
      const journal = lireJournal(plan);
      lignes.push({
        us: /^PLAN-SPEC-(US-\d+)/i.exec(f)[1].toUpperCase(),
        faites: statuts.filter((s) => /x/i.test(s)).length,
        total: statuts.length,
        relectures: rapports.length,
        premierCoup: [...parTache.values()].filter((n) => n === 0).length,
        controles: somme("controles"),
        nonConcluants: somme("nonConcluants"),
        parGravite: GRAVITES.map((_, i) => rapports.reduce((n, r) => n + r.parGravite[i], 0)),
        modes: [...new Set(rapports.map((r) => r.mode).filter(Boolean))],
        ...journal,
        dementies: journal.dementies.filter((t) => finies.has(t)),
        suivies: journal.suivies.filter((t) => finies.has(t)),
        familles: rapports.map((r) => ({ ou: `${/^PLAN-SPEC-(US-\d+)/i.exec(f)[1].toUpperCase()}${r.tache ? ` ${r.tache.toUpperCase()}` : ""}`, familles: r.familles })),
      });
    }
  }
  return lignes;
}

const pluriel = (n, mot, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`;
const formaterLigne = (nom, l) =>
  [
    nom,
    `${l.faites}/${l.total} tâches`,
    pluriel(l.relectures, "relecture"),
    `${l.premierCoup} du premier coup`,
    pluriel(l.controles, "correction"),
    pluriel(l.nonConcluants, "test non concluant", "tests non concluants"),
    `constats ${l.parGravite.join("/")}`,
    ...(l.ecarts ? [pluriel(l.ecarts, "écart au plan", "écarts au plan")] : []),
    ...(l.figesTouches ? [pluriel(l.figesTouches, "test figé touché", "tests figés touchés")] : []),
    ...(l.jours ? [pluriel(l.jours, "jour")] : []),
    ...(l.modes && l.modes.length ? [l.modes.join(", ")] : []),
  ].join(" · ");

/** La ligne « fiabilite » : les tâches suivies, et celles qu'une erreur a démenties ensuite ; [] sans tâche terminée. */
function fiabilite(lignes) {
  const faites = lignes.reduce((n, l) => n + l.faites, 0);
  if (!faites) return [];
  const suivies = lignes.reduce((n, l) => n + l.suivies.length, 0);
  if (!suivies) return [`fiabilite: non mesurée · ${pluriel(faites, "tâche terminée", "tâches terminées")} avant le suivi`];
  const dementies = lignes.flatMap((l) => l.dementies.map((t) => `${l.us} ${t}`));
  const n = dementies.length;
  if (!n) return [`fiabilite: ${pluriel(suivies, "tâche suivie", "tâches suivies")} · aucune erreur signalée par /pulse:fix (ne prouve pas qu'il n'y en a pas)`];
  const taux = suivies >= SEUIL_FIABILITE ? [`${Math.floor(((suivies - n) / suivies) * 100)} % ont tenu`] : [];
  return [`fiabilite: ${[pluriel(suivies, "tâche suivie", "tâches suivies"), `${pluriel(n, "démentie", "démenties")} ensuite (${dementies.join(", ")})`, ...taux].join(" · ")}`];
}

function formater(lignes) {
  if (!lignes.length) return "bilan: aucun plan dans aidd_docs/tasks/";
  const total = lignes.reduce(
    (t, l) => ({
      faites: t.faites + l.faites,
      total: t.total + l.total,
      relectures: t.relectures + l.relectures,
      premierCoup: t.premierCoup + l.premierCoup,
      controles: t.controles + l.controles,
      nonConcluants: t.nonConcluants + l.nonConcluants,
      parGravite: t.parGravite.map((n, i) => n + l.parGravite[i]),
      ecarts: t.ecarts + l.ecarts,
      figesTouches: t.figesTouches + l.figesTouches,
    }),
    { faites: 0, total: 0, relectures: 0, premierCoup: 0, controles: 0, nonConcluants: 0, parGravite: [0, 0, 0, 0], ecarts: 0, figesTouches: 0 },
  );
  return [...lignes.map((l) => formaterLigne(l.us, l)), formaterLigne("total", total), ...fiabilite(lignes), "constats : Critique/Haute/Moyenne/Basse"].join("\n");
}

/** Les familles de constats vues dans au moins deux relectures : [{ famille, ou: ["US-001 T2", …] }], la plus fréquente d'abord. */
function repetes(lignes) {
  const parFamille = new Map();
  for (const l of lignes) for (const r of l.familles || []) for (const fam of r.familles) parFamille.set(fam, [...(parFamille.get(fam) || []), r.ou]);
  return [...parFamille.entries()].filter(([, ou]) => ou.length >= 2).map(([famille, ou]) => ({ famille, ou })).sort((a, b) => b.ou.length - a.ou.length || a.famille.localeCompare(b.famille));
}

function formaterRepetes(liste) {
  if (!liste.length) return "repetes: aucun";
  return liste.map((r) => `repete: ${r.famille} · ${pluriel(r.ou.length, "relecture")} · ${r.ou.join(", ")}`).join("\n");
}

// ---------------------------------------------------------------- Résumé de fin d'une US

/** Une section « ## <titre> » d'un rapport, sans son titre. */
const section = (texte, titre) => (texte.split(new RegExp(`^##[ \\t]+${titre}[^\\n]*$`, "im"))[1] || "").split(/^##[ \t]/m)[0];
const valeur = (texte, cle) => ((new RegExp(`^[-*]?[ \\t]*\\*\\*${cle}\\*\\*[ \\t]*:[ \\t]*(.+)$`, "im").exec(texte) || [])[1] || "").trim();
const auModele = (v) => !v || v.includes("{{") || (v.match(/\|/g) || []).length >= 2;

/** Le dernier rapport d'une tâche, lu : verdict, vérification, constats ouverts (sans décision dans « Suite donnée aux constats »), test. */
function lireDernierRapport(chemin) {
  const texte = lireSi(chemin) || "";
  const controle = section(texte, "Relecture de contr[ôo]le");
  const constats = section(texte, "Constats")
    .split(/\r?\n/)
    .filter((l) => /^\d+\.\s/.test(l.trim()) && GRAVITES.filter((g) => l.includes(g)).length === 1 && !l.includes("{{"));
  const decisions = new Map();
  for (const l of section(texte, "Suite donn[ée]e aux constats").split(/\r?\n/)) {
    const c = /^\|\s*(\d+)\s*\|\s*([^|]*?)\s*\|/.exec(l);
    if (c && c[2] && !c[2].includes("/")) decisions.set(Number(c[1]), c[2]);
  }
  const ouverts = constats.filter((l) => !decisions.has(Number(/^\s*(\d+)\./.exec(l)[1])));
  const decide = [...decisions.values()];
  const verdict = valeur(texte.split(/^##[ \t]/m)[0], "Verdict");
  const verif = valeur(section(texte, "V[ée]rification"), "Verdict");
  const test = valeur(section(texte, "Test par la personne"), "R[ée]sultat");
  return {
    verdict: auModele(verdict) ? "—" : verdict,
    verification: auModele(verif) ? "—" : verif,
    corriges: decide.filter((d) => /corrig/i.test(d)).length,
    ecartes: decide.filter((d) => /[ée]cart/i.test(d)).length,
    ouverts: controle && /points restants\**\s*:\s*(aucun|—)/i.test(controle) ? [] : ouverts.map((l) => l.trim().replace(/^\d+\.\s*/, "")),
    test: auModele(test) ? "—" : test,
  };
}

/** Le dernier commit d'une tâche de l'US : sujet « <type>(Tn): … » et « Réf. : US-XXX » dans le message ; sinon « — ». */
function commitDeTache(racine, us, tache) {
  const r = spawnSync("git", ["log", "--format=%h%x00%s%x00%b%x1e", "-n", "500"], { cwd: racine, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) return "—";
  for (const bloc of r.stdout.split("\x1e")) {
    const [hash, sujet = "", corps = ""] = bloc.trim().split("\0");
    if (new RegExp(`^\\w+\\(${tache}\\)`, "i").test(sujet) && new RegExp(`${us}(?!\\d)`, "i").test(corps)) return hash;
  }
  return "—";
}

/** La première étape d'une fiche de test : « Étape 1 – titre : premier geste ». */
function premiereEtape(texte) {
  const etape = /^###\s+(Étape 1\b[^\n]*)\n([\s\S]*?)(?=^###\s|^##\s|$(?![\s\S]))/m.exec(texte || "");
  if (!etape) return null;
  const geste = (/^\s*1\.\s+(.+)$/m.exec(etape[2]) || [])[1];
  return `${etape[1].trim()}${geste ? ` : ${geste.trim()}` : ""}`;
}

/**
 * Le résumé de fin d'une US, en Markdown, calculé (`pulse-aidd bilan <US-XXX>`) : tableau des tâches, preuve de chaque
 * critère, constats encore ouverts, fiche de test et sa première étape. Sans date : le même projet donne le même texte.
 * Chemins relatifs à la racine du projet. Une pièce absente est écrite « absent ».
 */
function resumeUs(racine, usBrut, preuveCriteres) {
  const n = (/^US-?(\d+)$/i.exec(usBrut || "") || [])[1];
  if (!n) return "bilan: numéro d'US attendu, par exemple US-003";
  const us = `US-${n.padStart(3, "0")}`;
  const taches = path.join(racine, "aidd_docs", "tasks");
  let trouve = null;
  for (const epic of dossiers(taches))
    for (const f of fs.readdirSync(path.join(taches, epic)))
      if (new RegExp(`^PLAN-SPEC-US-0*${Number(n)}-.+\\.md$`, "i").test(f)) trouve = { epic, plan: f };
  if (!trouve) return `bilan: aucun plan pour ${us} dans aidd_docs/tasks/`;
  const dossier = path.join(taches, trouve.epic);
  const rel = (f) => path.relative(racine, f).split(path.sep).join("/");
  const plan = lireSi(path.join(dossier, trouve.plan)) || "";
  const titre = ((/^#\s+(.+)$/m.exec(plan) || [])[1] || us).trim();
  const listeTaches = [...plan.matchAll(/^- \[(.)\]\s+\*\*(T\d+)\s*[–—-]\s*(.+?)\*\*/gm)].map((m) => ({ fait: /x/i.test(m[1]), id: m[2].toUpperCase(), titre: m[3].trim() }));
  const revues = path.join(dossier, "revues", trouve.plan.replace(/\.md$/i, ""));
  const rapports = fs.existsSync(revues) ? fs.readdirSync(revues).filter((x) => x.endsWith(".md")).sort() : [];
  const fiches = fs.readdirSync(dossier).filter((f) => new RegExp(`^SMOKE-TEST-US-0*${Number(n)}-`, "i").test(f)).sort();

  const lignes = [`## Bilan de ${us} – ${titre.replace(/^Plan\s*[–—-]\s*/i, "")}`, "", `Tâches terminées : ${listeTaches.filter((t) => t.fait).length}/${listeTaches.length}`, ""];
  lignes.push("| Tâche | Examen | Vérification | Constats (corrigés / écartés) | Test | Commit | Rapport |", "|---|---|---|---|---|---|---|");
  const ouverts = [];
  for (const t of listeTaches) {
    const siens = rapports.filter((x) => new RegExp(`^${t.id}-`, "i").test(x));
    const dernier = siens[siens.length - 1];
    if (!dernier) {
      lignes.push(`| ${t.id} – ${t.titre} | absent | — | — | — | ${commitDeTache(racine, us, t.id)} | absent |`);
      continue;
    }
    const r = lireDernierRapport(path.join(revues, dernier));
    for (const o of r.ouverts) ouverts.push(`- ${t.id} : ${o} ([rapport](${rel(path.join(revues, dernier))}))`);
    lignes.push(`| ${t.id} – ${t.titre} | ${r.verdict} | ${r.verification} | ${r.corriges} / ${r.ecartes} | ${r.test} | ${commitDeTache(racine, us, t.id)} | [${dernier}](${rel(path.join(revues, dernier))}) |`);
  }
  const rapportUs = rapports.find((x) => new RegExp(`^${us}-`, "i").test(x));
  if (rapportUs) {
    const r = lireDernierRapport(path.join(revues, rapportUs));
    for (const o of r.ouverts) ouverts.push(`- ${us} : ${o} ([rapport](${rel(path.join(revues, rapportUs))}))`);
    lignes.push(`| ${us} (toute l'US) | ${r.verdict} | ${r.verification} | ${r.corriges} / ${r.ecartes} | ${r.test} | — | [${rapportUs}](${rel(path.join(revues, rapportUs))}) |`);
  }
  lignes.push("", "### Critères", "", "```", ...(preuveCriteres || "criteres: non calculés").trim().split("\n"), "```", "");
  lignes.push("### Constats encore ouverts", "", ...(ouverts.length ? ouverts : ["aucun"]), "");
  lignes.push("### Test par vous", "");
  if (!fiches.length) lignes.push("Fiche de test : absent");
  for (const f of fiches) {
    const etape = premiereEtape(lireSi(path.join(dossier, f)));
    lignes.push(`- [${f}](${rel(path.join(dossier, f))}) · ${etape ? `première étape : ${etape}` : "première étape : absent"}`);
  }
  return lignes.join("\n");
}

if (require.main === module) {
  try {
    const usDemandee = process.argv.slice(2).find((a) => /^US-?\d+$/i.test(a));
    if (usDemandee) {
      const preuve = spawnSync(process.execPath, [path.join(__dirname, "preuve.js"), "criteres", usDemandee], { cwd: process.cwd(), encoding: "utf8", windowsHide: true });
      console.log(resumeUs(process.cwd(), usDemandee, preuve.stdout));
    } else if (process.argv.includes("--repetes")) console.log(formaterRepetes(repetes(bilan(process.cwd()))));
    else console.log(formater(bilan(process.cwd())));
  } catch (e) {
    console.log(`bilan: illisible (${e.message})`);
  }
}

module.exports = { resumeUs, lireDernierRapport, premiereEtape, bilan, formater, lireRapport, lireJournal, famillesDe, repetes, formaterRepetes };
