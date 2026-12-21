#!/usr/bin/env node
// Pulse – le navigateur du poste, pour les mesures de vitesse (/pulse:perf) et les captures des maquettes (/pulse:ui).
//
// trouverNavigateur({ edge }) : CHROME_PATH, puis Google Chrome, puis Microsoft Edge (sauf edge: false), puis Chromium
// (PATH sous Linux), puis le Chromium de Playwright. Rend { chemin, origine }, ou undefined si rien n'est trouvé.
// ouvrir(chemin) : lance le navigateur sans fenêtre (visible: true : avec, pour que la personne s'y connecte), dans un profil neuf
// retiré à la fermeture, et rend une session du protocole DevTools (WebSocket de Node 22).
//
// Une connexion perdue, un navigateur arrêté ou une commande sans réponse font échouer la commande en cours avec la raison.
//
// Module : trouverNavigateur(options), ouvrir(chemin, options), relier(connexion, options).
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { actif: bacASable } = require("./bac-a-sable");

function existe(f) {
  try {
    return fs.statSync(f).isFile();
  } catch {
    return false;
  }
}

function dansLePath(noms, env) {
  for (const dossier of (env.PATH || "").split(path.delimiter)) for (const n of noms) if (dossier && existe(path.join(dossier, n))) return path.join(dossier, n);
  return null;
}

function chromiumDePlaywright(env) {
  const racine =
    env.PLAYWRIGHT_BROWSERS_PATH && env.PLAYWRIGHT_BROWSERS_PATH !== "0"
      ? env.PLAYWRIGHT_BROWSERS_PATH
      : process.platform === "win32"
        ? path.join(env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "ms-playwright")
        : process.platform === "darwin"
          ? path.join(os.homedir(), "Library", "Caches", "ms-playwright")
          : path.join(os.homedir(), ".cache", "ms-playwright");
  let dossiers = [];
  try {
    dossiers = fs.readdirSync(racine).filter((d) => /^chromium-\d+$/.test(d)).sort((x, y) => Number(y.split("-")[1]) - Number(x.split("-")[1]));
  } catch {
    dossiers = [];
  }
  const relatifs = {
    win32: ["chrome-win64/chrome.exe", "chrome-win/chrome.exe"],
    darwin: [
      "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
      "chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
      "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
    ],
  }[process.platform] || ["chrome-linux64/chrome", "chrome-linux/chrome"];
  for (const d of dossiers) for (const r of relatifs) if (existe(path.join(racine, d, r))) return path.join(racine, d, r);
  return null;
}

