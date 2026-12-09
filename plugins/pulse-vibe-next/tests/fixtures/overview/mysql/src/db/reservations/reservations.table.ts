import { mysqlTable, mysqlEnum, text, int, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
const valeurs = ["en_attente", "confirmee", "annulee"] as const;
export const salles = mysqlTable("salles", { id: varchar({ length: 36 }).primaryKey(), titre: text().notNull() });
export const creneaux = mysqlTable("creneaux", { id: varchar({ length: 36 }).primaryKey(), salleId: varchar("salle_id", { length: 36 }).notNull().references(() => salles.id, { onDelete: "cascade" }), places: int().notNull() });
export const clients = mysqlTable("clients", { id: varchar({ length: 36 }).primaryKey(), email: varchar({ length: 255 }).notNull().unique() });
export const reservations = mysqlTable("reservations", { id: varchar({ length: 36 }).primaryKey(), creneauId: varchar("creneau_id", { length: 36 }).notNull().references(() => creneaux.id), clientId: varchar("client_id", { length: 36 }).notNull().references(() => clients.id), statut: mysqlEnum("statut", valeurs).notNull().default("en_attente"), creeLe: timestamp("cree_le").defaultNow() }, (t) => [uniqueIndex("res_unique").on(t.creneauId, t.clientId)]);
export const profils = mysqlTable("profils", { id: varchar({ length: 36 }).primaryKey(), clientId: varchar("client_id", { length: 36 }).notNull().unique().references(() => clients.id), autreId: varchar("autre_id", { length: 36 }) });
