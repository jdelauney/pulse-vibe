// Règles de sécurité lues dans le code du projet : une seule liste, lue par tests/securite.test.ts
// et par le contrôle de fin de tour du pack Pulse Next.js. Lecture par expressions régulières sur
// le texte sans commentaires, sans analyseur : une règle vise les formes que le projet écrit.

/**
 * @typedef {{ chemin: string, contenu: string }} Fichier
 * @typedef {{ chemin: string, ligne: number }} Constat
 * @typedef {{ routesSansOrigine: Record<string, string>, appelsCouteux: string[] }} Reglages
 * @typedef {{ code: string, message: string, concerne: (chemin: string) => boolean,
 *   trouver: (texte: string, chemin: string, reglages: Reglages) => number[] }} Verification
 */

/** Le texte sans commentaires, mêmes lignes et mêmes positions (les commentaires deviennent des espaces). */
export function sansCommentaires(texte) {
  return texte
    .replace(/\/\*[\s\S]*?\*\//g, (bloc) => bloc.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (ligne, avant) =>
      avant.padEnd(ligne.length, " "),
    );
}

/** Numéro de ligne (à partir de 1) d'une position du texte. */
function ligneDe(texte, position) {
  return texte.slice(0, position).split("\n").length;
}

/** Lignes où le motif apparaît. */
function lignesDu(texte, motif) {
  const global = new RegExp(motif.source, `${motif.flags.replace("g", "")}g`);
  return [...texte.matchAll(global)].map((m) => ligneDe(texte, m.index));
}

/** Corps de la fonction exportée `nom` (GET, POST…), accolades comprises ; null si absente. */
function corpsDe(texte, nom) {
  const debut = texte.search(
    new RegExp(`export\\s+(async\\s+)?function\\s+${nom}\\b`),
  );
  if (debut < 0) return null;
  const ouverture = texte.indexOf("{", texte.indexOf(")", debut));
  let profondeur = 0;
  for (let i = ouverture; i < texte.length; i++) {
    if (texte[i] === "{") profondeur++;
    if (texte[i] === "}" && --profondeur === 0) {
      return { position: ouverture, texte: texte.slice(ouverture, i + 1) };
    }
  }
  return null;
}

const estSource = (chemin) =>
  /\.(ts|tsx)$/.test(chemin) &&
  !/(^|\/)(__tests__|node_modules|\.next)\//.test(chemin) &&
  !/\.test\.tsx?$/.test(chemin);
const estRoute = (chemin) => /(^|\/)route\.ts$/.test(chemin);
const estServeurPublic = (chemin) =>
  estRoute(chemin) || /\.webhook\.ts$/.test(chemin);
