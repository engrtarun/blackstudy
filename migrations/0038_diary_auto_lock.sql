-- When the book closes after the reader leaves a diary page.
--
-- `0` is the default: leaving the diary closes it immediately. Readers can
-- choose a quiet window (1, 5 or 15 minutes) from diary-lock settings.
ALTER TABLE `diary_locks` ADD `auto_lock_seconds` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
