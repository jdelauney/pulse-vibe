// Projet d'essai de /pulse:overview sur la pile Next.js, construit par le vrai déroulé du pack : squelette, recette
// connexion, deux entités générées (créneaux ; réservations avec un statut à trois valeurs, pour le cycle de vie),
// instantané Drizzle (npm run db:generate, sans base). Les documents viennent de projet-reservation.sh.
// Usage : node projet-reservation.js <dossier du pack> ; PULSE_EVAL_SANS_INSTALL=1 (tests du dépôt) : le squelette
// seul, car la recette connexion installe ses paquets elle-même.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const pack = path.resolve(process.argv[2]);
const { creerSquelette } = require(path.join(pack, "scripts", "squelette.js"));
const { poserRecette, lancer, ADRESSES_FACTICES } = require(path.join(pack, "scripts", "verifier-recettes.js"));
const { principal: generer } = require(path.join(pack, "scripts", "entite.js"));
const sansInstall = process.env.PULSE_EVAL_SANS_INSTALL === "1";

const ENTITES = [
  {
    us: "US-001",
    description: {
      domaine: "creneaux", sujet: "creneau", pluriel: "creneaux", libelle: "créneau", libellePluriel: "créneaux", feminin: false,
      route: "/creneaux", titre: "intitule",
      champs: [
        { nom: "intitule", libelle: "Intitulé", type: "texte", obligatoire: true, max: 120 },
        { nom: "debut", libelle: "Début", type: "date", obligatoire: true },
        { nom: "places", libelle: "Places", type: "nombre", obligatoire: true, min: 0, max: 50 },
      ],
    },
  },
  {
    us: "US-002",
    description: {
      domaine: "reservations", sujet: "reservation", pluriel: "reservations", libelle: "réservation", libellePluriel: "réservations", feminin: true,
      route: "/reservations", titre: "client",
      champs: [
        { nom: "client", libelle: "Client", type: "texte", obligatoire: true, max: 120 },
        { nom: "statut", libelle: "Statut", type: "choix", valeurs: { demandee: "Demandée", confirmee: "Confirmée", annulee: "Annulée" }, defaut: "demandee" },
      ],
    },
  },
];

const dossier = process.cwd();
creerSquelette({ nom: "Atelier Terre", description: "Réserver un créneau à l'atelier de poterie.", base: "neon", dossier });
if (sansInstall) process.exit(0);
lancer("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], dossier);
poserRecette(dossier, "connexion", [], null, "vercel", "s3", "neon");
const descriptions = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-eval-entites-"));
for (const { us, description } of ENTITES) {
  const fichier = path.join(descriptions, `${description.sujet}.json`);
  fs.writeFileSync(fichier, JSON.stringify(description));
  const sortie = [];
  if (generer([fichier, "--dossier", dossier, "--us", us], (t) => sortie.push(t)) !== 0) throw new Error(`entité ${description.sujet} : ${sortie.join("\n")}`);
}
fs.rmSync(descriptions, { recursive: true, force: true });
lancer("npm", ["run", "db:generate"], dossier, ADRESSES_FACTICES);
