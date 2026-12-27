### Option B pour MariaDB – la table, le centile et sa lecture

Base MariaDB seulement, en complément de l'option B. La table prend un identifiant tiré par l'application et une date en UTC à la milliseconde. `p75ParPage` calcule le 75e centile avec `percentile_cont`, que MariaDB fournit en fonction de fenêtre (`over (partition by …)`) : elle rend une ligne par mesure, et `select distinct` les regroupe.

<!-- fichier: src/db/vitesse/mesure-vitesse.table.ts base: mariadb -->
```ts
// src/db/vitesse/mesure-vitesse.table.ts
import {
  datetime,
  double,
  index,
  mysqlTable,
  text,
  varchar,
} from "drizzle-orm/mysql-core";

// Mesures de vitesse envoyées par les navigateurs des visiteurs : anonymes (ni IP, ni compte, ni adresse complète).
export const mesuresVitesse = mysqlTable(
  "mesures_vitesse",
  {
    id: varchar({ length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    page: text().notNull(),
    mesure: text().notNull(),
    valeur: double().notNull(),
    note: text().notNull(),
    navigation: text(),
    creeLe: datetime("cree_le", { mode: "date", fsp: 3 })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("mesures_vitesse_cree_le_idx").on(table.creeLe)],
);
```

<!-- commande: npm run db:generate base: mariadb -->

Générer la migration (`npm run db:generate`), relire le fichier SQL créé dans `drizzle/`, puis l'appliquer (`npm run db:migrate`).

<!-- remplacer: src/db/vitesse/mesure-vitesse.repository.ts base: mariadb -->
```ts
  /** 75e centile par page et par mesure depuis une date (même calcul que Google). */
  async p75ParPage(depuis: Date): Promise<LigneP75[]> {
    const groupe = sql`partition by ${mesuresVitesse.page}, ${mesuresVitesse.mesure}`;
    return this.db
      .selectDistinct({
        page: mesuresVitesse.page,
        mesure: mesuresVitesse.mesure,
        p75: sql<number>`percentile_cont(0.75) within group (order by ${mesuresVitesse.valeur}) over (${groupe})`.mapWith(
          Number,
        ),
        nombre: sql<number>`count(*) over (${groupe})`.mapWith(Number),
      })
      .from(mesuresVitesse)
      .where(sql`${mesuresVitesse.creeLe} >= ${depuis}`)
      .orderBy(mesuresVitesse.page, mesuresVitesse.mesure);
  }
```

Lire les chiffres (étape 6 de l'option B) : dans la console de la base (`mariadb`, ou l'outil SQL du service de la base), la personne colle cette requête :

```sql
select distinct page, mesure,
       round(percentile_cont(0.75) within group (order by valeur)
             over (partition by page, mesure), 2) as p75,
       count(*) over (partition by page, mesure) as nombre
from mesures_vitesse
where cree_le >= utc_timestamp() - interval 28 day
order by page, mesure;
```
