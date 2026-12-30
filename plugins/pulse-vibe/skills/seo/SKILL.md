---
description: Être trouvé sur Google et par les assistants IA - audit du site servi, fondations (adresse, titres, sitemap, robots, carte de partage), textes choisis par vous, politique des robots IA, lancement (Search Console, Bing)
argument-hint: "[audit | bases | textes [page] | ia | lancer] (par défaut : audit)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte seo) Bash(pulse-aidd contexte seo --partie *) Bash(pulse-aidd textes *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd seo *) Bash(pulse-aidd sonder *) Bash(pulse-aidd pile seo-code*) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(git status *) Bash(git log *) Read Glob Grep Write(docs/seo.md) Edit(docs/seo.md) Write(docs/seo/**) Edit(docs/seo/**) Edit(docs/technical.md) Bash(pulse-aidd search-console lire*) Bash(pulse-aidd search-console proprietes*) Bash(pulse-aidd search-console connecter *)
---

# /pulse:seo – Being found

## Goal

Help the user be found, with four questions, in order: can Google **come in**? can it **keep** the page? how does the page **present itself**? does it deserve to be **chosen**? Sentence to say: « On vérifie d'abord que Google peut entrer et lire ; ensuite, comment vous vous présentez ; le reste, c'est votre contenu. »

The `pulse-aidd seo` script reads the **served** site, like a robot. Texts are **chosen by the user** and kept in `docs/seo.md`, the single source for the code; missing: create it from `pulse-aidd modele seo/seo.md`, shown only when writing it (`pulse-seo` block included).

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte seo` and read its whole output, saved file included) throughout the command.

Only for `audit` and `bases`, also run and apply "SEO: the rules": `pulse-aidd reference seo/regles.md`, in the message that reads the files of "Before any action".

## Context

Requested action: `$ARGUMENTS` (empty = `audit`)

### Choose the action

| Action | When | Section |
|---|---|---|
| `audit` (default) | Before a public go-live, after a redesign, at each follow-up appointment | "audit" |
| `bases` | Once, before the first public go-live, or when the audit reports missing foundations | "bases" |
| `textes [page]` | For each public page whose content is stable | "textes" |
| `ia` | Decide what AI assistants' robots may do, or change one's mind | "ia" |
| `lancer` | After the go-live on the final domain | "lancer" |

### Before any action

1. Read `docs/technical.md` (stack, « Commandes du projet », « Hébergement et mise en ligne »), « Être trouvé » of `docs/prd.md` and `docs/seo.md` if they exist. Without `docs/technical.md`, suggest `/pulse:tech`.
2. **Internal tool** (« Être trouvé » answers no, or `pulse-seo` block with `site: privé`): SEO comes down to staying out of Google. Suggest `ia` with choice D, then `audit` with `--prive`.
3. **The address to read**: the online address (« Hébergement et mise en ligne »); otherwise the local **production** server: run the build, then the start command (« Commandes du projet ») in the background, never the development server, and wait until the home page responds. At the end, stop only this server (its process number).

## Process

### audit

1. **Pages to read.** With a stack pack: `pulse-aidd pile seo-code --pages` gives the fixed public pages. Private pages: `privee:` lines of `docs/seo.md`, otherwise the pages that require sign-in per the specs.
2. **Run** `pulse-aidd seo <adresse> --ia [--chemins <pages>] [--privees <pages privées>] [--previsualisation]`, then, with a pack, `pulse-aidd pile seo-code` (code checks).
3. **Save** the report in `docs/seo/audits/seo-<AAAA-MM-JJ>.md` (add `-2`, `-3` if the file exists), per the template `pulse-aidd modele seo/seo-audit.md`, loaded only at this step: findings filed under the four questions, each with its concrete consequence and its fix.
4. **Present** in 5 lines: the overall result, the « Critique » and « Haute » findings with their consequence (« Google ne peut pas ouvrir cette adresse, donc… »), what is fine. For the fourth question, run `pulse-aidd reference seo/textes.md` and ask two or three questions from its § 3, without a score.
5. **Handle** the findings per the review rules: a missing foundation → `bases`; a title or description → `textes`; a missing AI policy → `ia`; an exposed private page → `/pulse:security`; accessibility → `/pulse:ui audit`. Before fixing code: `pulse-aidd qualite clean-code` and `pulse-aidd qualite securite`. After fixing: run `pulse-aidd seo` again and fill in « Avant / après » of the report.

Finish with the command's end block. Next step: the first handling action, otherwise `/pulse:seo lancer` if the site is online on its final domain.

### bases

Site address (production variable), title template, default description, robots.txt, sitemap, share image, icon, site name (`WebSite` on the home page), organization (`Organization`, or `LocalBusiness` for a shop with an address), `noindex` on private pages, real 404 page.

1. With a pack: follow `pulse-aidd pile recette seo`; otherwise the stack's official documentation for each foundation.
2. Show the list of files to create or modify before writing. Apply `pulse-aidd qualite clean-code`, `pulse-aidd qualite securite` and `pulse-aidd qualite composants`.
3. Create `docs/seo.md` if missing; leave its AI robot policy « à décider », with an open robots.txt (choice A) in the meantime.
4. **Proof**: build, serve, `pulse-aidd seo <adresse locale> --ia`: no « Critique » or « Haute » finding; with a pack, `pulse-aidd pile seo-code`. Also run the automatic checks of « Commandes du projet ».

Finish with the implementation report and the command's end block. Next step: `/pulse:seo textes`, then `/pulse:seo ia`.

### textes

Load `pulse-aidd reference seo/textes.md` at the start and follow its §§ 1 to 6, page by page; the key facts (§ 4) once for the site. Argument: an address or page name; empty: the public pages without validated text in `docs/seo.md`, in the order the user chooses.

Finish with the command's end block. Next step: the next page, or `/pulse:seo ia`.

### ia

Before the first step, load `pulse-aidd reference seo/ia.md` and follow it.

1. Display the current policy of `docs/seo.md` (choice and date), or « à décider ».
2. Explain the three robot families in three lines, then ask the question of § 3 (four answers, no recommendation).
3. Write the decision, then robots.txt shown before being written, and prove it (§ 4). Choice C: guide the Search Console setting per `pulse-aidd reference search-console/search-console.md#6`.

