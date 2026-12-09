-- Creator MCP: OAuth 2.1 PKCE clients, single-use authorization codes, hashed
-- bearer credentials (OAuth access/refresh + user personal tokens) and a small
-- append-only audit trail. Token values are never stored: only sha256(token),
-- matching the user_sessions discipline.
CREATE TABLE `creator_oauth_clients` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`secret_hash` text,
	`redirect_uris` text NOT NULL,
	`created_at` text NOT NULL,
	`last_used_at` text
);--> statement-breakpoint
CREATE INDEX `creator_oauth_clients_created_idx` ON `creator_oauth_clients` (`created_at`);--> statement-breakpoint
CREATE TABLE `creator_oauth_codes` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`user_id` text NOT NULL,
	`redirect_uri` text NOT NULL,
	`scope` text NOT NULL,
	`code_challenge` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `creator_oauth_clients`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `creator_oauth_codes_user_idx` ON `creator_oauth_codes` (`user_id`);--> statement-breakpoint
CREATE INDEX `creator_oauth_codes_expires_idx` ON `creator_oauth_codes` (`expires_at`);--> statement-breakpoint
CREATE TABLE `creator_access_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`kind` text NOT NULL,
	`client_id` text,
	`user_id` text NOT NULL,
	`scope` text NOT NULL,
	`expires_at` text,
	`revoked_at` text,
	`last_used_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `creator_oauth_clients`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `creator_access_tokens_token_hash_unique` ON `creator_access_tokens` (`token_hash`);--> statement-breakpoint
CREATE INDEX `creator_access_tokens_user_idx` ON `creator_access_tokens` (`user_id`);--> statement-breakpoint
CREATE INDEX `creator_access_tokens_expires_idx` ON `creator_access_tokens` (`expires_at`);--> statement-breakpoint
CREATE TABLE `creator_mcp_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_id` text,
	`event` text NOT NULL,
	`detail` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `creator_mcp_audit_user_idx` ON `creator_mcp_audit` (`user_id`,`created_at`);
