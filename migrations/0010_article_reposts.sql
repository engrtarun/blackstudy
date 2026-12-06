CREATE TABLE `article_reposts` (
	`id` text PRIMARY KEY NOT NULL,
	`article_id` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `article_reposts_pair_unique` ON `article_reposts` (`article_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `article_reposts_article_idx` ON `article_reposts` (`article_id`);--> statement-breakpoint
CREATE INDEX `article_reposts_user_idx` ON `article_reposts` (`user_id`,`created_at`);
