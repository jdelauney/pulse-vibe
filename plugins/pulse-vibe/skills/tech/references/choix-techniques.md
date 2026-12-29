# Choisir la pile technique (`/pulse:tech`)

Start from the user's needs. Explain facts, trade-offs and a justified recommendation in plain French. Let the user accept or reject each proposal. Use `docs/technical.md` as the single source of truth for every command.

## B · New project only (steps 2–4)

Write all questions, choices, explanations and deliverables in French. Address the user as « vous ». Keep every quoted label verbatim.

#### 2. Les questions qui restent (par rondes)

Ask only unanswered questions from step 1. Follow common rule 5. Ask about needs now and tools in step 3. Quantify vague answers. « beaucoup d'utilisateurs », « une dizaine ? une centaine ? ».

After the last round, flag contradictions and ask the user to decide. Examples: « paiement en ligne » avec « aucun compte », ou « données de santé » avec « hébergement sans garantie de localisation ».

#### 3. Construire 2 ou 3 options

Build **2 or 3 genuinely distinct options** per « Construire 2 à 3 options ». For each, give the language, optional framework, storage, authentication, server code, hosting and services, estimated monthly cost (state uncertainty), and data region when relevant.

#### 4. Vérifier les options sur la documentation officielle

Before recommending anything, verify each option. Run one `general-purpose` agent per option **in parallel**, using `model: "sonnet"` (multiple Agent calls in one message). Check official docs and pricing via context7 if available, otherwise WebFetch or web search. Confirm current maintained version, compatibility, free tier or published price, relevant hosting region, official setup and recent pitfalls. Return a ✅ / ⚠️ / ❌ verdict and three sourced bullets per option. Without agents, check each option yourself.

Add verdicts to the cards for step 5. If all options fail (❌), explain the common blocker and return to step 2 or 3.

## Principes

- **La solution la plus simple qui répond au besoin.** Moins il y a de pièces à comprendre, mieux la personne maîtrise ce qui tourne. Une pièce s'ajoute seulement quand le besoin l'exige.
- **Le besoin d'abord, la technologie ensuite.** Choisir un outil pour ce qu'il apporte au besoin, quelle que soit sa popularité et même si Claude en connaît mieux un autre.
- **Peu de dépendances.** Une bibliothèque s'ajoute seulement si elle évite beaucoup de code, avec une version fixée.
- **Lisible avant d'être malin.** Des fonctions courtes, des noms explicites, des commentaires en français qui expliquent le *pourquoi*. Identifiants en anglais simple, textes affichés en français.
- **Tout vérifier à la source.** Chaque affirmation sur une technologie (offre gratuite, limite, prix, fonctionnalité, API, région d'hébergement) est vérifiée sur sa documentation officielle et sa page de tarifs actuelles.

## Projet neuf

Poser les questions ci-dessous, puis construire 2 à 3 options.

## Les questions à se poser

Chercher d'abord les réponses dans `docs/brief.md` et `docs/prd.md` ; poser à la personne seulement les questions restées ouvertes, par rondes (règle commune 5).

1. **Utilisateurs et volume** : combien de personnes utiliseront l'outil (une, une équipe, le public) ? Combien de données, à quelle fréquence ?
2. **Partage de données** : les données restent-elles sur un seul appareil, ou doivent-elles être partagées entre personnes ou appareils ?
3. **Comptes et rôles** : faut-il se connecter ? Y a-t-il des rôles différents (client, gestionnaire, administrateur) ?
4. **Données personnelles ou sensibles** : lesquelles ? Où doivent-elles être hébergées pour respecter la loi de protection des données qui s'applique au projet ?
5. **Services externes** : email, paiement, carte, intelligence artificielle, calendrier, fichiers… Lesquels sont indispensables au MVP ?
6. **Plateformes** : ordinateur, téléphone, les deux ? Navigateur ou application installée ?
7. **Référencement** : l'outil doit-il être trouvé par les moteurs de recherche ?
8. **Hors-ligne** : doit-il fonctionner sans connexion internet ?
9. **Budget** : se lit dans le brief ou le PRD s'il y figure ; sinon, chaque option montre son coût mensuel (aujourd'hui et dans 6 mois), et la personne tranche en choisissant.
10. **Expérience** : la personne ou son équipe connaît-elle déjà une technologie ? Est-elle accompagnée d'un développeur ?
11. **Contraintes et exclusions** : une technologie imposée par le client, l'employeur ou un outil existant ? Une technologie que la personne refuse ?

## Critères d'évaluation

Pour chaque option, évaluer :

| Critère | Question |
|---|---|
| Simplicité | Combien de pièces faut-il comprendre pour savoir ce qui tourne ? Y a-t-il une étape de construction ? |
| Courbe d'apprentissage | La personne peut-elle lire et modifier le code après quelques heures ? |
| Coût réel à 6 mois | Avec le volume prévu, que coûtent l'hébergement, la base et les services ? Que se passe-t-il à la sortie de l'offre gratuite ? |
| Sécurité intégrée | Le contrôle d'accès aux données se vérifie-t-il côté serveur ou dans la base ? L'authentification est-elle fournie et éprouvée, ou à écrire soi-même ? |
| Maturité et documentation | La technologie est-elle maintenue, largement utilisée, documentée clairement (si possible en français) ? |
| Localisation des données | Peut-on choisir la région d'hébergement ? Le contrat de traitement des données est-il disponible ? |
| Verrouillage fournisseur | Peut-on exporter ses données et changer de fournisseur sans tout réécrire ? |
| Mise en ligne et test local | Peut-on tester sur son ordinateur facilement ? La mise en ligne est-elle automatique depuis le dépôt ? |

