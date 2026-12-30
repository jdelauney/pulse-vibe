# Recipe: csp-stricte

> When to use: sensitive application, whose every page can be rendered on each visit, to block any injected script.

## The price, to explain before applying it

This recipe is **optional**. Explain its price and what it brings to the user in these words; apply it only if they accept:

- « **Plus aucune page prérendue** : chaque page est rendue par le serveur à chaque visite, aucune n'est gardée par le cache de l'hébergeur. Le premier affichage est plus lent et le serveur travaille plus (sur Vercel, la facture peut monter). »
- « **Une règle de plus pour la suite** : une bibliothèque qui écrit ses styles doit passer par le module de l'étape 3, un script doit passer par `next/script` (jamais une balise `<script>` écrite à la main). »

« En échange, un script injecté par une faille (XSS) ne s'exécute plus : il lui manque le nonce de la visite. La CSP du squelette, sans cette recette, bloque déjà les scripts venus d'autres sites, mais pas un script écrit dans la page. »

## Prerequisites

- Pack skeleton with, in `next.config.ts`, the CSP built in `const csp`, and `src/lib/securite/zod-sans-eval.ts` (pulse-next 0.70.0 or later: otherwise, that version's migration note).
- The `connexion` recipe for the step 1 `proxy.ts`; without it, take the short version in the same step.
- **Apply only without the `langues` recipe**: its proxy hands over to next-intl, which does not pass the nonce on.
- No extra package: Web Crypto for the nonce, Base UI's `CSPProvider` (already in the skeleton).
- Try the end-to-end journey `e2e/csp-stricte.spec.ts` by hand: the pack's CI does not.

## Environment variables

None.

## Created or modified files

| File | Role |
|---|---|
| `src/lib/securite/csp-stricte.ts` | `nouveauNonce()`, `politiqueAvecNonce()`, `suiteAvecNonce()`: the second policy, served by the proxy |
| `src/lib/securite/style-nonce.ts` | The nonce set on the `<style>` created by libraries (sonner) |
| `proxy.ts` (replaced) | All pages: nonce and two policies; quick redirect to sign-in |
| `next.config.ts` (modified) | `csp` exported for the proxy |
| `app/layout.tsx` (modified) | Rendered on every visit (`instant = false`, `connection()`), nonce given to Base UI (`CSPProvider`) |
| `src/components/ui/sonner.tsx` (modified) | Loads `style-nonce` before sonner |
| `src/lib/securite/__tests__/csp-stricte.test.ts`, `style-nonce.test.ts` | Unit tests |
| `e2e/csp-stricte.spec.ts` | Playwright end-to-end journey, on the built site |

## Steps

- Step 1 – A second policy, with a nonce on every visit: `pulse-aidd pile recette csp-stricte etape 1`
- Step 2 – Every page rendered on visit, with the nonce: `pulse-aidd pile recette csp-stricte etape 2`
- Step 3 – The nonce on library `<style>`: `pulse-aidd pile recette csp-stricte etape 3`

## Gherkin scenarios to add to the spec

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

## Ready plan tasks

- [ ] **Tn – Bloquer tout script injecté (CSP stricte)** · US-XXX
  - Objectif : seuls les scripts et les styles qui portent le nonce de la visite s'exécutent
  - Dépend de : recette `connexion` (pour `proxy.ts`), accord de la personne sur le prix
  - Fichiers : à créer : `src/lib/securite/csp-stricte.ts`, `src/lib/securite/style-nonce.ts`, `e2e/csp-stricte.spec.ts` · à modifier : `proxy.ts`, `next.config.ts`, `app/layout.tsx`, `src/components/ui/sonner.tsx`
  - Vérification : US-XXX critères 1 à 3 – `npm test`, puis `npm run build` et le parcours sur le site construit
  - Tests : nonce et politique, nonce des styles (unitaires, `src/lib/securite/__tests__/`) ; pages sans blocage, contenu injecté bloqué (bout en bout, `e2e/csp-stricte.spec.ts`)

## Tests
Test code: `pulse-aidd pile recette csp-stricte tests`

## Security points

- **Two policies in the same header**, both applied: the one in `next.config.ts` keeps the sources (`connect-src`, `frame-src`, `frame-ancestors 'none'`…); the nonce one refuses any script and any `<style>` without a nonce.
- **128-bit nonce**, drawn on every visit by Web Crypto; never kept, never reused.
- **`style="…"` attributes allowed** (`style-src-attr 'unsafe-inline'`, step 1); an `onload="…"` handler stays blocked.
- **Signed-in pages**: always `private, no-store` (rendered on every visit, the nonce is not shared).

## Known pitfalls

- **Page still prerendered (○ in the `npm run build` output)**: its scripts have no nonce and the page no longer reacts. All pages must be ƒ.
- **Nonce missing from the scripts although the header has one**: the nonce policy must come first in the header; Next.js reads the first `script-src`.
- **Component that shows messages outside the layout** (`global-error.tsx`): it does not load `style-nonce`; the `<style>` it creates are blocked.
- **Old browsers** (Safari before 15.4, Firefox before 108): they ignore `style-src-attr` and block `style` attributes. The layout degrades there.
- **"script-src eval" block on every form**: zod tries `Function("")`; the skeleton's `src/lib/securite/zod-sans-eval.ts` is missing (pulse-next 0.70.0 migration note).

## Sources

- Next.js 16, "Content Security Policy" guide: nonce set by `proxy.ts` in the request header, dynamic rendering required, `instant = false` with Cache Components.
- W3C, "Content Security Policy Level 3": several policies (separated by a comma) applied together, `'strict-dynamic'`, `style-src-attr`.
- Base UI, "CSP Provider".

## Points to check

- Combination with the `langues` recipe: not tried.
