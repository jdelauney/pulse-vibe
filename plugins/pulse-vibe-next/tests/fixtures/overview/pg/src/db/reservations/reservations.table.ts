import { pgTable, pgEnum, uuid, text, integer, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
export const statut = pgEnum("statut_reservation", ["en_attente", "confirmee", "annulee"]);
export const salles = pgTable("salles", { id: uuid().primaryKey().defaultRandom(), titre: text().notNull() });
export const creneaux = pgTable("creneaux", { id: uuid().primaryKey().defaultRandom(), salleId: uuid("salle_id").notNull().references(() => salles.id, { onDelete: "cascade" }), places: integer().notNull() });
export const clients = pgTable("clients", { id: uuid().primaryKey().defaultRandom(), email: text().notNull().unique() });
export const reservations = pgTable("reservations", { id: uuid().primaryKey().defaultRandom(), creneauId: uuid("creneau_id").notNull().references(() => creneaux.id), clientId: uuid("client_id").notNull().references(() => clients.id), statut: statut().notNull().default("en_attente"), creeLe: timestamp("cree_le").defaultNow() }, (t) => [uniqueIndex("res_unique").on(t.creneauId, t.clientId)]);
export const profils = pgTable("profils", { id: uuid().primaryKey(), clientId: uuid("client_id").notNull().unique().references(() => clients.id), autreId: uuid("autre_id") });
