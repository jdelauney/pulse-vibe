# Recipe: adresse-externe

> When to use: the server fetches an address given by someone (link preview, image or feed to import).

## Prerequisites

- Pack skeleton with `src/lib/securite/adresse-web.ts` (pulse-next 0.60.0 or later: otherwise, that version's migration note).
- The `connexion` recipe is done for the step 3 example (`actionConnectee`). Steps 1 and 2 do not depend on it.
- No extra package: `node:net`, `node:dns`, `node:http` and `node:https`.

## Environment variables

None.

## Created or modified files

| File | Role |
|---|---|
| `src/lib/securite/adresses-interdites.ts` | `adresseInterdite()`: local network, the machine itself, reserved addresses (IPv4 and IPv6) |
| `src/lib/securite/recuperer-adresse.ts` | `recupererAdresse()`, `AdresseRefusee`: the checked fetch |
| `src/features/apercus/titre-de-page.ts` | `titreDePage()`: a page's title as plain text |
| `src/features/apercus/actions/apercu-lien.action.ts` | Link preview action (example) |
| `src/lib/securite/__tests__/adresses-interdites.test.ts` | Address unit tests |
| `src/lib/securite/__tests__/recuperer-adresse.test.ts` | Tests with a local server and a replaced resolver |
| `src/features/apercus/__tests__/titre-de-page.test.ts` | Title unit tests |

## Steps

- Step 1 – The forbidden addresses: `pulse-aidd pile recette adresse-externe etape 1`
- Step 2 – Fetch an address without opening the internal network: `pulse-aidd pile recette adresse-externe etape 2`
- Step 3 – An example: link preview: `pulse-aidd pile recette adresse-externe etape 3`

## Gherkin scenarios to add to the spec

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

## Ready plan tasks

- [ ] **Tn – Lire une adresse donnée par une personne** · US-XXX
  - Objectif : le serveur lit une page publique sans jamais toucher son propre réseau
  - Dépend de : recette `connexion` (pour l'action)
  - Fichiers : à créer : `src/lib/securite/adresses-interdites.ts`, `src/lib/securite/recuperer-adresse.ts`, `src/features/apercus/titre-de-page.ts`, `src/features/apercus/actions/apercu-lien.action.ts`
  - Vérification : US-XXX critères 1 à 4 – `npm test`
  - Tests : adresses interdites, récupération (serveur local), titre (unitaires, `src/lib/securite/__tests__/` et `src/features/apercus/__tests__/`)

## Tests
Test code: `pulse-aidd pile recette adresse-externe tests`

## Security points

- **Judged on the IP address** obtained after name resolution (IPv4 and IPv6), for every address of the name and every redirect; the connection uses the judged address (steps 1 and 2).
- **Limits**: 5 seconds, 1 MB (512 KB for the preview), 3 redirects, ports 80 and 443, no credentials in the address.
- **Same message** for a refusal, a timeout and an unreachable site: a detail (« connexion refusée », « délai dépassé ») would reveal the open ports of the internal network.
- **Received content**: text displayed as text; never inserted as HTML, never executed.
- **Site list** (`sitesPermis`): the strongest protection; give it whenever the sites are known in advance (videos from a single service, known API).

## Known pitfalls

- **Outgoing proxy** (`HTTP_PROXY` variable of some hosts): the proxy would resolve the name itself, outside the check. `node:http` does not read this variable; keep the connection without a proxy.
- **`https` address with an invalid certificate**: refused by Node, like a failure. Keep certificate verification active.

## Sources

- Node.js: `net.BlockList` (recognizes an IPv4 address written in IPv6), `http.request` (`lookup` option, called with `all: true` when Node tries several address families), `dns.promises.lookup`.
- IANA, registries "IPv4 Special-Purpose Address Registry" and "IPv6 Special-Purpose Address Registry".
- OWASP, "Server Side Request Forgery Prevention Cheat Sheet".

## Points to check

- A host that imposes an outgoing proxy: not tried with this recipe.
