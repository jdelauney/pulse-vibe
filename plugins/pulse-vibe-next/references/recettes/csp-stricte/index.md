# Recette : csp-stricte

> Quand l'utiliser : application sensible, dont chaque page peut être rendue à chaque visite, pour bloquer tout script injecté.

## Le prix, à expliquer avant de l'appliquer

Cette recette est **facultative**. Elle coûte :

- **Plus aucune page prérendue** : chaque page est rendue par le serveur à chaque visite, aucune n'est gardée par le cache de l'hébergeur. Le premier affichage est plus lent et le serveur travaille plus (sur Vercel, la facture peut monter).
- **Une règle de plus pour la suite** : une bibliothèque qui écrit ses styles doit passer par le module de l'étape 3, un script doit passer par `next/script` (jamais une balise `<script>` écrite à la main).

En échange, un script injecté par une faille (XSS) ne s'exécute plus : il lui manque le nonce de la visite. La CSP du squelette, sans cette recette, bloque déjà les scripts venus d'autres sites, mais pas un script écrit dans la page.

Expliquer ce prix et cet échange à la personne avec ces mots ; appliquer la recette seulement si elle l'accepte.

## Prérequis

- Squelette du pack avec, dans `next.config.ts`, la CSP construite dans `const csp`, et `src/lib/securite/zod-sans-eval.ts` (pulse-next 0.70.0 ou plus : sinon, note de migration de cette version).
- La recette `connexion` pour le `proxy.ts` de l'étape 1 ; sans elle, prendre la version courte de la même étape.
- **À appliquer seulement sans la recette `langues`** : son proxy passe la main à next-intl, qui ne transmet pas le nonce (combinaison non essayée).
- Aucun paquet de plus : Web Crypto pour le nonce, `CSPProvider` de Base UI (déjà dans le squelette).
- Vérifiée automatiquement par la CI du pack (chaîne `connexion,csp-stricte` de `verifier-recettes.js`) : contrôles, types, tests unitaires, construction. Le parcours de bout en bout `e2e/csp-stricte.spec.ts` est essayé à la main (dates dans « Sources »).

## Variables d'environnement

Aucune.

## Fichiers créés ou modifiés

| Fichier | Rôle |
|---|---|
| `src/lib/securite/csp-stricte.ts` | `nouveauNonce()`, `politiqueAvecNonce()`, `suiteAvecNonce()` : la seconde politique, servie par le proxy |
| `src/lib/securite/style-nonce.ts` | Le nonce posé sur les `<style>` créés par les bibliothèques (sonner) |
| `proxy.ts` (remplacé) | Toutes les pages : nonce et deux politiques ; renvoi vers la connexion pour `PAGES_CONNECTEES` |
| `next.config.ts` (modifié) | `csp` exportée pour le proxy |
| `app/layout.tsx` (modifié) | Rendu à chaque visite (`instant = false`, `connection()`), nonce donné à Base UI (`CSPProvider`) |
| `src/components/ui/sonner.tsx` (modifié) | Charge `style-nonce` avant sonner |
| `src/lib/securite/__tests__/csp-stricte.test.ts`, `style-nonce.test.ts` | Tests unitaires |
| `e2e/csp-stricte.spec.ts` | Parcours de bout en bout Playwright, sur le site construit |

## Étapes

- Étape 1 – Une seconde politique, avec un nonce à chaque visite : `pulse-aidd pile recette csp-stricte etape 1`
- Étape 2 – Chaque page rendue à la visite, avec le nonce : `pulse-aidd pile recette csp-stricte etape 2`
- Étape 3 – Le nonce sur les `<style>` des bibliothèques : `pulse-aidd pile recette csp-stricte etape 3`

## Scénarios Gherkin à ajouter à la spec

```gherkin
# language: fr
Fonctionnalité: Seuls les scripts du site s'exécutent

  Règle: Chaque page reçoit un nonce neuf à chaque visite

    @US-XXX-1 @e2e
    Exemple: Les pages s'affichent sans blocage
      Quand une personne ouvre l'accueil, la connexion ou une page inconnue
      Alors la page s'affiche et fonctionne, sans aucun blocage du navigateur

  Règle: Les styles des bibliothèques restent appliqués

    @US-XXX-2 @unitaire
    Exemple: Un message de confirmation garde sa mise en forme
      Quand un message « toast » s'affiche
      Alors il porte sa mise en forme

  Règle: Un contenu injecté dans la page ne s'exécute pas

    @US-XXX-3 @e2e
    Exemple: Un script glissé dans un texte est bloqué
      Étant donné un texte qui contient un script ou un style
      Quand il est inséré dans la page
      Alors le navigateur bloque le script et le style
```

