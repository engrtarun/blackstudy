-- Admin operations ledger. Append-only by convention; no diary body, token or
-- password is ever written here.
CREATE TABLE `admin_audit_log` (
  `id` text PRIMARY KEY NOT NULL,
  `action` text NOT NULL,
  `target_type` text NOT NULL,
  `target_id` text,
  `target_label` text,
  `reason` text,
  `metadata` text DEFAULT '{}' NOT NULL,
  `ip_hash` text,
  `created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `admin_audit_created_idx` ON `admin_audit_log` (`created_at`);
--> statement-breakpoint
CREATE INDEX `admin_audit_action_idx` ON `admin_audit_log` (`action`,`created_at`);
--> statement-breakpoint
CREATE INDEX `admin_audit_target_idx` ON `admin_audit_log` (`target_type`,`target_id`,`created_at`);
