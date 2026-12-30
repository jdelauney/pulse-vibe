# Grey areas of a spec

For each question below, look for the answer in the US, PRD, brief, glossary and existing specs. An answer not found becomes a `TBD: <question précise>`, **only if it changes what gets built** (a screen, a rule, a piece of data, a message); otherwise leave it out.

1. **« Qui fait l'action ? »** A signed-in person, a visitor, a person with a given role, the system itself.
2. **« Et si ça se passe mal ? »** The action fails, takes time, or happens twice (double click, page reloaded, two people at once).
3. **« Quelles données, et à qui sont-elles ? »** What is kept, who can view, edit or delete it.
4. **« Quel mot peut se lire de deux façons ? »** A business word missing from the glossary, or used with two meanings.
5. **« Quelle limite ? »** A number, size, duration, maximum or minimum quantity.
6. **« Quel service extérieur ? »** Payment, email, map, sign-in: what happens when it does not respond.
7. **« Comment savoir que c'est réussi ? »** What the user sees, and what changed in the data.
