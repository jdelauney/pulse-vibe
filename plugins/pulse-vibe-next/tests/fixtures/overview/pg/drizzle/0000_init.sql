CREATE TYPE "public"."statut_reservation" AS ENUM('en_attente', 'confirmee', 'annulee');--> statement-breakpoint
CREATE TABLE "salles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titre" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	CONSTRAINT "clients_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "creneaux" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salle_id" uuid NOT NULL,
	"places" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profils" (
	"id" uuid PRIMARY KEY NOT NULL,
	"client_id" uuid NOT NULL,
	"autre_id" uuid,
	CONSTRAINT "profils_client_id_unique" UNIQUE("client_id")
);
--> statement-breakpoint
CREATE TABLE "reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"creneau_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"statut" "statut_reservation" DEFAULT 'en_attente' NOT NULL,
	"cree_le" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "creneaux" ADD CONSTRAINT "creneaux_salle_id_salles_id_fk" FOREIGN KEY ("salle_id") REFERENCES "public"."salles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profils" ADD CONSTRAINT "profils_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_creneau_id_creneaux_id_fk" FOREIGN KEY ("creneau_id") REFERENCES "public"."creneaux"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "res_unique" ON "reservations" USING btree ("creneau_id","client_id");