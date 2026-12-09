CREATE TABLE `salles` (
	`id` varchar(36) NOT NULL,
	`titre` text NOT NULL,
	CONSTRAINT `salles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `clients` (
	`id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	CONSTRAINT `clients_id` PRIMARY KEY(`id`),
	CONSTRAINT `clients_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `creneaux` (
	`id` varchar(36) NOT NULL,
	`salle_id` varchar(36) NOT NULL,
	`places` int NOT NULL,
	CONSTRAINT `creneaux_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `profils` (
	`id` varchar(36) NOT NULL,
	`client_id` varchar(36) NOT NULL,
	`autre_id` varchar(36),
	CONSTRAINT `profils_id` PRIMARY KEY(`id`),
	CONSTRAINT `profils_client_id_unique` UNIQUE(`client_id`)
);
--> statement-breakpoint
CREATE TABLE `reservations` (
	`id` varchar(36) NOT NULL,
	`creneau_id` varchar(36) NOT NULL,
	`client_id` varchar(36) NOT NULL,
	`statut` enum('en_attente','confirmee','annulee') NOT NULL DEFAULT 'en_attente',
	`cree_le` timestamp DEFAULT (now()),
	CONSTRAINT `reservations_id` PRIMARY KEY(`id`),
	CONSTRAINT `res_unique` UNIQUE(`creneau_id`,`client_id`)
);
--> statement-breakpoint
ALTER TABLE `creneaux` ADD CONSTRAINT `creneaux_salle_id_salles_id_fk` FOREIGN KEY (`salle_id`) REFERENCES `salles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `profils` ADD CONSTRAINT `profils_client_id_clients_id_fk` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reservations` ADD CONSTRAINT `reservations_creneau_id_creneaux_id_fk` FOREIGN KEY (`creneau_id`) REFERENCES `creneaux`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reservations` ADD CONSTRAINT `reservations_client_id_clients_id_fk` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE no action ON UPDATE no action;