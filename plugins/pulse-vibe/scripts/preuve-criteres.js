// Pulse – la preuve critère par critère (`pulse-aidd preuve criteres`) et la date des captures (`pulse-aidd preuve capture`),
// appelées par scripts/preuve.js.
//
//   criteres <US-XXX> [--tache Tn]
//     pour chaque critère d'acceptation de l'US (de la tâche seulement avec --tache : ceux que citent ses lignes
//     « Vérification »), calculé sans le modèle, à partir de la spec (scénarios étiquetés @US-XXX-n : le critère n,
//     lecture de verifier-plan.js), des tests qui citent l'étiquette dans leur titre, de la preuve et des captures ;
//     quand la preuve garde le rapport de chaque test (variable PULSE_RAPPORT_TESTS, scripts/preuve.js),
//     un scénario compte comme testé seulement si un test qui porte son étiquette a réussi dans ce lancement (« test
//     ignoré ou étiquette hors du titre » sinon) :
//       critere 1 · ✅ automatique · US-003-1 (2 tests)            scénarios automatisés testés, preuve des tests de l'US (ou de toute la suite) à jour et verte
//       critere 2 · ❓ à essayer · scénario manuel US-003-2         (aussi : scénario automatisé sans test ; partie automatique prouvée, partie manuelle)
//       critere 3 · ⚠️ preuve périmée | aucune preuve | portée insuffisante · … · relancez : …
//       critere 4 · ❌ preuve rouge · …                             la suite échoue : échecs à corriger d'abord
//       critere 5 · ❌ aucun scénario (étiquette @US-003-5 dans la spec)
//       critere 6 · ➖ dispensé · <raison>                         ligne « Dispensé : critère 6 – <raison> » du plan
//     Chaque ligne ajoute ses captures (aidd_docs/captures/US-XXX/T<n>-critere-<k>-…png) : « captures : 2 à jour »,
//     « 1 d'un état précédent », « 1 non datée ». Un critère sans preuve automatique dont aucune capture n'est à jour passe
//     « ⚠️ captures d'un état précédent · à revérifier ». Toujours le code 0 (outil de lecture).
//   capture <fichiers…>
//     date chaque capture gardée par l'empreinte actuelle du code (même calcul que la preuve : docs/ et aidd_docs/ n'y
//     comptent pas) : `git rev-parse --git-path pulse-captures.json`, propre à chaque dossier de travail. Code 0, 1 si
//     un fichier manque (rien n'est noté).
"use strict";

const fs = require("fs");
const path = require("path");
const { trouverUs, criteresDeUs, criteresCites, scenariosDeSpec, lireTachesDetaillees } = require("./verifier-plan.js");
const { normaliserUs } = require("./constats.js");

const NIVEAUX_AUTOMATISES = ["unitaire", "integration", "bout-en-bout"];
const TAILLE_MAX_TEST = 1024 * 1024;

const lireSi = (f) => {
  try {
    return fs.readFileSync(f, "utf8");
  } catch {
    return null;
  }
};
const versSlash = (f) => f.split(path.sep).join("/");

/** Les critères dispensés par le plan : « Dispensé : critère 3 – raison » → Map(3 → raison). */
function dispenses(textePlan) {
  const m = new Map();
  for (const r of (textePlan || "").matchAll(/^\s*(?:-\s*)?Dispens[ée]\s*:\s*crit[èe]re\s+(\d+)\s*[–—:-]\s*(.+?)\s*$/gim)) m.set(Number(r[1]), r[2]);
  return m;
}

