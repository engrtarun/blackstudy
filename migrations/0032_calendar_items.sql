CREATE TABLE `calendar_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`notes` text NOT NULL DEFAULT '',
	`kind` text NOT NULL DEFAULT 'event',
	`item_date` text NOT NULL,
	`start_time` text,
	`end_time` text,
	`repeat` text NOT NULL DEFAULT 'none',
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `calendar_items_user_date_idx` ON `calendar_items` (`user_id`,`item_date`);--> statement-breakpoint
CREATE INDEX `calendar_items_user_repeat_idx` ON `calendar_items` (`user_id`,`repeat`);--> statement-breakpoint
CREATE TABLE `calendar_item_checks` (
	`item_id` text NOT NULL,
	`user_id` text NOT NULL,
	`check_date` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`item_id`, `check_date`),
	FOREIGN KEY (`item_id`) REFERENCES `calendar_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `calendar_item_checks_user_date_idx` ON `calendar_item_checks` (`user_id`,`check_date`);
