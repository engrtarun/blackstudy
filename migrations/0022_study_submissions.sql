-- Study material submissions from the Creator MCP (and future signed-in web
-- submissions). A row can carry a link, an uploaded question-paper/notes file,
-- and optionally a paired answer-key file or link. Approval promotes it into
-- `resources` and, when a solution exists, into `paper_solutions`.
ALTER TABLE `contributions` ADD `submitter_user_id` text;--> statement-breakpoint
ALTER TABLE `contributions` ADD `source` text NOT NULL DEFAULT 'web';--> statement-breakpoint
ALTER TABLE `contributions` ADD `file_media_id` text;--> statement-breakpoint
ALTER TABLE `contributions` ADD `solution_media_id` text;--> statement-breakpoint
ALTER TABLE `contributions` ADD `solution_url` text;--> statement-breakpoint
ALTER TABLE `contributions` ADD `exam_year` integer;--> statement-breakpoint
CREATE INDEX `contributions_submitter_idx` ON `contributions` (`submitter_user_id`,`created_at`);
