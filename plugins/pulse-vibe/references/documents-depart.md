# Start from the user's documents

Used by `/pulse:nouveau` and `/pulse:brainstorm` when the user arrives with ready-made documents: requirements, notes, screenshots, mockups, a presentation.

## 1. Where to find them

- the files or folders cited in the command's argument;
- otherwise, the project's `docs/depart/` folder, if it exists.

Only the user creates this folder; Pulse reads it. Read each file (texts, PDFs, images, HTML pages). If a file is unreadable: say so in one line and continue with the others. If a file seems to contain a key or a password: report it, without copying the value.

## 2. Draw the answers from them

For each interview question, look for the answer in the documents. Then, at the start of each block or round, show what was understood, with its source:

« ✔ D'après vos documents (`cahier-des-charges.pdf`) : l'outil sert aux bénévoles de l'association pour réserver une salle. C'est bien ça ? »

The first time, restate everything the documents settle, block by block: who it is for, today's way of working, every screen, the desired look, the constraints. One line each. In any outline of the interview, mark those blocks « d'après vos documents ». Later blocks only confirm them.

- Confirmed: the question is settled.
- Corrected or completed: keep the user's answer.
- Absent from the documents: ask the question.

Information from the documents counts as **the user's answer** (« décidé par vous », `raisonnement.md` § 5) only once confirmed.

## 3. Supplied mockups

A supplied mockup or screenshot serves twice:

- **the screens**: deduce the list of screens and their content from the mockup, then have them confirmed;
- **the look**: note in « Décisions prises » of the brief the line « Maquettes fournies : `<chemins>` ». The `identite` step of `/pulse:ui` starts from these mockups: one of the proposed directions reproduces them faithfully.

The documents stay where the user put them; Pulse cites them by path, without copying them.
