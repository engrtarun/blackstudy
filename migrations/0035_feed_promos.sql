CREATE TABLE `feed_promos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`position` integer NOT NULL DEFAULT 1,
	`enabled` integer NOT NULL DEFAULT 1,
	`href` text NOT NULL,
	`eyebrow` text NOT NULL,
	`title` text NOT NULL,
	`blurb` text NOT NULL,
	`cta` text NOT NULL,
	`caption` text,
	`image_url` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
-- Seed the single in-house Vedixa AI unit that /feed ships today, so the wall
-- looks identical until an admin adds or reorders promos in /admin/feed.
INSERT INTO `feed_promos` (`position`, `enabled`, `href`, `eyebrow`, `title`, `blurb`, `cta`, `caption`, `image_url`, `updated_at`) VALUES
	(1, 1, '/subscription', 'Vedixa AI', 'Ask your notes anything.', 'Free to start', 'See plans', 'New · AI study tools', NULL, datetime('now'));
