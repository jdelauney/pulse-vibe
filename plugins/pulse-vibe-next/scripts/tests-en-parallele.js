// Nombre de fichiers de tests Vitest lancés en même temps par les vérifications du pack (squelette, recettes, entité) :
// un par cœur, 20 au plus (le poste de l'auteur plante au-delà). Une machine de GitHub a peu de cœurs : en lancer 20 à la
// fois y ralentit chaque test.
"use strict";

const os = require("os");

const PLAFOND = 20;
const testsEnParallele = (coeurs = os.availableParallelism()) => Math.max(1, Math.min(PLAFOND, coeurs));

module.exports = { testsEnParallele, TESTS_EN_PARALLELE: testsEnParallele() };
