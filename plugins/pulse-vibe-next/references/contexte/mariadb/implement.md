# Pack Pulse Next.js – base MariaDB, pour écrire et relire le code

Ligne `**Base** : mariadb` de `docs/technical.md` : `pulse-aidd pile recette` montre les blocs de cette base, et `pulse-aidd pile entite` écrit leur dialecte. Pour un code de `src/db/` écrit à la main :

- Tables : `mysqlTable` de `drizzle-orm/mysql-core`. Identifiant `varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID())` ; propriétaire `varchar("utilisateur_id", { length: 36 })` ; date `datetime({ mode: "date", fsp: 3 })` (en UTC : le client de la base règle chaque connexion en UTC) ; choix `mysqlEnum(VALEURS)` ; montant `int` en centimes. Un texte qui porte une clé, un index ou `unique()` : `varchar({ length: <n> })`.
- Une écriture ne rend pas ses lignes : après `insert`, relire la ligne par l'identifiant tiré avant ; après `update` ou `delete`, `const [resultat] = await …` puis `resultat.affectedRows` (lignes trouvées par la condition).
- `onDuplicateKeyUpdate` à la place de `onConflictDoUpdate` ; `.ignore()` à la place de `onConflictDoNothing` (puis `affectedRows === 0` : déjà présent). Une valeur lue juste après une écriture doit rester juste malgré deux requêtes simultanées : placer l'écriture et la lecture dans la même `db.transaction`.
- Recherche : `like` (MariaDB ignore déjà les majuscules et les accents). Tri croissant sur une colonne facultative : les cases vides viennent en premier ; trier d'abord par ``sql`${colonne} is null` `` les envoie à la fin.
- Migration : MariaDB applique un changement de structure aussitôt, sans retour possible si la suite échoue. Faire un seul changement par migration ; en cas d'échec, lire le journal et corriger par une nouvelle migration.
- Tests d'intégration : la MariaDB Docker du poste (`npm run db:up` avant `npm test`) ; `creerBaseDeTest()` rend une base vide, migrations appliquées, une par processus de test.
