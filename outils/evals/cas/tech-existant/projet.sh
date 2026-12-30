#!/usr/bin/env bash
# Projet existant sans docs/technical.md : un petit serveur Express, ses tests et sa configuration, à documenter.
. "$(dirname "$0")/../_communs/projet.sh"
rm -rf docs/technical.md docs/user-stories.md aidd_docs/tasks index.html src tests
sed -i 's/^- \*\*Pile\*\* : .*/Pile non choisie : \/pulse:tech la fixera./' CLAUDE.md
ecrire package.json <<'FIN'
{ "name": "liste-de-courses", "private": true, "type": "commonjs",
  "scripts": { "dev": "node --watch src/serveur.js", "start": "node src/serveur.js", "test": "node --test" },
  "dependencies": { "express": "5.1.0", "better-sqlite3": "12.4.1" } }
FIN
ecrire src/serveur.js <<'FIN'
const express = require("express");
const { lireArticles, ajouterArticle } = require("./articles.depot");

const app = express();
app.use(express.json());
app.get("/articles", (requete, reponse) => reponse.json(lireArticles()));
app.post("/articles", (requete, reponse) => reponse.status(201).json(ajouterArticle(requete.body.nom)));
app.listen(process.env.PORT || 3000);
FIN
ecrire src/articles.depot.js <<'FIN'
const Database = require("better-sqlite3");

const base = new Database(process.env.CHEMIN_BASE || "courses.db");
base.exec("create table if not exists articles (id integer primary key, nom text not null)");

exports.lireArticles = () => base.prepare("select id, nom from articles order by id").all();
exports.ajouterArticle = (nom) => base.prepare("insert into articles (nom) values (?) returning id, nom").get(nom);
FIN
ecrire .env.example <<'FIN'
PORT=
CHEMIN_BASE=
FIN
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "feat: serveur de la liste"
