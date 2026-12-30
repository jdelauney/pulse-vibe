# Recipe: langues

> When to use: the site displays in French, its default language, and in English, with one address per language (`/compte`, `/en/compte`).

## Prerequisites

- Pack skeleton (Next.js 16.4, `cacheComponents: true`) and recipe `connexion` applied (`proxy.ts` at the root, which redirects to `/connexion`).
- Package to install: `npm install next-intl` (latest version; recipe checked with 4.14.9).
- Next.js 16.3 or later: `next/root-params` is active there without a setting.
- Apply **early** in the project: the recipe moves every page under `app/[locale]/`.
- By hand: run the end-to-end journey (`e2e/langues.spec.ts`) and proofread the translations (`en.json`).

## Environment variables

None.

## Created or modified files

| File | Role |
|---|---|
| `src/config/i18n.ts` | Languages, default language, prefix: read at startup by the proxy, the navigation and the pages |
| `src/lib/i18n/request.ts` | Language and messages of each request |
| `src/lib/i18n/navigation.ts` | `Link`, `redirect`, `usePathname`, `useRouter` that keep the language |
| `src/lib/i18n/chemins.ts` | Reads the language in an address, gives the address in a language (pure functions) |
| `src/lib/i18n/referencement.ts` | Canonical address and language versions of a page (`alternates`) |
| `src/lib/i18n/messages/fr.json`, `en.json` | Dictionaries: one text per key, the same keys in both languages |
| `src/lib/i18n/__tests__/chemins.test.ts`, `referencement.test.ts` | Unit tests of the pure functions |
| `next.config.ts` (modified) | next-intl plugin |
| `app/layout.tsx` → `app/[locale]/layout.tsx` | Root layout, with the language |
| `error.tsx`, `not-found.tsx`, `(public)/`, `(connecte)/` → under `app/[locale]/` | Moved pages |
| `app/page.tsx` → `app/[locale]/page.tsx` | Home: example page of step 5, which declares its language versions |
| `app/[locale]/[...reste]/page.tsx` | Unknown address: the site's "not found" page |
| `app/api/`, `global-error.tsx`, `globals.css`, `favicon.ico`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `icon.tsx`, `apple-icon.tsx` | Stay in `app/` |
| `app/sitemap.ts` (modified) | One entry per page and per language, with its language versions |
| `src/components/shared/elements/choix-langue.tsx` | Language selector (display: everything comes as props) |
| `src/features/langues/components/containers/choix-langue.container.tsx` | Client container of the selector: reads the current language, the address and the texts |
| `proxy.ts` (rewritten) | Redirect to the login + languages |
| `src/features/compte/components/containers/compte.container.tsx`, `app/[locale]/(connecte)/compte/page.tsx` (modified) | Examples of translated screens |
| `src/features/contact/schemas/contact.schema.ts`, `src/features/contact/actions/envoyer-message.action.ts` | Example of an action that translates its messages |
| `playwright.config.ts` (modified) | Test browser in French |
| `e2e/langues.spec.ts` | End-to-end journey |

## Steps

<!-- commande: npm install next-intl -->

- Step 1 – The routing: `pulse-aidd pile recette langues etape 1`
- Step 2 – The language of each request: `pulse-aidd pile recette langues etape 2`
- Step 3 – Links and redirects that keep the language: `pulse-aidd pile recette langues etape 3`
- Step 4 – The next-intl plugin: `pulse-aidd pile recette langues etape 4`
- Step 5 – The language versions for Google: `pulse-aidd pile recette langues etape 5`
- Step 6 – The messages: `pulse-aidd pile recette langues etape 6`
- Step 7 – Move the pages: `pulse-aidd pile recette langues etape 7`
- Step 8 – The root layout: `pulse-aidd pile recette langues etape 8`
- Step 9 – Unknown addresses: `pulse-aidd pile recette langues etape 9`
- Step 10 – The proxy: login and languages: `pulse-aidd pile recette langues etape 10`
- Step 11 – Translate the screens: `pulse-aidd pile recette langues etape 11`
- Step 12 – Translate an action's messages: `pulse-aidd pile recette langues etape 12`
- Step 13 – Playwright in French: `pulse-aidd pile recette langues etape 13`
- Step 14 – Adapt the skip link test: `pulse-aidd pile recette langues etape 14`
- Step 15 – Verify: `pulse-aidd pile recette langues etape 15`
## Gherkin scenarios to add to the spec