const estAction = (texte) => /^\s*["']use server["'];?/.test(texte);
const METHODES_QUI_ECRIVENT = ["POST", "PUT", "PATCH", "DELETE"];
const CLIENTS_D_ACTION =
  /^(actionPublique|actionConnectee|actionAdmin|actionFormulairePublic)\b/;

/** @type {Verification[]} */
export const VERIFICATIONS = [
  {
    code: "action-sans-client",
    message:
      "Une action serveur passe par actionPublique, actionConnectee, actionAdmin (recette admin) ou actionFormulairePublic (src/lib/safe-action.ts) : session, schéma et journal en dépendent.",
    concerne: estSource,
    trouver(texte) {
      if (!estAction(texte)) return [];
      const fonctions = lignesDu(texte, /^export\s+(async\s+)?function\s/m);
      const constantes = [
        ...texte.matchAll(/^export\s+const\s+\w+\s*=\s*([^\s;]+)/gm),
      ]
        .filter((m) => !CLIENTS_D_ACTION.test(m[1]))
        .map((m) => ligneDe(texte, m.index));
      return [...fonctions, ...constantes];
    },
  },
  {
    code: "route-sans-origine",
    message:
      "Une route qui écrit (POST, PUT, PATCH, DELETE) vérifie l'origine de la requête, ou figure dans ROUTES_SANS_ORIGINE de tests/securite.test.ts avec sa raison (signature, jeton dans l'adresse).",
    concerne: estRoute,
    trouver(texte, chemin, reglages) {
      if (chemin in reglages.routesSansOrigine) return [];
      if (/headers\.get\(\s*["']origin["']\s*\)/.test(texte)) return [];
      return METHODES_QUI_ECRIVENT.flatMap((m) =>
        lignesDu(
          texte,
          new RegExp(`export\\s+(async\\s+)?(function|const)\\s+${m}\\b`),
        ),
      );
    },
  },
  {
    code: "get-qui-ecrit",
    message:
      "Une route GET ne modifie rien : un lien, un robot ou une image peut l'appeler. Passez l'écriture par une action ou une route POST.",
    concerne: estRoute,
    trouver(texte) {
      const get = corpsDe(texte, "GET");
      if (!get) return [];
      return lignesDu(get.texte, /\.(insert|update|delete)\(/).map(
        (l) => ligneDe(texte, get.position) + l - 1,
      );
    },
  },
  {
    code: "sql-brut",
    message:
      "sql.raw() reçoit seulement un texte fixe : une valeur saisie y devient du SQL. Passez les valeurs par le gabarit sql`…` de Drizzle, qui les envoie à part.",
    concerne: estSource,
    trouver(texte) {
      return lignesDu(texte, /sql\.raw\(\s*(?!(["'])[^"'`$]*\1\s*\))/);
    },
  },
  {
    code: "corps-sans-borne",
    message:
      "Le corps d'une requête se lit avec lireCorpsBorne ou lireOctetsBornes (src/lib/securite/corps-borne.ts) : json(), text(), arrayBuffer() et formData() lisent tout, quelle que soit la taille.",
    concerne: estServeurPublic,
    trouver(texte) {
      return lignesDu(
        texte,
        /\b(request|requete|req)\.(json|text|arrayBuffer|formData)\(\)/,
      );
    },
  },
  {
    code: "redirection-ouverte",
    message:
      "Une adresse de retour lue dans l'adresse de la page passe par cheminDeRetour (src/lib/securite/chemin-de-retour.ts) : sinon, un lien piégé renvoie vers un autre site.",
    concerne: estSource,
    trouver(texte) {
      return texte
        .split("\n")
        .flatMap((ligne, i) =>
          /\b(redirect|permanentRedirect|router\.push|router\.replace)\(/.test(
            ligne,
          ) &&
          /searchParams|\bparams\.get\(/.test(ligne) &&
          !ligne.includes("cheminDeRetour(")
            ? [i + 1]
            : [],
        );
    },
  },
  {
    code: "secret-public",
    message:
      "Une variable NEXT_PUBLIC_ est lisible par tous dans le navigateur : un secret, un mot de passe ou un jeton va dans src/config/env.ts, sans NEXT_PUBLIC_.",
    concerne: estSource,
    trouver(texte) {
      return lignesDu(
        texte,
        /\bNEXT_PUBLIC_\w*(SECRET|PRIVATE|PASSWORD|TOKEN)\w*/,
      );
    },
  },
  {
    code: "secret-compare",
    message:
      "Un secret se compare avec secretEgal ou porteurValide (src/lib/securite/secret-egal.ts) : === laisse deviner le secret au temps de réponse.",
    concerne: estSource,
    trouver(texte) {
      return lignesDu(
        texte,
        /([!=]==\s*(env\.)?[A-Z0-9_]*(SECRET|TOKEN|API_KEY)\b)|(\b(env\.)?[A-Z0-9_]*(SECRET|TOKEN|API_KEY)\s*[!=]==)/,
      );
    },
  },
  {
    code: "configuration-ouverte",
    message:
      "next.config.ts : poweredByHeader reste à false, aucun réglage dangerously… à true, pas de source maps publiées, et chaque remotePatterns nomme un domaine précis.",
    concerne: (chemin) => /^next\.config\.(ts|mjs|js)$/.test(chemin),
    trouver(texte) {
      const constats = lignesDu(
        texte,
        /(\bdangerously\w*\s*:\s*true|productionBrowserSourceMaps\s*:\s*true|hostname\s*:\s*["']\*{1,2}["'])/,
      );
      if (!/poweredByHeader\s*:\s*false/.test(texte)) constats.push(1);
      return constats;
    },
  },
  {
    code: "envoi-sans-limite",
    message:
      "Une action qui envoie un e-mail ou appelle un service payant est limitée : exigerLimite (recette limite), ou actionFormulairePublic pour un formulaire public.",
    concerne: estSource,
    trouver(texte, _chemin, reglages) {
      if (!estAction(texte)) return [];
      if (/exigerLimite|actionFormulairePublic/.test(texte)) return [];
      return reglages.appelsCouteux.flatMap((appel) =>
        texte
          .split("\n")
          .flatMap((ligne, i) => (ligne.includes(appel) ? [i + 1] : [])),
      );
    },
  },
];

/**
 * Les constats des règles sur ces fichiers (chemins relatifs à la racine du projet, séparés par /).
 * @param {Fichier[]} fichiers
 * @param {Reglages} reglages
 * @returns {Record<string, Constat[]>}
 */
export function constater(fichiers, reglages) {
  /** @type {Record<string, Constat[]>} */
  const resultat = {};
  for (const verification of VERIFICATIONS) {
    resultat[verification.code] = fichiers
      .filter((f) => verification.concerne(f.chemin))
      .flatMap((f) =>
        verification
          .trouver(sansCommentaires(f.contenu), f.chemin, reglages)
          .map((ligne) => ({ chemin: f.chemin, ligne })),
      );
  }
  return resultat;
}