/** Le navigateur à lancer. edge: false écarte Microsoft Edge (Lighthouse vise Chrome). */
function trouverNavigateur({ edge = true, env = process.env } = {}) {
  if (env.CHROME_PATH) return { chemin: env.CHROME_PATH, origine: "CHROME_PATH" };
  const candidats = [];
  if (process.platform === "win32") {
    const bases = [env.LOCALAPPDATA, env.PROGRAMFILES, env["PROGRAMFILES(X86)"]].filter(Boolean);
    for (const b of bases) candidats.push(["Chrome", path.join(b, "Google", "Chrome", "Application", "chrome.exe")], ["Chrome", path.join(b, "Google", "Chrome SxS", "Application", "chrome.exe")]);
    if (edge) for (const b of bases) candidats.push(["Edge", path.join(b, "Microsoft", "Edge", "Application", "msedge.exe")]);
  } else if (process.platform === "darwin") {
    for (const b of ["/Applications", path.join(os.homedir(), "Applications")]) candidats.push(["Chrome", path.join(b, "Google Chrome.app/Contents/MacOS/Google Chrome")]);
    if (edge) candidats.push(["Edge", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"]);
  } else {
    const chrome = dansLePath(["google-chrome-stable", "google-chrome"], env);
    if (chrome) candidats.push(["Chrome", chrome]);
    const edgeLinux = edge && dansLePath(["microsoft-edge-stable", "microsoft-edge"], env);
    if (edgeLinux) candidats.push(["Edge", edgeLinux]);
    const chromium = dansLePath(["chromium-browser", "chromium"], env);
    if (chromium) candidats.push(["Chromium", chromium]);
  }
  const trouve = candidats.find(([, c]) => existe(c));
  if (trouve) return { chemin: trouve[1], origine: trouve[0] };
  const playwright = chromiumDePlaywright(env);
  return playwright ? { chemin: playwright, origine: "Chromium de Playwright" } : undefined;
}

/**
 * Le protocole DevTools sur une connexion ouverte (WebSocket, ou tout objet qui a addEventListener et send).
 * Rend { brut(methode, params, sessionId), attendre(evenement, ms), ecouter(evenement, fn), perdre(raison) }. Connexion fermée ou en erreur, ou
 * perdre() appelé (navigateur arrêté) : chaque commande et chaque attente en cours échouent aussitôt avec la raison, les
 * suivantes aussi ; une commande sans réponse échoue après `delai`. Sans cela, une promesse jamais tenue laissait Node
 * s'arrêter avec le code 0, sans rien écrire, comme si la capture avait réussi.
 */
function relier(ws, { delai = 60000 } = {}) {
  let numero = 0;
  let perdue = null;
  const enAttente = new Map();
  const ecouteurs = [];
  const continus = [];
  const perdre = (raison) => {
    if (perdue) return;
    perdue = raison;
    for (const { rejeter } of enAttente.values()) rejeter(new Error(raison));
    enAttente.clear();
    for (const e of ecouteurs.splice(0)) e.rejeter(new Error(raison));
  };
  ws.addEventListener("message", (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && enAttente.has(msg.id)) {
      const { resoudre, rejeter } = enAttente.get(msg.id);
      enAttente.delete(msg.id);
      if (msg.error) rejeter(new Error(msg.error.message));
      else resoudre(msg.result);
    } else if (msg.method) {
      for (const f of continus.filter((x) => x.methode === msg.method)) f.fn(msg.params);
      for (const e of ecouteurs.filter((x) => x.methode === msg.method)) {
        ecouteurs.splice(ecouteurs.indexOf(e), 1);
        e.resoudre(msg.params);
      }
    }
  });
  ws.addEventListener("close", () => perdre("le navigateur s'est fermé pendant le travail (connexion perdue)"));
  ws.addEventListener("error", () => perdre("la connexion au navigateur a échoué"));

  const brut = (method, params = {}, sessionId) =>
    new Promise((resoudre, rejeter) => {
      if (perdue) return rejeter(new Error(perdue));
      const id = ++numero;
      const minuteur = setTimeout(() => {
        enAttente.delete(id);
        rejeter(new Error(`${method} : le navigateur n'a pas répondu en ${delai / 1000} s`));
      }, delai);
      enAttente.set(id, { resoudre: (r) => (clearTimeout(minuteur), resoudre(r)), rejeter: (e) => (clearTimeout(minuteur), rejeter(e)) });
      try {
        ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      } catch (e) {
        enAttente.get(id).rejeter(new Error(`${method} : envoi au navigateur impossible (${e.message})`));
        enAttente.delete(id);
      }
    });

  // Une attente se prépare avant la commande qui la déclenche : si la commande échoue d'abord, son échec ne doit pas
  // arrêter Node en « promesse rejetée non traitée » (marquée traitée ici ; celui qui l'attend reçoit quand même l'erreur).
  const attendre = (methode, ms = delai) => {
    const p = new Promise((resoudre, rejeter) => {
      if (perdue) return rejeter(new Error(perdue));
      const minuteur = setTimeout(() => {
        const i = ecouteurs.indexOf(e);
        if (i >= 0) ecouteurs.splice(i, 1);
        rejeter(new Error(`${methode} attendu en vain (${ms / 1000} s)`));
      }, ms);
      const e = { methode, resoudre: (r) => (clearTimeout(minuteur), resoudre(r)), rejeter: (err) => (clearTimeout(minuteur), rejeter(err)) };
      ecouteurs.push(e);
    });
    p.catch(() => {});
    return p;
  };
  /** Chaque événement de ce nom, jusqu'à l'arrêt rendu (fonction). */
  const ecouter = (methode, fn) => {
    const e = { methode, fn };
    continus.push(e);
    return () => continus.splice(continus.indexOf(e), 1);
  };
  return { brut, attendre, ecouter, perdre };
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Attend une promesse, `ms` millisecondes au plus, sans laisser de minuterie retenir Node. */
function auPlus(promesse, ms) {
  let minuteur;
  return Promise.race([promesse, new Promise((r) => (minuteur = setTimeout(r, ms)))]).finally(() => clearTimeout(minuteur));
}

/**
 * Lance le navigateur sans fenêtre et ouvre une page vide. Rend { envoyer(methode, params), attendre(evenement), ecouter(evenement, fn), fermer() } :
 * envoyer parle à la page (protocole DevTools), attendre résout au prochain événement de ce nom,
 * fermer rend true quand le profil temporaire est effacé.
 */
async function ouvrir(chemin, { delai = 60000, env = process.env, visible = false } = {}) {
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-navigateur-"));
  const args = [...(visible ? ["--window-size=1280,900"] : ["--headless=new"]), "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--hide-scrollbars", "--mute-audio"];
  // Dans le bac à sable de Claude Code (Linux, WSL2), Chromium ne peut pas créer le sien et s'arrête : le bac à sable
  // de Claude Code confine déjà le navigateur, qui se lance alors sans le sien.
  if (bacASable(env)) args.push("--no-sandbox");
  args.push("about:blank");
  const processus = spawn(chemin, args, { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
  const arrete = new Promise((r) => (processus.once("exit", r), processus.once("error", r)));
  // Le profil s'efface une fois le navigateur arrêté : sous Windows, ses processus gardent leurs fichiers ouverts un moment.
  const nettoyer = async () => {
    try {
      processus.kill();
    } catch {
      // déjà arrêté
    }
    await auPlus(arrete, 3000);
    for (let i = 0; i < 20 && fs.existsSync(profil); i++) {
      await fs.promises.rm(profil, { recursive: true, force: true }).catch(() => pause(250));
    }
    return !fs.existsSync(profil);
  };

  const adresse = await new Promise((resoudre, rejeter) => {
    let erreurs = "";
    const minuteur = setTimeout(() => rejeter(new Error(`le navigateur n'a pas répondu en ${delai / 1000} s`)), delai);
    processus.on("error", (e) => (clearTimeout(minuteur), rejeter(e)));
    processus.on("exit", (code) => {
      clearTimeout(minuteur);
      const aide = /error while loading shared libraries/.test(erreurs)
        ? " ; il manque des bibliothèques du système : sous Linux, lancez « sudo npx playwright install-deps chromium », ou installez Google Chrome"
        : bacASable(env)
          ? " ; le bac à sable de Claude Code refuse le navigateur : lancez « pulse-aidd autorisations --bac-a-sable --ecrire », qui fait passer cette commande hors du bac à sable"
          : "";
      rejeter(new Error(`le navigateur s'est arrêté (code ${code}) : ${erreurs.trim().split("\n").slice(-3).join(" ")}${aide}`));
    });
    processus.stderr.on("data", (d) => {
      erreurs += d;
      const m = erreurs.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(minuteur);
        resoudre(m[1]);
      }
    });
  }).catch(async (e) => {
    await nettoyer();
    throw e;
  });

  const ws = new WebSocket(adresse);
  await new Promise((resoudre, rejeter) => {
    ws.addEventListener("open", resoudre, { once: true });
    ws.addEventListener("error", () => rejeter(new Error("connexion au navigateur impossible")), { once: true });
  }).catch(async (e) => {
    await nettoyer();
    throw e;
  });

  const { brut, attendre, ecouter, perdre } = relier(ws, { delai });
  processus.on("exit", () => perdre("le navigateur s'est arrêté pendant le travail"));

  let sessionId;
  const envoyer = (method, params) => brut(method, params, sessionId);
  try {
    const { targetId } = await brut("Target.createTarget", { url: "about:blank" });
    ({ sessionId } = await brut("Target.attachToTarget", { targetId, flatten: true }));
    await envoyer("Page.enable");
    await envoyer("Runtime.enable");
  } catch (e) {
    ws.close();
    await nettoyer();
    throw e;
  }

  return {
    envoyer,
    attendre,
    ecouter,
    fermer: async () => {
      try {
        await brut("Browser.close");
      } catch {
        // déjà fermé
      }
      await auPlus(arrete, 3000);
      ws.close();
      return nettoyer();
    },
  };
}

module.exports = { trouverNavigateur, ouvrir, relier };
