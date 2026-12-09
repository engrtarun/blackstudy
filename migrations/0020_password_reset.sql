-- Pending password resets. Rows exist for unknown emails too, so the response
-- cannot be used to enumerate registered Gmail addresses. The code is a
-- PBKDF2 hash; the plain code never reaches D1.
CREATE TABLE `password_reset_challenges` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`email` text NOT NULL,
	`next_path` text,
	`code_hash` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint

CREATE INDEX `password_reset_challenges_email_idx` ON `password_reset_challenges` (`email`);--> statement-breakpoint
CREATE INDEX `password_reset_challenges_expires_idx` ON `password_reset_challenges` (`expires_at`);
