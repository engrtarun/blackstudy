PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_articles` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`author_id` text NOT NULL,
	`subject_id` text,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`cover_image_url` text,
	`content` text NOT NULL,
	`content_json` text,
	`tags` text DEFAULT '[]' NOT NULL,
	`seo_title` text,
	`meta_description` text,
	`canonical_url` text,
	`rejection_reason` text,
	`view_count` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`published_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_articles`("id", "slug", "author_id", "subject_id", "title", "summary", "cover_image_url", "content", "content_json", "tags", "seo_title", "meta_description", "canonical_url", "rejection_reason", "view_count", "status", "published_at", "created_at", "updated_at") SELECT "id", "slug", "author_id", "subject_id", "title", "summary", "cover_image_url", "content", "content_json", "tags", "seo_title", "meta_description", "canonical_url", "rejection_reason", "view_count", "status", "published_at", "created_at", "updated_at" FROM `articles`;--> statement-breakpoint
DROP TABLE `articles`;--> statement-breakpoint
ALTER TABLE `__new_articles` RENAME TO `articles`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `articles_slug_unique` ON `articles` (`slug`);--> statement-breakpoint
CREATE INDEX `articles_author_idx` ON `articles` (`author_id`);--> statement-breakpoint
CREATE INDEX `articles_subject_idx` ON `articles` (`subject_id`);--> statement-breakpoint
CREATE INDEX `articles_status_idx` ON `articles` (`status`);--> statement-breakpoint
CREATE INDEX `articles_published_idx` ON `articles` (`published_at`);--> statement-breakpoint
CREATE INDEX `articles_created_idx` ON `articles` (`created_at`);--> statement-breakpoint
ALTER TABLE `media_uploads` ADD `purpose` text DEFAULT 'article' NOT NULL;--> statement-breakpoint
ALTER TABLE `media_uploads` ADD `provider` text DEFAULT 'd1' NOT NULL;--> statement-breakpoint
ALTER TABLE `media_uploads` ADD `url` text;--> statement-breakpoint
ALTER TABLE `users` ADD `website` text;--> statement-breakpoint
ALTER TABLE `users` ADD `location` text;--> statement-breakpoint
ALTER TABLE `users` ADD `social_links` text DEFAULT '{}' NOT NULL;