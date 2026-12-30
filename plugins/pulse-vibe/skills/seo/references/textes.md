# SEO: the texts (`/pulse:seo textes`)

The user **chooses** titles and descriptions; Pulse proposes and checks. Images: title « l'enseigne vue de la rue », description « la vitrine ».

## 1. The interview, page by page

One page at a time (AskUserQuestion for choices, free answer for words):

1. **Who arrives on this page, and what are they looking for?** Start from « Être trouvé » of `docs/prd.md` and the page's US.
2. **With which words?** Those customers use on the phone or by e-mail (« réparer une chaise », rather than « restauration de mobilier »). Record 2 or 3 expressions, validated by the user. Search volumes are read in a tool the user chooses, never estimated.
3. **What promise?** What the page brings, in one sentence.

Then propose **2 titles and 2 descriptions** (the first of each « (Recommandé) »); the user chooses, edits or writes their own.

## 2. Rules for a good title and a good description

- **Title**: short and precise; customers' words first; the site name only once (the stack's title template often adds it by itself); unique in the site; same language as the page. Exception, the home page: « Nom – promesse », the promise in customers' words.
- **Description**: one or two sentences specific to the page, with information useful to decide (area, lead time, price or « sur devis », audience); unique in the site.
- No keyword repetition, no list of cities: a sentence a customer would gladly read.
- The essential first: the screen may cut the end; no length is imposed.

Check uniqueness in the pages table of `docs/seo.md` before writing.

## 3. Content that deserves to be chosen

Ask, without scoring (Google, "Creating helpful content"):
- **Who** speaks? A name, a face, real experience, visible contact details.
- **How** is the content made? If AI helped, say so.
- **Why** does it exist? First to help a customer, not for an engine.
- Does the text bring something not found elsewhere (real photos, examples, prices, lead times, true reviews)?

A page has no target length: it says what the reader needs to decide.

## 4. The key facts

What a customer (or an AI assistant) must find written plainly, on the home page or the « À propos » page: **who** (name), **what** (activity), **where** (area served), **for whom**, **how much** (price or « sur devis »), **how to get in touch**.
- Record them in the « Faits clés » section of `docs/seo.md` and one `fait: …` line per fact in the `pulse-seo` block: `pulse-aidd seo --ia` checks that they appear in the pages' text (check IA11).
- Good for **readers**: a clear answer at the start of each page, sentences that stand alone, verifiable facts. No promise of citation by an AI.

## 5. AI-generated texts

- Each text Pulse proposes is a **draft**: the user rereads it and checks each fact (prices, hours, addresses, figures, names) before publication.
- Before showing a proposed text, run the AI writing tics check (the text between the two `FIN` lines): `pulse-aidd textes verifier - <<'FIN'` … `FIN`; fix the errors. For a page's full text: `/pulse:rediger`.
- Also reread what is not visible: titles, descriptions, image alternative texts, structured data.
- Publish few useful pages rather than many similar ones ("scaled content abuse" policy).
- Publish only real reviews and testimonials, with their author's agreement; never invent any.

## 6. Write

- Update the pages table of `docs/seo.md`: address, title, description, indexed (« oui » or « non »), share image, structured data, US.
- Carry the texts into the page's code (stack instructions), then prove with `pulse-aidd seo <adresse locale> --chemins <la page>`: title and description present, unique.
