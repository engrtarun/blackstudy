CREATE TABLE `hero_slots` (
	`position` integer PRIMARY KEY NOT NULL CHECK (`position` BETWEEN 1 AND 9),
	`enabled` integer NOT NULL DEFAULT 1,
	`source` text NOT NULL DEFAULT 'auto',
	`auto_key` text,
	`eyebrow` text,
	`title` text,
	`dek` text,
	`href` text,
	`cta` text,
	`image_url` text,
	`video_url` text,
	`chip` text,
	`meta` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
-- Default wall: six auto slots resolve from the same queries /feed already
-- runs, slot 7 ships the CC Python trailer as the first custom video slot,
-- 8 and 9 wait empty for the admin to fill.
INSERT INTO `hero_slots` (`position`, `enabled`, `source`, `auto_key`, `eyebrow`, `title`, `dek`, `href`, `cta`, `image_url`, `video_url`, `chip`, `meta`, `updated_at`) VALUES
	(1, 1, 'auto', 'featured', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, datetime('now')),
	(2, 1, 'auto', 'exam', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, datetime('now')),
	(3, 1, 'auto', 'fresh', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, datetime('now')),
	(4, 1, 'auto', 'subject', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, datetime('now')),
	(5, 1, 'auto', 'resource', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, datetime('now')),
	(6, 1, 'auto', 'programme', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, datetime('now')),
	(7, 1, 'custom', NULL, 'Just dropped', 'CC Python — official trailer', 'The CC Python trailer, playing right here on the wall. Open the subject for every note, paper and video in the track.', '/subjects/python-programming', 'Open subject', 'https://i.ytimg.com/vi/gWCoLK21iR4/maxresdefault.jpg', '/videos/hero/cc-python-trailer.mp4', 'TRAILER', '1080p · muted loop', datetime('now')),
	(8, 0, 'custom', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, datetime('now')),
	(9, 0, 'custom', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, datetime('now'));
