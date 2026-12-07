-- Article scheduling and reader skins.
--
-- `scheduled_for` is UTC ISO. The editor interprets a datetime-local value as
-- IST and converts before saving; the server never stores a local time.
-- `theme`/`accent` are bounded enums; `auto` resolves from the slug at render
-- time so a missing choice never produces an unstyled article.
ALTER TABLE `articles` ADD COLUMN `theme` text DEFAULT 'auto' NOT NULL;--> statement-breakpoint
ALTER TABLE `articles` ADD COLUMN `accent` text DEFAULT 'lime' NOT NULL;--> statement-breakpoint
ALTER TABLE `articles` ADD COLUMN `cover_image_credit` text;--> statement-breakpoint
ALTER TABLE `articles` ADD COLUMN `scheduled_for` text;--> statement-breakpoint
CREATE INDEX `articles_scheduled_idx` ON `articles` (`status`, `scheduled_for`);
