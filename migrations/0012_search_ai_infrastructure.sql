-- Search discovery + AI infrastructure V1.
--
-- Adds the fields the public API needs to be honest about provenance and
-- freshness, plus three small supporting tables. Nothing in this migration
-- invents content or marks an existing row as academically verified.

ALTER TABLE `subjects` ADD `syllabus_url` text;--> statement-breakpoint
ALTER TABLE `subjects` ADD `academic_year` text;--> statement-breakpoint
ALTER TABLE `subjects` ADD `indexable` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `subjects` ADD `updated_at` text DEFAULT '' NOT NULL;--> statement-breakpoint

-- Backfill the new timestamp from the only timestamp that exists. A subject
-- edit after this migration must set updated_at explicitly.
UPDATE `subjects` SET `updated_at` = `created_at` WHERE `updated_at` = '';--> statement-breakpoint

ALTER TABLE `resources` ADD `source_publisher` text;--> statement-breakpoint
ALTER TABLE `resources` ADD `source_author` text;--> statement-breakpoint
ALTER TABLE `resources` ADD `licence` text;--> statement-breakpoint
ALTER TABLE `resources` ADD `verification_status` text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE `resources` ADD `last_verified_at` text;--> statement-breakpoint
ALTER TABLE `resources` ADD `next_review_at` text;--> statement-breakpoint
ALTER TABLE `resources` ADD `link_status` text DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
ALTER TABLE `resources` ADD `link_checked_at` text;--> statement-breakpoint

CREATE INDEX `subjects_university_idx` ON `subjects` (`university`);--> statement-breakpoint
CREATE INDEX `subjects_updated_idx` ON `subjects` (`updated_at`);--> statement-breakpoint
CREATE INDEX `resources_university_idx` ON `resources` (`university`);--> statement-breakpoint
CREATE INDEX `resources_verification_idx` ON `resources` (`verification_status`);--> statement-breakpoint
CREATE INDEX `resources_review_idx` ON `resources` (`next_review_at`);--> statement-breakpoint

CREATE TABLE `syllabus_units` (
	`id` text PRIMARY KEY NOT NULL,
	`subject_id` text NOT NULL,
	`academic_year` text NOT NULL,
	`unit_number` integer NOT NULL,
	`title` text NOT NULL,
	`topics` text DEFAULT '[]' NOT NULL,
	`source_url` text,
	`last_verified_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `syllabus_units_unique` ON `syllabus_units` (`subject_id`,`academic_year`,`unit_number`);--> statement-breakpoint
CREATE INDEX `syllabus_units_subject_idx` ON `syllabus_units` (`subject_id`,`academic_year`);--> statement-breakpoint

CREATE TABLE `indexnow_queue` (
	`id` text PRIMARY KEY NOT NULL,
	`url` text NOT NULL,
	`event` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_error` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX `indexnow_queue_pending_unique` ON `indexnow_queue` (`url`) WHERE `status` = 'queued';--> statement-breakpoint
CREATE INDEX `indexnow_queue_status_idx` ON `indexnow_queue` (`status`,`created_at`);--> statement-breakpoint

CREATE TABLE `search_queries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`query` text NOT NULL,
	`result_count` integer NOT NULL,
	`scope` text DEFAULT 'catalog' NOT NULL,
	`created_at` text NOT NULL
);--> statement-breakpoint
CREATE INDEX `search_queries_created_idx` ON `search_queries` (`created_at`);--> statement-breakpoint
CREATE INDEX `search_queries_query_idx` ON `search_queries` (`query`);
