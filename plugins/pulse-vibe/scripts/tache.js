#!/usr/bin/env node
// Pulse – les transitions d'une tâche, chacune en un seul appel (`pulse-aidd tache`), pour /pulse:spirc et /pulse:implement.
// Chaque échange renvoie toute la conversation : la tenue de dossier (plan, marqueur, tests figés, fichiers préparés) se fait
// donc ici, sans rien décider. Un contrôle qui ne passe pas arrête tout avant la première écriture : code 1 et « a-faire: … ».
//
//   pulse-aidd tache commencer <US> <Tn>        libère les tests de la tâche précédente, « [~] » au plan, étape du marqueur
//                                               (test, ou realisation quand « Tests » vaut « aucun »), puis la carte de la tâche
//   pulse-aidd tache terminer <US> <Tn> --message "<sujet>" [--remarque "<texte>"] [--ecart "<raison>"] [--avec <f,f>]
//                                       [--laisser <f,f>] [--construction] [--readme-ok]
//       vérifie la relecture (`revue`), celle de contrôle après un constat corrigé, les écarts avec le plan, .env, le README de la dernière tâche et la preuve ; puis « [x] »,
//       ligne au journal, fichiers du sujet préparés, clés et règles (`verifier --index`). Le commit reste à lancer
//       (`&& git commit …`) : ses garde-fous s'y appliquent.
//   pulse-aidd tache relire <US>                avant les relectures de fin : in-progress.md, commit de départ, fichiers changés,
//                                               secrets de l'historique
//   pulse-aidd tache noter <US> "<remarque>"…   une ligne au journal du plan par remarque
//
// (« Rouge confirmé » : `pulse-aidd tests-figes figer`, tests-figes.js)
//
// Module : commencer, terminer, relire, noter (racine, …) → { code, texte }.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { trouverUs, ecartsTache, lireTachesDetaillees, horsFichier } = require("./verifier-plan");
const { revueDeTache } = require("./etat");

const TEST = /(^|\/)(__tests__|tests?|e2e)\/|\.(test|spec)\.[a-z0-9]+$/i;
const posix = (f) => f.split(path.sep).join("/");
const rel = (racine, f) => posix(path.relative(racine, f));
const refus = (...lignes) => ({ code: 1, texte: ["pret: non", ...lignes].join("\n") });
const bien = (...lignes) => ({ code: 0, texte: lignes.flat().filter(Boolean).join("\n") });
const git = (racine, ...args) => spawnSync("git", ["-c", "core.quotepath=off", ...args], { cwd: racine, encoding: "utf8", windowsHide: true });
const lignesGit = (racine, ...args) => (git(racine, ...args).stdout || "").split(/\r?\n/).filter(Boolean);
const aujourdhui = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const realisation = (racine, ...args) => spawnSync(process.execPath, [path.join(__dirname, "realisation.js"), ...args], { cwd: racine, encoding: "utf8", windowsHide: true });

/** Le plan de l'US et la tâche demandée : { fichier, texte, taches, tache }, ou { erreur }. */
function lirePlan(racine, us, id) {
  const f = /^US-?\d+$/i.test(us || "") ? trouverUs(racine, us) : null;
  if (!f) return { erreur: `aucun plan pour « ${us || ""} » : donnez l'US, par exemple US-003` };
  const texte = fs.readFileSync(f.plan, "utf8");
  const taches = lireTachesDetaillees(texte);
  const tache = id && taches.find((t) => t.id === String(id).toUpperCase());
  if (id !== undefined && !tache) return { erreur: `la tâche « ${id || ""} » n'est pas dans ${rel(racine, f.plan)}` };
  return { fichier: f.plan, texte, taches, tache };
}

const caseDe = (id) => new RegExp(`^(- \\[)(.)(\\]\\s+\\*\\*${id}\\s*[–—-])`, "mi");
const cocher = (texte, id, signe) => texte.replace(caseDe(id), `$1${signe}$3`);

