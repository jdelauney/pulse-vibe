# Prepare a tool-based security audit (`/pulse:security preparer`)

Produce two files for a deeper audit (developer, dynamic analysis tool, secret scanning tool). Application without a server: explain that a tool-based audit mainly concerns applications with a server, a database or accounts, and suggest only the secret scanning configuration.

First read « Pile retenue », « Commandes du projet » and « Données et contrôle d'accès » of `docs/technical.md`. How the technology declares its routes, server functions or actions: its official documentation.

## 1. Find the entry points

- Server code actually present (`git ls-files`, then reading): each route, server function or action. For each: the address, the expected method (GET, POST…), the expected body, and whether it requires a signed-in user (and how: token, session cookie).
- Variable segments in the addresses (identifier, name): note them, they are the targets of the burglar test.
- Actions without a fixed address (called by the framework): list them separately, with the file defining them.
- Sign-in: the addresses of the chosen authentication service (per its documentation).
- Webhooks: the addresses called by an external service, and the expected signature check.
- Main public pages, and the admin page if there is one.
- Local address: the one displayed by the « lancer en local » command of « Commandes du projet ».
- External services used: variables of `.env.example` and « Pile retenue ».

## 2. Write `endpoints.txt` (project root)

Format below, with all the entry points **actually found** in the project, and only those.

```
# ============================================================
# <Projet> – points d'entrée pour les tests de sécurité
# Généré le <date> · pile : <résumé de « Pile retenue »> · base http://localhost:<port>
# Données de test uniquement : jamais de vraie donnée ni de vraie clé.
# ============================================================

# --- Publics (sans connexion) ---
http://localhost:<port>/
http://localhost:<port>/<chemin du formulaire de contact> POST {"name":"Test","email":"test@example.com","message":"Bonjour"}

# --- Connexion ---
# <adresse de connexion du service retenu> POST {"email":"test@example.com","password":"…"}

# --- Protégés (<jeton ou cookie de session de test>) ---
# http://localhost:<port>/<chemin protégé>/<identifiant> GET

# --- Administration ---
# http://localhost:<port>/<chemin de la page admin>

# --- Webhooks ---
# http://localhost:<port>/<chemin du webhook> POST <signature du service requise>

# --- Actions sans adresse fixe ---
# <nomDeLAction> (<fichier où elle est définie>) – exige un utilisateur connecté
```

Rules: method given for POST/PUT/PATCH/DELETE; realistic and **fictitious** test values; protected lines commented out with `#`; empty sections removed.

## 3. Configure secret scanning of the history

The Pulse guardrail blocks new secrets; a secret scanning tool goes through **the whole Git history**. If gitleaks or an equivalent tool is available, write its configuration at the project root (for gitleaks: `.gitleaks.toml`), discarding false alerts and keeping real ones:

```toml
title = "<Projet> – configuration gitleaks"

[extend]
useDefault = true

[allowlist]
description = "Exclusions propres au projet"
paths = [
  # Dossiers de dépendances et de construction de la pile retenue (à adapter).
  '''<dossier des dépendances>''', '''<dossier de construction>''',
]
regexes = [
  '''YOUR_.*_HERE''', '''<your[-_].*>''', '''CHANGEME''', '''xxx+''',
  # Clés publiques des services retenus, par motif précis (à adapter).
]
```

- Exclude only generated folders (installed dependencies, build output) and dummy values.
- Only **public** keys (meant by the service to be visible client-side, per its documentation) may be excluded, **by precise pattern**, never by whole file.
- **Never exclude** a secret key, even a test one, a private key, a full-access database key, the `docs/` folder, `.env.example`, or the environment file (a key is easily pasted there by mistake).

Then run it, if the tool is installed (for gitleaks: `gitleaks detect --config .gitleaks.toml --redact`). Otherwise, run `pulse-aidd verifier` and say that it covers only the current files, not the history.

## 4. Report

```
🛡️ Préparation de l'audit – <projet> (pile : <résumé de « Pile retenue »>)
✅ endpoints.txt – <n> points d'entrée : publics <a> · connexion <b> · protégés <c> · admin <d> · webhooks <e> · actions <f>
✅ <fichier de configuration de recherche de secrets> – adapté à : <services>
⚠️ Alertes : <ex. point d'entrée d'envoi de fichier sans validation apparente, fichier d'environnement absent de .gitignore…>
Prochaines étapes : relire endpoints.txt ; lancer l'outil de recherche de secrets si disponible ; dérouler le test du cambrioleur avec /pulse:security.
```

`endpoints.txt` and the secret scanning configuration are free of secrets: they can be committed to Git.
