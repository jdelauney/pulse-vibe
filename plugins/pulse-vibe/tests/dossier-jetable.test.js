// Tests de outils/dossier-jetable.js : chaque fichier de tests travaille dans un dossier temporaire à lui, effacé à la fin.
// Lancer : node --test plugins/pulse-vibe/tests/dossier-jetable.test.js
"use strict";
const { balayer, PREFIXE } = require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..", "..", "..");
const MODULE = path.join(RACINE, "outils", "dossier-jetable.js");

test("chaque fichier de tests du dépôt charge le dossier jetable avant tout autre module", () => {
  const dossiers = [...fs.readdirSync(path.join(RACINE, "plugins")).map((p) => path.join(RACINE, "plugins", p, "tests")), path.join(RACINE, "cli", "tests")];
  const fichiers = dossiers.filter((d) => fs.existsSync(d)).flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith(".test.js")).map((f) => path.join(d, f)));
  assert.ok(fichiers.length > 100, `${fichiers.length} fichiers trouvés`);
  const oublis = fichiers.filter((f) => !/^[^\n]*require\("[./]*outils\/dossier-jetable"\)/.test(fs.readFileSync(f, "utf8").split(/\r?\n/).find((l) => /\brequire\(/.test(l) && !l.startsWith("//")) || ""));
  assert.deepStrictEqual(oublis.map((f) => path.relative(RACINE, f)), [], 'ajouter require("…/outils/dossier-jetable"); sous "use strict"');
});

test("le dossier d'un fichier de tests, et ce qu'y écrivent ses programmes, disparaît à la fin, réussite ou échec", () => {
  for (const fin of ["", "throw new Error('échec voulu');"]) {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), "base-"));
    const essai = path.join(base, "essai.test.js");
    const temoin = path.join(base, "vu.txt");
    fs.writeFileSync(
      essai,
      `require(${JSON.stringify(MODULE)});
const fs = require("fs"), os = require("os"), path = require("path");
fs.mkdtempSync(path.join(os.tmpdir(), "a-"));
require("child_process").spawnSync(process.execPath, ["-e", "require('fs').writeFileSync(require('path').join(require('os').tmpdir(), 'b.txt'), '')"]);
fs.writeFileSync(${JSON.stringify(temoin)}, [os.tmpdir(), ...fs.readdirSync(os.tmpdir()).map((n) => n.slice(0, 2))].join("\\n"));
process.chdir(os.tmpdir());
${fin}`,
    );
    const r = spawnSync(process.execPath, [essai], { encoding: "utf8", env: { ...process.env, TEMP: base, TMP: base, TMPDIR: base } });
    assert.strictEqual(r.status, fin ? 1 : 0, r.stderr);
    const [dossier, ...contenu] = fs.readFileSync(temoin, "utf8").split("\n");
    assert.ok(path.basename(dossier).startsWith(PREFIXE), dossier);
    assert.deepStrictEqual(contenu.sort(), ["a-", "b."]);
    assert.deepStrictEqual(fs.readdirSync(base).sort(), ["essai.test.js", "vu.txt"]);
  }
});

test("balayer retire les dossiers de tests de plus de 24 h, et rien d'autre", () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "balayer-"));
  const vieux = new Date(Date.now() - 25 * 3600 * 1000);
  for (const [nom, date] of [[`${PREFIXE}vieux`, vieux], [`${PREFIXE}recent`, new Date()], ["pulse-sessions", vieux]]) {
    fs.mkdirSync(path.join(base, nom));
    fs.utimesSync(path.join(base, nom), date, date);
  }
  assert.strictEqual(balayer(base), 1);
  assert.deepStrictEqual(fs.readdirSync(base).sort(), ["pulse-sessions", `${PREFIXE}recent`]);
});
