// Tests de outils/evals/routage.js : la commande proposée lue dans une réponse, et la note des réponses (rappel,
// précision, confusions, réponses manquantes), recalculée à l'identique. Aucun appel au modèle.
// Lancer : node --test plugins/pulse-vibe/tests/evals-routage.test.js
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROUTAGE = path.join(__dirname, "..", "..", "..", "outils", "evals", "routage.js");
const CORPUS = path.join(__dirname, "..", "..", "..", "outils", "evals", "routage", "corpus.json");
const existe = fs.existsSync(ROUTAGE);
const outils = existe ? require(ROUTAGE) : {};

test("routage : la première commande /pulse:<nom> citée, ou « aucune » ; texte final d'une trace stream-json", { skip: !existe && "outils/ absent" }, () => {
  const { commandeProposee, texteFinal } = outils;
  assert.strictEqual(commandeProposee("Tapez `/pulse:fix`, puis décrivez le problème. Ensuite /pulse:review."), "fix");
  assert.strictEqual(commandeProposee("Bonne journée à vous aussi !"), "aucune");
  assert.strictEqual(commandeProposee("Lancez /pulse:get-help"), "get-help");
  const trace = [JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "/pulse:test" }] } }), JSON.stringify({ type: "result", result: "Je vous conseille /pulse:status." })].join("\n");
  assert.strictEqual(commandeProposee(texteFinal(trace)), "status");
  assert.strictEqual(texteFinal(JSON.stringify({ type: "result", subtype: "error_max_turns" })), null, "pas de réponse : réponse manquante, pas « aucune »");
});

test("routage : rappel et précision par commande, confusions, réponses manquantes ; même note sur les mêmes réponses", { skip: !existe && "outils/ absent" }, () => {
  const { noter, formater } = outils;
  const reponses = [
    { phrase: "a", attendue: "fix", obtenue: "fix" },
    { phrase: "b", attendue: "fix", obtenue: "review" },
    { phrase: "c", attendue: "review", obtenue: "review" },
    { phrase: "d", attendue: "aucune", obtenue: "status" },
    { phrase: "e", attendue: "aucune", obtenue: "aucune" },
    { phrase: "f", attendue: "status", obtenue: "erreur" },
  ];
  const note = noter(reponses);
  const ligne = (c) => note.classes.find((x) => x.classe === c);
  assert.deepStrictEqual([ligne("fix").rappel, ligne("fix").precision], [0.5, 1]);
  assert.deepStrictEqual([ligne("review").rappel, ligne("review").precision], [1, 0.5]);
  assert.deepStrictEqual([ligne("status").attendues, ligne("status").precision], [0, 0], "la réponse manquante ne compte pas comme attendue");
  assert.strictEqual(note.classes[note.classes.length - 1].classe, "aucune", "la classe « aucune » vient en dernier");
  assert.deepStrictEqual(note.confusions, [["aucune → status", 1], ["fix → review", 1]]);
  assert.deepStrictEqual(note.erreurs, ["f"]);
  assert.strictEqual(formater(note, ["corpus: x"]), formater(noter(reponses), ["corpus: x"]));
  assert.match(formater(note, []), /justes: 3\/6 · réponses manquantes 1/);
});

test("routage : le corpus sépare réglage et mesure, pour chaque commande et pour « aucune »", { skip: !fs.existsSync(CORPUS) && "corpus absent" }, () => {
  const { phrases } = JSON.parse(fs.readFileSync(CORPUS, "utf8"));
  const classes = [...new Set(phrases.map((p) => p.attendue))];
  assert.ok(classes.includes("aucune"));
  for (const c of classes) for (const partie of ["reglage", "mesure"]) assert.ok(phrases.some((p) => p.attendue === c && p.partie === partie), `${c} sans phrase « ${partie} »`);
  const commandes = fs.readdirSync(path.join(__dirname, "..", "skills"));
  for (const c of classes.filter((x) => x !== "aucune")) assert.ok(commandes.includes(c), `commande inconnue : ${c}`);
  assert.strictEqual(new Set(phrases.map((p) => p.phrase)).size, phrases.length, "phrases en double");
});