/** L'intitulé court d'un critère de l'US : « 1. **Cas nominal** – … » → « Cas nominal ». */
function intitules(texteUs) {
  const section = (texteUs.split(/^## Crit[èe]res d'acceptation\s*$/im)[1] || "").split(/^## /m)[0];
  const m = new Map();
  for (const r of section.matchAll(/^\s*(\d+)\.\s+(.*)$/gm)) {
    const gras = /\*\*([^*]+)\*\*/.exec(r[2]);
    m.set(Number(r[1]), (gras ? gras[1] : r[2]).trim().slice(0, 60));
  }
  return m;
}

/** L'état de la preuve, comme `preuve etat --exiger us <US-XXX>` (portée us de cette US, ou toute la suite) : { etat: "verte"|"rouge"|"périmée"|"aucune"|"en cours"|"portée", fichiersTest, relance }. */
function etatPreuve(racine, us, outils) {
  const preuve = outils.lirePreuve(racine);
  const relance = `relancez : pulse-aidd preuve lancer --portee us ${us}${outils.finRelance(preuve)}`;
  if (!preuve) return { etat: "aucune", relance };
  if (outils.enCours(racine, preuve)) return { etat: "en cours", relance: outils.ATTENDRE };
  if (outils.empreinte(outils.etatFichiers(racine)) !== preuve.empreinte) return { etat: "périmée", relance };
  if (!preuve.ok) return { etat: "rouge", relance: "échecs à corriger d'abord : pulse-aidd preuve etat" };
  if (preuve.portee !== "suite" && !(preuve.portee === "us" && preuve.us === us)) return { etat: "portée", fichiersTest: preuve.fichiersTest || [], relance };
  return { etat: "verte", rapport: preuve.rapport || null };
}

// Un test sauté ne prouve rien : son étiquette ne compte pas quand la ligne qui la porte ouvre un test sauté
// (`it.skip(`, `test.todo(`, `xit(`, `describe.skip(`, `test.fixme(`…), ou quand un marqueur de test ignoré suit dans
// les trois lignes (Rust `#[ignore]`, sous le commentaire qui porte l'étiquette ; Python `@pytest.mark.skip`).
const LIGNE_SAUTEE = /\b(?:x(?:it|test|describe)|(?:it|test|describe)\.(?:skip|todo|fixme))\s*\(/;
const MARQUEUR_SAUTE = /#\[ignore\b|@pytest\.mark\.(?:skip|xfail)\b|@(?:Disabled|Ignore)\b/;

/** Le nombre d'étiquettes `id` du texte portées par un test qui n'est pas sauté. */
function citationsActives(contenu, motif) {
  const lignes = contenu.split(/\r?\n/);
  let n = 0;
  lignes.forEach((ligne, i) => {
    const k = (ligne.match(motif) || []).length;
    if (!k || LIGNE_SAUTEE.test(ligne) || lignes.slice(i, i + 4).some((l) => MARQUEUR_SAUTE.test(l))) return;
    n += k;
  });
  return n;
}

/** Les fichiers de test qui citent chaque étiquette de scénario (titre « US-003-1 – … »), tests sautés exclus. */
function testsParScenario(racine, ids, outils) {
  const contenus = outils.fichiersDeTest(racine).map((f) => {
    const chemin = path.join(racine, f);
    try {
      return { fichier: f, contenu: fs.statSync(chemin).size <= TAILLE_MAX_TEST ? fs.readFileSync(chemin, "utf8") : "" };
    } catch {
      return { fichier: f, contenu: "" };
    }
  });
  const m = new Map();
  for (const id of ids) {
    const motif = new RegExp(`${id}(?!\\d)`, "g");
    const cites = contenus.map((t) => ({ fichier: t.fichier, n: citationsActives(t.contenu, motif) })).filter((t) => t.n);
    m.set(id, { fichiers: cites.map((t) => t.fichier), tests: cites.reduce((n, t) => n + t.n, 0) });
  }
  return m;
}

const fichierCaptures = (racine, outils) => path.resolve(racine, outils.git(racine, ["rev-parse", "--git-path", "pulse-captures.json"]).trim());

function lireCaptures(racine, outils) {
  try {
    return JSON.parse(fs.readFileSync(fichierCaptures(racine, outils), "utf8")) || {};
  } catch {
    return {};
  }
}

/** Les captures d'un critère et leur date : { aJour, anciennes, nonDatees } (chemins relatifs à la racine). */
function capturesDuCritere(racine, us, n, notees, empreinteActuelle) {
  const dossier = path.join(racine, "aidd_docs", "captures", us);
  let noms = [];
  try {
    noms = fs.readdirSync(dossier).filter((f) => new RegExp(`^T\\d+-critere-${n}-.+\\.png$`, "i").test(f));
  } catch {
    noms = [];
  }
  const r = { aJour: [], anciennes: [], nonDatees: [] };
  for (const nom of noms) {
    const rel = `aidd_docs/captures/${us}/${nom}`;
    const e = notees[rel];
    (e === undefined ? r.nonDatees : e === empreinteActuelle ? r.aJour : r.anciennes).push(rel);
  }
  return r;
}

function texteCaptures(c) {
  const parties = [];
  if (c.aJour.length) parties.push(`${c.aJour.length} à jour`);
  if (c.anciennes.length) parties.push(`${c.anciennes.length} d'un état précédent`);
  if (c.nonDatees.length) parties.push(`${c.nonDatees.length} non datée${c.nonDatees.length > 1 ? "s" : ""}`);
  return parties.length ? ` · captures : ${parties.join(", ")}` : "";
}

/** Le calcul, sans affichage : { us, tache, preuve, lignes: [{ n, intitule, etat, texte }] } ou { erreur }. */
function calculer(racine, usBrut, tache, outils) {
  const us = normaliserUs(usBrut || "");
  if (!/^US-\d{3,}$/.test(us)) return { erreur: "numéro d'US attendu, par exemple US-003" };
  const fichiers = trouverUs(racine, us);
  if (!fichiers) return { erreur: `aucun plan pour ${us} dans aidd_docs/tasks/` };
  if (!fichiers.us) return { erreur: `le fichier ${us}-… manque à côté du plan : ses critères sont inconnus` };
  const texteUs = lireSi(fichiers.us) || "";
  const textePlan = lireSi(fichiers.plan) || "";
  let criteres = criteresDeUs(texteUs);
  if (tache) {
    const t = lireTachesDetaillees(textePlan).find((x) => x.id === tache.toUpperCase());
    if (!t) return { erreur: `tâche ${tache} introuvable dans le plan` };
    const cites = criteresCites(t.details.verification || "", us);
    criteres = criteres.filter((n) => cites.has(n));
  }
  const scenarios = fichiers.spec ? scenariosDeSpec(lireSi(fichiers.spec) || "").filter((s) => normaliserUs(s.id.replace(/-\d+$/, "")) === us) : [];
  const parTest = testsParScenario(racine, [...new Set(scenarios.map((s) => s.id))], outils);
  const preuve = etatPreuve(racine, us, outils);
  const notees = lireCaptures(racine, outils);
  const actuelle = outils.empreinte(outils.etatFichiers(racine));
  const noms = intitules(texteUs);
  const exemptes = dispenses(textePlan);

  const lignes = criteres.map((n) => {
    const debut = `critere ${n}${noms.get(n) ? ` (${noms.get(n)})` : ""}`;
    const captures = capturesDuCritere(racine, us, n, notees, actuelle);
    const suffixe = texteCaptures(captures);
    if (exemptes.has(n)) return { n, etat: "dispensé", texte: `${debut} · ➖ dispensé · ${exemptes.get(n)}` };
    const siens = scenarios.filter((s) => Number(s.id.split("-").pop()) === n);
    if (!siens.length) return { n, etat: "sans scénario", texte: `${debut} · ❌ aucun scénario (étiquette @${us}-${n} dans la spec)${suffixe}` };
    const ids = [...new Set(siens.map((s) => s.id))];
    const automatises = ids.filter((id) => siens.some((s) => s.id === id && NIVEAUX_AUTOMATISES.includes(s.niveau)));
    const manuels = ids.filter((id) => !automatises.includes(id));
    // Avec le rapport de chaque test, seuls comptent les tests réussis dans ce lancement ; sans lui, les titres lus.
    const { rapport } = preuve;
    const nombre = (id) => (rapport ? (rapport[id] || {}).reussis || 0 : parTest.get(id).tests);
    const testes = automatises.filter((id) => (rapport ? nombre(id) > 0 : parTest.get(id).fichiers.length));
    const nonLances = automatises.filter((id) => !testes.includes(id) && parTest.get(id).fichiers.length);
    const sansTest = automatises.filter((id) => !testes.includes(id) && !nonLances.includes(id));
    const decrire = (liste) => liste.map((id) => `${id} (${nombre(id)} test${nombre(id) > 1 ? "s" : ""})`).join(", ");

    // La part automatique : prouvée seulement par une preuve des tests de l'US, ou de toute la suite, à jour et verte.
    let auto = null;
    if (testes.length) {
      if (preuve.etat === "verte") auto = { icone: "✅", mot: "automatique" };
      else if (preuve.etat === "rouge") auto = { icone: "❌", mot: "preuve rouge" };
      else if (preuve.etat === "portée") {
        const couverts = testes.every((id) => parTest.get(id).fichiers.every((f) => preuve.fichiersTest.includes(f)));
        auto = couverts ? { icone: "✅", mot: "automatique (tests de la tâche)" } : { icone: "⚠️", mot: "portée insuffisante" };
      } else auto = { icone: "⚠️", mot: { aucune: "aucune preuve", "en cours": "preuve en cours" }[preuve.etat] || "preuve périmée" };
    }
    const restes = [];
    if (nonLances.length) restes.push(`test ignoré ou étiquette hors du titre ${nonLances.join(", ")}`);
    if (sansTest.length) restes.push(`scénario sans test ${sansTest.join(", ")}`);
    if (manuels.length) restes.push(`scénario manuel ${manuels.join(", ")}`);
    const relance = auto && auto.icone !== "✅" && preuve.relance ? ` · ${preuve.relance}` : "";

    if (auto && auto.icone !== "✅") return { n, etat: auto.mot, texte: `${debut} · ${auto.icone} ${auto.mot} · ${decrire(testes)}${restes.length ? ` · ${restes.join(" · ")}` : ""}${suffixe}${relance}` };
    if (auto && !restes.length) return { n, etat: "automatique", texte: `${debut} · ✅ ${auto.mot} · ${decrire(testes)}${suffixe}` };
    // Reste une part à essayer : sur l'application (verifier), puis par la personne.
    if (!captures.aJour.length && captures.anciennes.length)
      return { n, etat: "captures anciennes", texte: `${debut} · ⚠️ captures d'un état précédent · à revérifier · ${restes.join(" · ")}${suffixe}` };
    const partie = auto ? ` · automatique : ${decrire(testes)}` : "";
    return { n, etat: "à essayer", texte: `${debut} · ❓ à essayer · ${restes.join(" · ")}${partie}${suffixe}` };
  });
  return { us, tache: tache ? tache.toUpperCase() : null, preuve: preuve.etat, lignes };
}

const LIBELLE_PREUVE = { verte: "à jour, verte", rouge: "à jour, rouge", "périmée": "périmée", aucune: "aucune", "en cours": "en cours", "portée": "tests de la tâche seulement" };

function criteres(racine, args, outils) {
  const [usBrut, ...reste] = args;
  let tache = null;
  for (let i = 0; i < reste.length; i++) {
    if (reste[i] === "--tache" && /^T\d+$/i.test(reste[i + 1] || "")) tache = reste[++i];
    else {
      console.log(`criteres: option inconnue : ${reste[i]} (usage : pulse-aidd preuve criteres <US-XXX> [--tache Tn])`);
      return 0;
    }
  }
  const r = calculer(racine, usBrut, tache, outils);
  if (r.erreur) {
    console.log(`criteres: ${r.erreur}`);
    return 0;
  }
  console.log(`criteres: ${r.us}${r.tache ? ` ${r.tache}` : ""} · preuve ${LIBELLE_PREUVE[r.preuve]}`);
  if (!r.lignes.length) console.log(r.tache ? `aucun critère cité par la ligne « Vérification » de ${r.tache}` : "aucun critère d'acceptation lu dans l'US");
  for (const l of r.lignes) console.log(l.texte);
  return 0;
}

function capture(racine, fichiers, outils) {
  if (!fichiers.length) {
    console.log("capture: donnez le chemin de chaque capture gardée (usage : pulse-aidd preuve capture <fichiers…>)");
    return 1;
  }
  // Chemins réels des deux côtés : sous Windows, le dossier courant peut porter un nom court (RUNNER~1) que Git donne en long.
  const reel = (p) => {
    try {
      return fs.realpathSync.native(p);
    } catch {
      return p;
    }
  };
  const base = reel(racine);
  const relatifs = fichiers.map((f) => versSlash(path.relative(base, reel(path.resolve(f.replace(/\\/g, "/"))))));
  const manquants = relatifs.filter((f) => !fs.existsSync(path.join(racine, f)) || f.startsWith(".."));
  if (manquants.length) {
    console.log(`capture: introuvable : ${manquants.join(", ")} ; rien n'est noté`);
    return 1;
  }
  const notees = lireCaptures(racine, outils);
  const actuelle = outils.empreinte(outils.etatFichiers(racine));
  for (const f of relatifs) notees[f] = actuelle;
  const cible = fichierCaptures(racine, outils);
  fs.writeFileSync(`${cible}.${process.pid}.tmp`, JSON.stringify(notees) + "\n");
  fs.renameSync(`${cible}.${process.pid}.tmp`, cible);
  console.log(`capture: ${relatifs.length} capture${relatifs.length > 1 ? "s datées" : " datée"} par l'état actuel du code`);
  return 0;
}

module.exports = { citationsActives, criteres, capture, calculer, dispenses, intitules };
