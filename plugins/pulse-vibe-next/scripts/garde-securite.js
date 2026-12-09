// Pulse Next.js – contrôles de sécurité avant une écriture (Write, Edit, MultiEdit), appelés par scripts/garde.js.
// Chaque contrôle compare le fichier avant et après l'écriture : seul ce que l'écriture ajoute compte, un état déjà
// présent ne bloque pas les autres modifications du fichier.
//
// Niveaux (doctrine des hooks, CLAUDE.md du dépôt) :
//  - exiger (« ask », accord de la personne) :
//    npm-ci-remplace   `npm install` ajouté dans Dockerfile, scripts/deployer.sh ou .github/workflows/ (le lock n'est plus
//                      respecté) ; alternative : `npm install --package-lock-only` en local, puis committer le lock ;
//    hsts-elargi       `includeSubDomains` ou `preload` ajouté à HSTS dans next.config ; alternative : la consigne de
//                      mise en ligne, qui vérifie d'abord chaque sous-domaine ;
//    eval-en-ligne     `'unsafe-eval'` hors de la branche `enDeveloppement` de la CSP ; alternative : la source exacte du
//                      service dans `sources` ;
//  - refuser (« deny », secret écrit) :
//    secret-public     src/config/env-public.ts déclare un NEXT_PUBLIC_…SECRET|PRIVATE|PASSWORD|TOKEN ; alternative :
//                      src/config/env.ts, lu par `env` côté serveur.
// Une écriture par une commande (sed, Set-Content…) n'est pas lue ici : le contrôle de fin de tour juge le fichier.
// Désactivation ponctuelle : PULSE_GARDE_SECURITE_OFF=1.
"use strict";

const SANS_FIN = "\n\nExpliquez simplement à la personne ce que ce changement aurait fait, et ce que vous proposez à la place.";

const compter = (texte, motif) => (texte.match(new RegExp(motif.source, `${motif.flags.replace("g", "")}g`)) || []).length;
const lignesAvec = (texte, motif) => texte.split(/\r?\n/).filter((l) => motif.test(l));
const sansCommentaires = (texte) => texte.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");

const REGLES = [
  {
    code: "npm-ci-remplace",
    decision: "ask",
    concerne: (rel) => /(^|\/)Dockerfile[^/]*$|^scripts\/deployer\.sh$|^\.github\/workflows\/[^/]+\.ya?ml$/.test(rel),
    // `npm install` (ou `npm i`) d'installation du projet : ni --package-lock-only, ni paquet global.
    trouver(avant, apres) {
      const motif = /\bnpm\s+(install|i)\b(?![^\n]*(--package-lock-only|\s-g\b|--global))/;
      return compter(apres, motif) > compter(avant, motif);
    },
    raison:
      "🔒 Pulse demande votre accord : cette écriture remplace `npm ci` par `npm install` dans un fichier de mise en ligne. " +
      "`npm install` peut installer d'autres versions que celles du fichier package-lock.json, vérifiées en local ; `npm ci` les respecte exactement.\n" +
      "À la place : gardez `npm ci`. Si le lock n'est plus à jour, lancez `npm install --package-lock-only` en local, puis enregistrez package-lock.json.",
  },
  {
    code: "hsts-elargi",
    decision: "ask",
    concerne: (rel) => /^next\.config\.(ts|mjs|js)$/.test(rel),
    trouver: (avant, apres) => compter(sansCommentaires(apres), /includeSubDomains|\bpreload\b/) > compter(sansCommentaires(avant), /includeSubDomains|\bpreload\b/),
    raison:
      "🔒 Pulse demande votre accord : cette écriture ajoute `includeSubDomains` ou `preload` à HSTS. Le navigateur refusera alors, pendant deux ans, " +
      "tout sous-domaine du site qui n'a pas HTTPS (une boîte mail, un ancien site, un outil interne), et `preload` ne se retire qu'en plusieurs mois.\n" +
      "À la place : suivez la consigne de mise en ligne du pack (`pulse-aidd pile contexte deploy-production`), qui fait vérifier chaque sous-domaine d'abord.",
  },
  {
    code: "eval-en-ligne",
    decision: "ask",
    concerne: (rel) => /^next\.config\.(ts|mjs|js)$/.test(rel),
    trouver(avant, apres) {
      const horsDev = (texte) => lignesAvec(sansCommentaires(texte), /'unsafe-eval'/).filter((l) => !/enDeveloppement/.test(l)).length;
      return horsDev(apres) > horsDev(avant);
    },
    raison:
      "🔒 Pulse demande votre accord : cette écriture autorise `'unsafe-eval'` dans la CSP en ligne. Un script injecté dans une page pourrait alors exécuter n'importe quel texte comme du code.\n" +
      "À la place : gardez `'unsafe-eval'` dans la seule branche `enDeveloppement`, et ajoutez dans `sources` l'adresse exacte du service qui en a besoin.",
  },
  {
    code: "secret-public",
    decision: "deny",
    concerne: (rel) => /^src\/config\/env-public\.ts$/.test(rel),
    trouver: (avant, apres) => compter(apres, /\bNEXT_PUBLIC_\w*(SECRET|PRIVATE|PASSWORD|TOKEN)\w*/) > compter(avant, /\bNEXT_PUBLIC_\w*(SECRET|PRIVATE|PASSWORD|TOKEN)\w*/),
    raison:
      "🔒 Pulse a bloqué cette écriture : une variable NEXT_PUBLIC_ est copiée dans le code envoyé au navigateur, lisible par tous. Un secret, un mot de passe ou un jeton n'y a pas sa place.\n" +
      "À la place : déclarez la variable sans NEXT_PUBLIC_ dans `server` de src/config/env.ts, et lisez-la par `env` dans le code serveur.",
  },
];

/** La décision pour une écriture de `rel` (chemin relatif à la racine) : { decision, raison, code }, ou null. */
function controler(rel, avant, apres) {
  if (process.env.PULSE_GARDE_SECURITE_OFF === "1" || apres === null) return null;
  const touchees = REGLES.filter((r) => r.concerne(rel) && r.trouver(avant, apres));
  if (!touchees.length) return null;
  const r = touchees.find((x) => x.decision === "deny") || touchees[0];
  return { decision: r.decision, raison: r.raison + SANS_FIN, code: r.code };
}

module.exports = { controler, REGLES };
