CREATE TABLE `invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`note` varchar(120),
	`created_by` varchar(26) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`expires_at` datetime NOT NULL,
	`used_at` datetime,
	`used_by` varchar(26),
	CONSTRAINT `invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `invites_token_hash_unique` UNIQUE(`token_hash`)
);
