# Pack Pulse Next.js – base MariaDB, première mise en ligne

La base se prépare d'après `pulse-aidd pile reference base-mariadb.md`, section de l'hébergement de `docs/technical.md` ; sur Vercel, à la place des étapes Neon ci-dessus (ni intégration, ni clé, ni sauvegarde par branche) :

- **Vercel** : la personne crée la base chez le service choisi (Europe, connexions chiffrées), puis met son adresse dans `.env.envoi` (`DATABASE_URL=mysql://…`, `?ssl={"rejectUnauthorized":true}` si le service chiffre) : `pulse-aidd secrets envoyer DATABASE_URL --env production --depuis .env.envoi --vider`. Vérifier : `pulse-aidd secrets inventaire` montre `DATABASE_URL` en Production ; après la mise en ligne, le journal de construction affiche « Migrations appliquées ». La sauvegarde automatique du service est active (la personne le vérifie dans son interface).
- **Serveur** (docker ou serveur) : les lignes de base du `.env` du serveur et la préparation de la base viennent de la même fiche ; la copie d'avant chaque mise en ligne se fait par `mariadb-dump`.
- Le site doit répondre : `pulse-aidd sonder <adresse>/api/sante` (200 quand la base répond).
