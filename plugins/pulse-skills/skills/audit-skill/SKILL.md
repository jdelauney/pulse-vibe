---
description: Auditer une skill, un dossier de skills ou un plugin selon les règles d'optimisation ; les constats s'écrivent dans un rapport, les skills auditées restent telles quelles
argument-hint: "[chemin d'une skill, d'un dossier de skills ou d'un plugin] (par défaut : les skills et agents du projet, .claude/)"
disable-model-invocation: true
allowed-tools: Bash(pulse-skills contexte audit-skill) Bash(pulse-aidd skill mesurer *) Bash(pulse-aidd skill verifier *) Bash(pulse-aidd skill empreinte *) Bash(pulse-skills modele audit-skill/*) Bash(pulse-skills reference *) Bash(pulse-skills agent skill-auditor) Bash(pulse-skills declenchement preparer *) Bash(pulse-aidd reference fichiers-projet.md) Bash(pulse-aidd reference cycle.md) Bash(pulse-aidd reference gestes.md) Bash(pulse-aidd reference secrets/fuite.md) Read Glob Grep Write(docs/audits-skills/**)
---

# /pulse-skills:audit-skill – Auditer des skills

## Objectif

Dire si une ou plusieurs skills Claude Code respectent les règles K1 à K14, et ce que chaque correction ferait gagner. Une skill est une compétence que Claude Code charge : un dossier avec son fichier `SKILL.md`. Le résultat est un rapport dans `docs/audits-skills/` ; les skills restent telles quelles.

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-skills contexte audit-skill` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

- Appliquer les règles des skills (« Règles des skills », dans le même contexte) : chaque constat cite sa règle `K<n>`.
- Écrire seulement dans `docs/audits-skills/`.
- Expliquer chaque terme technique la première fois, en mots simples : la description (la phrase qui dit à Claude quand utiliser la skill), le contexte (le texte que Claude garde en tête pendant le travail), les jetons (l'unité que compte Claude, environ 2,4 caractères en français, 2,8 en anglais).

## Contexte

Cible : `$ARGUMENTS` (vide = les skills et agents du projet, `.claude/`).

Fichiers de cette commande : [assets/rapport.md](assets/rapport.md).

La cible peut être une skill (son dossier ou son `SKILL.md`), un agent (`agents/<nom>.md`), un dossier de skills, le dossier `.claude/` d'un projet ou un plugin entier.

## Rôle

- La conversation principale orchestre et garde tout le reste du déroulé.
- L'agent **`pulse-skills:skill-auditor`** juge les skills en lecture seule (doublons, utilité, chargement, validations, destinataire).

## Processus

### 1. Choisir la cible

- Avec un argument : cette cible.
- Sans argument : les skills et agents du projet, `.claude/`. Proposer d'ajouter les skills personnelles de la personne, rangées dans `~/.claude/skills/` (AskUserQuestion : « Seulement celles du projet (Recommandé) » / « Aussi mes skills personnelles »). Chaque cible aura son rapport.

### 2. Le constat par script

Pour chaque cible, lancer ces commandes et lire chaque sortie en entier. Ces sorties sont la preuve du constat : les transmettre aux assistants (étape 4).

1. `pulse-aidd skill mesurer <chemin>`, puis lire sa première ligne :
   - `introuvable:` avec un argument : le chemin donné n'existe pas. Le dire et demander le bon chemin.
   - Sans argument, `introuvable: .claude` : le projet n'a pas encore de skill. Le dire simplement, proposer d'auditer les skills personnelles ou un autre chemin, ou d'en créer une (tapez `/pulse-skills:skill-creator`), et s'arrêter sans rapport.
   - `hors-format:` : ce fichier n'est pas une skill Claude Code. Le dire et s'arrêter.
   - `skills: 0` : cette cible ne contient aucune skill. Le dire en une phrase ; s'il ne reste aucune cible, proposer les skills personnelles, un autre chemin, ou d'en créer une (tapez `/pulse-skills:skill-creator`), et s'arrêter sans rapport.
   - `mode: resume` : un gros dossier, une ligne par skill. Chaque assistant lit le détail de son lot avec `pulse-aidd skill mesurer <chemin d'une skill>`.
2. `pulse-aidd skill verifier <chemin>`. Avec `mode: resume` (gros dossier) : le compte par règle, puis les premiers constats, bloquants d'abord ; chaque assistant demande le détail des skills de son lot. Avec `installe: oui` en tête : la skill vient d'un plugin installé. Continuer l'audit, et dire que les corrections se font dans le dossier source du plugin, car une mise à jour remplace le dossier installé.
3. `pulse-aidd skill empreinte <chemin>` : l'empreinte, la taille et la date de chaque fichier, pour savoir plus tard si les fichiers ont changé depuis l'audit. Avec `mode: resume` (gros dossier), la sortie donne seulement les skills qui y tiennent, chacune en entier ; pour chaque skill absente de la sortie, lancer `pulse-aidd skill empreinte <chemin de cette skill>`.

### 3. L'usage observé, avec votre accord

Proposer à la personne de compter les lancements de chaque skill dans l'historique des conversations Claude Code de cet ordinateur (`~/.claude/projects/`, 90 derniers jours). Dire en une phrase que rien n'est envoyé ailleurs et que Claude Code demandera l'autorisation de lire ce dossier (AskUserQuestion : « Oui, lire l'historique (Recommandé) » / « Non, auditer sans l'usage »).

- Oui (accord donné) : lancer `pulse-aidd skill usage` (ou `pulse-aidd skill usage --depuis <AAAA-MM-JJ>` pour une autre période). Garder les lignes `usage:` des skills auditées (nom seul ou `<plugin>:<nom>`), la ligne `periode:` et la ligne `note:`, qui dit que l'historique des assistants n'est pas lu. Une skill absente des lignes est « non observée sur la période » : elle reste en place. Une skill d'incident, de sécurité, de reprise ou de migration garde sa place, même jamais lancée. Avec `historique: absent` : l'usage est « non lu (historique absent) ».
- Non : l'usage est « non lu ».

### 4. Le jugement, par lots

Répartir les skills en lots de 5 skills au plus, chaque agent audité avec la skill qui l'appelle ; lancer les lots en parallèle, dans le même message. Pour chaque lot, utiliser l'outil Agent avec **`pulse-skills:skill-auditor`** en mode `audit`. Le message donne :

- le mode `audit` et les chemins des skills du lot (l'assistant lit lui-même les fichiers) ;
- les lignes de `mesurer` et de `verifier` qui concernent le lot, avec `descriptions-total:` et les `recoupement:` (en `mode: resume`, les lignes du résumé) ;
- les lignes `usage:`, `periode:` et `note:`, ou « non lu » ;
- si la cible est dans un plugin Pulse (`pulse`, `pulse-next`, `pulse-skills`).

Si l'assistant est indisponible, juger en suivant strictement la méthode et le format de `pulse-skills agent skill-auditor`, en lecture seule.

### 5. Le rapport

Partir du modèle `pulse-skills modele audit-skill/rapport.md` et écrire `docs/audits-skills/<nom>-<AAAA-MM-JJ>.md` :

- un rapport par cible : `skills-projet` pour `.claude/`, `skills-personnelles` pour `~/.claude/skills/`, le nom du plugin pour un plugin, le nom de la skill pour une skill seule ;
- si un rapport du même nom et du même jour existe : le remplacer ;
- les constats du script et ceux des assistants, rangés par gravité, les bloquants d'abord, chacun avec sa correction et son gain estimé.

Rien n'est modifié en dehors de `docs/audits-skills/`.

Pour une skill seule que Claude peut lancer (`invocable: oui` de `pulse-skills declenchement preparer <dossier>`), proposer d'essayer sa description (AskUserQuestion : « Essayer le déclenchement (Recommandé) » / « Pas maintenant »). Si oui :

1. Écrire, d'après la description et les exemples, 6 phrases que la personne dirait pour ce travail et 4 phrases voisines qui relèvent d'un autre travail.
2. Les montrer, les corriger avec la personne, puis les enregistrer dans `docs/audits-skills/<nom>-phrases.json`.
3. Dire que chaque phrase est un vrai appel au modèle, puis lancer `pulse-skills declenchement lancer <dossier> --phrases <fichier>` (Claude Code demande l'accord).
4. Ajouter le bilan de l'essai au rapport, sous K2.

### 6. Présenter

- Le bilan : nombre de skills auditées, de bloquants, de points à corriger et de conseils.
- Les 3 constats qui comptent le plus, chacun en une phrase de tous les jours, avec ce que la correction apporte.
- Le gain estimé si tout est corrigé, et le lien vers chaque rapport.

Terminer avec le bloc de fin de commande. Prochaine étape : pour appliquer les corrections d'une skill avec un plan à valider, tapez `/pulse-skills:optimize-skill <chemin>`.

## Exemples

- `/pulse-skills:audit-skill` : les skills de votre projet passent au crible ; vous choisissez si l'on compte leurs lancements ; un rapport vous dit quoi corriger et ce que vous y gagnez.
- `/pulse-skills:audit-skill .claude/skills/rediger-devis` : l'audit d'une seule skill.
- `/pulse-skills:audit-skill plugins/mon-plugin` : toutes les skills et tous les agents d'un plugin, avec les doublons entre skills.

## Références de la commande

!`pulse-skills contexte audit-skill`

Ce contexte contient « Règles des skills » (K1 à K14). Si ce contexte est absent, lancer `pulse-skills contexte audit-skill` et lire sa sortie en entier, fichier enregistré compris.
