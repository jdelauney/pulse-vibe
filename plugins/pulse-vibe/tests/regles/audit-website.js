// Contrôles propres à l'audit d'un site (scripts/audit-website/regles-site.js : pulse-aidd audit-website).
// Un exemple = { pages: { chemin: html } } (contenu du <body>, ou de <head> par « tete ») ou, pour T6, { reponse } : ce que
// répond un site cité.
"use strict";

const { analyserHtml } = require("../../skills/seo/scripts/seo-html");
const { CONTROLES, reglesPageSite, reglesDonneesSite, reglesLiensExternes } = require("../../scripts/audit-website/regles-site");

const ORIGINE = "https://menuiserie-dupont.ch";
const regles = () => Object.keys(CONTROLES);

function declenchees({ pages, reponse }) {
  if (reponse) return reglesLiensExternes([{ url: "https://ailleurs.ch/", depuis: ORIGINE, ...reponse }]).constats.map((c) => c.code);
  const lues = Object.entries(pages).map(([chemin, { tete = "", corps = "" }]) => ({ url: ORIGINE + chemin, statut: 200, html: analyserHtml(`<html lang="fr"><head><title>Menuiserie</title>${tete}</head><body>${corps}</body></html>`) }));
  const ctx = { origine: ORIGINE, local: false };
  return [...lues.flatMap((p) => reglesPageSite(p, ctx)), ...reglesDonneesSite(lues)].map((c) => c.code);
}

const corps = (html) => ({ pages: { "/": { corps: html } } });
const jsonLd = (...objets) => ({ pages: Object.fromEntries(objets.map((o, i) => [`/${i}`, { tete: `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...o })}</script>` }])) });
const orga = (plus) => ({ "@type": "Organization", "@id": `${ORIGINE}#organization`, name: "Menuiserie Dupont", ...plus });
const formulaire = (champs, suite = "") => corps(`<form action="/envoi">${champs}<button>Envoyer</button></form>${suite}`);

const exemples = {
  T1: [
    { nom: "bloc de code", declenche: corps('<p>```json { "summary": "Le CEPD" }</p>'), passe: corps('<pre>```json { "summary": "Le CEPD" }</pre>') },
    { nom: "bloc envoyé en différé par React", declenche: corps('<div hidden id="S:0"><p>```json {</p></div>'), passe: corps("<div hidden><p>```json {</p></div>") },
    { nom: "étoiles", declenche: corps("<p>Disponible sur **AWS Marketplace**, dès demain</p>"), passe: corps("<p>5 ** 2 ** 3, 2**3**4 et note *** sur l'offre ***</p>") },
    { nom: "variable", declenche: corps("<p>Bonjour {{prenom}} !</p>"), passe: corps("<p>Écrivez <code>{{prenom}}</code> dans le modèle, entre { accolades }.</p>") },
    { nom: "lien", declenche: corps("<p>Voir [nos tarifs](/tarifs)</p>"), passe: corps("<p>Voir l'annexe [1] (page 12)</p>") },
  ],
  T2: [
    { nom: "remplissage", declenche: corps("<p>Lorem ipsum dolor sit amet</p>"), passe: corps("<p>Le « lorem ipsum » est un faux texte d'imprimeur.</p>") },
    { nom: "valeur seule", declenche: corps("<td>undefined</td>"), passe: corps("<p>La valeur <strong>undefined</strong> signale une variable vide.</p>") },
    { nom: "valeur collée à son étiquette", declenche: corps("<span>Publié le Invalid Date</span>"), passe: corps("<p>Votre navigateur affiche Invalid Date quand la date est mal écrite.</p>") },
  ],
  T3: [
    { nom: "ordinateur de développement", declenche: corps('<a href="http://localhost:3000/contact">Contact</a>'), passe: corps('<a href="https://menuiserie-dupont.ch/contact">Contact</a>') },
    { nom: "exemple", declenche: corps('<a href="https://www.example.com">Partenaire</a>'), passe: corps('<a href="https://bonexample.com">Partenaire</a>') },
    { nom: "version de travail", declenche: corps('<a href="https://site-git-essai-equipe.vercel.app">Voir</a>'), passe: corps('<a href="https://mon-outil.vercel.app">Voir</a>') },
  ],
  T4: [
    { nom: "téléphone", declenche: corps('<a href="tel:+41779232791">+41 77 923 27 99</a>'), passe: corps('<a href="tel:+41779232791">Appelez le 077 923 27 91</a><a href="tel:+41779232791">+41 (0)77 923 27 91</a>') },
    { nom: "e-mail", declenche: corps('<a href="mailto:ancien@dupont.ch">info@dupont.ch</a>'), passe: corps('<a href="mailto:Info@dupont.ch?subject=Devis"><span>Email</span>info@dupont.ch</a><a href="mailto:info@dupont.ch">Nous écrire</a>') },
  ],
  T5: {
    declenche: { pages: { "/": { tete: `<meta name="description" content="${"Des meubles faits pour durer. ".repeat(8)}">` } } },
    passe: { pages: { "/": { tete: '<meta name="description" content="Des meubles faits pour durer, dessinés avec vous.">' } } },
  },
  T6: [
    { nom: "page absente", declenche: { reponse: { statut: 404 } }, passe: { reponse: { statut: 403 } } },
    { nom: "site disparu", declenche: { reponse: { erreur: "ENOTFOUND" } }, passe: { reponse: { erreur: "délai dépassé" } } },
  ],
  T7: [
    { nom: "contact", declenche: formulaire('<input type="email" name="email"><textarea name="message"></textarea>'), passe: formulaire('<input type="email" name="email"><textarea name="message"></textarea>', '<a href="/legal">Politique de confidentialité</a>') },
    { nom: "recherche", declenche: formulaire('<input name="prenom">'), passe: formulaire('<input type="search" name="q"><select name="ville"></select>') },
    { nom: "connexion", declenche: formulaire('<input name="nom"><input type="email" name="email"><input type="password" name="mdp">'), passe: formulaire('<input type="email" name="email"><input type="password" name="mdp">') },
  ],
  D1: [
    { nom: "téléphone", declenche: jsonLd(orga({ telephone: "+41 77 923 27 91" }), orga({ telephone: "+41 22 000 00 00" })), passe: jsonLd(orga({ telephone: "+41 77 923 27 91" }), orga({ telephone: "+41779232791" }), orga({ telephone: ["+41779232791", "+41220000000"] })) },
    { nom: "adresse, dans un objet imbriqué", declenche: jsonLd(orga({ address: { postalCode: "1219" } }), { "@type": "Service", name: "Pose", provider: orga({ address: { postalCode: "1200" } }) }), passe: jsonLd(orga({ address: { postalCode: "1219" } }), { "@type": "Service", name: "Pose", provider: orga({ address: { postalCode: 1219 } }) }) },
  ],
  D2: { declenche: jsonLd({ "@type": "WebSite", name: "Dupont" }, { "@type": "WebSite", name: "Dupont" }), passe: jsonLd({ "@type": "WebSite", name: "Dupont" }, { "@type": "WebSite", name: "Dupont", "@id": `${ORIGINE}#website` }) },
};

module.exports = { regles, declenchees, exemples };