## Tâches de plan prêtes

- [ ] **Tn – Bloquer tout script injecté (CSP stricte)** · US-XXX
  - Objectif : seuls les scripts et les styles qui portent le nonce de la visite s'exécutent
  - Dépend de : recette `connexion` (pour `proxy.ts`), accord de la personne sur le prix
  - Fichiers : à créer : `src/lib/securite/csp-stricte.ts`, `src/lib/securite/style-nonce.ts`, `e2e/csp-stricte.spec.ts` · à modifier : `proxy.ts`, `next.config.ts`, `app/layout.tsx`, `src/components/ui/sonner.tsx`
  - Vérification : US-XXX critères 1 à 3 – `npm test`, puis `npm run build` et le parcours sur le site construit
  - Tests : nonce et politique, nonce des styles (unitaires, `src/lib/securite/__tests__/`) ; pages sans blocage, contenu injecté bloqué (bout en bout, `e2e/csp-stricte.spec.ts`)

## Tests
Le code des tests : `pulse-aidd pile recette csp-stricte tests`

## Points de sécurité

- **Deux politiques dans le même en-tête** : le navigateur applique les deux. Celle de `next.config.ts` garde les sources (`connect-src`, `frame-src`, `frame-ancestors 'none'`…) ; celle du nonce refuse tout script et tout `<style>` sans nonce.
- **Nonce de 128 bits**, tiré à chaque visite par Web Crypto ; jamais gardé, jamais réutilisé.
- **Attributs `style="…"` permis** (`style-src-attr 'unsafe-inline'`) : React en écrit partout ; sans sélecteur ni `@import`, ils ne peuvent rien exfiltrer. Un gestionnaire `onload="…"` reste bloqué.
- **Module `style-nonce`** : il couvre seulement les `<style>` créés par du code ; ceux du HTML injecté (`innerHTML`, `dangerouslySetInnerHTML`) restent bloqués.
- **Pages connectées** : toujours `private, no-store` (rendues à chaque visite, le nonce ne se partage pas).

## Pièges connus

- **Construction arrêtée sur « blocking-prerender-dynamic »** : `export const instant = false` manque dans `app/layout.tsx`.
- **Page qui reste prérendue (○ dans la sortie de `npm run build`)** : ses scripts n'ont pas de nonce et la page ne réagit plus. Toutes les pages doivent être ƒ.
- **Nonce absent des scripts alors que l'en-tête en a un** : la politique du nonce doit venir en premier dans l'en-tête ; Next.js lit le premier `script-src`.
- **`<script>` écrit à la main dans une page** : bloqué. Passer par `next/script`, qui reçoit le nonce.
- **Bibliothèque qui écrit son `<style>` à son chargement** (sonner, vaul) : si elle est importée avant `style-nonce`, ses styles sont bloqués, avec une erreur dans la seule console.
- **Composant qui affiche des messages en dehors du layout** (`global-error.tsx`) : il ne charge pas `style-nonce` ; les `<style>` qu'il crée sont bloqués.
- **Navigateurs anciens** (Safari avant 15.4, Firefox avant 108) : ils ignorent `style-src-attr` et bloquent les attributs `style`. La mise en page s'y dégrade.
- **Blocage « script-src eval » à chaque formulaire** : zod essaie `Function("")` ; `src/lib/securite/zod-sans-eval.ts` du squelette manque (note de migration de pulse-next 0.70.0).
- **Développement** (`npm run dev`) : la politique du nonce n'est pas servie. Vérifier sur le site construit.

## Sources

- Next.js 16, guide « Content Security Policy » : nonce posé par `proxy.ts` dans l'en-tête de la requête, rendu dynamique obligatoire, `instant = false` avec les Cache Components.
- W3C, « Content Security Policy Level 3 » : plusieurs politiques (séparées par une virgule) appliquées ensemble, `'strict-dynamic'`, `style-src-attr`.
- Base UI, « CSP Provider ».
- Essai sur le squelette construit (2026-12-09) : accueil et page inconnue sans blocage, chaque script avec son nonce, `<style>` de sonner avec le nonce.

## Points à vérifier

- Combinaison avec la recette `langues` : non essayée.