```gherkin
# language: fr
Fonctionnalité: Langues

  Règle: La langue se lit dans le début de l'adresse

    @US-XXX-1 @unitaire
    Plan du scénario: Une adresse donne sa langue et sa page
      Étant donné l'adresse « <adresse> »
      Quand on lit sa langue
      Alors la langue est « <langue> » et la page est « <page> »

      Exemples:
        | adresse    | langue | page    |
        | /en/compte | en     | /compte |
        | /compte    | fr     | /compte |

  Règle: Le site s'affiche dans la langue choisie

    @US-XXX-2 @bout-en-bout
    Exemple: Une visiteuse francophone voit le site en français
      Étant donné le navigateur de Camille est réglé en français
      Quand Camille ouvre l'accueil
      Alors la page est en français

    @US-XXX-2 @bout-en-bout
    Exemple: Camille passe en anglais depuis le sélecteur de langue
      Étant donné Camille est sur l'accueil en français
      Quand Camille choisit « English »
      Alors l'adresse devient « /en » et la page est en anglais

  Règle: La page de connexion garde la langue de la personne

    @US-XXX-3 @unitaire
    Plan du scénario: La page de connexion se trouve dans la langue courante
      Étant donné la langue « <langue> »
      Quand on construit l'adresse de connexion
      Alors l'adresse est « <adresse> »

      Exemples:
        | langue | adresse       |
        | en     | /en/connexion |
        | fr     | /connexion    |

    @US-XXX-3 @bout-en-bout @securite
    Exemple: Sans session, la page compte anglaise mène à la connexion anglaise
      Étant donné personne n'est connecté
      Quand on ouvre « /en/compte »
      Alors on arrive sur « /en/connexion »

  Règle: Chaque page publique déclare ses versions de langue

    @US-XXX-4 @unitaire
    Exemple: Une page déclare toutes ses versions, x-default comprise
      Étant donné la page « /tarifs »
      Quand on construit ses versions de langue
      Alors on obtient « fr : /tarifs », « en : /en/tarifs » et « x-default : /tarifs »
```

## Ready plan tasks

- [ ] **Tn – Installer les langues** · US-XXX
  - Objectif : le site répond en français sans préfixe et en anglais sous `/en`
  - Dépend de : —
  - Fichiers : à créer : `src/config/i18n.ts`, `src/lib/i18n/request.ts`, `navigation.ts`, `chemins.ts`, `src/lib/i18n/messages/fr.json`, `en.json`, `src/lib/i18n/__tests__/chemins.test.ts`, `src/components/shared/elements/choix-langue.tsx`, `src/features/langues/components/containers/choix-langue.container.tsx`, `app/[locale]/layout.tsx`, `app/[locale]/[...reste]/page.tsx` · à modifier : `next.config.ts`, `proxy.ts` · à déplacer : les pages sous `app/[locale]/`
  - Vérification : US-XXX critères 1 et 3 – `npm run build` passe et liste `/fr` et `/en` ; `/en/compte` sans session mène à `/en/connexion`
  - Tests : « Une adresse donne sa langue et sa page », « La page de connexion se trouve dans la langue courante » (unitaires)
  - Attention : `app/api/` reste hors de `[locale]` ; reprendre `NuqsAdapter` et `Toaster` de l'ancien layout ; ajouter `[locale]` aux clés de `PageProps` et `LayoutProps`
- [ ] **Tn+1 – Choisir sa langue** · US-XXX
  - Objectif : le sélecteur de langue (créé par Tn) permet de passer du français à l'anglais sur chaque page, et les parcours le prouvent
  - Dépend de : Tn
  - Fichiers : à créer : `e2e/langues.spec.ts` · à modifier : `playwright.config.ts`
  - Vérification : US-XXX critère 2 – sur l'accueil, cliquer sur « English » : l'adresse devient `/en`
  - Tests : « Une visiteuse francophone voit le site en français », « Camille passe en anglais depuis le sélecteur de langue », « Sans session, la page compte anglaise mène à la connexion anglaise » (bout en bout)
