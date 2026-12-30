# Existing code: what is used, what no longer is

Naming the old versions kept beside the code in use avoids copying the wrong one. Do this survey read-only; deletions are decided later, with the user.

## 1. Classify the zones

A zone = a folder, or a file with its own role. Look first at duplicates (two folders, screens or functions for the same use), names like `old`, `v2`, `backup` or `copie`, and what the application opens at startup. Ten zones at most, the most useful for what follows.

| State | Meaning | Expected proof |
|---|---|---|
| « en service » | the application uses it | the file that calls it, or the address that opens it |
| « ancien » | still present, replaced by another zone | the zone that replaces it, and what still uses it |
| « jamais branché » | written or announced, with nothing using it | the search done (file name, its exports, its address), without result |

- Search beyond imports: addresses written as text, settings, `package.json` or its equivalent, scheduled tasks, folders the framework reads automatically.
- With a declared stack pack, `pulse-aidd impact <fichier>` gives what uses a file.
- Incomplete proof: write « à confirmer » and ask.

## 2. Get confirmation

Add the « ancien », « jamais branché » and « à confirmer » zones to the presentation of the observed stack, in simple words: « Le dossier `src/old` semble remplacé par `src/factures` : est-ce exact ? ». Also ask what uses the application from outside (another site, a spreadsheet, an automatic task): the code does not show it.

## 3. Write in `docs/technical.md`

Right after « Organisation des fichiers »:

```markdown
## Code existant

> Relevé le AAAA-MM-JJ. Le nouveau code prend modèle sur les zones « en service ».

| Zone | État | Preuve |
|---|---|---|
| `src/factures/` | en service | ouvert par `app/factures/page.tsx` |
| `src/old/` | ancien, remplacé par `src/factures/` | aucun fichier ne l'utilise |

Utilisé de l'extérieur : <service et adresse appelée, ou « rien, d'après la personne »>
```

All the code is in service: write only « Tout le code relevé est en service. » under the title.
