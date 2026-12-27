# Pack Pulse Next.js – première mise en ligne sur un serveur

- Suivre la fiche de l'hébergement de `docs/technical.md` : `pulse-aidd pile reference hebergement-docker.md` ou `hebergement-serveur.md`, sections « Ce qu'il faut », « Préparer le serveur », « Variables », puis « Première mise en ligne ». Guider une étape à la fois : donner la commande exacte à copier, la personne la lance sur le serveur (session SSH), puis vérifier avant l'étape suivante.
- Avant : le code est envoyé sur `main` (GitHub) ; le serveur le récupère par `git clone`, puis `git pull` à chaque mise en ligne.
- **Variables** : la personne écrit elle-même le fichier `.env` du serveur ; aucune valeur ne passe par la conversation. `pulse-aidd secrets envoyer` n'écrit pas sur le serveur : il rappelle quoi copier et où. Tirer une valeur au hasard sur le serveur même (`openssl rand -hex 32`).
- **HTTPS** : si le fournisseur a son proxy devant le site, le régler dans l'interface du fournisseur ; sinon, Caddy. La fiche donne la marche à suivre pour les deux cas.
- **Base** : sur le serveur, une copie (`pg_dump`) avant chaque mise en ligne, dans `sauvegardes/` ; Neon : une branche de sauvegarde avant chaque migration (`NEON_API_KEY` et `NEON_PROJECT_ID` dans le `.env` du serveur), comme sur Vercel.
- Vérifier que le site répond : `pulse-aidd sonder https://<domaine> --texte "<nom du projet>"`, puis `pulse-aidd sonder https://<domaine>/api/sante` (200 quand la base répond).
