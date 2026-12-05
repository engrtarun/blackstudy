CREATE TABLE `exam_papers` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`code` text NOT NULL,
	`subject` text NOT NULL,
	`subject_slug` text,
	`date` text NOT NULL,
	`start` text NOT NULL,
	`end` text NOT NULL,
	`marks` integer NOT NULL,
	`duration_minutes` integer NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `exam_sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `exam_papers_session_idx` ON `exam_papers` (`session_id`);--> statement-breakpoint
CREATE INDEX `exam_papers_date_idx` ON `exam_papers` (`date`);--> statement-breakpoint
CREATE TABLE `exam_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`programme` text DEFAULT 'BCA' NOT NULL,
	`semester` integer NOT NULL,
	`label` text NOT NULL,
	`time_zone` text DEFAULT 'Asia/Kolkata' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `exam_sessions_semester_idx` ON `exam_sessions` (`semester`);--> statement-breakpoint
CREATE TABLE `site_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` text NOT NULL
);
