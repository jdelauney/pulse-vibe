// Pulse – la vitesse vécue par les visiteurs, pour `pulse-aidd audit-website` : `pulse-aidd perf mesurer` sur 3 pages au plus,
// 3 passages, médiane ; V1 à V3 en reprennent les seuils (skills/perf/scripts/perf.js).
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { classer, SEUILS } = require("../../skills/perf/scripts/perf");
const { constat: c } = require("./regles-site");

const PERF = path.join(__dirname, "..", "..", "skills", "perf", "scripts", "perf.js");
const CONTROLES = {
  V1: ["vitesse", "Le contenu principal s'affiche vite (LCP)"],
  V2: ["vitesse", "La page reste stable pendant le chargement (CLS)"],
  V3: ["vitesse", "La page répond pendant le chargement (TBT)"],
};
const MESURES = [
  { code: "V1", cle: "lcp", message: "Le contenu principal met trop de temps à s'afficher sur téléphone.", lire: (v) => `${(v / 1000).toFixed(1).replace(".", ",")} s, 2,5 s visées` },
  { code: "V2", cle: "cls", message: "La page bouge pendant son chargement.", lire: (v) => `${v.toFixed(2).replace(".", ",")}, 0,1 visé` },
  { code: "V3", cle: "tbt", message: "La page reste bloquée pendant son chargement.", lire: (v) => `${Math.round(v)} ms, 200 ms visées` },
];

/** mesure : le JSON de `pulse-aidd perf mesurer`. */
function constatsVitesse(mesure) {
  const constats = [];
  for (const p of mesure.pages) {
    const piste = p.diagnostics[0] ? ` Première piste : ${p.diagnostics[0].titre}.` : "";
    for (const { code, cle, message, lire } of MESURES) {
      const etat = classer(p.mediane[cle], SEUILS[cle]);
      if (etat === "mauvais" || etat === "a-ameliorer") constats.push(c(code, etat === "mauvais" ? "haute" : "moyenne", message, `Suivre /pulse:perf corriger.${piste}`, p.url, `${lire(p.mediane[cle])}${p.instable.length ? " (mesure instable)" : ""}`));
    }
  }
  return constats;
}

function mesurer(adresses, { passages = 3 } = {}) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-audit-vitesse-"));
  const fichier = path.join(dossier, "mesure.json");
  return new Promise((resoudre) => {
    const p = spawn(process.execPath, [PERF, "mesurer", adresses.join(","), "--passages", String(passages), "--json", fichier], { windowsHide: true });
    let erreurs = "";
    p.stdout.resume();
    p.stderr.on("data", (d) => (erreurs += d));
    p.on("error", (e) => (erreurs += e.message));
    p.on("close", () => {
      let mesure = null;
      try {
        mesure = JSON.parse(fs.readFileSync(fichier, "utf8"));
      } catch {
        // aucune mesure écrite : la raison est dans les erreurs
      }
      fs.rmSync(dossier, { recursive: true, force: true });
      resoudre(mesure && mesure.pages.length ? { mesure } : { erreur: (erreurs.split("\n").filter((l) => l.includes("❌")).pop() || "mesure impossible").split("❌").pop().trim().slice(0, 200) });
    });
  });
}

module.exports = { CONTROLES, constatsVitesse, mesurer };
