// Lancer : node --test plugins/pulse-vibe-next/tests/tests-en-parallele.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const { testsEnParallele } = require("../scripts/tests-en-parallele");

test("tests en parallèle : un par cœur, 20 au plus, 1 au moins", () => {
  assert.strictEqual(testsEnParallele(4), 4);
  assert.strictEqual(testsEnParallele(32), 20);
  assert.strictEqual(testsEnParallele(0), 1);
});