- [ ] **Tn+2 – Traduire les écrans** · US-XXX
  - Objectif : chaque texte affiché vient de `src/lib/i18n/messages/fr.json` et `en.json` ; chaque page publique déclare ses versions de langue
  - Dépend de : Tn+1
  - Fichiers : à créer : `src/lib/i18n/referencement.ts`, `src/lib/i18n/__tests__/referencement.test.ts` · à modifier : pages, containers et actions qui affichent du texte, `app/sitemap.ts`
  - Vérification : US-XXX critères 2 et 4 – parcourir le site en anglais : aucun texte français ne reste ; `pulse-aidd seo http://localhost:3000` : contrôle L23 sans constat
  - Tests : « Une page déclare toutes ses versions, x-default comprise » (unitaire) ; les tests existants vérifient les textes français

## Tests
Test code: `pulse-aidd pile recette langues tests`
## Security points

- **S4 – Reserved pages**: the proxy stays a quick redirect; each logged-in page and each action check the session (`utilisateurConnecte()`, `actionConnectee`).
- **S5 – Validation**: an unknown language in the address gives a 404 page (`hasLocale`, then `notFound()`); the language received by an action goes through `z.enum(routing.locales)`.
- **S6 – Display**: values inserted in a text (`t("connecteEnTantQue", { nom })`) display as text; `t.rich` and `t.markup` stay reserved for texts written by the team.
- The files `src/lib/i18n/messages/*.json` go to the browser: write no secret in them.

## Known pitfalls

- **Build failing on `generateStaticParams`**: with Cache Components, `app/[locale]/layout.tsx` declares each language in `generateStaticParams`.
- **Page forgotten in `app/`**: it no longer has a root layout. Move everything, except the files that step 7 leaves in `app/`.
- **`metadataBase` warning at build**: it comes from the image routes (`opengraph-image`, `icon`, `apple-icon`) left in `app/`, outside the `[locale]` layout. The pages keep their `metadataBase` and their full addresses.
- **The proxy lets every page through (404 on `/compte`, `/connexion`)**: the `matcher` written in a TypeScript string keeps the double backslash of `.*\\..*`. With a single backslash, it excludes every non-empty address.
- **Automatic detection (intended)**: a browser set to English that opens `/` goes to `/en`; the choice made with the selector is kept in the cookie `NEXT_LOCALE`.
- **Addresses with a dot** (`/profil/jean.dupont`): excluded by the `matcher`. If the project has some: add a dedicated `matcher` entry.

## Sources

- next-intl 4.14.9: https://next-intl.dev/docs/routing/setup (source `docs/src/pages/docs/routing/setup.mdx` of the repository amannn/next-intl: `next/root-params`, legacy `setRequestLocale`); `routing/middleware.mdx` (proxy composition, `matcher`); `environments/actions-metadata-route-handlers.mdx` (actions: `getTranslations({ locale, namespace })`); package code (argument of `createNextIntlPlugin`: path of `request.ts`, cookie `NEXT_LOCALE`)
- Next.js 16.4, bundled documentation: `01-app/02-guides/internationalization.md`; `01-app/03-api-reference/04-functions/next-root-params.md` (unavailable in actions and Route Handlers; `generateStaticParams` mandatory with Cache Components); `01-app/01-getting-started/16-proxy.md`; `01-app/03-api-reference/03-file-conventions/not-found.md`
- better-auth 1.7.7: `dist/cookies/index.d.mts` (`getSessionCookie`)
- Expected with `next start`: `/` → 200 (`lang="fr"`), `/en` → 200 (`lang="en"`), `/fr` → 307 `/`, `/compte` → 307 `/connexion`, `/en/compte` → 307 `/en/connexion`, English browser on `/` → 307 `/en`, unknown address (`/xyz`, `/en/xyz`, `/xx/compte`) → 404

## Points to check

- The text of the 404 page (« Page introuvable ») for an unknown address: the response is a 404, but its content is built in the browser; look at it once in a real browser.
- A `redirect("/compte")` from an action for a user who chose English: next-intl should send them to `/en/compte` thanks to the cookie `NEXT_LOCALE`; to be observed.
- « Mon compte » in English for a logged-in user (« Signed in as … »): written, but not observed, for lack of a database in the trial.
- `NextIntlClientProvider` without `messages` sends all the language's messages to the client components; for a large message file, send only the useful namespaces.
- The development server logs an error « Could not validate `instant` » for `app/[locale]/[...reste]/page.tsx` (the page calls `notFound()` by design); the response stays 404 and the tests pass.
