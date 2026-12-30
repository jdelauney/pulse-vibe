# Search Console: link the site (once)

Followed by `/pulse:search-console relier` (steps 1a to 1g) and `/pulse:seo lancer` (1a to 1e then 1g). The user does each action with **their own** account, one step at a time. Interface labels change often: guide from what they see on screen and from the official help.

## Progress

Record each step as soon as it is done, in the « Référencement » section of `docs/technical.md` (create it if missing): both commands read progress there. Until the property is verified, the « Search Console » line keeps « à relier », followed by the steps done: « à relier – préfixe d'URL `https://…/` ajouté le … ; balise posée dans `<fichier>` le … ; vérification à faire », or « à relier – domaine `sc-domain:…` ; TXT ajouté le … ; vérification DNS en attente ». 

On resuming, reread this section and skip each step recorded as done (« déjà fait le … »):
- tag already in the code (1b): go straight to the proof `pulse-aidd sonder <adresse> --texte "google-site-verification"`, then to « Vérifier »; if the proof fails, return to the go-live;
- DNS verification pending (1c): resume at « Vérifier »; as long as it fails, 1d, 1e and 1g wait for a verified property.

## 1a. Choose the property type

- Address on a host's subdomain (`*.vercel.app`, `*.netlify.app`…), whose DNS belongs to the host → **URL prefix** (`https://<adresse>/`) verified by **meta tag** (1b). It covers only the addresses starting with exactly this prefix, protocol and `www` included: declare the address **actually served after redirection** (`https://www.` and `https://` are two different properties).
- Own domain → **domain property** (`sc-domain:exemple.fr`, all subdomains and protocols), verified by TXT **DNS record** only (1c). Find where the DNS is managed: at the host or at the registrar (the company where the domain name was bought); if `docs/technical.md` does not say, ask the user.
- User stuck on DNS → fall back to the URL prefix with meta tag (1b), explaining that the property will cover only this exact address.

The user opens search.google.com/search-console, chooses « Ajouter une propriété » and the selected type.

Sharing the property (« Utilisateurs et autorisations »: owner, full or restricted user): only an owner can do it, once the property is verified. Verify first, share afterwards.

## 1b. Meta tag (URL prefix)

1. The user copies **the content** of the tag shown by Search Console and pastes it here. Tell them this code is public (site's code, Git).
2. Write it where the stack pack says; without a pack, in the `<head>` of the home page, per the official documentation of the chosen technology.
3. Commit and put online as the current command says, then prove the tag is served: `pulse-aidd sonder <adresse> --texte "google-site-verification"`.
4. Once proven, the user clicks « Vérifier ». Explain that the tag stays in place forever: if it disappears, the property is lost after a grace period.

## 1c. DNS record (domain)

1. The user copies the TXT value shown by Search Console (it is not secret).
2. DNS at the host: follow the stack pack's instructions if there is one (dashboard, or host command with the user's approval). DNS at the registrar: guide step by step from its official documentation.
3. Propagation can take up to 24 hours. If « Vérifier » fails, record the step as pending as the current command says, and suggest resuming later with `/pulse:search-console relier`.

## 1d. Sitemap

1. `pulse-aidd sonder <adresse>/sitemap.xml --texte "<urlset"` (or `"<sitemapindex"`): the sitemap is served. Read a few addresses and check that they carry **the final domain** (no preview address, no copied example). If the sitemap is absent or wrong: suggest `/pulse:seo bases`, then return here.
2. `pulse-aidd sonder <adresse>/robots.txt --texte "Sitemap:"`: the line `Sitemap: https://…/sitemap.xml` is present; otherwise suggest adding it.
3. The user declares the sitemap in Search Console (Sitemaps → address → Envoyer). Expected status: « Réussi » (sometimes after a few hours). A declaration is a hint, not an order; the number of « découvertes » addresses does not tell how many are indexed.

## 1e. Bing

1. Suggest the import into Bing Webmaster Tools (two minutes, right after the Google verification): bing.com/webmasters → sign in → Mes sites → import from Google Search Console. Imported sites are verified automatically, their sitemaps carried over. Without import: meta tag `msvalidate.01`, file `BingSiteAuth.xml` or DNS.
2. Mention the **AI Performance** report (public preview since 2026-02-10): number of citations of the site in Microsoft Copilot and Bing's AI summaries, cited pages, grounding queries; no clicks or ranking. To view in the interface.
3. **IndexNow** (optional, if the stack pack offers it): one submission tells Bing, Yandex, Seznam, Naver, Yep, Internet Archive and Amazonbot that a page changed; Google does not take part. The key is public by design (file `<clé>.txt` served by the site). Submit **after** the go-live is proven by `pulse-aidd sonder`. Response 422: wrong host or key (a configuration error to fix); 429: too many submissions.

## 1f. Data access for Pulse (optional)

Present the three answers (AskUserQuestion):

- « Un fichier exporté de Search Console, quand vous voulez un rapport (Recommandé pour commencer) »: no secret, nothing to install;
- « Connexion Google en lecture seule »: report without manual export, with sitemap and inspection; requires about 15 minutes of configuration in the Google Cloud console;
- « Plus tard ».

**Connection chosen.** The rights are exactly the user's, read-only; no technical account to add in Search Console, no private key. Guide the user, one step at a time (reread the labels in the Google documentation when doing it):

1. Google Cloud console: create a project of their own; enable « Google Search Console API ».
2. Google Auth Platform: configure the consent screen. Audience **Externe** (Gmail account) or **Interne** (Google Workspace account: no warning, no limit). Add their own account as a test user.
3. Data access: add the single scope `https://www.googleapis.com/auth/webmasters.readonly`.
4. Clients → create a client of type **Application de bureau** → download the JSON (`client_secret_….json`).
5. Publish the application (**En production**). Ask for **the path** of the downloaded file, never its content, then run `pulse-aidd search-console connecter --client <chemin>`. The browser opens on the Google screen; the user chooses their account and clicks « Autoriser ». The script stores the access in the user's configuration folder, outside the project.
6. Run `pulse-aidd search-console proprietes`: it shows the visible properties. Then say that the downloaded file can be deleted.

Why publish: in « Testing » status with an Externe audience, Google limits lasting access to **7 days**; the user would have to reconnect every week. A personal-use application (fewer than 100 users) is exempt from verification. If the console classes the scope as « sensible » (shown at step 3; ⚠️ to verify: not published), the screen « Google n'a pas validé cette application » appears at sign-in; the user can continue (« Paramètres avancés » → « Accéder à … »): it is their own application.

Where the access goes, how long it lasts, how to remove it: "Saved connection" in `pulse-aidd reference search-console/search-console.md`.

**Going further: service account** (automation only, for example a monthly report in CI):
- only if the Google Cloud organization allows service account keys (blocked by default in organizations created since 2024-05-03);
- added in Search Console as a **restricted** user (or full if inspection requires it), never owner;
- the key goes in a CI secret, designated by the variable `PULSE_GSC_COMPTE_SERVICE` (file path); renewed every year.

## 1g. Record

Complete the « Référencement » section of `docs/technical.md`: the « Search Console » line goes from « à relier » to the verified property, with its verification method and date; then the tag's location, the sitemap, Bing, the chosen access mode and the reports folder. Suggest `/pulse:memory retenir "balise de vérification Google à garder dans <fichier>"` if a tag was placed.

Close with the calendar: first data in 2 to 3 days, first real report in 28 days (`/pulse:search-console lire`).