Finish with the command's end block. Next step: `/pulse:seo audit`, or `/pulse:seo lancer` if the site is online.

### lancer

Prerequisite: the site is online on its final domain (otherwise suggest `/pulse:deploy`) and `pulse-aidd seo <adresse> --essentiel` reports no « Critique ».

Follow `pulse-aidd reference seo/lancer.md`, one step at a time. Ask for each step's result (AskUserQuestion: « Fait ✅ » / « Bloqué » / « Plus tard ») and record it in « Suivi » of `docs/seo.md`. Skip a step already recorded « Fait ».

When reaching Search Console and Bing (§ 2 of the reference), load `pulse-aidd reference search-console/relier.md` and record progress per its "Progress" section; after a compaction, reload `pulse-aidd reference search-console/relier.md`. Two moves specific to this command, each after recording progress:
- tag (1b): the user types `/pulse:commit push`, then `/pulse:deploy`, then runs `/pulse:seo lancer` again, which resumes at the proof;
- pending DNS verification (1c): also record it « Plus tard » in « Suivi ».

Record « Fait » for § 2 of the reference once 1g is written.

Finish with the command's end block. Next step: the recorded appointment and `/pulse:seo audit`; in 28 days, `/pulse:search-console lire` (first real report).

## Examples

- `/pulse:seo`: the site read as Google would, a report filed under the four questions, and the first fix to make.
- `/pulse:seo textes /tarifs`: two titles and two descriptions proposed for the pricing page; the user chooses or rewrites.
- `/pulse:seo ia`: one question on what AI assistants may do with the site, then the choice recorded in `docs/seo.md`.

## Command references

!`pulse-aidd contexte seo --partie 1`

!`pulse-aidd contexte seo --partie 2`
