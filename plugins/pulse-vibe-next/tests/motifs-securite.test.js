// Le code fourni par le pack passe les règles de sécurité que chaque projet vérifie
// (templates/squelette/tests/helpers/motifs-securite.mjs, lu par tests/securite.test.ts du projet).
// Lancer : node --test plugins/pulse-vibe-next/tests/motifs-securite.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const PACK = path.join(__dirname, "..");
const SQUELETTE = path.join(PACK, "templates", "squelette");
const RECETTES = path.join(PACK, "references", "recettes");
const ANCRE = "const ROUTES_SANS_ORIGINE: Record<string, string> = {";

const motifs = () =>
  import(pathToFileURL(path.join(SQUELETTE, "tests", "helpers", "motifs-securite.mjs")).href);

function fichiersDe(dossier, garder) {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : fichiersDe(chemin, garder);
    return garder(chemin) ? [chemin] : [];
  });
}

/** Les blocs de code des recettes : { chemin, contenu, source, ajout }. */
function blocsDesRecettes() {
  const blocs = [];
  for (const md of fichiersDe(RECETTES, (c) => c.endsWith(".md"))) {
    const texte = fs.readFileSync(md, "utf8");
    const balise = /<!-- (fichier|ajout|remplacer): (\S+)([^\n]*?) -->\s*\n```\w*\n([\s\S]*?)\n```/g;
    for (const m of texte.matchAll(balise)) {
      blocs.push({
        chemin: m[2],
        contenu: m[4],
        // « après: <ligne> », sans les conditions qui suivent (stockage:, hebergement:, base:).
        apres: m[3].match(/ après: (.*?)(?= (stockage|hebergement|base):|$)/)?.[1] ?? null,
        ajout: m[1] !== "fichier",
        source: path.relative(PACK, md).split(path.sep).join("/"),
      });
    }
  }
  return blocs;
}

/** Routes inscrites par les recettes dans ROUTES_SANS_ORIGINE, avec celles du squelette. */
function routesSansOrigine(blocs) {
  const routes = {};
  const squelette = fs.readFileSync(path.join(SQUELETTE, "tests", "securite.test.ts"), "utf8");
  const ajouts = blocs.filter((b) => b.chemin === "tests/securite.test.ts").map((b) => b.contenu);
  for (const texte of [squelette, ...ajouts]) {
    for (const m of texte.matchAll(/"([^"]+route\.ts)":\s*\n?\s*"([^"]+)"/g)) routes[m[1]] = m[2];
  }
  return routes;
}

test("le squelette passe ses propres règles de sécurité", async () => {
  const { constater } = await motifs();
  const fichiers = ["app", "src", "next.config.ts"]
    .map((r) => path.join(SQUELETTE, r))
    .flatMap((c) => (fs.statSync(c).isDirectory() ? fichiersDe(c, () => true) : [c]))
    .map((c) => ({
      chemin: path.relative(SQUELETTE, c).split(path.sep).join("/"),
      contenu: fs.readFileSync(c, "utf8"),
    }));
  const constats = constater(fichiers, {
    routesSansOrigine: routesSansOrigine([]),
    appelsCouteux: ["getEnvoyeurEmail("],
  });
  assert.deepStrictEqual(Object.values(constats).flat(), []);
});

test("le code des recettes passe les règles de sécurité des projets", async () => {
  const { constater } = await motifs();
  const blocs = blocsDesRecettes();
  const reglages = { routesSansOrigine: routesSansOrigine(blocs), appelsCouteux: ["getEnvoyeurEmail("] };
  const relevés = [];
  for (const bloc of blocs) {
    const constats = constater([bloc], reglages);
    for (const [code, liste] of Object.entries(constats)) {
      // Un ajout à next.config.ts n'en montre qu'un morceau : le fichier complet est jugé dans le projet.
      if (code === "configuration-ouverte" && bloc.ajout) continue;
      for (const c of liste) relevés.push(`${code} ${c.chemin}:${c.ligne} (${bloc.source})`);
    }
  }
  assert.deepStrictEqual(relevés, []);
});

test("chaque inscription dans ROUTES_SANS_ORIGINE vise une route de la recette, et l'ancre du squelette", () => {
  const blocs = blocsDesRecettes();
  const squelette = fs.readFileSync(path.join(SQUELETTE, "tests", "securite.test.ts"), "utf8");
  assert.ok(squelette.split("\n").includes(ANCRE), "ancre absente du squelette");
  const routes = new Set(blocs.filter((b) => !b.ajout).map((b) => b.chemin));
  for (const bloc of blocs.filter((b) => b.chemin === "tests/securite.test.ts")) {
    assert.ok(bloc.apres?.startsWith(ANCRE), `${bloc.source} : ajout après « ${bloc.apres} »`);
    for (const m of bloc.contenu.matchAll(/"([^"]+route\.ts)"/g)) {
      assert.ok(routes.has(m[1]), `${bloc.source} : ${m[1]} n'est créée par aucune recette`);
    }
  }
});

test("contrôles de fin de tour (controles-securite.js) : aucun constat sur les entités générées, chaque base", () => {
  const { constats } = require("../scripts/controles-securite");
  const { validerDescription } = require("../scripts/entite");
  const { genererFichiers } = require("../scripts/entite-modeles");
  const { EXEMPLES } = require("../scripts/verifier-entite");
  const relevés = [];
  for (const base of ["neon", "postgres", "mariadb"])
    for (const { description } of EXEMPLES)
      for (const f of genererFichiers(validerDescription(JSON.parse(JSON.stringify(description))).entite, { base }))
        for (const c of constats(SQUELETTE, f.chemin, f.contenu)) relevés.push(`${base} ${c.message}`);
  assert.deepStrictEqual(relevés, []);
});

test("contrôles de fin de tour : aucun 🔴 sur le squelette ni sur le code des recettes", () => {
  const { constats } = require("../scripts/controles-securite");
  const relevés = [];
  for (const bloc of blocsDesRecettes()) {
    if (bloc.ajout && /^next\.config\./.test(bloc.chemin)) continue;
    for (const c of constats(SQUELETTE, bloc.chemin, bloc.contenu, { graves: true })) relevés.push(`${c.message} (${bloc.source})`);
  }
  assert.deepStrictEqual(relevés, []);
});
