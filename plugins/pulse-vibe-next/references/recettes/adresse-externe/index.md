# Recette : adresse-externe

> Quand l'utiliser : le serveur va chercher une adresse donnée par quelqu'un (aperçu de lien, image ou flux à importer).

## Prérequis

- Squelette du pack avec `src/lib/securite/adresse-web.ts` (pulse-next 0.60.0 ou plus : sinon, note de migration de cette version).
- La recette `connexion` est faite pour l'exemple de l'étape 3 (`actionConnectee`). Les étapes 1 et 2 n'en dépendent pas.
- Aucun paquet de plus : `node:net`, `node:dns`, `node:http` et `node:https`.
- Vérifiée automatiquement par la CI du pack (chaîne `connexion,adresse-externe` de `verifier-recettes.js`) : contrôles, types, tests unitaires (dont un serveur local qui joue les sites), construction.

## Variables d'environnement

Aucune.

## Fichiers créés ou modifiés

| Fichier | Rôle |
|---|---|
| `src/lib/securite/adresses-interdites.ts` | `adresseInterdite()` : réseau local, machine elle-même, adresses réservées (IPv4 et IPv6) |
| `src/lib/securite/recuperer-adresse.ts` | `recupererAdresse()`, `AdresseRefusee` : la récupération vérifiée |
| `src/features/apercus/titre-de-page.ts` | `titreDePage()` : titre d'une page en texte simple |
| `src/features/apercus/actions/apercu-lien.action.ts` | Action « aperçu d'un lien » (exemple) |
| `src/lib/securite/__tests__/adresses-interdites.test.ts` | Tests unitaires des adresses |
| `src/lib/securite/__tests__/recuperer-adresse.test.ts` | Tests avec un serveur local et un résolveur remplacé |
| `src/features/apercus/__tests__/titre-de-page.test.ts` | Tests unitaires du titre |

## Étapes

- Étape 1 – Les adresses interdites : `pulse-aidd pile recette adresse-externe etape 1`
- Étape 2 – Récupérer une adresse sans ouvrir le réseau interne : `pulse-aidd pile recette adresse-externe etape 2`
- Étape 3 – Un exemple : l'aperçu d'un lien : `pulse-aidd pile recette adresse-externe etape 3`

## Scénarios Gherkin à ajouter à la spec

```gherkin
# language: fr
Fonctionnalité: Lire une adresse donnée par une personne

  Règle: Le serveur ne va jamais chercher une adresse de son propre réseau

    @US-XXX-1 @unitaire
    Exemple: L'adresse des clés de l'hébergeur est refusée
      Quand une personne donne l'adresse « http://169.254.169.254/latest/meta-data/ »
      Alors le serveur ne s'y connecte pas et répond « Cette adresse ne peut pas être lue. »

    @US-XXX-1 @unitaire
    Exemple: Un nom de site qui mène au réseau interne est refusé
      Étant donné un nom de site qui pointe vers une adresse interne
      Quand une personne donne une adresse sur ce site
      Alors le serveur ne s'y connecte pas

  Règle: Une page publique est lue dans les limites

    @US-XXX-2 @unitaire
    Exemple: Le titre d'une page publique s'affiche
      Quand une personne donne l'adresse d'une page publique
      Alors son titre s'affiche, en texte simple

    @US-XXX-3 @unitaire
    Exemple: Une redirection vers le réseau interne est refusée
      Étant donné une page publique qui redirige vers une adresse interne
      Quand une personne donne l'adresse de cette page
      Alors le serveur ne suit pas la redirection

    @US-XXX-4 @unitaire
    Exemple: Une page trop grande ou trop lente est abandonnée
      Quand la page dépasse la taille permise, ou répond après le délai
      Alors la lecture s'arrête et rien n'est affiché
```

## Tâches de plan prêtes

- [ ] **Tn – Lire une adresse donnée par une personne** · US-XXX
  - Objectif : le serveur lit une page publique sans jamais toucher son propre réseau
  - Dépend de : recette `connexion` (pour l'action)
  - Fichiers : à créer : `src/lib/securite/adresses-interdites.ts`, `src/lib/securite/recuperer-adresse.ts`, `src/features/apercus/titre-de-page.ts`, `src/features/apercus/actions/apercu-lien.action.ts`
  - Vérification : US-XXX critères 1 à 4 – `npm test`
  - Tests : adresses interdites, récupération (serveur local), titre (unitaires, `src/lib/securite/__tests__/` et `src/features/apercus/__tests__/`)

## Tests
Le code des tests : `pulse-aidd pile recette adresse-externe tests`

## Points de sécurité

- **Jugée sur l'adresse IP**, après la résolution du nom, et la connexion se fait sur l'adresse jugée : ni un nom qui pointe vers le réseau interne, ni un nom qui change d'adresse entre deux résolutions ne passent.
- **Toutes les adresses d'un nom** sont vérifiées : une seule adresse interne parmi elles, et tout est refusé.
- **IPv4 et IPv6**, adresses IPv4 écrites en IPv6 (`::ffff:127.0.0.1`) et formes abrégées (`http://2130706433/`, normalisée en `127.0.0.1`) comprises.
- **Redirections** : 3 au plus, chacune revérifiée comme une nouvelle adresse.
- **Limites** : 5 secondes, 1 Mo (512 Ko pour l'aperçu), ports 80 et 443, sans identifiant dans l'adresse.
- **Même message** pour un refus, un délai dépassé et un site injoignable : la réponse ne sert pas à sonder le réseau.
- **Contenu reçu** : du texte affiché comme du texte ; jamais inséré en HTML, jamais exécuté.
- **Liste de sites** (`sitesPermis`) quand l'usage le permet (vidéos d'un seul service, API connue) : la protection la plus forte.

## Pièges connus

- **`fetch(adresse)`** avec une adresse saisie : il suit les redirections et résout le nom lui-même, sans contrôle. Toujours `recupererAdresse`.
- **Vérifier le nom, puis appeler `fetch`** : le nom peut changer d'adresse entre les deux (« DNS rebinding »). La vérification doit être celle de la connexion, comme ici.
- **Proxy sortant** (variable `HTTP_PROXY` de certains hébergeurs) : la connexion passe alors par lui, qui résout le nom à sa façon. `node:http` ne lit pas cette variable ; ne pas y ajouter de proxy.
- **Message d'erreur détaillé** (« connexion refusée », « délai dépassé ») renvoyé à la personne : il dirait quels ports sont ouverts sur le réseau interne.
- **Adresse en `https` vers un certificat invalide** : refusée par Node, comme une panne. Ne pas désactiver la vérification des certificats.

## Sources

- Node.js : `net.BlockList` (reconnaît une adresse IPv4 écrite en IPv6), `http.request` (option `lookup`, appelée avec `all: true` quand Node essaie plusieurs familles d'adresses), `dns.promises.lookup`.
- IANA, registres « IPv4 Special-Purpose Address Registry » et « IPv6 Special-Purpose Address Registry ».
- OWASP, « Server Side Request Forgery Prevention Cheat Sheet ».

## Points à vérifier

- Un hébergeur qui impose un proxy sortant : la recette ne l'a pas essayé.
