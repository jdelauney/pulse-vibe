// Tests du découpeur lexical de la visite (scripts/overview-pack/lexique.js) : cas pièges des chaînes, commentaires,
// expressions régulières, gabarits imbriqués et JSX ; imports, exports, appels en chaîne, classes, schémas Zod.
// Lancer : node --test plugins/pulse-vibe-next/tests/overview-lexique.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const L = require(path.join(__dirname, "..", "scripts", "overview-pack", "lexique.js"));

const sources = (texte, o) => L.imports(L.jetons(texte, o)).map((i) => i.source);

test("lexique : un import dans une chaîne, un commentaire ou une expression régulière n'en est pas un", () => {
  const texte = [
    `const a = "import x from 'y'";`,
    `// import z from "commentaire";`,
    `/* import w from "bloc"; */`,
    `const re = /\\/\\//g; const b = 4 / 2 / 1;`,
    "const g = `a ${`b ${c}`} import q from \"gabarit\"`;",
    `import vrai from "./vrai";`,
  ].join("\n");
  assert.deepStrictEqual(sources(texte), ["./vrai"]);
  const j = L.jetons(texte);
  assert.ok(j.some((t) => t.type === "regex" && t.valeur === "/\\/\\//g"));
  assert.strictEqual(j.filter((t) => t.type === "regex").length, 1, "4 / 2 / 1 reste une division");
  assert.strictEqual(j.find((t) => t.valeur === "vrai").ligne, 6);
});

test("lexique : formes d'import (type, sur plusieurs lignes, espace de noms, réexportation, dynamique, require)", () => {
  const texte = [
    `import type { Reservation } from "@src/core/reservations/reservation";`,
    `import {`,
    `  reserver,`,
    `  annuler as annulerReservation,`,
    `  type Statut,`,
    `} from "../cas";`,
    `import * as z from "zod";`,
    `import Defaut, { a } from "./defaut";`,
    `import "./effet.css";`,
    `export { b } from "./b";`,
    `export * from "./tout";`,
    `const m = await import("./dynamique");`,
    `const r = require("./ancien");`,
    `x.import("pas-un-import");`,
  ].join("\n");
  const i = L.imports(L.jetons(texte));
  assert.deepStrictEqual(i.map((x) => x.source), ["@src/core/reservations/reservation", "../cas", "zod", "./defaut", "./effet.css", "./b", "./tout", "./dynamique", "./ancien"]);
  assert.strictEqual(i[0].typeSeul, true);
  assert.deepStrictEqual(i[1].noms, ["reserver", "annulerReservation", "Statut"]);
  assert.strictEqual(i[1].ligne, 2);
  assert.deepStrictEqual(i[2].noms, ["z"]);
  assert.deepStrictEqual(i[3].noms, ["Defaut", "a"]);
});

test("lexique : JSX, le texte entre balises est ignoré (apostrophes), les expressions entre accolades sont lues", () => {
  const texte = [
    `import { Bouton } from "@src/components/ui/button";`,
    `export default function Page() {`,
    `  return (`,
    `    <main className="p-4">`,
    `      <h1>L'agenda d'aujourd'hui</h1>`,
    `      <Bouton onClick={() => go("/x")} disabled>Réserver l'agenda</Bouton>`,
    `      {liste.map((x) => <p key={x.id}>{x.titre}'s</p>)}`,
    `      <></>`,
    `    </main>`,
    `  );`,
    `}`,
    `export const apres = "lu";`,
  ].join("\n");
  const j = L.jetons(texte, { jsx: true });
  assert.ok(!j.some((t) => t.type === "chaine" && /agenda/.test(t.valeur)), "le texte du JSX n'est pas une chaîne");
  assert.ok(j.some((t) => t.type === "chaine" && t.valeur === "/x"));
  assert.ok(j.some((t) => t.type === "mot" && t.valeur === "map"));
  assert.deepStrictEqual(L.exportsNommes(j).map((e) => e.nom), ["Page", "apres"]);
  assert.strictEqual(j.find((t) => t.valeur === "lu").ligne, 12);
});

test("lexique : une action générée, ses appels en chaîne et son nom ; une constante typée", () => {
  const texte = [
    `"use server";`,
    `import { actionConnectee } from "@src/lib/actions";`,
    `export const creerSalleAction = actionConnectee`,
    `  .metadata({ nom: "creerSalle" })`,
    `  .inputSchema(salleSchema)`,
    `  .action(async ({ parsedInput, ctx }) => {`,
    "    return { ok: `fait ${parsedInput.titre}` };",
    `  });`,
    `export const limite: number = 3;`,
    `export async function lire() {}`,
    `export class DepotSalles implements Depot<Salle> {}`,
  ].join("\n");
  const j = L.jetons(texte);
  const e = L.exportsNommes(j);
  assert.deepStrictEqual(e.map((x) => `${x.sorte}:${x.nom}`), ["const:creerSalleAction", "const:limite", "function:lire", "class:DepotSalles"]);
  const appels = L.appelsEnChaine(j, e[0].debut);
  assert.deepStrictEqual(appels.map((a) => a.nom), ["actionConnectee", "metadata", "inputSchema", "action"]);
  assert.deepStrictEqual(L.litteral(appels[1].args), { nom: "creerSalle" });
  assert.strictEqual(appels[2].args[0].valeur, "salleSchema");
  assert.strictEqual(j[e[1].debut].valeur, "3");
  assert.deepStrictEqual(L.classes(j), [{ nom: "DepotSalles", etend: null, implemente: ["Depot", "Salle"], ligne: 11, exportee: true }]);
});

test("lexique : schéma Zod, champs de premier niveau, type en mots, facultatif, choix", () => {
  const texte = [
    `import { z } from "zod";`,
    `export const salleSchema = z.object({`,
    `  titre: z.string().min(1, "Le titre est obligatoire"),`,
    `  courriel: z.email(),`,
    `  places: z.coerce.number().int().min(1),`,
    `  niveau: z.enum(["debutant", "confirme"]).optional(),`,
    `  details: z.object({ a: z.string() }),`,
    `  "date-debut": z.iso.date(),`,
    `});`,
  ].join("\n");
  const c = L.objetZod(L.jetons(texte), "salleSchema");
  assert.deepStrictEqual(c.map((x) => [x.cle, x.type, x.optionnel]), [
    ["titre", "texte", false],
    ["courriel", "adresse e-mail", false],
    ["places", "nombre", false],
    ["niveau", "choix", true],
    ["details", "groupe de champs", false],
    ["date-debut", "date", false],
  ]);
  assert.deepStrictEqual(c[3].choix, ["debutant", "confirme"]);
  assert.strictEqual(c[0].ligne, 3);
  assert.strictEqual(L.objetZod(L.jetons(texte), "absent"), null);
});
