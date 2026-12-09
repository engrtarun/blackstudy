-- Sign-in metadata for the account security screen. Raw IPs are never stored:
-- `ip_hash` is a salted SHA-256 of the request address. Location is the coarse
-- city/region/country Cloudflare attaches at the edge, not GPS.
ALTER TABLE `user_sessions` ADD `auth_method` text;--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `user_agent` text;--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `ip_hash` text;--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `country` text;--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `region` text;--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `city` text;--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `last_seen_at` text;--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `reauthed_at` text;--> statement-breakpoint
-- Existing sessions get a truthful "last active" floor; their auth method stays
-- unknown until the next sign-in.
UPDATE `user_sessions` SET `last_seen_at` = `created_at` WHERE `last_seen_at` IS NULL;
