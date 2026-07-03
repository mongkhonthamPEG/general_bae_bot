CREATE TABLE `guild_settings` (
	`guild_id` text PRIMARY KEY NOT NULL,
	`default_volume` integer DEFAULT 100 NOT NULL,
	`created_at` integer NOT NULL
);
