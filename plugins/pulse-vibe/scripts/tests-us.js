// Pulse – la portée « us » de la preuve (scripts/preuve.js) : les tests de l'US en cours, sans rejouer ceux des autres.
//
//   testsDeUs(racine, us, fichiers)  les fichiers de test de l'US, parmi les fichiers de test du projet : ceux qui citent
//     une de ses étiquettes (« US-003-1 »), ceux qu'ont touchés ses commits (« US-003 » dans le message), ceux qui ne sont
//     pas encore enregistrés, et les contrôles du code écrits comme des tests (tests/structure.test.ts, tests/securite.test.ts :
//     ils jugent le code de l'US). Hors tests de bout en bout, qui ont leur propre commande.
//   suiteDue(racine, us)  vrai quand toutes les US sont finalisées avec celle-ci : aucune tâche à faire dans son plan, et
//     chaque autre US (hors « en attente ») a toutes ses tâches terminées. Toute la suite tourne alors, comme avant une mise
//     en ligne (/pulse:deploy, qui l'exige toujours).
//   suiteSeule(commande)  vrai pour un outil qui ne prend pas de fichiers de test en arguments : toute la suite tourne.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const NOM_DE_TEST = /\.(test|spec)\.[^/]+$|[_-](test|spec)\.[^/]+$|(^|\/)test_[^/]*\.py$/;
const CONTROLE_DU_CODE = /(^|[\s"'/])tests?\/(structure|architecture|securite)\.(test|spec)\.[^/\s"']+/;
const DOSSIER_NAVIGATEUR = /(^|\/)(e2e|playwright|cypress|bout-en-bout)\//i;
const OUTIL_NAVIGATEUR = /["'](@playwright\/test|playwright|cypress|selenium-webdriver)["']|^\s*(?:from|import) (?:playwright|selenium)\b/m;
const TAILLE_MAX = 1024 * 1024;
const SANS_FICHIERS = /^(?:\.\/)?(?:go|cargo|mvnw?|gradlew?|dotnet|mix|swift|make|composer|phpunit|php|flutter|dart)\b/;

const suiteSeule = (commande) => SANS_FICHIERS.test(commande.trim());

const lire = (f) => {
  try {
    return fs.statSync(f).size <= TAILLE_MAX ? fs.readFileSync(f, "utf8") : "";
  } catch {
    return null;
  }
};

/** Les fichiers des commandes Git données (séparés par \0) ; dépôt sans commit ou commande refusée : aucun. */
function fichiersGit(racine, ...args) {
  const r = spawnSync("git", args, { cwd: racine, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  return r.status === 0 ? r.stdout.split("\0").map((f) => f.trim()).filter(Boolean) : [];
}

function testsDeUs(racine, us, fichiers) {
  const etiquette = new RegExp(`${us}-\\d`);
  const touches = new Set([
    ...fichiersGit(racine, "log", "-z", "--name-only", "--format=", "--extended-regexp", `--grep=${us}([^0-9]|$)`),
    ...fichiersGit(racine, "diff", "HEAD", "--name-only", "-z"),
    ...fichiersGit(racine, "ls-files", "-o", "--exclude-standard", "-z"),
  ]);
  return fichiers.filter((f) => {
    if (DOSSIER_NAVIGATEUR.test(f)) return false;
    const contenu = lire(path.join(racine, f));
    if (contenu === null || OUTIL_NAVIGATEUR.test(contenu)) return false; // supprimé, ou bout en bout
    return CONTROLE_DU_CODE.test(f) || etiquette.test(contenu) || (touches.has(f) && NOM_DE_TEST.test(f));
  });
}

function suiteDue(racine, us) {
  try {
    const { lireUs, EN_ATTENTE } = require("./etat.js");
    const liste = lireUs(racine);
    const celle = liste.find((u) => u.id === us);
    const aRealiser = (u) => u.plan.taches.filter((t) => !t.miseEnLigne);
    if (!celle || !celle.plan || !aRealiser(celle).length || aRealiser(celle).some((t) => t.statut === "a-faire")) return false;
    return liste
      .filter((u) => u !== celle && u.priorite !== EN_ATTENTE)
      .every((u) => u.plan && aRealiser(u).length > 0 && aRealiser(u).every((t) => t.statut === "terminee"));
  } catch {
    return false;
  }
}

module.exports = { testsDeUs, suiteDue, suiteSeule, CONTROLE_DU_CODE };
