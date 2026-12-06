-- Pending signups held until the emailed 6-digit code is verified.
-- The password and code are PBKDF2 hashes; the plain values never reach D1.
CREATE TABLE `signup_challenges` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`name` text NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`next_path` text,
	`code_hash` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL
);--> statement-breakpoint

CREATE INDEX `signup_challenges_email_idx` ON `signup_challenges` (`email`);--> statement-breakpoint
CREATE INDEX `signup_challenges_expires_idx` ON `signup_challenges` (`expires_at`);
