-- Academic Intelligence, Syllabus Versioning, Solved Questions, Paper-Solution Mapping,
-- Multi-state Indexability Control, and Crawler Telemetry (#4, #7, #8, #9, #13, #14, #33).

ALTER TABLE `subjects` ADD `indexing_status` text DEFAULT 'indexable' NOT NULL;--> statement-breakpoint
UPDATE `subjects` SET `indexing_status` = CASE WHEN `indexable` = 0 THEN 'noindex' ELSE 'indexable' END;--> statement-breakpoint

ALTER TABLE `resources` ADD `syllabus_unit_id` text;--> statement-breakpoint
ALTER TABLE `resources` ADD `source_institution` text;--> statement-breakpoint
ALTER TABLE `resources` ADD `copyright_status` text DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
CREATE INDEX `resources_syllabus_unit_idx` ON `resources` (`syllabus_unit_id`);--> statement-breakpoint

ALTER TABLE `syllabus_units` ADD `effective_from` text;--> statement-breakpoint
ALTER TABLE `syllabus_units` ADD `effective_until` text;--> statement-breakpoint
ALTER TABLE `syllabus_units` ADD `changes_from_previous` text;--> statement-breakpoint
ALTER TABLE `syllabus_units` ADD `is_active` integer DEFAULT 1 NOT NULL;--> statement-breakpoint

CREATE TABLE `solved_questions` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`subject_id` text NOT NULL,
	`syllabus_unit_id` text,
	`academic_year` text,
	`exam_year` integer,
	`marks` integer DEFAULT 5 NOT NULL,
	`difficulty` text DEFAULT 'medium' NOT NULL,
	`question` text NOT NULL,
	`answer_markdown` text NOT NULL,
	`source_label` text,
	`source_url` text,
	`verified_status` text DEFAULT 'community_reviewed' NOT NULL,
	`status` text DEFAULT 'published' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`syllabus_unit_id`) REFERENCES `syllabus_units`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
CREATE UNIQUE INDEX `solved_questions_slug_unique` ON `solved_questions` (`slug`);--> statement-breakpoint
CREATE INDEX `solved_questions_subject_idx` ON `solved_questions` (`subject_id`,`exam_year`);--> statement-breakpoint
CREATE INDEX `solved_questions_unit_idx` ON `solved_questions` (`syllabus_unit_id`);--> statement-breakpoint
CREATE INDEX `solved_questions_marks_idx` ON `solved_questions` (`marks`);--> statement-breakpoint
CREATE INDEX `solved_questions_status_idx` ON `solved_questions` (`status`);--> statement-breakpoint

CREATE TABLE `paper_solutions` (
	`id` text PRIMARY KEY NOT NULL,
	`resource_id` text NOT NULL,
	`subject_id` text NOT NULL,
	`title` text NOT NULL,
	`solution_type` text DEFAULT 'worked_pdf' NOT NULL,
	`solution_url` text NOT NULL,
	`youtube_id` text,
	`summary` text,
	`exam_year` integer,
	`verified_status` text DEFAULT 'verified' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`resource_id`) REFERENCES `resources`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `paper_solutions_resource_idx` ON `paper_solutions` (`resource_id`);--> statement-breakpoint
CREATE INDEX `paper_solutions_subject_idx` ON `paper_solutions` (`subject_id`,`exam_year`);--> statement-breakpoint

CREATE TABLE `crawler_daily_stats` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`day` text NOT NULL,
	`crawler_name` text NOT NULL,
	`purpose` text NOT NULL,
	`route` text NOT NULL,
	`status_code` integer DEFAULT 200 NOT NULL,
	`verified_by_ip` integer DEFAULT 0 NOT NULL,
	`hits` integer DEFAULT 1 NOT NULL,
	`last_checked_at` text NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX `crawler_daily_unique` ON `crawler_daily_stats` (`day`,`crawler_name`,`route`,`status_code`);--> statement-breakpoint
CREATE INDEX `crawler_daily_day_idx` ON `crawler_daily_stats` (`day`);