/** Ajoute des lignes au tableau « ## Journal » ; null quand le plan n'en a pas. */
function ajouterAuJournal(texte, rangees) {
  const fin = texte.includes("\r\n") ? "\r\n" : "\n";
  const lignes = texte.split(/\r?\n/);
  const debut = lignes.findIndex((l) => /^##\s+Journal\s*$/i.test(l));
  if (debut < 0) return null;
  let derniere = -1;
  for (let i = debut + 1; i < lignes.length && !/^##\s/.test(lignes[i]); i++) if (/^\s*\|/.test(lignes[i])) derniere = i;
  if (derniere < 0) return null;
  const cellule = (c) => String(c).replace(/\s*\r?\n\s*/g, " ").replace(/\\?\|/g, "\\|");
  lignes.splice(derniere + 1, 0, ...rangees.map((r) => `| ${r.map(cellule).join(" | ")} |`));
  return lignes.join(fin);
}

function commencer(racine, us, id, { pack = "" } = {}) {
  const p = lirePlan(racine, us, id || "");
  if (p.erreur) return refus(`a-faire: ${p.erreur}`);
  if (p.tache.statut === "terminee") return refus(`a-faire: ${p.tache.id} est déjà terminée dans le plan`);
  const autre = p.taches.find((t) => t.id !== p.tache.id && caseDe(t.id).exec(p.texte)[2] === "~");
  require("./tests-figes").liberer(racine, []);
  fs.writeFileSync(p.fichier, cocher(p.texte, p.tache.id, "~"), "utf8");
  const sansTest = /^aucun/i.test(p.tache.details.tests || "");
  // « test » d'abord : l'entrée directe en réalisation rappelle les tests d'abord, sans objet quand le plan n'en demande pas.
  realisation(racine, "etape", p.tache.id, "test");
  if (sansTest) realisation(racine, "etape", p.tache.id, "realisation");
  const { carte, formater } = require("./carte");
  let texteCarte = "";
  try { texteCarte = formater(carte(racine, us, p.tache.id, { pack })); } catch (e) { texteCarte = `carte: indisponible (${e.message})`; }
  const derniere = p.taches.every((t) => t.id === p.tache.id || t.statut === "terminee");
  return bien(`en-cours: ${p.tache.id} – ${p.tache.titre}`, `etape: ${sansTest ? "realisation (aucun test au plan)" : "test"}`, autre && `aussi-en-cours: ${autre.id}`, derniere && "derniere-tache: oui · README.md se complète avant la dernière preuve, dans ce commit", texteCarte);
}

/** Ce que la preuve doit couvrir : la même exigence que le garde-fou du commit (garde-preuve.js). */
function refusDePreuve(racine, us, { rapide, construction }) {
  const { juger, aDesCommandes } = require("./preuve");
  if (rapide || !aDesCommandes(racine)) return "";
  const exigences = [...require("./garde-preuve").exigencesDe(racine, us), ...(construction ? ["construction"] : [])];
  const { code, texte } = juger(racine, exigences);
  return code === 0 ? "" : texte;
}

/**
 * Les constats Critique, Haute ou Moyenne notés « corrigé » dans un rapport sans section « ## Relecture de contrôle » remplie.
 * Un verdict passé à « ✅ Validé » par qui a fait corriger ne dit pas que la correction a été relue.
 */
function corrigesSansControle(rapport) {
  const texte = rapport.replace(/<!--[\s\S]*?-->/g, "");
  const section = (titre) => (new RegExp(`^## ${titre}[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "mi").exec(texte) || [])[1] || "";
  if (/✅|⚠️|⛔|validé|corriger/i.test(section("Relecture de contrôle").replace(/\{\{[^}]*\}\}/g, ""))) return [];
  const graves = new Set([...section("Constats").matchAll(/^\s*(\d+)[.)]\s*(?:\*\*)?(?:🔴|🟠|🟡)/gmu)].map((m) => m[1]));
  const corriges = [...section("Suite donnée aux constats").matchAll(/^\|([^|]*)\|\s*\**corrigé/gimu)].flatMap((m) => m[1].match(/\d+/g) || []);
  return [...new Set(corriges)].filter((n) => graves.has(n));
}

function terminer(racine, us, id, { message = "", remarque = "", ecart = "", avec = [], laisser = [], construction = false, readmeOk = false } = {}) {
  const p = lirePlan(racine, us, id || "");
  if (p.erreur) return refus(`a-faire: ${p.erreur}`);
  const t = p.tache;
  const numeroUs = /US-\d+/i.exec(path.basename(p.fichier))[0].toUpperCase();
  if (t.statut === "terminee") return refus(`a-faire: ${t.id} est déjà terminée dans le plan`);
  if (!message.trim()) return refus('a-faire: donnez le sujet du commit : --message "feat(T1): …"');
  if (!message.includes(`(${t.id})`)) return refus(`a-faire: le sujet porte la tâche : "feat(${t.id}): …"`);
  if (message.length > 72) return refus(`a-faire: sujet de ${message.length} caractères, 72 au plus`);
  const etat = require("./realisation").lire(racine) || {};
  const rapide = etat.rythme === "rapide";

  const manques = [];
  const revue = revueDeTache(racine, t.id);
  const memePlan = revue.plan === rel(racine, p.fichier);
  if (!memePlan) manques.push(`${t.id} existe aussi dans ${revue.plan} : suivez l'étape commit (pulse-aidd etape commit --tache)`);
  else if (revue.reprendre !== "commit" && !(rapide && revue.reprendre === "examen")) manques.push(`relecture : reprendre à « ${revue.reprendre} » (rapport : ${revue.rapport})`);

  if (memePlan && !rapide && revue.rapport !== "aucun") {
    const sans = corrigesSansControle(fs.readFileSync(path.join(racine, revue.rapport), "utf8"));
    if (sans.length) manques.push(`relecture de contrôle absente de ${revue.rapport} : constat${sans.length > 1 ? "s" : ""} ${sans.join(", ")} corrigé${sans.length > 1 ? "s" : ""} sans que les relecteurs soient repassés (pulse-aidd reference examen.md, § 4)`);
  }

  const modifies = [...new Set([...lignesGit(racine, "diff", "--name-only", "HEAD"), ...lignesGit(racine, "ls-files", "--others", "--exclude-standard")])]
    .filter((f) => !horsFichier(path.join(racine, f)));
  const nouveaux = new Set(lignesGit(racine, "ls-files", "--others", "--exclude-standard"));
  const choisis = avec.map((f) => posix(path.normalize(f)));
  const inconnus = choisis.filter((f) => !modifies.includes(f));
  if (inconnus.length) manques.push(`--avec : fichiers sans changement : ${inconnus.join(", ")}`);
  if (choisis.length && !ecart) manques.push('--avec : ajoutez la raison, --ecart "…"');
  const e = ecartsTache(racine, us, t.id, modifies);
  const horsPlan = e.modifies.filter((f) => !e.prevus.includes(f) && !e.prevus.some((d) => d.endsWith("/") && f.startsWith(d)));
  const suivisHorsPlan = horsPlan.filter((f) => !nouveaux.has(f) && !choisis.includes(f));
  const nouveauxHorsPlan = horsPlan.filter((f) => nouveaux.has(f) && !choisis.includes(f) && !laisser.includes(f));
  if (nouveauxHorsPlan.length) manques.push(`nouveaux fichiers hors du plan : ${nouveauxHorsPlan.join(", ")} (nécessaires à la tâche : --avec <fichiers> --ecart "<raison>" ; restes : --laisser <fichiers>)`);
  if (suivisHorsPlan.length) manques.push(`modifiés hors du plan : ${suivisHorsPlan.join(", ")} (à garder : --avec <fichiers> --ecart "<raison>" ; sinon, annulez ce changement)`);
  const intacts = e.constats.filter((c) => /n'a pas changé/.test(c.message)).map((c) => c.message);
  if (intacts.length && !ecart) manques.push(`${intacts.join(" ; ")} (voulu : --ecart "<raison>")`);

  const suivisEnv = lignesGit(racine, "ls-files").filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !/\.example$/.test(f));
  if (suivisEnv.length) manques.push(`fichier de secrets suivi par Git : ${suivisEnv.join(", ")}`);
  if (git(racine, "check-ignore", "-q", "--no-index", ".env").status !== 0) manques.push(".gitignore n'exclut pas .env : ajoutez les lignes de `pulse-aidd modele gitignore.template`");

  const derniere = p.taches.every((x) => x.id === t.id || x.statut === "terminee");
  if (derniere && !readmeOk && !modifies.includes("README.md")) manques.push("dernière tâche du plan : complétez README.md (pulse-aidd reference readme-projet.md), ou --readme-ok s'il est déjà à jour");
  const preuve = refusDePreuve(racine, numeroUs, { rapide, construction });
  if (preuve) manques.push(preuve);
  if (manques.length) return refus(...manques.map((m) => `a-faire: ${m}`));

  // Les fichiers du sujet : ceux du plan, les tests, les documents de l'US, le README de la dernière tâche, ceux choisis.
  const dossier = rel(racine, path.dirname(p.fichier));
  const base = path.basename(p.fichier, ".md");
  const duSujet = (f) => e.prevus.includes(f) || e.prevus.some((d) => d.endsWith("/") && f.startsWith(d)) || TEST.test(f) || choisis.includes(f)
    || (f.startsWith(`${dossier}/`) && (f.includes(numeroUs))) || f.startsWith(`${dossier}/revues/${base}/`) || (derniere && f === "README.md");
  const sujet = [...new Set([...modifies.filter(duSujet), rel(racine, p.fichier)])].sort();
  const laisses = modifies.filter((f) => !sujet.includes(f));

  let texte = cocher(p.texte, t.id, "x");
  if (choisis.length) {
    const cites = (fs2) => fs2.map((f) => `\`${f}\``).join(", ");
    const crees = choisis.filter((f) => nouveaux.has(f));
    const changes = choisis.filter((f) => !nouveaux.has(f));
    const ajout = [crees.length && ` · à créer : ${cites(crees)}`, changes.length && ` · à modifier : ${cites(changes)}`].filter(Boolean).join("");
    const debut = texte.search(caseDe(t.id));
    texte = texte.slice(0, debut) + texte.slice(debut).replace(/^(\s+- Fichiers\s*:.*?)(\r?)$/m, (_, l, r) => l + ajout + r);
  }
  const note = [etat.autonome && "mode autonome · test reporté", rapide && "rythme rapide · relecture de l'US à la fin", remarque, ecart && `écart : ${ecart}`].filter(Boolean).join(" · ") || "—";
  const complet = ajouterAuJournal(texte, [[aujourdhui(), t.id, message, note]]);
  if (!complet) return refus("a-faire: le plan n'a pas de tableau « ## Journal » : ajoutez-le");
  fs.writeFileSync(p.fichier, complet, "utf8");
  const annuler = () => { fs.writeFileSync(p.fichier, p.texte, "utf8"); git(racine, "add", "--", rel(racine, p.fichier)); };
  const ajout = git(racine, "add", "-A", "--", ...sujet);
  if (ajout.status !== 0) { annuler(); return refus(`a-faire: git add refusé : ${(ajout.stderr || "").trim()}`); }
  const cles = spawnSync(process.execPath, [path.join(__dirname, "..", "templates", "verifier.js"), "--index"], { cwd: racine, encoding: "utf8", windowsHide: true });
  if (cles.status !== 0) { annuler(); return refus("a-faire: le contrôle des fichiers préparés refuse le commit", `${cles.stdout || ""}${cles.stderr || ""}`.trim()); }
  const dejaPrepares = lignesGit(racine, "diff", "--cached", "--name-only").filter((f) => !sujet.includes(f));
  realisation(racine, "etape", t.id, "commit");
  const suivante = p.taches.find((x) => x.id !== t.id && x.statut !== "terminee");
  return bien(
    "pret: oui", `fichiers: ${sujet.join(", ")}`,
    dejaPrepares.length && `deja-prepares-hors-sujet: ${dejaPrepares.join(", ")}`,
    laisses.length && `laisses-hors-du-commit: ${laisses.join(", ")}`,
    suivante ? `suivante: ${suivante.id} – ${suivante.titre}` : "suivante: aucune, relectures de fin",
    etat.autonome && "mode autonome : enchaînez dans ce même tour, jusqu'au test groupé",
  );
}

/** Le commit d'avant la première tâche du plan, retrouvé par les messages du journal ; "" sinon. */
function departDe(racine, texte) {
  const sujets = new Set([...texte.matchAll(/^\|[^|]*\|\s*T\d+\s*\|\s*((?:\\\||[^|])+?)\s*\|/gm)].map((m) => m[1].replace(/\\\|/g, "|")));
  const commits = lignesGit(racine, "log", "--format=%H%x09%s").map((l) => l.split("\t")).filter(([, s]) => sujets.has(s));
  if (!commits.length) return "";
  return (git(racine, "rev-parse", "--short", `${commits[commits.length - 1][0]}^`).stdout || "").trim();
}

function relire(racine, us) {
  const p = lirePlan(racine, us);
  if (p.erreur) return refus(`a-faire: ${p.erreur}`);
  const reste = p.taches.filter((t) => t.statut !== "terminee").map((t) => t.id);
  const etat = require("./realisation").lire(racine) || {};
  const numeroUs = /US-\d+/i.exec(path.basename(p.fichier))[0].toUpperCase();
  const d = new Date();
  const heure = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  fs.writeFileSync(path.join(racine, "aidd_docs", "tasks", "in-progress.md"), [
    "# Travail en cours", "",
    "> Tenu par Pulse. Ce fichier note où en est le travail, pour le retrouver après la fermeture de la session ou un `/clear`. Non enregistré dans Git.", "",
    `- **Commande** : /pulse:${etat.commande || "spirc"} ${numeroUs}`, "- **Étape** : relectures de fin", `- **Mis à jour le** : ${aujourdhui()} ${heure}`,
    `- **Pour reprendre** : /pulse:spirc ${numeroUs}`, "", "## Décision en attente", "", "aucune : les relectures de fin sont en cours", "",
  ].join("\n"), "utf8");
  const depart = departDe(racine, p.texte);
  const secrets = spawnSync(process.execPath, [path.join(__dirname, "..", "skills", "secrets", "scripts", "secrets.js"), "historique"], { cwd: racine, encoding: "utf8", windowsHide: true });
  return bien(
    reste.length && `taches-restantes: ${reste.join(", ")}`,
    `depart: ${depart || "introuvable (git log)"}`,
    depart && ["changements:", ...lignesGit(racine, "diff", "--stat", `${depart}..HEAD`)],
    "secrets-historique:", `${secrets.stdout || ""}${secrets.stderr || ""}`.trim(),
    "in-progress.md: écrit",
  );
}

function noter(racine, us, remarques) {
  const p = lirePlan(racine, us);
  if (p.erreur) return refus(`a-faire: ${p.erreur}`);
  if (!remarques.length) return refus("a-faire: donnez la remarque à noter");
  const texte = ajouterAuJournal(p.texte, remarques.map((r) => [aujourdhui(), "—", "—", r]));
  if (!texte) return refus("a-faire: le plan n'a pas de tableau « ## Journal » : ajoutez-le");
  fs.writeFileSync(p.fichier, texte, "utf8");
  return bien(`journal: ${remarques.length} ligne${remarques.length > 1 ? "s" : ""} · ${rel(racine, p.fichier)}`);
}

const USAGE = 'Usage : pulse-aidd tache commencer <US> <Tn> | terminer <US> <Tn> --message "<sujet>" [--remarque "…"] [--ecart "…"] [--avec <f,f>] [--laisser <f,f>] [--construction] [--readme-ok] | relire <US> | noter <US> "<remarque>"…';

function principal(args, racine) {
  const valeurs = { "--message": "", "--remarque": "", "--ecart": "", "--avec": "", "--laisser": "", "--pack": "" };
  const drapeaux = new Set();
  const reste = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] in valeurs) valeurs[args[i]] = args[++i] || "";
    else if (args[i] === "--construction" || args[i] === "--readme-ok") drapeaux.add(args[i]);
    else if (args[i].startsWith("--")) return refus(`a-faire: option inconnue ${args[i]}`, USAGE);
    else reste.push(args[i]);
  }
  const [action, ...x] = reste;
  if (action === "commencer") return commencer(racine, x[0], x[1], { pack: valeurs["--pack"] });
  if (action === "terminer")
    return terminer(racine, x[0], x[1], {
      message: valeurs["--message"], remarque: valeurs["--remarque"], ecart: valeurs["--ecart"],
      avec: valeurs["--avec"].split(",").map((f) => f.trim()).filter(Boolean),
      laisser: valeurs["--laisser"].split(",").map((f) => posix(path.normalize(f.trim()))).filter((f) => f && f !== "."),
      construction: drapeaux.has("--construction"), readmeOk: drapeaux.has("--readme-ok"),
    });
  if (action === "relire") return relire(racine, x[0]);
  if (action === "noter") return noter(racine, x[0], x.slice(1));
  return { code: 1, texte: USAGE };
}

module.exports = { commencer, terminer, relire, noter, corrigesSansControle, ajouterAuJournal, departDe };

if (require.main === module) {
  let r;
  try { r = principal(process.argv.slice(2), process.cwd()); } catch (e) { r = refus(`a-faire: ${e.message}`); }
  console.log(r.texte);
  process.exitCode = r.code;
}
