-- Multi-author collaboration records (YouTube-style stacked avatars, max 5 creators per guide).
CREATE TABLE `article_collaborators` (
	`id` text PRIMARY KEY NOT NULL,
	`article_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text DEFAULT 'Co-author' NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `article_collab_pair_unique` ON `article_collaborators` (`article_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `article_collab_article_idx` ON `article_collaborators` (`article_id`,`position`);--> statement-breakpoint
CREATE INDEX `article_collab_user_idx` ON `article_collaborators` (`user_id`,`created_at`);