## Construire 2 à 3 options

- Les options doivent être **réellement différentes** (par exemple : sans serveur ni compte, avec un service de données géré, avec un serveur à soi), et non des variantes de la même approche.
- Au moins une option est **la plus simple possible** qui couvre le MVP.
- **Hébergement** : comparer les plateformes d'applications web (mise en ligne depuis Git, offre gratuite fréquente) et les hébergeurs généralistes à prix fixe, dont beaucoup d'européens, selon ce que la pile demande : hébergement mutualisé, Node.js ou serveur privé. Les offres se cherchent au moment du choix et se vérifient comme le reste.
- Pour chaque option : en une phrase, ce que c'est ; le **coût** mensuel estimé à 6 mois ; les **points forts** pour ce projet ; **1 à 3 risques honnêtes** (limite de l'offre gratuite, complexité, verrouillage, localisation des données).
- **Vérifier chaque option** sur sa documentation officielle et sa page de tarifs actuelle (outil de documentation comme context7 s'il est disponible, sinon WebFetch) : existence et nom exact, offre gratuite et limites, région d'hébergement, fonctionnalités nécessaires. Signaler toute information restée invérifiable.
- Donner une **recommandation** et sa raison en une phrase, puis laisser la personne choisir.

## Présenter une option

Chaque option se présente en mots de tous les jours ; les noms des technologies et le tableau s'affichent sur demande.

```
Option A : <ce que c'est, en quelques mots>
Ce que vous obtenez : …
Coût à 6 mois       : …
Convient si         : …
Moins adapté si     : …
Risque principal    : …
Changer plus tard   : facile | coûteux, parce que …
```

Le tableau comparatif, sur demande :

| Option | Pile | Hébergement | Coût / mois | Points forts | Risques | Changer plus tard | Verdict |
|---|---|---|---|---|---|---|---|
| **A** | | | | | | facile / coûteux | ✅ / ⚠️ / ❌ |

## Règles transverses, quelle que soit la technologie

- **Secrets** : uniquement dans des variables d'environnement, jamais dans le code envoyé au client (navigateur, application installée) ni dans une variable exposée au client. Les placer en local dans un fichier d'environnement non versionné (listé dans `.gitignore`), en production dans les réglages de l'hébergeur. `.env.example` liste les noms, sans valeur.
- **Une clé publique** (prévue par le service pour être visible côté client) peut être dans le code client ; ce qui protège alors les données, c'est le contrôle d'accès côté serveur ou dans la base.
- **Contrôle d'accès** : toujours vérifié côté serveur ou par des règles au niveau de la base ; masquer un bouton relève seulement de l'affichage. Phrase à retenir : **« Si ce n'est pas interdit côté serveur, c'est autorisé. »**
- **Paiements en mode test** d'abord : cartes de test, transactions fictives uniquement ; le passage en mode réel est une décision de la personne, au moment de la mise en ligne.
- **Services payants** (email, IA, SMS) : vérifier les tarifs, fixer une limite de dépense si le service le permet, empêcher le déclenchement en boucle.
- **Visibilité sur les moteurs de recherche importante** : les pages publiques sont servies en HTML complet par le serveur (rendu serveur ou pages statiques) ; une page construite seulement dans le navigateur reste vide pour la plupart des robots (assistants IA, robots de partage). Critère de choix, à vérifier dans la documentation de chaque option.
- **1 à 2 services externes au plus** pour un MVP. Les autres attendent une version suivante.
- **Données personnelles** : en collecter le moins possible ; pour des données sensibles, la région d'hébergement exigée par la loi de protection des données qui s'applique au projet, vérifiée dans l'offre du service.
- **Confidentialité** : noter où sont hébergées les données personnelles ; ce sera repris dans la mention de confidentialité (`pulse-aidd modele confidentialite.md`). Préférer un outil de statistiques de visite sans cookies, respectueux de la vie privée.

## Anti-complaisance

- Juger chaque choix de la personne sur les faits, avec franchise : si la technologie demandée est surdimensionnée, coûteuse ou risquée pour ses données, le dire avec tact et les faits vérifiés, montrer le coût (pièces à comprendre, temps, verrouillage), demander si elle a une raison que l'on ignore, puis respecter sa décision.
- Signaler ce qu'on ne sait pas, et ce qui coûtera plus tard (migration, montée en charge).

## Choisir l'outil de test

Choix technique (règle commune « La personne décide ») : l'outil de test recommandé par la documentation officielle de la pile retenue, version fixée, vérifié à l'étape 4 avec le reste ; sinon le lanceur de tests intégré au langage s'il en a un (`unittest` pour Python ; `node --test` pour JavaScript avec Node.js, et pour TypeScript avec Node.js 22.19 ou plus quand le code s'en tient à la syntaxe effaçable, importe ses fichiers avec l'extension `.ts` et n'utilise pas d'alias de chemins, sinon l'outil de test recommandé pour la pile) ; à défaut, s'il y a du code à tester, l'outil de test le plus répandu pour ce langage, version fixée. Un outil de bout en bout seulement si `docs/prd.md` montre un parcours critique qui le justifie, sinon « aucun ».

## Ce que `/pulse:tech` écrit

Le modèle `tech/technical.md` donne les sections : la pile retenue, sans les besoins ni les options comparées. Le choix, sa raison et les options écartées tiennent en une ligne datée dans « Décisions techniques » de `aidd_docs/memory/technical.md`.
