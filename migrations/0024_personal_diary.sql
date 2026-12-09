CREATE TABLE `diary_entries` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `title` text NOT NULL DEFAULT '',
  `body` text NOT NULL,
  `mood` text,
  `tags` text NOT NULL DEFAULT '[]',
  `entry_date` text NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `diary_entries_user_date_idx` ON `diary_entries` (`user_id`, `entry_date`);
--> statement-breakpoint
CREATE INDEX `diary_entries_user_updated_idx` ON `diary_entries` (`user_id`, `updated_at`);
--> statement-breakpoint
CREATE TABLE `diary_ai_sharing` (
  `user_id` text PRIMARY KEY NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `enabled` integer NOT NULL DEFAULT 0,
  `updated_at` text NOT NULL
);
