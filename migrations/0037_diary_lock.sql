-- Private diary lock, page numbers and stable page status.
--
-- Page numbers are assigned once and never recomputed from list position.
-- Existing pages are numbered oldest-first so a reader keeps the order they
-- already know. `status` is sealed by default; drafts start without a number
-- and torn pages keep theirs.
ALTER TABLE `diary_entries` ADD `page_number` integer;
--> statement-breakpoint
ALTER TABLE `diary_entries` ADD `status` text DEFAULT 'sealed' NOT NULL;
--> statement-breakpoint
ALTER TABLE `diary_entries` ADD `torn_at` text;
--> statement-breakpoint
UPDATE `diary_entries`
SET `page_number` = (
  SELECT `numbered`.`rn`
  FROM (
    SELECT
      `id`,
      ROW_NUMBER() OVER (
        PARTITION BY `user_id`
        ORDER BY `entry_date`, `created_at`, `id`
      ) AS `rn`
    FROM `diary_entries`
  ) AS `numbered`
  WHERE `numbered`.`id` = `diary_entries`.`id`
)
WHERE `page_number` IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `diary_entries_user_page_unique`
  ON `diary_entries` (`user_id`, `page_number`);
--> statement-breakpoint

-- The PIN is a one-way PBKDF2 hash. Support can reset it, never read it.
CREATE TABLE `diary_locks` (
  `user_id` text PRIMARY KEY NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `pin_hash` text NOT NULL,
  `failed_attempts` integer DEFAULT 0 NOT NULL,
  `locked_until` text,
  `changed_at` text NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `diary_unlocked_until` text;
--> statement-breakpoint

-- Emailed PIN recovery. The code and the post-verification bearer grant are
-- both hashes; verification unlocks only the "choose a new PIN" screen.
CREATE TABLE `diary_lock_recoveries` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `email` text NOT NULL,
  `code_hash` text NOT NULL,
  `token_hash` text,
  `attempts` integer DEFAULT 0 NOT NULL,
  `expires_at` text NOT NULL,
  `verified_at` text,
  `created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `diary_lock_recoveries_user_idx`
  ON `diary_lock_recoveries` (`user_id`, `expires_at`);
--> statement-breakpoint

-- Platform passkeys. Only public keys and signature counters live here.
CREATE TABLE `diary_biometric_credentials` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `public_key` text NOT NULL,
  `sign_count` integer DEFAULT 0 NOT NULL,
  `transports` text DEFAULT '[]' NOT NULL,
  `device_label` text DEFAULT 'This device' NOT NULL,
  `created_at` text NOT NULL,
  `last_used_at` text
);
--> statement-breakpoint
CREATE INDEX `diary_biometric_credentials_user_idx`
  ON `diary_biometric_credentials` (`user_id`, `created_at`);
--> statement-breakpoint

CREATE TABLE `diary_webauthn_challenges` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `challenge` text NOT NULL,
  `kind` text NOT NULL,
  `expires_at` text NOT NULL,
  `created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `diary_webauthn_challenges_user_idx`
  ON `diary_webauthn_challenges` (`user_id`, `expires_at`);
--> statement-breakpoint

CREATE TABLE `diary_lock_events` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `event` text NOT NULL,
  `detail` text,
  `created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `diary_lock_events_user_idx`
  ON `diary_lock_events` (`user_id`, `created_at`);
--> statement-breakpoint

-- A short-lived permission slip for one MCP credential, created only after the
-- owner types their PIN on a BlackStudy screen. The agent never receives the PIN.
CREATE TABLE `diary_mcp_grants` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `token_id` text NOT NULL REFERENCES `creator_access_tokens`(`id`) ON DELETE CASCADE,
  `tool_name` text NOT NULL,
  `status` text DEFAULT 'pending' NOT NULL,
  `requested_at` text NOT NULL,
  `approved_at` text,
  `expires_at` text NOT NULL,
  `created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `diary_mcp_grants_user_idx`
  ON `diary_mcp_grants` (`user_id`, `status`, `expires_at`);
--> statement-breakpoint
CREATE INDEX `diary_mcp_grants_token_idx`
  ON `diary_mcp_grants` (`token_id`, `status`, `expires_at`);
